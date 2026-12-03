# 2026 final model performance analysis

**Both XGBoost models ranked their own compound events better than climatology and persistence, but warnings had low precision.** On the 85,725 verified city–issue–lead pairs, the frozen fixed model caught **1,094 of 2,505** fixed events and the rolling model caught **208 of 741** rolling events. Their warning precision was **13.2%** and **2.9%**, respectively. The two event definitions have different prevalence. On the common fixed labels, fixed had higher AP (**0.157 vs 0.125**). On the common rolling labels, rolling had a slight AP edge (**0.034 vs 0.030**). These are retrospective ranking results and do not establish operational warning skill.

## Evaluation scope

The full available 2026 cohort contains 85,725 pairs from nine cities, with outcomes through November 29. Each pair is a city, observation-date issue, and lead; the same observed day can be evaluated at several leads. The cohort with all 30 outcomes present contains 81,810 pairs. Both cohorts exclude unavailable outcomes and are reported separately. Metrics pool rows within each group. Dashes indicate undefined values. AP, ROC-AUC and Brier use scores; the other metrics and confusion counts use warnings. Accuracy is dominated by non-events when events are rare. Months and seasons use the target date.

The forecast and outcome definitions use both a local monthly maximum temperature at or above the 90th percentile and trailing 30-day rainfall at or below the 25th percentile. The fixed reference is 2000–2005 and the rolling reference is 2016–2025 for the 2026 issue dates. Climatology uses the joint event frequency from the corresponding city/month reference; persistence carries the issue-date event forward. The archive is an observation-date replay. It does not contain historical first-publication times. Saved calibration runs logged numerical backend warnings and an ignored solver option. No scores or thresholds were tuned in this analysis.

## Saved warnings and baseline comparison

The XGBoost rows use the frozen horizon-specific cutoffs. The baseline rows match the corresponding model's saved warning count at each lead as in the original evaluation. Baseline rows therefore have different warning workloads between the two reference groups. Score metrics do not depend on these warning counts.

| Reference | System | Warnings | Events | Accuracy | Balanced acc. | Precision | Recall | F1 | F2 | AP | ROC-AUC | Brier | TP | FP | FN | TN |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| fixed | XGBoost | 8264 | 2505 | 0.8999 | 0.6753 | 0.1324 | 0.4367 | 0.2032 | 0.2992 | 0.1572 | 0.8492 | 0.0274 | 1094 | 7170 | 1411 | 76050 |
| fixed | climatology | 8264 | 2505 | 0.8849 | 0.5433 | 0.0547 | 0.1804 | 0.0839 | 0.1236 | 0.0473 | 0.5561 | 0.0290 | 452 | 7812 | 2053 | 75408 |
| fixed | persistence | 8264 | 2505 | 0.8838 | 0.5332 | 0.0488 | 0.1609 | 0.0748 | 0.1102 | 0.0393 | 0.5445 | 0.0515 | 403 | 7861 | 2102 | 75359 |
| rolling | XGBoost | 7249 | 741 | 0.9116 | 0.5989 | 0.0287 | 0.2807 | 0.0521 | 0.1018 | 0.0340 | 0.7920 | 0.0105 | 208 | 7041 | 533 | 77943 |
| rolling | climatology | 7249 | 741 | 0.9083 | 0.5002 | 0.0087 | 0.0850 | 0.0158 | 0.0308 | 0.0104 | 0.4779 | 0.0108 | 63 | 7186 | 678 | 77798 |
| rolling | persistence | 7249 | 741 | 0.9087 | 0.5118 | 0.0110 | 0.1080 | 0.0200 | 0.0392 | 0.0099 | 0.5163 | 0.0174 | 80 | 7169 | 661 | 77815 |

At the saved workload, fixed XGBoost found 1,094 fixed events versus 452 for climatology and 403 for persistence. Rolling XGBoost found 208 rolling events versus 63 for climatology and 80 for persistence. The rolling model's lower Brier against its own event accompanies a much lower event rate. Cross-label Brier measures discrepancy against a different event, so it should not be read as calibration for that label.

## Identical alert budget and common labels

Each method receives the top 10% of available rows per lead, rounded down, yielding **8,559 alerts** per method. Probability ties use a deterministic city/issue hash. This is a retrospective workload comparison derived from existing scores. Saved warning decisions remain the basis for the case studies.

