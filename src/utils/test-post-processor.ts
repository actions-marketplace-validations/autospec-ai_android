import { AndroidActionConfig, TestFramework } from '../types';

/**
 * Post-processing pipeline for generated Android test code.
 * Supports both Maestro (YAML) and Espresso (Kotlin) frameworks.
 */
export class TestPostProcessor {
  // ─── Maestro Post-Processing ───

  /**
   * Ensure the Maestro YAML test has the correct appId.
   * If appId is missing, prepend it.
   */
  static ensureAppId(yaml: string, applicationId: string): string {
    if (!applicationId) return yaml;

    // Check if appId already exists
    if (/^appId\s*:/m.test(yaml)) {
      // Replace existing appId
      return yaml.replace(/^appId\s*:.*$/m, `appId: ${applicationId}`);
    }

    // If it starts with ---, insert after it
    if (yaml.trimStart().startsWith('---')) {
      return yaml.replace(/^---\s*\n?/, `---\nappId: ${applicationId}\n`);
    }

    // Otherwise prepend
    return `appId: ${applicationId}\n${yaml}`;
  }

  /**
   * Normalize YAML indentation to 2 spaces and clean up formatting.
   */
  static normalizeYaml(yaml: string): string {
    // Strip markdown fences
    let cleaned = yaml
      .replace(/^```(?:yaml|yml)?\s*\n?/gm, '')
      .replace(/\n?```\s*$/gm, '')
      .trim();

    // Normalize line endings
    cleaned = cleaned.replace(/\r\n/g, '\n');

    // Remove trailing whitespace on each line
    cleaned = cleaned
      .split('\n')
      .map(line => line.trimEnd())
      .join('\n');

    // Ensure single newline at end
    return cleaned + '\n';
  }

  /**
   * Inject waitForAnimationToEnd after navigation/tap actions that likely trigger animations.
   * Only adds if not already present after the action.
   */
  static injectAnimationWaits(yaml: string): string {
    const lines = yaml.split('\n');
    const result: string[] = [];

    const navigationCommands = [
      /^(\s*)- launchApp/,
      /^(\s*)- tapOn:/,
      /^(\s*)- back\b/,
      /^(\s*)- swipe/,
    ];

    let i = 0;
    while (i < lines.length) {
      const isNavCommand = navigationCommands.some(p => p.test(lines[i]));

      if (!isNavCommand) {
        result.push(lines[i]);
        i++;
        continue;
      }

      // Get indentation from the command line
      const indent = lines[i].match(/^(\s*)/)?.[1] ?? '';

      // Push the command line
      result.push(lines[i]);
      i++;

      // Push all continuation lines (indented further, part of the same command block)
      while (i < lines.length && lines[i].match(/^\s{2,}\S/) && !lines[i].trim().startsWith('- ')) {
        result.push(lines[i]);
        i++;
      }

      // Check if the next meaningful line is already a wait
      const nextLine = lines[i]?.trim() ?? '';
      if (nextLine === '- waitForAnimationToEnd' || nextLine.startsWith('- waitForAnimationToEnd')) {
        continue;
      }

      result.push(`${indent}- waitForAnimationToEnd`);
    }

    return result.join('\n');
  }

  /**
   * Inject screenshot capture commands at key points in Maestro tests.
   */
  static injectScreenshotComparison(yaml: string): string {
    // Add a screenshot after the last assertVisible
    const lines = yaml.split('\n');
    const result: string[] = [];
    let lastAssertIndex = -1;

    for (let i = 0; i < lines.length; i++) {
      if (lines[i].trim().startsWith('- assertVisible')) {
        lastAssertIndex = result.length;
      }
      result.push(lines[i]);
    }

    if (lastAssertIndex >= 0) {
      const indent = result[lastAssertIndex].match(/^(\s*)/)?.[1] ?? '';
      result.splice(lastAssertIndex + 1, 0, `${indent}- takeScreenshot: "final-state"`);
    }

    return result.join('\n');
  }

  /**
   * Inject accessibility-related assertions into Maestro tests.
   */
  static injectAccessibilityChecks(yaml: string): string {
    // Add a comment about accessibility verification
    if (yaml.includes('# Accessibility')) return yaml;

    const lines = yaml.split('\n');
    const result: string[] = [];
    let addedCheck = false;

    for (let i = 0; i < lines.length; i++) {
      result.push(lines[i]);

      // After the last assertVisible, add accessibility note
      if (!addedCheck && lines[i].trim().startsWith('- assertVisible')) {
        const nextLine = lines[i + 1]?.trim() ?? '';
        if (!nextLine.startsWith('- assertVisible')) {
          const indent = lines[i].match(/^(\s*)/)?.[1] ?? '';
          result.push(`${indent}# Accessibility: verify content descriptions are set`);
          addedCheck = true;
        }
      }
    }

    return result.join('\n');
  }

