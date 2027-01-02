# Minecraft Discord Stats

A Minecraft-themed community dashboard, changelog library, and live Discord member-race page. The project brings together Minecraft Discord server statistics, historical growth charts, Minecraft release notes, and a playful head-to-head member-count race against the Marvel Rivals Discord community.

**Live website:** https://ryanwasatlalaland-tech.github.io/statsdiscordmc.io/

## Site pages

| Page | Description |
| --- | --- |
| [Minecraft Analytics](https://ryanwasatlalaland-tech.github.io/statsdiscordmc.io/) | Main dashboard for live server statistics, growth, online activity, history, and diagnostics. |
| [Minecraft Changelogs](https://ryanwasatlalaland-tech.github.io/statsdiscordmc.io/changelogs.html) | Searchable archive of Minecraft releases, Java snapshots, and Bedrock Beta/Preview notes. |
| [Minecraft vs. Marvel Rivals](https://ryanwasatlalaland-tech.github.io/statsdiscordmc.io/race.html) | Standalone, shareable live member-count race with its own history, records, achievements, and activity feed. |

## Features

### 1. Minecraft Analytics

The main dashboard presents statistics from the configured Minecraft Discord invite and the available historical readings.

- Current Discord member and online counts, server details, and invite information.
- Growth charts with selectable ranges: **1 hour, 6 hours, 24 hours, 7 days, 30 days, and all available history**.
- Member changes over short and long periods, including hourly averages.
- Online activity summaries, daily peaks and lows, online share, and activity trends.
- Weekday/hour activity heatmap and member movement grouped by local hour.
- Message activity score when supplied by the source. This is a relative score, **not a literal message count**.
- Recent readings, history coverage, missing intervals, and API diagnostics.
- Manual refresh and automatic polling of the live statistics API.
- CSV and JSON data exports.
- A live-updating, Minecraft-styled community stats card showing total members, online members, online share, one-hour growth, 24-hour growth, and all-time growth.
- Separate card actions: **Download PNG** saves the image; **Share card** uses the device/browser share sheet to share the image where supported, or shares/copies the dashboard link when image sharing is unavailable.
- Dark and light themes, responsive navigation, and Minecraft-inspired styling.

The dashboard also includes a separate advanced analytics area:

- Daily member gains and losses.
- Growth acceleration compared with the preceding equivalent period.
- Collection anomaly checks for large member changes, online-count drops, and gaps in readings.
- Custom date-range comparison, with the selected dates reflected in the page URL.
- PNG export for supported analytics charts.

The former experimental Community Insights/forecasting panels have been removed. The current shareable stats card is a separate, focused export of the dashboard's headline live statistics; it is not the retired experimental insights panel. The core dashboard and the advanced analytics above remain.

### 2. Live member race: Minecraft vs. Marvel Rivals

A compact race widget appears in the analytics sidebar, and the full experience is available on the standalone [race page](https://ryanwasatlalaland-tech.github.io/statsdiscordmc.io/race.html).

- Compares the Minecraft Discord member count with the public Marvel Rivals Discord invite count.
- Animated progress track, using the Minecraft Discord server icon as the moving racer and the Marvel Rivals server icon as the target when available.
- Displays both member counts, the gap to close, and an overtaking message when Minecraft takes the lead.
- Marvel Rivals invite details are refreshed periodically; the last successful count and icon are cached locally so a temporary request failure does not immediately erase the display.
- The standalone page has its own refresh and copy-link controls, plus an **Add race to your Discord** setup panel with instructions for creating a private webhook and running the updater from a fork.
- The dashboard sidebar race widget has its own **Add race to your Discord** button, which opens that same setup modal directly on the analytics page without navigating away.
- Relative progress and gap movement between saved readings.
- A race-history chart built from paired readings collected by that browser.
- Hall-of-fame records: highest Minecraft count, biggest Minecraft lead, closest recorded gap, and first recorded overtake.
- Unlockable achievements for member milestones, overtaking, and holding the lead.
- Activity feed for recorded changes and race events.
- A catch-up estimate based on the collected seven-day trend, shown only when enough readings exist and the trend supports a meaningful estimate.
- Day/night Overworld cycle styling.
- Victory banner, celebration effects, and optional sound.
- Downloadable Minecraft-themed race card.

**Race-history limitation:** paired race readings, achievements, records, and the activity feed are stored in the visitor's browser. The chart starts building when that browser first collects paired readings; it is not a reconstructed historical record of Marvel Rivals membership. Clearing browser storage or using another browser/device starts a separate local record.

### Live Discord race embed

A persistent Discord webhook message can mirror the Minecraft vs. Marvel Rivals race. The GitHub Actions workflow edits the same embed on a five-minute schedule rather than posting a new message each time. It displays both public member counts, the current gap or lead, progress toward catching up, both server icons where available, and a link to the standalone race page.

To enable it, create a webhook in the Discord channel where the race should appear, then add its complete URL as the repository Actions secret `DISCORD_RACE_WEBHOOK_URL`. The existing repository variable `DISCORD_INVITE` supplies the Minecraft invite. The first successful run creates the message; its message ID is saved in `data/race-discord-message.json` so later runs edit that same message. Keep the webhook URL private and do not commit it.

### 3. Minecraft Changelogs

The changelog library brings Minecraft update notes together in a searchable interface as a community-maintained resource.

- Stable Minecraft releases.
- Java snapshots.
- Bedrock Beta and Preview updates.
- Search across release notes, fixes, features, and bug IDs.
- Filters by update type and edition, including a hotfix-only filter.
- Expand/collapse controls for individual entries, plus expand-all and collapse-all.
- Clickable **Latest entry** shortcut to open the newest update.
- Save and unsave entries, with a saved-only filter. Saved entries are stored locally in the browser.
- Compare two versions and review additions and removals.
- Recently added entry indicators and a release timeline.
- A count of entries added since the previous visit.
- Direct links to individual updates and highlighted search matches, with a native device share sheet on supported browsers and a clipboard/manual-copy fallback.
- A dedicated **Reading View** modal with a focused article layout, reading progress, original-source link, and previous/next navigation. On mobile, tapping a changelog card opens this modal by default; the separate **Open reading view** launcher is hidden on mobile. The modal remains available and fully functional.
- A **Jump to version** control for quickly locating a specific archived update.
- Optional **Update alerts** for Java and/or Bedrock. When enabled, the archive checks for new entries while the page is open and can display browser notifications; notification clicks open the relevant changelog.
- Improved expanded-entry contrast, readable parchment styling, and a bespoke app-like mobile layout that is deliberately independent of the desktop composition.

Article HTML is sanitised before display. Unsafe elements and attributes are removed, and external article links are restricted to safe HTTPS destinations.

Sources:
- [Minecraft Feedback — Release Changelogs](https://feedback.minecraft.net/hc/en-us/sections/360001186971-Release-Changelogs)
- [Minecraft Feedback — Beta & Preview Information](https://feedback.minecraft.net/hc/en-us/sections/360001185332-Beta-and-Preview-Information-and-Changelogs)

### 4. Shared site features

- Global search across dashboard sections and changelog entries.
- Open search with **Ctrl+K** (or **⌘K** on macOS); press Escape to close it.
- Minecraft-inspired visual language with block-style accents, responsive layouts, and improved text contrast.
- Bespoke mobile-first experience across the analytics dashboard, changelog archive, and standalone race page, including touch-sized controls, mobile navigation, safe-area spacing, and layouts tailored for narrow screens.
- Reduced-motion support for relevant animations.
- Browser-local preferences for theme, saved changelogs, and visit tracking.

## Data sources, refresh, and fallback

### Live API

The dashboard is configured to use the Cloudflare Worker API:

https://statsdiscordmc-api.discordstatsmc.workers.dev

The API base URL is set in `config.js`. The dashboard requests the latest statistics from the API, including the `/stats` endpoint, and uses `/refresh` for a manual refresh where supported.

### Saved snapshot fallback

The repository also contains `data/data.json`, a committed statistics snapshot with historical readings. The dashboard loads this local snapshot **before** waiting for the live API. It can therefore render the saved data if the API is slow, unavailable, empty, or returns no usable newer readings.

When live data is available, the dashboard merges it with the saved history, deduplicates readings, and orders them by timestamp. Existing saved history is retained as a fallback rather than being discarded just because a live request fails. API requests use a timeout so a stalled request does not keep the dashboard stuck on its loading screen.

The saved snapshot is a fallback and may be older than the live API. The displayed freshness/status information should be considered when interpreting a reading.

### Snapshot update workflow

The repository includes `.github/workflows/update-stats.yml`, which can run on a five-minute schedule or be started manually. It runs `scripts/update-stats.mjs`, reads the `DISCORD_INVITE` repository variable, fetches public approximate member/presence counts from the Discord invite endpoint, and updates `data/data.json` when the reading changes.

The workflow retains the existing history and caps the file at 105,120 readings (approximately one year at five-minute intervals). Add the repository variable `DISCORD_INVITE` with the invite URL or invite code for the server being tracked. This workflow updates the repository snapshot; it is distinct from the Cloudflare Worker API.

The website does not reset the Worker’s stored history. The Worker is hosted separately from this static website repository.

### Data interpretation

- Discord invite counts are approximate counts supplied by Discord.
- A five-minute schedule is an intended cadence, not a guarantee that every interval will contain a new reading.
- If member and online counts do not change, the snapshot workflow may update the timestamp of the existing final reading instead of adding a duplicate point.
- Missing intervals are gaps in the collected data, not evidence of zero activity.
- Message activity, when supplied, is a relative score and not message content or a literal message count.
- The race page's historical comparisons are collected locally from the time that browser starts recording paired counts.

## Downloads and exports

Depending on the page and available data, the site supports:

- **CSV** statistics export for spreadsheets.
- **JSON** statistics export for scripts and data processing.
- **PNG** exports from supported analytics charts.
- **PNG** Minecraft-vs-Marvel-Rivals race card.
- **PNG** shareable Minecraft community stats card, with separate download and share actions.
  
Exports contain only information available to the public-facing site; they do not expose private Discord messages or private account information.

## Privacy and scope

This project monitors public Discord invite statistics. It does **not** read private messages, inspect private conversations, or track individual Discord accounts.

The site uses public approximate member/presence counts from the configured Discord invite and the configured statistics API. Browser-local data includes items such as theme preference, saved changelog entries, changelog visit tracking, and the standalone race page's paired readings, achievements, records, and activity feed. These local features do not write back to the Cloudflare historical store.

The project is an independent community tool and is not affiliated with or endorsed by Mojang, Microsoft, Discord, or Marvel.

## Removed features

- **Top Servers** has been removed from the site.
- The experimental **Community Insights** section, including its collection-health/forecast panels, milestone-history panel, weekly report, community snapshot card, and local history notes, has been removed after reliability issues.
- The former older Growth & Activity Insights panel has also been removed. The main analytics dashboard and the separate advanced analytics tools described above remain.

## Repository structure

| File / folder | Purpose |
| --- | --- |
| `index.html` | Main Minecraft Analytics dashboard and sidebar navigation. |
| `app.js` | Dashboard rendering, charts, statistics, API refresh, saved-snapshot fallback, and standard exports. |
| `share-card.js` | Live dashboard stats card preview, PNG download, and browser/device sharing with a dashboard-link fallback. |
| `analytics-plus.js` | Daily gains/losses, growth acceleration, anomaly checks, date comparison, and chart PNG export. |
| `styles.css` | Core dashboard styling. |
| `minecraft-theme.css` | Minecraft visual theme. |
| `unified-theme.css` | Shared layout and theme refinements. |
| `analytics-enhancements.css` | Analytics presentation and milestone styling. |
| `config.js` | Cloudflare API base URL configuration. |
| `data/data.json` | Committed statistics snapshot and historical fallback data. |
| `rivalry-race.js` | Sidebar race widget, Marvel Rivals invite lookup, cached rival count, race display, and direct-open Discord setup modal. |
| `rivalry-race.css` | Shared Minecraft-themed styling for the race widget. |
| `race.html` | Standalone shareable Minecraft vs. Marvel Rivals race page. |
| `race-page.js` | Standalone race data loading, local history, chart, records, achievements, activity feed, forecast, effects, and exports. |
| `race-page.css` | Standalone race page layout and pixel-game art direction. |
| `changelogs.html` | Minecraft changelog archive page. |
| `changelogs.js` | Changelog loading, filtering, saved entries, version comparison/jump, Reading View modal, native sharing, update alerts, and safe article rendering. |
| `changelogs.css` | Desktop changelog page styling, Reading View and notification modal presentation, and readability improvements. |
| `mobile-changelogs.css` | Bespoke mobile changelog layout, including mobile-default Reading View behavior presentation and responsive modal styling. |
| `changelog-sw.js` | Service worker used to display changelog notifications and open the related update when a notification is selected. | |
| `site-extras.js` | Global search, release timeline, recently added updates, and changelog extras. |
| `site-extras.css` | Search, timeline, accessibility, and changelog extra styling. |
| `scripts/update-stats.mjs` | Fetches public invite counts and updates the committed snapshot. |
| `scripts/validate-site.mjs` | Checks required assets, core data wiring, changelog safety features, and race-page features. |
| `.github/workflows/update-stats.yml` | Scheduled/manual snapshot update workflow. |
| `.github/workflows/validate-site.yml` | JavaScript syntax and website validation workflow. |

The Cloudflare Worker source code is maintained separately and is not part of this repository.

## Configuration

Set the API base URL in `config.js`:

```js
window.DISCORD_STATS_API = "https://statsdiscordmc-api.discordstatsmc.workers.dev";
```

For the GitHub Actions snapshot workflow, configure the repository variable:

- `DISCORD_INVITE` — the Discord invite URL or invite code for the Minecraft server being monitored.

The standalone race page also reads the Marvel Rivals public invite at:

https://discord.com/invite/marvelrivals

## Run locally

This is a static HTML, CSS, and JavaScript website. From the repository root, run:

```bash
python -m http.server 8000
```

Then open http://localhost:8000.

The live dashboard and live race still depend on their external data sources being reachable. The dashboard can use its committed snapshot as a fallback; the race page builds its paired history locally as readings are collected.

## Validation

The repository includes a GitHub Actions validation workflow that runs on pushes and pull requests to `main`, and can also be started manually. It checks JavaScript syntax and runs:

```bash
node scripts/validate-site.mjs
```

The validation script checks required dashboard assets, local-first snapshot loading, API refresh wiring and timeout handling, changelog sanitisation and saved-entry features, Reading View, version navigation and notification wiring, global search/timeline features, the dashboard share-card controls, the sidebar race widget and its Discord setup modal, and the standalone race page's required controls and behaviours.

**Notification note:** changelog alerts are checked while the archive page is open. The service worker displays notifications and handles notification clicks, but the current implementation does not use a push subscription or deliver background alerts after the page has been closed.

## Credits

Created and maintained by **RyanFol**.

Minecraft release notes are sourced from the official Minecraft Feedback changelog sections linked above. Discord counts are obtained from the configured invite/API sources.

---

*This is an independent community statistics project, not an official Minecraft, Mojang, Microsoft, Discord, or Marvel product.*
