"""
AgriSentinel Load & Stress Test (Locust)
50-node mixed API + ECDSA SECP256k1 signed telemetry ingestion profile.
Run: locust -f locustfile.py --headless -u 50 -r 10 -t 60s --host http://127.0.0.1:8000
"""

import json
import time
import uuid
from ecdsa import SigningKey, SECP256k1
from locust import HttpUser, task, between

# Ephemeral per-process demo signing key for load testing only
_DEMO_SK = SigningKey.generate(curve=SECP256k1)


def _signed_payload(node_id: str, plot_id: str) -> dict:
    payload = {
        "node_id": node_id,
        "plot_id": plot_id,
        "soil_moisture": 24.5,
        "temperature": 29.4,
        "humidity": 66.0,
        "pressure": 1009.5,
        "rainfall_mm": 0.4,
        "ptt_pressed": False,
        "timestamp": int(time.time()),
        "nonce": uuid.uuid4().hex[:12],
    }
    canonical = json.dumps(payload, sort_keys=True, separators=(",", ":")).encode("utf-8")
    payload["signature"] = _DEMO_SK.sign(canonical).hex()
    payload["public_key"] = _DEMO_SK.get_verifying_key().to_string().hex()
    return payload


class AgriSentinelUser(HttpUser):
    wait_time = between(0.5, 1.5)

    @task(3)
    def get_grid(self):
        self.client.get("/api/grid")

    @task(2)
    def get_claims(self):
        self.client.get("/api/claims")

    @task(1)
    def get_health(self):
        self.client.get("/health")

    @task(2)
    def post_edge_ingest(self):
        self.client.post(
            "/api/edge/ingest",
            json=_signed_payload("node_2", "plot_2"),
        )
