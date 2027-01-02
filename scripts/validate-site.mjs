import fs from "node:fs";
import assert from "node:assert/strict";

const read = path => fs.readFileSync(path, "utf8");
const index = read("index.html");
assert.ok(index.includes('class="worker-diagnostics-section" id="diagnostics"') && index.includes("worker-diagnostics-grid") && read("analytics-enhancements.css").includes(".worker-diagnostics-section{display:block!important"), "Worker diagnostics must use a dedicated full-width layout rather than the old two-column slot.");
assert.ok(index.includes('id="openInviteDetails"') && index.includes('id="inviteDetailsDialog"') && index.includes('id="inviteCode"') && !index.includes('<h2>Invite details</h2><p>The Discord server source being monitored'), "Invite details must be moved into a modal launched from the invite button.");
assert.ok(read("invite-details.js").includes("showModal") && read("invite-details.js").includes("data-close-invite-details"), "Invite details modal must support opening and closing.");
assert.ok(index.includes('id="invitePreviewDialog"') && index.includes('id="exportDialog"') && index.includes('id="joinDiscordServer"'), "Discord invite preview and export options must use accessible dialogs.");
assert.ok(read("invite-preview.js").includes("api/v10/invites") && read("invite-preview.js").includes("showModal") && read("invite-preview.js").includes("approximate_member_count"), "Invite preview must load public Discord invite details and present them in a modal.");
const racePage = read("race.html");
const raceScript = read("race-page.js");
const archivePage = read("changelogs.html");
const app = read("app.js");
assert.ok(app.includes('const dialog=byId("exportDialog")') && app.includes("dialog.showModal()") && index.includes('data-export="csv"') && index.includes('data-export="json"'), "Export options must open in a dialog and retain CSV and JSON downloads.");
const archive = read("changelogs.js");
const extras = read("site-extras.js");

// The count history lives in an accessible modal, not in the dashboard flow.
assert.ok(index.includes('id="history"') && index.includes('<dialog class="history-dialog"'), "Count history must be contained in its own modal.");
assert.ok(index.includes('data-close-history') && index.includes('data-open-history') && index.includes('<span aria-hidden="true">▤</span> View count history'), "History must use the original compact header button icon and retain a close control.");
assert.ok(!index.includes('>History</a>') && !index.includes('<small>History</small>'), "History must no longer occupy sidebar or mobile navigation space.");
assert.ok(app.includes("History is presented as a focused modal") && app.includes("showModal"), "History modal must open from navigation and support native dialog behavior.");
assert.ok(read("history-modal.css").includes(".history-dialog"), "The history modal must have dedicated styling.");
assert.ok(!index.includes('id="history"\n      <div class="panel-head"'), "Count history must not remain inline in the dashboard.");


