# Validation and provenance

[Data and pinned source URLs](../tests/real-results.json) · [independent reproduction script](../tests/validate_routes.py).

Six cases used publicly available author-provided GPX, not just simplified shapes. The first uses actual revisions from git history; it is explicitly not a test on official staffed stops. We did not redistribute private tracks or third-party source files. A different Python implementation cross-checks the number of visits and cumulative distances in the selected fixtures.

| Case | Type | Evidence |
| --- | --- | --- |
| Amsterdam–Hamburg–Copenhagen | Real historic GPX update, 12,175 vs 14,044 points | 1,141.313 → 1,181.372 km. Four of five fixed test landmarks changed by ≥100 m. Landmarks are sampled coordinates, not known event stations. |
| Seathwaite Tarn | Author's real planning vs prepared version | 11.685 → 11.736 km; seven retained. |
| Howgills | Author's planning vs testing exports | 6.271 → 6.271 km rounded; five retained. |
| Old Man of Coniston | Two real alternatives, not revisions | Two sites retained; two no longer reached. |
| Rydal Water Round | Real input compared to itself | One repeated site flagged instead of forced pairing. |
| Ambleside to Grasmere | Real route with intentional reversal control | Direction-induced station order change detected. |

The six cases total 32 fixed checkpoints, 64 verified passage marks and **76** start/stop/finish intervals across both sides. A Python reference independently computes the legs by sorting its own passage marks; station IDs, pass numbers and boundary types are checked, not just the total. Largest observed interval-length difference: **0.00228 m** on these inputs before CSV rounding. The UI export rounds kilometres to three decimal places. For the Coniston alternatives, the longest leg increases from **4.865 km to 8.139 km** using the same listed checkpoints.

All ten author-published inputs are commit-pinned and verified against a SHA-256 manifest before processing. The browser regression imports them from local disk, downloads the actual gap-sheet CSVs with networking disabled, and independently checks boundaries, visit IDs and displayed distances. This is agreement on these samples, not surveying accuracy or real-world accessibility. Public sources include the [Kerr route collection](https://github.com/dwmkerr/gpx-routes/tree/74f9151e2712a017c0e9a640bdd6763d73a4a665) and [European cycling route update](https://github.com/JackDougherty/bikemapcode/commit/7d023822ff0973c5579f291203897a49ca864b22). Browser UI tests and core tests are local; GitHub-hosted CI must be checked separately after publication.

## Documented demand and alternatives

- [Midstate Ultra](https://www.newenglandraceevents.com/midstate-ultra-trail-course) published updated GPX and, separately, an aid-station table awaiting revision after moving AS7.
- [Valencia Trail Race](https://valenciatrailrace.com/course/) documents removed and relocated stops and an added out-and-back that now visits one stop twice.
- [GPXFIT](https://pitstopper.net/gpxfit/help/compare-routes.html) compares final routes; [GPX Pacer](https://github.com/Zettt/gpx-pacer) builds a pacing sheet for one course. StationShift instead audits fixed stops across two course states. No claim of uniqueness, adoption or future stars.
