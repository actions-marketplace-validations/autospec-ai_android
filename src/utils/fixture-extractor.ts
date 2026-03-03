import * as path from 'path';
import { ExtractedFixture, GeneratedTest, TestFramework } from '../types';

/**
 * Extracts inline API mock blocks from tests into shared fixture files
 * when the number of mock blocks exceeds a configurable threshold.
 *
 * Supports both Maestro (YAML mock server blocks) and Espresso (MockWebServer enqueue blocks).
 */
export class FixtureExtractor {
  static extractFixtures(
    tests: GeneratedTest[],
    threshold: number,
    testDirectory: string,
    framework: TestFramework = 'maestro'
  ): ExtractedFixture[] {
    if (framework === 'maestro') {
      return FixtureExtractor.extractMaestroFixtures(tests, threshold, testDirectory);
    }
    return FixtureExtractor.extractEspressoFixtures(tests, threshold, testDirectory);
  }

  // ─── Maestro Fixture Extraction ───

  private static extractMaestroFixtures(
    tests: GeneratedTest[],
    threshold: number,
    testDirectory: string
  ): ExtractedFixture[] {
    const fixtures: ExtractedFixture[] = [];

    for (const test of tests) {
      const mockBlocks = FixtureExtractor.findMaestroMockBlocks(test.content);

      if (mockBlocks.length <= threshold) continue;

      const fixtureName = test.filename.replace(/\.yaml$/, '-mocks.yaml').replace(/\.yml$/, '-mocks.yml');
      const fixtureDir = path.join(testDirectory, 'fixtures');
      const fixturePath = path.join(fixtureDir, fixtureName);

      const fixtureContent = [
        '# Auto-extracted API mocks from ' + test.filename,
        '',
        ...mockBlocks.map(block => block.trim()),
        '',
      ].join('\n');

      fixtures.push({
        filepath: fixturePath,
        content: fixtureContent,
        sourceTestFile: test.filepath,
      });

      let rewritten = test.content;
      for (const block of mockBlocks) {
        rewritten = rewritten.replace(block, '');
      }
      rewritten = rewritten.replace(/\n{3,}/g, '\n\n');
      test.content = rewritten;
    }

    return fixtures;
  }

  /**
   * Find `- mockServer:` blocks in Maestro YAML.
   */
  static findMaestroMockBlocks(yaml: string): string[] {
    const blocks: string[] = [];
    const lines = yaml.split('\n');
    let i = 0;

    while (i < lines.length) {
      const trimmed = lines[i].trim();
      if (trimmed.startsWith('- mockServer:') || trimmed === '- mockServer:') {
        const startIdx = i;
        const indent = lines[i].search(/\S/);
        i++;

        while (i < lines.length) {
          const line = lines[i];
          if (line.trim() === '') {
            i++;
            continue;
          }
          const currentIndent = line.search(/\S/);
          if (currentIndent <= indent && line.trim().startsWith('- ')) {
            break;
          }
          i++;
        }

        blocks.push(lines.slice(startIdx, i).join('\n'));
      } else {
        i++;
      }
    }

    return blocks;
  }

  // ─── Espresso Fixture Extraction ───

  private static extractEspressoFixtures(
    tests: GeneratedTest[],
    threshold: number,
    testDirectory: string
  ): ExtractedFixture[] {
    const fixtures: ExtractedFixture[] = [];

    for (const test of tests) {
      const enqueueBlocks = FixtureExtractor.findMockWebServerBlocks(test.content);

      if (enqueueBlocks.length <= threshold) continue;

      const fixtureName = test.filename.replace(/\.kt$/, 'Mocks.kt');
      const fixtureDir = path.join(testDirectory, 'fixtures');
      const fixturePath = path.join(fixtureDir, fixtureName);

      const mockCode = enqueueBlocks
        .map(block => `    ${block.trim()}`)
        .join('\n\n');

      const fixtureContent = [
        `import okhttp3.mockwebserver.MockResponse`,
        `import okhttp3.mockwebserver.MockWebServer`,
        '',
        `/**`,
        ` * Auto-extracted API mocks from ${test.filename}`,
        ` */`,
        `fun MockWebServer.setupMocks() {`,
        mockCode,
        `}`,
        '',
      ].join('\n');

      fixtures.push({
        filepath: fixturePath,
        content: fixtureContent,
        sourceTestFile: test.filepath,
      });

      let rewritten = test.content;
      for (const block of enqueueBlocks) {
        rewritten = rewritten.replace(block, '');
      }
      rewritten = rewritten.replace(/\n{3,}/g, '\n\n');

      if (!rewritten.includes('setupMocks')) {
        rewritten = rewritten.replace(
          /(mockWebServer\s*=\s*MockWebServer\(\))/,
          '$1\n        mockWebServer.setupMocks()'
        );
      }

      test.content = rewritten;
    }

    return fixtures;
  }

  /**
   * Find `mockWebServer.enqueue(...)` blocks in Kotlin code using brace-depth counting.
   */
  static findMockWebServerBlocks(code: string): string[] {
    const blocks: string[] = [];
    const pattern = /mockWebServer\s*\.\s*enqueue\s*\(/g;
    let match: RegExpExecArray | null;

    while ((match = pattern.exec(code)) !== null) {
      const startIndex = match.index;
      let depth = 0;
      let foundFirstParen = false;
      let endIndex = startIndex;

      for (let i = match.index + match[0].length - 1; i < code.length; i++) {
        const char = code[i];
        if (char === '(') {
          depth++;
          foundFirstParen = true;
        } else if (char === ')') {
          depth--;
          if (foundFirstParen && depth === 0) {
            endIndex = i + 1;
            if (code[endIndex] === '\n') endIndex++;
            break;
          }
        }
      }

      if (endIndex > startIndex) {
        blocks.push(code.slice(startIndex, endIndex));
      }
    }

    return blocks;
  }
}
