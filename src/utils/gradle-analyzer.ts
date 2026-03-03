import type { AndroidProjectContext } from '../types';

export class GradleAnalyzer {
  static analyze(content: string): Partial<AndroidProjectContext> {
    const result: Partial<AndroidProjectContext> = {};

    const minSdk = GradleAnalyzer.extractSdkVersion(content, 'minSdk');
    if (minSdk !== undefined) result.minSdk = minSdk;

    const targetSdk = GradleAnalyzer.extractSdkVersion(content, 'targetSdk');
    if (targetSdk !== undefined) result.targetSdk = targetSdk;

    const compileSdk = GradleAnalyzer.extractSdkVersion(content, 'compileSdk');
    if (compileSdk !== undefined) result.compileSdk = compileSdk;

    const applicationId = GradleAnalyzer.extractApplicationId(content);
    if (applicationId !== undefined) result.applicationId = applicationId;

    if (GradleAnalyzer.detectCompose(content)) result.usesCompose = true;
    if (GradleAnalyzer.detectNavigation(content)) result.usesNavigation = true;
    if (GradleAnalyzer.detectHilt(content)) result.usesHilt = true;

    return result;
  }

  private static extractSdkVersion(
    content: string,
    prefix: 'minSdk' | 'targetSdk' | 'compileSdk',
  ): number | undefined {
    // Match both short form (minSdk) and long form (minSdkVersion)
    // Handles: minSdk 24, minSdk = 24, minSdkVersion 24, minSdkVersion = 24
    const pattern = new RegExp(
      `${prefix}(?:Version)?\\s*=?\\s*(\\d+)\\b`,
    );
    const match = content.match(pattern);
    return match ? parseInt(match[1], 10) : undefined;
  }

  private static extractApplicationId(content: string): string | undefined {
    // Matches: applicationId "com.example.app", applicationId = "com.example.app"
    // Also with single quotes
    const pattern = /applicationId\s*=?\s*["']([^"']+)["']/;
    const match = content.match(pattern);
    return match ? match[1] : undefined;
  }

  private static detectCompose(content: string): boolean {
    return (
      /implementation\s*[\s(]["'].*compose/i.test(content) ||
      /compose\s*=\s*true/i.test(content) ||
      /isCompose\s*=\s*true/i.test(content) ||
      /buildFeatures\s*\{[^}]*compose\s+true/is.test(content)
    );
  }

  private static detectNavigation(content: string): boolean {
    return /androidx\.navigation/.test(content);
  }

  private static detectHilt(content: string): boolean {
    return (
      /dagger\.hilt/.test(content) ||
      /hilt-android/.test(content) ||
      /id\s*\(\s*["']dagger\.hilt\.android\.plugin["']\s*\)/.test(content)
    );
  }
}
