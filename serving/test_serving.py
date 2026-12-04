"""Regression checks for the deployment contract, including failure-safe publication."""

import csv
from datetime import datetime
import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

import pandas as pd

import power
import serve


class ServingTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.bundle, cls.reference, cls.manifest = serve.load_frozen()
        cls.issue = pd.Timestamp(cls.manifest["fixture_issue_date"])
        cls.rows = pd.read_csv(serve.CONTEXT, parse_dates=["date"], float_precision="round_trip")
        cls.today = cls.issue + pd.Timedelta(days=1)
        cls.now = datetime.fromisoformat("2026-01-01T12:00:00+00:00")

    def test_saved_270_rows(self):
        serve.verify_fixture(self.bundle, self.reference, self.manifest)

    def test_reference_thresholds_round_trip_without_float_drift(self):
        with (serve.FROZEN / serve.REFERENCE).open(newline="") as file:
            records = list(csv.DictReader(file))
        for column in ["tmax_hot", "rain_dry", "hist_tmax", "hist_rain30", "hist_soil"]:
            self.assertListEqual(self.reference[column].tolist(), [float(row[column]) for row in records])

    def test_latest_common_issue_excludes_future_and_missing_city_day(self):
        missing = self.rows.city.eq("Aleppo") & self.rows.date.eq(self.issue)
        future = self.rows.loc[self.rows.date.eq(self.issue)].assign(date=self.today)
        rows = pd.concat([self.rows.loc[~missing], future])
        self.assertEqual(serve.select_context(rows, self.today)[0], self.issue - pd.Timedelta(days=1))

    def test_duplicate_day_rejected(self):
        rows = pd.concat([self.rows, self.rows.iloc[:1]])
        with self.assertRaisesRegex(power.WeatherError, "unique daily"):
            serve.select_context(rows, self.today)

    def test_gap_in_required_context_rejected(self):
        gap = self.rows.city.eq("Aleppo") & self.rows.date.eq(self.issue - pd.Timedelta(days=10))
        with self.assertRaisesRegex(power.WeatherError, "90 contiguous"):
            serve.select_context(self.rows.loc[~gap], self.today)

    def test_stale_observations_rejected(self):
        with self.assertRaisesRegex(power.WeatherError, "within 7 days"):
            serve.select_context(self.rows, self.today + pd.Timedelta(days=7))

    def test_unknown_dry_spell_rejected(self):
        rows = self.rows.copy()
        rows.loc[rows.city.eq("Aleppo"), "PRECTOTCORR"] = 0
        with self.assertRaisesRegex(power.WeatherError, "wet-day anchor"):
            serve.select_context(rows, self.today)

    def test_bundle_integrity_guard(self):
        with self.assertRaisesRegex(ValueError, "SHA-256 mismatch"):
            serve.require_hash(serve.FROZEN / serve.BUNDLE, "0" * 64)

    def test_duplicate_power_json_rejected(self):
        with self.assertRaisesRegex(power.WeatherError, "Duplicate key"):
            json.loads('{"city":0,"city":1}', object_pairs_hook=power.unique_json)

    def test_power_rejects_bad_metadata_and_masks_fill(self):
        city = "Aleppo"
        lat, lon = power.POINTS[city]
        date = pd.Timestamp("2025-12-31")
        payload = {
            "header": {"start": "20251231", "end": "20251231", "fill_value": -999, "time_standard": "LST"},
            "parameters": {param: {"units": unit} for param, unit in power.UNITS.items()},
            "geometry": {"coordinates": [lon, lat, 393]},
            "properties": {"parameter": {param: {"20251231": -999} for param in power.UNITS}},
        }
        _, rows = power.parse_response(payload, city, date, date)
        self.assertTrue(rows[power.CORE].isna().all().all())
        with self.assertRaisesRegex(power.WeatherError, "bounds"):
            power.parse_response(payload, city, date, date + pd.Timedelta(days=1))
        payload["parameters"]["T2M_MAX"]["units"] = "F"
        with self.assertRaisesRegex(power.WeatherError, "units"):
            power.parse_response(payload, city, date, date)
        payload["header"]["time_standard"] = "UTC"
        with self.assertRaisesRegex(power.WeatherError, "LST"):
            power.parse_response(payload, city, date, date)

    def test_api_failure_keeps_last_successful_bytes(self):
        with tempfile.TemporaryDirectory() as path:
            output = Path(path) / "forecast.json"
            output.write_bytes(b"last successful snapshot")
            with patch.object(serve, "download", side_effect=power.WeatherError("API unavailable")):
                with self.assertRaisesRegex(power.WeatherError, "API unavailable"):
                    serve.run("refresh", output, now=self.now)
            self.assertEqual(output.read_bytes(), b"last successful snapshot")

    def test_dry_run_and_atomic_replacement(self):
        with tempfile.TemporaryDirectory() as path:
            output = Path(path) / "forecast.json"
            with patch.object(serve, "download", return_value=(self.rows, {})):
                result = serve.run("refresh", output, dry_run=True, now=self.now)
            self.assertFalse(output.exists())
            serve.publish(output, result)
            original = output.read_bytes()
            self.assertEqual(len(json.loads(original)["forecasts"]), 270)
            with patch.object(serve.os, "replace", side_effect=OSError("disk unavailable")):
                with self.assertRaisesRegex(OSError, "disk unavailable"):
                    serve.publish(output, result)
            self.assertEqual(output.read_bytes(), original)
            self.assertEqual(list(output.parent.iterdir()), [output])
            with self.assertRaisesRegex(ValueError, "newer snapshot"):
                serve.publish(output, {**result, "issue_date": "2025-12-30"})

    def test_fixture_cannot_replace_live_output(self):
        with self.assertRaisesRegex(ValueError, "separate preview output"):
            serve.run("preview-fixture", serve.DEFAULT_OUTPUT)


if __name__ == "__main__":
    unittest.main()
