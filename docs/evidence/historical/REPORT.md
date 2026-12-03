# 2026 Historical Forecast Verification

**Observation-date replay.** Across nine cities, the archived NASA POWER responses support **85,725** verified city–issue–lead pairs on identical rows for both references. Models and cutoffs stayed frozen. The rolling definition had **741** positive pairs (0.86%) and the fixed definition had **2,505** (2.92%). Performance against each model's own event combines forecasting skill with this change in prevalence and event definition.

## Data and timing

The original NASA POWER Daily point responses were retrieved on December 2, 2026 UTC. A fresh request from this workspace failed at DNS resolution, so this run used those archived responses. They provide complete 2026 observations through **November 29**. November 30 and December 1 had no complete values in the archived response, which ended December 1. Later dates were outside that response. The validated NASA POWER historical series supplies September 1–December 1, 2025 lookback and the pre-2026 climate references. Raw-response coordinates, units, Local Solar Time, dates, missing values and physical ranges were checked. [NASA POWER Daily API](https://power.larc.nasa.gov/docs/services/api/temporal/daily/)

NASA POWER reports typical meteorological latency of 2–3 days and documents later revisions to near-real-time values. The saved files do not establish which observation vintage or daily records were actually available at the June or July launch times. Rolling features use data dated through the selected observation date. Re-running the two Aleppo cases with all later observations removed reproduced the same probabilities and warnings. [NASA POWER latency FAQ](https://power.larc.nasa.gov/docs/faqs/data/) · [NASA POWER archive revisions](https://power.larc.nasa.gov/docs/services/)

## Aleppo in July

June 30 predicts July 1–30. July 1 predicts July 2–31. Both produce 30 forecasts. They share 29 target dates. No observed compound events occurred under either definition in this case, so recall and ROC-AUC are undefined for these two runs considered alone.

| Observation issue date | Fixed warnings | Rolling warnings | Fixed events | Rolling events |
| --- | --- | --- | --- | --- |
| 2026-06-30 | 2 | 1 | 0.0000 | 0.0000 |
| 2026-07-01 | 0 | 0 | 0.0000 | 0.0000 |

![Aleppo July replay](results/aleppo_july_forecasts.png)

For a separate **assumed-latency sensitivity**, a June 30 or July 1 calendar launch uses observations dated at most launch minus two or three days. This leaves 28 or 27 strictly future targets in the saved observation-anchored 30-lead series. Forecasts are not relabeled as if issued from newer data.

| Simulated launch | Lag days | Observation cutoff | First future target | Last future target | Future leads | Fixed warnings | Rolling warnings |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 2026-06-30 | 2 | 2026-06-28 | 2026-07-01 | 2026-07-28 | 28 | 0 | 1 |
| 2026-06-30 | 3 | 2026-06-27 | 2026-07-01 | 2026-07-27 | 27 | 0 | 0 |
| 2026-07-01 | 2 | 2026-06-29 | 2026-07-02 | 2026-07-29 | 28 | 0 | 1 |
| 2026-07-01 | 3 | 2026-06-28 | 2026-07-02 | 2026-07-28 | 27 | 0 | 1 |

## All nine cities

The archive provides **2,997** eligible city–issue dates from January 1 through November 29, of which **2,727** have all 30 outcomes. The main table scores each eligible lead with complete observations, including shorter leads from October 31 onward where available. **4,185** later target pairs have no outcome in the snapshot. The complete-30-day cohort is provided separately. The metrics exhaustively cover both label definitions, lead, city, target month and target season. All overall values are pooled across scored pairs, and neighboring leads share target dates.

### Own-label performance and baseline workloads

Both baselines use issue-date information only. Climatology is the fraction of jointly hot and dry days by city and target month within the corresponding reference years. Persistence carries the issue-date event forward as a 0/1 probability. This table ranks baselines retrospectively at the model's actual alert count per lead, with hashed issue keys resolving tied scores and no outcome-based threshold selection. The metrics file also reports the baselines at a predetermined 0.5 cutoff. AP, ROC-AUC and Brier are computed from the probability scores.

| Forecast reference | System | Warnings | Events | Accuracy | Bal. accuracy | Precision | Recall | F1 | F2 | AP | ROC-AUC | Brier | TP | FP | FN | TN |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Fixed 2000–2005 | XGBoost | 8264 | 2505 | 0.8999 | 0.6753 | 0.1324 | 0.4367 | 0.2032 | 0.2992 | 0.1572 | 0.8492 | 0.0274 | 1094 | 7170 | 1411 | 76050 |
| Fixed 2000–2005 | climatology | 8264 | 2505 | 0.8849 | 0.5433 | 0.0547 | 0.1804 | 0.0839 | 0.1236 | 0.0473 | 0.5561 | 0.0290 | 452 | 7812 | 2053 | 75408 |
| Fixed 2000–2005 | persistence | 8264 | 2505 | 0.8838 | 0.5332 | 0.0488 | 0.1609 | 0.0748 | 0.1102 | 0.0393 | 0.5445 | 0.0515 | 403 | 7861 | 2102 | 75359 |
| Rolling 10 years | XGBoost | 7249 | 741 | 0.9116 | 0.5989 | 0.0287 | 0.2807 | 0.0521 | 0.1018 | 0.0340 | 0.7920 | 0.0105 | 208 | 7041 | 533 | 77943 |
| Rolling 10 years | climatology | 7249 | 741 | 0.9083 | 0.5002 | 0.0087 | 0.0850 | 0.0158 | 0.0308 | 0.0104 | 0.4779 | 0.0108 | 63 | 7186 | 678 | 77798 |
| Rolling 10 years | persistence | 7249 | 741 | 0.9087 | 0.5118 | 0.0110 | 0.1080 | 0.0200 | 0.0392 | 0.0099 | 0.5163 | 0.0174 | 80 | 7169 | 661 | 77815 |

### Common-label performance

For each label definition, both models are evaluated on the same observations. On fixed labels, fixed had greater AP (**0.1572 vs 0.1246**). On rolling labels, rolling had greater AP (**0.0340 vs 0.0300**). Brier on the other definition is descriptive because the probabilities were calibrated for different target events. The large change in event prevalence matters when interpreting both metrics.

| Forecast reference | Scored event label | Warnings | Events | Accuracy | Bal. accuracy | Precision | Recall | F1 | F2 | AP | ROC-AUC | Brier | TP | FP | FN | TN |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Fixed 2000–2005 | Fixed 2000–2005 | 8264 | 2505 | 0.8999 | 0.6753 | 0.1324 | 0.4367 | 0.2032 | 0.2992 | 0.1572 | 0.8492 | 0.0274 | 1094 | 7170 | 1411 | 76050 |
| Fixed 2000–2005 | Rolling 10 years | 8264 | 741 | 0.9000 | 0.5984 | 0.0261 | 0.2915 | 0.0480 | 0.0962 | 0.0300 | 0.7875 | 0.0138 | 216 | 8048 | 525 | 76936 |
| Rolling 10 years | Fixed 2000–2005 | 7249 | 2505 | 0.9064 | 0.6347 | 0.1196 | 0.3461 | 0.1778 | 0.2510 | 0.1246 | 0.8247 | 0.0272 | 867 | 6382 | 1638 | 76838 |
| Rolling 10 years | Rolling 10 years | 7249 | 741 | 0.9116 | 0.5989 | 0.0287 | 0.2807 | 0.0521 | 0.1018 | 0.0340 | 0.7920 | 0.0105 | 208 | 7041 | 533 | 77943 |

![Common-label average precision by lead](results/skill_by_lead.png)

## Interpretation and limitations

A positive observed event requires maximum temperature at or above the local target month's 90th percentile and trailing 30-day rainfall at or below its local 25th percentile. Thresholds come from 2000–2005 or the ten complete prior calendar years (2016–2025) and stay locked to the issue vintage, including year crossings. The label is a gridded hot-and-dry proxy. It does not confirm agricultural drought or provide station-level truth. There is no independent operational validation of a historical feed or warning process. The saved calibration runs logged numerical backend warnings and an ignored solver option. No calibration or model setting was refit, and no 2026 observation was used to optimize a cutoff.

## Results and tools

- [Independent dashboard](../../index.html#archive-verify)
- [Full metrics and confusion counts](results/metrics.csv) · [Complete-30-day cohort metrics](results/complete_30_day_cohort_metrics.csv)
- [All forecast and outcome pairs](results/forecast_verification.csv.gz) · [Validated observations](data/validated_observations.csv.gz)
- [Aleppo July results](results/aleppo_july_replay.csv) · [Assumed-latency results](results/aleppo_july_assumed_latency.csv)
- [City coverage](results/data_coverage.csv) · [Retrieval receipts](data/retrieval.json) · [Verification checks](results/verification.json)
