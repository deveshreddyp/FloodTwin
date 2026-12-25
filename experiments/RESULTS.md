# When does the preferred intervention change?

**In five of 30 comparisons, rain gardens gave a smaller peak road footprint while larger inlets gave less flooding over time.** The choice depends on whether the goal is to limit the largest simultaneous footprint or reduce how much road stays wet and for how long.

**Important limitation.** This table holds the cell width at 5 m. When cells shrink to 2.5 m, only three of the five disagreements persist and a new one appears. The sign of the peak difference in the example below changes. See the [spatial check](../verification/grid/README.md).

## A case where the metrics disagree

Take 24 mm in one hour, fully available inlets and a 2 cm cutoff. The model counts every road cell with at least that much water.

| Plan | Peak road area (m²) | First peak (min) | Area over time (m²·min) | Road area at 90 min (m²) |
|---|---:|---:|---:|---:|
| Existing layout | 4,250 | 41 | 218,425 | 2,300 |
| Rain gardens | 3,025 | 39 | 147,387.5 | 975 |
| Doubled inlet capacity | 3,075 | 35 | 131,825 | 0 |
| Both changes | 2,550 | 39 | 77,250 | 0 |

The gardens lead by just two cells at peak. By minute 90, water still reaches the cutoff on 39 road cells with gardens and none with expanded inlets. Expanded inlets reduce the area-time integral by 10.6% relative to gardens. Changing the cutoff to 5 cm makes the two peaks tie at 1,400 m² with the default step. The tie breaks by one cell under step refinement.

## How often does the effect hold?

The [sweep](sweep.csv) crosses two durations (15 and 60 min), five inlet availability levels (0%, 25%, 50%, 75%, 100%) and four plans. Each of the 40 simulations supplies three reporting thresholds (2, 5 and 8 cm), giving **120 rows**. The thresholds share trajectories. Counts describe this grid of scenarios and cannot estimate real-world probabilities.

- **Duration.** The burst produces a larger peak and greater road area-time in 59 of 60 matched comparisons. Both storms stay below 8 cm on roads with both upgrades at full availability.
- **Timing.** At 5 cm with the existing layout and full availability, the burst peaks at 5,775 m² in minute 14 and the hour-long storm at 2,325 m² in minute 47. At minute 90, those footprints are 0 and 475 m² respectively. A single late snapshot reverses the apparent ordering.
- **Availability.** At 5 cm in the burst, gardens beat larger inlets when all inlets are blocked (7,275 vs 7,700 m²). At full availability, larger inlets win (3,625 vs 4,825 m²). Both upgrades together attain or tie the smallest peak and area-time in every scenario. Their cost is unknown.
- **Numerical sensitivity.** Reducing the step from 2 to 0.5 seconds leaves 100 of 120 peak areas unchanged. The other 20 shift by one 25 m² cell. The largest change in sampled maximum depth is below 0.051 mm. All five strict reversals persist. Small differences warrant caution given the synthetic terrain and assumed parameters.

## Reproduce

From the repository root, using Node.js with no packages, run the commands below. Omitting the flag writes a new CSV.

```sh
node experiments/sweep.js --check
node experiments/sweep.js --refine
```

Peaks use one-minute samples. Area-time is the trapezoidal integral of the qualifying road area from minute 0 to minute 90. In 72 rows some road still qualifies at the last sample, so the integral covers only that window. Wet samples count timestamps with positive qualifying area. Blank times indicate no crossing. Maximum depth and stored volume cover the whole grid. The thresholds serve only as analysis choices. See [model assumptions and tests](../MODEL.md).
