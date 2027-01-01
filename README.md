# Minecraft Discord Stats

A lightweight, public-facing dashboard for exploring Minecraft community growth and activity through Discord invite statistics, alongside a searchable archive of Minecraft release notes.

The project is built around two main areas: **Minecraft Analytics** and **Minecraft Changelogs**.

---

## Overview

The site collects publicly available statistics from a configured Discord invite and presents them as live summaries, historical charts, growth insights, and downloadable data. A separate changelog page brings Minecraft release information together in one place.

The interface uses a Minecraft-inspired command-centre design, with dark and light themes, responsive layouts, clearer chart labels, and improved contrast for readable statistics and release notes.

> **Project status:** The dashboard is an ongoing personal project. Features and presentation may change over time.

## Features

### Minecraft Analytics

The analytics dashboard provides an overview of the monitored Discord community, including:

- Current member and online counts, with server and invite details.
- Member growth over selectable time periods: **1 hour, 6 hours, 24 hours, 7 days, 30 days, and all available history**.
- Changes over one hour, 24 hours, and across the complete stored history.
- Average hourly member change.
- Daily online peaks and lows, online share, and activity trends.
- A weekday/hour activity heatmap and member movement grouped by local hour.
- Recent historical readings, collection coverage, missing intervals, and Worker diagnostics.
- A message activity score when supplied by the source. This is a relative activity score, **not a literal count of messages**.
- Manual API refresh and CSV or JSON data export.
- Dark and light themes, responsive navigation, and a Minecraft-inspired visual design.

#### Growth insights and advanced analytics

Additional panels make it easier to understand longer-term trends and unusual changes:

- **24-hour, 7-day, and 30-day growth summaries**, including comparisons with the preceding equivalent period.
- Historical coverage, stored snapshot counts, highest recorded member count, and online peaks and lows.
- Busiest local hours based on the available history.
- **Lifetime member growth chart**, built from historical readings and showing daily recorded member totals. Hovering a point reveals the count and change from the previous recorded day.
- **Daily member gains and losses**, highlighting net movement across each day.
- **Growth acceleration**, comparing recent 7-day and 30-day growth with the previous equivalent periods.
- **Anomaly detection** for unusually large member changes, sharp online-count drops, and long gaps between collected readings.
- **Custom date-range comparison**, allowing historical periods to be selected and compared.
- **Milestone tracking**, with progress towards member targets up to **6 million**.
- **PNG chart export** for saving chart visuals.
- **Data quality score** estimating coverage against the expected five-minute collection cadence.
- **Community records** for highest member count, online peak, biggest daily gain/loss, and recent growth direction.
- **Growth forecasting** with conservative, expected, and optimistic milestone estimates based on recent 7-day and 30-day rates.
- **Period overlay** comparing the latest seven days with the previous week.
- **Milestone history** recording milestone crossings observed by the browser from the time tracking is enabled.
- **History annotations** with locally saved event notes displayed as markers on historical growth charts.
- **Weekly realm report** downloadable as a text summary of member growth and online records.
- **Shareable community snapshot** generated as a Minecraft-themed PNG.
- **Dashboard customisation** to hide, show, and reorder major analytics sections, with preferences saved locally.
- **Global search** across dashboard sections and the changelog archive, with a keyboard shortcut.

The top status banner also shows progress towards the next member milestone. When a new milestone is crossed, the dashboard can display a Minecraft-style celebration with a glowing banner, pixel particles, and an animated notification. The previous count is stored locally in the browser to avoid replaying the same celebration on every refresh. Reduced-motion preferences are respected.

Advanced insights are calculated from the history available to the dashboard. Their coverage and accuracy therefore depend on the completeness of the stored readings.

### Minecraft Changelogs

The changelog page collects Minecraft update information and makes it easier to browse:

- Minecraft releases.
- Java snapshots.
- Bedrock Beta and Preview updates.
- Search across release notes, fixes, features, and bug IDs.
- Filters for update type and edition.
- A hotfix-only filter.
- Expand and collapse controls for individual entries, plus expand-all and collapse-all actions.
- A **Latest entry** shortcut that takes you directly to the newest changelog.
- Save and unsave individual entries, with a saved-only filter. Saved entries are stored locally in the browser.
- **Version comparison**, allowing two entries to be selected and their additions and removals compared.
- Recently added entry indicators, plus a release timeline and a count of entries added since the previous visit.
- Direct share links to individual versions and highlighted matching search terms.
- A global search dialog, available from either page, with Ctrl+K or the / shortcut.
- Global search across dashboard sections and the changelog archive.
- Improved expanded-entry readability, clearer text contrast, and a Minecraft-inspired parchment and block styling.

Changelog article content is sanitised before it is displayed, with unsafe elements and attributes removed and links restricted to safe HTTPS destinations.

