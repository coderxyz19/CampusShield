package com.app.campusshield;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;
import android.os.SystemClock;
import android.util.Log;

/**
 * Watchdog receiver triggered via AlarmManager when the app task is swiped away or killed,
 * keeping EmergencyMonitorService alive on Android devices.
 */
public class EmergencyWatchdogReceiver extends BroadcastReceiver {
    private static final String TAG = "CampusWatchdog";
    private static final int WATCHDOG_REQ_CODE = 7099;

    public static void scheduleRestart(Context context, long delayMs) {
        try {
            AlarmManager am = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
            if (am == null) return;

            Intent intent = new Intent(context, EmergencyWatchdogReceiver.class);
            PendingIntent pi = PendingIntent.getBroadcast(
                context,
                WATCHDOG_REQ_CODE,
                intent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
            );

            long triggerAt = SystemClock.elapsedRealtime() + Math.max(1000L, delayMs);
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                am.setAndAllowWhileIdle(AlarmManager.ELAPSED_REALTIME_WAKEUP, triggerAt, pi);
            } else {
                am.set(AlarmManager.ELAPSED_REALTIME_WAKEUP, triggerAt, pi);
            }
        } catch (Exception e) {
            Log.w(TAG, "Failed to schedule watchdog: " + e.getMessage());
        }
    }

    public static void cancel(Context context) {
        try {
            AlarmManager am = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
            if (am == null) return;
            Intent intent = new Intent(context, EmergencyWatchdogReceiver.class);
            PendingIntent pi = PendingIntent.getBroadcast(
                context,
                WATCHDOG_REQ_CODE,
                intent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
            );
            am.cancel(pi);
        } catch (Exception ignored) {}
    }

    @Override
    public void onReceive(Context context, Intent intent) {
        SharedPreferences prefs = context.getSharedPreferences(EmergencyMonitorService.PREFS_NAME, Context.MODE_PRIVATE);
        boolean enabled = prefs.getBoolean(EmergencyMonitorService.KEY_MONITORING_ENABLED, true);
        if (!enabled) return;

        try {
            if (!EmergencyMonitorService.isServiceRunning()) {
                EmergencyMonitorService.startServiceCompat(context, null);
            }
        } catch (Exception e) {
            Log.w(TAG, "Watchdog could not restart service (likely battery restricted): " + e.getMessage());
        } finally {
            // Keep periodic watchdog scheduled in case OEM kills foreground service later
            scheduleRestart(context, 30_000L);
        }
    }
}
