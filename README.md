# BillBook – Smart Offline Billing

BillBook is a mobile billing app for small shops. It stores the shop profile, catalogue, and invoices on the device. Create a bill, show the customer its UPI QR code, and save or share a PNG receipt. The dashboard reports the value of recorded invoices. It has no payment confirmation or reconciliation feature.

## Run the app locally

1. Install Node.js 22.13 or newer with npm.
2. Open a terminal in this project and run:

   ```bash
   npm ci
   npm run typecheck
   npm test
   npm start
   ```

3. For a quick preview on Android, use Expo Go for **SDK 55**. If you have another SDK version, get the matching Android build from [Expo Go](https://expo.dev/go). Put the computer and phone on the same Wi-Fi network, then scan the Metro QR code from Expo Go. If the network blocks local access, try `npx expo start --tunnel`. Use a standalone APK for flight-mode testing. For iOS with this SDK, a native build requires macOS and Xcode. [Expo Go version matching](https://docs.expo.dev/troubleshooting/expo-go-version-mismatch/)

## Create a first bill

1. Open **Settings** and save your shop details and UPI ID. For a demonstration, choose **Fill demo profile**, confirm, and save. The demo UPI ID is a fictional placeholder.
2. Open **Products** to browse the eight sample entries or add your own.
3. Open **New Bill**, choose a product or add a custom item, and adjust quantities and the discount. Each item has its own tax rate.
4. Select **Save and preview invoice**. Use **Save image** to add the PNG to Photos or **Share** to open the system share sheet. WhatsApp is available there if it is installed and accepts images. Sending through a messaging app can require connectivity.
5. Use **History** to open saved invoices or search by invoice number, shop name, or item name. **Dashboard** shows today's sales and bill count, today's average, lifetime sales, and recent invoices.

## Build a standalone Android APK on Windows

1. Install JDK 17 and Android Studio. In SDK Manager install Android SDK Platform 36, Android SDK Platform-Tools, Build-Tools 36, and the NDK selected by the generated Gradle configuration if Gradle requests it. Accept the Android SDK licenses. Set `JAVA_HOME` and `ANDROID_HOME` and put the SDK's `platform-tools` folder on your `PATH`. [Expo Android setup](https://docs.expo.dev/workflow/android-studio-emulator/)
2. From the project root, install dependencies and generate the Android project:

   ```powershell
   npm ci
   npx expo prebuild --platform android --no-install
   ```

3. Build the release APK with a bundled JavaScript runtime and assets:

   ```powershell
   Set-Location android
   .\gradlew.bat :app:assembleRelease
   Set-Location ..
   ```

   The generated Expo template signs this APK with its local debug key for development and sideloading. The file is `android/app/build/outputs/apk/release/app-release.apk`. Keep your own release signing key for production distribution. On macOS or Linux use `./gradlew :app:assembleRelease` in the Android directory. [Expo local release builds](https://docs.expo.dev/guides/local-app-production/)

4. Enable Developer options and USB debugging on the phone, connect it by USB, accept the device prompt, then run:

   ```powershell
   adb devices
   adb install -r android/app/build/outputs/apk/release/app-release.apk
   ```

   Alternatively, transfer and tap the APK on your phone and grant installation permission to the file manager if prompted. Launch **BillBook** and follow [TESTING.md](TESTING.md) with airplane mode enabled and Wi-Fi off.

### Optional Expo Build route

The `preview` profile in `eas.json` generates an installable APK. To use the hosted build service, sign in to your Expo account and follow the CLI prompts for project linking and signing:

```bash
npx eas-cli build --platform android --profile preview
```

Download the finished APK and install it on your Android phone. The account is used to build the APK. BillBook itself has no sign-in. [Expo APK build guide](https://docs.expo.dev/build-reference/apk/)

## How bills are calculated

Prices are stored in paise and tax and percentage discounts in basis points. A bill-level discount reduces the taxable base. BillBook allocates the discount across lines in proportion to their gross amounts and rounds each line's tax to the nearest paise. It stores the amounts and a copy of the item and shop details with each invoice.

A shop profile and a positive payable amount are required to save a UPI invoice. The QR encodes a local `upi://pay` URI with the payee address, name, exact amount, invoice reference, and INR currency. [UPI URI parameters](https://developers.google.com/pay/india/api/android/in-app-payments)

## Project structure

- `app/` contains the five Expo Router tabs and invoice detail route.
- `src/billing.ts` contains currency, tax, discount, date, and UPI logic.
- `src/data.ts` contains the SQLite schema, sample data, invoice storage, and queries.
- `src/ui.tsx` and `src/state.tsx` provide shared interface components, appearance, and toast state.
- `assets/` contains the app icon, adaptive icon, and splash artwork.
- `tests/` exercises calculations and persistence against a temporary SQLite database.