### All methods against the fixed event

| Reference | System | Warnings | Events | Accuracy | Balanced acc. | Precision | Recall | F1 | F2 | AP | ROC-AUC | Brier | TP | FP | FN | TN |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| fixed | XGBoost | 8559 | 2505 | 0.8974 | 0.6817 | 0.1325 | 0.4527 | 0.2050 | 0.3052 | 0.1572 | 0.8492 | 0.0274 | 1134 | 7425 | 1371 | 75795 |
| fixed | climatology | 8559 | 2505 | 0.8826 | 0.5514 | 0.0584 | 0.1996 | 0.0904 | 0.1346 | 0.0473 | 0.5561 | 0.0290 | 500 | 8059 | 2005 | 75161 |
| fixed | persistence | 8559 | 2505 | 0.8808 | 0.5351 | 0.0492 | 0.1681 | 0.0761 | 0.1133 | 0.0393 | 0.5445 | 0.0515 | 421 | 8138 | 2084 | 75082 |
| rolling | XGBoost | 8559 | 2505 | 0.8950 | 0.6610 | 0.1207 | 0.4124 | 0.1867 | 0.2780 | 0.1246 | 0.8247 | 0.0272 | 1033 | 7526 | 1472 | 75694 |
| rolling | climatology | 8559 | 2505 | 0.8841 | 0.5650 | 0.0661 | 0.2259 | 0.1023 | 0.1523 | 0.0502 | 0.5991 | 0.0288 | 566 | 7993 | 1939 | 75227 |
| rolling | persistence | 8559 | 2505 | 0.8770 | 0.5020 | 0.0304 | 0.1038 | 0.0470 | 0.0700 | 0.0326 | 0.5147 | 0.0365 | 260 | 8299 | 2245 | 74921 |

### All methods against the rolling event

| Reference | System | Warnings | Events | Accuracy | Balanced acc. | Precision | Recall | F1 | F2 | AP | ROC-AUC | Brier | TP | FP | FN | TN |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| fixed | XGBoost | 8559 | 741 | 0.8967 | 0.6014 | 0.0261 | 0.3009 | 0.0480 | 0.0968 | 0.0300 | 0.7875 | 0.0138 | 223 | 8336 | 518 | 76648 |
| fixed | climatology | 8559 | 741 | 0.8939 | 0.5184 | 0.0118 | 0.1363 | 0.0217 | 0.0438 | 0.0163 | 0.5232 | 0.0106 | 101 | 8458 | 640 | 76526 |
| fixed | persistence | 8559 | 741 | 0.8937 | 0.5129 | 0.0109 | 0.1255 | 0.0200 | 0.0404 | 0.0094 | 0.5187 | 0.0365 | 93 | 8466 | 648 | 76518 |
| rolling | XGBoost | 8559 | 741 | 0.8979 | 0.6355 | 0.0319 | 0.3684 | 0.0587 | 0.1185 | 0.0340 | 0.7920 | 0.0105 | 273 | 8286 | 468 | 76698 |
| rolling | climatology | 8559 | 741 | 0.8935 | 0.5068 | 0.0098 | 0.1134 | 0.0181 | 0.0364 | 0.0104 | 0.4779 | 0.0108 | 84 | 8475 | 657 | 76509 |
| rolling | persistence | 8559 | 741 | 0.8934 | 0.5061 | 0.0097 | 0.1120 | 0.0178 | 0.0360 | 0.0099 | 0.5163 | 0.0174 | 83 | 8476 | 658 | 76508 |

### Complete 30-day cohort at saved cutoffs

| Model reference | Observed label | Warnings | Events | Accuracy | Balanced acc. | Precision | Recall | F1 | F2 | AP | ROC-AUC | Brier | TP | FP | FN | TN |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| fixed | fixed | 8011 | 2359 | 0.8987 | 0.6772 | 0.1302 | 0.4421 | 0.2012 | 0.2989 | 0.1576 | 0.8499 | 0.0270 | 1043 | 6968 | 1316 | 72483 |
| fixed | rolling | 8011 | 741 | 0.8983 | 0.5977 | 0.0270 | 0.2915 | 0.0494 | 0.0984 | 0.0321 | 0.7853 | 0.0140 | 216 | 7795 | 525 | 73274 |
| rolling | fixed | 7207 | 2359 | 0.9041 | 0.6423 | 0.1193 | 0.3646 | 0.1798 | 0.2584 | 0.1263 | 0.8273 | 0.0268 | 860 | 6347 | 1499 | 73104 |
| rolling | rolling | 7207 | 741 | 0.9079 | 0.5972 | 0.0289 | 0.2807 | 0.0523 | 0.1023 | 0.0346 | 0.7891 | 0.0109 | 208 | 6999 | 533 | 74070 |

