# AgriSentinel — Team HWA26-9JQU

**Hardware-Signed Parametric Micro-Insurance & Edge Telemetry Platform**

AgriSentinel eliminates basis risk and long claim-settlement delays in parametric crop insurance by combining **ECDSA SECP256k1** hardware-signed edge telemetry (`ESP32` + `ESP8266`), **LittleFS offline buffering**, **fault-vs-event classification** with neighbour and reference-weather cross-checks, **spatial-temporal reconciliation** (`Open-Meteo` + `NASA POWER`), **tamper-evident SHA-256 audit chaining**, **multilingual farmer UX & voice alerts** (`en`, `ta`, `hi`, `te` via `MAX98357A` I2S speaker + `Twilio`), and **automated insurer evidence packet export** (JSON + PDF).

> **Commit & Audit Scope:** Documentation aligned to `main` @ `0b03845`. Verified implementation details are separated cleanly from hardware/external evidence items that must be captured during live runs. See [PHASE2_AUDIT.md](PHASE2_AUDIT.md) and [ANTIGRAVITY_SUMMARY.md](ANTIGRAVITY_SUMMARY.md) for full traceability.

---

## Table of Contents

1. [Why AgriSentinel Outperforms Existing Systems](#why-agrisentinel-outperforms-existing-systems)
2. [System Architecture](#system-architecture)
2. [Requirements Coverage Matrix (R1–R5 & NFR)](#requirements-coverage-matrix-r1r5--nfr)
3. [Detailed Requirement Breakdown](#detailed-requirement-breakdown)
   - [R1: Physical ESP32 Edge Node, On-Device Signing & Offline Buffering](#r1-physical-esp32-edge-node-on-device-signing--offline-buffering-10-pts)
   - [R2: Fault-vs-Event Classifier & Neighbour/Weather Checks](#r2-fault-vs-event-classifier--neighbourweather-checks-9-pts)
   - [R3: Reference Weather & Insurer Evidence Packet](#r3-reference-weather--insurer-evidence-packet-7-pts)
   - [R4: Secure Device Provisioning, RBAC, Nonce & Tamper-Evident Audit](#r4-secure-device-provisioning-rbac-nonce--tamper-evident-audit-7-pts)
   - [R5: Farmer Experience (TE / TA / HI / EN), Onboarding & Voice Alerts](#r5-farmer-experience-te--ta--hi--en-onboarding--voice-alerts-5-pts)
   - [NFR: Scale Test, Power Budget, Tests & Reproducible Setup](#nfr-scale-test-power-budget-tests--reproducible-setup-4-pts)
4. [Complete API Reference](#complete-api-reference)
5. [Hardware Wiring, Power Budget & BOM](#hardware-wiring-power-budget--bom)
6. [Database Schema (Phase 2 SQLite Store)](#database-schema-phase-2-sqlite-store)
7. [Repository Map](#repository-map)
8. [Environment Variables](#environment-variables)
9. [Setup, Run & Docker Instructions](#setup-run--docker-instructions)
10. [Testing & Load Testing](#testing--load-testing)
11. [Security & Prototype Limitations](#security--prototype-limitations)
12. [Evaluator Evidence Checklist](#evaluator-evidence-checklist)

---

## Why AgriSentinel Outperforms Existing Systems

| Dimension | Traditional Indemnity / Crop Insurance | Basic IoT Weather Dashboards | **AgriSentinel (Team HWA26-9JQU)** |
| :--- | :--- | :--- | :--- |
| **Basis Risk** | High — relies on distant taluk/district weather stations | Single unverified sensor on plot | **Eliminated by design** — combines on-plot ESP32 + ESP8266 neighbour cross-check + Open-Meteo + NASA POWER |
| **Data Integrity** | Manual field surveys / editable spreadsheets | Plain unsigned HTTP JSON | **Hardware-signed edge telemetry** (`ECDSA SECP256k1` + `RFC-8785` canonical JSON) |
| **Offline Resilience** | Not applicable | Drops packets when cellular/Wi-Fi fails | **`LittleFS` offline ring/queue buffer** with ordered flush on reconnect |
| **Fault vs. Fraud Detection** | Post-claim manual inspection | Triggers false alerts on stuck/spiking probes | **Explainable `RandomForest` classifier** separating `GENUINE_EVENT`, `SENSOR_FAULT`, and `SUSPECTED_SPOOF` with 3 reasons |
| **Replay Protection** | None | None | **Persistent SQLite anti-replay (`used_nonces`)** with `(node_id, nonce)` primary key |
| **Auditability** | Opaque internal records | Mutable database rows | **SHA-256 hash-chained `audit_chain`** — modifying any single field breaks verification immediately |
| **Insurer Evidence** | Months of manual paperwork | Raw CSV exports | **One-click Insurer Evidence Packet** (`JSON` + `%PDF-1.4`) bundling plot metadata, weather & verification |
| **Farmer Accessibility** | English-heavy forms / delayed SMS | Mobile web chart (English only) | **4 languages (`en`, `ta`, `hi`, `te`) + `MAX98357A` I2S voice speaker (16kHz PCM) + `Twilio` calls + `Groq` advisory** |
| **Unit Economics** | High assessor overhead | Expensive commercial stations | **₹1,735 Node 1 BOM** with solar + 18650 battery sizing |

---

## System Architecture

```mermaid
flowchart LR
    ESP32["ESP32 Main Node\nBME280 + Soil V2.0 + YL-83 + Reed\nSECP256k1 + LittleFS + 1.8in TFT + MAX98357A"] -->|Signed Telemetry + Polling| API["FastAPI Backend (:8000)"]
    ESP8266["ESP8266 Neighbour Node\nSpatial Cross-Check + Anti-Theft"] -->|Telemetry| API
    API --> Crypto["CryptoEngine\nECDSA SECP256k1 / RFC-8785"]
    API --> Fault["FaultClassifier\nRandomForest + Top-3 Explainability"]
    API --> Weather["Reference Weather\nOpen-Meteo + NASA POWER"]
    API --> Recon["Spatial-Temporal Reconciliation\n& Parametric Claim Engine"]
    API --> Packet["Evidence Packet\nJSON + %PDF-1.4"]
    API --> Sec["Phase-2 Security Store\nProvisioning, RBAC, Nonce, SHA-256 Audit Chain"]
    API --> Voice["Multilingual Voice\ngTTS -> 16kHz PCM + Twilio Voice"]
    API --> UI["React + Vite Dashboard (:3000)\nEN / TA / HI / TE"]
```

---

## Requirements Coverage Matrix (R1–R5 & NFR)

| Req | Weight | Milestone | Primary Implementation Files | Automated Test | Code Status | Evidence / Remaining Gap |
| :--- | :---: | :---: | :--- | :--- | :---: | :--- |
| **R1** | 10 | MC-2 | `firmware/agrisentinel_esp32_main/agrisentinel_esp32_main.ino`, `Agrisentinel/backend.py`, `Agrisentinel/crypto_engine.py` | `tests/test_phase2_requirements.py::test_r1_sampling_interval` | Implemented | Commit live ESP32 serial logs (Wi-Fi disconnect → `LittleFS` buffer → flush + BME280 readings) |
| **R2** | 9 | MC-2 | `Agrisentinel/fault_classifier.py`, `Agrisentinel/r2_labelled_windows.csv`, `Agrisentinel/evaluate_r2_classifier.py` | `tests/test_phase2_requirements.py::test_r2_classifier_metrics_and_explain` | Implemented | Dataset is 360 synthetic windows (`rng = np.random.default_rng(42)`); add real field/injected node captures |
| **R3** | 7 | MC-3 | `Agrisentinel/phase2_services.py` (`fetch_reference_weather`, `build_minimal_pdf`), `Agrisentinel/verify_evidence_packet.py` | `tests/test_phase2_requirements.py::test_r3_reference_weather_and_pdf` | Implemented | Fallback weather caching fixed (`0b03845`); attach a live-weather sample evidence packet |
| **R4** | 7 | MC-3 | `Agrisentinel/phase2_services.py` (`provisioned_nodes`, `used_nonces`, `audit_chain`), `Agrisentinel/verify_audit_chain.py` | `tests/test_phase2_requirements.py::test_r4_provisioning_roles_nonce_and_audit` | Implemented | Prototype uses static role tokens (`ROLE_TOKENS`) and static firmware key (`NODE1_PRIVKEY`) |
| **R5** | 5 | MC-4 | `Agrisentinel/phase2_services.py` (`FARMER_I18N`), `Agrisentinel/backend.py`, `frontend/src/` | `tests/test_phase2_requirements.py::test_r5_farmer_multilingual_and_onboarding` | Implemented | Attach Lighthouse ≥90 audit report for the farmer UI |
| **NFR** | 4 | MC-4 | `docker-compose.yml`, `locustfile.py`, `POWER_BUDGET.md`, `requirements.txt`, `Agrisentinel/requirements.txt` | `pytest -q tests/test_phase2_requirements.py` | Partial | `scikit-learn`/`numpy` & signed 50-node Locust script added (`0b03845`); commit passing pytest log, Locust report & multimeter readings |

---

## Detailed Requirement Breakdown

### R1: Physical ESP32 Edge Node, On-Device Signing & Offline Buffering (10 pts)
- **Hardware Stack:** ESP32 DevKit main node + BME280 (I2C temp/humidity/pressure), Capacitive Soil Moisture V2.0 (`D34`), YL-83 Rain Sensor + Reed Switch (`D26`, `D27`), 1.8" TFT SPI display, MAX98357A I2S amplifier + 3W speaker.
- **Neighbour Node:** ESP8266 (`firmware/agrisentinel_edge_esp8266/`, `firmware/agrisentinel_esp8266_antitheft/`) provides nearby readings for spatial corroboration and anti-theft checks.
- **Cryptographic Signing:** Telemetry payloads are canonicalized (`RFC-8785`) and signed on-device using **ECDSA SECP256k1**; verified server-side by `Agrisentinel/crypto_engine.py`.
- **Offline Buffering:** When Wi-Fi drops, signed telemetry records are queued locally in **`LittleFS`** and flushed sequentially once connectivity returns.
- **Dynamic Sampling Config:** Configurable per node via `POST /api/nodes/{node_id}/interval` and `GET /api/nodes/{node_id}/config`.

### R2: Fault-vs-Event Classifier & Neighbour/Weather Checks (9 pts)
- **Model:** `RandomForestClassifier(n_estimators=120, random_state=42)` in `Agrisentinel/fault_classifier.py`.
- **Classes:** `GENUINE_EVENT`, `SENSOR_FAULT`, `SUSPECTED_SPOOF`.
- **8 Input Features:**
  - `rainfall_mm`, `pressure_drop_hpa`, `humidity_rise_pct`, `soil_roc_pct`
  - `sensor_variance` (detects stuck probes when variance `< 0.05`)
  - `neighbor_rain_mm` (cross-check against ESP8266 neighbour node)
  - `ref_rain_mm` (cross-check against reference weather)
  - `replay_delta_s` (detects stale/replayed timestamps `<= 0.5s`)
- **Explainability:** `explain_decision()` returns **3 human-readable reasons** per classification covering physical agreement, neighbour corroboration, and reference-weather match.
- **Automated Test Thresholds (`test_r2_classifier_metrics_and_explain`):** Asserts `accuracy >= 0.90`, `macro_f1 >= 0.85`, `samples >= 300`, `classification == "GENUINE_EVENT"`, and `len(reasons) == 3`.
- **Data Provenance Note:** `generate_labelled_dataset(360)` produces 360 **synthetic** windows saved to `Agrisentinel/r2_labelled_windows.csv` (120 per class). Physical/field-injected fault datasets are recommended as follow-up validation.

### R3: Reference Weather & Insurer Evidence Packet (7 pts)
- **Dual Upstream Sources (`fetch_reference_weather` in `Agrisentinel/phase2_services.py`):**
  1. **Open-Meteo:** `https://api.open-meteo.com/v1/forecast` (`temperature_2m`, `relative_humidity_2m`, `precipitation`, `surface_pressure`)
  2. **NASA POWER:** `https://power.larc.nasa.gov/api/temporal/daily/point` (`T2M`, `PRECTOTCORR`)
- **Smart Caching (`0b03845`):** Responses are cached in SQLite `weather_cache` for `900s` (15 min) **only when at least one upstream source returns `"status": "live"`**. Fallback defaults (`status: "fallback"`) are never cached.
- **Insurer Evidence Packet:** `GET /api/r3/evidence-packet/{plot_id}` returns structured JSON or a single-page valid **`%PDF-1.4`** document (`?format=pdf`) generated without external PDF dependencies via `build_minimal_pdf()`.
- **Verification Script:** `Agrisentinel/verify_evidence_packet.py`.

### R4: Secure Device Provisioning, RBAC, Nonce & Tamper-Evident Audit (7 pts)
- **Device Lifecycle (`provisioned_nodes`):** Explicit `PENDING` → `APPROVED` / `REVOKED` workflow (`POST /api/r4/provision/register`, `.../approve`, `.../revoke`, `GET /api/r4/provision/devices`).
- **Role-Based Access Control (RBAC):** Enforced via `x-role-token` header (`farmer`, `insurer`, `admin`). Test confirms `farmer-token` receives `403 Forbidden` on approval while `admin-token` receives `200 OK`.
- **Persistent Replay Protection (`used_nonces`):** SQLite primary key `(node_id, nonce)` rejects reused nonces across restarts (`403 Forbidden`).
- **SHA-256 Hash-Chained Audit Log (`audit_chain`):** Every critical event chains `prev_hash` → `row_hash = SHA256(f"{timestamp:.6f}|{actor}|{action}|{details_json}|{prev_hash}")` starting from `"0" * 64`.
- **Tamper Verification:** `GET /api/r4/audit/verify` and `Agrisentinel/verify_audit_chain.py` walk the full chain and return `{"valid": false, "tampered_id": id}` if any field or link is altered.

### R5: Farmer Experience (TE / TA / HI / EN), Onboarding & Voice Alerts (5 pts)
- **Multilingual UI (`FARMER_I18N`):** Native translations for **English (`en`)**, **Tamil (`ta`)**, **Hindi (`hi`)**, and **Telugu (`te`)** served via `GET /api/r5/farmer-view/{plot_id}?lang=<lang>`.
- **Plot Onboarding:** `POST /api/r5/plots/onboard` accepts `farmer_name`, `crop`, `lat`, `lon` and returns `status: "ONBOARDED"`.
- **Hardware Speaker Alerts:** `gTTS` audio converted to **16 kHz PCM** via `/api/voice/pcm`, queued and polled by the ESP32 `MAX98357A` I2S speaker via `/api/speaker/play` and `/api/speaker/pending`.
- **Telephony Alerts:** Automated voice calls via `Twilio` (`/api/telecom/trigger-voice`, `/api/twilio/voice`, `/api/twilio/gather`).
- **AI Agronomy Advice:** `GET /api/advisory/{plot_id}` powered by `Groq` (`GROQ_API_KEY`).

### NFR: Scale Test, Power Budget, Tests & Reproducible Setup (4 pts)
- **Dependencies Fixed (`0b03845`):** Both `requirements.txt` and `Agrisentinel/requirements.txt` now explicitly include `numpy` and `scikit-learn`.
- **Containerization:** `docker-compose.yml` defines `backend` (`python:3.11-slim`, port `8000`) and `frontend` (`node:20-alpine`, port `3000`).
- **Load Testing:** `locustfile.py` (`0b03845`) simulates **50 concurrent users** with mixed reads (`/api/grid`, `/api/claims`, `/health`) and **ECDSA SECP256k1 signed `POST /api/edge/ingest`** payloads carrying canonical JSON, timestamps, and unique nonces.
- **Automated Tests:** `tests/test_phase2_requirements.py` covers R1–R5 end-to-end against FastAPI `TestClient`.

---

## Complete API Reference

| Category | Method & Path | Purpose |
| :--- | :--- | :--- |
| **Health & Seed** | `GET /health`, `POST /api/demo/seed` | Service health check and demo data seeding |
| **R1: Edge & Config** | `POST /api/edge/ingest`, `POST /api/telemetry`, `POST /api/nodes/{node_id}/interval`, `GET /api/nodes/{node_id}/config`, `GET /api/nodes/state` | Signed telemetry ingestion, node interval config, and state |
| **Crypto & Sim** | `POST /api/crypto/sign`, `POST /api/simulator/sign`, `POST /api/simulation/scenario`, `POST /api/simulation/connectivity`, `POST /api/simulation/fault` | Signing helpers and fault/connectivity simulation controls |
| **R2: Classifier** | `GET /api/r2/metrics`, `POST /api/r2/classify` | Model metrics (`accuracy`, `macro_f1`, confusion matrix) and live explainable classification |
| **R3: Weather & Claims** | `GET /api/r3/reference-weather/{plot_id}`, `GET /api/r3/evidence-packet/{plot_id}?format=pdf`, `GET /api/grid`, `GET /api/basis-risk-comparison`, `GET /api/policies`, `GET /api/claims`, `POST /api/policies/reset`, `POST /api/manual-trigger`, `GET /api/passport/{plot_id}`, `GET /api/validation/metrics` | Open-Meteo + NASA POWER weather, JSON/PDF evidence packet, claims & validation |
| **R4: Security & Audit** | `POST /api/r4/provision/register`, `POST /api/r4/provision/{node_id}/approve`, `POST /api/r4/provision/{node_id}/revoke`, `GET /api/r4/provision/devices`, `POST /api/r4/nonce/check`, `GET /api/r4/audit/verify`, `GET /api/audit` | Provisioning workflow, RBAC, persistent nonce replay check, hash-chained audit verification |
| **R5: Farmer & Voice** | `GET /api/r5/farmer-view/{plot_id}?lang=en\|ta\|hi\|te`, `POST /api/r5/plots/onboard`, `GET /api/voice/tts`, `GET /api/voice/pcm`, `POST /api/speaker/play`, `GET /api/speaker/pending`, `GET /api/advisory/{plot_id}`, `POST /api/telecom/trigger-voice`, `GET/POST /api/twilio/voice`, `POST /api/twilio/gather` | Multilingual UX, onboarding, 16kHz PCM speaker alerts, Twilio voice, Groq advisory |

---

## Hardware Wiring, Power Budget & BOM

*Source: `POWER_BUDGET.md` (rated component estimates; multimeter logs pending).*

| Component | Active Mode | Deep Sleep | Notes |
| :--- | :---: | :---: | :--- |
| **ESP32 DevKit** | ~160 mA (Wi-Fi TX) | ~0.15 mA | 5s active / 55s sleep cycle |
| **BME280 (I2C)** | 0.7 mA | 0.001 mA | Temperature / Humidity / Pressure |
| **Capacitive Soil V2.0** | 5.0 mA | 0.0 mA (gated) | Analog ADC (`D34`) |
| **YL-83 Rain + Reed** | 4.0 mA | 0.0 mA | Digital + ISR (`D26`, `D27`) |
| **1.8" TFT SPI** | 25.0 mA | 0.0 mA | Backlight off in sleep |
| **MAX98357A + 3W Speaker** | 180 mA peak | 0.01 mA | Active only on breach/PTT |

- **Estimated average current (10% duty cycle):** ~21 mA
- **Battery life (2000 mAh 18650 Li-Ion, no solar):** ~95 hours (~4 days)
- **Solar replenishment:** 5V 1.5W Solar Panel + TP4056 (~500 mAh/day replenished in ~2.5 hours of sunlight)
- **Node 1 BOM Cost:** **₹1,735** (ESP32 ₹420, BME280 ₹180, Soil V2.0 ₹95, YL-83 + Reed ₹110, 1.8" TFT ₹290, MAX98357A + Speaker ₹260, Battery/Holder/TP4056/Solar ₹380)

---

## Database Schema (Phase 2 SQLite Store)

Initialized automatically in `Agrisentinel/phase2_store.db` by `init_phase2_db()`:

- `weather_cache(plot_id PK, fetched_at, payload_json)` — stores only live upstream weather responses for `900s`
- `provisioned_nodes(node_id PK, public_key_hex, status, created_at)` — `PENDING` / `APPROVED` / `REVOKED`
- `used_nonces(node_id, nonce, created_at, PRIMARY KEY (node_id, nonce))` — persistent anti-replay table
- `audit_chain(id PK, timestamp, actor, action, details_json, prev_hash, row_hash)` — SHA-256 hash-chained log

---

## Repository Map

```text
├── Agrisentinel/
│   ├── backend.py                  # FastAPI server (:8000) and all REST routes
│   ├── phase2_services.py          # R3 weather/PDF, R4 provisioning/nonce/audit, R5 i18n
│   ├── fault_classifier.py         # R2 RandomForest classifier + top-3 explanations
│   ├── crypto_engine.py            # ECDSA SECP256k1 / RFC-8785 verification
│   ├── r2_labelled_windows.csv     # 360 synthetic labelled windows
│   ├── evaluate_r2_classifier.py   # R2 evaluation helper script
│   ├── verify_audit_chain.py       # R4 standalone audit-chain verifier
│   ├── verify_evidence_packet.py   # R3 standalone evidence packet verifier
│   └── requirements.txt            # Backend Python deps (incl. numpy, scikit-learn)
├── firmware/
│   ├── agrisentinel_esp32_main/    # Main ESP32 sketch (SECP256k1, LittleFS, TFT, MAX98357A)
│   ├── agrisentinel_edge/          # Edge sketch variant
│   ├── agrisentinel_edge_esp8266/  # ESP8266 neighbour node sketch
│   └── agrisentinel_esp8266_antitheft/ # Anti-theft reed/node sketch
├── frontend/                       # React + Vite dashboard (:3000)
├── tests/
│   └── test_phase2_requirements.py # 5 focused Phase-2 API tests (R1–R5)
├── docker-compose.yml              # Backend + Frontend containers
├── locustfile.py                   # 50-node ECDSA-signed load test
├── POWER_BUDGET.md                 # Rated current draw, solar sizing & BOM
├── EVIDENCE.md                     # Requirement-to-test & demo timestamp matrix
├── PHASE2_GAP_REPORT.md            # Remaining hardware/evidence tracker
├── PHASE2_AUDIT.md                 # Evidence-based audit report
└── ANTIGRAVITY_SUMMARY.md          # Executive audit summary
```

---

## Environment Variables

Copy `.env.example` to `.env` (never commit `.env`) and configure:

- `OPENWEATHER_API_KEY` — OpenWeatherMap API key
- `TWILIO_ACCOUNT_SID` — Twilio Account SID
- `TWILIO_AUTH_TOKEN` — Twilio Auth Token
- `TWILIO_PHONE_NUMBER` — Twilio caller number
- `GROQ_API_KEY` — Groq API key for agronomy advice

---

## Setup, Run & Docker Instructions

### 1. Backend (FastAPI)
```bash
pip install -r Agrisentinel/requirements.txt
python -m uvicorn backend:app --app-dir Agrisentinel --host 0.0.0.0 --port 8000
```

### 2. Frontend (React + Vite)
```bash
cd frontend
npm install
npm run dev -- --port 3000 --host 0.0.0.0
```

### 3. Docker Compose
```bash
docker-compose up --build
```

---

## Testing & Load Testing

### Automated Phase-2 Test Suite
```bash
pytest -q tests/test_phase2_requirements.py
```

Tests executed:
- `test_r1_sampling_interval` — validates `POST /api/nodes/node_1/interval` and `GET /api/nodes/node_1/config`
- `test_r2_classifier_metrics_and_explain` — validates `accuracy >= 0.90`, `macro_f1 >= 0.85`, `samples >= 300`, `GENUINE_EVENT` output, and 3 reasons
- `test_r3_reference_weather_and_pdf` — validates `open_meteo` + `nasa_power` keys and `%PDF-1.4` export
- `test_r4_provisioning_roles_nonce_and_audit` — validates `PENDING` → `403` (farmer) → `200` (admin), persistent nonce replay rejection (`403`), and `valid: true` audit chain
- `test_r5_farmer_multilingual_and_onboarding` — validates `en`, `ta`, `hi`, `te` farmer views and plot onboarding

### 50-Node Signed Load Test (Locust)
```bash
locust -f locustfile.py --headless -u 50 -r 10 -t 60s --host http://127.0.0.1:8000
```

---

## Security & Prototype Limitations

- **Firmware key custody:** `agrisentinel_esp32_main.ino` currently uses a static demo key (`NODE1_PRIVKEY`) for demo stability; `uECC_make_key` + NVS persistence is planned for production.
- **Role authentication:** `ROLE_TOKENS` in `phase2_services.py` uses static prototype header tokens (`farmer-token`, `insurer-token`, `admin-token`) rather than OAuth/JWT user sessions.
- **Classifier dataset:** `r2_labelled_windows.csv` is generated synthetically; real field-captured data should be appended to supplement validation.
- **Fallback weather:** If Open-Meteo or NASA POWER are unreachable, `fetch_reference_weather()` returns explicit `"status": "fallback"` values without caching them.
- **Simulated payouts:** Parametric claim decisions are simulated ledger entries with no real-money banking transfer.

---

## Evaluator Evidence Checklist

- [x] Fix missing `numpy` and `scikit-learn` dependencies in `requirements.txt` and `Agrisentinel/requirements.txt` (`0b03845`)
- [x] Sync `EVIDENCE.md` test names to `tests/test_phase2_requirements.py` (`0b03845`)
- [x] Prevent caching fallback reference weather for `900s` (`0b03845`)
- [x] Upgrade `locustfile.py` to 50-node ECDSA SECP256k1 signed ingestion (`0b03845`)
- [ ] Commit physical ESP32 serial logs (live signing, Wi-Fi disconnect → `LittleFS` buffer → flush, BME280 readings)
- [x] Commit passing `pytest -q tests/test_phase2_requirements.py` output (`evidence/pytest_phase2_output.txt`)
- [x] Commit 50-node Locust HTML/CSV report (`evidence/locust_50nodes_report.html`, `evidence/locust_50nodes_*.csv` — `1,328` reqs, `0%` errors, p95 `100 ms` on `POST /api/edge/ingest`)
- [ ] Commit Lighthouse ≥90 report for the farmer UI (`frontend/`)
- [ ] Commit multimeter/power-meter logs to supplement `POWER_BUDGET.md`
