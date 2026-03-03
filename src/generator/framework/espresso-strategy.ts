import { FrameworkStrategy, AndroidActionConfig } from '../../types';

export class EspressoStrategy implements FrameworkStrategy {
  readonly name = 'espresso' as const;
  readonly fileExtension = '.kt';

  readonly systemPrompt = `You are an expert Android test automation engineer specializing in Espresso.
Respond with ONLY valid Kotlin code. No markdown fences, no commentary.
Generate Espresso UI tests using Kotlin syntax.

Key imports reference:
- androidx.test.espresso.Espresso.* (onView, onData, pressBack, closeSoftKeyboard)
- androidx.test.espresso.matcher.ViewMatchers.* (withId, withText, isDisplayed, isEnabled)
- androidx.test.espresso.action.ViewActions.* (click, typeText, scrollTo, swipeUp, swipeDown)
- androidx.test.espresso.assertion.ViewAssertions.* (matches, doesNotExist)
- androidx.test.ext.junit.runners.AndroidJUnit4
- androidx.test.ext.junit.rules.ActivityScenarioRule

For Jetpack Compose UI testing:
- androidx.compose.ui.test.* (onNodeWithText, onNodeWithTag, performClick, assertIsDisplayed)
- androidx.compose.ui.test.junit4.createAndroidComposeRule

Best practices:
- Use @RunWith(AndroidJUnit4::class) annotation on all test classes
- Use ActivityScenarioRule to launch activities under test
- Use IdlingResource for asynchronous operations and network calls
- Prefer withId() matchers over withText() for reliability
- Use scrollTo() before interacting with off-screen elements
- Close the soft keyboard with closeSoftKeyboard() after text input
- Keep each test method focused on a single behavior
- Use @Before for setup and @After for teardown`;

  postProcess(code: string, _config: AndroidActionConfig): string {
    let result = code;

    // Strip markdown fences
    result = result.replace(/^```(?:kotlin|kt)?\s*\n?/gm, '');
    result = result.replace(/^```\s*$/gm, '');
    result = result.trim();

    // Trim preamble: ensure code starts with package or import
    const packageIndex = result.indexOf('package ');
    const importIndex = result.indexOf('import ');
    const startIndex = packageIndex !== -1 ? packageIndex : importIndex;
    if (startIndex > 0) {
      result = result.substring(startIndex);
    }

    // Inject missing imports if needed
    const missingImports: string[] = [];

    if (
      result.includes('ActivityScenarioRule') &&
      !result.includes('import androidx.test.ext.junit.rules.ActivityScenarioRule')
    ) {
      missingImports.push('import androidx.test.ext.junit.rules.ActivityScenarioRule');
    }

    if (
      result.includes('@RunWith') &&
      !result.includes('import androidx.test.ext.junit.runners.AndroidJUnit4')
    ) {
      missingImports.push('import androidx.test.ext.junit.runners.AndroidJUnit4');
    }

    if (missingImports.length > 0) {
      // Find the position to inject imports (after the last existing import)
      const lines = result.split('\n');
      let lastImportIndex = -1;
      for (let i = 0; i < lines.length; i++) {
        if (lines[i].startsWith('import ')) {
          lastImportIndex = i;
        }
      }

      if (lastImportIndex !== -1) {
        lines.splice(lastImportIndex + 1, 0, ...missingImports);
      } else {
        // No imports found, add before the first non-package line
        const packageLineIndex = lines.findIndex((line) => line.startsWith('package '));
        const insertAt = packageLineIndex !== -1 ? packageLineIndex + 1 : 0;
        lines.splice(insertAt, 0, '', ...missingImports);
      }

      result = lines.join('\n');
    }

    return result;
  }
}