const analyticsPlus = read("analytics-plus.js");
assert.ok(analyticsPlus.includes('id="dateCompareDialog"') && analyticsPlus.includes('id="cmpResult"') && analyticsPlus.includes('data-close-date-compare'), "Stats date comparison must display its results in a closable modal.");
assert.ok(analyticsPlus.includes('dialog.showModal()') && analyticsPlus.includes('card("Growth difference"') && analyticsPlus.includes('card("Change vs previous"'), "Date comparison modal must show comparable growth metrics.");
assert.ok(!analyticsPlus.includes('<h2>Custom period comparison</h2>') && !analyticsPlus.includes('id="cmpResult" class="plus-kpis"></div></article>'), "The old inline custom period comparison panel must be removed.");
assert.ok(read("analytics-enhancements.css").includes(".date-compare-dialog") && read("analytics-enhancements.css").includes(".date-compare-results"), "Date comparison modal must use the framed responsive Minecraft dialog styling.");
assert.ok(index.includes("analytics-plus.js?v=20270102-date-compare-modal1") && index.includes("analytics-enhancements.css?v=20270102-date-compare-modal1"), "Stats date comparison modal assets must bust browser caches.");
assert.ok(read("analytics-plus.js").includes('"#00e676"') && read("analytics-plus.js").includes('"#ff5252"') && read("analytics-plus.js").includes("borderWidth:1.5"), "Daily member gains and losses chart must use high-contrast colours and visible bar outlines.");
assert.ok(index.includes('history-modal.css?v=20270102-modal-system1') && read("history-modal.css").includes("same framed, glassy Minecraft modal system") && read("history-modal.css").includes("border:3px solid #b78b52"), "Count history must match the newer framed Minecraft dashboard dialogs in dark and light themes.");
assert.ok(racePage.includes('id="raceShareDialog"') && racePage.includes('id="raceShareCanvas"') && racePage.includes('id="raceDownloadCard"') && racePage.includes('id="raceShareImage"') && racePage.includes('id="raceCopyLinkButton"'), "The standalone race must offer a preview modal with download, native image share and copy-link actions.");
for (const feature of ["renderShareCard", "openRaceShareDialog", "raceCardBlob", "shareShareCard", "raceShareDialog", "raceDownloadCard", "raceShareImage", "raceCopyLinkButton"]) {
  assert.ok(raceScript.includes(feature), `Missing race share modal behavior: ${feature}`);
}
assert.ok(read("race-page.css").includes(".race-share-dialog") && read("race-page.css").includes(".race-share-preview canvas"), "The race card preview modal must use responsive Minecraft dialog styling.");
assert.ok(racePage.includes('race-page.css?v=20270102-race-share-modal1') && racePage.includes('race-page.js?v=20270102-race-share-modal1'), "Race share modal assets must bust browser caches.");
assert.ok(archivePage.includes('id="versionCompareDialog"') && archivePage.includes('id="openVersionCompare"') && archivePage.includes('id="shareChangelogDialog"') && archivePage.includes('id="shareChangelogNative"') && archivePage.includes('id="copyChangelogArchiveLink"'), "Changelog version comparison and archive sharing must use dedicated dialogs.");
for (const feature of ["versionCompareDialog", "openVersionCompare", "populateVersionCompare", "runVersionCompare", "shareChangelogDialog", "shareArchiveNatively", "copyChangelogArchiveLink"]) {
  assert.ok(archive.includes(feature), `Missing changelog modal behavior: ${feature}`);
}
assert.ok(read("changelogs.css").includes(".changelog-action-dialog") && read("changelogs.css").includes("Shared Minecraft frame for changelog action"), "Changelog action dialogs must share the updated Minecraft modal design.");
assert.ok(read("changelogs.css").includes("High-contrast text for the changelog filter") && read("changelogs.css").includes("color:#302719!important") && read("changelogs.css").includes("color:#fff!important"), "Changelog filter buttons must use high-contrast text on both cream and active green controls.");
assert.ok(archivePage.includes("changelogs.css?v=20270102-toolbar-contrast1") && archivePage.includes("changelogs.js?v=20270102-modal-system1"), "Changelog modal assets must bust browser caches.");
assert.ok(index.includes("light-mode-contrast.css?v=20270102-seasonal-banner1") && read("light-mode-contrast.css").includes("member-chart-summary") && read("light-mode-contrast.css").includes("changelog-card:not([open])"), "Light mode contrast overrides must cover dashboard and changelog text.");
assert.ok(!app.includes("server.bannerUrl") && index.includes("Banner artwork by <strong>Zobie</strong>") && index.includes("https://www.youtube.com/@Zobi_3") && index.includes(">🧟</a>") && app.includes("green-pixel-screen-flare"), "The permanent custom banner must not depend on the Discord banner API and must credit Zobie.");
assert.ok(read("app.js").includes("setupSeasonalBannerEffects") && read("app.js").includes("dataset.season") && read("light-mode-contrast.css").includes("seasonal-banner-drift") && read("light-mode-contrast.css").includes("prefers-reduced-motion:reduce"), "The banner must show subtle date-aware seasonal particles with reduced-motion support.");
assert.ok(read("light-mode-contrast.css").includes("2026-12-25_14.51.06.png") && read("light-mode-contrast.css").includes("aspect-ratio:16 / 5") && read("light-mode-contrast.css").includes("background-size:cover!important") && read("light-mode-contrast.css").includes("opacity:1!important") && read("light-mode-contrast.css").includes("server-banner-credit") && read("light-mode-contrast.css").includes("banner-credit-green-glow") && read("light-mode-contrast.css").includes("animation:none!important") && read("light-mode-contrast.css").includes("banner-credit-secret") && read("light-mode-contrast.css").includes("Apple Color Emoji") && read("light-mode-contrast.css").includes("green-pixel-flare") && read("light-mode-contrast.css").includes("world-cloud") && read("light-mode-contrast.css").includes("banner-enchantment-shimmer") && read("light-mode-contrast.css").includes("bottom:0;height:2px") && read("light-mode-contrast.css").includes("background-size:220% 100%") && read("light-mode-contrast.css").includes("prefers-reduced-motion"), "The permanent custom banner must retain the Minecraft hero styling and visible artwork credit.");
for (const asset of ["invite-details.js", "invite-preview.js", "analytics-plus.js", "share-card.js", "site-extras.js", "site-extras.css", "config.js", "rivalry-race.js", "rivalry-race.css"]) {
  assert.ok(index.includes(asset), `Missing dashboard asset: ${asset}`);
}
for (const asset of ["site-extras.js", "site-extras.css"]) {
  assert.ok(archivePage.includes(asset), `Missing changelog asset: ${asset}`);
}

