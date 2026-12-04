"""Score frozen forecasts against the preserved 2026 observation-date replay archive."""

import argparse
import json
from pathlib import Path

import numpy as np
import pandas as pd
from sklearn.metrics import average_precision_score, brier_score_loss

from power import CORE, POINTS
from serve import CONTEXT, digest, load_frozen, predict, require_hash, transform, verify_fixture

FIRST = pd.Timestamp("2026-01-01")
LAST_OBS = pd.Timestamp("2026-11-29")
LAST_ISSUE = LAST_OBS - pd.Timedelta(days=30)


def replay(archive):
    bundle, reference, manifest = load_frozen()
    _, _, context = verify_fixture(bundle, reference, manifest)
    receipts = json.loads((archive / "retrieval.json").read_text())
    if len(receipts) != 9 or {source["city"] for source in receipts} != set(POINTS):
        raise ValueError("Expected nine archived NASA POWER source receipts")
    for source in receipts:
        require_hash(archive / "raw" / (source["city"] + ".json"), source["sha256"])
    observations = archive / "validated_observations.csv.gz"
    archived = pd.read_csv(observations, parse_dates=["date"], float_precision="round_trip")
    archived = archived.loc[archived.valid & archived.date.le(LAST_OBS), ["city", "date", *CORE]]
    start = archived.date.min()
    overlap = context.merge(archived, on=["city", "date"], suffixes=("_team", "_archive"))
    differences = {col: int((overlap[col + "_team"] != overlap[col + "_archive"]).sum()) for col in CORE}
    rows = pd.concat([context.loc[context.date.lt(start), ["city", "date", *CORE]], archived], ignore_index=True)
    for city, frame in rows.groupby("city"):
        dates = pd.DatetimeIndex(frame.date.sort_values())
        if not dates.equals(pd.date_range(context.date.min(), LAST_OBS)) or not np.isfinite(frame[CORE]).all().all():
            raise ValueError(f"{city}: replay observation dates are incomplete")
        if not frame.loc[frame.date.lt(FIRST), "PRECTOTCORR"].ge(1).any():
            raise ValueError(f"{city}: no wet-day anchor before the first replay issue")
    features = transform(rows, reference)
    issue_features = features.loc[features.date.between(FIRST, LAST_ISSUE)]
    forecasts = predict(bundle, issue_features)
    labels = features[["city", "date", "risk_today"]].rename(columns={"date": "target_date", "risk_today": "y"})
    scored = forecasts.merge(labels, on=["city", "target_date"], validate="many_to_one")
    pairs_per_lead = len(POINTS) * ((LAST_ISSUE - FIRST).days + 1)
    if not scored.groupby("lead").size().eq(pairs_per_lead).all() or len(scored) != pairs_per_lead * 30:
        raise ValueError("Incomplete matched 30-day replay cohort")
    metrics = []
    for lead, frame in scored.groupby("lead"):
        y = frame.y.astype(bool)
        flags = frame.alert_f1
        hits = int((y & flags).sum())
        n_flags, positives = int(flags.sum()), int(y.sum())
        metrics.append({
            "lead": lead, "pairs": len(frame), "events": positives, "flags": n_flags,
            "hits": hits, "false_flags": n_flags - hits, "misses": positives - hits,
            "precision": hits / n_flags if n_flags else None, "recall": hits / positives if positives else None,
            "average_precision": average_precision_score(y, frame.p),
            "brier": brier_score_loss(y, frame.p), "mean_probability": frame.p.mean(),
            "observed_event_rate": y.mean(),
        })
    receipt = {"model": bundle["model_id"], "first_issue": str(FIRST.date()),
               "last_issue": str(LAST_ISSUE.date()), "last_observation": str(LAST_OBS.date()),
               "archive_sha256": digest(observations), "overlap_rows": len(overlap),
               "overlap_changed_cells_by_parameter": differences, "city_lead_pairs": len(scored)}
    return pd.DataFrame(metrics), receipt


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("archive", type=Path)
    parser.add_argument("output_csv", type=Path)
    args = parser.parse_args()
    metrics, receipt = replay(args.archive)
    metrics.to_csv(args.output_csv, index=False)
    print(json.dumps(receipt, indent=2))
    print(metrics.loc[metrics.lead.isin([1, 7, 14, 21, 30])].to_string(index=False))
