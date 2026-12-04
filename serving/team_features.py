"""Issue-time feature calculations from Team_Multi_Horizon_Executed.ipynb, cell 5 (zero-based)."""

import numpy as np

DRY_DAY_MM = 1.0


def build_features(d):
    """Replay the team notebook’s issue-time transform on prepared daily rows."""
    d = d.sort_values(["city", "date"]).reset_index(drop=True)
    g = d.groupby("city", sort=False)
    f = d[["city", "date", "year", "month"]].copy()
    def roll(column, window, operation):
        return g[column].transform(lambda s: getattr(s.rolling(window, min_periods=window), operation)())


    for w in (7, 14, 30, 60, 90):
        f[f"rain_sum_{w}d"] = roll("PRECTOTCORR", w, "sum")
    for w in (7, 30):
        f[f"tmax_mean_{w}d"] = roll("T2M_MAX", w, "mean")
        f[f"soil_mean_{w}d"] = roll("GWETTOP", w, "mean")
    f["rain_anomaly_30d_mm"] = f["rain_sum_30d"] - d["hist_rain30"]
    f["tmax_anomaly_7d_c"] = f["tmax_mean_7d"] - d["hist_tmax"]
    f["soil_anomaly_7d"] = f["soil_mean_7d"] - d["hist_soil"]
    for k in (1, 3, 7):
        f[f"tmax_lag{k}d_c"] = g["T2M_MAX"].shift(k)
        f[f"rain_lag{k}d_mm"] = g["PRECTOTCORR"].shift(k)
    dry = (d["PRECTOTCORR"] < DRY_DAY_MM).astype(int)
    hot = (d["T2M_MAX"] > d["tmax_hot"]).astype(int)
    c = d["city"]
    f["dry_days_30d"] = dry.groupby(c).transform(lambda s: s.rolling(30, min_periods=30).sum())
    f["hot_days_7d"] = hot.groupby(c).transform(lambda s: s.rolling(7, min_periods=7).sum())
    f["hot_days_30d"] = hot.groupby(c).transform(lambda s: s.rolling(30, min_periods=30).sum())
    wet_id = (1 - dry).groupby(c).cumsum()
    f["dry_spell_now_days"] = dry.groupby([c, wet_id]).cumsum()
    f["risk_today"] = d["risk"]
    f["doy_sin"] = np.sin(2 * np.pi * d["doy"] / 365.25)
    f["doy_cos"] = np.cos(2 * np.pi * d["doy"] / 365.25)
    return f
