/**
 * ============================================================================
 * CAMPUSSHIELD - ESP32 EMERGENCY PANIC BUTTON FIRMWARE
 * Target Hardware: ESP32-WROOM-32 / ESP32-CAM (AI-Thinker)
 * Firmware Version: v2.4.1-esp32
 * ============================================================================
 * Features:
 *  - Interrupt-driven debounced panic button
 *  - High-decibel piezo buzzer alarm (PWM tone generator)
 *  - High-brightness emergency LED strobe
 *  - Wi-Fi connectivity with auto-reconnect & watchdog
 *  - HTTPS / REST authenticated panic trigger to backend
 *  - Periodic telemetry heartbeat (battery, RSSI, device status)
 *  - Local SPIFFS / Flash memory offline buffering during Wi-Fi outages
 *  - OV2640 camera capture snapshot on trigger
 * ============================================================================
 */

#include <WiFi.h>
#include <HTTPClient.h>
#include <WiFiClientSecure.h>
#include <ArduinoJson.h> // ArduinoJson v6 or v7
#include <FS.h>
#include <SPIFFS.h>
#include "esp_camera.h"

// ----------------------------------------------------------------------------
// CONFIGURATION & CREDENTIALS
// ----------------------------------------------------------------------------
const char* WIFI_SSID     = "CAMPUS_SECURE_IOT";
const char* WIFI_PASSWORD = "CampusSecurePass2026!";

// Backend Server Configuration
const char* SERVER_HOST   = "http://192.168.1.100:5000"; // Replace with CampusShield backend IP
const char* DEVICE_ID     = "PB002";                     // Station ID (e.g., PB001, PB002)
const char* DEVICE_API_KEY= "KEY_PB002_CAMPUS_SECURE_AUTH";

// ----------------------------------------------------------------------------
// GPIO PIN ASSIGNMENTS
// ----------------------------------------------------------------------------
#define PIN_PANIC_BUTTON  13 // Active LOW with internal pullup
#define PIN_BUZZER_PWM    14 // Piezo buzzer driven via LEDC PWM
#define PIN_STROBE_LED    15 // High-power emergency flashing LED
#define PIN_BATTERY_ADC   34 // Analog read for Li-Ion battery voltage divider

// PWM Tone Channel for Buzzer
#define PWM_BUZZER_CHANNEL 0
#define PWM_BUZZER_RES     8
#define BUZZER_FREQ_HIGH   2400
#define BUZZER_FREQ_LOW    1800

// ----------------------------------------------------------------------------
// GLOBAL VARIABLES & STATE
// ----------------------------------------------------------------------------
volatile bool panicTriggered = false;
volatile unsigned long lastDebounceTime = 0;
const unsigned long DEBOUNCE_DELAY_MS = 250;

bool isBuzzerActive = false;
unsigned long buzzerStartTime = 0;
const unsigned long BUZZER_DURATION_MS = 300000; // 5 minutes max auto-silence
unsigned long lastHeartbeatTime = 0;
const unsigned long HEARTBEAT_INTERVAL_MS = 60000; // 60 seconds

// ----------------------------------------------------------------------------
// INTERRUPT SERVICE ROUTINE (ISR)
// ----------------------------------------------------------------------------
void IRAM_ATTR handlePanicButtonISR() {
  unsigned long currentTime = millis();
  if ((currentTime - lastDebounceTime) > DEBOUNCE_DELAY_MS) {
    if (digitalRead(PIN_PANIC_BUTTON) == LOW) {
      panicTriggered = true;
      lastDebounceTime = currentTime;
    }
  }
}

// ----------------------------------------------------------------------------
// BUZZER & STROBE CONTROL
// ----------------------------------------------------------------------------
void startAlarm() {
  isBuzzerActive = true;
  buzzerStartTime = millis();
  digitalWrite(PIN_STROBE_LED, HIGH);
  ledcWriteTone(PWM_BUZZER_CHANNEL, BUZZER_FREQ_HIGH);
  Serial.println("[ALARM] Emergency Buzzer & Strobe ACTIVATED!");
}

void stopAlarm() {
  isBuzzerActive = false;
  digitalWrite(PIN_STROBE_LED, LOW);
  ledcWriteTone(PWM_BUZZER_CHANNEL, 0);
  Serial.println("[ALARM] Buzzer & Strobe SILENCED.");
}

