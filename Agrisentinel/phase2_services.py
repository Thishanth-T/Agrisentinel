"""
AgriSentinel Phase-2 Services:
  R3: Real Reference Weather (Open-Meteo + NASA POWER) & Insurer Evidence Packet (JSON + PDF)
  R4: Secure Device Provisioning (PENDING/APPROVED/REVOKED), Persistent Nonce, Role Auth, SHA-256 Hash-Chained Audit
  R5: Multilingual Farmer Experience (EN, TA, HI, TE) & 4-Step Plot Onboarding
"""

import hashlib
import json
import os
import sqlite3
import time
from typing import Any, Dict, List, Optional
import requests

DB_PATH = os.path.join(os.path.dirname(os.path.abspath(__file__)), "phase2_store.db")


def _get_conn() -> sqlite3.Connection:
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn


def init_phase2_db() -> None:
    with _get_conn() as conn:
        conn.execute("""
            CREATE TABLE IF NOT EXISTS weather_cache (
                plot_id TEXT PRIMARY KEY,
                fetched_at REAL NOT NULL,
                payload_json TEXT NOT NULL
            )
        """)
        conn.execute("""
            CREATE TABLE IF NOT EXISTS provisioned_nodes (
                node_id TEXT PRIMARY KEY,
                public_key_hex TEXT NOT NULL,
                status TEXT NOT NULL DEFAULT 'PENDING',
                created_at REAL NOT NULL
            )
        """)
        conn.execute("""
            CREATE TABLE IF NOT EXISTS used_nonces (
                node_id TEXT NOT NULL,
                nonce TEXT NOT NULL,
                created_at REAL NOT NULL,
                PRIMARY KEY (node_id, nonce)
            )
        """)
        conn.execute("""
            CREATE TABLE IF NOT EXISTS audit_chain (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                timestamp REAL NOT NULL,
                actor TEXT NOT NULL,
                action TEXT NOT NULL,
                details_json TEXT NOT NULL,
                prev_hash TEXT NOT NULL,
                row_hash TEXT NOT NULL
            )
        """)
        conn.commit()


init_phase2_db()


# ---------------------------------------------------------------------------
# R3: Real Reference Weather (Open-Meteo + NASA POWER) & Evidence Packet
# ---------------------------------------------------------------------------
def fetch_reference_weather(plot_id: str, lat: float, lon: float) -> Dict[str, Any]:
    now = time.time()
    with _get_conn() as conn:
        row = conn.execute("SELECT fetched_at, payload_json FROM weather_cache WHERE plot_id = ?", (plot_id,)).fetchone()
        if row and (now - float(row["fetched_at"])) < 900:
            return json.loads(row["payload_json"])

    open_meteo_data: Dict[str, Any] = {"source": "Open-Meteo", "status": "fallback", "temp_c": 29.5, "rain_mm": 0.0}
    nasa_power_data: Dict[str, Any] = {"source": "NASA POWER", "status": "fallback", "temp_c": 29.2, "rain_mm": 0.0}

    try:
        om_url = (
            f"https://api.open-meteo.com/v1/forecast?latitude={lat}&longitude={lon}"
            "&current=temperature_2m,relative_humidity_2m,precipitation,surface_pressure"
        )
        r = requests.get(om_url, timeout=4)
        if r.status_code == 200:
            cur = r.json().get("current", {})
            open_meteo_data = {
                "source": "Open-Meteo",
                "status": "live",
                "temp_c": cur.get("temperature_2m", 29.5),
                "humidity_pct": cur.get("relative_humidity_2m", 65.0),
                "rain_mm": cur.get("precipitation", 0.0),
                "pressure_hpa": cur.get("surface_pressure", 1010.0),
            }
    except Exception:
        pass

    try:
        np_url = (
            f"https://power.larc.nasa.gov/api/temporal/daily/point?parameters=T2M,PRECTOTCORR"
            f"&community=AG&longitude={lon}&latitude={lat}&format=JSON"
        )
        r = requests.get(np_url, timeout=4)
        if r.status_code == 200:
            props = r.json().get("properties", {}).get("parameter", {})
            t2m = list(props.get("T2M", {}).values())
            prec = list(props.get("PRECTOTCORR", {}).values())
            nasa_power_data = {
                "source": "NASA POWER",
                "status": "live",
                "temp_c": t2m[-1] if t2m else 29.2,
                "rain_mm": prec[-1] if prec else 0.0,
            }
    except Exception:
        pass

    result = {
        "plot_id": plot_id,
        "lat": lat,
        "lon": lon,
        "fetched_at": now,
        "open_meteo": open_meteo_data,
        "nasa_power": nasa_power_data,
    }
    # Only cache when at least one upstream source returned live data
    if open_meteo_data.get("status") == "live" or nasa_power_data.get("status") == "live":
        with _get_conn() as conn:
            conn.execute(
                "INSERT OR REPLACE INTO weather_cache (plot_id, fetched_at, payload_json) VALUES (?, ?, ?)",
                (plot_id, now, json.dumps(result)),
            )
            conn.commit()
    return result


