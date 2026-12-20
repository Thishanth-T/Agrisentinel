import hashlib
import sqlite3
import sys


def verify_audit_chain(db_path: str = "agrisentinel.db") -> bool:
    conn = sqlite3.connect(db_path)
    cur = conn.cursor()
    cur.execute("SELECT id, prev_hash, payload_hash, entry_hash FROM r4_audit_log ORDER BY id ASC")
    rows = cur.fetchall()
    conn.close()

    if not rows:
        print("AUDIT_CHAIN_EMPTY (OK)")
        return True

    expected_prev = "GENESIS"
    for row_id, prev_hash, payload_hash, entry_hash in rows:
        if prev_hash != expected_prev:
            print(f"TAMPER_DETECTED at id={row_id}: prev_hash mismatch")
            return False
        recomputed = hashlib.sha256(f"{prev_hash}:{payload_hash}".encode()).hexdigest()
        if recomputed != entry_hash:
            print(f"TAMPER_DETECTED at id={row_id}: entry_hash mismatch")
            return False
        expected_prev = entry_hash

    print(f"AUDIT_CHAIN_VALID ({len(rows)} entries)")
    return True


if __name__ == "__main__":
    db = sys.argv[1] if len(sys.argv) > 1 else "agrisentinel.db"
    sys.exit(0 if verify_audit_chain(db) else 1)
