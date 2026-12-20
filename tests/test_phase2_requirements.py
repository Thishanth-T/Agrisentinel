from fastapi.testclient import TestClient
import sys
import os

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "Agrisentinel"))
from backend import app

client = TestClient(app)


def test_r1_sampling_interval():
    r = client.post("/api/nodes/node_1/interval?interval_sec=10")
    assert r.status_code == 200
    assert r.json()["interval_sec"] == 10
    cfg = client.get("/api/nodes/node_1/config").json()
    assert cfg["interval_sec"] == 10


def test_r2_classifier_metrics_and_explain():
    m = client.get("/api/r2/metrics").json()
    assert m["accuracy"] >= 0.90
    assert m["macro_f1"] >= 0.85
    assert m["samples"] >= 300

    res = client.post(
        "/api/r2/classify?node_id=node_1",
        json={
            "rainfall_mm": 80.0,
            "pressure_drop_hpa": 6.0,
            "humidity_rise_pct": 18.0,
            "soil_roc_pct": 5.0,
            "sensor_variance": 1.2,
            "neighbor_rain_mm": 76.0,
            "ref_rain_mm": 72.0,
            "replay_delta_s": 5.0,
        },
    )
    assert res.status_code == 200
    body = res.json()
    assert body["classification"] == "GENUINE_EVENT"
    assert len(body["reasons"]) == 3


def test_r3_reference_weather_and_pdf():
    r = client.get("/api/r3/reference-weather/plot_1")
    assert r.status_code == 200
    assert "open_meteo" in r.json() and "nasa_power" in r.json()

    pdf = client.get("/api/r3/evidence-packet/plot_1?format=pdf")
    assert pdf.status_code == 200
    assert pdf.content.startswith(b"%PDF-1.4")


def test_r4_provisioning_roles_nonce_and_audit():
    reg = client.post("/api/r4/provision/register", json={"node_id": "node_test_99", "public_key_hex": "abcd1234"})
    assert reg.status_code == 200 and reg.json()["status"] == "PENDING"

    # Farmer cannot approve -> 403
    deny = client.post("/api/r4/provision/node_test_99/approve", headers={"x-role-token": "farmer-token"})
    assert deny.status_code == 403

    # Admin approves -> 200
    ok = client.post("/api/r4/provision/node_test_99/approve", headers={"x-role-token": "admin-token"})
    assert ok.status_code == 200 and ok.json()["status"] == "APPROVED"

    # Persistent nonce replay check
    import uuid
    uniq = f"n_{uuid.uuid4().hex[:8]}"
    n1 = client.post("/api/r4/nonce/check", json={"node_id": "node_test_99", "nonce": uniq})
    assert n1.status_code == 200
    n2 = client.post("/api/r4/nonce/check", json={"node_id": "node_test_99", "nonce": uniq})
    assert n2.status_code == 403

    # Audit chain valid
    audit = client.get("/api/r4/audit/verify").json()
    assert audit["valid"] is True


def test_r5_farmer_multilingual_and_onboarding():
    for lang in ("en", "ta", "hi", "te"):
        r = client.get(f"/api/r5/farmer-view/plot_1?lang={lang}")
        assert r.status_code == 200
        assert r.json()["lang"] == lang

    ob = client.post("/api/r5/plots/onboard", json={"farmer_name": "Raju", "crop": "Cotton", "lat": 16.5, "lon": 80.6})
    assert ob.status_code == 200
    assert ob.json()["status"] == "ONBOARDED"
