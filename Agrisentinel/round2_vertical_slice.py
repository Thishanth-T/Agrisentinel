"""
AgriSentinel Round-2 Hardware Bridge, Offline Ring-Buffer, Multilingual SMS & Live Demo Controller
Integrates directly with existing AgriSentinel modules and FastAPI backend (http://127.0.0.1:8000).
"""

import json
import math
import os
import sqlite3
import sys
import time
from typing import Any, Dict
import requests

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
if BASE_DIR not in sys.path:
    sys.path.insert(0, BASE_DIR)

from crypto_engine import CryptoEngine
from farm_registry import FARM_PROFILES, SIMULATOR_TEST_PRIVATE_KEYS

API_BASE = os.getenv("AGRISENTINEL_API_BASE", "http://127.0.0.1:8000")
LOCAL_BUFFER_DB = os.path.join(BASE_DIR, "edge_ring_buffer.db")


def evaluate_fungal_pest_risk(temp_c: float, humidity_pct: float) -> Dict[str, Any]:
    """Computes saturation vapor pressure & VPD to flag fungal/blast outbreak conditions."""
    es = 0.6108 * math.exp((17.27 * temp_c) / (temp_c + 237.3))
    ea = es * (humidity_pct / 100.0)
    vpd_kpa = round(max(0.0, es - ea), 3)
    high_risk = (humidity_pct >= 85.0) and (22.0 <= temp_c <= 32.0) and (vpd_kpa < 0.5)
    return {
        "vpd_kpa": vpd_kpa,
        "fungal_pest_risk": "HIGH_BLIGHT_BLAST_RISK" if high_risk else "LOW",
        "preventive_action": (
            "Avoid overhead irrigation; scout lower canopy for leaf blast/blight; "
            "spray bio-fungicide only if wind <12 km/h and no rain for 6h."
            if high_risk else "Canopy VPD nominal."
        ),
    }


def render_multilingual_sms(plot_id: str, telemetry: Dict[str, Any], claim_inr: float = 0.0) -> Dict[str, str]:
    """Generates <=160-char GSM-ready SMS payloads in EN, HI, TE, TA with concrete thresholds."""
    sm = round(float(telemetry.get("soil_moisture", 0.0)), 1)
    t = round(float(telemetry.get("temperature", 0.0)), 1)
    r = round(float(telemetry.get("rainfall_mm", 0.0)), 1)
    rh = round(float(telemetry.get("humidity", 0.0)), 1)
    pest = evaluate_fungal_pest_risk(t, rh)["fungal_pest_risk"]
    claim_txt = f"Claim Rs.{int(claim_inr)} logged." if claim_inr > 0 else "Monitor plot."
    return {
        "en": f"[AgriSentinel] {plot_id} SM:{sm}% T:{t}C Rain:{r}mm Pest:{pest}. {claim_txt}",
        "hi": f"[AgriSentinel] {plot_id} Nami:{sm}% Tap:{t}C Barish:{r}mm. {claim_txt} Tej dhoop me spray na karein.",
        "te": f"[AgriSentinel] {plot_id} Tema:{sm}% Temp:{t}C Varsham:{r}mm. {claim_txt} Madhyahnam spray cheyavaddu.",
        "ta": f"[AgriSentinel] {plot_id} Eeram:{sm}% Veppam:{t}C Mazhai:{r}mm. {claim_txt} Veyilil marunthu adikkavendam.",
    }


