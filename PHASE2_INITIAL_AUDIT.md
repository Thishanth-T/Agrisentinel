# PHASE 2 INITIAL AUDIT — Team HWA26-9JQU

## 1. Existing Project Architecture
- **Backend (`Agrisentinel/backend.py`)**: FastAPI service (`:8000`) with `SECP256k1` verification (`crypto_engine.py`), 9-node virtual simulator (`virtual_node_engine.py`), parametric insurance (`insurance_engine.py`), fault classifier (`fault_classifier.py`), Phase-2 services (`phase2_services.py`), and multilingual TTS (`/api/voice/pcm`, `/api/speaker/play`, `/api/speaker/pending`).
- **Frontend (`frontend/`)**: React + Vite (`:3000`) with Overview, Simulation, Basis Risk, Passport, Metrics, Voice, and Guided Demo views.
- **Firmware (`firmware/agrisentinel_esp32_main/`)**: ESP32 sketch reading BME280, capacitive soil, YL-83 rain, reed switch, 1.8" TFT SPI, MAX98357A I2S speaker, LittleFS offline queue, and `uECC` SECP256k1 signing.
- **Testing & Infra**: `tests/test_phase2_requirements.py`, `locustfile.py`, `docker-compose.yml`.

## 2. Status Summary
- **Working**: FastAPI backend, React UI, `test_phase2_requirements.py` (`5 passed`), `SECP256k1` verification, `LittleFS` firmware queue, multilingual `gTTS` PCM streaming.
- **Partially Working / Hardware Dependent**: Physical ESP32 Wi-Fi connection to `Infinix GT 30` (requires flashing `agrisentinel_esp32_main.ino` on `COM4`), BME280 I2C wiring on physical node, Lighthouse accessibility audit, 50-node Locust run.
- **Identified Gaps**: `verify_audit_chain.py` requires `r4_audit_log` table initialization; `evaluate_r2_classifier.py` needed local path resolution.