The listed source sections are hosted by [Minecraft Feedback](https://feedback.minecraft.net/hc/en-us/sections/360001186971-Release-Changelogs) and [Minecraft Beta & Preview Information](https://feedback.minecraft.net/hc/en-us/sections/360001185332-Beta-and-Preview-Information-and-Changelogs).

---

## Data collection

Discord invite statistics are collected by a **Cloudflare Worker** rather than GitHub Actions.

- **Expected collection interval:** approximately every five minutes.
- **API endpoint:** [statsdiscordmc-api.discordstatsmc.workers.dev](https://statsdiscordmc-api.discordstatsmc.workers.dev)
- **Dashboard configuration:** `config.js`

The five-minute interval is an expectation, not a guarantee. Collection can be delayed if the source invite cannot be reached, the upstream service fails, or the Worker encounters an issue. The dashboard includes status and diagnostic information to help identify stale or missing readings.

Historical readings are stored by the Cloudflare-backed service and used to build charts and calculate changes over time. The website reads from the existing API and does not replace or reset its historical data. Gaps in collection are represented as missing data rather than being presented as continuous measurements.

The front-end refresh action retrieves the latest available data from the configured API. The GitHub Actions workflows validate the website code; they are separate from the Cloudflare statistics collection process.

## Data exports

The dashboard provides downloads of the collected statistics in:

- **CSV** — useful for spreadsheets and further analysis.
- **JSON** — useful for scripts, tools, and other data processing.
- **PNG chart images** — available from supported analytics charts and the shareable community snapshot.

Exports contain the statistics available to the dashboard; they do not provide access to private Discord data.

## Privacy and scope

**This project monitors Discord invite statistics only. It does not track personal messages, read private conversations, or monitor individual Discord accounts.**

The dashboard uses information made available through the configured Discord invite and its statistics source. It is not a Discord self-bot and does not require a user account to be monitored.

Message activity data, when available, is displayed as a relative score supplied by the data source. It should not be interpreted as the contents or a count of members' private messages.

Dashboard panel visibility and ordering, history annotations, changelog visit tracking and bookmarks, and milestone observations are stored locally in the visitor's browser. A weekly report can be downloaded as a text file, and a shareable community snapshot can be generated as a PNG. These tools do not write back to the Cloudflare historical store. The milestone celebration also uses a local browser value to remember the last displayed member count; these local values are not a replacement for the server-side historical statistics.

## Removed features

### Top Servers

The Top Servers section has been removed because it was broken and could not be relied upon to work consistently. Its related pages, scripts, styles, and navigation links have also been removed from the repository.

The project now focuses on the core **Minecraft Analytics** dashboard and **Minecraft Changelogs** archive.

---

## Project structure

The repository is a static website with a separate data-collection API.

| File | Purpose |
| --- | --- |
| `index.html` | Main Minecraft Analytics dashboard and page structure |
| `app.js` | Dashboard rendering, charts, statistics, API refresh, milestone progress, and standard exports |
| `analytics-plus.js` | Extended growth analytics, daily gains/losses, acceleration, anomaly detection, date comparison, milestone insights, and chart image export |
| `site-extras.js` | Data quality, community records, growth forecasts, milestone history, period overlays, weekly reports, local annotations, share cards, dashboard layout controls, global search, and changelog timeline |
| `site-extras.css` | Styling for the additional analytics tools, search, timeline, accessibility, and responsive controls |
| `config.js` | API endpoint configuration |
| `styles.css` | Core dashboard styling |
| `minecraft-theme.css` | Minecraft dashboard theme |
| `unified-theme.css` | Shared visual theme and layout |
| `analytics-enhancements.css` | Analytics refinements, advanced panels, responsive styling, and milestone animations |
| `changelogs.html` | Minecraft Changelogs page |
| `changelogs.js` | Changelog loading, filtering, saved entries, version comparison, and safe content rendering |
| `changelogs.css` | Changelog-specific styling and readability improvements |
| `scripts/validate-site.mjs` | Checks expected site files, features, and API wiring |
| `.github/workflows/validate-site.yml` | Automated JavaScript and website-structure validation |
| `.github/workflows/update-stats.yml` | Scheduled statistics workflow configuration, if used by the repository |

The Cloudflare Worker that supplies the statistics API is hosted separately from this website repository. Historical data remains managed by that service.

## Configuration

The dashboard's API base URL is configured in `config.js`:

```js
window.DISCORD_STATS_API = "https://statsdiscordmc-api.discordstatsmc.workers.dev";
```

If you deploy your own compatible API, update this value to point to its base URL. The API must provide the data structure expected by the dashboard scripts, including historical readings for the long-term analytics features.

## Running locally

The website is made up of static HTML, CSS, and JavaScript files. You can serve the repository using any local static web server.

For example, with Python installed:

```bash
python -m http.server 8000
```

Then open [http://localhost:8000](http://localhost:8000) in your browser.

The dashboard's live statistics still depend on the configured Cloudflare Worker API being available.

## Validation

The repository includes a GitHub Actions workflow that runs on pushes and pull requests to the `main` branch, as well as manual runs.

It checks JavaScript syntax for the main dashboard, extended analytics, changelog scripts, and statistics script, then runs the site-structure and API-wiring validation script. This helps catch broken scripts or missing key features before changes are considered complete.

---

## Credits

Created and maintained by **RyanFol**.

Minecraft release notes are sourced from the official Minecraft Feedback changelog sections linked above. Discord statistics are collected from the configured invite statistics source through the project's Cloudflare Worker.

---

*This is an independent community analytics project and is not an official Minecraft or Discord product.*