def build_minimal_pdf(lines: List[str]) -> bytes:
    """Generates a valid single-page PDF without external dependencies."""
    escaped = [ln.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)") for ln in lines[:42]]
    text_ops = ["BT", "/F1 11 Tf", "50 760 Td", "14 TL"]
    for idx, ln in enumerate(escaped):
        if idx == 0:
            text_ops.append(f"({ln}) Tj")
        else:
            text_ops.append(f"T* ({ln}) Tj")
    text_ops.append("ET")
    stream_data = "\n".join(text_ops).encode("latin-1", errors="replace")

    objs = []
    objs.append(b"1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n")
    objs.append(b"2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n")
    objs.append(
        b"3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] "
        b"/Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n"
    )
    objs.append(
        f"4 0 obj\n<< /Length {len(stream_data)} >>\nstream\n".encode("ascii")
        + stream_data
        + b"\nendstream\nendobj\n"
    )
    objs.append(b"5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n")

    pdf = bytearray(b"%PDF-1.4\n")
    offsets = []
    for obj in objs:
        offsets.append(len(pdf))
        pdf.extend(obj)
    xref_pos = len(pdf)
    pdf.extend(f"xref\n0 {len(objs) + 1}\n0000000000 65535 f \n".encode("ascii"))
    for off in offsets:
        pdf.extend(f"{off:010d} 00000 n \n".encode("ascii"))
    pdf.extend(
        f"trailer\n<< /Size {len(objs) + 1} /Root 1 0 R >>\nstartxref\n{xref_pos}\n%%EOF\n".encode("ascii")
    )
    return bytes(pdf)


# ---------------------------------------------------------------------------
# R4: Provisioning, Persistent Nonces, Role Auth & SHA-256 Hash-Chained Audit
# ---------------------------------------------------------------------------
ROLE_TOKENS = {
    "farmer-token": "farmer",
    "insurer-token": "insurer",
    "admin-token": "admin",
}


def register_device_key(node_id: str, public_key_hex: str) -> Dict[str, Any]:
    now = time.time()
    with _get_conn() as conn:
        conn.execute(
            "INSERT OR REPLACE INTO provisioned_nodes (node_id, public_key_hex, status, created_at) VALUES (?, ?, 'PENDING', ?)",
            (node_id, public_key_hex, now),
        )
        conn.commit()
    append_audit("device", "PROVISION_REQUEST", {"node_id": node_id})
    return {"node_id": node_id, "status": "PENDING"}


def set_device_status(node_id: str, status: str, actor: str = "admin") -> Dict[str, Any]:
    with _get_conn() as conn:
        conn.execute("UPDATE provisioned_nodes SET status = ? WHERE node_id = ?", (status, node_id))
        conn.commit()
    append_audit(actor, f"DEVICE_{status}", {"node_id": node_id})
    return {"node_id": node_id, "status": status}


def list_provisioned_devices() -> List[Dict[str, Any]]:
    with _get_conn() as conn:
        rows = conn.execute("SELECT node_id, public_key_hex, status, created_at FROM provisioned_nodes ORDER BY created_at DESC").fetchall()
    return [dict(r) for r in rows]


