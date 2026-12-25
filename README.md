# FloodTwin · Same rain. Different flood.

[Run the lab](https://deveshreddyp.github.io/FloodTwin/) · [45 s interactive tour](https://deveshreddyp.github.io/FloodTwin/?tour=1) · [50 s video](https://deveshreddyp.github.io/FloodTwin/assets/FloodTwin.mp4) · [Measured storm test](https://deveshreddyp.github.io/FloodTwin/evidence/) · [Equations](MODEL.md)

**If you only looked at minute 90, you would pick the wrong storm.** On a synthetic street grid, 24 mm in 15 minutes covers 5,775 m² of road at peak, compared with 2,325 m² for the same rain spread over an hour. At minute 90 the first storm has cleared the 5 cm threshold everywhere on the roads. The second still covers 475 m².

![FloodTwin comparing the road footprints at minutes 14 and 47](assets/experiment.jpg)

## What stands up to testing?

| Question | Result | Check |
|---|---|---|
| Does the short storm have the larger peak? | 2.48× on the 5 m grid and 2.35× at 2.5 m. At each resolution, 59 of 60 matched cases have both a higher peak and greater exposure. One ties at zero. | [240 results](verification/grid/results.csv) |
| Can we pick an upgrade confidently? | Four of 30 comparisons change a ranking with grid width. In the original 2 cm example, the smaller peak switches from gardens to larger inlets. | [Spatial sensitivity](verification/grid/README.md) |
| How well does this transfer to a sensor? | Unscaled, the model missed all six later peaks on the low side. Mean absolute error was 39.5 cm. One fitted multiplier reduced that to 16.5 cm. The wettest hour alone with its own fit scored 15.9 cm. | [Seven methods, nine storms](evidence/README.md) |
| Can peak depth alone capture duration? | In 8,328 of 86,651 comparable same-sensor pairs, the deeper event spent less time above 4 inches. Events recur in multiple pairs. | [Measured event rankings](evidence/counts.json) |
| Could the constant-loss approximation matter? | In a separate test on 24 measured forest-road runoff totals, an effective loss depending on pulse order reduced error from 3.41 to 2.01 mm on held-out plots. | [Scope and caveats](verification/bench/README.md) |

## Try three tests

1. **Look for lag.** Compare the individual peaks, then scrub both maps to minute 26. The short storm's deepest cell peaks 12 minutes after the widest road footprint. Tap a cell to see its depth on both maps.
2. **Change the objective.** Run the counterexample at 2 cm. Rain gardens have the smaller peak by two cells. Enlarged inlets reduce accumulated exposure by 10.6% relative to gardens. On the 5 m grid the preferred design changes with the metric in [five of 30 comparisons](experiments/RESULTS.md). Open Grid check to see which rankings change when the cells get smaller.
3. **Try to break it.** Block every drain, change the reporting threshold, export the minute data and run the 1-second check. The CSV contains both cases and all water-budget terms. A threshold crossing is a reporting convention with no safety meaning.

## Origin and scope

[Davis et al. (2022), Fig. 4C](https://doi.org/10.3389/feart.2022.883842) report a 24 mm, 15-minute sensor maximum in Bengaluru. The controlled experiment uses only that published magnitude and duration. The two triangular storms, the 240 × 180 m neighbourhood, the inlet and soil parameters and all depth maps are synthetic. A separate [field comparison](evidence/README.md) uses actual FloodNet sensor peaks and NOAA radar for Brooklyn, with the storm split and processed rain data from Mark Bauer. It does not validate the synthetic map for either city. Results are for teaching and hypothesis testing. Forecasting or engineering design requires surveyed terrain, drainage data, calibration and independent validation.

[Model notes](MODEL.md) document the conservative surface-storage scheme, boundary conditions, roof routing, assumptions and timestep tests. [Reference calculations](verification/README.md) independently reconstruct the geometry from land cover and reproduce all 182 baseline road areas. The solvers share the model assumptions. Numerical agreement cannot establish field accuracy.

## Reproduce offline

Open `index.html` directly or serve this directory with `python -m http.server 8000`. The browser needs no dependencies, accounts, keys or network access for the simulation.

```sh
node --test tests/engine.test.js
node experiments/sweep.js --check
node experiments/matrix.js --check
node experiments/sweep.js --refine
node verification/grid/grid.js --check
node verification/bench/field.js --check
node evidence/check.js --check
python -m pip install numpy playwright
python verification/reference.py
python -m playwright install chromium
python tests/browser.py
python tests/evidence.py
```

Use a current Node.js release and Python 3. Run `node experiments/sweep.js` then `node experiments/matrix.js` to regenerate the results and the interactive ranking index. The maps are computed on demand. The selector, refinement table and field results load checked outputs. The field page can rerun any of the six test storms locally. The 50-second recording shows the running application and has no audio.

## Credits and disclosure

Solo entry for the Computational Science Challenge by Pusalapati Devesh Reddy, CMR Institute of Technology, Bengaluru. Built during the event. OpenAI ChatGPT and Codex agents helped design the experiment, generated the implementation, tests, graphics and documentation, executed verification and prepared the submission. JavaScript computes all results deterministically. The Python reference uses NumPy. Browser tests use Playwright. No generated predictions or private data are used.

The [field data credits and reuse terms](evidence/README.md#data-attribution-and-reuse) cover adapted FloodNet observations and derived data under [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/), including the field charts shown in the walkthrough. [Zemke (2016)](https://doi.org/10.3390/hydrology3030025) supplied the separate forest-road observations under CC BY 4.0.
