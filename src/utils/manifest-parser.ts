import type { ActivityInfo } from '../types';

export interface ManifestParseResult {
  activities: ActivityInfo[];
  permissions: string[];
  launcherActivity?: string;
}

export class ManifestParser {
  static parse(content: string): ManifestParseResult {
    const activities = ManifestParser.parseActivities(content);
    const permissions = ManifestParser.parsePermissions(content);
    const launcherActivity = activities.find((a) => a.isLauncher)?.name;

    return { activities, permissions, launcherActivity };
  }

  private static parseActivities(content: string): ActivityInfo[] {
    const activities: ActivityInfo[] = [];

    // Match <activity ...> ... </activity> or self-closing <activity ... />
    const activityRegex = /<activity\b([^>]*?)(?:\/>|>([\s\S]*?)<\/activity>)/gi;
    let match: RegExpExecArray | null;

    while ((match = activityRegex.exec(content)) !== null) {
      const attrs = match[1];
      const body = match[2] ?? '';

      const name = ManifestParser.extractAttribute(attrs, 'android:name');
      if (!name) continue;

      const exportedAttr = ManifestParser.extractAttribute(attrs, 'android:exported');
      const intentFilters = ManifestParser.parseIntentFilters(body);
      const isLauncher = ManifestParser.hasLauncherIntent(body);

      activities.push({
        name,
        isExported: exportedAttr === 'true',
        isLauncher,
        intentFilters,
      });
    }

    return activities;
  }

  private static parsePermissions(content: string): string[] {
    const permissions: string[] = [];
    const permRegex = /<uses-permission\s+android:name="([^"]+)"\s*\/?>/gi;
    let match: RegExpExecArray | null;

    while ((match = permRegex.exec(content)) !== null) {
      permissions.push(match[1]);
    }

    return permissions;
  }

  private static parseIntentFilters(body: string): string[] {
    const actions: string[] = [];
    const actionRegex = /<action\s+android:name="([^"]+)"\s*\/?>/gi;
    let match: RegExpExecArray | null;

    while ((match = actionRegex.exec(body)) !== null) {
      actions.push(match[1]);
    }

    return actions;
  }

  private static hasLauncherIntent(body: string): boolean {
    // Must have both MAIN action and LAUNCHER category within an intent-filter
    const intentFilterRegex = /<intent-filter\b[^>]*>([\s\S]*?)<\/intent-filter>/gi;
    let match: RegExpExecArray | null;

    while ((match = intentFilterRegex.exec(body)) !== null) {
      const filterContent = match[1];
      const hasMain = /android:name="android\.intent\.action\.MAIN"/i.test(filterContent);
      const hasLauncher = /android:name="android\.intent\.category\.LAUNCHER"/i.test(filterContent);
      if (hasMain && hasLauncher) return true;
    }

    return false;
  }

  private static extractAttribute(attrs: string, attrName: string): string | undefined {
    const escaped = attrName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(`${escaped}="([^"]*)"`, 'i');
    const match = regex.exec(attrs);
    return match?.[1];
  }
}
