# What happens when the same rain falls three times?

**A stress test for the constant-loss assumption.** Physical rainfall experiments at Laacher See, Germany, measured 15.09, 21.50 and 22.68 mm of mean runoff from successive nominally equal pulses on forest roads. A single fitted loss rate misses how the response changes over the sequence. A model that knows each pulse's position in the sequence reduces mean absolute error from 3.41 to 2.01 mm on held-out plots.

These observations are **runoff volumes per unit area**, expressed in mm. They measure what left small forest-road plots. They cannot establish the depth of standing water on a paved urban street. The browser simulation retains its original, explicitly hypothetical parameters.

## Data and reuse

[Julian J. Zemke (2016), *Runoff and Soil Erosion Assessment on Forest Roads Using a Small Scale Rainfall Simulator*, Hydrology 3(3), 25](https://doi.org/10.3390/hydrology3030025). Data © 2016 Julian J. Zemke, reused under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

- [Tables 2–4](https://www.mdpi.com/2306-5338/3/3/25) provide the rainfall setting, plot classifications and measured runoff. The [transcription](observations.csv) includes every fortified (graveled) and unfortified (graded) road plot, rows 1–8. Skid trails and undisturbed soils are outside the road comparison. Surface labels were shortened. The numeric values in L/m² equal mm of runoff.
- A portable simulator applied three 30-minute pulses at a nominal 45 mm/h with 5-minute gaps to each 0.64 m² plot. A collector measured outflow. Nominal input per pulse was 22.50 mm. The study discusses possible rainfall variation of about 10% and release of water stored on the plot. Eight observed pulse totals exceed the nominal input. Every measurement is retained as published.
- There are eight plots from one catchment. The repeated pulses give 24 observations, with dependence within each plot. This retrospective analysis followed inspection of the published table.

## Connecting the assumption to a test

FloodTwin limits uptake to the lesser of available water and a constant rate times elapsed time. For a uniformly wetted, isolated surface with immediate export of excess, the corresponding one-pulse water budget is

    predicted runoff (mm) = max(0, input (mm) − effective loss (mm/h) × 0.5 h)

This simplified test removes lateral routing, roof run-on, inlets and retained surface water. The **effective loss** absorbs all omitted processes and measurement effects. It is not an independently observed soil infiltration rate. The test compares three separate plot-level estimators. It does not run the street solver.

1. **Sealed.** Set the loss to zero. This gives an upper bound under the simplified nominal budget.
2. **Constant.** Fit one nonnegative loss across all training observations.
3. **Pulse-specific.** Fit one nonnegative loss for each of the three pulse positions. The model needs only the event number at prediction time. Pulse order is a proxy for changing conditions, with no explicit soil dynamics.

Fit by least squares. For equal input and duration, the constrained prediction is the training mean runoff clipped to [0, input]. The corresponding loss is twice the difference between nominal input and that prediction. The clipping applies only to predictions. For each of eight folds, remove one entire plot, train on the other seven and predict all three pulses of the omitted plot. No held-out runoff enters the fit. The global means at the top describe the observations and are never used as held-out predictions.

## Results

[All 24 held-out predictions](predictions.csv). Each score pools all 24 pulse errors. Bias is prediction minus observation. Values are in mm.

| Estimator | MAE | RMSE | Bias |
|---|---:|---:|---:|
| Sealed | 3.28 | 4.92 | +2.74 |
| Constant | 3.41 | 4.19 | 0.00 |
| Pulse-specific | 2.01 | 2.67 | −0.06 |

The pulse-specific estimator beat the constant fit in mean absolute error on seven of eight plots. Plot 6 favored the constant fit by 0.04 mm. Even the sealed assumption beats the least-squares constant fit on MAE, though it fares worse on RMSE.

### Can another fitting choice explain the result?

Each row repeats the analysis with one change. All scores below are mean absolute errors in mm.

| Change | Sealed | Constant | Pulse-specific |
|---|---:|---:|---:|
| Fit by median, minimizing training absolute error | 3.28 | 3.18 | 1.83 |
| Nominal input −10% (20.25 mm) | 3.20 | 3.41 | 2.60 |
| Nominal input +10% (24.75 mm) | 4.99 | 3.41 | 2.04 |
| Leave out one road surface class at a time | 3.28 | 3.60 | 2.42 |

The pulse-specific fit retains the lowest MAE in these checks, although the small sample and common rain sequence limit generalization. Input shifts are sensitivity tests, not confidence bounds. A next experiment would vary the pauses and measure soil moisture within each sequence. This would help distinguish antecedent wetness from other changes with time. None of these fitted rates is transferred to the urban grid.

## Reproduce

From the repository root, run `node verification/bench/field.js --check`. This checks all out-of-fold values against the bundled file and prints errors for each sensitivity test. Omit `--check` to regenerate the prediction CSV. The check runs offline with Node.js alone.
