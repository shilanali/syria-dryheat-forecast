"""Verify and serve the frozen team forecast. This module contains inference only."""

import argparse
from datetime import datetime
from fcntl import LOCK_EX, flock
from hashlib import sha256
from importlib.metadata import version
import json
import logging
import os
from pathlib import Path
import platform
import tempfile
from time import gmtime

import joblib
import numpy as np
import pandas as pd

from power import CORE, MAX_AGE, POINTS, UNITS, WeatherError, download, observation_today, utcnow
from team_features import DRY_DAY_MM, build_features

ROOT = Path(__file__).resolve().parent
FROZEN = ROOT / "frozen"
BUNDLE = "team_direct_1_to_30.joblib"
REFERENCE = "historical_reference_2000_2020.csv"
FIXTURE = "nine_city_270_forecast_fixture.csv"
CONTEXT = ROOT / "fixtures/issue_observations.csv.gz"
DEFAULT_OUTPUT = ROOT.parent / "docs/latest-forecast.json"
LEADS = list(range(1, 31))
MODEL = "team-fixed-2000-2020-direct-v1"
RAW_TOLERANCE = 5e-8  # CSV saves the XGBoost float32 raw scores as decimal strings.
# The Linux x64 runner differed from the saved macOS ARM fixture by at most 2.71e-9.
# This absolute tolerance applies only to calibrated scores. F1 flags must match exactly.
CALIBRATED_TOLERANCE = 1e-8


def digest(path):
    return sha256(path.read_bytes()).hexdigest()


def require_hash(path, expected):
    if digest(path) != expected:
        raise ValueError(f"SHA-256 mismatch for {path.name}")


def load_frozen():
    manifest = json.loads((FROZEN / "manifest.json").read_text())
    for name in (REFERENCE, FIXTURE, BUNDLE):
        require_hash(FROZEN / name, manifest["outputs_sha256"][name])
    require_hash(FROZEN / BUNDLE, manifest["frozen_bundle_sha256"])
    installed = {"python": platform.python_version()}
    installed.update({name: version("scikit-learn" if name == "sklearn" else name)
                      for name in manifest["versions"] if name != "python"})
    if installed != manifest["versions"]:
        raise ValueError(f"Serving runtime differs from frozen manifest: {installed}")
    # Joblib can execute code on load. The file is local, with hashes rooted in reviewed source.
    bundle = joblib.load(FROZEN / BUNDLE)
    if (bundle["model_id"] != MODEL or manifest["model_id"] != MODEL
            or sorted(bundle["leads"]) != LEADS or bundle["reference_file"] != REFERENCE
            or bundle["features"] != manifest["features"] or len(set(bundle["features"])) != 26):
        raise ValueError("Frozen bundle schema differs from the serving contract")
    # Preserve written IEEE-754 cutoffs at temperature/rainfall equality boundaries.
    reference = pd.read_csv(FROZEN / REFERENCE, float_precision="round_trip")
    expected = {(city, month) for city in POINTS for month in range(1, 13)}
    if (len(reference) != len(expected) or set(zip(reference.city, reference.month)) != expected
            or not np.isfinite(reference.select_dtypes("number")).all().all()):
        raise ValueError("Invalid 2000–2020 city-month reference")
    return bundle, reference, manifest


def select_context(rows, today, max_age=MAX_AGE):
    if (set(rows.city) != set(POINTS) or rows.duplicated(["city", "date"]).any()
            or rows.date.isna().any() or not rows.date.eq(rows.date.dt.normalize()).all()):
        raise WeatherError("Expected unique daily observations for all nine cities.")
    rows = rows.loc[rows.date.lt(today)].copy()
    valid = (np.isfinite(rows[CORE]).all(axis=1) & rows.PRECTOTCORR.ge(0)
             & rows.GWETTOP.between(0, 1) & rows.T2M_MAX.between(-90, 65))
    coverage = rows.loc[valid].groupby("date").city.nunique()
    candidates = coverage[coverage.eq(len(POINTS))].index.sort_values(ascending=False)
    by_city = {city: frame.set_index("date").sort_index() for city, frame in rows.loc[valid].groupby("city")}
    for issue in candidates:
        if (today - issue).days > max_age:
            break
        windows = []
        for city, frame in by_city.items():
            prior = frame.loc[:issue]
            wet = prior.index[prior.PRECTOTCORR.ge(DRY_DAY_MM)].max()
            if pd.isna(wet):
                break
            start = min(issue - pd.Timedelta(days=89), wet)
            window = prior.loc[start:]
            if not window.index.equals(pd.date_range(start, issue)):
                break
            windows.append(window.reset_index())
        if len(windows) == len(POINTS):
            return issue, pd.concat(windows, ignore_index=True)
    raise WeatherError(f"No common issue within {max_age} days has 90 contiguous days and a known wet-day anchor.")


