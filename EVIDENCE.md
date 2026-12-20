# Evidence Matrix — Team HWA26-9JQU

| Requirement | Code / Config File | Automated Test | Demo Video Timestamp |
| --- | --- | --- | --- |
| **R1: Hardware-Signed Telemetry (SECP256k1) & Offline Queue** | `firmware/agrisentinel_esp32_main/agrisentinel_esp32_main.ino`, `Agrisentinel/backend.py` | `tests/test_phase2_requirements.py::test_r1_sampling_interval` | `00:30 – 01:30` |
| **R2: Sensor Fault Classification** | `Agrisentinel/fault_classifier.py` | `tests/test_phase2_requirements.py::test_r2_classifier_metrics_and_explain` | `01:30 – 02:30` |
| **R3: Spatial-Temporal Reconciliation & Parametric Claims** | `Agrisentinel/backend.py`, `Agrisentinel/phase2_services.py` | `tests/test_phase2_requirements.py::test_r3_reference_weather_and_pdf` | `02:30 – 03:30` |
| **R4: Provisioning, RBAC, Nonce & Audit** | `Agrisentinel/phase2_services.py` | `tests/test_phase2_requirements.py::test_r4_provisioning_roles_nonce_and_audit` | `03:30 – 04:15` |
| **R5: Multilingual Voice & Hardware Speaker** | `Agrisentinel/backend.py` (`/api/voice/pcm`, `/api/speaker/play`, `/api/speaker/pending`) | `tests/test_phase2_requirements.py::test_r5_farmer_multilingual_and_onboarding` | `04:15 – 05:00` |
| **NFR: Docker & Load Testing** | `docker-compose.yml`, `locustfile.py` | `pytest -q` | `05:00 – 05:30` |
