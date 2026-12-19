# AgriSentinel Platform

Independent, scroll-driven agricultural technology platform built inside `agrisentinel-platform/`.
Original repository files remain completely untouched.

## Quick Start

### 1. Run the Frontend (Vite + React + TypeScript + GSAP)

```powershell
cd agrisentinel-platform
npm.cmd install
npm.cmd run dev
```

Open `http://localhost:3000`.

### 2. Run the Independent FastAPI Backend (Optional for Live Mode)

```powershell
cd agrisentinel-platform/backend
pip install -r requirements.txt
uvicorn backend:app --host 0.0.0.0 --port 8000 --reload
```

Vite proxies `/api` and `/health` to `http://localhost:8000` automatically.
To configure a custom API host, copy `.env.example` to `.env` and set `VITE_API_BASE_URL`.

## Production Build

```powershell
cd agrisentinel-platform
npm.cmd run build
npm.cmd run preview
```

## Honesty & Safety Notes

- **LIVE MODE** displays exclusively data fetched from the FastAPI backend. No fabricated live sensor values are generated when offline.
- **DEMO MODE** displays a clearly labeled static calibrated reference snapshot mirroring `backend/farm_registry.py`.
- **ESP32 (`node_1` / `plot_1`)** performs on-chip ECDSA SECP256k1 signing via `micro-ecc` and maintains a 200-row LittleFS offline ring queue.
- **ESP8266 (`node_2` / `plot_2`)** streams soil moisture, rain PCB, and reed-switch pulses. Its BME280 atmospheric readings remain marked as pending solder until physically wired (`bme_present: true`).
- **Digital Field Display** is a web representation of the planned 1.8-inch SPI TFT display (not yet physically wired).
- **Claim Intents** are simulated evidence records persisted in SQLite — AgriSentinel does not execute real insurance payouts or bank transfers.
- **No private keys or Wi-Fi credentials** are stored or exposed in the frontend.