for (const feature of ["loadLocalHistory", "mergeHistory", "fetchApiJson", "/refresh", "/stats", "./data/data.json"]) {
  assert.ok(app.includes(feature), `Missing core data feature: ${feature}`);
}
assert.ok(
  app.indexOf("const localData = await loadLocalHistory(showSpinner)") <
    app.indexOf("payload = await fetchApiJson"),
  "The committed snapshot must be loaded before the live API request."
);
assert.ok(app.includes("8000"), "API requests must have a timeout.");
for (const feature of ["memberChartStart", "memberChartLatest", "memberChartChange", "memberChartFootnote", "Recorded members", "Discord members", "Missing collection window"]) {
  assert.ok(app.includes(feature) || index.includes(feature), `Missing clearer member chart feature: ${feature}`);
}
for (const feature of ["member-chart-summary", "member-chart-guide", "member-chart-footnote"]) {
  assert.ok(index.includes(feature) && read("analytics-enhancements.css").includes(feature), `Missing member chart explanation styling: ${feature}`);
}

for (const feature of ["sanitiseArticleHtml", "safeArticleUrl", "minecraft-changelog-saved", "addVersionCompare", "data-share-id", "shareArticlePermalink", "navigator.share", "AbortError", "url.hash=card.id", "Link copied", "openReader", "readerProgress", "addVersionJump", "populateVersionJump", "setupNotifications", "Notification.requestPermission", "300000"]) {
  assert.ok(archive.includes(feature), `Missing changelog feature: ${feature}`);
}
for (const feature of ["globalSearchDialog", "releaseTimeline", "minecraft-changelogs-last-visit"]) {
  assert.ok(extras.includes(feature), `Missing retained site extra: ${feature}`);
}

for (const feature of ["renderGrowthInsights", "growthInsights", "insightPeriods", "renderLifetimeGrowthChart"]) {
  assert.ok(!app.includes(feature), `Removed insights code remains in app.js: ${feature}`);
}
for (const feature of ["Community insights", "qualityScore", "growthForecast", "weeklyReportDownload", "shareCardButton", "buildDashboard", "loadSavedSnapshot", "renderInsights", "updateSiteExtras"]) {
  assert.ok(!extras.includes(feature), `Removed insights code remains in site-extras.js: ${feature}`);
}

for (const feature of ["rivalryRace", "rivalryTrackFill", "rivalryCreeper", "rivalryMinecraftLogo", "marvelrivals"]) {
  assert.ok(index.includes(feature) || app.includes(feature), `Missing sidebar rivalry race feature: ${feature}`);
}
assert.ok(app.includes("discord-member-count-updated"), "The live member count must be sent to the rivalry widget.");
assert.ok(index.includes("rivalryEmbedSetupButton") && index.includes("raceEmbedSetup"), "The dashboard sidebar race widget must open its shared Discord setup modal.");
assert.ok(read("race-page.js").includes("window.location.hash===\"#discord-setup\""), "The standalone race page must open the embed guide when linked from the sidebar.");
assert.ok(!index.includes("rivalryCreeperFallback") && !index.includes("<svg id=\"rivalryCreeperFallback\""), "The race must use only the Minecraft Discord server icon, not a second Creeper graphic.");
assert.ok(!read("rivalry-race.js").includes("rivalryCreeperFallback"), "The race script must not restore a Creeper fallback graphic.");
for (const feature of ["DISCORD_RACE_WEBHOOK_URL", "approximate_member_count", "messages/", "race.html", "race-discord-message.json", "inviteMatchesMinecraft", "latestSnapshot", "implausible count", "Check the DISCORD_INVITE repository variable"]) {
  assert.ok(read("scripts/update-race-embed.mjs").includes(feature), `Missing Discord race embed behavior: ${feature}`);
}
assert.ok(read(".github/workflows/update-race-embed.yml").includes("DISCORD_RACE_WEBHOOK_URL"), "The live race embed workflow must use its webhook secret.");

