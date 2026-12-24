# Validation notes

## Reproduce

- `node --test tests/core.test.cjs` runs the deterministic regression suite without network access or extra packages.
- `python3 tests/validate_routes.py --cache /tmp/stationshift-route-fixtures --fetch --output tests/real-results.json` downloads ten public, commit-pinned GPX files to a separate cache and runs six comparisons. Subsequent runs need no network: omit `--fetch`. Python 3.10+ and Node 18+ required.
- The product itself does not download routes. The verification runner is optional, and no third-party track file is included in this package.
- See `real-results.json` for exact source URLs, route sizes, decisions, traversal-order flags and comparison errors.

## What was checked

A different implementation accumulates 2-D lengths using the haversine formula, then projects each station onto short segments in a local tangent plane to independently find passages and cumulative marks. Tests require every passage count to match, route lengths within 5 cm and matched passage marks within 3 m. They also compare the known status totals and the direction-reversal flag. These comparisons are against geometric calculations, not a field survey or proof that a station can be reached.

| Comparison | How to interpret it | Checks |
|---|---|---|
| Amsterdam–Hamburg–Copenhagen | Actual change across two commits in Jack Dougherty’s bike map. The five fixed coordinates come from evenly distributed *vertex indices* on the original track, not named aid stations. | 10 marks; 1 stable, 4 shifted |
| Seathwaite Tarn | Author’s planning and prepared files | 14 marks; 7 stable |
| Howgills | Author’s planning and testing files | 10 marks; 5 stable |
| Old Man of Coniston | Two different mountain itineraries; **not** a historical revision | 6 marks; 2 stable, 2 dropped |
| Rydal Water Round | Same file on both sides (identity control) | 14 marks; 5 stable, 1 repeat |
| Ambleside to Grasmere | One real file deliberately reversed (order control), not a historical revision | 10 marks; 4 shifted, 1 stable; reversed order flag |

The British files come from [dwmkerr/gpx-routes at the immutable source commit](https://github.com/dwmkerr/gpx-routes/tree/74f9151e2712a017c0e9a640bdd6763d73a4a665). The cycle files come from [the original](https://github.com/JackDougherty/bikemapcode/blob/9e69b1786c5fe7f49cbfc155770af87bca269a3a/routes/ams-ham-cph.gpx) and [the revision](https://github.com/JackDougherty/bikemapcode/blob/7d023822ff0973c5579f291203897a49ca864b22/routes/ams-ham-cph.gpx).

The seeded spherical suite separately constructs 1,000 Great Circle cases at varied bearings, distances (0.5–100 km) and latitudes, including antimeridian crossings. The true perpendicular offsets were constructed as 0, 20, 34.98, 35.02 and 40 m; radius classifications, separations and cumulative marks are asserted directly. Other regression cases cover interpolation, loops, shared vertices, start/finish, cutoffs, bad inputs, both CSVs, site identities and work-sheet leg closure. Sampling error, GPS accuracy, elevation, different levels of a bridge, public access and race intent still require human review.
