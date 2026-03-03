// ─── LLM Provider Types ───

export type LLMProvider = 'anthropic' | 'openai' | 'custom';

export interface LLMConfig {
  provider: LLMProvider;
  apiKey: string;
  model: string;
  baseUrl?: string;
}

export interface LLMMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface LLMResponse {
  content: string;
  model: string;
  usage?: {
    inputTokens: number;
    outputTokens: number;
  };
}

export interface LLMClient {
  generate(messages: LLMMessage[], options?: { maxTokens?: number; temperature?: number }): Promise<LLMResponse>;
}

// ─── Diff Types ───

export type DiffMode = 'auto' | 'pr' | 'push';

export interface FileDiff {
  filename: string;
  status: 'added' | 'modified' | 'deleted' | 'renamed';
  patch: string;
  additions: number;
  deletions: number;
  previousFilename?: string;
}

export interface DiffResult {
  files: FileDiff[];
  baseSha: string;
  headSha: string;
  summary: string;
}

// ─── Android File Classification ───

export type AndroidFileCategory =
  | 'activity'
  | 'fragment'
  | 'composable'
  | 'viewmodel'
  | 'repository'
  | 'layout-xml'
  | 'navigation-xml'
  | 'manifest'
  | 'gradle'
  | 'resource'
  | 'adapter'
  | 'service'
  | 'data-class'
  | 'di-module'
  | 'other';

export interface ClassifiedFile extends FileDiff {
  category: AndroidFileCategory;
  uiImpact: 'direct' | 'indirect' | 'none';
  componentName?: string;
}

// ─── Android Project Context ───

export interface ActivityInfo {
  name: string;
  isLauncher: boolean;
  isExported: boolean;
  intentFilters: string[];
}

export interface AndroidProjectContext {
  minSdk: number;
  targetSdk: number;
  compileSdk: number;
  applicationId: string;
  usesCompose: boolean;
  usesNavigation: boolean;
  usesHilt: boolean;
  activities: ActivityInfo[];
  launcherActivity?: string;
  permissions: string[];
}

// ─── Test Generation Types ───

export interface ExistingTest {
  filepath: string;
  content: string;
}

export interface GeneratedTest {
  filename: string;
  filepath: string;
  content: string;
  sourceFiles: string[];
  description: string;
  severity: string;
}

export interface TestPlan {
  tests: TestPlanEntry[];
  reasoning: string;
}

export interface ApiDependency {
  url: string;
  method: string;
  description: string;
  responseShape?: string;
  isWebSocket?: boolean;
}

export interface AndroidUIComponent {
  type: 'button' | 'text' | 'input' | 'list' | 'image' | 'navigation' | 'dialog' | 'other';
  identifier?: string;
  description: string;
}

export interface TestPlanEntry {
  targetFile: string;
  testFilename: string;
  description: string;
  userFlows: string[];
  priority: 'high' | 'medium' | 'low';
  severity: 'sev1' | 'sev2' | 'sev3' | 'sev4';
  apiDependencies?: ApiDependency[];
  screenUnderTest: string;
  navigationPath?: string;
  requiresPermissions?: string[];
  uiComponents?: AndroidUIComponent[];
}

export interface ExtractedFixture {
  filepath: string;
  content: string;
  sourceTestFile: string;
}

// ─── Test Framework ───

export type TestFramework = 'maestro' | 'espresso';
export type AndroidUIFramework = 'compose' | 'views' | 'hybrid';
export type MockStrategy = 'maestro-mock' | 'mockwebserver' | 'okhttp-interceptor';

// ─── Framework Strategy ───

export interface FrameworkStrategy {
  readonly name: TestFramework;
  readonly fileExtension: string;
  readonly systemPrompt: string;
  postProcess(code: string, config: AndroidActionConfig): string;
}

// ─── Action Configuration ───

export interface AndroidActionConfig {
  llm: LLMConfig;
  testDirectory: string;
  testPatterns: string[];
  testFramework: TestFramework;
  diffMode: DiffMode;
  includePaths: string[];
  excludePaths: string[];
  autoCommit: boolean;
  autoPr: boolean;
  maxTestFiles: number;
  dryRun: boolean;
  customInstructions: string;

  // Android-specific
  applicationId: string;
  modulePath: string;
  minSdk: string;
  buildVariant: string;
  launcherActivity: string;
  androidFramework: AndroidUIFramework;
  emulatorApi: string;
  deviceProfile: string;

  // API Mock Generation
  generateApiMocks: boolean;
  mockStrategy: MockStrategy;
  fixtureExtractionThreshold: number;

  // Screenshot Comparison
  screenshotComparison: boolean;

  // Accessibility
  accessibilityChecks: boolean;
}

export interface ActionResult {
  testsGenerated: number;
  testFiles: string[];
  fixtureFiles?: string[];
  prNumber?: number;
  summary: string;
}
