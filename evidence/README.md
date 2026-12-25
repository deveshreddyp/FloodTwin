# Can storm timing explain a measured street peak?

[Run the field test](https://deveshreddyp.github.io/FloodTwin/evidence/) · [Results in mm](results.csv) · [Rain and peaks](storms.json) · [Event counts](counts.json)

## What we tested

A street sensor is a useful reality check precisely because it can disagree with a clean simulation. How much information does rainfall timing add beyond a storm total? Can the synthetic model beat a simple summary of the wettest hour? We compare peak estimates at **one** Brooklyn sensor on six storms outside the fit. We also check a different question across NYC sensors, whether the deepest event always lasts longest.

### 1. Estimate peak depth at Carroll St / 4th Ave

We adopt the nine storm windows and chronological split from [Mark Bauer’s FloodNet NYC Tutorials](https://github.com/mebauer/floodnet-nyc-tutorial/tree/e65121faa34622e116bc42a5a9243d0b3752269a), notebook 20. This is a retrospective evaluation. The split predates our model and none of the six later depths enter the fit. The data are public, were visible during development and are not blind or prospectively collected. We did not use Bauer’s SWMM results as labels or obtain these numbers by running SWMM.

- **Observations.** Take the maximum reported depth from FloodNet sensor BK-carroll-st-4th-av-0ery00 over the events grouped in each storm, in inches × 25.4. Storm 1 groups two events. The rest contain one each. No unpublished station series or inferred depths enter the labels.
- **Rain.** For each event start, floor to a UTC clock hour, step back two hours and take six hours. This fixed window spans all nine selected events. Each quarter-hour depth is the hourly NOAA MRMS gauge-corrected total times that quarter's fraction of radar-only rainfall. Split evenly for zero weights. We use the sensor's 1 km pixel. The comparison run spreads each hourly total evenly over four intervals. Totals are identical between runs up to rounding.
- **Transfer.** Run the original 5 m layout with existing streets, dry initial state, 100% inlet availability and 2 s steps. Use the largest sampled water depth anywhere on the synthetic grid as a proxy variable. The field sensor is at one point on a different, real catchment. This intentional mismatch makes a raw comparison difficult. A fitted multiplier can absorb some differences in scale but cannot correct missing physics, wrong geometry or location.
- **Fit.** Storms 1–3 (2021–22) set a single multiplier per input, b = Σ(xy) / Σ(x²), where y is measured peak depth. No intercept. Freeze b and use b × x on storms 4–9 (2023 and 2026). Inputs include the two simulated peaks, six-hour rain total, wettest 15-minute bin and wettest clock hour. The remaining baselines are the raw quarter-hour simulation and mean measured peak in the three training storms.
- **Score.** Compute absolute, squared and signed errors on the six later storms with equal weights. Signed error is estimate minus measurement. All columns in results.csv apart from ID, split and UTC start are in **mm**. The displayed site converts depth and errors to cm. The raw inputs q and h denote model peaks driven by quarter-hour and hourly rain respectively. est_ columns give the corresponding estimates. Results.js also records test MAE with each training storm left out in turn.

| Method | Mean absolute error (cm) | Root mean square error (cm) | Mean signed error (cm) |
|---|---:|---:|---:|
| Hourly model × 5.429 | 15.0 | 18.2 | −3.7 |
| Wettest hour × 15.118 | 15.9 | 20.5 | −5.7 |
| Quarter-hour model × 4.880 | 16.5 | 18.1 | +0.2 |
| Total rain × 6.684 | 20.3 | 24.9 | −17.7 |
| Wettest quarter × 36.051 | 21.4 | 23.3 | +4.9 |
| Training mean | 34.6 | 40.7 | +31.2 |
| Quarter-hour model, raw | 39.5 | 46.4 | −39.5 |

**The failure matters.** The unscaled model underestimated every held-out event. On 11 September 2023, even the adjusted quarter-hour run gave 44.7 cm versus 16.0 cm observed. The near-zero average signed error hides large misses in both directions. The hourly model's MAE advantage over the wettest hour alone is less than 1 cm. Averaging rain changes both timing and the fitted scale. These comparisons cannot isolate a causal benefit or support a claim that either input resolution is best.

**Selection and limits.** Only known flood windows are included. Window placement uses observed flood onset. These are retrospective comparisons conditional on flooding. They cannot estimate false alarms, missed floods or predictive skill in real time. Rain estimates have spatial and temporal uncertainty. Long gaps in observations are not dry events. We do not have local terrain, sewer connectivity or a surveyed sensor datum. No local measurements validate the displayed road footprints or the effects of either upgrade. An independent neighborhood and all storms including non-flood events would be needed next.

### 2. Compare depth and duration at a point

Start with 3,829 records from the same public snapshot (2020–26). Group by sensor identifier. For each threshold, keep only events with reported maximum depth at least the threshold and positive published duration above it. Enumerate unordered pairs within each sensor, excluding ties on either dimension. Count pairs where the event with greater maximum depth had shorter duration above the threshold. The stricter option requires absolute differences strictly greater than both 1 inch and 10 minutes.

At 4 inches there are 1,721 eligible events, 86,651 comparable pairs and 8,328 reversals across 69 of 121 sensors with comparisons. The stricter rule leaves 2,706 of 66,716 pairs across 43 of 104 sensors. These counts are descriptive. The same observation can appear in multiple pairs, heavily sampled sensors have more weight and the dataset includes more than one flood mechanism. There is no claim of 86,651 independent trials. A point's depth and duration are not equivalent to a modeled neighborhood's peak area and area-time.

## Reproduction

Run from the FloodTwin root. The Node check needs only the derived local files. To reproduce extraction first, supply a checkout of the exact upstream revision including data files. Python 3.11+ and PyArrow are required for extraction. The original CSV includes event profiles which are unused by this analysis.

```sh
git clone https://github.com/mebauer/floodnet-nyc-tutorial.git ../floodnet-nyc-tutorial
git -C ../floodnet-nyc-tutorial checkout e65121faa34622e116bc42a5a9243d0b3752269a
python -m pip install pyarrow
python evidence/prepare.py ../floodnet-nyc-tutorial
git diff --exit-code -- evidence/storms.json evidence/counts.json
node evidence/check.js --check
```

## Data attribution and reuse

- [FloodNet NYC](https://github.com/floodnet-nyc/floodnet-data) via [NYC Open Data, aq7i-eu5q](https://data.cityofnewyork.us/d/aq7i-eu5q). The included FloodNet-derived data, transformed into converted storm maxima, counts, combined results and score tables for this student project, are shared under [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/). Retain attribution, note changes, share alike and use noncommercially. We make no claim of endorsement or warranty.
- [NOAA MRMS](https://registry.opendata.aws/noaa-mrms-pds/), hourly MultiSensor_QPE_01H_Pass2 and RadarOnly_QPE_15M estimates preassembled by Mark Bauer. Units converted, rebinned and windowed for this comparison.
- [Mark Bauer, FloodNet NYC Tutorials](https://github.com/mebauer/floodnet-nyc-tutorial/tree/e65121faa34622e116bc42a5a9243d0b3752269a/data) provided data/flood-events.csv, data/swmm/carroll-st-storms.csv and data/rainfall/carroll-st-radar.parquet. The event split and hourly disaggregation follow the tutorial. [Upstream license](BAUER-LICENSE.txt) for tutorial material. Data retain their publishers’ terms. FloodTwin's solver, model comparison, pair counts and interactive display are separate work.
