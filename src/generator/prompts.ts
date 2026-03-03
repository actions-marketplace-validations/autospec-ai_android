import {
  AndroidActionConfig,
  AndroidProjectContext,
  DiffResult,
  ExistingTest,
  FileDiff,
  ClassifiedFile,
  TestPlanEntry,
  TestPlan,
  FrameworkStrategy,
} from '../types';

export class PromptBuilder {
  private config: AndroidActionConfig;
  private strategy: FrameworkStrategy;
  private projectContext?: AndroidProjectContext;

  constructor(config: AndroidActionConfig, strategy: FrameworkStrategy, projectContext?: AndroidProjectContext) {
    this.config = config;
    this.strategy = strategy;
    this.projectContext = projectContext;
  }

  // ─── Phase 1: Test Planning ───

  buildPlanPrompt(
    diff: DiffResult,
    existingTests: ExistingTest[],
    classifiedFiles?: ClassifiedFile[]
  ): string {
    const existingTestList = existingTests
      .map(t => `  - ${t.filepath}`)
      .join('\n');

    const fileChangeSummary = classifiedFiles
      ? classifiedFiles.map(f => this.summarizeClassifiedFile(f)).join('\n\n')
      : diff.files.map(f => this.summarizeFile(f)).join('\n\n');

    const projectInfo = this.buildProjectContextSection();

    return `You are an expert Android QA automation engineer. Analyze the following code changes and produce a test plan.

## Context
- Test framework: ${this.strategy.name}
- Android UI framework: ${this.config.androidFramework}
- Test directory: ${this.config.testDirectory}
- Test patterns: ${this.config.testPatterns.join(', ')}
- Max tests to generate: ${this.config.maxTestFiles}
${projectInfo}
## Existing Tests
${existingTestList || '(none found)'}

## Code Changes
${diff.summary}

${fileChangeSummary}

## Instructions
1. Analyze what user-facing behavior changed or was added in this Android app.
2. Identify the E2E test scenarios that would validate these changes.
3. Focus on UI-impacting changes: Activities, Fragments, Composables, layouts, navigation, adapters.
4. Skip changes that are purely internal (data classes, DI modules, repository implementations) unless they affect data displayed in the UI.
5. Prioritize: new screens/features > modified UI flows > edge cases.
6. Don't duplicate coverage already in existing tests unless the behavior changed.
7. For each test, identify:
   - Which screen (Activity/Fragment/Composable) is under test
   - The navigation path to reach that screen from the launcher
   - Any runtime permissions needed
   - Key UI components involved
8. Assign severity based on user impact:
   - sev1 (Critical): Core user flows — login, onboarding, checkout, data loss prevention
   - sev2 (High): Important features, commonly used screens, key business logic
   - sev3 (Medium): Secondary features, settings, less frequent flows
   - sev4 (Low): Edge cases, cosmetic issues, rarely used features
${this.config.customInstructions ? `\n## Additional Instructions\n${this.config.customInstructions}` : ''}
${this.config.generateApiMocks ? `
## API Dependency Detection
For each test, detect API dependencies in the changed code:
- Look for Retrofit interfaces, OkHttp calls, HttpURLConnection, Ktor client, or similar HTTP patterns
- Identify URL patterns, HTTP methods, and response data shapes
- Include an "apiDependencies" array for each test entry (can be empty if none detected)
` : ''}
## Response Format
Respond with ONLY valid JSON (no markdown fences):
{
  "reasoning": "Brief explanation of your analysis",
  "tests": [
    {
      "targetFile": "app/src/main/java/com/example/ui/LoginActivity.kt",
      "testFilename": "login-flow${this.strategy.fileExtension}",
      "description": "Validates the login screen UI and authentication flow",
      "userFlows": [
        "User enters email and password",
        "User taps login button",
        "User sees loading indicator",
        "User lands on home screen after successful login"
      ],
      "priority": "high",
      "severity": "sev1",
      "screenUnderTest": "LoginActivity",
      "navigationPath": "Launch app → LoginActivity (launcher)",
      "requiresPermissions": [],
      "uiComponents": [
        { "type": "input", "identifier": "email_input", "description": "Email text field" },
        { "type": "input", "identifier": "password_input", "description": "Password text field" },
        { "type": "button", "identifier": "login_button", "description": "Login submit button" }
      ]${this.config.generateApiMocks ? `,
      "apiDependencies": [
        {
          "url": "/api/auth/login",
          "method": "POST",
          "description": "Authentication endpoint",
          "responseShape": "{ token: string, user: { id, name, email } }"
        }
      ]` : ''}
    }
  ]
}

If no tests are needed (e.g., only config/docs changed), return:
{
  "reasoning": "Explanation of why no tests are needed",
  "tests": []
}`;
  }

  // ─── Phase 2: Test Code Generation ───

  buildTestPrompt(
    plan: TestPlan['tests'][number],
    diff: DiffResult,
    existingTests: ExistingTest[],
    styleReference?: string
  ): string {
    const targetDiff = diff.files.find(f => f.filename === plan.targetFile);
    const relatedDiffs = diff.files
      .filter(f => f.filename !== plan.targetFile)
      .filter(f => this.isRelated(f.filename, plan.targetFile))
      .slice(0, 3);

    const appId = this.config.applicationId || this.projectContext?.applicationId || 'com.example.app';

    return `${this.strategy.systemPrompt}

## Test Specification
- Test file: ${this.config.testDirectory}/${plan.testFilename}
- Description: ${plan.description}
- Severity: ${plan.severity}
- Screen under test: ${plan.screenUnderTest}
- Navigation path: ${plan.navigationPath || 'Direct launch'}
- App ID: ${appId}
- Android framework: ${this.config.androidFramework}
${plan.requiresPermissions?.length ? `- Required permissions: ${plan.requiresPermissions.join(', ')}` : ''}

## User Flows to Test
${plan.userFlows.map((f, i) => `${i + 1}. ${f}`).join('\n')}

${plan.uiComponents?.length ? `## UI Components
${plan.uiComponents.map(c => `- ${c.type}: ${c.identifier ? `id="${c.identifier}"` : '(no id)'} — ${c.description}`).join('\n')}` : ''}

## Source Code Changes
${targetDiff ? this.formatDiff(targetDiff) : '(target file diff not available)'}

${relatedDiffs.length > 0 ? '## Related Changes\n' + relatedDiffs.map(d => this.formatDiff(d)).join('\n\n') : ''}

${styleReference ? `## Style Reference (match this pattern)\n\`\`\`\n${styleReference}\n\`\`\`` : ''}

${this.buildFrameworkRequirements(plan)}
${this.buildApiMockSection(plan)}${this.buildScreenshotSection()}${this.buildAccessibilitySection()}${this.config.customInstructions ? `\n## Additional Instructions\n${this.config.customInstructions}` : ''}

## Response Format
Respond with ONLY the ${this.strategy.name === 'maestro' ? 'YAML' : 'Kotlin'} test file content. No markdown fences, no explanation — just the code.`;
  }

  // ─── Framework-Specific Requirements ───

  private buildFrameworkRequirements(plan: TestPlanEntry): string {
    if (this.strategy.name === 'maestro') {
      return `## Maestro Requirements
1. Start with \`appId:\` followed by the application ID.
2. Use \`---\` to separate the config section from test steps.
3. Use \`- launchApp\` as the first step (with optional \`clearState: true\`).
4. Use descriptive flow names with \`name:\` at the top.
5. Prefer \`id\` selectors when available (e.g., \`- tapOn:\n    id: "login_button"\`).
6. Fall back to \`text\` selectors when IDs aren't known.
7. Use \`- waitForAnimationToEnd\` after navigation or screen transitions.
8. Use \`- assertVisible:\` for assertions.
9. Use \`- inputText:\` for text entry (with \`id\` or after tapping input).
10. Use \`- scroll\` for scrollable content.
${plan.requiresPermissions?.length ? `11. Handle permissions with \`- tapOn: "Allow"\` or \`- tapOn: "While using the app"\`.` : ''}`;
    }

    return `## Espresso Requirements
1. Use Kotlin with \`@RunWith(AndroidJUnit4::class)\`.
2. Use \`ActivityScenarioRule\` to launch the activity under test.
3. Import from \`androidx.test.espresso\` for View-based testing.
4. ${this.config.androidFramework !== 'views' ? 'For Compose UI, use `createAndroidComposeRule` and `composeTestRule`.' : 'Use ViewMatchers, ViewActions, and ViewAssertions.'}
5. Use \`onView(withId(R.id.xxx))\` with meaningful resource IDs.
6. Use \`IdlingResource\` for async operations if needed.
7. Group related tests in the same test class.
8. Use \`@Test\` annotation for each test method.
9. Use descriptive test method names (e.g., \`fun loginWithValidCredentials_showsHomeScreen()\`).
10. Add \`@LargeTest\` annotation for E2E tests.
${plan.requiresPermissions?.length ? `11. Use \`GrantPermissionRule.grant(...)\` for runtime permissions.` : ''}`;
  }

  // ─── Feature Prompt Sections ───

  private buildApiMockSection(plan: TestPlanEntry): string {
    if (!this.config.generateApiMocks || !plan.apiDependencies?.length) {
      return '';
    }

    const endpoints = plan.apiDependencies
      .map(dep => `  - ${dep.method} ${dep.url} — ${dep.description}`)
      .join('\n');

    if (this.strategy.name === 'maestro') {
      if (this.config.mockStrategy === 'maestro-mock') {
        return `
