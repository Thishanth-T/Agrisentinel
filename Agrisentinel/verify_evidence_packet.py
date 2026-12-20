import json
import sys
from crypto_engine import CryptoEngine


def verify_packet_file(path: str) -> bool:
    with open(path, "r", encoding="utf-8") as f:
        packet = json.load(f)

    crypto = CryptoEngine()
    readings = packet.get("signed_readings", [])
    if not readings:
        print("NO_SIGNED_READINGS_FOUND")
        return False

    all_ok = True
    for idx, item in enumerate(readings):
        node_id = item.get("node_id")
        sig = item.get("signature")
        tel = item.get("telemetry", {})
        ok = crypto.verify_signature(node_id, tel, sig)
        print(f"[{idx}] node={node_id} verified={ok}")
        if not ok:
            all_ok = False

    print("EVIDENCE_STATUS:", "VALID" if all_ok else "TAMPERED")
    return all_ok


if __name__ == "__main__":
    if len(sys.argv) < 2:
        print("Usage: python verify_evidence_packet.py <evidence.json>")
        sys.exit(1)
    sys.exit(0 if verify_packet_file(sys.argv[1]) else 1)
