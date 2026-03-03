import { FileDiff, ClassifiedFile, AndroidFileCategory } from '../types';

interface ClassificationRule {
  category: AndroidFileCategory;
  uiImpact: 'direct' | 'indirect' | 'none';
  contentPatterns?: RegExp[];
  filenamePatterns?: RegExp[];
}

const rules: ClassificationRule[] = [
  // Content-based rules first (higher priority)
  {
    category: 'composable',
    uiImpact: 'direct',
    contentPatterns: [/@Composable/],
  },
  {
    category: 'di-module',
    uiImpact: 'none',
    contentPatterns: [/@Module/, /@Provides/, /@Binds/],
    filenamePatterns: [/\/(?:di|hilt|dagger)\/.*Module\.(kt|java)$/],
  },
  {
    category: 'data-class',
    uiImpact: 'none',
    contentPatterns: [/data class /],
  },
  {
    category: 'activity',
    uiImpact: 'direct',
    contentPatterns: [/:\s*(?:AppCompatActivity|ComponentActivity)\s*\(/],
    filenamePatterns: [/Activity\.(kt|java)$/, /\/activity\//],
  },
  {
    category: 'fragment',
    uiImpact: 'direct',
    contentPatterns: [/:\s*Fragment\s*\(/],
    filenamePatterns: [/Fragment\.(kt|java)$/],
  },
  {
    category: 'viewmodel',
    uiImpact: 'indirect',
    contentPatterns: [/:\s*(?:ViewModel|AndroidViewModel)\s*\(/],
    filenamePatterns: [/ViewModel\.(kt|java)$/],
  },
  {
    category: 'service',
    uiImpact: 'none',
    contentPatterns: [/:\s*(?:Service|IntentService)\s*\(/],
    filenamePatterns: [/Service\.(kt|java)$/],
  },
  {
    category: 'repository',
    uiImpact: 'indirect',
    filenamePatterns: [/Repository\.(kt|java)$/, /\/(?:repository|repo)\//],
  },
  {
    category: 'adapter',
    uiImpact: 'direct',
    filenamePatterns: [/Adapter\.(kt|java)$/],
  },
  // Path-based rules
  {
    category: 'manifest',
    uiImpact: 'direct',
    filenamePatterns: [/AndroidManifest\.xml$/],
  },
  {
    category: 'layout-xml',
    uiImpact: 'direct',
    filenamePatterns: [/res\/layout\/.*\.xml$/],
  },
  {
    category: 'navigation-xml',
    uiImpact: 'direct',
    filenamePatterns: [/res\/navigation\/.*\.xml$/],
  },
  {
    category: 'gradle',
    uiImpact: 'none',
    filenamePatterns: [/(?:build\.gradle|build\.gradle\.kts|settings\.gradle|settings\.gradle\.kts)$/],
  },
  {
    category: 'resource',
    uiImpact: 'indirect',
    filenamePatterns: [/res\//],
  },
];

export class AndroidFileClassifier {
  static classify(files: FileDiff[]): ClassifiedFile[] {
    return files.map((file) => {
      const { category, uiImpact } = AndroidFileClassifier.categorize(file);
      const componentName = AndroidFileClassifier.extractComponentName(file.filename);
      return {
        ...file,
        category,
        uiImpact,
        componentName,
      };
    });
  }

  private static categorize(file: FileDiff): { category: AndroidFileCategory; uiImpact: 'direct' | 'indirect' | 'none' } {
    for (const rule of rules) {
      if (rule.contentPatterns && file.patch) {
        if (rule.contentPatterns.some((p) => p.test(file.patch))) {
          return { category: rule.category, uiImpact: rule.uiImpact };
        }
      }
      if (rule.filenamePatterns) {
        if (rule.filenamePatterns.some((p) => p.test(file.filename))) {
          return { category: rule.category, uiImpact: rule.uiImpact };
        }
      }
    }
    return { category: 'other', uiImpact: 'none' };
  }

  private static extractComponentName(filename: string): string {
    const parts = filename.split('/');
    const basename = parts[parts.length - 1];
    const dotIndex = basename.lastIndexOf('.');
    return dotIndex >= 0 ? basename.substring(0, dotIndex) : basename;
  }
}
