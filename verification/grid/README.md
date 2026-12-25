# What changes when we halve the cell width?

The short storm still produces a much larger peak flooded road area. A close decision between rain gardens and enlarged inlets changes when the same ground is divided into smaller cells.

## The 5 cm baseline result

The study area, rainfall volume and 100% inlet availability stay fixed. Both meshes use a **0.5 second step** to isolate spatial sensitivity. The browser’s main replay uses 2 seconds.

| Cell width | 15 min peak | 60 min peak | Ratio | 15 min exposure | 60 min exposure |
|---|---:|---:|---:|---:|---:|
| 5 m | 5,775 m² | 2,325 m² | 2.48× | 202,050 | 103,250 |
| 2.5 m | 5,781.25 m² | 2,456.25 m² | 2.35× | 200,025 | 117,334.375 |

Exposure is the 90-minute trapezoidal integral of road area at or above the threshold, in m²·min. All peaks use minute samples.

## A fragile design ranking

In the hour-long storm with 100% inlet availability and a 2 cm threshold, the two original designs differ by just two road cells at peak.

| Cell width | Garden peak (m²) | Inlet peak (m²) | Garden exposure | Inlet exposure |
|---|---:|---:|---:|---:|
| 5 m | 3,025 | 3,075 | 147,362.5 | 131,750 |
| 2.5 m | 3,225 | 3,181.25 | 164,468.75 | 139,456.25 |
| 2.5 m, pooled to 5 m | 3,200 | 3,125 | 163,625 | 137,975 |

Rain gardens have the smaller peak on the coarse grid. Larger inlets have the smaller peak on the fine grid and lower exposure on both. Averaging the four fine depths over each original road cell **before** thresholding also gives larger inlets the smaller peak. Different reporting cell areas alone cannot explain this change.

## Full sweep

We ran 40 combinations of duration, availability and design on each mesh. Three depth cutoffs give 240 rows. Each row shares a trajectory with two other cutoffs. These counts describe this parameter grid only.

- **Storm duration.** On each mesh, the 15-minute burst has higher peak and exposure in 59 of 60 matched comparisons. Both metrics tie at zero when the two upgrades operate at full availability and the threshold is 8 cm.
- **Design.** Peak and exposure favor different designs in five of 30 comparisons on the coarse grid and four on the fine grid. Three disagreements persist. Two disappear. One appears. Pooling the fine results to the original 5 m footprint leaves just the three persistent disagreements.
- **Sensitivity.** In 26 of 30 matched cases, the preferred design for each metric stays the same on both meshes. The four remaining cases include one where **both** preferences switch. At 60 minutes, 50% availability and 8 cm, enlarged inlets have the smaller peak on the 5 m grid (100 vs 125 m²) and gardens have the smaller peak at 2.5 m (837.5 vs 950 m²). The coarse-grid maxima are barely above 8 cm. A small increase in depth brings many cells across the threshold.

In this table, “split” means gardens have the smaller peak while inlets have lower exposure. Otherwise the listed design has both smaller peak and lower exposure.

| Duration | Availability | Cutoff | 5 m | 2.5 m | Pooled |
|---|---:|---:|---|---|---|
| 15 min | 25% | 2 cm | Split | Split | Split |
| 15 min | 25% | 5 cm | Inlets | Split | Inlets |
| 15 min | 25% | 8 cm | Split | Split | Split |
| 60 min | 50% | 5 cm | Split | Split | Split |
| 60 min | 50% | 8 cm | Inlets | Gardens | Gardens |
| 60 min | 75% | 2 cm | Split | Inlets | Inlets |
| 60 min | 100% | 2 cm | Split | Inlets | Inlets |

## What stayed fixed

- The 240 × 180 m footprint goes from 48 × 36 to 96 × 72. Each parent cell splits into four children of equal area. Streets, roofs, infiltration zones and the 5 m roof drip strips retain their footprints. Each child inherits its parent's land class and rainfall weight.
- The bowl elevation is evaluated at the new cell centres using the [same equation](../../MODEL.md) and road cut. The finer mesh gains no additional surveyed features.
- Each inlet retains its 25 m² footprint. Its capacity is shared equally across its four subcells. A dry subcell cannot lend unused capacity to a wetter one. This local clipping can change total removal.
- The same surface transfer operator uses the same diffusivities. The largest four-face stability bound is 0.832 at 2.5 m. The shorter exchange distances and the clipping of donor depths can change wetting fronts.
- Every run starts dry, receives 1,036.8 m³ and ends at minute 90. Checks cover conservation within 10⁻⁷ m³ at sampled minutes, nonnegativity, class areas and forcing weights. At 5 m the generalized solver also checks every positive-minute depth against the original engine with the same step.

Two meshes test sensitivity. They cannot establish convergence, estimate the true field error or justify choosing one design for a real street.

## Reproduce

Run from the project root with Node.js 20+.

```sh
node verification/grid/grid.js --check
```

Omit `--check` to regenerate [results.csv](results.csv) and the compact browser table [results.js](results.js). The script uses four workers by default. Set `GRID_WORKERS=1` for a sequential run. Empty first-peak times mean the road threshold was never reached. The `pooled_` columns use the average depth over each original 5 m footprint before applying the cutoff.