## Performance across all 30 horizons

The figures show all nine metrics, including classification metrics at the identical retrospective workload. Cross-label and own-label performance at the original saved policies remain available by lead in the archived-policy CSV.

![All 30 horizons on fixed labels](horizons_fixed_labels.png)

![All 30 horizons on rolling labels](horizons_rolling_labels.png)

## Cities, months and seasons

The tables show XGBoost against its own event definition. Recall uses the overall 10% per-lead workload, so alert counts may vary by city or season. The [complete stratified metrics](equal_budget_metrics.csv) include both label definitions, both baselines, all requested metrics, sample counts and confusion counts for every stratum. November is partial and December has no verified targets. DJF therefore covers January and February in this evaluation.

![AP by city, month and season](city_month_season.png)

### City

| City | Fixed events | Rolling events | Fixed AP | Rolling AP | Fixed recall | Rolling recall | Fixed brier | Rolling brier |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Aleppo | 60 | 0 | 0.0475 | — | 0.3167 | — | 0.0085 | 0.0020 |
| Damascus | 540 | 60 | 0.1327 | 0.0297 | 0.2500 | 0.3833 | 0.0527 | 0.0085 |
| Daraa | 600 | 240 | 0.2289 | 0.0536 | 0.5900 | 0.5208 | 0.0543 | 0.0276 |
| Deir ez-Zor | 0 | 0 | — | — | — | — | 0.0039 | 0.0025 |
| Hasakah | 0 | 0 | — | — | — | — | 0.0031 | 0.0023 |
| Homs | 330 | 150 | 0.1292 | 0.0901 | 0.3030 | 0.3467 | 0.0325 | 0.0159 |
| Latakia | 45 | 111 | 0.2652 | 0.0329 | 0.3778 | 0.0360 | 0.0056 | 0.0118 |
| Raqqa | 240 | 90 | 0.1291 | 0.0626 | 0.2917 | 0.3222 | 0.0244 | 0.0101 |
| Suwayda | 690 | 90 | 0.2383 | 0.0291 | 0.6362 | 0.4444 | 0.0612 | 0.0140 |
### Month

| Month | Fixed events | Rolling events | Fixed AP | Rolling AP | Fixed recall | Rolling recall | Fixed brier | Rolling brier |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 45 | 21 | 0.3539 | 0.1034 | 0.3778 | 0.0952 | 0.0088 | 0.0053 |
| 2 | 240 | 150 | 0.0763 | 0.0521 | 0.1458 | 0.2067 | 0.0312 | 0.0201 |
| 3 | 0 | 0 | — | — | — | — | 0.0022 | 0.0022 |
| 4 | 0 | 0 | — | — | — | — | 0.0005 | 0.0005 |
| 5 | 0 | 0 | — | — | — | — | 0.0049 | 0.0010 |
| 6 | 360 | 0 | 0.1667 | — | 0.4500 | — | 0.0399 | 0.0024 |
| 7 | 90 | 120 | 0.0572 | 0.0344 | 0.2889 | 0.3000 | 0.0134 | 0.0162 |
| 8 | 930 | 420 | 0.2121 | 0.0870 | 0.3710 | 0.4143 | 0.0948 | 0.0489 |
| 9 | 540 | 30 | 0.2747 | 0.0291 | 0.9148 | 1.0000 | 0.0573 | 0.0086 |
| 10 | 0 | 0 | — | — | — | — | 0.0047 | 0.0053 |
| 11 | 300 | 0 | 0.1415 | — | 0.1833 | — | 0.0356 | 0.0022 |
### Season

