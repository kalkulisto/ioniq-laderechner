# Nils OBD (Android-App)

Native Android-Hülle (Capacitor) für das Auslesen des Hyundai Ioniq Elektro vFL über den
Vgate iCar Pro 2S. Web Bluetooth in Chrome konnte die Benachrichtigungen dieses Adapters
nicht einschalten – hier läuft Bluetooth über die native Android-API
(`@capacitor-community/bluetooth-le`).

- Oberfläche: `www/index.html` (gleicher Aufbau wie `../obd-test.html`)
- BLE-Client: `src/ble.js` → gebündelt nach `www/ble-bundle.js` (`npm run bundle`)
- Build: GitHub Action `.github/workflows/android-app.yml` baut bei jedem Push in diesen
  Ordner eine APK und legt sie im Release **nils-obd-latest** ab.
- `debug.keystore` ist ein reiner Debug-Schlüssel (Passwort `android`), damit Updates
  sich ohne Deinstallation installieren lassen.

Adapter-Kanäle (per nRF Connect ermittelt):
- `0x18F0`: Notify `0x2AF0`, Write `0x2AF1`
- `e7810a71-73ae-499d-8c15-faa9aef0c3f2`: Notify/Write `bef8d6c9-9c21-4c9e-b632-bd58c1009f9f`
