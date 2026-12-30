# Minecraft Discord Stats

A lightweight, public-facing dashboard for exploring Minecraft community growth and activity through Discord invite statistics, alongside a searchable archive of Minecraft release notes.

The project is built around two main areas: **Minecraft Analytics** and **Minecraft Changelogs**.

---

## Overview

The site collects publicly available statistics from a configured Discord invite and presents them as historical charts, summaries, and downloadable data. A separate changelog page brings Minecraft release information together in one place.

> **Project status:** The dashboard is an ongoing personal project. Features and presentation may change over time.

## Features

### Minecraft Analytics

The analytics dashboard provides an overview of the monitored Discord community, including:

- Current member and online counts.
- Member growth over selected time periods.
- Changes over one hour, 24 hours, and across the available history.
- Average hourly member change.
- Daily online peaks and lows.
- Online share and activity trends.
- A weekday/hour activity heatmap.
- Recent historical readings and collection diagnostics.
- A message activity score when that data is supplied by the source. This is a relative activity score, **not a literal count of messages**.
- Manual data refresh and CSV or JSON export.

Available chart ranges include **1 hour, 6 hours, 24 hours, 7 days, 30 days, and all available history**.

### Minecraft Changelogs

The changelog page collects Minecraft update information and makes it easier to browse:

- Minecraft releases.
- Java snapshots.
- Bedrock Beta and Preview updates.
- Search across release notes, fixes, features, and bug IDs.
- Filters for update type and edition.
- A hotfix-only filter.
- Expand and collapse controls for changelog entries.

The listed source sections are hosted by [Minecraft Feedback](https://feedback.minecraft.net/hc/en-us/sections/360001186971-Release-Changelogs) and [Minecraft Beta & Preview Information](https://feedback.minecraft.net/hc/en-us/sections/360001185332-Beta-and-Preview-Information-and-Changelogs).

---

## Data collection

Discord invite statistics are collected by a **Cloudflare Worker** rather than GitHub Actions.

- **Expected collection interval:** approximately every five minutes.
- **API endpoint:** [statsdiscordmc-api.discordstatsmc.workers.dev](https://statsdiscordmc-api.discordstatsmc.workers.dev)
- **Dashboard configuration:** `config.js`

The five-minute interval is an expectation, not a guarantee. Collection can be delayed if the source invite cannot be reached, the upstream service fails, or the Worker encounters an issue. The dashboard includes status and diagnostic information to help identify stale or missing readings.

Historical readings are used to build the charts and calculate changes over time. Gaps in collection are represented as missing data rather than being presented as continuous measurements.

## Data exports

The dashboard provides downloads of the collected statistics in:

- **CSV** — useful for spreadsheets and further analysis.
- **JSON** — useful for scripts, tools, and other data processing.

Exports contain the statistics available to the dashboard; they do not provide access to private Discord data.

## Privacy and scope

**This project monitors Discord invite statistics only. It does not track personal messages, read private conversations, or monitor individual Discord accounts.**

The dashboard uses information made available through the configured Discord invite and its statistics source. It is not a Discord self-bot and does not require a user account to be monitored.

Message activity data, when available, is displayed as a relative score supplied by the data source. It should not be interpreted as the contents or a count of members' private messages.

## Removed features

### Top Servers

The Top Servers section has been removed because it was broken and could not be relied upon to work consistently. Its related pages, scripts, styles, and navigation links have also been removed from the repository.

The project now focuses on the core **Minecraft Analytics** dashboard and **Minecraft Changelogs** archive.

---

## Project structure

The repository is a static website with a separate data-collection API.

| File | Purpose |
| --- | --- |
| `index.html` | Main Minecraft Analytics dashboard |
| `app.js` | Dashboard rendering, charts, statistics, refresh, and exports |
| `config.js` | API endpoint configuration |
| `styles.css` | Shared dashboard styling |
| `minecraft-theme.css` | Minecraft dashboard theme |
| `unified-theme.css` | Shared visual theme |
| `changelogs.html` | Minecraft Changelogs page |
| `changelogs.js` | Changelog page behaviour and rendering |
| `changelogs.css` | Changelog-specific styling |

The Cloudflare Worker that supplies the statistics API is hosted separately from this website repository.

## Configuration

The dashboard's API base URL is configured in `config.js`:

```js
window.DISCORD_STATS_API = "https://statsdiscordmc-api.discordstatsmc.workers.dev";
```

If you deploy your own compatible API, update this value to point to its base URL. The API must provide the data structure expected by the dashboard scripts.

## Running locally

The website is made up of static HTML, CSS, and JavaScript files. You can serve the repository using any local static web server.

For example, with Python installed:

```bash
python -m http.server 8000
```

Then open [http://localhost:8000](http://localhost:8000) in your browser.

The dashboard's live statistics still depend on the configured Cloudflare Worker API being available.

---

## Credits

Created and maintained by **RyanFol**.

Minecraft release notes are sourced from the official Minecraft Feedback changelog sections linked above. Discord statistics are collected from the configured invite statistics source through the project's Cloudflare Worker.

---

*This is an independent community analytics project and is not an official Minecraft or Discord product.*
