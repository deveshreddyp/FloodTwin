# FloodTwin model notes

## A controlled comparison

If two storms deliver the same water volume, how much does concentrating that water in time change the peak area of submerged roads? Does added drainage still help when inlets are partly obstructed?

[Davis, Pentakota, Saptarishy and Mujumdar (2022), Fig. 4C and accompanying text](https://doi.org/10.3389/feart.2022.883842) report a maximum observed 15-minute rainfall of 24 mm during a Bengaluru event. That single number motivates the first experiment. The spatially uniform triangle, longer comparison storm, landscape, and drainage parameters are synthetic. The experiment makes no estimate for an actual Bengaluru street.

Each case starts dry and runs to minute 90. The input is 0.024 m × 43,200 m² = **1,036.8 m³**. Normal inlet availability is 100%. The time step is 2 seconds.

| Storm | Plan | Highest depth (mm) | Minute of highest depth | Peak road area ≥50 mm (m²) | Water left at 90 min (m³) |
|---|---|---:|---:|---:|---:|
| 15 min × 96 mm/h | Baseline | 107.19 | 26 | 5,775 | 99.13 |
| 15 min × 96 mm/h | Gardens | 97.18 | 24 | 4,825 | 45.11 |
| 15 min × 96 mm/h | Expanded inlets | 85.42 | 20 | 3,625 | 0.26 |
| 15 min × 96 mm/h | Both | 76.99 | 20 | 3,175 | 0.26 |
| 60 min × 24 mm/h | Baseline | 80.13 | 52 | 2,325 | 107.88 |
| 60 min × 24 mm/h | Both | 45.69 | 46 | 0 | 0.29 |

**What changed?** The short storm produced 2.48 times the peak road area over the threshold. Yet at minute 90 it left slightly less water than the longer storm. The short storm ended 45 minutes earlier, giving the water more time to drain and infiltrate. Looking only at the end of a storm can hide its earlier impact.

**Where did the water go?** The short baseline storm left 99.13 m³ in surface storage, sent 851.85 m³ through inlets and lost 85.82 m³ to infiltration by minute 90. In the combined plan 0.26 m³ remained, 842.06 m³ drained and 194.47 m³ infiltrated. The combined design can drain a smaller cumulative volume because gardens intercept some water before it reaches inlets.

**When did it peak?** For the short baseline storm the largest road footprint first occurred at minute 14, while the deepest cell peaked at minute 26. Water continued moving toward the lowest ground after rainfall ended. Every reported maximum uses one-minute samples. Each metric gets its own maximum. The 50 mm benchmark is an illustrative reporting threshold. It has no safety interpretation. A zero footprint means every sampled road depth stayed below that threshold.

## What the solver does

This is a reduced surface-storage model inspired by the broad class of [grid-based urban inundation models](https://doi.org/10.5194/nhess-15-381-2015). Its exchange rule and implementation are specific to this project. It does not implement the study's model or a full shallow-water solver.

### Geometry and parameters

The fixed synthetic neighborhood is 240 m × 180 m. Each of 48 × 36 cells has side length Δx = 5 m and area A = 25 m². Boundary faces are closed. No runoff leaves the domain except through designated inlets or local infiltration. The ground is a smooth bowl with a street cut. At integer column x and row y, set u = (x − 24)/24 and v = (y − 20)/20. Elevation in metres is

$$
z = 0.035 + 0.27u^2 + 0.23v^2 + 0.08uv - 0.035\,\mathbf{1}_{\text{road}}.
$$

| Cell type | Baseline cells | Infiltration capacity (mm/h) | Exchange diffusivity (m²/s) |
|---|---:|---:|---:|
| Grass | 562 | 12 | 1.1 |
| Street | 539 | 0 | 2.6 |
| Roof | 534 | 0 | Excluded from surface exchange |
| Paving | 93 | 2 | 1.8 |
| Rain garden | 0 | 85 | 0.7 |

The garden plan converts 216 grass cells (5,400 m²) along block edges. It changes infiltration and exchange rates together, with no change to elevation. Inlet expansion doubles each of nine inlets from 40 to 80 L/s. The availability percentage multiplies that capacity. Hybrid combines these changes. All parameter values are explicit design assumptions, selected to expose the competing pathways in this small domain.

### 1. Rain and interception

For average intensity R in mm/h, duration T in seconds, and step midpoint t in [0,T], the intensity is

$$
r(t) = 4 R \min(t/T,1-t/T).
$$

It is zero outside that interval. The triangle peaks at twice the specified mean. For the short storm, 96 mm/h is the 15-minute mean. Its instantaneous peak of 192 mm/h is an assumed shape, not a measured peak. Multiplying by Δt / 3,600,000 converts intensity to metres per step. Whole-minute storm durations and the allowed time steps put the peak on a step boundary, so midpoint integration is exact for this piecewise-linear function up to floating-point error.

Twenty roof footprints block surface exchange. Each roof cell contributes half its rain to the ground just above its roof column and half just below. This simplified downspout rule conserves rainfall over the full catchment. The exposed ground cells receive direct rain as well.

### 2. Infiltration and inlets

After rain, remove at most the locally available water at the specified constant infiltration rate. Then each inlet removes the smaller of its stored water volume and its available capacity times Δt. Water moves into inlet cells by surface exchange, so dry inlets cannot collect water from distant streets instantaneously.

### 3. Surface exchange

Let h denote the post-sink water depth, and η = z + h the water level. For each open face between horizontal or vertical neighbors i and j, compute the head difference g = ηᵢ − ηⱼ. D is the harmonic mean of the two cells' exchange diffusivities. The signed depth shifted from i to j during the step is

$$
q_{ij} = \frac{D\,\Delta t}{\Delta x^2}\max(-h_j,\min(h_i,g)).
$$

The clipped head prevents a high, dry cell from donating water. Multiply q by A to obtain transferred volume. All faces see the same snapshot. The solver accumulates −q at i and +q at j before updating either depth. The equal-and-opposite changes sum to zero. This diffusion approximation models redistribution down a water-level gradient. It omits momentum, waves and pipe pressure.

The largest fraction a cell can lose through one face is D Δt / Δx². At the default step the four-face bound is 4 × 2.6 × 2 / 25 = 0.832. Even if every face flows outward at the limit, the outgoing volume is below the donor's initial store. The solver therefore needs no post-routing depth clamp to hide mass loss.

### 4. Budget and reporting

At each minute the solver records depth per cell and a cumulative water balance in m³.

$$
\epsilon = V_{\text{rain}} - V_{\text{infiltrated}} - V_{\text{inlets}} - A\sum_i h_i
$$

The simulation starts with zero storage. Total flooded area counts cells at or above 0.05 m at a given sample. The road metric counts only street cells in that set. An area is a simultaneous footprint, not the union of all locations that flooded during a run.

## Verification and sensitivity

From the project root, use Node 20+ with no npm dependencies.

```sh
node --test tests/engine.test.js
REPORT=1 node --test tests/engine.test.js
```

The suite tests triangular rainfall integration, roof weights, adjacency, nonnegative transfers, stationary water, dry and blocked cases, mass closure, reproducibility, input checks, analytical decay and step refinement.

**Analytical test.** Two flat cells with diffusivity D and no sources start at 0.3 and 0.1 m. Let κ = D/Δx². The mean stays at 0.2 m, while the difference decays with rate 2κ. The deeper cell therefore follows 0.2 + 0.1 exp(−2κt) m. After n explicit steps its exact discrete counterpart is 0.2 + 0.1 (1 − 2κΔt)ⁿ m. The test requires agreement with the discrete expression to 10⁻¹³ m and decreasing error against the continuous expression at 10 s as Δt is halved twice.

**Step sensitivity.** Peak depth in millimetres, sampled once per minute throughout each run.

| Storm and plan | 2 s | 1 s | 0.5 s |
|---|---:|---:|---:|
| 15 min baseline | 107.1895 | 107.1639 | 107.1511 |
| 15 min hybrid | 76.9895 | 76.9613 | 76.9472 |
| 60 min baseline | 80.1289 | 80.1242 | 80.1218 |
| 60 min hybrid | 45.6850 | 45.6823 | 45.6809 |

Quartering the step changed peak depth by less than 0.043 mm for these four cases. Road peak areas stayed fixed, while peak total footprints differed by up to one 25 m² cell. This tests temporal discretization for specific inputs. This check alone does not assess parameter or spatial uncertainty. See the [grid refinement study](verification/grid/README.md) and [measured peak comparison](evidence/README.md) for separate tests.

**Sensitivity to inlet availability.** The 15-minute trial shows why the relative benefits depend on assumptions. With 25% capacity remaining, either intervention alone yields the same peak road area. With every inlet blocked, doubling nominal capacity changes nothing.

| Inlet availability | Baseline (m²) | Gardens (m²) | Expanded inlets (m²) | Both (m²) |
|---|---:|---:|---:|---:|
| 0% | 7,700 | 7,275 | 7,700 | 7,275 |
| 25% | 7,275 | 6,800 | 6,800 | 6,200 |
| 50% | 6,800 | 6,200 | 5,775 | 4,825 |
| 75% | 6,275 | 5,575 | 4,450 | 3,775 |
| 100% | 5,775 | 4,825 | 3,625 | 3,175 |

Reproduce the availability sweep in Node.

```js
const engine = require('./engine.js')
for (const drain of [0, 25, 50, 75, 100]) {
  const areas = engine.plans.map(plan => engine.run({
    rain: 96, duration: 15, tail: 75, drain, plan
  }).summary.peakRoadArea)
  console.log(drain, areas)
}
```

## Limits and next experiment

Constant soil capacity ignores saturation. The 5 m grid smooths out curbs and sub-cell flow paths. There is no external watershed, sewer backflow, moving traffic or spatial rainfall variation. The synthetic map has no site-specific calibration. The [Brooklyn test](evidence/README.md) fits a separate multiplier to a measured point series without changing any street parameters. The model supports a controlled comparison of hypothetical designs only. It cannot certify drainage capacity, road safety or a real flood forecast.

A field study would require surveyed terrain, mapped inlet capacities, event rainfall time series and measured water depths. Calibrate on one group of storms, then evaluate separate events using peak-depth error, peak timing error and overlap of observed and modeled footprints. Report spatial resolution sensitivity alongside those results.
