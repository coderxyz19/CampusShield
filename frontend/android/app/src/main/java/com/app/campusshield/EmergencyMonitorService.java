package com.app.campusshield;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.ServiceInfo;
import androidx.core.app.NotificationCompat;
import androidx.core.app.ServiceCompat;
import android.media.AudioAttributes;
import android.media.AudioFocusRequest;
import android.media.AudioManager;
import android.media.MediaPlayer;
import android.media.Ringtone;
import android.media.RingtoneManager;
import android.net.Uri;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.PowerManager;
import android.os.VibrationAttributes;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.os.VibratorManager;
import android.util.Log;

import androidx.annotation.Nullable;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStreamReader;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.TimeUnit;

/**
 * Foreground background service that keeps listening for CampusShield SOS emergencies
 * even when the Android app UI is closed/swiped away, and rings continuously on USAGE_ALARM
 * until the emergency is looked into (status changes from ACTIVE).
 */
public class EmergencyMonitorService extends Service {
    private static final String TAG = "CampusEmergencySvc";

    public static final String PREFS_NAME = "campusshield_bg_prefs";
    public static final String KEY_BACKEND_URL = "backend_url";
    public static final String KEY_MONITORING_ENABLED = "monitoring_enabled";
    public static final String DEFAULT_BACKEND_URL = "https://campusshield-backend-durg.onrender.com";

    public static final String ACTION_START = "com.app.campusshield.action.START_MONITOR";
    public static final String ACTION_STOP = "com.app.campusshield.action.STOP_MONITOR";
    public static final String ACTION_MUTE_CURRENT = "com.app.campusshield.action.MUTE_CURRENT";
    public static final String ACTION_TEST_RING = "com.app.campusshield.action.TEST_RING";
    public static final String EXTRA_BACKEND_URL = "backendUrl";

    private static final String CHANNEL_MONITOR_ID = "campusshield_monitor_bg_v1";
    private static final String CHANNEL_ALARM_ID = "campusshield_sos_alarm_v2";
    private static final int NOTIFICATION_ID = 7001;

    private static volatile boolean isRunning = false;
    private static volatile boolean lastPollOk = false;
    private static volatile long lastPollAtMs = 0L;
    private static volatile String lastPollError = null;

    private final Handler mainHandler = new Handler(Looper.getMainLooper());
    private ScheduledExecutorService scheduler;
    private MediaPlayer buzzerMediaPlayer;
    private Ringtone fallbackRingtone;
    private AudioFocusRequest audioFocusRequest;
    private Integer savedAlarmVolume = null;
    private PowerManager.WakeLock monitorWakeLock;
    private PowerManager.WakeLock alarmWakeLock;

    private volatile boolean isBuzzing = false;
    private volatile String activeBuzzIncidentId = null;
    private volatile String mutedIncidentId = null;
    private volatile long testRingUntilMs = 0L;

    public static boolean isServiceRunning() {
        return isRunning;
    }

    public static boolean isLastPollOk() {
        return lastPollOk;
    }

    public static long getLastPollAtMs() {
        return lastPollAtMs;
    }

    @Nullable
    public static String getLastPollError() {
        return lastPollError;
    }

