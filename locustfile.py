"""
AgriSentinel Load & Stress Test (Locust)
Run: locust -f locustfile.py --host http://127.0.0.1:8000
"""

from locust import HttpUser, task, between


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

    @task(1)
    def post_edge_ingest(self):
        self.client.post(
            "/api/edge/ingest",
            json={
                "node_id": "node_2",
                "plot_id": "plot_2",
                "soil_moisture": 24.5,
                "temperature": 29.4,
                "humidity": 66.0,
                "pressure": 1009.5,
                "rainfall_mm": 0.4,
                "ptt_pressed": False,
            },
        )
