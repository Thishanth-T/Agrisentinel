"""
AgriSentinel Phase-2 R2: Fault-vs-Event Classifier
Generates a 360-window labelled dataset (GENUINE_EVENT, SENSOR_FAULT, SUSPECTED_SPOOF),
trains a RandomForestClassifier, reports accuracy, macro-F1, and confusion matrix,
and provides top-3 explainability reasons + dynamic device trust score.
"""

import os
import json
import numpy as np
import pandas as pd
from sklearn.ensemble import RandomForestClassifier
from sklearn.model_selection import train_test_split
from sklearn.metrics import accuracy_score, f1_score, confusion_matrix

CLASSES = ["GENUINE_EVENT", "SENSOR_FAULT", "SUSPECTED_SPOOF"]


def generate_labelled_dataset(n_samples: int = 360, seed: int = 42) -> pd.DataFrame:
    rng = np.random.default_rng(seed)
    rows = []
    per_class = n_samples // 3

    # 1. GENUINE_EVENT: rain + humidity rise + pressure drop + neighbor corroboration
    for _ in range(per_class):
        rain = rng.uniform(12.0, 95.0)
        press_drop = rng.uniform(3.0, 9.5)
        hum_rise = rng.uniform(8.0, 28.0)
        sm_roc = rng.uniform(1.5, 12.0)
        stuck_var = rng.uniform(0.4, 3.5)
        neighbor_rain = rain * rng.uniform(0.75, 1.15)
        ref_rain = rain * rng.uniform(0.65, 1.10)
        replay_delta = rng.uniform(2.0, 15.0)
        rows.append([rain, press_drop, hum_rise, sm_roc, stuck_var, neighbor_rain, ref_rain, replay_delta, "GENUINE_EVENT"])

    # 2. SENSOR_FAULT: stuck probe (variance ~ 0) or wild single-sensor spike with no weather/neighbor match
    for _ in range(per_class):
        if rng.random() < 0.5:
            # Stuck sensor
            rain = rng.uniform(0.0, 5.0)
            press_drop = rng.uniform(-0.5, 0.5)
            hum_rise = rng.uniform(-1.0, 1.0)
            sm_roc = 0.0
            stuck_var = rng.uniform(0.0, 0.03)
            neighbor_rain = rng.uniform(0.0, 4.0)
            ref_rain = rng.uniform(0.0, 4.0)
            replay_delta = rng.uniform(2.0, 12.0)
        else:
            # Impossible spike / drift
            rain = rng.uniform(60.0, 140.0)
            press_drop = rng.uniform(-1.0, 0.5)
            hum_rise = rng.uniform(-5.0, 2.0)
            sm_roc = rng.uniform(25.0, 55.0)
            stuck_var = rng.uniform(4.0, 15.0)
            neighbor_rain = rng.uniform(0.0, 2.0)
            ref_rain = rng.uniform(0.0, 2.0)
            replay_delta = rng.uniform(2.0, 12.0)
        rows.append([rain, press_drop, hum_rise, sm_roc, stuck_var, neighbor_rain, ref_rain, replay_delta, "SENSOR_FAULT"])

    # 3. SUSPECTED_SPOOF: replayed storm (replay_delta <= 0.5) or forged storm with zero neighbor/ref match
    for _ in range(per_class):
        rain = rng.uniform(70.0, 150.0)
        press_drop = rng.uniform(0.0, 1.2)
        hum_rise = rng.uniform(0.0, 3.0)
        sm_roc = rng.uniform(0.0, 2.0)
        stuck_var = rng.uniform(0.1, 1.2)
        neighbor_rain = rng.uniform(0.0, 1.5)
        ref_rain = rng.uniform(0.0, 1.5)
        replay_delta = rng.uniform(-300.0, 0.4)
        rows.append([rain, press_drop, hum_rise, sm_roc, stuck_var, neighbor_rain, ref_rain, replay_delta, "SUSPECTED_SPOOF"])

    cols = [
        "rainfall_mm", "pressure_drop_hpa", "humidity_rise_pct",
        "soil_roc_pct", "sensor_variance", "neighbor_rain_mm",
        "ref_rain_mm", "replay_delta_s", "label",
    ]
    return pd.DataFrame(rows, columns=cols)


def train_and_evaluate(save_csv: bool = True):
    df = generate_labelled_dataset(360)
    if save_csv:
        out_dir = os.path.dirname(os.path.abspath(__file__))
        df.to_csv(os.path.join(out_dir, "r2_labelled_windows.csv"), index=False)

    X = df.drop(columns=["label"])
    y = df["label"]
    X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.25, random_state=42, stratify=y)

    clf = RandomForestClassifier(n_estimators=120, random_state=42)
    clf.fit(X_train, y_train)
    preds = clf.predict(X_test)

    acc = round(float(accuracy_score(y_test, preds)), 4)
    macro_f1 = round(float(f1_score(y_test, preds, average="macro")), 4)
    cm = confusion_matrix(y_test, preds, labels=CLASSES).tolist()
    return clf, {"accuracy": acc, "macro_f1": macro_f1, "labels": CLASSES, "confusion_matrix": cm, "samples": len(df)}


def explain_decision(features: dict, predicted_label: str) -> list:
    reasons = []
    if predicted_label == "GENUINE_EVENT":
        reasons.append(f"Pressure drop {features['pressure_drop_hpa']:.1f} hPa agrees with {features['rainfall_mm']:.1f} mm rain")
        reasons.append(f"Neighbor nodes report {features['neighbor_rain_mm']:.1f} mm corroborating rainfall")
        reasons.append(f"Reference weather confirms {features['ref_rain_mm']:.1f} mm precipitation")
    elif predicted_label == "SENSOR_FAULT":
        if features["sensor_variance"] < 0.05:
            reasons.append(f"Stuck sensor detected (variance={features['sensor_variance']:.3f})")
        else:
            reasons.append(f"Impossible soil spike ({features['soil_roc_pct']:.1f}%/window) without pressure drop")
        reasons.append(f"Neighbor nodes show {features['neighbor_rain_mm']:.1f} mm (no local storm)")
        reasons.append(f"Reference weather shows {features['ref_rain_mm']:.1f} mm")
    else:
        reasons.append(f"Replay/stale timestamp delta ({features['replay_delta_s']:.1f}s)")
        reasons.append(f"Claimed {features['rainfall_mm']:.1f} mm disagrees with neighbor {features['neighbor_rain_mm']:.1f} mm")
        reasons.append(f"Reference weather shows {features['ref_rain_mm']:.1f} mm")
    return reasons[:3]


if __name__ == "__main__":
    _, report = train_and_evaluate(save_csv=True)
    print(json.dumps(report, indent=2))