| Season | Fixed events | Rolling events | Fixed AP | Rolling AP | Fixed recall | Rolling recall | Fixed brier | Rolling brier |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| DJF | 285 | 171 | 0.0984 | 0.0484 | 0.1825 | 0.1930 | 0.0232 | 0.0148 |
| JJA | 1380 | 540 | 0.1734 | 0.0606 | 0.3862 | 0.3889 | 0.0494 | 0.0227 |
| MAM | 0 | 0 | — | — | — | — | 0.0025 | 0.0012 |
| SON | 840 | 30 | 0.2022 | 0.0139 | 0.6536 | 1.0000 | 0.0322 | 0.0054 |

## Presentation examples at a seven-day lead

All examples use the actual saved warning cutoff for that lead. Hits and misses were selected near the middle of the probability-ranked cases in their category for each model, and false alarms show the highest-probability incorrect warning. Counting each city and observed target date once, at least one lead warned for **86 of 88** fixed event days and **24 of 27** rolling event days. This any-lead measure gives repeated chances to warn and is distinct from per-forecast recall. The [unique observed event dates](observed_event_dates.csv) give the longest successful lead for each event when one exists. The weather columns show observed versus threshold maximum temperature and trailing rain. These are illustrative cases. The full [hit, miss, and false-alarm inventory](hits_misses_false_alarms.csv.gz) preserves each issue, lead and target date.

| Reference | Outcome | City | Issue | Target | Probability | Cutoff | Observed / threshold |
| --- | --- | --- | --- | --- | --- | --- | --- |
| fixed | Hit | Daraa | 2026-09-06 | 2026-09-13 | 0.2104 | 0.1608 | 36.05 / 35.78 °C, 0.00 / 0.00 mm |
| fixed | Miss | Daraa | 2026-07-28 | 2026-08-04 | 0.1220 | 0.1608 | 40.34 / 38.36 °C, 0.00 / 0.00 mm |
| fixed | False alarm | Daraa | 2026-09-02 | 2026-09-09 | 0.5254 | 0.1608 | 35.31 / 35.78 °C, 0.00 / 0.00 mm |
| rolling | Hit | Suwayda | 2026-07-28 | 2026-08-04 | 0.1791 | 0.1196 | 40.72 / 40.27 °C, 0.00 / 0.00 mm |
| rolling | Miss | Homs | 2026-07-28 | 2026-08-04 | 0.0957 | 0.1196 | 41.09 / 40.15 °C, 0.00 / 0.00 mm |
| rolling | False alarm | Daraa | 2026-09-02 | 2026-09-09 | 0.4684 | 0.1196 | 35.31 / 38.34 °C, 0.00 / 0.00 mm |

## Why there was no July compound event in Aleppo

July received only **0.32 mm** of daily rainfall in total, with **26 zero-rain days**. The surface soil wetness index fell from **0.32 to 0.19**. The event label contains neither daily rainfall alone nor soil wetness. It requires the 30-day rainfall and seasonal heat cutoffs to coincide on the same target date.

- July 29 and 30 reached **42.72 °C** and **43.31 °C**, above both heat cutoffs (**42.510 °C fixed**, **42.581 °C rolling**). Trailing rainfall was **0.32 mm** on both days, above both dry cutoffs (**0.050 mm fixed**, **0.130 mm rolling**).
- July 23 and 24 had the lowest trailing rainfall, **0.08 mm**. That passed the rolling dry cutoff on both days, while the maximum temperatures of **40.15 °C** and **39.04 °C** fell below the rolling heat cutoff. The fixed dry cutoff was never met during July.

![Aleppo July heat, rainfall and surface soil wetness](aleppo_july_conditions.png)

## Summer rainfall thresholds and agricultural relevance

“Near zero” here is a descriptive cutoff of **0.10 mm or less** of trailing 30-day rain. It is not a crop-stress criterion. Exact-zero cutoffs require a 30-day accumulated total of exactly zero. Across the 27 city–month cells per reference, near-zero thresholds are common. Even very small rain can exclude an otherwise hot day for those cells. Yet zero-cutoff cells still held documented compound events (32 fixed and 14 rolling, counting each city–target day once); a zero cutoff restricts the label without making it impossible.

| Reference | City-month cells | Exactly zero | ≤0.10 mm | Median mm | Maximum mm | Dry-pass city-days | Compound city-days |
| --- | --- | --- | --- | --- | --- | --- | --- |
| fixed | 27 | 13 | 21 | 0.0100 | 3.8000 | 366 | 46 |
| rolling | 27 | 14 | 18 | 0.0000 | 6.2050 | 401 | 18 |

