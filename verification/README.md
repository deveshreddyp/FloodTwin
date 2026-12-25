# Can a second solver reproduce the maps?

Run from the repository root with Node.js, Python 3 and NumPy. The browser app has no Python dependency.

```sh
python -m pip install numpy
python verification/reference.py
```

[The reference](reference.py) shares one input with the JavaScript solver, the land-cover raster. It reconstructs the terrain and roof drip edges from that raster, integrates the triangle using cumulative rainfall, and computes flux divergence on two rectangular arrays. The app instead uses midpoint rainfall and a list of connected cell pairs. Both implement the [same model](../MODEL.md) at a 2-second step.

## Results for 24 mm with all baseline inlets available

| Storm | Largest depth difference (m) | Largest budget difference (m³) | Exact road-area matches |
|---|---:|---:|---:|
| 15 minutes | 1.180 × 10⁻¹⁶ | 1.128 × 10⁻¹⁰ | 91 of 91 |
| 60 minutes | 1.110 × 10⁻¹⁶ | 6.457 × 10⁻¹¹ | 91 of 91 |

The check covers 314,496 depths, including dry cells and minute zero. It compares cumulative rain, infiltration, drainage and current storage at each minute through minute 90. Absolute tolerances are 10⁻¹¹ m for depth and 10⁻⁷ m³ for volume. Road area at or above 5 cm must match exactly. Results above used Python 3.12.16, NumPy 2.3.5 and Node 24.24.0. Rounding may vary.

**Negative control.** In a temporary copy, reducing only the JavaScript inlet capacity from 0.040 to 0.039 m³/s made the test fail. In the 15-minute case, 75 of 91 road areas differed, by up to 425 m².

**Scope.** Agreement checks the numerical implementation for these two runs. Both solvers share physical assumptions and land cover, so either could reproduce a shared modeling error. Predictive accuracy would require measurements of actual street flooding.
