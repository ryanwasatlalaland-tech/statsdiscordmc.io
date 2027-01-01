import fs from "node:fs";
import assert from "node:assert/strict";

const read = path => fs.readFileSync(path, "utf8");
const index = read("index.html");
const archivePage = read("changelogs.html");
const app = read("app.js");
const archive = read("changelogs.js");
const extras = read("site-extras.js");

// Core pages and their required assets.
assert.match(index, /analytics-plus\\.js/);
assert.match(index, /site-extras\\.js/);
assert.match(index, /site-extras\\.css/);
assert.match(index, /config\\.js/);
assert.match(archivePage, /site-extras\\.js/);
assert.match(archivePage, /site-extras\\.css/);

// Live API refresh and committed-history fallback remain in the main dashboard.
for (const feature of ["loadLocalHistory", "mergeHistory", "fetchApiJson", "/refresh", "/stats", "./data/data.json"]) {
  assert.ok(app.includes(feature), `Missing core data feature: ${feature}`);
}
assert.ok(
  app.indexOf("const localData = await loadLocalHistory()") <
    app.indexOf("payload = await fetchApiJson"),
  "The committed snapshot must be loaded before the live API request."
);
assert.match(app, /fetchApiJson\\([\\s\\S]*?8000\\)/);

// Changelog safety and saved features remain intact.
for (const feature of ["sanitiseArticleHtml", "safeArticleUrl", "minecraft-changelog-saved", "addVersionCompare"]) {
  assert.ok(archive.includes(feature), `Missing changelog feature: ${feature}`);
}

// Keep the site-wide search and changelog timeline, but remove the broken
// analytics/community insights panels and their data-loading code.
for (const feature of ["globalSearchDialog", "releaseTimeline", "minecraft-changelogs-last-visit"]) {
  assert.ok(extras.includes(feature), `Missing retained site extra: ${feature}`);
}
assert.doesNotMatch(app, /renderGrowthInsights|growthInsights|insightPeriods|renderLifetimeGrowthChart/);
assert.doesNotMatch(extras, /Community insights|qualityScore|growthForecast|weeklyReportDownload|shareCardButton|buildDashboard|loadSavedSnapshot|renderInsights|updateSiteExtras/);

console.log("Website validation passed.");
