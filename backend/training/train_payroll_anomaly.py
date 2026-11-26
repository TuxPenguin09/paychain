import sys
from pathlib import Path

import joblib
from sklearn.metrics import (
    accuracy_score,
    classification_report,
    confusion_matrix,
    f1_score,
    precision_score,
    recall_score,
)
from sklearn.model_selection import cross_val_score, train_test_split
from sklearn.naive_bayes import GaussianNB
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler

sys.path.insert(0, str(Path(__file__).parent.parent))

from services.ml_service import PAYROLL_ANOMALY_FEATURES
from training.generate_data import generate_payroll_anomaly_data


def train():
    print("=" * 60)
    print("Training Payroll Anomaly Model (GaussianNB)")
    print("=" * 60)

    df = generate_payroll_anomaly_data(n_samples=4000, anomaly_ratio=0.20)
    print(
        f"\nDataset: {len(df)} samples, "
        f"{df['is_anomaly'].sum()} anomalies ({df['is_anomaly'].mean():.1%})"
    )

    X = df[PAYROLL_ANOMALY_FEATURES].values
    y = df["is_anomaly"].values

    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.2, random_state=42, stratify=y
    )

    pipeline = Pipeline(
        [
            ("scaler", StandardScaler()),
            ("classifier", GaussianNB(var_smoothing=1e-9)),
        ]
    )
    pipeline.fit(X_train, y_train)

    y_pred = pipeline.predict(X_test)
    y_proba = pipeline.predict_proba(X_test)[:, 1]

    print("\nClassification Report:")
    print(classification_report(y_test, y_pred, target_names=["Compliant", "Anomaly"]))

    print("Confusion Matrix:")
    print(confusion_matrix(y_test, y_pred))

    print("\nMetrics (synthetic test split):")
    print(f"  Accuracy : {accuracy_score(y_test, y_pred):.4f}")
    print(f"  Precision: {precision_score(y_test, y_pred):.4f}")
    print(f"  Recall   : {recall_score(y_test, y_pred):.4f}")
    print(f"  F1       : {f1_score(y_test, y_pred):.4f}")
    print(f"  Mean anomaly probability: {y_proba.mean():.4f}")

    cv_scores = cross_val_score(pipeline, X, y, cv=5, scoring="recall")
    print(
        f"\nCross-validation recall: {cv_scores.mean():.4f} "
        f"(+/- {cv_scores.std():.4f})"
    )

    model_path = Path(__file__).parent.parent / "services" / "models"
    model_path.mkdir(parents=True, exist_ok=True)
    joblib.dump(pipeline, model_path / "payroll_anomaly.joblib")
    print(f"\nModel saved to {model_path / 'payroll_anomaly.joblib'}")

    print(
        "\nNote: these metrics are from synthetic data only. They are not "
        "thesis evaluation results; the held-out participant data must be "
        "scored separately."
    )

    return pipeline


if __name__ == "__main__":
    train()
