import { TestPostProcessor } from '../src/utils/test-post-processor';
import { AndroidActionConfig } from '../src/types';

const baseConfig: AndroidActionConfig = {
  llm: { provider: 'anthropic', apiKey: 'test', model: '' },
  testDirectory: '.maestro/generated',
  testPatterns: ['.maestro/**/*.yaml'],
  testFramework: 'maestro',
  diffMode: 'auto',
  includePaths: [],
  excludePaths: [],
  autoCommit: false,
  autoPr: true,
  maxTestFiles: 5,
  dryRun: false,
  customInstructions: '',
  applicationId: 'com.example.app',
  modulePath: 'app',
  minSdk: '',
  buildVariant: 'debug',
  launcherActivity: '',
  androidFramework: 'hybrid',
  emulatorApi: '34',
  deviceProfile: 'pixel_6',
  generateApiMocks: false,
  mockStrategy: 'maestro-mock',
  fixtureExtractionThreshold: 3,
  screenshotComparison: false,
  accessibilityChecks: false,
};

describe('TestPostProcessor', () => {
  describe('Maestro post-processing', () => {
    describe('ensureAppId', () => {
      it('prepends appId when missing', () => {
        const yaml = `- launchApp\n- tapOn: "Login"`;
        const result = TestPostProcessor.ensureAppId(yaml, 'com.example.app');
        expect(result).toMatch(/^appId: com\.example\.app/);
      });

      it('replaces existing appId', () => {
        const yaml = `appId: com.old.app\n- launchApp`;
        const result = TestPostProcessor.ensureAppId(yaml, 'com.new.app');
        expect(result).toContain('appId: com.new.app');
        expect(result).not.toContain('com.old.app');
      });

      it('inserts after --- separator', () => {
        const yaml = `---\n- launchApp`;
        const result = TestPostProcessor.ensureAppId(yaml, 'com.example.app');
        expect(result).toMatch(/^---\nappId: com\.example\.app/);
      });

      it('returns unchanged when applicationId is empty', () => {
        const yaml = `- launchApp`;
        const result = TestPostProcessor.ensureAppId(yaml, '');
        expect(result).toBe(yaml);
      });
    });

    describe('normalizeYaml', () => {
      it('strips markdown fences', () => {
        const yaml = '```yaml\nappId: com.example\n- launchApp\n```';
        const result = TestPostProcessor.normalizeYaml(yaml);
        expect(result).not.toContain('```');
        expect(result).toContain('appId: com.example');
      });

      it('trims trailing whitespace', () => {
        const yaml = 'appId: com.example   \n- launchApp   ';
        const result = TestPostProcessor.normalizeYaml(yaml);
        const lines = result.split('\n');
        expect(lines[0]).toBe('appId: com.example');
      });

      it('ensures single trailing newline', () => {
        const yaml = 'appId: com.example\n- launchApp\n\n\n';
        const result = TestPostProcessor.normalizeYaml(yaml);
        expect(result).toMatch(/launchApp\n$/);
      });
    });

    describe('injectAnimationWaits', () => {
      it('adds waitForAnimationToEnd after launchApp', () => {
        const yaml = '- launchApp\n- tapOn: "Login"';
        const result = TestPostProcessor.injectAnimationWaits(yaml);
        expect(result).toContain('- launchApp\n- waitForAnimationToEnd');
      });

      it('adds waitForAnimationToEnd after tapOn', () => {
        const yaml = '- tapOn: "Next"\n- assertVisible: "Page 2"';
        const result = TestPostProcessor.injectAnimationWaits(yaml);
        expect(result).toContain('- tapOn: "Next"\n- waitForAnimationToEnd');
      });

      it('does not add duplicate waits', () => {
        const yaml = '- tapOn: "Next"\n- waitForAnimationToEnd\n- assertVisible: "Page 2"';
        const result = TestPostProcessor.injectAnimationWaits(yaml);
        const waitCount = (result.match(/waitForAnimationToEnd/g) || []).length;
        expect(waitCount).toBe(1);
      });

      it('does not corrupt multi-line tapOn blocks', () => {
        const yaml = [
          '- tapOn:',
          '    id: "login_button"',
          '- assertVisible: "Home"',
        ].join('\n');
        const result = TestPostProcessor.injectAnimationWaits(yaml);
        // The wait must come after the entire tapOn block, not between tapOn: and id:
        expect(result).toContain('    id: "login_button"');
        expect(result).not.toMatch(/- tapOn:\n- waitForAnimationToEnd/);
        // Wait should appear after the id line
        const lines = result.split('\n');
        const idLineIdx = lines.findIndex(l => l.includes('id: "login_button"'));
        expect(lines[idLineIdx + 1]).toContain('waitForAnimationToEnd');
      });

      it('handles multi-line swipe blocks', () => {
        const yaml = [
          '- swipe:',
          '    direction: "up"',
          '    duration: 500',
          '- assertVisible: "Bottom"',
        ].join('\n');
        const result = TestPostProcessor.injectAnimationWaits(yaml);
        expect(result).toContain('    duration: 500');
        // Wait after the full swipe block
        const lines = result.split('\n');
        const durIdx = lines.findIndex(l => l.includes('duration: 500'));
        expect(lines[durIdx + 1]).toContain('waitForAnimationToEnd');
      });
    });

    describe('injectScreenshotComparison', () => {
      it('adds screenshot after last assertVisible', () => {
        const yaml = '- launchApp\n- assertVisible: "Title"\n- assertVisible: "Content"';
        const result = TestPostProcessor.injectScreenshotComparison(yaml);
        expect(result).toContain('- takeScreenshot: "final-state"');
      });
    });
  });

  describe('Espresso post-processing', () => {
    describe('ensureImports', () => {
      it('injects missing ActivityScenarioRule import', () => {
        const code = `import org.junit.Test

class LoginTest {
  @get:Rule val rule = ActivityScenarioRule(LoginActivity::class.java)
}`;
        const result = TestPostProcessor.ensureImports(code);
        expect(result).toContain('import androidx.test.ext.junit.rules.ActivityScenarioRule');
      });

      it('injects missing AndroidJUnit4 import', () => {
        const code = `import org.junit.Test

@RunWith(AndroidJUnit4::class)
class LoginTest {}`;
        const result = TestPostProcessor.ensureImports(code);
        expect(result).toContain('import androidx.test.ext.junit.runners.AndroidJUnit4');
      });

      it('does not inject duplicate imports', () => {
        const code = `import androidx.test.ext.junit.runners.AndroidJUnit4
import org.junit.Test

@RunWith(AndroidJUnit4::class)
class LoginTest {}`;
        const result = TestPostProcessor.ensureImports(code);
        const count = (result.match(/AndroidJUnit4/g) || []).length;
        expect(count).toBe(2); // import + usage
      });
    });

    describe('ensureSeverityTag', () => {
      it('adds @Tag before @RunWith', () => {
        const code = `@RunWith(AndroidJUnit4::class)\nclass LoginTest {}`;
        const result = TestPostProcessor.ensureSeverityTag(code, 'sev1');
        expect(result).toContain('@Tag("sev1")');
        expect(result.indexOf('@Tag')).toBeLessThan(result.indexOf('@RunWith'));
      });

      it('skips if @Tag already present', () => {
        const code = `@Tag("sev1")\n@RunWith(AndroidJUnit4::class)\nclass LoginTest {}`;
        const result = TestPostProcessor.ensureSeverityTag(code, 'sev1');
        const count = (result.match(/@Tag/g) || []).length;
        expect(count).toBe(1);
      });
    });

    describe('injectIdlingResources', () => {
      it('adds TODO comment for Thread.sleep usage', () => {
        const code = `Thread.sleep(2000)`;
        const result = TestPostProcessor.injectIdlingResources(code);
        expect(result).toContain('TODO: Consider using IdlingResource');
      });

      it('does not modify code without sleep patterns', () => {
        const code = `onView(withId(R.id.button)).perform(click())`;
        const result = TestPostProcessor.injectIdlingResources(code);
        expect(result).toBe(code);
      });

      it('skips if IdlingResource already present', () => {
        const code = `IdlingRegistry.getInstance().register(idler)\nThread.sleep(100)`;
        const result = TestPostProcessor.injectIdlingResources(code);
        expect(result).not.toContain('TODO');
      });
    });
  });

  describe('process pipeline', () => {
    it('runs Maestro pipeline', () => {
      const yaml = '```yaml\n- launchApp\n- assertVisible: "Title"\n```';
      const result = TestPostProcessor.process(yaml, 'maestro', baseConfig, 'sev1');
      expect(result).not.toContain('```');
      expect(result).toContain('appId: com.example.app');
      expect(result).toContain('waitForAnimationToEnd');
    });

    it('runs Espresso pipeline', () => {
      const code = '```kotlin\nimport org.junit.Test\n\n@RunWith(AndroidJUnit4::class)\nclass Test {}\n```';
      const result = TestPostProcessor.process(code, 'espresso', baseConfig, 'sev2');
      expect(result).not.toContain('```');
      expect(result).toContain('@Tag("sev2")');
    });
  });
});
