package com.app.student;

import android.Manifest;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.PowerManager;
import android.provider.Settings;

import androidx.annotation.NonNull;
import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;

import com.app.campusshield.CampusAlarmPlugin;
import com.app.campusshield.EmergencyMonitorService;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    private static final int REQ_NOTIF_PERMISSION = 4001;
    private static final String KEY_BATTERY_PROMPTED = "battery_opt_prompted";

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(CampusAlarmPlugin.class);
        super.onCreate(savedInstanceState);

        // Start persistent native emergency monitor so closed-app buzzer rings on active SOS
        EmergencyMonitorService.startServiceCompat(getApplicationContext(), null);

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            if (ContextCompat.checkSelfPermission(this, Manifest.permission.POST_NOTIFICATIONS)
                    != PackageManager.PERMISSION_GRANTED) {
                // Ask notification permission first; request battery exemption in onRequestPermissionsResult so dialogs don't collide
                ActivityCompat.requestPermissions(
                    this,
                    new String[]{Manifest.permission.POST_NOTIFICATIONS},
                    REQ_NOTIF_PERMISSION
                );
                return;
            }
        }

        requestBatteryExemptionIfNeeded();
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, @NonNull String[] permissions, @NonNull int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        if (requestCode == REQ_NOTIF_PERMISSION) {
            EmergencyMonitorService.startServiceCompat(getApplicationContext(), null);
            requestBatteryExemptionIfNeeded();
        }
    }

    private void requestBatteryExemptionIfNeeded() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.M) return;
        try {
            PowerManager pm = (PowerManager) getSystemService(POWER_SERVICE);
            if (pm != null && pm.isIgnoringBatteryOptimizations(getPackageName())) {
                return;
            }
            SharedPreferences prefs = getSharedPreferences(EmergencyMonitorService.PREFS_NAME, MODE_PRIVATE);
            if (prefs.getBoolean(KEY_BATTERY_PROMPTED, false)) {
                return;
            }
            prefs.edit().putBoolean(KEY_BATTERY_PROMPTED, true).apply();

            Intent intent = new Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS);
            intent.setData(Uri.parse("package:" + getPackageName()));
            startActivity(intent);
        } catch (Exception ignored) {}
    }
}