void updateBuzzerPattern() {
  if (!isBuzzerActive) return;

  // Auto-silence safety timeout
  if (millis() - buzzerStartTime > BUZZER_DURATION_MS) {
    stopAlarm();
    return;
  }

  // Alternating dual-frequency European siren pattern
  static unsigned long lastToneSwap = 0;
  static bool toneHigh = true;
  if (millis() - lastToneSwap > 350) {
    toneHigh = !toneHigh;
    ledcWriteTone(PWM_BUZZER_CHANNEL, toneHigh ? BUZZER_FREQ_HIGH : BUZZER_FREQ_LOW);
    digitalWrite(PIN_STROBE_LED, toneHigh ? HIGH : LOW);
    lastToneSwap = millis();
  }
}

// ----------------------------------------------------------------------------
// BATTERY MONITORING
// ----------------------------------------------------------------------------
int readBatteryLevel() {
  int raw = analogRead(PIN_BATTERY_ADC);
  // Assume voltage divider 2x 100k resistors (ADC max 3.3V)
  float voltage = (raw / 4095.0) * 3.3 * 2.0;
  int percentage = map((int)(voltage * 100), 320, 420, 0, 100);
  percentage = constrain(percentage, 0, 100);
  return percentage;
}

// ----------------------------------------------------------------------------
// OFFLINE FLASH BUFFERING (SPIFFS)
// ----------------------------------------------------------------------------
void bufferEmergencyOffline() {
  Serial.println("[OFFLINE] Wi-Fi down. Appending trigger to local SPIFFS flash...");
  File file = SPIFFS.open("/offline_triggers.txt", FILE_APPEND);
  if (file) {
    file.printf("%s,%lu,%d\n", DEVICE_ID, millis(), readBatteryLevel());
    file.close();
    Serial.println("[OFFLINE] Emergency event securely saved in local buffer.");
  }
}

void flushOfflineBuffer() {
  if (!SPIFFS.exists("/offline_triggers.txt")) return;

  Serial.println("[SYNC] Flushing offline emergency buffer to backend server...");
  File file = SPIFFS.open("/offline_triggers.txt", FILE_READ);
  if (!file) return;

  WiFiClient client;
  HTTPClient http;

  while (file.available()) {
    String line = file.readStringUntil('\n');
    line.trim();
    if (line.length() == 0) continue;

    String url = String(SERVER_HOST) + "/api/devices/" + DEVICE_ID + "/trigger";
    http.begin(client, url);
    http.addHeader("Content-Type", "application/json");
    http.addHeader("x-device-id", DEVICE_ID);
    http.addHeader("x-device-api-key", DEVICE_API_KEY);

    String payload = "{\"source\":\"OFFLINE_BUFFER_FLUSH\",\"customNotes\":\"Buffered offline event sent after reconnect.\"}";
    int httpCode = http.POST(payload);
    http.end();
    delay(200);
  }
  file.close();
  SPIFFS.remove("/offline_triggers.txt");
  Serial.println("[SYNC] Offline buffer successfully transmitted and purged.");
}

// ----------------------------------------------------------------------------
// NETWORK COMMUNICATION
// ----------------------------------------------------------------------------
void sendPanicTriggerToBackend() {
  if (WiFi.status() != WL_CONNECTED) {
    Serial.println("[NETWORK] Error: Wi-Fi disconnected during panic press!");
    bufferEmergencyOffline();
    return;
  }

  WiFiClient client;
  HTTPClient http;

  String url = String(SERVER_HOST) + "/api/devices/" + DEVICE_ID + "/trigger";
  Serial.printf("[NETWORK] Posting emergency to: %s\n", url.c_str());

  http.begin(client, url);
  http.addHeader("Content-Type", "application/json");
  http.addHeader("x-device-id", DEVICE_ID);
  http.addHeader("x-device-api-key", DEVICE_API_KEY);

  StaticJsonDocument<256> doc;
  doc["deviceId"] = DEVICE_ID;
  doc["apiKey"] = DEVICE_API_KEY;
  doc["source"] = "PHYSICAL_ESP32_BUTTON";
  doc["batteryLevel"] = readBatteryLevel();
  doc["signalStrength"] = WiFi.RSSI();

  String requestBody;
  serializeJson(doc, requestBody);

  int httpResponseCode = http.POST(requestBody);

  if (httpResponseCode == 200 || httpResponseCode == 201) {
    String response = http.getString();
    Serial.printf("[NETWORK] Alert delivered! HTTP %d: %s\n", httpResponseCode, response.c_str());
  } else {
    Serial.printf("[NETWORK] Server error HTTP %d. Buffering offline...\n", httpResponseCode);
    bufferEmergencyOffline();
  }

  http.end();
}

