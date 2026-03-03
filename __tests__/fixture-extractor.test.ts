import { FixtureExtractor } from '../src/utils/fixture-extractor';
import { GeneratedTest } from '../src/types';

function makeTest(content: string, filename = 'login-flow.yaml'): GeneratedTest {
  return {
    filename,
    filepath: `.maestro/generated/${filename}`,
    content,
    sourceFiles: ['app/src/main/java/com/example/LoginActivity.kt'],
    description: 'Test description',
    severity: 'sev2',
  };
}

describe('FixtureExtractor', () => {
  describe('findMaestroMockBlocks', () => {
    it('finds simple mockServer blocks', () => {
      const yaml = `appId: com.example.app
- launchApp
- mockServer:
    path: "/api/users"
    method: "GET"
    response:
      status: 200
      body: '[{"id": 1}]'
- tapOn: "Login"`;

      const blocks = FixtureExtractor.findMaestroMockBlocks(yaml);
      expect(blocks).toHaveLength(1);
      expect(blocks[0]).toContain('mockServer:');
      expect(blocks[0]).toContain('/api/users');
    });

    it('finds multiple mockServer blocks', () => {
      const yaml = `appId: com.example.app
- mockServer:
    path: "/api/users"
    method: "GET"
    response:
      status: 200
      body: '[]'
- mockServer:
    path: "/api/posts"
    method: "GET"
    response:
      status: 200
      body: '[]'
- mockServer:
    path: "/api/comments"
    method: "GET"
    response:
      status: 200
      body: '[]'
- mockServer:
    path: "/api/settings"
    method: "GET"
    response:
      status: 200
      body: '{}'
- launchApp`;

      const blocks = FixtureExtractor.findMaestroMockBlocks(yaml);
      expect(blocks).toHaveLength(4);
    });

    it('returns empty array when no mock blocks exist', () => {
      const yaml = `appId: com.example.app
- launchApp
- tapOn: "Login"
- assertVisible: "Welcome"`;

      const blocks = FixtureExtractor.findMaestroMockBlocks(yaml);
      expect(blocks).toHaveLength(0);
    });
  });

  describe('findMockWebServerBlocks', () => {
    it('finds enqueue blocks in Kotlin code', () => {
      const code = `mockWebServer.enqueue(MockResponse().setBody("{}").setResponseCode(200))
mockWebServer.enqueue(MockResponse().setBody("[]").setResponseCode(200))`;

      const blocks = FixtureExtractor.findMockWebServerBlocks(code);
      expect(blocks).toHaveLength(2);
      expect(blocks[0]).toContain('enqueue');
    });

    it('handles nested parentheses', () => {
      const code = `mockWebServer.enqueue(MockResponse().setBody("""{"users": [{"id": 1, "name": "Test"}]}""").setResponseCode(200))`;

      const blocks = FixtureExtractor.findMockWebServerBlocks(code);
      expect(blocks).toHaveLength(1);
    });

    it('returns empty for code without enqueue', () => {
      const code = `val mockWebServer = MockWebServer()\nmockWebServer.start()`;
      const blocks = FixtureExtractor.findMockWebServerBlocks(code);
      expect(blocks).toHaveLength(0);
    });
  });

  describe('extractFixtures (Maestro)', () => {
    it('does not extract when mock count is at or below threshold', () => {
      const yaml = `appId: com.example.app
- mockServer:
    path: "/api/a"
    method: "GET"
    response:
      status: 200
      body: '{}'
- mockServer:
    path: "/api/b"
    method: "GET"
    response:
      status: 200
      body: '{}'
- launchApp`;

      const tests = [makeTest(yaml)];
      const fixtures = FixtureExtractor.extractFixtures(tests, 3, '.maestro/generated', 'maestro');
      expect(fixtures).toHaveLength(0);
    });

    it('extracts fixtures when mock count exceeds threshold', () => {
      const yaml = `appId: com.example.app
- mockServer:
    path: "/api/a"
    method: "GET"
    response:
      status: 200
      body: '{}'
- mockServer:
    path: "/api/b"
    method: "GET"
    response:
      status: 200
      body: '{}'
- mockServer:
    path: "/api/c"
    method: "GET"
    response:
      status: 200
      body: '{}'
- mockServer:
    path: "/api/d"
    method: "GET"
    response:
      status: 200
      body: '{}'
- launchApp`;

      const tests = [makeTest(yaml)];
      const fixtures = FixtureExtractor.extractFixtures(tests, 3, '.maestro/generated', 'maestro');
      expect(fixtures).toHaveLength(1);
      expect(fixtures[0].filepath).toContain('fixtures/');
      expect(fixtures[0].filepath).toContain('-mocks.yaml');
      expect(fixtures[0].content).toContain('mockServer:');
    });

    it('removes extracted blocks from test content', () => {
      const yaml = `appId: com.example.app
- mockServer:
    path: "/api/a"
    method: "GET"
    response:
      status: 200
      body: '{}'
- mockServer:
    path: "/api/b"
    method: "GET"
    response:
      status: 200
      body: '{}'
- mockServer:
    path: "/api/c"
    method: "GET"
    response:
      status: 200
      body: '{}'
- mockServer:
    path: "/api/d"
    method: "GET"
    response:
      status: 200
      body: '{}'
- launchApp`;

      const tests = [makeTest(yaml)];
      FixtureExtractor.extractFixtures(tests, 3, '.maestro/generated', 'maestro');
      expect(tests[0].content).not.toContain('mockServer:');
      expect(tests[0].content).toContain('launchApp');
    });
  });

  describe('extractFixtures (Espresso)', () => {
    it('extracts MockWebServer fixtures when count exceeds threshold', () => {
      const code = `class ApiTest {
  val mockWebServer = MockWebServer()

  @Before fun setup() {
    mockWebServer.enqueue(MockResponse().setBody("{}").setResponseCode(200))
    mockWebServer.enqueue(MockResponse().setBody("[]").setResponseCode(200))
    mockWebServer.enqueue(MockResponse().setBody("ok").setResponseCode(200))
    mockWebServer.enqueue(MockResponse().setBody("{}").setResponseCode(201))
  }
}`;

      const tests = [makeTest(code, 'ApiTest.kt')];
      const fixtures = FixtureExtractor.extractFixtures(tests, 3, 'app/src/androidTest', 'espresso');
      expect(fixtures).toHaveLength(1);
      expect(fixtures[0].filepath).toContain('Mocks.kt');
      expect(fixtures[0].content).toContain('setupMocks');
    });
  });
});
