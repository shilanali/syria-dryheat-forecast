# Syria DryHeat Forecast

A research prototype estimating the chance of hot and dry conditions across nine Syrian cities.

## Overview
Syria faces recurring droughts and extreme heat that threaten agriculture and water supply, yet local decision-makers have no early warning. This project builds a machine learning model that predicts whether the upcoming periods will be **high-risk (hot and dry)** in Syrian cities: Damascus, Aleppo, Deir ez-Zor, Al-Hasakah, Latakia, Daraa and other Syrian cities.

It extends our earlier hackathon project, *Syria DryHeat Monitor*, which analysed past trends (2000-2025), by adding a forecasting model.

## Approach
- **Data:** NASA POWER daily data (temperature, rainfall, humidity, wind, soil moisture, solar radiation, pressure).
- **Features:** lagged rainfall, number of very hot days, longest dry spell, anomaly versus the normal for the same month, and more.
- **Models:** a historical-average baseline compared with Logistic Regression, Random Forest and XGBoost, using a chronological train/test split.
- **Deployment:** a dashboard page where users select a city and see upcoming periods' risk.

## SDGs
SDG 13 (Climate Action), SDG 2 (Zero Hunger), SDG 6 (Clean Water and Sanitation), SDG 12 (Responsible Consumption and Production), SDG 15 (Life on Land).

## Files
- [Problem_statement.pdf](Problem_statement.pdf): project idea, SDG relevance and literature examples.

## Team (Group 6)
- Shilan Khalil
- MHD Moumen Owdeh
- Rama Albasha
- Ahmad Al-Kharrat
- Eman Abboud



## Programme
Frontier Tech Leaders Programme, AI for Climate (FTL Syria).

## Local MVP preview

