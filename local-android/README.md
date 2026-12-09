# World Monitor independent Android — Windows handoff

## Starting point

Use the `android-local-build` branch of `Comosqxr/worldmonitor`. Never switch the project to main or overwrite the upstream code. The local Windows builder follows the cloud build's Node 24, Java 21, Android SDK 36, build-tools 36.0.0 and Capacitor 8 configuration. The first shell install resolves exact Capacitor package versions; the persistent local lockfile is used on subsequent builds. It is not guaranteed to resolve the identical patches used by the earlier CI build.

The dashboard is bundled into the APK and uses the local HTTPS origin `https://wm-local.invalid`. Live data still requires internet and lawful provider access. No PC, Docker, local dev web server, background service or new account is required after installation.

**Verification status:** The GitHub runner probe succeeded, but the most recent full workflows failed before job creation. The previous APK compiled and installed in CI. World, US and Europe articles rendered in Build 9; ten-category coverage, map behavior, Live News playback, physical-device behavior, and full panel parity are not yet verified. Build 10's emulator disappeared during WebView startup. A high-severity development-shell npm audit finding remains to be investigated. This Windows helper is newly prepared, not yet executed on Windows.

## 1. Set up Windows

Install Git for Windows, Node.js 24, Temurin JDK 21 x64, and stable Android Studio from official providers. In Android Studio's SDK Manager install Android SDK Platform 36, Android SDK Build-Tools 36.0.0, and Android SDK Platform-Tools. Accept SDK licenses through Android Studio. The emulator and NDK are not required for this workflow. Keep the laptop plugged into AC power.

In PowerShell, confirm:

```powershell
git --version
node --version
npm.cmd --version
java -version
```

If JAVA_HOME or ANDROID_HOME is missing, the build helper can use the normal Android Studio SDK and bundled JDK locations; it requires JDK 21. If using a custom installation, set JAVA_HOME and ANDROID_HOME to the real folders, not their bin directories.

## 2. Clone the existing branch

Use a short folder outside OneDrive (for example C:\dev). Do not use a ZIP download because the build generators may need Git history.

```powershell
New-Item -ItemType Directory -Force C:\dev | Out-Null
Set-Location C:\dev
git clone --branch android-local-build https://github.com/Comosqxr/worldmonitor.git
Set-Location worldmonitor
git branch --show-current
git log -1 --oneline
```

For later updates, review `git status` and preserve any work before running `git pull --ff-only origin android-local-build`. Do not blindly reset or commit generated files.

## 3. Build

From the repository root:

```powershell
node local-android/build-windows.mjs
```

This uses the existing dashboard prerequisites, security check, Vite build, Capacitor wrapper, debug Gradle build, signature and bundled-assets checks. It puts the generated Android Studio project under `.cache\wm-android\android` and the APK, checksum and exact source commit under `.cache\wm-android-output`. Neither generated directory belongs in Git. To inspect the project, open that Android project folder in Android Studio. Keep the shell lockfile for repeatable rebuilds. If the build fails, send the first error and its surrounding lines; don't use npm audit fix --force or change dependency versions blindly.

Check the public news loader separately (requires internet):
```powershell
node --import tsx android-port/news-coverage.mjs
```

A provider outage does not prevent building the APK, but must not be mistaken for a working news category.

## 4. Connect the actual phone

On Galaxy S25: Settings > About phone > Software information > tap Build number seven times. Open Developer options and enable USB debugging. Use a data-capable USB cable, unlock the phone, and approve the RSA fingerprint only for your trusted laptop.

In the same PowerShell window:
```powershell
$env:ANDROID_HOME = "$env:LOCALAPPDATA\Android\Sdk"
$env:Path = "$env:ANDROID_HOME\platform-tools;$env:Path"
adb devices -l
```

Use the correct custom SDK path if not installed in the default location. The phone must show as `device`, not `unauthorized`. If multiple devices are connected, use `$env:ANDROID_SERIAL = "your-device-serial"` for the intended one. Do not share its serial number publicly. No wireless debugging or external device exposure is necessary.

## 5. Install the experimental APK

```powershell
adb install -r .cache\wm-android-output\World-Monitor-Local-Test.apk
```

A cloud APK and the laptop APK may be signed by different debug keys. If Android reports INSTALL_FAILED_UPDATE_INCOMPATIBLE, stop: uninstalling the old app deletes its data. Preserve anything important first and decide whether to uninstall the old build. The scripts do not automatically uninstall or clear app data.

## 6. Run the real device test

Open a second PowerShell window for log capture from the repository root (set its ADB path the same way):
```powershell
adb logcat -v threadtime > .cache\wm-android-output\phone-log.txt
```

Then in the first window:
```powershell
node android-port/device-smoke.mjs | Tee-Object -FilePath .cache\wm-android-output\phone-news-test.txt
```

The debug-only DevTools connection checks the actual WebView, native bridge, ten enabled news categories, direct-loader outcomes and genuine rendered article rows, plus presence of the Live News panel. Keep the phone unlocked and connected during the test. Stop logcat with Ctrl+C after testing. If the test fails, send its output and the relevant World Monitor/Capacitor/AndroidRuntime log lines, after redacting any device identifiers, personal app logs, URLs containing tokens, or private information. Never publish the entire phone log in the public repository.

For deeper inspection, open Chrome on Windows and navigate to `chrome://inspect/#devices`. Inspect the application's WebView while it is running. Debugging is enabled for debug builds only.

## 7. Physical-device acceptance checklist

- Fresh launch and restart on the phone; verify no blank screens or crashes.
- World, US, Europe, Middle East, Africa, Latin America, Asia-Pacific, tech, finance and science all render real current articles or show honest provider-specific errors. Test source toggles and time-range filters.
- Test Live News manual playback on available official channels; record which actually play. Panel presence is not playback verification.
- Test direct feeds diagnostics, map earthquakes/natural events/US weather, crypto, FX, advisory and other implemented panels. Consult android-port/COVERAGE.md for unavailable features.
- Disconnect the laptop and confirm Wi-Fi and mobile-data operation. Confirm recovery after temporarily losing internet.
- Test pause/resume and reopening; observe lag, memory and battery. No background or push features were requested.
- Investigate the outstanding dependency audit finding and review the build before creating a signed release. Never embed paid-provider credentials.

A passing debug APK is a milestone, not proof of every original dashboard feature. Restricted or backend-dependent data may need a permitted independent provider; do not bypass access controls.

### Optional official MCP (experimental)

From Independent analysis tools select **Optional World Monitor MCP**. Load the
read-only catalog; the public source inventory can be queried without sign-in.
For cached account data, sign in through the official browser consent screen,
return to the app, load the catalog, check the allowance, select a tool and
provide its JSON arguments. Explicitly confirm each metered request. The official
free tier is five cached calls/day in up to three UTC-day request windows. No
automatic data calls, API keys, write tools, or payment actions are included.

The Android-only native plugin uses public-client OAuth authorization code +
PKCE with a random local loopback callback. Tokens stay in process memory and
are not written to disk or sent to the WebView. Disconnect attempts remote grant
revocation; if it fails, revoke the connection from your World Monitor account.
A process restart or token expiry requires another sign-in; use Disconnect
before ending a session to revoke the grant. No local AI inference is provided
by MCP. Android compilation and browser-consent flow require a device test.