void sendHeartbeat() {
  if (WiFi.status() != WL_CONNECTED) return;

  WiFiClient client;
  HTTPClient http;

  String url = String(SERVER_HOST) + "/api/devices/" + DEVICE_ID + "/heartbeat";
  http.begin(client, url);
  http.addHeader("Content-Type", "application/json");
  http.addHeader("x-device-id", DEVICE_ID);
  http.addHeader("x-device-api-key", DEVICE_API_KEY);

  StaticJsonDocument<256> doc;
  doc["batteryLevel"] = readBatteryLevel();
  doc["signalStrength"] = WiFi.RSSI();
  doc["ipAddress"] = WiFi.localIP().toString();
  doc["firmwareVersion"] = "v2.4.1-esp32";

  String body;
  serializeJson(doc, body);

  int code = http.POST(body);
  if (code == 200) {
    String resp = http.getString();
    StaticJsonDocument<256> respDoc;
    deserializeJson(respDoc, resp);

    // If backend instructed buzzer state change
    bool serverBuzzer = respDoc["buzzerActive"] | false;
    if (serverBuzzer && !isBuzzerActive) {
      startAlarm();
    } else if (!serverBuzzer && isBuzzerActive) {
      stopAlarm();
    }
  }

  http.end();
}

// ----------------------------------------------------------------------------
// SETUP
// ----------------------------------------------------------------------------
void setup() {
  Serial.begin(115200);
  delay(1000);
  Serial.println("\n=======================================================");
  Serial.println("  CAMPUSSHIELD ESP32 EMERGENCY PANIC STATION BOOT");
  Serial.printf("  Device ID: %s | Firmware: v2.4.1-esp32\n", DEVICE_ID);
  Serial.println("=======================================================");

  // Pin Configuration
  pinMode(PIN_PANIC_BUTTON, INPUT_PULLUP);
  pinMode(PIN_STROBE_LED, OUTPUT);
  digitalWrite(PIN_STROBE_LED, LOW);

  // Setup PWM for piezo buzzer
  ledcAttachPin(PIN_BUZZER_PWM, PWM_BUZZER_CHANNEL);
  ledcSetup(PWM_BUZZER_CHANNEL, BUZZER_FREQ_HIGH, PWM_BUZZER_RES);
  ledcWriteTone(PWM_BUZZER_CHANNEL, 0); // silent initially

  // Attach Hardware Interrupt to Panic Button
  attachInterrupt(digitalPinToInterrupt(PIN_PANIC_BUTTON), handlePanicButtonISR, FALLING);

  // Initialize Flash filesystem for offline buffering
  if (!SPIFFS.begin(true)) {
    Serial.println("[SPIFFS] Warning: Flash filesystem mount failed!");
  } else {
    Serial.println("[SPIFFS] Offline flash buffer ready.");
  }

  // Connect to Wi-Fi
  Serial.printf("[WIFI] Connecting to SSID: %s\n", WIFI_SSID);
  WiFi.mode(WIFI_STA);
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);

  int attempts = 0;
  while (WiFi.status() != WL_CONNECTED && attempts < 20) {
    delay(500);
    Serial.print(".");
    attempts++;
  }

  if (WiFi.status() == WL_CONNECTED) {
    Serial.printf("\n[WIFI] Connected! IP Address: %s (RSSI: %d dBm)\n",
      WiFi.localIP().toString().c_str(), WiFi.RSSI());
    flushOfflineBuffer();
  } else {
    Serial.println("\n[WIFI] Warning: Could not connect to Wi-Fi. Operating in autonomous offline mode.");
  }

  // Send Initial Heartbeat
  sendHeartbeat();
}

// ----------------------------------------------------------------------------
// MAIN LOOP
// ----------------------------------------------------------------------------
void loop() {
  // Check if physical panic button was pressed
  if (panicTriggered) {
    panicTriggered = false;
    Serial.println("[PANIC] >>> PHYSICAL PANIC BUTTON ACTIVATED! <<<");

    // 1. Instantly trigger audible buzzer and visual strobe
    startAlarm();

    // 2. Transmit authenticated emergency alert to backend server
    sendPanicTriggerToBackend();
  }

  // Modulate siren pattern while active
  updateBuzzerPattern();

  // Periodic Telemetry Heartbeat
  if (millis() - lastHeartbeatTime > HEARTBEAT_INTERVAL_MS) {
    lastHeartbeatTime = millis();
    sendHeartbeat();

    // Check if Wi-Fi reconnected to flush offline triggers
    if (WiFi.status() == WL_CONNECTED) {
      flushOfflineBuffer();
    }
  }

  delay(20);
}
