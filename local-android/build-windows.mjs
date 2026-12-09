// Windows local APK builder. Run from a Git checkout with Node 24 and JDK 21.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';

if (process.platform !== 'win32') throw Error('Use Windows PowerShell for this helper.');
if (Number(process.versions.node.split('.')[0]) !== 24) throw Error('Install Node.js 24 first.');
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const cache = path.join(root, '.cache');
const shell = path.join(cache, 'wm-android');
const output = path.join(cache, 'wm-android-output');
const sdk = process.env.ANDROID_HOME || process.env.ANDROID_SDK_ROOT || path.join(process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local'), 'Android', 'Sdk');
const buildTools = path.join(sdk, 'build-tools', '36.0.0');
const studioJava = path.join(process.env.ProgramFiles || 'C:\\Program Files', 'Android', 'Android Studio', 'jbr');
const javaHome = process.env.JAVA_HOME || (fs.existsSync(path.join(studioJava, 'bin', 'javac.exe')) ? studioJava : '');
const env = {
  ...process.env,
  ANDROID_HOME: sdk,
  ANDROID_SDK_ROOT: sdk,
  CI: 'true',
  NODE_OPTIONS: process.env.NODE_OPTIONS || '--max-old-space-size=6144',
  VITE_VARIANT: 'full',
  VITE_WS_API_URL: 'https://api.worldmonitor.app',
  SENTRY_DISABLE_AUTO_UPLOAD: 'true',
};
if (javaHome) env.JAVA_HOME = javaHome;
const pathKey = Object.keys(env).find(k => k.toLowerCase() === 'path') || 'Path';
env[pathKey] = [javaHome && path.join(javaHome, 'bin'), path.join(sdk, 'platform-tools'), buildTools, env[pathKey]].filter(Boolean).join(path.delimiter);
function run(command, cwd = root, capture = false) {
  // Commands are fixed strings owned by this script, not user-supplied shell input.
  console.log('\n> ' + command);
  const r = spawnSync(command, {cwd, env, shell: true, encoding:'utf8', stdio:capture ? ['ignore','pipe','pipe'] : 'inherit', maxBuffer:32*1024*1024});
  if(r.error || r.status !== 0) {
    if(capture) console.error(r.stdout || '', r.stderr || '');
    throw Error(command + ' failed: ' + (r.error?.message || r.status));
  }
  return capture ? (r.stdout || '') + (r.stderr || '') : '';
}
function requireFile(file) {
  if(!fs.existsSync(file)) throw Error('Missing required file: ' + file);
}
requireFile(path.join(sdk,'platforms','android-36','android.jar'));
requireFile(path.join(buildTools,'apksigner.bat'));
requireFile(path.join(buildTools,'aapt.exe'));
requireFile(path.join(sdk,'platform-tools','adb.exe'));
const java = run('java -version',root,true);
console.log(java.trim());
if(!/(?:version\s+"21(?:[.\s"]|$))/.test(java)) throw Error('JDK 21 required. Set JAVA_HOME to your JDK 21 installation and reopen PowerShell.');
run('javac -version');
const branch=run('git branch --show-current',root,true).trim();
if(branch!=='android-local-build') throw Error('Switch to the android-local-build branch before building. Current branch: '+branch);
const commit=run('git rev-parse HEAD',root,true).trim();
fs.mkdirSync(cache,{recursive:true});
fs.mkdirSync(output,{recursive:true});
run('node --check android-port/device-smoke.mjs');
run('npm ci');
for(const cmd of ['npm run sources:generate','node scripts/source-attribution.mjs --check','npm run product:facts','npm run build:openapi','npm run build:agent-skills','npm run security:vite-env-secrets -- --strict-local'])run(cmd);
run('npx --no-install vite build');
const dist=path.join(root,'dist');
const dashboard=path.join(dist,'dashboard.html');
if(fs.existsSync(dashboard)&&fs.statSync(dashboard).size)fs.copyFileSync(dashboard,path.join(dist,'index.html'));
requireFile(path.join(dist,'index.html'));
const indexPath=path.join(dist,'index.html');
const indexHtml=fs.readFileSync(indexPath,'utf8');
if(!indexHtml.includes('</head>'))throw Error('Dashboard HTML missing head');
fs.writeFileSync(indexPath,indexHtml.replace('</head>','<meta name="wm-android-build" content="'+commit+'"></head>'));
const assetDir=path.join(dist,'assets');
const hasTools=fs.readdirSync(assetDir).filter(f=>f.endsWith('.js')).some(f=>fs.readFileSync(path.join(assetDir,f),'utf8').includes('Independent analysis tools'));
if(!hasTools)throw Error('Independent analysis tools missing from bundled assets');
function stripPrecompressed(dir) {
  for(const e of fs.readdirSync(dir,{withFileTypes:true})){
    const p=path.join(dir,e.name);
    if(e.isDirectory())stripPrecompressed(p);
    else if(e.name.endsWith('.br'))fs.unlinkSync(p);
  }
}
stripPrecompressed(dist);
for(const f of ['sw.js','sw.js.map'])fs.rmSync(path.join(dist,f),{force:true});
fs.mkdirSync(shell,{recursive:true});
const packageFile=path.join(shell,'package.json');
if(!fs.existsSync(packageFile)){
  run('npm init -y',shell);
  run('npm install --save-exact @capacitor/core@8 @capacitor/android@8',shell);
  run('npm install --save-dev --save-exact @capacitor/cli@8',shell);
}else if(!fs.existsSync(path.join(shell,'package-lock.json'))){
  throw Error('Android shell package-lock.json missing. Restore it or rename the incomplete .cache/wm-android directory and retry.');
}else{
  run('npm ci',shell);
}
const www=path.join(shell,'www');
fs.rmSync(www,{recursive:true,force:true});
fs.cpSync(dist,www,{recursive:true});
fs.copyFileSync(path.join(root,'LICENSE'),path.join(www,'UPSTREAM-LICENSE.txt'));
fs.writeFileSync(path.join(shell,'capacitor.config.json'),JSON.stringify({
  appId:'org.wmcommunity.android.independent',
  appName:'World Monitor Independent',
  webDir:'www',
  loggingBehavior:'none',
  server:{hostname:'wm-local.invalid',androidScheme:'https',cleartext:false}
},null,2)+'\n');
const android=path.join(shell,'android');
if(!fs.existsSync(android))run('npx --no-install cap add android',shell);
run('npx --no-install cap sync android',shell);
const activity=path.join(android,'app','src','main','java','org','wmcommunity','android','independent','MainActivity.java');
fs.copyFileSync(path.join(root,'local-android','java','WorldMonitorMcpPlugin.java'),path.join(path.dirname(activity),'WorldMonitorMcpPlugin.java'));
fs.writeFileSync(activity,`package org.wmcommunity.android.independent;
import com.getcapacitor.BridgeActivity;
public class MainActivity extends BridgeActivity {
    @Override public void onCreate(android.os.Bundle savedInstanceState) {
        registerPlugin(WorldMonitorMcpPlugin.class);
        super.onCreate(savedInstanceState);
        if (getBridge() != null && getBridge().getWebView() != null) {
            android.content.SharedPreferences prefs = getSharedPreferences("wm_build", MODE_PRIVATE);
            String build = "${commit}";
            if (!build.equals(prefs.getString("commit", ""))) {
                getBridge().getWebView().clearCache(true);
                prefs.edit().putString("commit", build).apply();
            }
        }
        if ((getApplicationInfo().flags & android.content.pm.ApplicationInfo.FLAG_DEBUGGABLE) != 0) {
            android.webkit.WebView.setWebContentsDebuggingEnabled(true);
        }
    }
    @Override public void onResume() {
        super.onResume();
        if (getBridge() != null && getBridge().getWebView() != null) {
            getBridge().getWebView().onResume();
            getBridge().getWebView().resumeTimers();
        }
    }
    @Override public void onPause() {
        if (getBridge() != null && getBridge().getWebView() != null) {
            getBridge().getWebView().onPause();
            getBridge().getWebView().pauseTimers();
        }
        super.onPause();
    }
}
`);
const manifest=fs.readFileSync(path.join(android,'app','src','main','AndroidManifest.xml'),'utf8');
if(/POST_NOTIFICATIONS|FOREGROUND_SERVICE|ACCESS_BACKGROUND_LOCATION/.test(manifest))throw Error('Unexpected Android background permission');
run('gradlew.bat --no-daemon :app:assembleDebug',android);
const apk=path.join(output,'World-Monitor-Local-Test.apk');
fs.copyFileSync(path.join(android,'app','build','outputs','apk','debug','app-debug.apk'),apk);
run('apksigner.bat verify --verbose --print-certs World-Monitor-Local-Test.apk',output);
fs.writeFileSync(path.join(output,'package-info.txt'),run('aapt.exe dump badging World-Monitor-Local-Test.apk',output,true));
const entries=run('jar tf World-Monitor-Local-Test.apk',output,true).split(/\r?\n/);
if(!entries.includes('assets/public/index.html') || entries.filter(e=>e.startsWith('assets/public/')&&e.endsWith('.js')).length<=10)throw Error('Bundled dashboard files missing');
const verify=path.join(output,'verify-config');
fs.mkdirSync(verify,{recursive:true});
run('jar xf ../World-Monitor-Local-Test.apk assets/capacitor.config.json assets/public/index.html',verify);
const config=JSON.parse(fs.readFileSync(path.join(verify,'assets','capacitor.config.json'),'utf8'));
if(config.server?.url||config.server?.hostname!=='wm-local.invalid')throw Error('APK does not have the expected local origin');
if (!fs.readFileSync(path.join(verify,'assets','public','index.html'),'utf8').includes(commit))throw Error('APK source commit marker missing');
console.log('Bundled source commit: '+commit);
fs.writeFileSync(path.join(output,'SHA256.txt'),createHash('sha256').update(fs.readFileSync(apk)).digest('hex')+'  World-Monitor-Local-Test.apk\n');
fs.writeFileSync(path.join(output,'source-commit.txt'),commit+'\n');
fs.writeFileSync(path.join(output,'source-version.txt'),JSON.parse(fs.readFileSync(path.join(root,'package.json'),'utf8')).version+'\n');
fs.copyFileSync(path.join(shell,'package-lock.json'),path.join(output,'android-shell-package-lock.json'));
console.log('\nDEBUG APK built and signature/assets checked: '+apk);
console.log('Not a release or a passed device test. Run the Galaxy S25 test procedure next.');
