# AgriSentinel — Team HWA26-9JQU

**Hardware-Signed Parametric Micro-Insurance & Edge Telemetry Platform**

AgriSentinel eliminates basis risk and 6-month claim delays in crop insurance by combining **ECDSA SECP256k1** hardware-signed edge telemetry (`ESP32` + `ESP8266`), **spatial-temporal reconciliation**, **fault classification**, **multilingual voice alerts** (`ta`, `hi`, `te`, `en` via `MAX98357A` I2S speaker + `Twilio`), and **automated parametric claim settlement**.

---

## Architecture

```mermaid
flowchart LR
    ESP32["ESP32 Edge Node (SECP256k1 + LittleFS + TFT + MAX98357A)"] -->|Signed Telemetry + Polling| API["FastAPI Backend (:8000)"]
    ESP8266["ESP8266 Neighbour Node"] -->|Telemetry| API
    API --> Crypto["CryptoEngine (ECDSA SECP256k1 / RFC-8785)"]
    API --> Fault["FaultClassifier (STUCK / SPIKE / DRIFT / DROPOUT)"]
    API --> Engine["Parametric Engine + Spatial-Temporal Reconciliation"]
    API --> Voice["gTTS -> 16kHz PCM + Twilio Voice"]
    API --> UI["React + Vite Dashboard (:3000)"]
```

---

## Requirements Coverage (R1–R5 & NFR)

| Requirement | Implementation |
| --- | --- |
| **R1: Hardware-Signed Telemetry & Offline Queue** | `firmware/agrisentinel_esp32_main/agrisentinel_esp32_main.ino`, `Agrisentinel/backend.py` (`SECP256k1`, `LittleFS` queue) |
| **R2: Sensor Fault Classification** | `Agrisentinel/fault_classifier.py` (`STUCK`, `SPIKE`, `DRIFT`, `DROPOUT`, `SENSOR_OFFLINE`) |
| **R3: Spatial-Temporal Reconciliation & Parametric Claims** | `Agrisentinel/backend.py`, `Agrisentinel/phase2_services.py` |
| **R4: Device Provisioning, RBAC, Nonce & Audit Log** | `Agrisentinel/phase2_services.py` |
| **R5: Multilingual Voice & Hardware Speaker** | `Agrisentinel/backend.py` (`/api/voice/pcm`, `/api/speaker/play`, `/api/speaker/pending`) |
| **NFR: Containerization & Load Testing** | `docker-compose.yml`, `locustfile.py`, `tests/test_phase2_requirements.py` |

---

## Environment Variables

Copy `.env.example` (do **not** commit `.env`) and set:

- `OPENWEATHER_API_KEY` — OpenWeatherMap API key
- `TWILIO_ACCOUNT_SID` — Twilio Account SID
- `TWILIO_AUTH_TOKEN` — Twilio Auth Token
- `TWILIO_PHONE_NUMBER` — Twilio caller number
- `GROQ_API_KEY` — Groq API key for agronomy advice

---

## Run Steps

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

## Test Commands

```bash
pytest -q
```

Load testing with Locust:
```bash
locust -f locustfile.py --headless -u 20 -r 5 -t 30s --host http://localhost:8000
```
