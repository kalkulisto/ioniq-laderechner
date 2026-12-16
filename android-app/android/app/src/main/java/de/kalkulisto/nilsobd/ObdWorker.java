package de.kalkulisto.nilsobd;

import android.Manifest;
import android.annotation.SuppressLint;
import android.bluetooth.BluetoothAdapter;
import android.bluetooth.BluetoothDevice;
import android.bluetooth.BluetoothGatt;
import android.bluetooth.BluetoothGattCallback;
import android.bluetooth.BluetoothGattCharacteristic;
import android.bluetooth.BluetoothGattDescriptor;
import android.bluetooth.BluetoothGattService;
import android.bluetooth.BluetoothManager;
import android.bluetooth.BluetoothProfile;
import android.content.Context;
import android.content.pm.PackageManager;
import android.os.Build;
import android.util.Log;
import androidx.annotation.NonNull;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Liest den Ioniq-Akku über den Vgate iCar Pro 2S (ELM327 über BLE) – nativ, damit es
 * auch läuft, während Android Auto die App im Hintergrund hält.
 * Gleiche Kanäle und Dekodierung wie obd.js (siehe README, Abschnitt OBD).
 */
@SuppressLint("MissingPermission")
public class ObdWorker {
    private static final String TAG = "NilsObd";

    public interface Listener {
        void onData(Data d);
        void onStatus(String s);
    }

    public static class Data {
        public long at;
        public double socBms, volt, amp, power, tAvg, cellMax, cellMin, maxCharge, maxDischarge, aux;
        public double kwhCharged, kwhDischarged, tripKwh;
        public Double socDisplay, soh, v12;
    }

    private static final UUID CCCD = UUID.fromString("00002902-0000-1000-8000-00805f9b34fb");
    private static final String[][] CHANNELS = {
        { "000018f0-0000-1000-8000-00805f9b34fb", "00002af0-0000-1000-8000-00805f9b34fb", "00002af1-0000-1000-8000-00805f9b34fb" },
        { "e7810a71-73ae-499d-8c15-faa9aef0c3f2", "bef8d6c9-9c21-4c9e-b632-bd58c1009f9f", "bef8d6c9-9c21-4c9e-b632-bd58c1009f9f" },
    };
    private static final String[] INIT = { "ATZ", "ATE0", "ATL0", "ATS1", "ATH0", "ATSP6", "ATSH7E4" };

    private final Context ctx;
    private final Listener listener;
    private volatile boolean running = false;
    private Thread thread;

    private BluetoothGatt gatt;
    private BluetoothGattCharacteristic wChar;
    private volatile CountDownLatch connLatch, discLatch, descLatch, writeLatch;
    private volatile boolean connected = false;
    private final StringBuilder rx = new StringBuilder();
    private final Object rxLock = new Object();
    private Double startNet = null;   // Netto-Entladung beim Start (für „seit Start“)

    public ObdWorker(Context ctx, Listener l) { this.ctx = ctx; this.listener = l; }

    public synchronized void start() {
        if (running) return;
        running = true;
        thread = new Thread(this::loop, "NilsObd");
        thread.start();
    }

    public synchronized void stop() {
        running = false;
        if (thread != null) thread.interrupt();
        closeGatt();
    }

    // ---------------- Hauptschleife ----------------
    private void loop() {
        while (running) {
            try {
                if (!hasPermission()) { listener.onStatus("Bluetooth-Berechtigung fehlt – Nils einmal am Handy öffnen und verbinden"); sleep(10000); continue; }
                BluetoothDevice dev = findAdapter();
                if (dev == null) { listener.onStatus("Adapter IOS-Vlink ist nicht gekoppelt"); sleep(10000); continue; }
                listener.onStatus("Verbinde mit dem Adapter…");
                if (!connect(dev)) { closeGatt(); listener.onStatus("Adapter nicht erreichbar – neuer Versuch…"); sleep(5000); continue; }
                for (String c : INIT) send(c, c.equals("ATZ") ? 6000 : 3000);
                while (running && connected) {
                    Data d = new Data();
                    d.at = System.currentTimeMillis();
                    boolean ok = false;
                    try { decode2101(parse(send("2101", 5000)), d); ok = true; } catch (Exception e) { Log.w(TAG, "2101: " + e.getMessage()); }
                    try { decode2105(parse(send("2105", 5000)), d); } catch (Exception e) { Log.w(TAG, "2105: " + e.getMessage()); }
                    try { d.v12 = parse12V(send("ATRV", 3000)); } catch (Exception e) { Log.w(TAG, "ATRV: " + e.getMessage()); }
                    if (ok) {
                        double net = d.kwhDischarged - d.kwhCharged;
                        if (startNet == null) startNet = net;
                        d.tripKwh = net - startNet;
                        listener.onData(d);
                    } else {
                        listener.onStatus("Akku antwortet nicht – Auto auf „Ready“?");
                    }
                    sleep(2000);
                }
            } catch (InterruptedException ie) {
                break;
            } catch (Exception e) {
                Log.w(TAG, "Fehler: " + e.getMessage());
                listener.onStatus("Verbindung unterbrochen – neuer Versuch…");
            }
            closeGatt();
            if (running) try { sleep(3000); } catch (InterruptedException ie) { break; }
        }
        closeGatt();
    }

