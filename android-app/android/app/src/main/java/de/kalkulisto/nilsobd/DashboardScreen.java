package de.kalkulisto.nilsobd;

import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import androidx.annotation.NonNull;
import androidx.car.app.CarContext;
import androidx.car.app.Screen;
import androidx.car.app.model.Action;
import androidx.car.app.model.ItemList;
import androidx.car.app.model.ListTemplate;
import androidx.car.app.model.Row;
import androidx.car.app.model.Template;
import androidx.lifecycle.DefaultLifecycleObserver;
import androidx.lifecycle.LifecycleOwner;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;

/**
 * Akku-Anzeige für Android Auto.
 * Wichtig: Zeilentitel bleiben immer gleich, nur die Texte ändern sich –
 * so wertet Android Auto jede Aktualisierung als „Refresh“ (kein Schritt-Limit).
 */
public class DashboardScreen extends Screen implements DefaultLifecycleObserver, ObdWorker.Listener {
    private final Handler main = new Handler(Looper.getMainLooper());
    private final ObdWorker worker;
    private volatile ObdWorker.Data data;
    private volatile String status = "Verbinde mit dem Adapter…";
    private long lastInvalidate = 0;
    private boolean pending = false;

    public DashboardScreen(@NonNull CarContext ctx) {
        super(ctx);
        worker = new ObdWorker(ctx.getApplicationContext(), this);
        getLifecycle().addObserver(this);
    }

    @Override public void onStart(@NonNull LifecycleOwner o) { worker.start(); }
    @Override public void onStop(@NonNull LifecycleOwner o) { worker.stop(); }

    @Override public void onData(ObdWorker.Data d) { data = d; status = null; refresh(); }
    @Override public void onStatus(String s) { status = s; refresh(); }

    // höchstens etwa jede Sekunde neu zeichnen
    private void refresh() {
        main.post(() -> {
            long now = SystemClock.elapsedRealtime();
            if (now - lastInvalidate >= 1000) { lastInvalidate = now; invalidate(); }
            else if (!pending) {
                pending = true;
                main.postDelayed(() -> { pending = false; lastInvalidate = SystemClock.elapsedRealtime(); invalidate(); }, 1000);
            }
        });
    }

    private static String f(double v, int d) { return String.format(Locale.GERMANY, "%." + d + "f", v); }

    private static Row row(String title, String text) {
        return new Row.Builder().setTitle(title).addText(text == null || text.isEmpty() ? "–" : text).build();
    }

    @NonNull
    @Override
    public Template onGetTemplate() {
        ObdWorker.Data d = data;
        ItemList.Builder list = new ItemList.Builder();
        if (d == null) {
            if (status == null || status.startsWith("Verbinde"))
                return new ListTemplate.Builder().setTitle("Nils").setHeaderAction(Action.APP_ICON).setLoading(true).build();
            list.addItem(row("Status", status));
            return new ListTemplate.Builder().setTitle("Nils").setHeaderAction(Action.APP_ICON).setSingleList(list.build()).build();
        }
        boolean charging = d.power < -0.05;
        String time = new SimpleDateFormat("HH:mm:ss", Locale.GERMANY).format(new Date(d.at));
        list.addItem(row("Ladestand", d.socDisplay != null
                ? f(d.socDisplay, 1) + " %   (BMS " + f(d.socBms, 1) + " %)"
                : f(d.socBms, 1) + " % (BMS)"));
        list.addItem(row("Leistung", (charging ? "lädt " + f(-d.power, 1) : f(d.power, 1)) + " kW   ·   seit Start " + f(d.tripKwh, 2) + " kWh"));
        list.addItem(row("Akku", f(d.tAvg, 0) + " °C   ·   SoH " + (d.soh != null ? f(d.soh, 0) + " %" : "–")
                + "   ·   max. " + f(d.maxDischarge, 0) + " kW"));
        list.addItem(row("Zellen", f(d.cellMax, 2) + " / " + f(d.cellMin, 2) + " V   ·   Δ " + Math.round((d.cellMax - d.cellMin) * 1000) + " mV"));
        list.addItem(row("12 V", (d.v12 != null ? f(d.v12, 1) + " V" : "–") + "   ·   " + f(d.volt, 0) + " V Akku"));
        list.addItem(row("Status", status != null ? status : "aktuell · " + time));
        return new ListTemplate.Builder()
                .setTitle("Nils")
                .setHeaderAction(Action.APP_ICON)
                .setSingleList(list.build())
                .build();
    }
}
