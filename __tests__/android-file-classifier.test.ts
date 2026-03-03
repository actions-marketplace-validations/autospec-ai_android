import { AndroidFileClassifier } from '../src/diff/android-file-classifier';
import { FileDiff } from '../src/types';

function makeFile(overrides: Partial<FileDiff> & { filename: string }): FileDiff {
  return {
    status: 'modified',
    patch: '',
    additions: 1,
    deletions: 0,
    ...overrides,
  };
}

describe('AndroidFileClassifier', () => {
  describe('category classification', () => {
    it('classifies Activity by filename', () => {
      const files = AndroidFileClassifier.classify([
        makeFile({ filename: 'app/src/main/java/com/example/LoginActivity.kt' }),
      ]);
      expect(files[0].category).toBe('activity');
    });

    it('classifies Activity by path containing /activity/', () => {
      const files = AndroidFileClassifier.classify([
        makeFile({ filename: 'app/src/main/java/com/example/activity/Main.kt', patch: '' }),
      ]);
      expect(files[0].category).toBe('activity');
    });

    it('classifies Activity by content pattern AppCompatActivity', () => {
      const files = AndroidFileClassifier.classify([
        makeFile({
          filename: 'app/src/main/java/com/example/Main.kt',
          patch: '+class Main : AppCompatActivity() {',
        }),
      ]);
      expect(files[0].category).toBe('activity');
    });

    it('classifies Activity by content pattern ComponentActivity', () => {
      const files = AndroidFileClassifier.classify([
        makeFile({
          filename: 'app/src/main/java/com/example/Main.kt',
          patch: '+class Main : ComponentActivity() {',
        }),
      ]);
      expect(files[0].category).toBe('activity');
    });

    it('classifies Fragment by filename', () => {
      const files = AndroidFileClassifier.classify([
        makeFile({ filename: 'app/src/main/java/com/example/HomeFragment.kt' }),
      ]);
      expect(files[0].category).toBe('fragment');
    });

    it('classifies Fragment by content pattern', () => {
      const files = AndroidFileClassifier.classify([
        makeFile({
          filename: 'app/src/main/java/com/example/Home.kt',
          patch: '+class Home : Fragment() {',
        }),
      ]);
      expect(files[0].category).toBe('fragment');
    });

    it('classifies Composable by @Composable annotation in patch', () => {
      const files = AndroidFileClassifier.classify([
        makeFile({
          filename: 'app/src/main/java/com/example/ui/LoginScreen.kt',
          patch: '+@Composable\n+fun LoginScreen() {',
        }),
      ]);
      expect(files[0].category).toBe('composable');
    });

    it('classifies ViewModel by filename', () => {
      const files = AndroidFileClassifier.classify([
        makeFile({ filename: 'app/src/main/java/com/example/LoginViewModel.kt' }),
      ]);
      expect(files[0].category).toBe('viewmodel');
    });

    it('classifies ViewModel by content pattern', () => {
      const files = AndroidFileClassifier.classify([
        makeFile({
          filename: 'app/src/main/java/com/example/Login.kt',
          patch: '+class Login : ViewModel() {',
        }),
      ]);
      expect(files[0].category).toBe('viewmodel');
    });

    it('classifies ViewModel by AndroidViewModel content', () => {
      const files = AndroidFileClassifier.classify([
        makeFile({
          filename: 'app/src/main/java/com/example/Main.kt',
          patch: '+class Main : AndroidViewModel(app) {',
        }),
      ]);
      expect(files[0].category).toBe('viewmodel');
    });

    it('classifies Repository by filename', () => {
      const files = AndroidFileClassifier.classify([
        makeFile({ filename: 'app/src/main/java/com/example/UserRepository.kt' }),
      ]);
      expect(files[0].category).toBe('repository');
    });

    it('classifies Repository by path containing /repository/', () => {
      const files = AndroidFileClassifier.classify([
        makeFile({ filename: 'app/src/main/java/com/example/repository/UserData.kt' }),
      ]);
      expect(files[0].category).toBe('repository');
    });

    it('classifies Repository by path containing /repo/', () => {
      const files = AndroidFileClassifier.classify([
        makeFile({ filename: 'app/src/main/java/com/example/repo/UserData.kt' }),
      ]);
      expect(files[0].category).toBe('repository');
    });

    it('classifies layout XML', () => {
      const files = AndroidFileClassifier.classify([
        makeFile({ filename: 'app/src/main/res/layout/activity_main.xml' }),
      ]);
      expect(files[0].category).toBe('layout-xml');
    });

    it('classifies navigation XML', () => {
      const files = AndroidFileClassifier.classify([
        makeFile({ filename: 'app/src/main/res/navigation/nav_graph.xml' }),
      ]);
      expect(files[0].category).toBe('navigation-xml');
    });

    it('classifies AndroidManifest.xml', () => {
      const files = AndroidFileClassifier.classify([
        makeFile({ filename: 'app/src/main/AndroidManifest.xml' }),
      ]);
      expect(files[0].category).toBe('manifest');
    });

    it('classifies build.gradle', () => {
      const files = AndroidFileClassifier.classify([
        makeFile({ filename: 'app/build.gradle' }),
      ]);
      expect(files[0].category).toBe('gradle');
    });

    it('classifies build.gradle.kts', () => {
      const files = AndroidFileClassifier.classify([
        makeFile({ filename: 'app/build.gradle.kts' }),
      ]);
      expect(files[0].category).toBe('gradle');
    });

    it('classifies settings.gradle', () => {
      const files = AndroidFileClassifier.classify([
        makeFile({ filename: 'settings.gradle' }),
      ]);
      expect(files[0].category).toBe('gradle');
    });

    it('classifies settings.gradle.kts', () => {
      const files = AndroidFileClassifier.classify([
        makeFile({ filename: 'settings.gradle.kts' }),
      ]);
      expect(files[0].category).toBe('gradle');
    });

    it('classifies resource files (values, drawable, etc.)', () => {
      const files = AndroidFileClassifier.classify([
        makeFile({ filename: 'app/src/main/res/values/strings.xml' }),
      ]);
      expect(files[0].category).toBe('resource');
    });

    it('classifies drawable resource files', () => {
      const files = AndroidFileClassifier.classify([
        makeFile({ filename: 'app/src/main/res/drawable/icon.xml' }),
      ]);
      expect(files[0].category).toBe('resource');
    });

    it('classifies mipmap resource files', () => {
      const files = AndroidFileClassifier.classify([
        makeFile({ filename: 'app/src/main/res/mipmap-hdpi/ic_launcher.png' }),
      ]);
      expect(files[0].category).toBe('resource');
    });

    it('classifies Adapter by filename', () => {
      const files = AndroidFileClassifier.classify([
        makeFile({ filename: 'app/src/main/java/com/example/ItemAdapter.kt' }),
      ]);
      expect(files[0].category).toBe('adapter');
    });

    it('classifies Service by filename', () => {
      const files = AndroidFileClassifier.classify([
        makeFile({ filename: 'app/src/main/java/com/example/SyncService.kt' }),
      ]);
      expect(files[0].category).toBe('service');
    });

    it('classifies Service by content pattern', () => {
      const files = AndroidFileClassifier.classify([
        makeFile({
          filename: 'app/src/main/java/com/example/Sync.kt',
          patch: '+class Sync : Service() {',
        }),
      ]);
      expect(files[0].category).toBe('service');
    });

    it('classifies Service by IntentService content', () => {
      const files = AndroidFileClassifier.classify([
        makeFile({
          filename: 'app/src/main/java/com/example/Upload.kt',
          patch: '+class Upload : IntentService("upload") {',
        }),
      ]);
      expect(files[0].category).toBe('service');
    });

    it('classifies data class by content', () => {
      const files = AndroidFileClassifier.classify([
        makeFile({
          filename: 'app/src/main/java/com/example/User.kt',
          patch: '+data class User(val name: String)',
        }),
      ]);
      expect(files[0].category).toBe('data-class');
    });

    it('classifies DI module by @Module annotation', () => {
      const files = AndroidFileClassifier.classify([
        makeFile({
          filename: 'app/src/main/java/com/example/AppModule.kt',
          patch: '+@Module\n+@InstallIn(SingletonComponent::class)',
        }),
      ]);
      expect(files[0].category).toBe('di-module');
    });

    it('classifies DI module by @Provides annotation', () => {
      const files = AndroidFileClassifier.classify([
        makeFile({
          filename: 'app/src/main/java/com/example/NetworkModule.kt',
          patch: '+@Provides\n+fun provideRetrofit(): Retrofit {',
        }),
      ]);
      expect(files[0].category).toBe('di-module');
    });

    it('classifies DI module by @Binds annotation', () => {
      const files = AndroidFileClassifier.classify([
        makeFile({
          filename: 'app/src/main/java/com/example/RepoModule.kt',
          patch: '+@Binds\n+abstract fun bindRepo(impl: RepoImpl): Repo',
        }),
      ]);
      expect(files[0].category).toBe('di-module');
    });

    it('classifies DI module by path /di/', () => {
      const files = AndroidFileClassifier.classify([
        makeFile({ filename: 'app/src/main/java/com/example/di/AppModule.kt' }),
      ]);
      expect(files[0].category).toBe('di-module');
    });

    it('classifies DI module by path /hilt/', () => {
      const files = AndroidFileClassifier.classify([
        makeFile({ filename: 'app/src/main/java/com/example/hilt/NetworkModule.kt' }),
      ]);
      expect(files[0].category).toBe('di-module');
    });

    it('classifies DI module by path /dagger/', () => {
      const files = AndroidFileClassifier.classify([
        makeFile({ filename: 'app/src/main/java/com/example/dagger/AppModule.kt' }),
      ]);
      expect(files[0].category).toBe('di-module');
    });

    it('classifies unknown files as other', () => {
      const files = AndroidFileClassifier.classify([
        makeFile({ filename: 'app/src/main/java/com/example/Utils.kt' }),
      ]);
      expect(files[0].category).toBe('other');
    });

    it('classifies Java files the same as Kotlin', () => {
      const files = AndroidFileClassifier.classify([
        makeFile({ filename: 'app/src/main/java/com/example/LoginActivity.java' }),
        makeFile({ filename: 'app/src/main/java/com/example/HomeFragment.java' }),
        makeFile({ filename: 'app/src/main/java/com/example/MainViewModel.java' }),
      ]);
      expect(files[0].category).toBe('activity');
      expect(files[1].category).toBe('fragment');
      expect(files[2].category).toBe('viewmodel');
    });
  });

  describe('UI impact assignment', () => {
    it('assigns direct UI impact to activities', () => {
      const files = AndroidFileClassifier.classify([
        makeFile({ filename: 'app/src/main/java/com/example/LoginActivity.kt' }),
      ]);
      expect(files[0].uiImpact).toBe('direct');
    });

    it('assigns direct UI impact to fragments', () => {
      const files = AndroidFileClassifier.classify([
        makeFile({ filename: 'app/src/main/java/com/example/HomeFragment.kt' }),
      ]);
      expect(files[0].uiImpact).toBe('direct');
    });

    it('assigns direct UI impact to composables', () => {
      const files = AndroidFileClassifier.classify([
        makeFile({
          filename: 'app/src/main/java/com/example/ui/Screen.kt',
          patch: '+@Composable\n+fun Screen() {',
        }),
      ]);
      expect(files[0].uiImpact).toBe('direct');
    });

    it('assigns direct UI impact to layout XML', () => {
      const files = AndroidFileClassifier.classify([
        makeFile({ filename: 'app/src/main/res/layout/activity_main.xml' }),
      ]);
      expect(files[0].uiImpact).toBe('direct');
    });

    it('assigns direct UI impact to navigation XML', () => {
      const files = AndroidFileClassifier.classify([
        makeFile({ filename: 'app/src/main/res/navigation/nav_graph.xml' }),
      ]);
      expect(files[0].uiImpact).toBe('direct');
    });

    it('assigns direct UI impact to manifest', () => {
      const files = AndroidFileClassifier.classify([
        makeFile({ filename: 'app/src/main/AndroidManifest.xml' }),
      ]);
      expect(files[0].uiImpact).toBe('direct');
    });

    it('assigns direct UI impact to adapters', () => {
      const files = AndroidFileClassifier.classify([
        makeFile({ filename: 'app/src/main/java/com/example/ItemAdapter.kt' }),
      ]);
      expect(files[0].uiImpact).toBe('direct');
    });

    it('assigns indirect UI impact to viewmodels', () => {
      const files = AndroidFileClassifier.classify([
        makeFile({ filename: 'app/src/main/java/com/example/LoginViewModel.kt' }),
      ]);
      expect(files[0].uiImpact).toBe('indirect');
    });

    it('assigns indirect UI impact to repositories', () => {
      const files = AndroidFileClassifier.classify([
        makeFile({ filename: 'app/src/main/java/com/example/UserRepository.kt' }),
      ]);
      expect(files[0].uiImpact).toBe('indirect');
    });

    it('assigns indirect UI impact to resources', () => {
      const files = AndroidFileClassifier.classify([
        makeFile({ filename: 'app/src/main/res/values/strings.xml' }),
      ]);
      expect(files[0].uiImpact).toBe('indirect');
    });

    it('assigns none UI impact to gradle files', () => {
      const files = AndroidFileClassifier.classify([
        makeFile({ filename: 'app/build.gradle.kts' }),
      ]);
      expect(files[0].uiImpact).toBe('none');
    });

    it('assigns none UI impact to services', () => {
      const files = AndroidFileClassifier.classify([
        makeFile({ filename: 'app/src/main/java/com/example/SyncService.kt' }),
      ]);
      expect(files[0].uiImpact).toBe('none');
    });

    it('assigns none UI impact to data classes', () => {
      const files = AndroidFileClassifier.classify([
        makeFile({
          filename: 'app/src/main/java/com/example/User.kt',
          patch: '+data class User(val name: String)',
        }),
      ]);
      expect(files[0].uiImpact).toBe('none');
    });

    it('assigns none UI impact to DI modules', () => {
      const files = AndroidFileClassifier.classify([
        makeFile({
          filename: 'app/src/main/java/com/example/di/AppModule.kt',
          patch: '+@Module',
        }),
      ]);
      expect(files[0].uiImpact).toBe('none');
    });

    it('assigns none UI impact to other files', () => {
      const files = AndroidFileClassifier.classify([
        makeFile({ filename: 'app/src/main/java/com/example/Utils.kt' }),
      ]);
      expect(files[0].uiImpact).toBe('none');
    });
  });

  describe('componentName extraction', () => {
    it('extracts component name from Kotlin file path', () => {
      const files = AndroidFileClassifier.classify([
        makeFile({ filename: 'app/src/main/java/com/example/LoginActivity.kt' }),
      ]);
      expect(files[0].componentName).toBe('LoginActivity');
    });

    it('extracts component name from Java file path', () => {
      const files = AndroidFileClassifier.classify([
        makeFile({ filename: 'app/src/main/java/com/example/LoginActivity.java' }),
      ]);
      expect(files[0].componentName).toBe('LoginActivity');
    });

    it('extracts component name from XML file', () => {
      const files = AndroidFileClassifier.classify([
        makeFile({ filename: 'app/src/main/res/layout/activity_main.xml' }),
      ]);
      expect(files[0].componentName).toBe('activity_main');
    });

    it('extracts component name from gradle file', () => {
      const files = AndroidFileClassifier.classify([
        makeFile({ filename: 'app/build.gradle.kts' }),
      ]);
      expect(files[0].componentName).toBe('build.gradle');
    });

    it('extracts component name from deeply nested path', () => {
      const files = AndroidFileClassifier.classify([
        makeFile({ filename: 'app/src/main/java/com/example/feature/auth/login/LoginViewModel.kt' }),
      ]);
      expect(files[0].componentName).toBe('LoginViewModel');
    });
  });

  describe('deleted files with empty patches', () => {
    it('classifies deleted Activity by filename when patch is empty', () => {
      const files = AndroidFileClassifier.classify([
        makeFile({
          filename: 'app/src/main/java/com/example/OldActivity.kt',
          status: 'deleted',
          patch: '',
        }),
      ]);
      expect(files[0].category).toBe('activity');
      expect(files[0].uiImpact).toBe('direct');
    });

    it('classifies deleted ViewModel by filename when patch is empty', () => {
      const files = AndroidFileClassifier.classify([
        makeFile({
          filename: 'app/src/main/java/com/example/OldViewModel.kt',
          status: 'deleted',
          patch: '',
        }),
      ]);
      expect(files[0].category).toBe('viewmodel');
      expect(files[0].uiImpact).toBe('indirect');
    });

    it('classifies deleted layout XML by filename when patch is empty', () => {
      const files = AndroidFileClassifier.classify([
        makeFile({
          filename: 'app/src/main/res/layout/old_layout.xml',
          status: 'deleted',
          patch: '',
        }),
      ]);
      expect(files[0].category).toBe('layout-xml');
      expect(files[0].uiImpact).toBe('direct');
    });
  });

  describe('multi-file classification', () => {
    it('classifies multiple files correctly', () => {
      const files = AndroidFileClassifier.classify([
        makeFile({ filename: 'app/src/main/java/com/example/LoginActivity.kt' }),
        makeFile({
          filename: 'app/src/main/java/com/example/LoginScreen.kt',
          patch: '+@Composable\n+fun LoginScreen() {',
        }),
        makeFile({ filename: 'app/src/main/java/com/example/LoginViewModel.kt' }),
        makeFile({ filename: 'app/src/main/java/com/example/UserRepository.kt' }),
        makeFile({ filename: 'app/src/main/res/layout/activity_login.xml' }),
        makeFile({ filename: 'app/build.gradle.kts' }),
        makeFile({
          filename: 'app/src/main/java/com/example/User.kt',
          patch: '+data class User(val id: String, val name: String)',
        }),
        makeFile({ filename: 'app/src/main/java/com/example/Utils.kt' }),
      ]);

      expect(files).toHaveLength(8);
      expect(files[0].category).toBe('activity');
      expect(files[1].category).toBe('composable');
      expect(files[2].category).toBe('viewmodel');
      expect(files[3].category).toBe('repository');
      expect(files[4].category).toBe('layout-xml');
      expect(files[5].category).toBe('gradle');
      expect(files[6].category).toBe('data-class');
      expect(files[7].category).toBe('other');
    });

    it('preserves original FileDiff properties', () => {
      const files = AndroidFileClassifier.classify([
        makeFile({
          filename: 'app/src/main/java/com/example/LoginActivity.kt',
          status: 'added',
          additions: 50,
          deletions: 0,
          patch: '+class LoginActivity : AppCompatActivity() {',
        }),
      ]);

      expect(files[0].filename).toBe('app/src/main/java/com/example/LoginActivity.kt');
      expect(files[0].status).toBe('added');
      expect(files[0].additions).toBe(50);
      expect(files[0].deletions).toBe(0);
      expect(files[0].patch).toBe('+class LoginActivity : AppCompatActivity() {');
      expect(files[0].category).toBe('activity');
      expect(files[0].uiImpact).toBe('direct');
      expect(files[0].componentName).toBe('LoginActivity');
    });
  });

  describe('content patterns take priority over filename patterns', () => {
    it('classifies a file with @Composable as composable even with Activity in name', () => {
      const files = AndroidFileClassifier.classify([
        makeFile({
          filename: 'app/src/main/java/com/example/LoginActivity.kt',
          patch: '+@Composable\n+fun LoginScreen() {',
        }),
      ]);
      expect(files[0].category).toBe('composable');
    });

    it('classifies a file with @Module as di-module even without di path', () => {
      const files = AndroidFileClassifier.classify([
        makeFile({
          filename: 'app/src/main/java/com/example/AppModule.kt',
          patch: '+@Module\n+@InstallIn(SingletonComponent::class)',
        }),
      ]);
      expect(files[0].category).toBe('di-module');
    });
  });
});