const shareCard = read("share-card.js");
assert.doesNotThrow(() => new Function(shareCard), "The share-card script must parse so its modal launcher can bind.");
for (const feature of ["statsShareCanvas", "discord-stats-updated", "downloadStatsCard", "shareStatsCard", "toBlob", "navigator.share", "TOTAL MEMBERS", "GROWTH · 24 HOURS", 'bannerImage.src = "./2026-12-25_14.51.06.png"', "drawImage(bannerImage", "Pixel sparks stay at the edges", "pixel-XP footer", "rgba(5,15,9,.025)", "rgba(4,13,8,.19)", "rgba(8,22,13,.22)", "rgba(4,12,7,.13)", "BANNER ART BY ZOBIE", "YOUTUBE.COM/@ZOBI_3"]) {
  assert.ok(shareCard.includes(feature), `Missing shareable dashboard card feature: ${feature}`);
}
assert.ok(index.includes('class="theme-icon"') && index.includes('aria-label="Switch to light mode"'), "The dashboard theme control must use an accessible icon-only toggle.");
assert.ok(archivePage.includes('class="theme-icon"') && archivePage.includes('aria-label="Switch to light mode"'), "The changelog theme control must use an accessible icon-only toggle.");
assert.ok(read("app.js").includes('icon.textContent = dark ? "☀" : "☾"') && read("changelogs.js").includes('icon.textContent = theme === "dark" ? "☀" : "☾"'), "Theme icons must reflect the currently active theme.");
assert.ok(index.includes('class="utility-actions"') && index.includes("refresh-icon") && index.includes('title="Open community widget"'), "The utility bar must group polished refresh/theme actions and provide a labelled mobile widget control.");
assert.ok(read("mobile-experience.css").includes("@media(min-width:921px)") && read("mobile-experience.css").includes(".mobile-widget-toggle{display:none}"), "The widget quick-toggle must remain hidden on desktop.");
assert.ok(archive.includes('byId("statusDot")?.classList.add("live")') && archive.includes('if (trackerStatus) trackerStatus.textContent') && archive.includes('if (statusSmall) statusSmall.textContent'), "Changelog loading must tolerate tracker and status controls being removed from the utility bar.");
assert.ok(archivePage.includes("changelogs.js?v=20270102-modal-system1"), "Individual changelog sharing must bust cached JavaScript.");
assert.ok(read("app.js").includes('if (trackerStatus) trackerStatus.textContent') && read("app.js").includes('if (statusBanner) statusBanner.className'), "Tracker status rendering must tolerate the optional duplicate status controls being absent.");
assert.ok(index.includes('app.js?v=20270102-jukebox-icon1'), "The dashboard must bust stale cached app.js assets after the hidden encounter update.");
assert.ok(read("app.js").includes('"./data/data.json"') && read("app.js").includes('const localData = await loadLocalHistory(showSpinner)') && read("app.js").includes('render(savedPayload)'), "The dashboard must render the committed snapshot before attempting the live API.");
assert.ok(read("app.js").includes('refreshButton.classList.add("is-refreshing")') && read("app.js").includes('refreshButton.classList.toggle("refresh-success", !failed)'), "Manual refresh must show animated loading and completion feedback.");
assert.ok(index.includes('id="refreshButton"') && index.indexOf('id="refreshButton"') < index.indexOf('id="themeToggle"') && index.slice(index.indexOf('class="mobile-utility-bar"'), index.indexOf('class="mobile-sidebar-backdrop"')).includes('id="refreshButton"'), "Refresh data must sit in the floating utility bar alongside the theme toggle.");
assert.ok(index.includes('id="openHistoryFromHeader"') && index.includes('data-open-history'), "Count history must have a top-level header launcher.");
assert.ok(!index.includes("page-history-launcher"), "Count history must not remain as a bottom-of-page launcher.");
assert.ok(index.includes("statsShareCanvas") && index.includes('id="statsShareDialog"') && index.includes('id="openStatsShareDialog"'), "The share card must open from a top-level button into its own modal.");
assert.ok(index.includes("share-card.js?v=20270102-modal-fix1"), "The Minecraft Discord share card must bust cached JavaScript.");
assert.ok(shareCard.includes('fitText("MINECRAFT DISCORD"') && !shareCard.includes("MINECRAFT COMMUNITY"), "The share card heading must read Minecraft Discord without redundant wording.");
assert.ok(shareCard.includes('"Press Start 2P", monospace') && shareCard.includes('"Manrope", system-ui, sans-serif') && shareCard.includes('"DM Sans", system-ui, sans-serif'), "The share card must use the dashboard typography.");
assert.ok(!shareCard.includes('ctx.fillStyle="#8a6237"') && !shareCard.includes('ctx.fillStyle="#b78b52"') && !shareCard.includes('rgba(22,42,29,.62)'), "The share card must not use opaque backing plates or heavy snapshot tiles.");
assert.ok(!index.includes('id="shareCardSection"') && !index.includes('>Share stats card</a>'), "The share card must not remain as an inline panel or sidebar destination.");
assert.ok(index.includes('id="mobileWidgetToggle"') && index.includes('id="mobileSidebarBackdrop"'), "The dashboard must provide a widget quick-toggle and backdrop, not a navigation hamburger.");
assert.ok(index.includes('id="mobileSidebar"') && index.includes("mobile-sidebar-open") && index.includes('aria-expanded'), "The dashboard widget panel must expose its expanded state.");
assert.ok(index.includes('class="mobile-utility-bar"') && index.includes('id="themeToggle"') && !index.slice(index.indexOf('class="mobile-utility-bar"'), index.indexOf('class="mobile-sidebar-backdrop"')).includes('mobile-status-card'), "The dashboard utility bar must keep theme and refresh controls without duplicating the page live indicator.");
assert.ok(!index.includes('mobileMenuToggle') && !archivePage.includes('mobileMenuToggle'), "Mobile pages must not retain the redundant hamburger navigation.");
for (const feature of [".mobile-utility-bar", ".mobile-widget-toggle", ".mobile-status-card", ".mobile-theme-toggle", ".mobile-sidebar-backdrop", ".mobile-sidebar-open", "prefers-reduced-motion:reduce"]) {
  assert.ok(read("mobile-experience.css").includes(feature), `Missing mobile quick-control styling: ${feature}`);
}
assert.ok(index.includes("statsShareNotice") && index.includes("statsShareNoticeTitle"), "The dashboard must include the prominent share fallback dialog.");
for (const feature of ["showNotice(\"Link copied!\"", "closeStatsShareNotice", "data-close-share-notice"]) {
  assert.ok(shareCard.includes(feature) || index.includes(feature), `Missing share notification modal behavior: ${feature}`);
}
for (const feature of ["stats-card-dialog", "stats-card-close", "share-notice-pop", "stats-share-dialog-open"]) {
  assert.ok(read("analytics-enhancements.css").includes(feature), `Missing share notification modal styling: ${feature}`);
}

