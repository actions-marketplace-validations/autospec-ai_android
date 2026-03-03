import * as core from '@actions/core';
import * as github from '@actions/github';
import * as fs from 'fs';
import * as path from 'path';
import {
  AndroidActionConfig,
  AndroidProjectContext,
  ActionResult,
  GeneratedTest,
  LLMProvider,
  DiffMode,
  TestFramework,
  MockStrategy,
  AndroidUIFramework,
} from './types';
import { createLLMClient } from './providers';
import { DiffAnalyzer } from './diff/analyzer';
import { AndroidFileClassifier } from './diff/android-file-classifier';
import { TestGenerator } from './generator/test-generator';
import { GitOps } from './utils/git-ops';
import { GradleAnalyzer } from './utils/gradle-analyzer';
import { ManifestParser } from './utils/manifest-parser';

async function run(): Promise<void> {
  try {
    // ─── Parse Inputs ───
    const config = parseConfig();
    core.info(`AutoSpec AI (Android) starting...`);
    core.info(`Provider: ${config.llm.provider} | Model: ${config.llm.model || '(default)'}`);
    core.info(`Test framework: ${config.testFramework} | Test dir: ${config.testDirectory}`);
    core.info(`Android framework: ${config.androidFramework} | Module: ${config.modulePath}`);

    // ─── Initialize LLM Client ───
    const llm = createLLMClient(config.llm);

    // ─── Auto-Detect Project Context ───
    core.startGroup('🔍 Detecting Android project context');
    const projectContext = detectProjectContext(config);
    if (projectContext) {
      core.info(`Application ID: ${projectContext.applicationId}`);
      core.info(`SDK: min=${projectContext.minSdk} target=${projectContext.targetSdk} compile=${projectContext.compileSdk}`);
      core.info(`Compose: ${projectContext.usesCompose} | Navigation: ${projectContext.usesNavigation} | Hilt: ${projectContext.usesHilt}`);
      if (projectContext.launcherActivity) {
        core.info(`Launcher: ${projectContext.launcherActivity}`);
      }
      core.info(`Activities: ${projectContext.activities.map(a => a.name).join(', ') || '(none detected)'}`);

      // Apply auto-detected values to config if not explicitly set
      if (!config.applicationId && projectContext.applicationId) {
        config.applicationId = projectContext.applicationId;
      }
      if (!config.launcherActivity && projectContext.launcherActivity) {
        config.launcherActivity = projectContext.launcherActivity;
      }
    }
    core.endGroup();

    // ─── Analyze Diff ───
    core.startGroup('📋 Analyzing changes');
    const analyzer = new DiffAnalyzer(config);
    const diff = await analyzer.analyze();
    core.info(`${diff.summary}`);
    core.info(`${diff.files.length} files changed`);
    diff.files.forEach(f => core.info(`  ${f.status}: ${f.filename} (+${f.additions}/-${f.deletions})`));
    core.endGroup();

    if (diff.files.length === 0) {
      const result: ActionResult = {
        testsGenerated: 0,
        testFiles: [],
        summary: 'No testable changes detected.',
      };
      setOutputs(result);
      return;
    }

    // ─── Classify Files ───
    core.startGroup('🏷️ Classifying Android files');
    const classifiedFiles = AndroidFileClassifier.classify(diff.files);
    const uiFiles = classifiedFiles.filter(f => f.uiImpact !== 'none');
    core.info(`${classifiedFiles.length} files classified, ${uiFiles.length} with UI impact`);
    classifiedFiles.forEach(f =>
      core.info(`  [${f.category}] (${f.uiImpact}) ${f.filename}${f.componentName ? ` → ${f.componentName}` : ''}`)
    );
    core.endGroup();

    // ─── Generate Tests ───
    core.startGroup('🧪 Generating tests');
    const generator = new TestGenerator(config, llm, projectContext ?? undefined);
    const tests = await generator.generate(diff, classifiedFiles);
    core.endGroup();

    if (tests.length === 0) {
      const result: ActionResult = {
        testsGenerated: 0,
        testFiles: [],
        summary: 'LLM determined no new E2E tests are needed for these changes.',
      };
      setOutputs(result);
      return;
    }

    // ─── Write or Preview ───
    if (config.dryRun) {
      core.startGroup('🔍 Dry Run Preview');
      const enabledFeatures = getEnabledFeatures(config);
      if (enabledFeatures.length > 0) {
        core.info(`Features enabled: ${enabledFeatures.join(', ')}`);
      }
      for (const test of tests) {
        core.info(`\n${'─'.repeat(60)}`);
        core.info(`File: ${test.filepath}`);
        core.info(`Description: ${test.description}`);
        core.info(`Severity: ${test.severity}`);
        core.info(`Source: ${test.sourceFiles.join(', ')}`);
        core.info(`${'─'.repeat(60)}`);
        core.info(test.content);
      }
      core.endGroup();

      const result: ActionResult = {
        testsGenerated: tests.length,
        testFiles: tests.map(t => t.filepath),
        summary: `[DRY RUN] Would generate ${tests.length} test(s): ${tests.map(t => t.filename).join(', ')}`,
      };
      setOutputs(result);
      return;
    }

    // Write tests to disk
    core.startGroup('💾 Writing test files');
    const writtenFiles = await generator.writeTests(tests);
    core.endGroup();

    // Write fixture files (API mock extraction)
    let fixtureFiles: string[] = [];
    if (config.generateApiMocks) {
      core.startGroup('📦 Writing fixture files');
      fixtureFiles = await generator.writeFixtures();
      if (fixtureFiles.length > 0) {
        core.info(`Wrote ${fixtureFiles.length} fixture file(s)`);
      }
      core.endGroup();
    }

    // ─── Commit / PR ───
    let prNumber: number | undefined;

    if (config.autoPr && config.autoCommit) {
      core.warning('Both auto_pr and auto_commit are enabled; auto_pr takes precedence.');
    }

    if (config.autoPr) {
      core.startGroup('🔀 Creating Pull Request');
      const gitOps = new GitOps();
      const baseBranch = getBaseBranch();
      prNumber = await gitOps.createPR(tests, baseBranch, diff.headSha, config, fixtureFiles);
      core.endGroup();
    } else if (config.autoCommit) {
      core.startGroup('📝 Committing tests');
      const gitOps = new GitOps();
      await gitOps.commitTests(tests, diff.headSha, fixtureFiles);
      core.endGroup();
    }

    // ─── Set Outputs ───
    const result: ActionResult = {
      testsGenerated: tests.length,
      testFiles: writtenFiles,
      fixtureFiles: fixtureFiles.length > 0 ? fixtureFiles : undefined,
      prNumber,
      summary: `Generated ${tests.length} test(s): ${tests.map(t => t.filename).join(', ')}${prNumber ? ` (PR #${prNumber})` : ''}`,
    };
    setOutputs(result);

    await writeSummary(tests, result, config);

    core.info(`\n✅ AutoSpec AI (Android) complete: ${result.summary}`);
  } catch (error) {
    if (error instanceof Error) {
      core.setFailed(`AutoSpec AI (Android) failed: ${error.message}`);
    } else {
      core.setFailed('AutoSpec AI (Android) failed with an unknown error');
    }
  }
}

// ─── Project Context Detection ───

function detectProjectContext(config: AndroidActionConfig): AndroidProjectContext | null {
  const modulePath = config.modulePath || 'app';

  // Try to read build.gradle(.kts)
  let gradleContent = '';
  const gradlePaths = [
    path.join(modulePath, 'build.gradle.kts'),
    path.join(modulePath, 'build.gradle'),
  ];

  for (const p of gradlePaths) {
    try {
      gradleContent = fs.readFileSync(p, 'utf-8');
      core.info(`Found build file: ${p}`);
      break;
    } catch { /* try next */ }
  }

  // Try to read AndroidManifest.xml
  let manifestContent = '';
  const manifestPaths = [
    path.join(modulePath, 'src/main/AndroidManifest.xml'),
    path.join(modulePath, 'src/AndroidManifest.xml'),
  ];

  for (const p of manifestPaths) {
    try {
      manifestContent = fs.readFileSync(p, 'utf-8');
      core.info(`Found manifest: ${p}`);
      break;
    } catch { /* try next */ }
  }

  if (!gradleContent && !manifestContent) {
    core.warning('Could not find build.gradle or AndroidManifest.xml for auto-detection');
    return null;
  }

  // Parse gradle
  const gradleContext = gradleContent ? GradleAnalyzer.analyze(gradleContent) : {};

  // Parse manifest
  const manifestResult = manifestContent
    ? ManifestParser.parse(manifestContent)
    : { activities: [], permissions: [], launcherActivity: undefined };

  return {
    minSdk: gradleContext.minSdk ?? 21,
    targetSdk: gradleContext.targetSdk ?? 34,
    compileSdk: gradleContext.compileSdk ?? 34,
    applicationId: gradleContext.applicationId ?? config.applicationId ?? '',
    usesCompose: gradleContext.usesCompose ?? false,
    usesNavigation: gradleContext.usesNavigation ?? false,
    usesHilt: gradleContext.usesHilt ?? false,
    activities: manifestResult.activities,
    launcherActivity: manifestResult.launcherActivity,
    permissions: manifestResult.permissions,
  };
}

// ─── Config Parsing ───

const VALID_PROVIDERS: LLMProvider[] = ['anthropic', 'openai', 'custom'];
const VALID_DIFF_MODES: DiffMode[] = ['auto', 'pr', 'push'];
const VALID_FRAMEWORKS: TestFramework[] = ['maestro', 'espresso'];
const VALID_MOCK_STRATEGIES: MockStrategy[] = ['maestro-mock', 'mockwebserver', 'okhttp-interceptor'];
const VALID_UI_FRAMEWORKS: AndroidUIFramework[] = ['compose', 'views', 'hybrid'];

function parseConfig(): AndroidActionConfig {
  const rawProvider = core.getInput('llm_provider') || 'anthropic';
  if (!VALID_PROVIDERS.includes(rawProvider as LLMProvider)) {
    throw new Error(`Invalid llm_provider "${rawProvider}". Must be one of: ${VALID_PROVIDERS.join(', ')}`);
  }

  const rawDiffMode = core.getInput('diff_mode') || 'auto';
  if (!VALID_DIFF_MODES.includes(rawDiffMode as DiffMode)) {
    throw new Error(`Invalid diff_mode "${rawDiffMode}". Must be one of: ${VALID_DIFF_MODES.join(', ')}`);
  }

  const rawFramework = core.getInput('test_framework') || 'maestro';
  if (!VALID_FRAMEWORKS.includes(rawFramework as TestFramework)) {
    throw new Error(`Invalid test_framework "${rawFramework}". Must be one of: ${VALID_FRAMEWORKS.join(', ')}`);
  }

  const rawMockStrategy = core.getInput('mock_strategy') || 'maestro-mock';
  if (!VALID_MOCK_STRATEGIES.includes(rawMockStrategy as MockStrategy)) {
    throw new Error(`Invalid mock_strategy "${rawMockStrategy}". Must be one of: ${VALID_MOCK_STRATEGIES.join(', ')}`);
  }

  const rawUIFramework = core.getInput('android_framework') || 'hybrid';
  if (!VALID_UI_FRAMEWORKS.includes(rawUIFramework as AndroidUIFramework)) {
    throw new Error(`Invalid android_framework "${rawUIFramework}". Must be one of: ${VALID_UI_FRAMEWORKS.join(', ')}`);
  }

  const rawMax = parseInt(core.getInput('max_test_files') || '5', 10);
  if (isNaN(rawMax) || rawMax < 1) {
    throw new Error(`Invalid max_test_files value: "${core.getInput('max_test_files')}". Must be a positive integer.`);
  }

  const rawThreshold = parseInt(core.getInput('fixture_extraction_threshold') || '3', 10);
  if (isNaN(rawThreshold) || rawThreshold < 1) {
    throw new Error(`Invalid fixture_extraction_threshold value. Must be a positive integer.`);
  }

  // Determine default test directory and patterns based on framework
  const framework = rawFramework as TestFramework;
  const defaultTestDir = framework === 'maestro' ? '.maestro/generated' : 'app/src/androidTest/java';
  const defaultTestPattern = framework === 'maestro'
    ? '.maestro/**/*.yaml,.maestro/**/*.yml'
    : 'app/src/androidTest/**/*.kt';

  return {
    llm: {
      provider: rawProvider as LLMProvider,
      apiKey: core.getInput('llm_api_key', { required: true }),
      model: core.getInput('llm_model') || '',
      baseUrl: core.getInput('llm_base_url') || undefined,
    },
    testDirectory: core.getInput('test_directory') || defaultTestDir,
    testPatterns: parseCSV(core.getInput('test_pattern') || defaultTestPattern),
    testFramework: framework,
    diffMode: rawDiffMode as DiffMode,
    includePaths: parseCSV(core.getInput('include_paths')),
    excludePaths: parseCSV(core.getInput('exclude_paths') || 'test/,androidTest/,.github/,docs/,README,build/,.gradle/'),
    autoCommit: core.getBooleanInput('auto_commit'),
    autoPr: core.getBooleanInput('auto_pr'),
    maxTestFiles: rawMax,
    dryRun: core.getBooleanInput('dry_run'),
    customInstructions: core.getInput('custom_instructions') || '',

    // Android-specific
    applicationId: core.getInput('application_id') || '',
    modulePath: core.getInput('module_path') || 'app',
    minSdk: core.getInput('min_sdk') || '',
    buildVariant: core.getInput('build_variant') || 'debug',
    launcherActivity: core.getInput('launcher_activity') || '',
    androidFramework: rawUIFramework as AndroidUIFramework,
    emulatorApi: core.getInput('emulator_api') || '34',
    deviceProfile: core.getInput('device_profile') || 'pixel_6',

    // API Mocks
    generateApiMocks: core.getBooleanInput('generate_api_mocks'),
    mockStrategy: rawMockStrategy as MockStrategy,
    fixtureExtractionThreshold: rawThreshold,

    // Screenshot & Accessibility
    screenshotComparison: core.getBooleanInput('screenshot_comparison'),
    accessibilityChecks: core.getBooleanInput('accessibility_checks'),
  };
}

function parseCSV(input: string): string[] {
  return input
    .split(',')
    .map(s => s.trim())
    .filter(Boolean);
}

function getBaseBranch(): string {
  const context = github.context;
  if (context.payload.pull_request) {
    return context.payload.pull_request.base.ref;
  }
  return context.ref.replace('refs/heads/', '');
}

// ─── Outputs ───

function setOutputs(result: ActionResult): void {
  core.setOutput('tests_generated', result.testsGenerated.toString());
  core.setOutput('test_files', JSON.stringify(result.testFiles));
  core.setOutput('summary', result.summary);
  if (result.prNumber) {
    core.setOutput('pr_number', result.prNumber.toString());
  }
  if (result.fixtureFiles) {
    core.setOutput('fixture_files', JSON.stringify(result.fixtureFiles));
  }
}

function getEnabledFeatures(config: AndroidActionConfig): string[] {
  const features: string[] = [];
  if (config.generateApiMocks) features.push(`API Mocks (${config.mockStrategy})`);
  if (config.screenshotComparison) features.push('Screenshot Comparison');
  if (config.accessibilityChecks) features.push('Accessibility Checks');
  return features;
}

async function writeSummary(tests: GeneratedTest[], result: ActionResult, config?: AndroidActionConfig): Promise<void> {
  const enabledFeatures = config ? getEnabledFeatures(config) : [];
  const featuresLine = enabledFeatures.length > 0
    ? `\n**Features enabled:** ${enabledFeatures.join(', ')}\n`
    : '';

  await core.summary
    .addHeading('🤖 AutoSpec AI (Android) - Test Generation Report', 2)
    .addRaw(`\n${result.summary}\n${featuresLine}\n`)
    .addTable([
      [
        { data: 'Test File', header: true },
        { data: 'Severity', header: true },
        { data: 'Description', header: true },
        { data: 'Source', header: true },
        ...(enabledFeatures.length > 0 ? [{ data: 'Features', header: true }] : []),
      ],
      ...tests.map(t => {
        const features: string[] = [];
        if (config?.generateApiMocks) features.push('mocks');
        if (config?.screenshotComparison) features.push('screenshot');
        if (config?.accessibilityChecks) features.push('a11y');
        return [
          `\`${t.filename}\``,
          `\`@${t.severity}\``,
          t.description,
          t.sourceFiles.map(f => `\`${f}\``).join(', '),
          ...(enabledFeatures.length > 0 ? [features.join(', ')] : []),
        ];
      }),
    ])
    .write();
}

run();
