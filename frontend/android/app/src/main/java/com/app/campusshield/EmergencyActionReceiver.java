package com.app.campusshield;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.os.Build;

/**
 * Handles notification actions (such as Mute Ring) when the app UI is closed.
 */
public class EmergencyActionReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context context, Intent intent) {
        if (intent == null) return;
        if (EmergencyMonitorService.ACTION_MUTE_CURRENT.equals(intent.getAction())) {
            Intent svcIntent = new Intent(context, EmergencyMonitorService.class);
            svcIntent.setAction(EmergencyMonitorService.ACTION_MUTE_CURRENT);
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                context.startForegroundService(svcIntent);
            } else {
                context.startService(svcIntent);
            }
        }
    }
}
