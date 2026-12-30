# Android and iOS packaging

The game is a static web application. It has no dependency on an active development server. The optional Capacitor wrapper below packages the same `dist/` folder used for web hosting. A signed store binary is outside this delivery.

## Initial setup

Use the [Capacitor environment setup guide](https://capacitorjs.com/docs/getting-started/environment-setup) to select compatible Node, Android Studio, Android SDK and Xcode versions. Pick matching major versions for the core, CLI and platform packages. Run the commands from the source directory.

```sh
npm install
npm run build
npm install @capacitor/core
npm install --save-dev @capacitor/cli
npx cap init
```

Choose **Marble Maze 3D**, a unique reverse-DNS identifier you control, and `dist` as the web directory. In the generated config, ensure `webDir` is `"dist"`. Keep the packaged app on local assets. Avoid setting a development server URL in a release. The [installation reference](https://capacitorjs.com/docs/getting-started) covers project initialization and sync.

## Android

```sh
npm install @capacitor/android
npx cap add android
npx cap sync android
npx cap open android
```

In Android Studio, allow Gradle sync to finish. Run on a WebGL 2-capable emulator and on physical phones. Keep hardware acceleration enabled. Check safe areas, rotation, resume, volume, vibration and orientation permission fallback. Use the Android Studio signing flow with your own upload key for a release AAB. Keep signing material outside source control. See [Capacitor for Android](https://capacitorjs.com/docs/android).

## iOS and iPadOS

Use macOS with Xcode.

```sh
npm install @capacitor/ios
npx cap add ios
npx cap sync ios
npx cap open ios
```

Choose the correct signing team and application identifier. Enable the supported portrait and landscape orientations. Test WKWebView on real iPhone and iPad hardware, especially motion consent, calibration, home-indicator spacing, local file import and interruptions. If integrating native motion or haptics plugins, add the permissions and usage descriptions required by those plugins and route their output to the existing input and audio classes. Touch remains the default when sensor access is missing. Archive and validate the app through Xcode before TestFlight distribution. See [Capacitor for iOS](https://capacitorjs.com/docs/ios).

## Updating the shell

After changing the web game, run `npm run build` followed by `npx cap sync` and rebuild the platform project. Keep the origin and identifier stable for LocalStorage continuity. Export important saves before migration. The assets inside a native shell are local even where service workers are unavailable. Verify a fresh installation and an upgrade in airplane mode.

## Packaging status

An isolated Android 17 emulator ran a temporary WebView harness pointing at the local production preview. It exercised the web code and was removed after testing. No Capacitor binary was built, signed or submitted. Physical devices and the iOS build pipeline remain unverified.
