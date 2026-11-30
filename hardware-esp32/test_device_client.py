#!/usr/bin/env python3
"""
CampusShield - Hardware Node CLI Simulator & Tester
Simulates physical ESP32 stations sending heartbeats and emergency triggers
"""

import sys
import time
import requests
import json

BASE_URL = "http://localhost:5000/api"

def print_banner():
    print("=" * 60)
    print("  CAMPUSSHIELD - PHYSICAL ESP32 HARDWARE CLI TESTER")
    print("=" * 60)

def test_heartbeat(device_id="PB002"):
    url = f"{BASE_URL}/devices/{device_id}/heartbeat"
    payload = {
        "batteryLevel": 94,
        "signalStrength": -61,
        "ipAddress": "192.168.10.102",
        "firmwareVersion": "v2.4.1-esp32"
    }
    headers = {
        "Content-Type": "application/json",
        "x-device-id": device_id,
        "x-device-api-key": f"KEY_{device_id}_CAMPUS_SECURE_AUTH"
    }
    print(f"[*] Sending heartbeat for {device_id} to {url}...")
    try:
        r = requests.post(url, json=payload, headers=headers, timeout=5)
        print(f"[+] Server Response (HTTP {r.status_code}):", r.json())
    except Exception as e:
        print("[-] Connection failed:", e)

def trigger_panic(device_id="PB002"):
    url = f"{BASE_URL}/devices/{device_id}/trigger"
    payload = {
        "deviceId": device_id,
        "source": "PHYSICAL_ESP32_CLI_SIMULATOR",
        "isSimulated": False,
        "customNotes": f"Physical emergency panic button pressed at station {device_id}."
    }
    headers = {
        "Content-Type": "application/json",
        "x-device-id": device_id,
        "x-device-api-key": f"KEY_{device_id}_CAMPUS_SECURE_AUTH"
    }
    print(f"[!] TRIGGERING EMERGENCY PANIC BUTTON ON {device_id}...")
    try:
        r = requests.post(url, json=payload, headers=headers, timeout=5)
        print(f"[+] Alert Dispatched! (HTTP {r.status_code}):", json.dumps(r.json(), indent=2))
    except Exception as e:
        print("[-] Trigger failed:", e)

if __name__ == "__main__":
    print_banner()
    dev = sys.argv[2] if len(sys.argv) > 2 else "PB002"
    action = sys.argv[1] if len(sys.argv) > 1 else "trigger"

    if action == "heartbeat":
        test_heartbeat(dev)
    elif action == "trigger":
        trigger_panic(dev)
    else:
        print("Usage: python test_device_client.py [heartbeat|trigger] [DEVICE_ID]")
        print("Example: python test_device_client.py trigger PB001")
