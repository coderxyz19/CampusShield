package com.app.campusshield;

import android.content.Intent;
import android.os.Build;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "CampusAlarm")
public class CampusAlarmPlugin extends Plugin {

    @PluginMethod
    public void startMonitoring(PluginCall call) {
        String backendUrl = call.getString("backendUrl", EmergencyMonitorService.DEFAULT_BACKEND_URL);
        EmergencyMonitorService.startServiceCompat(getContext(), backendUrl);

        JSObject ret = new JSObject();
        ret.put("started", true);
        ret.put("backendUrl", EmergencyMonitorService.getSavedBackendUrl(getContext()));
        call.resolve(ret);
    }

    @PluginMethod
    public void stopMonitoring(PluginCall call) {
        Intent intent = new Intent(getContext(), EmergencyMonitorService.class);
        intent.setAction(EmergencyMonitorService.ACTION_STOP);
        getContext().startService(intent);

        JSObject ret = new JSObject();
        ret.put("stopped", true);
        call.resolve(ret);
    }

    @PluginMethod
    public void silenceCurrentAlarm(PluginCall call) {
        Intent intent = new Intent(getContext(), EmergencyMonitorService.class);
        intent.setAction(EmergencyMonitorService.ACTION_MUTE_CURRENT);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            getContext().startForegroundService(intent);
        } else {
            getContext().startService(intent);
        }

        JSObject ret = new JSObject();
        ret.put("silenced", true);
        call.resolve(ret);
    }

    @PluginMethod
    public void triggerTestRing(PluginCall call) {
        Intent intent = new Intent(getContext(), EmergencyMonitorService.class);
        intent.setAction(EmergencyMonitorService.ACTION_TEST_RING);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            getContext().startForegroundService(intent);
        } else {
            getContext().startService(intent);
        }

        JSObject ret = new JSObject();
        ret.put("triggered", true);
        call.resolve(ret);
    }

    @PluginMethod
    public void getStatus(PluginCall call) {
        JSObject ret = new JSObject();
        ret.put("running", EmergencyMonitorService.isServiceRunning());
        ret.put("backendUrl", EmergencyMonitorService.getSavedBackendUrl(getContext()));
        ret.put("isNativeAndroid", true);
        ret.put("lastPollOk", EmergencyMonitorService.isLastPollOk());
        ret.put("lastPollAtMs", EmergencyMonitorService.getLastPollAtMs());
        ret.put("lastPollError", EmergencyMonitorService.getLastPollError());
        call.resolve(ret);
    }
}
