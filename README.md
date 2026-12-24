# StationShift

[![Verify local app](https://github.com/glokstas470-crypto/StationShift/actions/workflows/verify.yml/badge.svg)](https://github.com/glokstas470-crypto/StationShift/actions/workflows/verify.yml)

**When the GPX changes, what happens to the stops?** Compare two course files against a fixed checkpoint list. See which places are now missed, which get a second visit, and how far along the revised route a volunteer or athlete should expect them.

**[Download the single-file app](station-shift.html)** · **[Русский](README.ru.md)** · **[Validation](docs/VALIDATION.md)**

![The local route revision tool](docs/preview.png)

On GitHub, open the HTML file and choose **Download raw file**. Double-click the saved file in a current desktop browser. No install, account, API key or internet connection. The demo is a fictional course, not a navigational map.

## Try it

- Start with the built-in Pinewater example. The new course skips Birch bridge but passes Lookout lay-by twice. Toggle overlay / split view and kilometres / miles. The route geometry and station ledger use the same station IDs.
- Choose **Import GPX files**, select an original and a revised route. Multiple tracks and disconnected segments are offered separately; the app never invents a cross-gap line.
- Add a UTF-8 CSV or TSV headed `name,lat,lon` (header order may vary). Comma, semicolon and tab delimiters are supported. In semicolon- or tab-separated files, decimal commas are accepted: e.g. `Bridge;54,125;-3,25`. Do not use thousands separators. One row per **physical place**, not per visit. If omitted, named waypoints in the original GPX are used. A physically relocated station needs two distinct entries.
- **Ledger CSV** records every visit or explicitly absent site. **Call sheet CSV** gives visits in route order, cumulative km and gap before/after. CSVs preserve checkpoint IDs even when two places share a name, and always label their distances in km/metres independently of display units. **Print brief** can save the field sheet as PDF via your browser.
- The [example GPX and CSV files](examples/) are original synthetic fixtures. The [sample printout](docs/field-brief.pdf) is not based on anyone's personal track.

## How far apart are the listed stops now?

In the demo, the longest original leg is **3.45 km** from Meadow gate to Birch bridge. On the revised course the longest is **3.80 km**, from the **first** to the **second** visit at Lookout lay-by. Same place, different pass: the gap is measured **along the course**, not between the station coordinates.

The **Longest gap between listed stops** panel compares each course’s maximum, shows its endpoints and marks, and prints with the field sheet. The two maxima need not be the same leg. **Gap sheet CSV** lists every original and revised interval in order, including start/finish, checkpoint IDs and visit numbers. If no listed stops are reached, there is one start-to-finish interval. Distances are between closest approaches, not lengths of time outside the station radius. An unlisted or unstaffed stop cannot be inferred.

## Why this is not just a map overlay

The revised line may pass close to the same checkpoint on two different laps. A nearest-point-only method gives a single plausible number and silently loses the extra visit. StationShift counts **each continuous entry** into a horizontal proximity radius and finds the closest position within that visit. If either route has multiple visits it shows them rather than guessing one-to-one correspondence. A change in the order of unique checkpoints is flagged separately.

| Audit result | Meaning |
| --- | --- |
| Within tolerance / shifted | One visit on each course. Compare cumulative marks using the adjustable threshold. |
| Missed / newly reached | Only one course enters the checkpoint radius. |
| Repeated / count changed | At least one track has multiple visits; compare them before assigning laps. |
| Outside both | No geometric visit detected; check coordinates and route files. |

Fixed radius defaults to 35 m; distance-change threshold defaults to 100 m. These are decision settings, not accuracy guarantees.

## Privacy and limits

Files are parsed locally, not uploaded or written back. No backgrounds/tiles, analytics, links to map services, accounts, geolocation or persistence. Printed briefs may reveal route shapes and source filenames; CSV checkpoint names and distances may also identify places. Do not send them uncritically.

Spherical horizontal geometry ignores altitude, doors, overlapping roads, bridges, local access and actual staffing. Sparse GPX route points may cut corners. GPS noise can change the number of radius crossings. No navigation, event safety certification or course timing is provided. Use an up-to-date browser and double-check important changes with the route owner.

The tool supports GPX 1.0/1.1 or simple no-namespace GPX, with finite coordinates in decimal degrees. Limit per GPX: 12 MB / 80,000 track points. Up to 250 sites and 4 million segment/site comparisons. DTDs are rejected, imported labels are displayed as text/escaped, exported formula-like labels are neutralised. A failed or altered input marks the previous report stale and disables fresh exports, including native print.

## Development

Runtime: **no dependencies**. Development: Node 20+; optional Python 3 + Chromium for browser and real-route checks.

```sh
node tools/build.cjs
node tools/build.cjs --check
node --test tests/core.test.cjs
node tools/examples.cjs
```

Browser checks use the real single-file release offline. Native CI is configured for Linux, macOS and Windows for the core; remote CI is not the same as a verified local run. See [tests](tests/) and [validation](docs/VALIDATION.md). Contributions with synthetic or anonymised fixtures welcome. MIT-licensed.