assert.ok(index.includes("mobile-experience.css"), "The main dashboard must load the bespoke mobile experience stylesheet.");
assert.ok(archivePage.includes("mobile-changelogs.css") && read("mobile-changelogs.css").includes("@media (max-width:760px)") && read("mobile-changelogs.css").includes("NATIVE MOBILE APP LAYOUT"), "The changelog must use its dedicated native mobile app layout.");
assert.ok(archivePage.includes("mobile-experience.css") && archivePage.includes('class="mobile-utility-bar"') && archivePage.includes('id="themeToggle"') && !archivePage.slice(archivePage.indexOf('class="mobile-utility-bar"'), archivePage.indexOf('class="mobile-sidebar-backdrop"')).includes('mobile-status-card'), "The changelog utility bar must not duplicate the page live indicator.");
assert.ok(racePage.includes("mobile-experience.css"), "The standalone race must load the bespoke mobile experience stylesheet.");
const mobileExperience = read("mobile-experience.css");
assert.ok(read("analytics-enhancements.css").includes("Overworld-inspired resource blocks") && read("analytics-enhancements.css").includes('font-family:"Press Start 2P",monospace'), "Headline statistic cards must use the Minecraft resource-block treatment.");
  assert.ok(read("mobile-stats.css").includes("Keep the resource-block treatment tactile and readable on phones"), "Mobile statistic cards must retain the Minecraft resource-block treatment.");
  const mobileStats = read("mobile-stats.css");
for (const feature of [".server-hero", ".status-banner", ".range-buttons", ".stats article", ".member-chart-summary", ".stats-share-preview", "max-width:520px"]) {
  assert.ok(mobileStats.includes(feature), `Missing bespoke mobile dashboard feature: ${feature}`);
}
for (const feature of [".analytics-page .server-hero", ".analytics-page .stats", ".changelog-page .changelog-toolbar", ".race-page-header", ".race-live-details", "env(safe-area-inset-bottom)", "prefers-reduced-motion:reduce"]) {
  assert.ok(mobileExperience.includes(feature), `Missing mobile-first layout feature: ${feature}`);
}

assert.ok(archivePage.includes("changelogReader") && archivePage.includes("changelogNotifyDialog") && archivePage.includes("openChangelogNotifications"), "Changelog reader and notification dialogs must be present.");
assert.ok(archivePage.includes('rel="canonical" href="https://ryanfol94.github.io/statsdiscordmc.io/changelogs.html"') && archivePage.includes('property="og:title"') && archivePage.includes('property="og:description"') && archivePage.includes('property="og:url"') && archivePage.includes('name="twitter:card"'), "The changelog archive must have dedicated share-preview metadata.");
assert.ok(archivePage.includes('id="shareChangelogArchive"') && archive.includes("shareChangelogArchive"), "The changelog archive must provide a native share action.");
assert.ok(read("changelog-sw.js").includes("notificationclick"), "Changelog notifications must open the relevant archive entry when tapped.");
console.log("Website validation passed.");