def transform(context, reference):
    dates = context.date.dt
    prepared = context.assign(year=dates.year, month=dates.month, doy=dates.dayofyear)
    prepared = prepared.sort_values(["city", "date"]).reset_index(drop=True)
    rain = prepared.groupby("city").PRECTOTCORR.transform(lambda s: s.rolling(30, min_periods=30).sum())
    prepared = prepared.assign(rain_30d=rain).merge(reference, on=["city", "month"], validate="many_to_one")
    risk = prepared.T2M_MAX.ge(prepared.tmax_hot) & prepared.rain_30d.le(prepared.rain_dry)
    return build_features(prepared.assign(risk=risk.astype(float).where(prepared.rain_30d.notna())))


def predict(bundle, features):
    matrix = features[bundle["features"]]
    if not np.isfinite(matrix.drop(columns="city")).all().all():
        raise ValueError("Non-finite model inputs")
    results = []
    for lead in LEADS:
        layer = bundle["leads"][lead]
        raw = layer["pipeline"].predict_proba(matrix)[:, 1]
        clipped = np.clip(raw, 1e-6, 1 - 1e-6)
        probability = layer["calibrator"].predict_proba(np.log(clipped / (1 - clipped)).reshape(-1, 1))[:, 1]
        cutoff = layer["cutoffs"]["f1"]
        if not (np.isfinite(raw).all() and np.isfinite(probability).all()
                and ((probability >= 0) & (probability <= 1)).all() and 0 <= cutoff <= 1):
            raise ValueError(f"Invalid model output at lead {lead}")
        results.append(features[["city", "date"]].assign(
            lead=lead, target_date=features.date + pd.Timedelta(days=lead), raw_p=raw,
            p=probability, cutoff_f1=cutoff, alert_f1=probability >= cutoff,
        ))
    return pd.concat(results, ignore_index=True).sort_values(["city", "date", "lead"]).reset_index(drop=True)


def infer(bundle, reference, rows, today):
    issue, context = select_context(rows, today)
    features = transform(context, reference)
    forecasts = predict(bundle, features.loc[features.date.eq(issue)])
    expected = {(city, lead) for city in POINTS for lead in LEADS}
    if (len(forecasts) != 270 or set(zip(forecasts.city, forecasts.lead)) != expected
            or not forecasts.date.eq(issue).all()
            or not (forecasts.target_date - forecasts.date).dt.days.eq(forecasts.lead).all()):
        raise ValueError("Expected exactly nine cities × 30 correctly dated forecasts")
    return issue, forecasts


def verify_fixture(bundle, reference, manifest):
    provenance = json.loads((CONTEXT.parent / "provenance.json").read_text())
    require_hash(CONTEXT, provenance["observations_sha256"])
    expected = pd.read_csv(FROZEN / FIXTURE, parse_dates=["date", "target_date"],
                           float_precision="round_trip")
    rows = pd.read_csv(CONTEXT, parse_dates=["date"], float_precision="round_trip")
    issue = pd.Timestamp(manifest["fixture_issue_date"])
    selected, actual = infer(bundle, reference, rows, issue + pd.Timedelta(days=1))
    if selected != issue or len(actual) != manifest["fixture_predictions"]:
        raise ValueError("Fixture issue date or row count differs from the manifest")
    exact = ["city", "date", "lead", "target_date", "cutoff_f1", "alert_f1"]
    pd.testing.assert_frame_equal(actual[exact], expected[exact], check_exact=True)
    np.testing.assert_allclose(actual.raw_p, expected.raw_p, atol=RAW_TOLERANCE, rtol=0)
    np.testing.assert_allclose(actual.p, expected.p, atol=CALIBRATED_TOLERANCE, rtol=0)
    logging.info("Fixture verified: %s rows; max raw delta %.3g, calibrated delta %.3g; every F1 flag matched",
                 len(actual), np.max(abs(actual.raw_p - expected.raw_p)), np.max(abs(actual.p - expected.p)))
    return issue, actual, rows


def iso(date):
    return date.strftime("%Y-%m-%d")


