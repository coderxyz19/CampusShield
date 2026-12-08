package com.app.student;

import android.Manifest;
import android.content.pm.PackageManager;
import android.os.Build;
import android.os.Bundle;

import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;

import com.app.campusshield.CampusAlarmPlugin;
import com.app.campusshield.EmergencyMonitorService;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    private static final int REQ_NOTIF_PERMISSION = 4001;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(CampusAlarmPlugin.class);
        super.onCreate(savedInstanceState);

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            if (ContextCompat.checkSelfPermission(this, Manifest.permission.POST_NOTIFICATIONS)
                    != PackageManager.PERMISSION_GRANTED) {
                ActivityCompat.requestPermissions(
                    this,
                    new String[]{Manifest.permission.POST_NOTIFICATIONS},
                    REQ_NOTIF_PERMISSION
                );
            }
        }

        // Start persistent native emergency monitor so closed-app buzzer rings on active SOS
        EmergencyMonitorService.startServiceCompat(getApplicationContext(), null);
    }
}