for (const feature of ["race-page.css", "race-page.js", "rivalry-race.css", "rivalry-race.js"]) {
  assert.ok(racePage.includes(feature), `Missing standalone race asset: ${feature}`);
}
for (const feature of ["rivalryRace", "rivalryMinecraftLogo", "rivalryMarvelLogo", "rivalryTrackFill", "rivalryOurCount", "rivalryTheirCount"]) {
  assert.ok(racePage.includes(feature), `Missing standalone race element: ${feature}`);
}
for (const feature of ["DISCORD_STATS_API", "./data/data.json", "discord-member-count-updated", "discord-rival-count-updated", "navigator.clipboard", "refreshRaceData", "raceHistoryChart", "raceAchievements", "raceActivityFeed", "raceForecast", "raceShareCardButton", "raceSoundButton", "raceVictoryBanner", "HISTORY_KEY", "RECORDS_KEY", "downloadShareCard", "updateDayNight", "setWeather", "triggerSecretInteraction", "raceWeatherLayer", "raceSecretToast", "race-weather-snow", "race-weather-snowflake", "SNOWFALL", "dataset.phase", "updateMoonPhase", "updateSnowCover", "showAmbientMob", "scheduleShootingStar", "raceShootingStarLayer", "raceMobLayer"]) {
  assert.ok(raceScript.includes(feature), `Missing standalone race behavior: ${feature}`);
}
assert.ok(racePage.includes("raceEmbedSetupButton") && racePage.includes("raceEmbedSetup"), "The standalone race page must offer a Discord embed setup guide.");
assert.ok(racePage.includes("mobile-race.css"), "The standalone race page must load its dedicated mobile-first stylesheet.");
const mobileRace = read("mobile-race.css");
for (const feature of [".race-page-shell", ".race-page-contestants", ".race-live-details", ".race-feature-grid", ".race-record-grid", ".race-embed-dialog", "max-width:520px", "safe-area-inset-bottom"]) {
  assert.ok(mobileRace.includes(feature), `Missing bespoke mobile race feature: ${feature}`);
}
for (const feature of ["openEmbedSetup", "closeEmbedSetup", "data-close-embed-setup"]) {
  assert.ok(raceScript.includes(feature), `Missing Discord embed setup interaction: ${feature}`);
}
for (const feature of ["race-embed-dialog", "race-embed-steps", "race-embed-security"]) {
  assert.ok(read("race-page.css").includes(feature), `Missing Discord embed setup styling: ${feature}`);
}
assert.ok(index.includes("Open shareable live race"), "The sidebar must link to the shareable race page.");
assert.ok(racePage.includes("race-ambient-light") && racePage.includes("race-firefly-layer"), "The standalone race page must include ambient light and firefly layers.");
assert.ok(read("race-page.css").includes("race-firefly-drift") && read("race-page.css").includes('data-phase="sunset"'), "The race atmosphere must style fireflies and golden-hour transitions.");
assert.ok(read("race-page.css").includes("race-snow-fall") && read("race-page.css").includes("image-rendering:pixelated"), "Snow must use animated pixel-style flakes.");
assert.ok(racePage.includes("race-snow-cover") && read("race-page.css").includes("race-snow-cover"), "Snow must accumulate as a pixel-art ground layer.");
assert.ok(racePage.includes("raceMoon") && read("race-page.css").includes("--moon-shadow-clip"), "The Overworld moon must display changing lunar phases.");
assert.ok(racePage.includes("raceMobLayer") && raceScript.includes('"enderman"'), "Rare ambient Minecraft mob sightings must be available.");
assert.ok(racePage.includes("raceShootingStarLayer") && read("race-page.css").includes("race-shooting-star"), "Rare shooting stars must animate across the night sky.");
for (const feature of ["raceGapValue", "raceProgressBar", "raceRecordPeak", "raceRecordLead", "raceRecordClosest", "raceRecordFirst", "raceHistoryChart", "raceAchievements", "raceActivityFeed", "raceForecast", "raceShareCardButton", "raceSoundButton"]) {
  assert.ok(racePage.includes(feature), `Missing standalone race feature: ${feature}`);
}
for (const feature of ["race-feature-grid", "race-achievement", "race-victory-pop", "race-burst", "data-cycle", "race-activity-feed", "race-portal-link", "race-weather-layer", "race-secret-toast", "race-secret-bounce"]) {
  assert.ok(read("race-page.css").includes(feature), `Missing race feature styling: ${feature}`);
}

assert.ok(read("analytics-enhancements.css").includes("Keep the Minecraft pixel styling, but use a clean display face for the actual figures") && read("analytics-enhancements.css").includes('font-family:system-ui,-apple-system,"Segoe UI",sans-serif!important'), "Headline statistic figures must use clear, tabular sans-serif numerals while retaining the pixel-themed card styling.");
assert.ok(read("mobile-stats.css").includes("Mobile figures: retain pixel labels, prioritise clear, stable numerals"), "Mobile headline statistic figures must use the more readable numeral treatment.");

assert.ok(read("race-page.css").includes("Clear, high-contrast numerals for race counts and records") && read("race-page.css").includes('font-family:system-ui,-apple-system,"Segoe UI",sans-serif!important'), "Race counts, detail values and records must use clear tabular numerals.");
assert.ok(read("mobile-race.css").includes("Keep race figures crisp on small screens"), "Mobile race figures must retain the readable numeral treatment.");

assert.ok(read("analytics-enhancements.css").includes("Animated Minecraft resource cards") && read("analytics-enhancements.css").includes("@keyframes stat-block-arrive") && read("analytics-enhancements.css").includes("prefers-reduced-motion:reduce"), "Minecraft stat cards must have staggered entrance animation, hover polish and reduced-motion support.");
assert.ok(read("mobile-stats.css").includes("staggered resource-card motion"), "Mobile stat cards must retain touch-friendly animation behaviour.");

