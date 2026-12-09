package com.app.campusshield;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.util.Log;

/**
 * Restarts EmergencyMonitorService after device reboot if monitoring was enabled.
 */
public class BootReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context context, Intent intent) {
        if (intent == null) return;
        String action = intent.getAction();
        if (Intent.ACTION_BOOT_COMPLETED.equals(action) || Intent.ACTION_MY_PACKAGE_REPLACED.equals(action)) {
            SharedPreferences prefs = context.getSharedPreferences(EmergencyMonitorService.PREFS_NAME, Context.MODE_PRIVATE);
            boolean enabled = prefs.getBoolean(EmergencyMonitorService.KEY_MONITORING_ENABLED, true);
            if (enabled) {
                try {
                    EmergencyMonitorService.startServiceCompat(context, null);
                } catch (Exception e) {
                    Log.w("CampusBootReceiver", "Could not auto-start monitor service after boot: " + e.getMessage());
                }
            }
        }
    }
}
