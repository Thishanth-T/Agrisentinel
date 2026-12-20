# PHASE 2 GAP REPORT — Team HWA26-9JQU

## A. Overall Status

| Requirement | Total Sub-Requirements | Verified | Remaining | Progress |
|---|---:|---:|---:|---:|
| R1 (Edge Node & Signing) | 10 | 7 | 3 (Physical Wi-Fi/flash/BME280) | 70% |
| R2 (Fault Classifier) | 5 | 5 | 0 | 100% |
| R3 (Reference Weather & Evidence) | 6 | 6 | 0 (Minimal PDF export implemented via `build_minimal_pdf()`) | 100% |
| R4 (Provisioning, RBAC & Audit) | 6 | 5 | 1 (NVS keygen on ESP32) | 83% |
| R5 (Multilingual Farmer UI) | 5 | 4 | 1 (Lighthouse >=90 audit) | 80% |
| NFR (Scale, Power, Tests, Docker) | 4 | 3 | 1 (50-node Locust report) | 75% |

## B. Key Remaining / Hardware-Dependent Items
1. **R1 Physical Verification**: Flash `agrisentinel_esp32_main.ino` to `COM4` and verify live `Infinix GT 30` Wi-Fi sync + BME280 I2C readings.
2. **R4 On-Device Keygen**: Currently uses static `NODE1_PRIVKEY` in firmware for demo stability; `uECC_make_key` + NVS persistence is the remaining upgrade.
3. **NFR Load Test**: Run `locust -f locustfile.py --headless -u 50 -r 10 -t 60s --host http://localhost:8000` against live backend.