class EdgeStoreAndForwardQueue:
    """Persistent bounded SQLite ring buffer (FIFO eviction at MAX_CAPACITY)."""

    MAX_CAPACITY = 200

    def __init__(self, db_path: str = LOCAL_BUFFER_DB):
        self.db_path = db_path
        with sqlite3.connect(self.db_path) as conn:
            conn.execute("""
                CREATE TABLE IF NOT EXISTS pending_packets (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    node_id TEXT NOT NULL,
                    plot_id TEXT NOT NULL,
                    created_at REAL NOT NULL,
                    payload_json TEXT NOT NULL
                )
            """)
            conn.commit()

    def enqueue(self, signed_packet: Dict[str, Any]) -> int:
        with sqlite3.connect(self.db_path) as conn:
            count = conn.execute("SELECT COUNT(*) FROM pending_packets").fetchone()[0]
            if count >= self.MAX_CAPACITY:
                conn.execute(
                    "DELETE FROM pending_packets WHERE id IN "
                    "(SELECT id FROM pending_packets ORDER BY id ASC LIMIT ?)",
                    (count - self.MAX_CAPACITY + 1,),
                )
            conn.execute(
                "INSERT INTO pending_packets (node_id, plot_id, created_at, payload_json) VALUES (?, ?, ?, ?)",
                (signed_packet["node_id"], signed_packet["plot_id"], time.time(), json.dumps(signed_packet)),
            )
            conn.commit()
            return conn.execute("SELECT COUNT(*) FROM pending_packets").fetchone()[0]

    def flush(self, api_base: str = API_BASE) -> Dict[str, int]:
        flushed = 0
        failed = 0
        with sqlite3.connect(self.db_path) as conn:
            rows = conn.execute("SELECT id, payload_json FROM pending_packets ORDER BY id ASC").fetchall()
            for row_id, raw_json in rows:
                pkt = json.loads(raw_json)
                try:
                    resp = requests.post(f"{api_base}/api/telemetry", json=pkt, timeout=2.5)
                    if resp.status_code in (200, 403):
                        conn.execute("DELETE FROM pending_packets WHERE id = ?", (row_id,))
                        flushed += 1
                    else:
                        failed += 1
                        break
                except requests.RequestException:
                    failed += 1
                    break
            conn.commit()
            remaining = conn.execute("SELECT COUNT(*) FROM pending_packets").fetchone()[0]
        return {"flushed": flushed, "failed": failed, "remaining": remaining}


def build_signed_telemetry(
    node_id: str,
    plot_id: str,
    soil_moisture: float,
    temperature: float,
    humidity: float,
    pressure: float,
    rainfall_mm: float,
    tamper_after_sign: bool = False,
    ts_offset: float = 0.0,
) -> Dict[str, Any]:
    telemetry = {
        "plot_id": plot_id,
        "timestamp": round(time.time() + ts_offset, 2),
        "temperature": round(float(temperature), 2),
        "humidity": round(float(humidity), 2),
        "pressure": round(float(pressure), 2),
        "soil_moisture": round(float(soil_moisture), 2),
        "rainfall_mm": round(float(rainfall_mm), 2),
    }
    sk_hex = SIMULATOR_TEST_PRIVATE_KEYS[node_id]
    sig = CryptoEngine.sign_payload(sk_hex, telemetry)
    if tamper_after_sign:
        telemetry["rainfall_mm"] = 120.0
    return {"node_id": node_id, "plot_id": plot_id, "signature": sig, "telemetry": telemetry}