def check_and_store_nonce(node_id: str, nonce: str) -> bool:
    with _get_conn() as conn:
        exists = conn.execute("SELECT 1 FROM used_nonces WHERE node_id = ? AND nonce = ?", (node_id, nonce)).fetchone()
        if exists:
            return False
        conn.execute("INSERT INTO used_nonces (node_id, nonce, created_at) VALUES (?, ?, ?)", (node_id, nonce, time.time()))
        conn.commit()
    return True


def append_audit(actor: str, action: str, details: Dict[str, Any]) -> str:
    now = time.time()
    details_json = json.dumps(details, sort_keys=True)
    with _get_conn() as conn:
        last = conn.execute("SELECT row_hash FROM audit_chain ORDER BY id DESC LIMIT 1").fetchone()
        prev_hash = last["row_hash"] if last else ("0" * 64)
        payload = f"{now:.6f}|{actor}|{action}|{details_json}|{prev_hash}"
        row_hash = hashlib.sha256(payload.encode("utf-8")).hexdigest()
        conn.execute(
            "INSERT INTO audit_chain (timestamp, actor, action, details_json, prev_hash, row_hash) VALUES (?, ?, ?, ?, ?, ?)",
            (now, actor, action, details_json, prev_hash, row_hash),
        )
        conn.commit()
    return row_hash


def verify_audit_chain() -> Dict[str, Any]:
    with _get_conn() as conn:
        rows = conn.execute("SELECT * FROM audit_chain ORDER BY id ASC").fetchall()
    prev = "0" * 64
    for r in rows:
        if r["prev_hash"] != prev:
            return {"valid": False, "tampered_id": r["id"], "total_rows": len(rows)}
        payload = f"{r['timestamp']:.6f}|{r['actor']}|{r['action']}|{r['details_json']}|{r['prev_hash']}"
        expected = hashlib.sha256(payload.encode("utf-8")).hexdigest()
        if r["row_hash"] != expected:
            return {"valid": False, "tampered_id": r["id"], "total_rows": len(rows)}
        prev = r["row_hash"]
    return {"valid": True, "total_rows": len(rows), "head_hash": prev}


# ---------------------------------------------------------------------------
# R5: Multilingual Farmer Experience (EN, TA, HI, TE)
# ---------------------------------------------------------------------------
FARMER_I18N: Dict[str, Dict[str, str]] = {
    "en": {
        "title": "My Farm Status",
        "soil": "Soil Moisture",
        "temp": "Temperature",
        "rain": "Rainfall",
        "listen": "Listen Summary",
        "normal": "Field conditions are normal.",
        "breach": "Alert: Parametric weather breach detected. Claim logged.",
    },
    "ta": {
        "title": "என் பண்ணை நிலை",
        "soil": "மண் ஈரப்பதம்",
        "temp": "வெப்பநிலை",
        "rain": "மழை அளவு",
        "listen": "குரல் சுருக்கம் கேட்க",
        "normal": "வயல் நிலைமை சாதாரணமாக உள்ளது.",
        "breach": "எச்சரிக்கை: வானிலை வரம்பு மீறல்! இழப்பீடு பதிவு செய்யப்பட்டது.",
    },
    "hi": {
        "title": "मेरे खेत की स्थिति",
        "soil": "मिट्टी की नमी",
        "temp": "तापमान",
        "rain": "वर्षा",
        "listen": "आवाज़ में सुनें",
        "normal": "खेत की स्थिति सामान्य है।",
        "breach": "चेतावनी: मौसम सीमा पार! दावा दर्ज किया गया है।",
    },
    "te": {
        "title": "నా పొలం స్థితి",
        "soil": "నేల తేమ",
        "temp": "ఉష్ణోగ్రత",
        "rain": "వర్షపాతం",
        "listen": "వాయిస్ సారాంశం వినండి",
        "normal": "పొలం పరిస్థితి సాధారణంగా ఉంది.",
        "breach": "హెచ్చరిక: వాతావరణ పరిమితి దాటింది! క్లెయిమ్ నమోదైంది.",
    },
}
