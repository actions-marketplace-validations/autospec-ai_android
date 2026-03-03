import { FrameworkStrategy, AndroidActionConfig } from '../../types';

export class MaestroStrategy implements FrameworkStrategy {
  readonly name = 'maestro' as const;
  readonly fileExtension = '.yaml';

  readonly systemPrompt = `You are an expert Android test automation engineer specializing in Maestro.
Respond with ONLY valid YAML. No markdown fences, no commentary.
Generate Maestro test flows using YAML syntax.

Key Maestro commands reference:
- appId: The application package identifier (always at the top of the flow)
- launchApp: Launch or relaunch the app
- tapOn: Tap an element by id or text
  - id: "resource_id" (preferred)
  - text: "Button Label"
- inputText: Type text into the focused field
- assertVisible: Assert an element is visible on screen
  - id: "resource_id"
  - text: "Expected Text"
- assertNotVisible: Assert an element is NOT visible
- scroll: Scroll the screen in a direction
- swipe: Swipe in a direction (left, right, up, down)
- back: Press the device back button
- waitForAnimationToEnd: Wait for all animations to finish
- takeScreenshot: Capture a screenshot with a filename
- clearState: Clear app data and state
- openLink: Open a deep link URL

Best practices:
- Use waitForAnimationToEnd after navigation actions and screen transitions
- Prefer id selectors over text selectors for reliability
- Use clearState in setup flows before running tests
- Keep flows focused on a single user journey
- Use descriptive screenshot filenames for visual verification`;

  postProcess(code: string, _config: AndroidActionConfig): string {
    let result = code;

    // Normalize indentation: replace tabs and 4-space indents with 2 spaces
    // (fence-stripping and appId injection are handled by TestPostProcessor.process)
    result = result.replace(/\t/g, '  ');
    result = result.replace(/^( {4})+/gm, (match) => {
      const depth = match.length / 4;
      return '  '.repeat(depth);
    });

    return result;
  }
}