    private static void sleep(long ms) throws InterruptedException { Thread.sleep(ms); }

    private boolean hasPermission() {
        if (Build.VERSION.SDK_INT >= 31)
            return ctx.checkSelfPermission(Manifest.permission.BLUETOOTH_CONNECT) == PackageManager.PERMISSION_GRANTED;
        return true;
    }

    private BluetoothDevice findAdapter() {
        BluetoothManager bm = (BluetoothManager) ctx.getSystemService(Context.BLUETOOTH_SERVICE);
        BluetoothAdapter ad = bm != null ? bm.getAdapter() : null;
        if (ad == null || !ad.isEnabled()) return null;
        for (BluetoothDevice d : ad.getBondedDevices()) {
            String n = d.getName();
            if (n != null && n.toLowerCase().contains("vlink")) return d;
        }
        return null;
    }

    // ---------------- BLE ----------------
    private boolean connect(BluetoothDevice dev) throws InterruptedException {
        connLatch = new CountDownLatch(1);
        gatt = Build.VERSION.SDK_INT >= 23 ? dev.connectGatt(ctx, false, cb, BluetoothDevice.TRANSPORT_LE) : dev.connectGatt(ctx, false, cb);
        if (!connLatch.await(12, TimeUnit.SECONDS) || !connected) return false;
        Thread.sleep(300);
        discLatch = new CountDownLatch(1);
        gatt.discoverServices();
        discLatch.await(10, TimeUnit.SECONDS);
        if (gatt.getServices().isEmpty()) {
            refreshCache();
            Thread.sleep(500);
            discLatch = new CountDownLatch(1);
            gatt.discoverServices();
            discLatch.await(10, TimeUnit.SECONDS);
        }
        for (String[] ch : CHANNELS) {
            BluetoothGattService s = gatt.getService(UUID.fromString(ch[0]));
            if (s == null) continue;
            BluetoothGattCharacteristic n = s.getCharacteristic(UUID.fromString(ch[1]));
            BluetoothGattCharacteristic w = s.getCharacteristic(UUID.fromString(ch[2]));
            if (n == null || w == null) continue;
            gatt.setCharacteristicNotification(n, true);
            BluetoothGattDescriptor desc = n.getDescriptor(CCCD);
            if (desc != null) {
                descLatch = new CountDownLatch(1);
                byte[] val = BluetoothGattDescriptor.ENABLE_NOTIFICATION_VALUE;
                if (Build.VERSION.SDK_INT >= 33) gatt.writeDescriptor(desc, val);
                else { desc.setValue(val); gatt.writeDescriptor(desc); }
                descLatch.await(5, TimeUnit.SECONDS);
            }
            wChar = w;
            try { send("ATI", 4000); Log.i(TAG, "Kanal bereit: " + ch[0]); return true; }
            catch (Exception e) { Log.w(TAG, "Kanal " + ch[0] + ": " + e.getMessage()); wChar = null; }
        }
        return false;
    }

    private void refreshCache() {
        try { gatt.getClass().getMethod("refresh").invoke(gatt); } catch (Exception ignored) { }
    }

    private void closeGatt() {
        connected = false;
        if (gatt != null) { try { gatt.disconnect(); gatt.close(); } catch (Exception ignored) { } gatt = null; }
        wChar = null;
    }

    private final BluetoothGattCallback cb = new BluetoothGattCallback() {
        @Override public void onConnectionStateChange(BluetoothGatt g, int status, int newState) {
            connected = newState == BluetoothProfile.STATE_CONNECTED;
            if (connLatch != null) connLatch.countDown();
        }
        @Override public void onServicesDiscovered(BluetoothGatt g, int status) { if (discLatch != null) discLatch.countDown(); }
        @Override public void onDescriptorWrite(BluetoothGatt g, BluetoothGattDescriptor d, int status) { if (descLatch != null) descLatch.countDown(); }
        @Override public void onCharacteristicWrite(BluetoothGatt g, BluetoothGattCharacteristic c, int status) { if (writeLatch != null) writeLatch.countDown(); }
        @Override public void onCharacteristicChanged(@NonNull BluetoothGatt g, @NonNull BluetoothGattCharacteristic c, @NonNull byte[] value) { onRx(value); }
        @SuppressWarnings("deprecation")
        @Override public void onCharacteristicChanged(BluetoothGatt g, BluetoothGattCharacteristic c) {
            if (Build.VERSION.SDK_INT < 33) onRx(c.getValue());
        }
    };