assert.ok(read("analytics-enhancements.css").includes("@keyframes stat-block-drop") && read("analytics-enhancements.css").includes("@keyframes stat-number-pop") && read("analytics-enhancements.css").includes("rotateX(3deg)"), "Stat cards must use pronounced block-drop, number-pop and 3D hover animations.");

assert.ok(read("app.js").includes("setAnimatedStatValue") && read("app.js").includes("requestAnimationFrame(tick)") && read("app.js").includes("prefers-reduced-motion: reduce"), "Headline stat values must animate like XP when they load or change and respect reduced motion.");
assert.ok(read("analytics-enhancements.css").includes("Subtle Minecraft XP polish") && read("analytics-enhancements.css").includes("repeating-linear-gradient(90deg,#58d83e") && read("analytics-enhancements.css").includes("xp-number-glint"), "The milestone meter must use a Minecraft XP-bar treatment and stat cards a gentle value-update glow.");
assert.ok(index.includes("analytics-enhancements.css?v=20270102-date-compare-modal1") && index.includes("mobile-stats.css?v=20270102-hidden-mobs3") && index.includes("app.js?v=20270102-jukebox-icon1"), "The dashboard styling and scripts must bust cached assets after the latest visual update.");

assert.ok(index.includes('id="pickaxeLoader"') && index.includes('id="minecraftEasterToast"') && index.includes('id="creeperPeek"') && index.includes('id="secretCube"'), "The dashboard must include the pickaxe loader and discoverable Minecraft easter-egg targets.");
assert.ok(read("app.js").includes("setPickaxeLoading(true)") && read("app.js").includes("setPickaxeLoading(false)") && read("app.js").includes("setupMinecraftEasterEggs") && read("app.js").includes("Legendary Grass Block"), "Loading feedback and both Minecraft easter eggs must be wired to real interactions.");
assert.ok(read("analytics-enhancements.css").includes("@keyframes pickaxe-mine") && read("analytics-enhancements.css").includes("creeper-peeking") && read("analytics-enhancements.css").includes("easter-toast-pop") && read("analytics-enhancements.css").includes("prefers-reduced-motion:reduce"), "Pickaxe loading and easter eggs must be styled and respect reduced motion.");
assert.ok(index.includes("analytics-enhancements.css?v=20270102-date-compare-modal1") && index.includes("mobile-stats.css?v=20270102-hidden-mobs3") && index.includes("app.js?v=20270102-jukebox-icon1"), "Pickaxe and all hidden encounter assets must bust browser caches.");


assert.ok(!/easterChicken|easterSlime|easterTnt|easter-chicken|easter-slime|easter-tnt|chicken-wander|slime-hop|tnt-rumble|tnt-pixel-rumble/.test(read("app.js") + read("analytics-enhancements.css")), "Chicken, slime and TNT encounters must be fully removed.");
for (const feature of ["easterJukebox", "easterPortal", "portalFlash", "triggerEncounter"]) {
  assert.ok(read("app.js").includes(feature), `Missing retained Minecraft encounter: ${feature}`);
}
assert.ok(read("app.js").includes('id:"easterJukebox", label:"A hidden jukebox", glyph:"", className:"easter-jukebox"') && read("analytics-enhancements.css").includes("Invicon_Jukebox.png"), "The jukebox easter egg must display the Minecraft inventory sprite.");
assert.ok(read("app.js").includes('glyph:"", className:"easter-portal"') && read("analytics-enhancements.css").includes(".easter-portal::before") && read("analytics-enhancements.css").includes(".easter-portal::after") && read("analytics-enhancements.css").includes("nether-portal-icon-flow"), "The portal easter egg must use a custom animated Minecraft Nether Portal icon.");
for (const feature of ["portal-ripple", "easter-jukebox"]) {
  assert.ok(read("analytics-enhancements.css").includes(feature), `Missing retained encounter animation: ${feature}`);
}
assert.ok(read("app.js").includes("konamiCode") && read("app.js").includes('"ArrowUp","ArrowUp","ArrowDown","ArrowDown","ArrowLeft","ArrowRight","ArrowLeft","ArrowRight","b","a"') && read("app.js").includes("konami-unlocked"), "The classic Konami code must unlock the temporary secret mode.");
assert.ok(read("app.js").includes("playJukeboxDiscoverySound") && read("app.js").includes("AudioContextClass") && read("app.js").includes("oscillator.type = \"square\""), "The jukebox must play its original synthesised discovery sound only after interaction.");
assert.ok(read("light-mode-contrast.css").includes("Minecraft-green glint") && read("light-mode-contrast.css").includes("background-position:-130% 0") && read("light-mode-contrast.css").includes("prefers-reduced-motion:reduce"), "Interactive cards and controls must have a restrained enchanted hover glint with reduced-motion support.");
assert.ok(index.includes("analytics-enhancements.css?v=20270102-date-compare-modal1") && index.includes("mobile-stats.css?v=20270102-hidden-mobs3") && index.includes("app.js?v=20270102-jukebox-icon1"), "Dashboard asset changes must bust browser caches.");


