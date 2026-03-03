import { GradleAnalyzer } from '../src/utils/gradle-analyzer';

describe('GradleAnalyzer', () => {
  describe('minSdk extraction', () => {
    it('should extract minSdk with space syntax', () => {
      const result = GradleAnalyzer.analyze('minSdk 24');
      expect(result.minSdk).toBe(24);
    });

    it('should extract minSdk with equals syntax', () => {
      const result = GradleAnalyzer.analyze('minSdk = 24');
      expect(result.minSdk).toBe(24);
    });

    it('should extract minSdkVersion with space syntax', () => {
      const result = GradleAnalyzer.analyze('minSdkVersion 21');
      expect(result.minSdk).toBe(21);
    });

    it('should extract minSdkVersion with equals syntax', () => {
      const result = GradleAnalyzer.analyze('minSdkVersion = 21');
      expect(result.minSdk).toBe(21);
    });
  });

  describe('targetSdk extraction', () => {
    it('should extract targetSdk with space syntax', () => {
      const result = GradleAnalyzer.analyze('targetSdk 34');
      expect(result.targetSdk).toBe(34);
    });

    it('should extract targetSdk with equals syntax', () => {
      const result = GradleAnalyzer.analyze('targetSdk = 34');
      expect(result.targetSdk).toBe(34);
    });

    it('should extract targetSdkVersion with space syntax', () => {
      const result = GradleAnalyzer.analyze('targetSdkVersion 33');
      expect(result.targetSdk).toBe(33);
    });

    it('should extract targetSdkVersion with equals syntax', () => {
      const result = GradleAnalyzer.analyze('targetSdkVersion = 33');
      expect(result.targetSdk).toBe(33);
    });
  });

  describe('compileSdk extraction', () => {
    it('should extract compileSdk with space syntax', () => {
      const result = GradleAnalyzer.analyze('compileSdk 34');
      expect(result.compileSdk).toBe(34);
    });

    it('should extract compileSdk with equals syntax', () => {
      const result = GradleAnalyzer.analyze('compileSdk = 34');
      expect(result.compileSdk).toBe(34);
    });

    it('should extract compileSdkVersion with space syntax', () => {
      const result = GradleAnalyzer.analyze('compileSdkVersion 33');
      expect(result.compileSdk).toBe(33);
    });

    it('should extract compileSdkVersion with equals syntax', () => {
      const result = GradleAnalyzer.analyze('compileSdkVersion = 33');
      expect(result.compileSdk).toBe(33);
    });
  });

  describe('applicationId extraction', () => {
    it('should extract applicationId with double quotes', () => {
      const result = GradleAnalyzer.analyze('applicationId "com.example.myapp"');
      expect(result.applicationId).toBe('com.example.myapp');
    });

    it('should extract applicationId with single quotes', () => {
      const result = GradleAnalyzer.analyze("applicationId 'com.example.myapp'");
      expect(result.applicationId).toBe('com.example.myapp');
    });

    it('should extract applicationId with equals and double quotes', () => {
      const result = GradleAnalyzer.analyze('applicationId = "com.example.app"');
      expect(result.applicationId).toBe('com.example.app');
    });

    it('should extract applicationId with equals and single quotes', () => {
      const result = GradleAnalyzer.analyze("applicationId = 'com.example.app'");
      expect(result.applicationId).toBe('com.example.app');
    });
  });

  describe('Compose detection', () => {
    it('should detect Compose from implementation dependency', () => {
      const result = GradleAnalyzer.analyze(
        'implementation("androidx.compose.ui:ui:1.5.0")',
      );
      expect(result.usesCompose).toBe(true);
    });

    it('should detect Compose from Groovy implementation dependency', () => {
      const result = GradleAnalyzer.analyze(
        "implementation 'androidx.compose.material3:material3:1.1.0'",
      );
      expect(result.usesCompose).toBe(true);
    });

    it('should detect Compose from compose = true', () => {
      const result = GradleAnalyzer.analyze('compose = true');
      expect(result.usesCompose).toBe(true);
    });

    it('should detect Compose from isCompose = true', () => {
      const result = GradleAnalyzer.analyze('isCompose = true');
      expect(result.usesCompose).toBe(true);
    });

    it('should detect Compose from buildFeatures block', () => {
      const content = `
        buildFeatures {
            compose true
        }
      `;
      const result = GradleAnalyzer.analyze(content);
      expect(result.usesCompose).toBe(true);
    });

    it('should not detect Compose when not present', () => {
      const result = GradleAnalyzer.analyze('implementation "androidx.core:core-ktx:1.12.0"');
      expect(result.usesCompose).toBeUndefined();
    });
  });

  describe('Navigation detection', () => {
    it('should detect Navigation from dependency', () => {
      const result = GradleAnalyzer.analyze(
        'implementation("androidx.navigation:navigation-compose:2.7.0")',
      );
      expect(result.usesNavigation).toBe(true);
    });

    it('should detect Navigation from Groovy dependency', () => {
      const result = GradleAnalyzer.analyze(
        "implementation 'androidx.navigation:navigation-fragment-ktx:2.7.0'",
      );
      expect(result.usesNavigation).toBe(true);
    });

    it('should not detect Navigation when not present', () => {
      const result = GradleAnalyzer.analyze('implementation "androidx.core:core-ktx:1.12.0"');
      expect(result.usesNavigation).toBeUndefined();
    });
  });

  describe('Hilt detection', () => {
    it('should detect Hilt from dagger.hilt dependency', () => {
      const result = GradleAnalyzer.analyze(
        'implementation("com.google.dagger.hilt:hilt-android:2.48")',
      );
      expect(result.usesHilt).toBe(true);
    });

    it('should detect Hilt from hilt-android dependency', () => {
      const result = GradleAnalyzer.analyze(
        'implementation "com.google.dagger:hilt-android:2.48"',
      );
      expect(result.usesHilt).toBe(true);
    });

    it('should detect Hilt from plugin id', () => {
      const result = GradleAnalyzer.analyze(
        'id("dagger.hilt.android.plugin")',
      );
      expect(result.usesHilt).toBe(true);
    });

    it('should detect Hilt from plugin id with single quotes', () => {
      const result = GradleAnalyzer.analyze(
        "id('dagger.hilt.android.plugin')",
      );
      expect(result.usesHilt).toBe(true);
    });

    it('should not detect Hilt when not present', () => {
      const result = GradleAnalyzer.analyze('implementation "androidx.core:core-ktx:1.12.0"');
      expect(result.usesHilt).toBeUndefined();
    });
  });

  describe('complete build.gradle file', () => {
    it('should extract all fields from a complete Groovy build.gradle', () => {
      const content = `
plugins {
    id 'com.android.application'
    id 'org.jetbrains.kotlin.android'
    id('dagger.hilt.android.plugin')
}

android {
    namespace 'com.example.myapp'
    compileSdkVersion 34

    defaultConfig {
        applicationId "com.example.myapp"
        minSdkVersion 24
        targetSdkVersion 34
        versionCode 1
        versionName "1.0"
    }

    buildFeatures {
        compose true
    }
}

dependencies {
    implementation 'androidx.compose.ui:ui:1.5.0'
    implementation 'androidx.compose.material3:material3:1.1.0'
    implementation 'androidx.navigation:navigation-compose:2.7.0'
    implementation 'com.google.dagger:hilt-android:2.48'
    kapt 'com.google.dagger:hilt-android-compiler:2.48'
}
      `;
      const result = GradleAnalyzer.analyze(content);

      expect(result.minSdk).toBe(24);
      expect(result.targetSdk).toBe(34);
      expect(result.compileSdk).toBe(34);
      expect(result.applicationId).toBe('com.example.myapp');
      expect(result.usesCompose).toBe(true);
      expect(result.usesNavigation).toBe(true);
      expect(result.usesHilt).toBe(true);
    });

    it('should extract all fields from a complete Kotlin DSL build.gradle.kts', () => {
      const content = `
plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
    id("dagger.hilt.android.plugin")
}

android {
    namespace = "com.example.myapp"
    compileSdk = 34

    defaultConfig {
        applicationId = "com.example.myapp"
        minSdk = 24
        targetSdk = 34
        versionCode = 1
        versionName = "1.0"
    }

    buildFeatures {
        compose = true
    }
}

dependencies {
    implementation("androidx.compose.ui:ui:1.5.0")
    implementation("androidx.compose.material3:material3:1.1.0")
    implementation("androidx.navigation:navigation-compose:2.7.0")
    implementation("com.google.dagger:hilt-android:2.48")
    kapt("com.google.dagger:hilt-android-compiler:2.48")
}
      `;
      const result = GradleAnalyzer.analyze(content);

      expect(result.minSdk).toBe(24);
      expect(result.targetSdk).toBe(34);
      expect(result.compileSdk).toBe(34);
      expect(result.applicationId).toBe('com.example.myapp');
      expect(result.usesCompose).toBe(true);
      expect(result.usesNavigation).toBe(true);
      expect(result.usesHilt).toBe(true);
    });
  });

  describe('handling missing fields', () => {
    it('should return empty object for empty content', () => {
      const result = GradleAnalyzer.analyze('');
      expect(result).toEqual({});
    });

    it('should return only the fields that are present', () => {
      const content = `
android {
    compileSdk 34
    defaultConfig {
        minSdk 24
    }
}
      `;
      const result = GradleAnalyzer.analyze(content);

      expect(result.minSdk).toBe(24);
      expect(result.compileSdk).toBe(34);
      expect(result.targetSdk).toBeUndefined();
      expect(result.applicationId).toBeUndefined();
      expect(result.usesCompose).toBeUndefined();
      expect(result.usesNavigation).toBeUndefined();
      expect(result.usesHilt).toBeUndefined();
    });

    it('should handle content with no recognizable patterns', () => {
      const content = `
// Just some comments
// Nothing useful here
      `;
      const result = GradleAnalyzer.analyze(content);
      expect(result).toEqual({});
    });
  });

  describe('Kotlin DSL syntax variations', () => {
    it('should handle set() method syntax for SDK versions', () => {
      const result = GradleAnalyzer.analyze('minSdk = 26');
      expect(result.minSdk).toBe(26);
    });

    it('should handle no space around equals', () => {
      const result = GradleAnalyzer.analyze('minSdk=26');
      expect(result.minSdk).toBe(26);
    });

    it('should handle multiple spaces around equals', () => {
      const result = GradleAnalyzer.analyze('minSdk  =  26');
      expect(result.minSdk).toBe(26);
    });

    it('should handle Kotlin DSL applicationId with equals', () => {
      const result = GradleAnalyzer.analyze('applicationId = "com.example.kts"');
      expect(result.applicationId).toBe('com.example.kts');
    });

    it('should handle buildFeatures with Kotlin DSL', () => {
      const content = `
        buildFeatures {
            compose = true
        }
      `;
      const result = GradleAnalyzer.analyze(content);
      expect(result.usesCompose).toBe(true);
    });
  });
});