    public static String getSavedBackendUrl(Context context) {
        SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, MODE_PRIVATE);
        String url = prefs.getString(KEY_BACKEND_URL, DEFAULT_BACKEND_URL);
        if (url == null || url.trim().isEmpty()) {
            return DEFAULT_BACKEND_URL;
        }
        return url.trim().replaceAll("/+$", "");
    }

    public static void startServiceCompat(Context context, @Nullable String backendUrl) {
        SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, MODE_PRIVATE);
        SharedPreferences.Editor editor = prefs.edit().putBoolean(KEY_MONITORING_ENABLED, true);
        if (backendUrl != null && !backendUrl.trim().isEmpty()) {
            editor.putString(KEY_BACKEND_URL, backendUrl.trim().replaceAll("/+$", ""));
        }
        editor.apply();

        Intent intent = new Intent(context, EmergencyMonitorService.class);
        intent.setAction(ACTION_START);
        if (backendUrl != null && !backendUrl.trim().isEmpty()) {
            intent.putExtra(EXTRA_BACKEND_URL, backendUrl.trim().replaceAll("/+$", ""));
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            context.startForegroundService(intent);
        } else {
            context.startService(intent);
        }
    }

    @Override
    public void onCreate() {
        super.onCreate();
        createNotificationChannels();
        isRunning = true;
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        String action = intent != null ? intent.getAction() : ACTION_START;

        if (ACTION_STOP.equals(action)) {
            getSharedPreferences(PREFS_NAME, MODE_PRIVATE)
                .edit()
                .putBoolean(KEY_MONITORING_ENABLED, false)
                .apply();
            EmergencyWatchdogReceiver.cancel(getApplicationContext());
            stopBuzzerAndVibration();
            stopScheduler();
            isRunning = false;
            stopForeground(true);
            stopSelf();
            return START_NOT_STICKY;
        }

        if (intent != null && intent.hasExtra(EXTRA_BACKEND_URL)) {
            String provided = intent.getStringExtra(EXTRA_BACKEND_URL);
            if (provided != null && !provided.trim().isEmpty()) {
                getSharedPreferences(PREFS_NAME, MODE_PRIVATE)
                    .edit()
                    .putString(KEY_BACKEND_URL, provided.trim().replaceAll("/+$", ""))
                    .apply();
            }
        }

        if (ACTION_MUTE_CURRENT.equals(action)) {
            if (activeBuzzIncidentId != null) {
                mutedIncidentId = activeBuzzIncidentId;
            }
            testRingUntilMs = 0L;
            stopBuzzerAndVibration();
            updateNotification(buildMonitoringNotification());
            return START_STICKY;
        }

        if (ACTION_TEST_RING.equals(action)) {
            ensureMonitorForeground();
            testRingUntilMs = System.currentTimeMillis() + 4500L;
            startBuzzerAndVibration("TEST-RING", "Buzzer Test (Will Auto-Stop)", "TEST");
            ensureSchedulerRunning();
            return START_STICKY;
        }

        ensureMonitorForeground();
        ensureSchedulerRunning();
        EmergencyWatchdogReceiver.scheduleRestart(getApplicationContext(), 30_000L);
        return START_STICKY;
    }

    private void ensureMonitorForeground() {
        if (!isBuzzing) {
            int fgsType = 0;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                fgsType = ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC | ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK;
            }
            ServiceCompat.startForeground(this, NOTIFICATION_ID, buildMonitoringNotification(), fgsType);
        }
    }

    private void ensureSchedulerRunning() {
        acquireMonitorWakeLock();
        if (scheduler != null && !scheduler.isShutdown()) {
            return;
        }
        scheduler = Executors.newSingleThreadScheduledExecutor();
        scheduler.scheduleWithFixedDelay(this::pollActiveEmergenciesSafely, 0, 4, TimeUnit.SECONDS);
    }

    private void stopScheduler() {
        if (scheduler != null) {
            scheduler.shutdownNow();
            scheduler = null;
        }
        releaseMonitorWakeLock();
    }

    private void pollActiveEmergenciesSafely() {
        try {
            if (testRingUntilMs > 0L) {
                if (System.currentTimeMillis() < testRingUntilMs) {
                    return;
                }
                testRingUntilMs = 0L;
                if ("TEST-RING".equals(activeBuzzIncidentId)) {
                    stopBuzzerAndVibration();
                    updateNotification(buildMonitoringNotification());
                }
            }

            String backendUrl = getSavedBackendUrl(this);
            String responseJson = httpGet(backendUrl + "/api/incidents/active");
            lastPollAtMs = System.currentTimeMillis();
            if (responseJson == null) {
                lastPollOk = false;
                return;
            }
            lastPollOk = true;
            lastPollError = null;

            JSONObject root = new JSONObject(responseJson);
            JSONArray incidents = root.optJSONArray("incidents");

            JSONObject activeIncident = null;
            if (incidents != null) {
                for (int i = 0; i < incidents.length(); i++) {
                    JSONObject inc = incidents.optJSONObject(i);
                    if (inc != null && "ACTIVE".equalsIgnoreCase(inc.optString("status", ""))) {
                        activeIncident = inc;
                        break;
                    }
                }
            }

            if (activeIncident != null) {
                final String incidentId = activeIncident.optString("id", "ACTIVE");
                final String locationName = activeIncident.optString("location_name", "Campus Emergency");
                final String deviceId = activeIncident.optString("device_id", "SOS-MOBILE");

                if (incidentId.equals(mutedIncidentId)) {
                    // User explicitly silenced local ring for this incident
                    if (isBuzzing) {
                        stopBuzzerAndVibration();
                        updateNotification(buildMonitoringNotification());
                    }
                    return;
                }

                if (!isBuzzing || !incidentId.equals(activeBuzzIncidentId)) {
                    startBuzzerAndVibration(incidentId, locationName, deviceId);
                }
            } else {
                // Emergency has been acknowledged, responded to, or resolved -> stop buzzer immediately
                mutedIncidentId = null;
                if (isBuzzing && !"TEST-RING".equals(activeBuzzIncidentId)) {
                    stopBuzzerAndVibration();
                    updateNotification(buildMonitoringNotification());
                }
            }
        } catch (Exception e) {
            lastPollOk = false;
            lastPollError = e.getMessage();
            Log.w(TAG, "Poll cycle warning: " + e.getMessage());
        }
    }

    @Nullable
    private String httpGet(String urlStr) {
        HttpURLConnection conn = null;
        try {
            URL url = new URL(urlStr);
            conn = (HttpURLConnection) url.openConnection();
            conn.setRequestMethod("GET");
            conn.setConnectTimeout(15000);
            conn.setReadTimeout(15000);
            conn.setRequestProperty("Accept", "application/json");
            int status = conn.getResponseCode();
            if (status < 200 || status >= 300) {
                lastPollError = "HTTP " + status;
                return null;
            }
            try (BufferedReader reader = new BufferedReader(
                    new InputStreamReader(conn.getInputStream(), StandardCharsets.UTF_8))) {
                StringBuilder sb = new StringBuilder();
                String line;
                while ((line = reader.readLine()) != null) {
                    sb.append(line);
                }
                return sb.toString();
            }
        } catch (Exception e) {
            lastPollError = e.getMessage();
            return null;
        } finally {
            if (conn != null) {
                conn.disconnect();
            }
        }
    }

    private void startBuzzerAndVibration(final String incidentId, final String locationName, final String deviceId) {
        activeBuzzIncidentId = incidentId;
        isBuzzing = true;

        if (Looper.myLooper() != Looper.getMainLooper()) {
            mainHandler.post(() -> startBuzzerAndVibrationOnMain(incidentId, locationName, deviceId));
        } else {
            startBuzzerAndVibrationOnMain(incidentId, locationName, deviceId);
        }
    }

    private synchronized void startBuzzerAndVibrationOnMain(String incidentId, String locationName, String deviceId) {
        if (!isBuzzing) return;
        acquireAlarmWakeLock();
        updateNotification(buildCriticalAlertNotification(incidentId, locationName, deviceId));
        startAlarmAudioTrack();
        startVibrationLoop();
    }

    private void stopBuzzerAndVibration() {
        isBuzzing = false;
        activeBuzzIncidentId = null;

        if (Looper.myLooper() != Looper.getMainLooper()) {
            mainHandler.post(this::stopBuzzerAndVibrationOnMain);
        } else {
            stopBuzzerAndVibrationOnMain();
        }
    }

    private synchronized void stopBuzzerAndVibrationOnMain() {
        if (buzzerMediaPlayer != null) {
            try {
                if (buzzerMediaPlayer.isPlaying()) {
                    buzzerMediaPlayer.stop();
                }
            } catch (Exception ignored) {}
            try {
                buzzerMediaPlayer.release();
            } catch (Exception ignored) {}
            buzzerMediaPlayer = null;
        }

        if (fallbackRingtone != null) {
            try {
                if (fallbackRingtone.isPlaying()) {
                    fallbackRingtone.stop();
                }
            } catch (Exception ignored) {}
            fallbackRingtone = null;
        }

        AudioManager am = (AudioManager) getSystemService(Context.AUDIO_SERVICE);
        if (am != null) {
            if (savedAlarmVolume != null) {
                try {
                    am.setStreamVolume(AudioManager.STREAM_ALARM, savedAlarmVolume, 0);
                } catch (Exception ignored) {}
                savedAlarmVolume = null;
            }
            if (audioFocusRequest != null && Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                try {
                    am.abandonAudioFocusRequest(audioFocusRequest);
                } catch (Exception ignored) {}
                audioFocusRequest = null;
            }
        }

        try {
            Vibrator vibrator = getVibrator();
            if (vibrator != null) {
                vibrator.cancel();
            }
        } catch (Exception ignored) {}

        releaseAlarmWakeLock();
    }

    private File ensureBuzzerWavFile() throws Exception {
        File wavFile = new File(getCacheDir(), "campus_emergency_buzzer.wav");
        if (wavFile.exists() && wavFile.length() > 1000) {
            return wavFile;
        }

        int sampleRate = 22050;
        double durationSec = 1.6;
        int numSamples = (int) (sampleRate * durationSec);
        int dataSize = numSamples * 2;
        byte[] bytes = new byte[44 + dataSize];

        bytes[0] = 'R'; bytes[1] = 'I'; bytes[2] = 'F'; bytes[3] = 'F';
        writeIntLE(bytes, 4, 36 + dataSize);
        bytes[8] = 'W'; bytes[9] = 'A'; bytes[10] = 'V'; bytes[11] = 'E';
        bytes[12] = 'f'; bytes[13] = 'm'; bytes[14] = 't'; bytes[15] = ' ';
        writeIntLE(bytes, 16, 16);
        writeShortLE(bytes, 20, (short) 1);
        writeShortLE(bytes, 22, (short) 1);
        writeIntLE(bytes, 24, sampleRate);
        writeIntLE(bytes, 28, sampleRate * 2);
        writeShortLE(bytes, 32, (short) 2);
        writeShortLE(bytes, 34, (short) 16);
        bytes[36] = 'd'; bytes[37] = 'a'; bytes[38] = 't'; bytes[39] = 'a';
        writeIntLE(bytes, 40, dataSize);

        double phase = 0.0;
        for (int i = 0; i < numSamples; i++) {
            double t = (double) i / sampleRate;
            double cyclePos = t % 0.4;
            boolean isGap = cyclePos > 0.32;
            double freq = cyclePos < 0.16 ? 2150.0 : 1550.0;
            phase += (2.0 * Math.PI * freq) / sampleRate;

            double raw = isGap ? 0.0 : (Math.sin(phase) * 0.65 + Math.signum(Math.sin(phase)) * 0.35);
            double clamped = Math.max(-1.0, Math.min(1.0, raw * 0.92));
            short sample = (short) (clamped * 32767.0);
            writeShortLE(bytes, 44 + i * 2, sample);
        }

        try (FileOutputStream fos = new FileOutputStream(wavFile)) {
            fos.write(bytes);
        }
        return wavFile;
    }

    private static void writeIntLE(byte[] buf, int offset, int val) {
        buf[offset] = (byte) (val & 0xFF);
        buf[offset + 1] = (byte) ((val >> 8) & 0xFF);
        buf[offset + 2] = (byte) ((val >> 16) & 0xFF);
        buf[offset + 3] = (byte) ((val >> 24) & 0xFF);
    }

    private static void writeShortLE(byte[] buf, int offset, short val) {
        buf[offset] = (byte) (val & 0xFF);
        buf[offset + 1] = (byte) ((val >> 8) & 0xFF);
    }

    private void startAlarmAudioTrack() {
        if (buzzerMediaPlayer != null || fallbackRingtone != null) {
            return;
        }

        AudioAttributes attrs = new AudioAttributes.Builder()
            .setUsage(AudioAttributes.USAGE_ALARM)
            .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
            .build();

        AudioManager am = (AudioManager) getSystemService(Context.AUDIO_SERVICE);
        if (am != null) {
            try {
                int currentVol = am.getStreamVolume(AudioManager.STREAM_ALARM);
                int maxVol = am.getStreamMaxVolume(AudioManager.STREAM_ALARM);
                if (currentVol == 0 && maxVol > 0) {
                    savedAlarmVolume = currentVol;
                    am.setStreamVolume(AudioManager.STREAM_ALARM, Math.max(1, (int) (maxVol * 0.85)), 0);
                }
            } catch (Exception ignored) {}

            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                try {
                    audioFocusRequest = new AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT)
                        .setAudioAttributes(attrs)
                        .build();
                    am.requestAudioFocus(audioFocusRequest);
                } catch (Exception ignored) {}
            }
        }

        try {
            File wavFile = ensureBuzzerWavFile();
            MediaPlayer mp = new MediaPlayer();
            mp.setAudioAttributes(attrs);
            try (FileInputStream fis = new FileInputStream(wavFile)) {
                mp.setDataSource(fis.getFD());
            }
            mp.setLooping(true);
            mp.setVolume(1.0f, 1.0f);
            mp.prepare();
            mp.start();
            buzzerMediaPlayer = mp;
            return;
        } catch (Exception e) {
            Log.w(TAG, "WAV MediaPlayer fallback to system Ringtone: " + e.getMessage());
        }

        try {
            Uri alarmUri = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM);
            if (alarmUri == null) {
                alarmUri = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_RINGTONE);
            }
            if (alarmUri != null) {
                Ringtone rt = RingtoneManager.getRingtone(getApplicationContext(), alarmUri);
                if (rt != null) {
                    rt.setAudioAttributes(attrs);
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                        rt.setLooping(true);
                    }
                    rt.play();
                    fallbackRingtone = rt;
                }
            }
        } catch (Exception fallbackEx) {
            Log.e(TAG, "Failed to start native alarm Ringtone", fallbackEx);
        }
    }

    private void startVibrationLoop() {
        try {
            Vibrator vibrator = getVibrator();
            if (vibrator == null || !vibrator.hasVibrator()) {
                return;
            }
            long[] pattern = new long[]{0, 800, 250, 800, 250};
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                VibrationAttributes vibAttrs = new VibrationAttributes.Builder()
                    .setUsage(VibrationAttributes.USAGE_ALARM)
                    .build();
                vibrator.vibrate(VibrationEffect.createWaveform(pattern, 0), vibAttrs);
            } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                AudioAttributes vibAttrs = new AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_ALARM)
                    .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                    .build();
                vibrator.vibrate(VibrationEffect.createWaveform(pattern, 0), vibAttrs);
            } else {
                vibrator.vibrate(pattern, 0);
            }
        } catch (Exception e) {
            Log.w(TAG, "Vibration warning: " + e.getMessage());
        }
    }

    @Nullable
    private Vibrator getVibrator() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            VibratorManager vm = (VibratorManager) getSystemService(Context.VIBRATOR_MANAGER_SERVICE);
            return vm != null ? vm.getDefaultVibrator() : null;
        }
        return (Vibrator) getSystemService(Context.VIBRATOR_SERVICE);
    }

    private void acquireMonitorWakeLock() {
        try {
            if (monitorWakeLock == null) {
                PowerManager pm = (PowerManager) getSystemService(Context.POWER_SERVICE);
                if (pm != null) {
                    monitorWakeLock = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "CampusShield:MonitorLoop");
                }
            }
            if (monitorWakeLock != null && !monitorWakeLock.isHeld()) {
                monitorWakeLock.acquire();
            }
        } catch (Exception ignored) {}
    }

    private void releaseMonitorWakeLock() {
        try {
            if (monitorWakeLock != null && monitorWakeLock.isHeld()) {
                monitorWakeLock.release();
            }
        } catch (Exception ignored) {}
    }

    private void acquireAlarmWakeLock() {
        try {
            if (alarmWakeLock == null) {
                PowerManager pm = (PowerManager) getSystemService(Context.POWER_SERVICE);
                if (pm != null) {
                    alarmWakeLock = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "CampusShield:EmergencyBuzzer");
                }
            }
            if (alarmWakeLock != null && !alarmWakeLock.isHeld()) {
                alarmWakeLock.acquire(5 * 60 * 1000L);
            }
        } catch (Exception ignored) {}
    }

    private void releaseAlarmWakeLock() {
        try {
            if (alarmWakeLock != null && alarmWakeLock.isHeld()) {
                alarmWakeLock.release();
            }
        } catch (Exception ignored) {}
    }

    private void createNotificationChannels() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;
        NotificationManager nm = getSystemService(NotificationManager.class);
        if (nm == null) return;

        NotificationChannel monitorChannel = new NotificationChannel(
            CHANNEL_MONITOR_ID,
            "CampusShield Background Monitor",
            NotificationManager.IMPORTANCE_LOW
        );
        monitorChannel.setDescription("Keeps CampusShield listening for emergencies even when closed.");
        monitorChannel.setSound(null, null);
        monitorChannel.enableVibration(false);
        nm.createNotificationChannel(monitorChannel);

        NotificationChannel alarmChannel = new NotificationChannel(
            CHANNEL_ALARM_ID,
            "CampusShield Critical SOS Buzzer",
            NotificationManager.IMPORTANCE_HIGH
        );
        alarmChannel.setDescription("Loud emergency alert notifications and buzzer alarm.");
        alarmChannel.enableVibration(true);
        alarmChannel.setVibrationPattern(new long[]{0, 800, 250, 800, 250, 800});
        Uri alarmSoundUri = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM);
        if (alarmSoundUri == null) {
            alarmSoundUri = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION);
        }
        if (alarmSoundUri != null) {
            AudioAttributes alarmAttrs = new AudioAttributes.Builder()
                .setUsage(AudioAttributes.USAGE_ALARM)
                .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                .build();
            alarmChannel.setSound(alarmSoundUri, alarmAttrs);
        }
        alarmChannel.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
        alarmChannel.setBypassDnd(true);
        nm.createNotificationChannel(alarmChannel);
    }

    private Notification buildMonitoringNotification() {
        Intent launchIntent = new Intent(this, com.app.student.MainActivity.class);
        launchIntent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        PendingIntent contentPending = PendingIntent.getActivity(
            this,
            0,
            launchIntent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        return new NotificationCompat.Builder(this, CHANNEL_MONITOR_ID)
            .setSmallIcon(android.R.drawable.ic_lock_idle_alarm)
            .setContentTitle("CampusShield Emergency Shield Active")
            .setContentText("Monitoring live SOS alerts even when app is closed.")
            .setOngoing(true)
            .setSilent(true)
            .setPriority(NotificationCompat.PRIORITY_LOW)
            .setContentIntent(contentPending)
            .build();
    }

    private Notification buildCriticalAlertNotification(String incidentId, String locationName, String deviceId) {
        Intent openIntent = new Intent(this, com.app.student.MainActivity.class);
        openIntent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        openIntent.putExtra("sos_incident_id", incidentId);
        openIntent.setData(Uri.parse("campusshield://sos/" + Uri.encode(incidentId)));

        PendingIntent openPending = PendingIntent.getActivity(
            this,
            101,
            openIntent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        Intent muteIntent = new Intent(this, EmergencyActionReceiver.class);
        muteIntent.setAction(ACTION_MUTE_CURRENT);
        PendingIntent mutePending = PendingIntent.getBroadcast(
            this,
            102,
            muteIntent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        Notification notif = new NotificationCompat.Builder(this, CHANNEL_ALARM_ID)
            .setSmallIcon(android.R.drawable.ic_dialog_alert)
            .setContentTitle("🚨 CAMPUS EMERGENCY ALERT")
            .setContentText("SOS at " + locationName + " (" + deviceId + ") — Tap to respond!")
            .setStyle(new NotificationCompat.BigTextStyle()
                .bigText("Emergency Button Activated at " + locationName + " (" + deviceId + "). Ringing until acknowledged or resolved."))
            .setCategory(NotificationCompat.CATEGORY_ALARM)
            .setPriority(NotificationCompat.PRIORITY_MAX)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setOngoing(true)
            .setAutoCancel(false)
            .setContentIntent(openPending)
            .setFullScreenIntent(openPending, true)
            .addAction(android.R.drawable.ic_menu_view, "Open & Attend", openPending)
            .addAction(android.R.drawable.ic_lock_silent_mode, "Mute Ring", mutePending)
            .build();

        notif.flags |= Notification.FLAG_INSISTENT | Notification.FLAG_ONGOING_EVENT;
        return notif;
    }

    private void updateNotification(Notification notification) {
        NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm != null) {
            nm.notify(NOTIFICATION_ID, notification);
        }
    }

    @Override
    public void onTaskRemoved(Intent rootIntent) {
        // Schedule AlarmManager watchdog + immediate restart so swiping task closed never stops monitoring
        boolean enabled = getSharedPreferences(PREFS_NAME, MODE_PRIVATE)
            .getBoolean(KEY_MONITORING_ENABLED, true);
        if (enabled) {
            EmergencyWatchdogReceiver.scheduleRestart(getApplicationContext(), 1500L);
            try {
                startServiceCompat(getApplicationContext(), null);
            } catch (Exception ignored) {}
        }
        super.onTaskRemoved(rootIntent);
    }

    @Override
    public void onDestroy() {
        stopBuzzerAndVibration();
        stopScheduler();
        isRunning = false;
        boolean enabled = getSharedPreferences(PREFS_NAME, MODE_PRIVATE)
            .getBoolean(KEY_MONITORING_ENABLED, true);
        if (enabled) {
            EmergencyWatchdogReceiver.scheduleRestart(getApplicationContext(), 2000L);
        }
        super.onDestroy();
    }

    @Nullable
    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }
}