## API Mocking (Maestro Mock Server)
The following API endpoints were detected. Add mock responses using Maestro's mock server:
${endpoints}

Use the Maestro mock server syntax:
\`\`\`yaml
- mockServer:
    path: "/api/endpoint"
    method: "GET"
    response:
      status: 200
      body: '{"key": "value"}'
\`\`\``;
      }
    }

    if (this.strategy.name === 'espresso') {
      return `
## API Mocking (MockWebServer)
The following API endpoints were detected. Set up MockWebServer to mock responses:
${endpoints}

Use OkHttp MockWebServer:
- Import \`okhttp3.mockwebserver.MockWebServer\` and \`MockResponse\`
- Start server in \`@Before\`, shut down in \`@After\`
- Enqueue mock responses for each endpoint
- Configure the app's base URL to point to \`mockWebServer.url("/")\``;
    }

    return '';
  }

  private buildScreenshotSection(): string {
    if (!this.config.screenshotComparison) return '';

    if (this.strategy.name === 'maestro') {
      return `
## Screenshot Comparison
Add screenshot capture at key visual checkpoints:
- Use \`- takeScreenshot: "descriptive-name"\` after key UI states
- Capture after page load, after user actions, after state changes
- Use descriptive names like \`"login-screen-loaded"\`, \`"home-after-login"\``;
    }

    return `
## Screenshot Comparison
Add screenshot assertions at key visual checkpoints using AndroidX Screenshot Testing or Paparazzi.`;
  }

  private buildAccessibilitySection(): string {
    if (!this.config.accessibilityChecks) return '';

    if (this.strategy.name === 'maestro') {
      return `
## Accessibility Checks
- Verify content descriptions are present: \`- assertVisible: {text: "descriptive text"}\`
- Check that interactive elements have meaningful identifiers
- Verify focus order by testing sequential tapOn/assertVisible`;
    }

    return `
## Accessibility Checks
- Use \`AccessibilityChecks.enable()\` in test setup
- Import from \`androidx.test.espresso.accessibility.AccessibilityChecks\`
- This will automatically validate accessibility on all Espresso actions`;
  }

  // ─── Project Context Section ───

  private buildProjectContextSection(): string {
    if (!this.projectContext) return '';

    const parts: string[] = ['## Project Info'];
    parts.push(`- Application ID: ${this.projectContext.applicationId}`);
    parts.push(`- Min SDK: ${this.projectContext.minSdk}`);
    parts.push(`- Target SDK: ${this.projectContext.targetSdk}`);
    parts.push(`- Uses Compose: ${this.projectContext.usesCompose}`);
    parts.push(`- Uses Navigation: ${this.projectContext.usesNavigation}`);
    parts.push(`- Uses Hilt: ${this.projectContext.usesHilt}`);

    if (this.projectContext.launcherActivity) {
      parts.push(`- Launcher Activity: ${this.projectContext.launcherActivity}`);
    }

    if (this.projectContext.activities.length > 0) {
      parts.push(`- Activities: ${this.projectContext.activities.map(a => a.name).join(', ')}`);
    }

    if (this.projectContext.permissions.length > 0) {
      parts.push(`- Permissions: ${this.projectContext.permissions.join(', ')}`);
    }

    return parts.join('\n') + '\n';
  }

  // ─── Helpers ───

  private summarizeFile(file: FileDiff): string {
    const maxPatchLines = 80;
    const patchLines = file.patch.split('\n');
    const truncated = patchLines.length > maxPatchLines;
    const patch = truncated
      ? patchLines.slice(0, maxPatchLines).join('\n') + '\n... (truncated)'
      : file.patch;

    return `### ${file.status.toUpperCase()}: ${file.filename} (+${file.additions}/-${file.deletions})
\`\`\`diff
${patch}
\`\`\``;
  }

  private summarizeClassifiedFile(file: ClassifiedFile): string {
    const maxPatchLines = 80;
    const patchLines = file.patch.split('\n');
    const truncated = patchLines.length > maxPatchLines;
    const patch = truncated
      ? patchLines.slice(0, maxPatchLines).join('\n') + '\n... (truncated)'
      : file.patch;

    return `### ${file.status.toUpperCase()}: ${file.filename} [${file.category}] (UI: ${file.uiImpact}) (+${file.additions}/-${file.deletions})
\`\`\`diff
${patch}
\`\`\``;
  }

  private formatDiff(file: FileDiff): string {
    const maxLines = 60;
    const lines = file.patch.split('\n');
    const patch = lines.length > maxLines
      ? lines.slice(0, maxLines).join('\n') + '\n... (truncated)'
      : file.patch;

    return `### ${file.filename} (${file.status})
\`\`\`diff
${patch}
\`\`\``;
  }

  private isRelated(filename: string, targetFile: string): boolean {
    const dirA = filename.split('/').slice(0, -1).join('/');
    const dirB = targetFile.split('/').slice(0, -1).join('/');
    if (dirA === dirB) return true;

    const partsA = filename.split('/');
    const partsB = targetFile.split('/');
    let shared = 0;
    for (let i = 0; i < Math.min(partsA.length, partsB.length); i++) {
      if (partsA[i] === partsB[i]) shared++;
      else break;
    }
    return shared >= 2;
  }
}