def serialize(issue, forecasts, rows, metadata, now, status):
    today = observation_today(now)
    issue_date = iso(issue)
    age = (today - issue).days
    freshness = {"state_at_retrieval": status, "age_days_at_retrieval": age, "max_age_days": MAX_AGE}
    forecast_rows = [
        {"city": row.city, "issue_date": issue_date, "target_date": iso(row.target_date),
         "lead_days": row.lead, "probability": row.p, "warning": row.alert_f1,
         "f1_cutoff": row.cutoff_f1, "freshness": freshness, "model_version": MODEL}
        for row in forecasts.itertuples(index=False)
    ]
    weather_start = issue - pd.DateOffset(months=3) + pd.Timedelta(days=1)
    weather_period = rows.loc[rows.date.between(weather_start, issue)]
    weather_cities = {}
    for city, frame in weather_period.groupby("city"):
        daily = {
            iso(row[0]): [float(value) if pd.notna(value) else None for value in row[1:]]
            for row in frame.reindex(columns=["date", *UNITS]).itertuples(index=False, name=None)
        }
        weather_cities[city] = {**metadata.get(city, {}), "rows": daily}
    return {
        "schema_version": 1, "status": status, "model_version": MODEL, "issue_date": issue_date,
        "retrieved_utc": now.isoformat() if status == "refresh" else None,
        "freshness": freshness, "forecasts": forecast_rows,
        "weather": {"period": [iso(weather_start), issue_date], "cities": weather_cities},
    }


def publish(output, snapshot):
    # The directory lock covers the comparison and rename without a public lock file.
    directory = os.open(output.parent, os.O_RDONLY)
    try:
        flock(directory, LOCK_EX)
        replace_snapshot(output, snapshot)
    finally:
        os.close(directory)


def replace_snapshot(output, snapshot):
    if output.exists():
        previous = json.loads(output.read_text())
        if (previous["status"] != snapshot["status"]
                or (previous["issue_date"], previous["retrieved_utc"] or "")
                > (snapshot["issue_date"], snapshot["retrieved_utc"] or "")):
            raise ValueError("Refusing to overwrite an incompatible or newer snapshot")
    temp = None
    try:
        with tempfile.NamedTemporaryFile(mode="w", encoding="utf-8", dir=output.parent, delete=False) as file:
            temp = Path(file.name)
            json.dump(snapshot, file, allow_nan=False, separators=(",", ":"))
            file.write("\n")
            file.flush()
            os.fsync(file.fileno())
        temp.chmod(0o644)
        os.replace(temp, output)
    finally:
        if temp is not None:
            temp.unlink(missing_ok=True)


def run(mode, output=None, dry_run=False, now=None):
    bundle, reference, manifest = load_frozen()
    fixture_issue, fixture, fixture_rows = verify_fixture(bundle, reference, manifest)
    if mode == "verify":
        return
    if mode == "preview-fixture":
        if output is None or output.resolve() == DEFAULT_OUTPUT.resolve():
            raise ValueError("Specify a separate preview output for the historical fixture.")
        fixture_clock = datetime.fromisoformat("2026-01-01T12:00:00+00:00")
        snapshot = serialize(fixture_issue, fixture, fixture_rows, {}, fixture_clock, "fixture")
    else:
        requested_today = observation_today(now or utcnow())
        rows, metadata = download(requested_today)
        retrieved = now or utcnow()
        issue, forecasts = infer(bundle, reference, rows, observation_today(retrieved))
        snapshot = serialize(issue, forecasts, rows, metadata, retrieved, "refresh")
    logging.info("%s: issue %s; %d forecasts; age %d days", mode, snapshot["issue_date"],
                 len(snapshot["forecasts"]), snapshot["freshness"]["age_days_at_retrieval"])
    if not dry_run:
        publish(output or DEFAULT_OUTPUT, snapshot)
    return snapshot


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("mode", choices=["verify", "refresh", "preview-fixture"])
    parser.add_argument("--output", type=Path)
    parser.add_argument("--dry-run", action="store_true", help="Validate and infer without changing output.")
    args = parser.parse_args()
    logging.Formatter.converter = gmtime
    logging.basicConfig(level=logging.INFO, format="%(asctime)sZ %(levelname)s %(message)s")
    try:
        run(args.mode, args.output, args.dry_run)
    except (ValueError, OSError, AssertionError) as error:
        logging.error("%s failed; forecast output was not updated: %s", args.mode, error)
        raise SystemExit(1) from None