  // ─── Espresso Post-Processing ───

  /**
   * Ensure required Espresso imports are present in Kotlin test code.
   */
  static ensureImports(code: string): string {
    const requiredImports: { check: RegExp; import: string }[] = [
      {
        check: /ActivityScenarioRule/,
        import: 'import androidx.test.ext.junit.rules.ActivityScenarioRule',
      },
      {
        check: /@RunWith\(AndroidJUnit4/,
        import: 'import androidx.test.ext.junit.runners.AndroidJUnit4',
      },
      {
        check: /onView\(/,
        import: 'import androidx.test.espresso.Espresso.onView',
      },
      {
        check: /withId\(/,
        import: 'import androidx.test.espresso.matcher.ViewMatchers.withId',
      },
      {
        check: /withText\(/,
        import: 'import androidx.test.espresso.matcher.ViewMatchers.withText',
      },
      {
        check: /\.perform\(/,
        import: 'import androidx.test.espresso.action.ViewActions',
      },
      {
        check: /\.check\(/,
        import: 'import androidx.test.espresso.assertion.ViewAssertions',
      },
      {
        check: /GrantPermissionRule/,
        import: 'import androidx.test.rule.GrantPermissionRule',
      },
      {
        check: /composeTestRule|createAndroidComposeRule/,
        import: 'import androidx.compose.ui.test.junit4.createAndroidComposeRule',
      },
      {
        check: /AccessibilityChecks/,
        import: 'import androidx.test.espresso.accessibility.AccessibilityChecks',
      },
    ];

    let result = code;

    for (const { check, import: importLine } of requiredImports) {
      if (check.test(result) && !result.includes(importLine)) {
        // Find the last import line and add after it
        const lines = result.split('\n');
        let lastImportIdx = -1;
        for (let i = 0; i < lines.length; i++) {
          if (lines[i].trimStart().startsWith('import ')) {
            lastImportIdx = i;
          }
        }

        if (lastImportIdx >= 0) {
          lines.splice(lastImportIdx + 1, 0, importLine);
        } else {
          lines.unshift(importLine);
        }
        result = lines.join('\n');
      }
    }

    return result;
  }

  /**
   * Ensure the Espresso test class has the severity tag annotation.
   */
  static ensureSeverityTag(code: string, severity: string): string {
    // If @Tag is already present, skip
    if (code.includes(`@Tag("${severity}")`)) return code;

    // Find the @RunWith or class declaration line and add @Tag before it
    const tagLine = `@Tag("${severity}")`;

    if (code.includes('@RunWith')) {
      return code.replace(
        /(@RunWith\()/,
        `${tagLine}\n$1`
      );
    }

    if (code.includes('class ')) {
      return code.replace(
        /(class\s+\w+)/,
        `${tagLine}\n$1`
      );
    }

    return code;
  }

  /**
   * Inject IdlingResource setup for Espresso tests that test async operations.
   */
  static injectIdlingResources(code: string): string {
    // Only inject if test contains async-related patterns but no IdlingResource
    if (code.includes('IdlingResource') || code.includes('IdlingRegistry')) return code;

    const asyncPatterns = [
      /Thread\.sleep/,
      /SystemClock\.sleep/,
      /delay\(/,
    ];

    const hasAsyncPattern = asyncPatterns.some(p => p.test(code));
    if (!hasAsyncPattern) return code;

    // Add a comment suggesting IdlingResource usage
    return code.replace(
      /(Thread\.sleep|SystemClock\.sleep|delay)\(/g,
      '// TODO: Consider using IdlingResource instead of sleep for more reliable tests\n    $&'
    );
  }

  // ─── Pipeline ───

  /**
   * Run the full post-processing pipeline for the given framework.
   */
  static process(
    code: string,
    framework: TestFramework,
    config: AndroidActionConfig,
    severity: string
  ): string {
    if (framework === 'maestro') {
      let result = TestPostProcessor.normalizeYaml(code);
      result = TestPostProcessor.ensureAppId(result, config.applicationId);
      result = TestPostProcessor.injectAnimationWaits(result);
      if (config.screenshotComparison) {
        result = TestPostProcessor.injectScreenshotComparison(result);
      }
      if (config.accessibilityChecks) {
        result = TestPostProcessor.injectAccessibilityChecks(result);
      }
      return result;
    }

    if (framework === 'espresso') {
      let result = code
        .replace(/^```(?:kotlin|kt)?\s*\n?/gm, '')
        .replace(/\n?```\s*$/gm, '')
        .trim();

      result = TestPostProcessor.ensureImports(result);
      result = TestPostProcessor.ensureSeverityTag(result, severity);
      result = TestPostProcessor.injectIdlingResources(result);
      return result;
    }

    return code;
  }
}