From the repository root, run `python3 -m http.server 8765 --bind 127.0.0.1 --directory docs` and open [the local dashboard](http://127.0.0.1:8765/). The current forecast uses `docs/latest-forecast.json` when available. The archived forecast uses `docs/forecast-data.js`. The original research dashboard is available at [Research archive](docs/research-archive.html).

### Historical weather and agricultural summaries

The preserved weather snapshot covers 1 September through 30 November 2026 in NASA POWER local solar time for all nine cities. [The snapshot data](docs/seasonal-weather-data.js) records AG daily point request URLs, retrieval dates, upstream sources, units, and original response hashes. Temperature extremes, corrected precipitation, surface soil wetness, and 2 m relative humidity come from the 2 December archive. Root-zone soil wetness, 2 m wind speed, 10 m wind direction, incoming shortwave radiation, 2 m dew point, and surface pressure come from the 4 December supplemental request. The core archive and solar radiation have values for 90 of 91 days, with 30 November missing. Root-zone wetness and wind cover all 91 days. Wetness is a relative index from 0 to 1. Solar radiation from the AG daily API is already in MJ/m²/day. [NASA POWER data sources and units](https://power.larc.nasa.gov/docs/methodology/data/sources_hydrology/)

- **VPD** uses the mean saturation vapour pressure from the daily temperature maximum and minimum, minus the vapour pressure estimated from daily mean dew point. Values are bounded below by zero. This is a daily approximation in kPa.
- **Reference ET₀** uses FAO-56 daily Penman–Monteith with daily temperature extremes, mean dew point, 2 m wind speed, surface pressure, incoming shortwave radiation, city-grid latitude and elevation, and zero daily soil heat flux. Clear-sky radiation follows FAO-56 equation 37. The measured-to-clear-sky shortwave ratio is capped at 1 and ET₀ is bounded below by zero. Both derived metrics require their inputs on the same date and cover 90 of 91 days. ET₀ represents reference grass. [Meteorological inputs](https://www.fao.org/4/X0490e/x0490e07.htm) · [Daily ET₀ calculation](https://www.fao.org/4/X0490e/x0490e08.htm)
- **Rainfall accumulation** sums available daily rain and reports coverage. The cumulative chart ends at the first missing day. The longest observed dry spell counts consecutive calendar days with rainfall below 1 mm and restarts after a gap. Surface wetness change compares the last complete seven-day window ending at the last available day with the first seven days. Atmospheric demand uses the mean of daily VPD and reference ET₀ values, with separate day counts.
- Estimates describe the regional grid. Field measurements and crop-specific irrigation decisions require local inputs. Rainfall deficit, frost, and hot-day summaries are outside this MVP snapshot.

## Frozen team forecast serving

The MVP serves `team-fixed-2000-2020-direct-v1` from `docs/latest-forecast.json` when a verified snapshot exists. The original [MVP snapshot](docs/mvp-archive.html) and [research archive](docs/research-archive.html) remain available. On a missing or unusable first snapshot the MVP shows the labeled archive. A failed refresh keeps any last successful file, with observation age computed in the browser. Forecast days 1–7 are the shorter outlook and days 8–30 are more tentative. The saved F1 cutoffs produce research flags. This prototype provides no operational warning service.

### Run locally

From the repository root, use Python 3.13.3 and the pinned dependencies. XGBoost on macOS also requires a compatible OpenMP runtime (`libomp`). The live fetch uses the local `curl` executable.

```sh
python3.13 -m venv .venv
. .venv/bin/activate
python -m pip install --only-binary=:all: -r serving/requirements.txt
python -m pip check
python -m unittest discover -s serving -v
python serving/serve.py verify
python serving/serve.py refresh --dry-run
python serving/serve.py refresh
python -m http.server 8765 --bind 127.0.0.1 --directory docs
```

Open [the local MVP](http://127.0.0.1:8765/). The refresh checks the original saved 270-row fixture before contacting NASA or attempting live inference. To preview that historical fixture offline, copy the contents of `docs/` to a separate local folder, then run `python serving/serve.py preview-fixture --output /path/to/preview/latest-forecast.json` and serve that folder. The fixture preview labels the forecast as historical and shows separately dated archived weather. `docs/latest-forecast.json` is generated locally or in CI and excluded from Git.

The bundle directory holds the byte-identical frozen team model, manifest, climate reference and probability fixture. The compact test inputs come from the original historical weather CSV. `team_features.py` retains the executed notebook’s original lag, rolling, anomaly, seasonal, hot-day, dry-spell and current-risk calculations. The server validates nine NASA POWER AG point responses in local solar time, excludes the current observation day, and selects the latest date within seven days shared by all cities with at least 90 contiguous days and a known wet-day anchor. Weather charts show a three-month window ending on that date. Optional chart inputs preserve gaps. The forecast issue date is the observation cutoff, so some target dates may have passed when POWER data arrive. A completed retrieval timestamp and each city’s response receipt establish freshness and provenance.

### Cross-platform forecast verification

The saved 270-row fixture is read with round-trip float precision. Raw XGBoost probabilities use an absolute tolerance of `5e-8` for their decimal CSV representation. Calibrated probabilities use `atol=1e-8` and `rtol=0`. The original Ubuntu x64 job differed from the saved macOS ARM fixture by a maximum of `2.70960684e-9`. The calibrated tolerance is about 3.7 times that observed difference and applies only during verification. Cities, issue and target dates, lead days, F1 cutoffs and flags must match exactly. Model inputs still follow the manifest’s exact feature order. Inference still applies `probability >= cutoff` with the original cutoff.

### GitHub release after review

1. Review the local branch and the frozen files with the team before a public release. Commit the reviewed files on `feature/product-mvp`, push that branch, and open a PR to the default branch. The branch push runs offline fixture and failure checks. Review the diff, the Linux runner result, and the previous snapshot and research links before merging. Existing branch-based Pages may publish upon merge. Check the current Pages source before merging and hold the merge for the approved release window if it serves the default branch.
2. Keep `DRYHEAT_DAILY_ENABLED` and `DRYHEAT_PAGES_ENABLED` unset for validation. Once the workflow is on the default branch, run **Actions → DryHeat frozen forecast → Run workflow** on the approved ref. Check the observation cutoff, expected 270 rows and archive the successful `forecast-snapshot` artifact. Confirm the site remains on the existing deployment and check the outcome of an unsuccessful refresh through the workflow logs when one occurs.
3. For public activation, set **Settings → Pages → Build and deployment → Source** to **GitHub Actions**. Set the `github-pages` environment to allow deployment only from the default branch and apply the team’s approval rules. In **Settings → Secrets and variables → Actions → Variables**, set `DRYHEAT_PAGES_ENABLED=true`. Manually run from the default branch once and verify the site, timestamp and archive links. Then set `DRYHEAT_DAILY_ENABLED=true` to enable the daily 05:23 UTC run (09:23 Dubai).
4. On failure, review **Actions** for HTTP, schema, calendar or freshness errors. The last deployed website stays in place. Successful JSON artifacts are retained for 30 days. If publication must pause, unset `DRYHEAT_PAGES_ENABLED`. If scheduling must pause, unset `DRYHEAT_DAILY_ENABLED`. The two flags can be operated independently. Re-run a reviewed known-good ref with a successful fresh retrieval for recovery. Keep the saved previous website snapshot available during review.

The refresh job has read-only repository access. Only the gated Pages job gets `pages: write` and `id-token: write`. No token reaches the browser and the workflow never pushes to Git.
