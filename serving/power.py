"""NASA POWER request and validation adapted from the prior verification fetch and dashboard importer."""

from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from hashlib import sha256
import json
import logging
import subprocess
from urllib.parse import urlencode
from zoneinfo import ZoneInfo

import numpy as np
import pandas as pd

API = "https://power.larc.nasa.gov/api/temporal/daily/point"
POINTS = {
    "Damascus": (33.51, 36.29), "Latakia": (35.52, 35.79), "Daraa": (32.62, 36.10),
    "Aleppo": (36.20, 37.16), "Homs": (34.73, 36.72), "Hasakah": (36.50, 40.75),
    "Raqqa": (35.95, 39.01), "Deir ez-Zor": (35.34, 40.14), "Suwayda": (32.71, 36.57),
}
UNITS = {
    "T2M_MAX": "C", "T2M_MIN": "C", "PRECTOTCORR": "mm/day", "GWETTOP": "1", "RH2M": "%",
    "GWETROOT": "1", "WS2M": "m/s", "WD10M": "Degrees", "ALLSKY_SFC_SW_DWN": "MJ/m^2/day",
    "T2MDEW": "C", "PS": "kPa",
}
CORE = ["T2M_MAX", "PRECTOTCORR", "GWETTOP"]
MAX_AGE = 7
CLOCK = ZoneInfo("Asia/Damascus")


class WeatherError(ValueError):
    """The observations cannot support a verified refresh."""


def utcnow():
    return datetime.now(timezone.utc)


def observation_today(now):
    return pd.Timestamp(now.astimezone(CLOCK).date())


def unique_json(pairs):
    result = {}
    for key, value in pairs:
        if key in result:
            raise WeatherError(f"Duplicate key in weather JSON: {key}")
        result[key] = value
    return result


def parse_response(payload, city, requested_start, requested_end):
    try:
        header = payload["header"]
        reported = payload["parameters"]
        obs = payload["properties"]["parameter"]
        coords = payload["geometry"]["coordinates"]
        start, end = pd.to_datetime([header["start"], header["end"]], format="%Y%m%d")
        missing = float(header["fill_value"])
        lat, lon = POINTS[city]
        point_matches = np.allclose([lon, lat], np.array(coords[:2], dtype=float), rtol=0, atol=1e-5)
        if not point_matches or missing >= 0 or not np.isfinite(missing):
            raise ValueError("Invalid point or fill value")
    except (AssertionError, KeyError, TypeError, IndexError, ValueError) as error:
        raise WeatherError("NASA POWER point, dates or missing-value metadata are invalid.") from error
    if header.get("time_standard")!="LST":
        raise WeatherError("Local Solar Time (LST) is required to match the training series.")
    if (start, end) != (requested_start, requested_end):
        raise WeatherError("Response bounds differ from the requested dates.")
    dates = pd.date_range(start,end)
    frame = pd.DataFrame(index=dates)
    for param, unit in UNITS.items():
        try:
            actual_unit = reported[param]["units"]
            solar_kwh = param == "ALLSKY_SFC_SW_DWN" and actual_unit == "kW-hr/m^2/day"
            if actual_unit != unit and not solar_kwh:
                raise WeatherError(f"{param} units differ from the expected {unit}.")
            values = obs[param]
            if any(len(key) != 8 or not key.isascii() or not key.isdigit() for key in values):
                raise ValueError("Invalid daily date encoding")
            index = pd.to_datetime(list(values), format="%Y%m%d", errors="raise")
            if not index.isin(dates).all() or index.has_duplicates:
                raise ValueError("Invalid daily index")
            series = pd.Series(pd.to_numeric(list(values.values()), errors="raise"), index=index, dtype=float)
        except WeatherError:
            raise
        except (KeyError,AttributeError,TypeError,ValueError) as error:
            raise WeatherError(f"Invalid NASA POWER observations for {param}.") from error
        series = series.mask(~np.isfinite(series) | series.isin([missing, -999]))
        frame[param] = series * 3.6 if solar_kwh else series
    if not np.isfinite(float(coords[2])):
        raise WeatherError("Point elevation is missing or invalid.")
    frame.loc[~frame.T2M_MIN.le(frame.T2M_MAX), "T2M_MIN"] = np.nan
    for param, bounds in {"PRECTOTCORR": (0, np.inf), "GWETTOP": (0, 1),
                          "GWETROOT": (0, 1), "RH2M": (0, 100), "WS2M": (0, np.inf),
                          "WD10M": (0, 360), "ALLSKY_SFC_SW_DWN": (0, np.inf),
                          "PS": (1, 120), "T2M_MAX": (-90, 65), "T2M_MIN": (-90, 65),
                          "T2MDEW": (-100, 65)}.items():
        frame[param] = frame[param].where(frame[param].between(*bounds))
    return float(coords[2]), frame.rename_axis("date").reset_index().assign(city=city)


def fetch(city, start, end):
    latitude, longitude = POINTS[city]
    url = API + "?" + urlencode({
        "parameters": ",".join(UNITS), "community": "AG", "longitude": longitude,
        "latitude": latitude, "start": start.strftime("%Y%m%d"), "end": end.strftime("%Y%m%d"),
        "format": "JSON", "time-standard": "LST",
    })
    # Reuse the previous curl transport. The fixed HTTPS endpoint never follows redirects.
    try:
        response = subprocess.run(
            ["curl", "-q", "--proto", "=https", "-fsS", "--connect-timeout", "12",
             "--max-time", "35", "--retry", "2", "--retry-max-time", "80",
             "--max-filesize", "1500000", url],
            capture_output=True, check=True, timeout=120,
        )
        payload = json.loads(response.stdout, object_pairs_hook=unique_json)
        elevation, rows = parse_response(payload, city, start, end)
    except (ValueError, KeyError, TypeError, IndexError, OSError, subprocess.SubprocessError) as error:
        detail = f"curl exit {error.returncode}" if isinstance(error, subprocess.CalledProcessError) else str(error)
        raise WeatherError(f"{city}: POWER retrieval or validation failed ({detail[:200]}).") from None
    receipt = {
        "url": url, "retrieved_utc": utcnow().isoformat(),
        "sha256": sha256(response.stdout).hexdigest(),
        "sources": payload["header"].get("sources"),
    }
    logging.info("POWER %s accepted %s through %s", city, start.date(), end.date())
    return rows, {"latitude": latitude, "elevation": elevation, "archive": receipt}


def download(today):
    end = today - pd.Timedelta(days=1)
    start = end - pd.Timedelta(days=729)
    with ThreadPoolExecutor(max_workers=3) as pool:
        results = list(pool.map(lambda city: fetch(city, start, end), POINTS))
    frames, metadata = zip(*results)
    return pd.concat(frames, ignore_index=True), dict(zip(POINTS, metadata))
