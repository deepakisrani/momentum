# Momentum for Android

The Android app packages the existing React app with Capacitor. It uses the same Supabase accounts and workout data as the PWA.

## Build and configure

1. Install JDK 21 and Android Studio with Android SDK 36. Configure `JAVA_HOME` and Android Studio's SDK location.
2. Set up `.env.local` as described in the README. Use the publishable Supabase key. A physical phone needs a project endpoint it can reach.
3. Apply the Supabase migrations before deploying either client. In Supabase Authentication URL Configuration, add `com.momentum.training://auth/callback` to the allowed redirects alongside the web callback.
4. Run `npm ci` and `npm run android:sync`. Open the `android` project in Android Studio and run it on your phone, or run `android\gradlew.bat -p android assembleDebug` on Windows. The debug APK is at `android/app/build/outputs/apk/debug/app-debug.apk`.

## Check on a phone

For local Supabase over USB, start Docker Desktop and run `npm run dev:local`. Copy the generated `.env.development.local` to `.env.android.local`, then run `adb reverse tcp:54321 tcp:54321` and rebuild the debug APK. Keep the `127.0.0.1` URL in that file. USB forwarding makes it reach the computer. Use the local email/password controls for this setup.

1. Sign in with Google and verify the browser returns to Momentum. Repeat after signing out.
2. Start a workout, reopen Momentum, then complete it. In History, export the mesocycle CSV and open it from the location selected in Android's file picker.
3. Check that your scale and sleep app have written records into Health Connect. In Momentum Settings, choose **Connect Health Connect**, allow the desired measurements, then choose **Sync now**.
4. Open **Daily health** on the dashboard and select a date. Verify manual weight precedence and the synced values. In History, export the CSV and check that workout and rest days have the correct health data. Repeat sync and verify that data stays stable. If your source supports edits and deletions, change a sample record and sync again.

## Release Through GitHub

The **Build Android Release** workflow runs manually from the default branch. It uses the same production Supabase settings as the PWA and attaches `Momentum.apk` to a draft release. Review and publish the draft when ready.

1. Generate a dedicated Android signing key in a password-protected keystore outside the repository. Keep a backup of the keystore and passwords.
2. In **Settings → Secrets and variables → Actions**, add `ANDROID_KEYSTORE_BASE64` (the Base64-encoded keystore), `ANDROID_KEYSTORE_PASSWORD`, and `ANDROID_KEY_PASSWORD`. Use the keystore password again if the key uses the same password. The workflow defaults to the `momentum` alias. For a different alias, set the `ANDROID_KEY_ALIAS` repository variable. Remove any old secret with that name so GitHub stops masking the repository name in release links.
3. Run **Actions → Build Android Release → Run workflow** and enter a version such as `1.1.0`. Open the draft link in the run summary and review the release notes before publishing.
4. On your phone, download `Momentum.apk` from [Releases](https://github.com/deepakisrani/momentum/releases). A debug-signed Momentum installation needs a one-time uninstall before installing the release-signed APK. That clears device-local app state. Sign in again to access your Supabase account. Future APKs signed with the same release key can update in place.

## What sync and export include

- Sync is manual and copies permitted records to the signed-in Momentum account. The first import reads the most recent 29 days. Later imports use Health Connect changes, including edits and deletions. If a checkpoint expires or is lost, the app reconciles the recent window for that installation. Changes outside that window may be missing.
- Body composition includes body-fat percentage and lean body mass when the source writes those exact types. Lean body mass includes more than skeletal muscle.
- History exports one CSV row per calendar day in the selected training period, including rest days. An active mesocycle extends through today. Without completed workouts the export covers the last 30 days. The workouts column contains JSON with every completed session and its logged sets. Missing health readings are blank.
- Sleep uses the date the session ends. On dates with multiple sleep sources, Momentum uses the source with the longest combined session duration. It includes time asleep only when known stages cover the session duration. Imported dates use the source offset when available and UTC otherwise.
- Health Connect calculates daily step totals and average heart rate from available samples. A sync refreshes today and the previous 28 days for these metrics. To enable average heart rate on an existing installation, open **Request permissions** and grant **Heart rate**.
- The Android file picker lets you choose where to save the CSV. Momentum generates the export for you to inspect and share yourself.
