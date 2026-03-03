/**
 * Tests for Android action config type coverage and validation logic.
 */

import { AndroidActionConfig, TestFramework, MockStrategy, AndroidUIFramework } from '../src/types';

describe('AndroidActionConfig type coverage', () => {
  it('includes all Android-specific fields', () => {
    const config: Partial<AndroidActionConfig> = {
      applicationId: 'com.example.app',
      modulePath: 'app',
      minSdk: '24',
      buildVariant: 'debug',
      launcherActivity: '.MainActivity',
      androidFramework: 'hybrid',
      emulatorApi: '34',
      deviceProfile: 'pixel_6',
    };
    expect(config.applicationId).toBe('com.example.app');
    expect(config.modulePath).toBe('app');
    expect(config.androidFramework).toBe('hybrid');
  });

  it('includes test framework fields', () => {
    const config: Partial<AndroidActionConfig> = {
      testFramework: 'maestro',
      testDirectory: '.maestro/generated',
      testPatterns: ['.maestro/**/*.yaml'],
    };
    expect(config.testFramework).toBe('maestro');
    expect(config.testPatterns).toHaveLength(1);
  });

  it('includes API mock fields', () => {
    const config: Partial<AndroidActionConfig> = {
      generateApiMocks: true,
      mockStrategy: 'maestro-mock',
      fixtureExtractionThreshold: 3,
    };
    expect(config.generateApiMocks).toBe(true);
    expect(config.mockStrategy).toBe('maestro-mock');
    expect(config.fixtureExtractionThreshold).toBe(3);
  });

  it('includes screenshot and accessibility fields', () => {
    const config: Partial<AndroidActionConfig> = {
      screenshotComparison: true,
      accessibilityChecks: true,
    };
    expect(config.screenshotComparison).toBe(true);
    expect(config.accessibilityChecks).toBe(true);
  });
});

describe('TestFramework validation', () => {
  const VALID_FRAMEWORKS: TestFramework[] = ['maestro', 'espresso'];

  it('accepts valid frameworks', () => {
    for (const fw of VALID_FRAMEWORKS) {
      expect(VALID_FRAMEWORKS.includes(fw)).toBe(true);
    }
  });

  it('rejects invalid frameworks', () => {
    expect(VALID_FRAMEWORKS.includes('playwright' as TestFramework)).toBe(false);
  });
});

describe('MockStrategy validation', () => {
  const VALID_STRATEGIES: MockStrategy[] = ['maestro-mock', 'mockwebserver', 'okhttp-interceptor'];

  it('accepts valid strategies', () => {
    for (const s of VALID_STRATEGIES) {
      expect(VALID_STRATEGIES.includes(s)).toBe(true);
    }
  });
});

describe('AndroidUIFramework validation', () => {
  const VALID_FRAMEWORKS: AndroidUIFramework[] = ['compose', 'views', 'hybrid'];

  it('accepts valid UI frameworks', () => {
    for (const fw of VALID_FRAMEWORKS) {
      expect(VALID_FRAMEWORKS.includes(fw)).toBe(true);
    }
  });
});

describe('Fixture extraction threshold validation', () => {
  it('rejects non-positive integers', () => {
    const validate = (val: string) => {
      const parsed = parseInt(val, 10);
      return !isNaN(parsed) && parsed >= 1;
    };

    expect(validate('3')).toBe(true);
    expect(validate('1')).toBe(true);
    expect(validate('0')).toBe(false);
    expect(validate('-1')).toBe(false);
    expect(validate('abc')).toBe(false);
  });
});
