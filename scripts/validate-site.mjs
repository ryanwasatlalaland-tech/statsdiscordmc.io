import fs from "node:fs";
import assert from "node:assert/strict";
const read = path => fs.readFileSync(path, "utf8");
const index = read("index.html");
const archivePage = read("changelogs.html");
const app = read("app.js");
const archive = read("changelogs.js");
const extras = read("site-extras.js");
assert.match(index, /analytics-plus\.js/);
assert.match(index, /site-extras\.js/);
assert.match(index, /site-extras\.css/);
assert.match(archivePage, /site-extras\.js/);
assert.match(archivePage, /site-extras\.css/);
assert.match(index, /config\.js/);
assert.match(app, /\/refresh/);
assert.match(app, /\/stats/);
assert.match(app, /renderLifetimeGrowthChart/);
assert.match(archive, /sanitiseArticleHtml/);
assert.match(archive, /safeArticleUrl/);
assert.match(archive, /minecraft-changelog-saved/);
assert.match(archive, /addVersionCompare/);
for (const feature of ["qualityScore","periodOverlayChart","growthForecast","milestoneHistory","weeklyReport","annotationForm","shareCardButton","globalSearchDialog","releaseTimeline","movePanel","minecraft-changelogs-last-visit","realmAnnotations","function movePanel("]) {
  assert.ok(extras.includes(feature), `Missing site extra: ${feature}`);
}

assert.equal((extras.match(/function makeShareCard\(\)/g) || []).length, 1, "Share card must have exactly one implementation");
assert.match(extras, /member_count/);
assert.match(extras, /online_count/);
assert.match(extras, /window\.updateSiteExtras = payload/);
assert.match(extras, /payload\.data\?\.history/);
assert.match(extras, /discord-stats-load-failed/);
assert.match(extras, /The dashboard responded, but no usable member-history rows/);
assert.match(app, /window\.__discordStatsPayload = payload/);
assert.match(app, /window\.updateSiteExtras\(payload\)/);
assert.match(app, /discord-stats-load-failed/);
console.log("Website validation passed.");
