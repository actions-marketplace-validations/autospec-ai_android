import { ManifestParser } from '../src/utils/manifest-parser';

describe('ManifestParser', () => {
  it('should parse a basic manifest with one activity', () => {
    const manifest = `
      <manifest xmlns:android="http://schemas.android.com/apk/res/android"
          package="com.example.app">
        <application>
          <activity android:name=".MainActivity" android:exported="true">
            <intent-filter>
              <action android:name="android.intent.action.MAIN" />
              <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>
          </activity>
        </application>
      </manifest>`;

    const result = ManifestParser.parse(manifest);

    expect(result.activities).toHaveLength(1);
    expect(result.activities[0].name).toBe('.MainActivity');
    expect(result.activities[0].isLauncher).toBe(true);
    expect(result.activities[0].isExported).toBe(true);
    expect(result.launcherActivity).toBe('.MainActivity');
  });

  it('should parse multiple activities', () => {
    const manifest = `
      <manifest xmlns:android="http://schemas.android.com/apk/res/android"
          package="com.example.app">
        <application>
          <activity android:name=".MainActivity" android:exported="true">
            <intent-filter>
              <action android:name="android.intent.action.MAIN" />
              <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>
          </activity>
          <activity android:name=".SettingsActivity" android:exported="false" />
          <activity android:name=".ProfileActivity" android:exported="true">
            <intent-filter>
              <action android:name="android.intent.action.VIEW" />
            </intent-filter>
          </activity>
        </application>
      </manifest>`;

    const result = ManifestParser.parse(manifest);

    expect(result.activities).toHaveLength(3);
    expect(result.activities[0].name).toBe('.MainActivity');
    expect(result.activities[1].name).toBe('.SettingsActivity');
    expect(result.activities[2].name).toBe('.ProfileActivity');
  });

  it('should detect launcher activity correctly', () => {
    const manifest = `
      <manifest xmlns:android="http://schemas.android.com/apk/res/android">
        <application>
          <activity android:name=".SplashActivity" android:exported="true">
            <intent-filter>
              <action android:name="android.intent.action.MAIN" />
              <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>
          </activity>
          <activity android:name=".HomeActivity" android:exported="false" />
        </application>
      </manifest>`;

    const result = ManifestParser.parse(manifest);

    expect(result.launcherActivity).toBe('.SplashActivity');
    expect(result.activities[0].isLauncher).toBe(true);
    expect(result.activities[1].isLauncher).toBe(false);
  });

  it('should not mark as launcher if only MAIN action without LAUNCHER category', () => {
    const manifest = `
      <manifest xmlns:android="http://schemas.android.com/apk/res/android">
        <application>
          <activity android:name=".MainActivity" android:exported="true">
            <intent-filter>
              <action android:name="android.intent.action.MAIN" />
            </intent-filter>
          </activity>
        </application>
      </manifest>`;

    const result = ManifestParser.parse(manifest);

    expect(result.activities[0].isLauncher).toBe(false);
    expect(result.launcherActivity).toBeUndefined();
  });

  it('should extract permissions', () => {
    const manifest = `
      <manifest xmlns:android="http://schemas.android.com/apk/res/android">
        <uses-permission android:name="android.permission.INTERNET" />
        <uses-permission android:name="android.permission.CAMERA" />
        <uses-permission android:name="android.permission.ACCESS_FINE_LOCATION" />
        <application>
          <activity android:name=".MainActivity" android:exported="true" />
        </application>
      </manifest>`;

    const result = ManifestParser.parse(manifest);

    expect(result.permissions).toEqual([
      'android.permission.INTERNET',
      'android.permission.CAMERA',
      'android.permission.ACCESS_FINE_LOCATION',
    ]);
  });

  it('should detect exported activities', () => {
    const manifest = `
      <manifest xmlns:android="http://schemas.android.com/apk/res/android">
        <application>
          <activity android:name=".PublicActivity" android:exported="true" />
          <activity android:name=".PrivateActivity" android:exported="false" />
          <activity android:name=".DefaultActivity" />
        </application>
      </manifest>`;

    const result = ManifestParser.parse(manifest);

    expect(result.activities[0].isExported).toBe(true);
    expect(result.activities[1].isExported).toBe(false);
    expect(result.activities[2].isExported).toBe(false);
  });

  it('should parse intent filters and extract actions', () => {
    const manifest = `
      <manifest xmlns:android="http://schemas.android.com/apk/res/android">
        <application>
          <activity android:name=".DeepLinkActivity" android:exported="true">
            <intent-filter>
              <action android:name="android.intent.action.VIEW" />
              <category android:name="android.intent.category.DEFAULT" />
              <category android:name="android.intent.category.BROWSABLE" />
            </intent-filter>
            <intent-filter>
              <action android:name="android.intent.action.SEND" />
            </intent-filter>
          </activity>
        </application>
      </manifest>`;

    const result = ManifestParser.parse(manifest);

    expect(result.activities[0].intentFilters).toEqual([
      'android.intent.action.VIEW',
      'android.intent.action.SEND',
    ]);
  });

  it('should handle fully qualified activity names', () => {
    const manifest = `
      <manifest xmlns:android="http://schemas.android.com/apk/res/android">
        <application>
          <activity android:name="com.example.app.MainActivity" android:exported="true" />
        </application>
      </manifest>`;

    const result = ManifestParser.parse(manifest);

    expect(result.activities[0].name).toBe('com.example.app.MainActivity');
  });

  it('should handle short (dot-prefixed) activity names', () => {
    const manifest = `
      <manifest xmlns:android="http://schemas.android.com/apk/res/android">
        <application>
          <activity android:name=".MainActivity" android:exported="true" />
        </application>
      </manifest>`;

    const result = ManifestParser.parse(manifest);

    expect(result.activities[0].name).toBe('.MainActivity');
  });

  it('should handle empty manifest', () => {
    const manifest = `
      <manifest xmlns:android="http://schemas.android.com/apk/res/android">
        <application>
        </application>
      </manifest>`;

    const result = ManifestParser.parse(manifest);

    expect(result.activities).toEqual([]);
    expect(result.permissions).toEqual([]);
    expect(result.launcherActivity).toBeUndefined();
  });

  it('should handle minimal manifest with no application tag', () => {
    const manifest = `<manifest xmlns:android="http://schemas.android.com/apk/res/android" />`;

    const result = ManifestParser.parse(manifest);

    expect(result.activities).toEqual([]);
    expect(result.permissions).toEqual([]);
    expect(result.launcherActivity).toBeUndefined();
  });

  it('should handle multi-line activity tags', () => {
    const manifest = `
      <manifest xmlns:android="http://schemas.android.com/apk/res/android">
        <application>
          <activity
              android:name=".MainActivity"
              android:exported="true"
              android:label="@string/app_name"
              android:theme="@style/AppTheme">
            <intent-filter>
              <action android:name="android.intent.action.MAIN" />
              <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>
          </activity>
        </application>
      </manifest>`;

    const result = ManifestParser.parse(manifest);

    expect(result.activities).toHaveLength(1);
    expect(result.activities[0].name).toBe('.MainActivity');
    expect(result.activities[0].isExported).toBe(true);
    expect(result.activities[0].isLauncher).toBe(true);
  });

  it('should handle self-closing activity tags', () => {
    const manifest = `
      <manifest xmlns:android="http://schemas.android.com/apk/res/android">
        <application>
          <activity android:name=".SimpleActivity" android:exported="false" />
        </application>
      </manifest>`;

    const result = ManifestParser.parse(manifest);

    expect(result.activities).toHaveLength(1);
    expect(result.activities[0].name).toBe('.SimpleActivity');
    expect(result.activities[0].isExported).toBe(false);
    expect(result.activities[0].isLauncher).toBe(false);
    expect(result.activities[0].intentFilters).toEqual([]);
  });

  it('should return no launcher if none has both MAIN and LAUNCHER', () => {
    const manifest = `
      <manifest xmlns:android="http://schemas.android.com/apk/res/android">
        <application>
          <activity android:name=".ActivityA" android:exported="true">
            <intent-filter>
              <action android:name="android.intent.action.MAIN" />
            </intent-filter>
          </activity>
          <activity android:name=".ActivityB" android:exported="true">
            <intent-filter>
              <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>
          </activity>
        </application>
      </manifest>`;

    const result = ManifestParser.parse(manifest);

    expect(result.launcherActivity).toBeUndefined();
    expect(result.activities[0].isLauncher).toBe(false);
    expect(result.activities[1].isLauncher).toBe(false);
  });
});