    private void onRx(byte[] v) {
        if (v == null) return;
        synchronized (rxLock) { rx.append(new String(v, StandardCharsets.US_ASCII)); rxLock.notifyAll(); }
    }

    /** Befehl senden und auf „>“ warten. */
    @SuppressWarnings("deprecation")
    private String send(String cmd, long timeoutMs) throws Exception {
        if (gatt == null || wChar == null) throw new Exception("nicht verbunden");
        synchronized (rxLock) { rx.setLength(0); }
        byte[] data = (cmd + "\r").getBytes(StandardCharsets.US_ASCII);
        for (int i = 0; i < data.length; i += 20) {
            byte[] part = java.util.Arrays.copyOfRange(data, i, Math.min(data.length, i + 20));
            writeLatch = new CountDownLatch(1);
            if (Build.VERSION.SDK_INT >= 33) gatt.writeCharacteristic(wChar, part, BluetoothGattCharacteristic.WRITE_TYPE_DEFAULT);
            else { wChar.setValue(part); wChar.setWriteType(BluetoothGattCharacteristic.WRITE_TYPE_DEFAULT); gatt.writeCharacteristic(wChar); }
            writeLatch.await(2, TimeUnit.SECONDS);
        }
        long end = System.currentTimeMillis() + timeoutMs;
        synchronized (rxLock) {
            while (rx.indexOf(">") < 0) {
                long left = end - System.currentTimeMillis();
                if (left <= 0) throw new Exception("keine Antwort auf " + cmd);
                rxLock.wait(left);
            }
            String txt = rx.substring(0, rx.indexOf(">"));
            rx.setLength(0);
            return txt;
        }
    }

    // ---------------- Dekodierung (wie obd.js) ----------------
    static List<Integer> parse(String text) throws Exception {
        List<Integer> b = new ArrayList<>();
        for (String raw : text.split("[\\r\\n]+")) {
            String line = raw.trim();
            if (line.isEmpty() || line.matches("(?i)^(SEARCHING|BUS INIT|OK).*")) continue;
            if (line.matches("(?i).*(NO DATA|ERROR|STOPPED|UNABLE|\\?).*")) throw new Exception(line);
            if (line.matches("(?i)^[0-9A-F]{3}$")) continue;
            line = line.replaceFirst("(?i)^[0-9A-F]:\\s*", "");
            Matcher m = Pattern.compile("(?i)[0-9A-F]{2}").matcher(line);
            while (m.find()) b.add(Integer.parseInt(m.group(), 16));
        }
        return b;
    }
    private static int u16(List<Integer> b, int i) { return (b.get(i) << 8) | b.get(i + 1); }
    private static int s16(List<Integer> b, int i) { int v = u16(b, i); return v > 32767 ? v - 65536 : v; }
    private static long u32(List<Integer> b, int i) { return ((long) b.get(i) << 24) | ((long) b.get(i + 1) << 16) | ((long) b.get(i + 2) << 8) | b.get(i + 3); }

    static void decode2101(List<Integer> b, Data d) throws Exception {
        if (b.size() < 61 || b.get(0) != 0x61 || b.get(1) != 0x01) throw new Exception("2101 unerwartet");
        d.socBms = b.get(6) / 2.0;
        d.maxCharge = u16(b, 7) / 100.0;
        d.maxDischarge = u16(b, 9) / 100.0;
        d.amp = s16(b, 12) / 10.0;
        d.volt = u16(b, 14) / 10.0;
        d.power = d.volt * d.amp / 1000.0;
        double sum = 0;
        for (int i = 16; i < 22; i++) { int t = b.get(i); sum += t > 127 ? t - 256 : t; }
        d.tAvg = sum / 6.0;
        d.cellMax = b.get(25) / 50.0;
        d.cellMin = b.get(27) / 50.0;
        d.aux = b.get(31) / 10.0;
        d.kwhCharged = u32(b, 40) / 10.0;
        d.kwhDischarged = u32(b, 44) / 10.0;
    }
    static void decode2105(List<Integer> b, Data d) throws Exception {
        if (b.size() < 34 || b.get(0) != 0x61 || b.get(1) != 0x05) throw new Exception("2105 unerwartet");
        d.soh = u16(b, 27) / 10.0;
        d.socDisplay = b.get(33) / 2.0;
    }
    static Double parse12V(String t) {
        Matcher m = Pattern.compile("(\\d+[.,]\\d+)\\s*V", Pattern.CASE_INSENSITIVE).matcher(t);
        return m.find() ? Double.parseDouble(m.group(1).replace(',', '.')) : null;
    }
}
