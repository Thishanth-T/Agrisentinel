import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from fault_classifier import train_and_evaluate


def evaluate():
    _, report = train_and_evaluate(save_csv=True)
    print(json.dumps(report, indent=2))
    return report


if __name__ == "__main__":
    evaluate()
