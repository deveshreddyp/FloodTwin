# FloodTwin · Same rain. Different flood.

[Run the experiment](https://deveshreddyp.github.io/FloodTwin/) · [See the ranking flip](https://deveshreddyp.github.io/FloodTwin/?mode=plan&plan=duel&duration=60&cut=2) · [Model](MODEL.md) · [120 results](experiments/sweep.csv) · [Python cross-check](verification/README.md)

**If you only looked at minute 90, you would pick the wrong storm.** On a synthetic street grid, 24 mm in 15 minutes covers 5,775 m² of road at peak, compared with 2,325 m² for the same rain spread over an hour. At minute 90 the first storm has cleared the 5 cm threshold everywhere on the roads. The second still covers 475 m².

![FloodTwin comparing the road footprints at minutes 14 and 47](assets/experiment.jpg)

## Try three tests

1. **Look for lag.** Compare the individual peaks, then scrub both maps to minute 26. The short storm's deepest cell peaks 12 minutes after the widest road footprint. Tap a cell to see its depth on both maps.
2. **Change the objective.** Run the counterexample at 2 cm. Rain gardens have the smaller peak by two cells. Enlarged inlets reduce accumulated exposure by 10.6% relative to gardens. The preferred design changes with the metric in [five of 30 comparisons](experiments/RESULTS.md).
3. **Try to break it.** Block every drain, change the reporting threshold, export the minute data and run the 1-second check. The CSV contains both cases and all water-budget terms. A threshold crossing is a reporting convention with no safety meaning.

## Origin and scope

[Davis et al. (2022), Fig. 4C](https://doi.org/10.3389/feart.2022.883842) report a 24 mm, 15-minute sensor maximum in Bengaluru. Only that published magnitude and duration are used. The two triangular storms, the 240 × 180 m neighbourhood, the inlet and soil parameters and all depth maps are synthetic. No underlying station series was used. Results are for teaching and hypothesis testing. Forecasting or engineering design requires surveyed terrain, drainage data, calibration and independent validation.

[Model notes](MODEL.md) document the conservative surface-storage scheme, boundary conditions, roof routing, assumptions and timestep tests. [Reference calculations](verification/README.md) independently reconstruct the geometry from land cover and reproduce all 182 baseline road areas. The solvers share the model assumptions. Numerical agreement cannot establish field accuracy.

## Reproduce offline

Open `index.html` directly or serve this directory with `python -m http.server 8000`. The browser needs no dependencies, accounts, keys or network access for the simulation.

```sh
node --test tests/engine.test.js
node experiments/sweep.js --check
node experiments/matrix.js --check
node experiments/sweep.js --refine
python -m pip install numpy playwright
python verification/reference.py
python -m playwright install chromium
python tests/browser.py
```

Use a current Node.js release and Python 3. Run `node experiments/sweep.js` then `node experiments/matrix.js` to regenerate the results and the interactive ranking index. The maps are computed on demand. Only the scenario selector uses precomputed rankings.

## Credits and disclosure

Solo entry for the Computational Science Challenge by Pusalapati Devesh Reddy, CMR Institute of Technology, Bengaluru. Built during the event. OpenAI ChatGPT and Codex agents helped design the experiment, generated the implementation, tests, graphics and documentation, executed verification and prepared the submission. JavaScript computes all results deterministically. The Python reference uses NumPy. Browser tests use Playwright. No generated predictions or private data are used.