def run_demo_action(action: str, plot_id: str = "plot_1") -> None:
    node_id = FARM_PROFILES[plot_id]["assigned_node_id"]
    queue = EdgeStoreAndForwardQueue()

    if action == "heatwave":
        pkt = build_signed_telemetry(node_id, plot_id, 13.5, 42.8, 22.0, 1007.5, 0.0)
        res = requests.post(f"{API_BASE}/api/telemetry", json=pkt, timeout=4).json()
        print("[HEATWAVE]", json.dumps(res, indent=2)[:700])
        print("[SMS MULTI-LANG]", json.dumps(render_multilingual_sms(plot_id, pkt["telemetry"], 50000), indent=2))

    elif action == "pest_humidity":
        pkt = build_signed_telemetry(node_id, plot_id, 62.0, 27.5, 91.0, 1005.0, 12.0)
        risk = evaluate_fungal_pest_risk(27.5, 91.0)
        res = requests.post(f"{API_BASE}/api/telemetry", json=pkt, timeout=4).json()
        print("[PEST RISK]", json.dumps(risk, indent=2))
        print("[INGEST]", res.get("status"))

    elif action == "packet_drop":
        requests.post(f"{API_BASE}/api/simulation/connectivity", json={"plot_id": plot_id, "online": False}, timeout=4)
        pkt = build_signed_telemetry(node_id, plot_id, 28.0, 31.2, 58.0, 1011.0, 18.4)
        qlen = queue.enqueue(pkt)
        print(f"[OFFLINE] Connectivity dropped. Buffered packet in SQLite ring queue (depth={qlen}).")

    elif action == "recover_flush":
        requests.post(f"{API_BASE}/api/simulation/connectivity", json={"plot_id": plot_id, "online": True}, timeout=4)
        report = queue.flush()
        print("[RECOVERY FLUSH]", report)

    elif action == "tamper_attack":
        pkt = build_signed_telemetry(node_id, plot_id, 30.0, 29.0, 50.0, 1012.0, 2.0, tamper_after_sign=True)
        resp = requests.post(f"{API_BASE}/api/telemetry", json=pkt, timeout=4)
        print(f"[TAMPER DEFENSE] HTTP {resp.status_code} -> {resp.json()}")

    elif action == "serial_bridge":
        import serial
        port = sys.argv[2] if len(sys.argv) > 2 else os.getenv("ESP32_COM_PORT", "COM5")
        print(f"[SERIAL BRIDGE] Listening on {port} @ 115200 baud...", flush=True)
        with serial.Serial(port, 115200, timeout=2) as ser:
            while True:
                line = ser.readline().decode("utf-8", errors="ignore").strip()
                if not line.startswith("{"):
                    continue
                try:
                    raw = json.loads(line)
                except json.JSONDecodeError:
                    continue
                if "soil_moisture" not in raw:
                    continue
                pkt = build_signed_telemetry(
                    raw.get("node_id", node_id),
                    raw.get("plot_id", plot_id),
                    raw["soil_moisture"], raw.get("temperature", 29.4),
                    raw.get("humidity", 66.0), raw.get("pressure", 1009.5), raw.get("rainfall_mm", 0.0)
                )
                try:
                    r = requests.post(f"{API_BASE}/api/telemetry", json=pkt, timeout=2.5)
                    print(
                        f"[HW -> BACKEND] seq={raw.get('seq')} status={r.status_code} "
                        f"SM={raw['soil_moisture']}% (adc={raw.get('soil_adc')}) "
                        f"Rain={raw['rainfall_mm']}mm wet={raw.get('rain_detected')} tips={raw.get('rain_tips')}",
                        flush=True,
                    )
                    if raw.get("ptt_pressed"):
                        import subprocess
                        target_plot = raw.get("plot_id", plot_id)
                        try:
                            vr = requests.post(
                                f"{API_BASE}/api/telecom/trigger-voice",
                                json={"plot_id": target_plot, "phone_number": "+919363849952"},
                                timeout=3.0,
                            )
                            print(f"[PTT HARDWARE TRIGGER] Voice Alert Dispatched! status={vr.status_code}", flush=True)
                        except requests.RequestException as ve:
                            print(f"[PTT HARDWARE TRIGGER ERROR] {ve}", flush=True)
                        speech = (
                            f"AgriSentinel alert on plot 1. Soil moisture is {raw['soil_moisture']:.0f} percent. "
                            f"Rainfall is {raw['rainfall_mm']:.1f} millimeters."
                        )
                        ps_cmd = (
                            "Add-Type -AssemblyName System.Speech; "
                            "(New-Object System.Speech.Synthesis.SpeechSynthesizer).Speak(" + json.dumps(speech) + ")"
                        )
                        subprocess.Popen(["powershell", "-NoProfile", "-Command", ps_cmd])
                except requests.RequestException:
                    qlen = queue.enqueue(pkt)
                    print(f"[HW -> OFFLINE BUFFER] depth={qlen}", flush=True)


if __name__ == "__main__":
    cmd = sys.argv[1] if len(sys.argv) > 1 else "heatwave"
    run_demo_action(cmd)
