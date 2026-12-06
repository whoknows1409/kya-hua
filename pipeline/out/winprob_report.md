# Win-probability model report

Train: matches before 2023-07-01 (4584). Test: matches on or after it (2762).

## First innings

Chosen: **logistic, degree 2, with par**

| Model | Log loss | Brier | AUC |
|---|---|---|---|
| baseline (always predict the average) | 0.6928 | 0.2498 | 0.5 |
| logistic, no conditions (par fixed at 160) | 0.6036 | 0.2093 | 0.7299 |
| logistic, degree 2, with par | 0.582 | 0.2001 | 0.7567 |
| logistic, degree 3, with par | 0.5814 | 0.2001 | 0.7569 |
| gradient boosting (reference, not exported) | 0.6088 | 0.2111 | 0.7263 |

Calibration on the test set (predicted vs actual win rate):

| Bin | Balls | Predicted | Actual |
|---|---|---|---|
| 0.0-0.1 | 13245 | 0.055 | 0.033 |
| 0.1-0.2 | 20657 | 0.153 | 0.13 |
| 0.2-0.3 | 28933 | 0.253 | 0.221 |
| 0.3-0.4 | 41955 | 0.354 | 0.319 |
| 0.4-0.5 | 65455 | 0.458 | 0.432 |
| 0.5-0.6 | 64953 | 0.547 | 0.544 |
| 0.6-0.7 | 48904 | 0.647 | 0.671 |
| 0.7-0.8 | 33882 | 0.746 | 0.754 |
| 0.8-0.9 | 19293 | 0.844 | 0.872 |
| 0.9-1.0 | 3588 | 0.919 | 0.984 |

## Chase

Chosen: **logistic, degree 2, with par**

| Model | Log loss | Brier | AUC |
|---|---|---|---|
| baseline (always predict the average) | 0.6926 | 0.2497 | 0.5 |
| logistic, no conditions (par fixed at 160) | 0.3747 | 0.1231 | 0.9093 |
| logistic, degree 2, with par | 0.3465 | 0.1123 | 0.924 |
| logistic, degree 3, with par | 0.3463 | 0.1123 | 0.924 |
| gradient boosting (reference, not exported) | 0.3659 | 0.1191 | 0.9149 |

Calibration on the test set (predicted vs actual win rate):

| Bin | Balls | Predicted | Actual |
|---|---|---|---|
| 0.0-0.1 | 72321 | 0.03 | 0.025 |
| 0.1-0.2 | 28614 | 0.148 | 0.159 |
| 0.2-0.3 | 24134 | 0.25 | 0.256 |
| 0.3-0.4 | 20330 | 0.349 | 0.371 |
| 0.4-0.5 | 18874 | 0.45 | 0.475 |
| 0.5-0.6 | 17713 | 0.55 | 0.58 |
| 0.6-0.7 | 17246 | 0.651 | 0.695 |
| 0.7-0.8 | 18180 | 0.75 | 0.798 |
| 0.8-0.9 | 20637 | 0.852 | 0.883 |
| 0.9-1.0 | 61587 | 0.974 | 0.983 |

Monotonicity check: more runs needed raises the chaser's chance in 0.002% of grid steps.
