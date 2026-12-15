// Bündelt den BLE-Client des Capacitor-Plugins für die Seite (ohne Build-Tool im HTML)
import { BleClient } from '@capacitor-community/bluetooth-le';
window.BleClient = BleClient;