| Reference | Target month | Zero / 9 | ≤0.10 mm / 9 | Median mm | Min mm | Max mm |
| --- | --- | --- | --- | --- | --- | --- |
| fixed | 6 | 0 | 3 | 0.3150 | 0.0100 | 3.8000 |
| fixed | 7 | 6 | 9 | 0.0000 | 0.0000 | 0.0500 |
| fixed | 8 | 7 | 9 | 0.0000 | 0.0000 | 0.0600 |
| rolling | 6 | 1 | 3 | 0.3200 | 0.0000 | 6.2050 |
| rolling | 7 | 7 | 7 | 0.0000 | 0.0000 | 0.9925 |
| rolling | 8 | 6 | 8 | 0.0000 | 0.0000 | 0.5575 |

![Summer dry cutoffs across nine cities](summer_rainfall_cutoffs.png)

This definition can omit hot, persistently dry conditions when a small gridded rain amount exceeds the historical percentile, or include hot zero-rain days without evidence of farm impacts. The archive has surface wetness, no crop response or root-zone observations for validation, and no irrigation or agronomic outcome data. The event can support a local seasonal climate indicator. Agricultural relevance remains unverified.

## Assumed publication delays

NASA POWER describes typical meteorological publication lag as 2–3 days. The historical analysis tests both lags for the two Aleppo launches. It keeps only strictly future targets from the observation-anchored 30-lead series and compares delayed and no-delay replays on the same remaining dates. Two days of lag leave 28 future targets and three leave 27. “Warning changes” counts either direction. Probabilities can change because the available weather is older and the same target is scored by a longer-lead model. This comparison does not reconstruct the actual publication history. [NASA POWER latency FAQ](https://power.larc.nasa.gov/docs/faqs/data/)

| Calendar launch | Lag days | Last observation | Common targets | Reference | No-delay warnings | Delayed warnings | Warning changes | Max probability shift |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 2026-06-30 | 2 | 2026-06-28 | 28 | fixed | 2 | 0 | 2 | 0.4001 |
| 2026-06-30 | 2 | 2026-06-28 | 28 | rolling | 0 | 1 | 1 | 0.0359 |
| 2026-06-30 | 3 | 2026-06-27 | 27 | fixed | 2 | 0 | 2 | 0.3963 |
| 2026-06-30 | 3 | 2026-06-27 | 27 | rolling | 0 | 0 | 0 | 0.0295 |
| 2026-07-01 | 2 | 2026-06-29 | 28 | fixed | 0 | 0 | 0 | 0.0777 |
| 2026-07-01 | 2 | 2026-06-29 | 28 | rolling | 0 | 1 | 1 | 0.0233 |
| 2026-07-01 | 3 | 2026-06-28 | 27 | fixed | 0 | 0 | 0 | 0.0308 |
| 2026-07-01 | 3 | 2026-06-28 | 27 | rolling | 0 | 1 | 1 | 0.0336 |

For June 30, both delay assumptions removed the two fixed warnings on shared targets. The two-day rolling replay added one warning on shared dates; the three-day replay added none. The no-delay rolling warning fell outside both shortened windows. For July 1, each lag added one rolling warning, while fixed stayed at zero. The largest fixed probability shift was 40.0 percentage points on the June 30 launch. There were no observed compound events on these common targets. The lag comparison therefore measures forecast coverage and warning sensitivity for the two launch dates. It supplies no estimate of the effect on event recall across the full nine-city archive.

## Reproducible outputs

- [Archived warning policies and stratified metrics](archived_policy_metrics.csv) · [Identical-budget metrics](equal_budget_metrics.csv) · [Complete-30-day cohort](complete_30_day_cohort_metrics.csv)
- [Examples for the final presentation](presentation_examples.csv) · [Complete hit, miss and false-alarm inventory](hits_misses_false_alarms.csv.gz)
- [Aleppo daily July analysis](aleppo_july_daily_diagnostics.csv) · [Summer rainfall thresholds and condition counts](summer_rainfall_thresholds.csv) · [Lag comparisons](aleppo_assumed_delay_comparison.csv)
- [Completed historical experiment](historical/REPORT.md) · [Verification](verification.json)

The analysis reads existing predictions, weather, event labels and cutoffs. The final presentation examples do not select a replacement model or production reference.