assert.ok(app.includes("activeLoadPromise") && app.includes("if (activeLoadPromise) return activeLoadPromise"), "Dashboard refreshes must be deduplicated so slow requests cannot stack.");
assert.ok(app.includes("LOCAL_HISTORY_CACHE_MS") && app.includes('fetch(file, {cache:"no-cache"') && app.includes("loadLocalHistory(showSpinner)"), "The dashboard must reuse its saved snapshot between five-minute refreshes and force revalidation on manual refresh.");
assert.ok(app.includes("5 * 60_000") && app.includes("timed out after ${Math.round(timeoutMs / 1000)} seconds"), "Dashboard polling must match the five-minute collection cadence and report the actual request timeout.");
assert.ok(app.includes("discord-stats-startup-recovery-v1") && app.includes("}, 3000)") && app.includes("window.location.reload()"), "A stalled initial dashboard load must trigger one guarded automatic reload after three seconds.");
assert.ok(app.includes("if (!document.hidden) load()") && app.includes("lastLoadCompletedAt"), "The dashboard must pause background refreshes and catch up when the tab becomes visible.");
assert.ok(archive.includes("fetchChangelogFeed") && archive.includes("ARCHIVE_TIMEOUT_MS") && archive.includes("AbortController") && archive.includes("await response.json()"), "Changelog API requests must remain timed out through response-body parsing.");
assert.ok(!archive.includes("changelogBadgeObserver") && archive.includes("classifyRenderedChangelogBadges();"), "Changelog badges must be classified after rendering without a document-wide mutation observer.");
assert.ok(read("site-extras.js").includes("minecraft-changelogs-cache-v1") && read("site-extras.js").includes("setTimeout(()=>controller.abort(),8000)"), "Global search must reuse the saved archive and bound its optional remote request.");
assert.ok(read("site-extras.js").includes("items.slice(0,18)") && read("site-extras.js").includes("remoteChangelogs.forEach"), "Global search must continue rendering remote changelog matches.");
assert.ok(raceScript.includes('getJson("./data/data.json","no-cache")') && raceScript.includes("invitePromise||loadMinecraftInvite()"), "The race page must revalidate its saved snapshot and avoid duplicate invite fallback requests.");
assert.ok(read("rivalry-race.js").includes("if (!document.hidden) refreshMarvelCount()"), "The sidebar race must pause external polling in hidden tabs.");
assert.ok(archive.includes("ARCHIVE_CACHE_KEY") && archive.includes("Showing the last saved archive"), "Changelogs must retain a device-local fallback when the live feed is unavailable.");
assert.ok(archivePage.includes("changelogs.js?v=20270102-modal-system1") && archivePage.includes("site-extras.js?v=20270102-reliability-speed1"), "Changelog reliability changes must bust cached JavaScript.");
assert.ok(raceScript.includes("if(!document.hidden)refreshRaceData(false)") && raceScript.includes("visibilitychange"), "The standalone race page must avoid unnecessary background refreshes and catch up when visible.");


// Every local script and stylesheet referenced by the three public pages must exist.
for (const [pagePath, pageHtml] of [["index.html", index], ["changelogs.html", archivePage], ["race.html", racePage]]) {
  const seen = new Set();
  for (const match of pageHtml.matchAll(/(?:src|href)=["'](\.{1,2}\/[^"']+)["']/g)) {
    const asset = match[1].split(/[?#]/)[0];
    if (!/\.(?:js|css|png|svg|json|webp|woff2?)$/i.test(asset)) continue;
    if (seen.has(asset)) continue;
    seen.add(asset);
    assert.ok(fs.existsSync(asset), `${pagePath} references a missing local asset: ${asset}`);
  }
  const ids = [...pageHtml.matchAll(/\bid=["']([^"']+)["']/g)].map(match => match[1]);
  assert.equal(new Set(ids).size, ids.length, `${pagePath} contains duplicate element IDs.`);
}

assert.ok(read("app.js").includes("for (let i = 0; i < 24; i++)") && read("app.js").includes("Math.cos(angle) * 112"), "Member milestone celebrations must use a wider, denser pixel burst.");
assert.ok(read("analytics-enhancements.css").includes("milestone-rays") && read("analytics-enhancements.css").includes("milestone-frame-spin") && read("analytics-enhancements.css").includes("milestone-frame-pulse") && read("analytics-enhancements.css").includes("prefers-reduced-motion:reduce"), "Member milestone celebrations must have layered emerald flares and reduced-motion support.");
assert.ok(index.includes("analytics-enhancements.css?v=20270102-date-compare-modal1"), "Member milestone visual enhancements must bust the dashboard stylesheet cache.");
