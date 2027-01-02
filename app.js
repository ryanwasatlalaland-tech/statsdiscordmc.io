const charts = {};
let activeLoadPromise = null;
let lastLoadCompletedAt = 0;
const LOCAL_HISTORY_CACHE_MS = 5 * 60 * 1000;
let localHistoryCache = null;
let localHistoryCacheAt = 0;
const byId = id => document.getElementById(id);
const fmt = value => Number(value || 0).toLocaleString();
const signed = value => `${Number(value) > 0 ? "+" : ""}${Number(value || 0).toLocaleString()}`;

const statCountAnimations = new WeakMap();
function setAnimatedStatValue(element, nextText) {
  if (!element) return;
  const text = String(nextText);
  const match = text.match(/^([+-]?)([\\d,]+(?:\\.\\d+)?)(.*)$/);
  if (!match || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    const prior = element.textContent;
    element.textContent = text;
    if (prior !== text && match) {
      element.classList.remove("xp-number-updated");
      void element.offsetWidth;
      element.classList.add("xp-number-updated");
    }
    element.dataset.statValue = text;
    return;
  }
  const target = Number(match[1].replace("+","") + match[2].replace(/,/g,""));
  if (!Number.isFinite(target)) { element.textContent = text; return; }
  const decimals = (match[2].split(".")[1] || "").length;
  const prefix = match[1] === "+" ? "+" : "";
  const suffix = match[3];
  const previousText = element.dataset.statValue || element.textContent;
  const previousMatch = previousText.match(/^([+-]?)([\\d,]+(?:\\.\\d+)?)(.*)$/);
  const start = previousMatch ? Number(previousMatch[1].replace("+","") + previousMatch[2].replace(/,/g,"")) : 0;
  const previousFrame = statCountAnimations.get(element);
  if (previousFrame) cancelAnimationFrame(previousFrame);
  if (previousText === text) return;
  const duration = 720;
  const started = performance.now();
  element.dataset.statValue = text;
  element.classList.remove("xp-number-updated");
  void element.offsetWidth;
  element.classList.add("xp-number-updated");
  const tick = now => {
    const progress = Math.min(1, (now - started) / duration);
    const eased = 1 - Math.pow(1 - progress, 3);
    const value = start + (target - start) * eased;
    const formatted = value.toLocaleString(undefined, {minimumFractionDigits:decimals, maximumFractionDigits:decimals});
    element.textContent = `${prefix}${formatted}${suffix}`;
    if (progress < 1) {
      statCountAnimations.set(element, requestAnimationFrame(tick));
    } else {
      element.textContent = text;
      statCountAnimations.delete(element);
    }
  };
  statCountAnimations.set(element, requestAnimationFrame(tick));
}

const escapeHtml = value => String(value ?? "").replace(/[&<>'"]/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;","'":"&#39;",'"':"&quot;"}[c]));
const FIVE_MINUTES = 5 * 60 * 1000;
const GAP_LIMIT = 10 * 60 * 1000;
let fullPayload = null;
let selectedRange = "24h";



const THEME_KEY = "discord-stats-theme";

function applySiteTheme(theme, rerender = false) {
  const dark = theme !== "light";
  const resolved = dark ? "dark" : "light";
  document.documentElement.dataset.theme = resolved;
  document.documentElement.style.colorScheme = resolved;

  try {
    localStorage.setItem(THEME_KEY, resolved);
  } catch {}

  const button = byId("themeToggle");
  if (button) {
    button.classList.toggle("is-light", !dark);
    button.setAttribute("aria-pressed", String(dark));
    const icon = button.querySelector(".theme-icon");
    const nextLabel = dark ? "Switch to light mode" : "Switch to dark mode";
    if (icon) icon.textContent = dark ? "☀" : "☾";
    button.setAttribute("aria-label", nextLabel);
    button.setAttribute("title", nextLabel);
  }

  if (window.Chart) {
    Chart.defaults.color = dark ? "#94a099" : "#52645a";
    Chart.defaults.borderColor = dark ? "#26312b" : "#d4e0d7";
  }

  if (rerender && fullPayload) render(fullPayload);
}

function initialSiteTheme() {
  try {
    return localStorage.getItem(THEME_KEY) ||
      (matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark");
  } catch {
    return "dark";
  }
}

function ensureMessageActivityPanel() {
  if (byId("messageActivityPanel")) return;
  const panel = document.createElement("section");
  panel.id = "messageActivityPanel";
  panel.className = "panel message-activity-panel";
  panel.innerHTML = `
    <div class="panel-head">
      <div>
        <h2>Message activity</h2>
        <p>Discord's relative message activity score. This is not a literal message count.</p>
      </div>
      <span id="messageActivityFreshness">Waiting for Discord…</span>
    </div>
    <div class="activity-stats">
      <article><span>Current score</span><strong id="activityCurrent">—</strong><small>Latest activity bin</small></article>
      <article><span>Average score</span><strong id="activityAverage">—</strong><small>Across supplied bins</small></article>
      <article><span>Peak score</span><strong id="activityPeak">—</strong><small>Highest supplied bin</small></article>
      <article><span>Lowest score</span><strong id="activityMinimum">—</strong><small>Lowest supplied bin</small></article>
    </div>
    <div class="chart-wrap large"><canvas id="messageActivityChart"></canvas></div>
  `;
  const target = byId("diagnostics") || document.querySelector(".members") || document.querySelector("footer");
  if (target?.parentNode) target.parentNode.insertBefore(panel, target);
  else document.querySelector("main")?.appendChild(panel);
}

function renderMessageActivity(payload) {
  ensureMessageActivityPanel();
  const activity = payload.messageActivity || payload.activity || {};
  const bins = Array.isArray(activity.bins) ? activity.bins.map(Number).filter(Number.isFinite) : [];
  const updatedAt = activity.lastUpdated || activity.updatedAt || null;
  const current = Number.isFinite(Number(activity.current)) ? Number(activity.current) : bins.at(-1);
  const average = Number.isFinite(Number(activity.average)) ? Number(activity.average) : (bins.length ? bins.reduce((a,b)=>a+b,0)/bins.length : null);
  const peak = Number.isFinite(Number(activity.peak)) ? Number(activity.peak) : (bins.length ? Math.max(...bins) : null);
  const minimum = Number.isFinite(Number(activity.minimum)) ? Number(activity.minimum) : (bins.length ? Math.min(...bins) : null);

  byId("activityCurrent").textContent = current == null ? "—" : current.toFixed(0);
  byId("activityAverage").textContent = average == null ? "—" : average.toFixed(1);
  byId("activityPeak").textContent = peak == null ? "—" : peak.toFixed(0);
  byId("activityMinimum").textContent = minimum == null ? "—" : minimum.toFixed(0);
  byId("messageActivityFreshness").textContent = updatedAt ? `Discord updated ${new Date(updatedAt).toLocaleString()}` : "No activity timestamp";

  const end = updatedAt ? new Date(updatedAt).getTime() : Date.now();
  const data = bins.map((value, index) => ({
    x: end - (bins.length - 1 - index) * 60 * 60 * 1000,
    y: value
  }));

  makeChart("messageActivityChart", {
    type:"line",
    data:{datasets:[{
      label:"Message activity score",
      data,
      borderColor:"#ffcc33",
      backgroundColor:"rgba(255,204,51,.25)",
      fill:true,
      tension:.25,
      pointRadius:bins.length > 72 ? 0 : 2,
      pointHoverRadius:5
    }]},
    options:{
      responsive:true,
      maintainAspectRatio:false,
      interaction:{intersect:false,mode:"nearest"},
      plugins:{
        legend:{display:false},
        tooltip:{callbacks:{
          title:items=>items.length ? new Date(items[0].raw.x).toLocaleString() : "",
          label:ctx=>`Activity score: ${ctx.raw.y}`,
          afterLabel:()=>"Relative Discord activity, not messages"
        }}
      },
      scales:{
        x:{type:"linear",grid:{display:false},ticks:{maxTicksLimit:8,callback:value=>new Date(value).toLocaleString(undefined,{month:"short",day:"numeric",hour:"2-digit"})}},
        y:{suggestedMin:0,suggestedMax:100,ticks:{precision:0},grid:{color:document.documentElement.dataset.theme==="light"?"rgba(36,105,92,.18)":"rgba(154,224,206,.20)"}}
      }
    }
  });
}

function applyChartTheme(){
  if (!window.Chart) return;
  const light = document.documentElement.dataset.theme === "light";
  Chart.defaults.color = light ? "#244f45" : "#e8fff5";
  Chart.defaults.borderColor = light ? "rgba(36,105,92,.20)" : "rgba(154,224,206,.22)";
  Chart.defaults.font.family = "DM Sans";
  Chart.defaults.font.size = 12;
  Chart.defaults.plugins.legend.labels.color = light ? "#244f45" : "#effff8";
  Chart.defaults.plugins.legend.labels.padding = 16;
  Chart.defaults.plugins.tooltip.backgroundColor = light ? "#173c35" : "#071714";
  Chart.defaults.plugins.tooltip.titleColor = "#ffffff";
  Chart.defaults.plugins.tooltip.bodyColor = "#effff8";
  Chart.defaults.plugins.tooltip.borderColor = light ? "#3c8a78" : "#58d6b1";
  Chart.defaults.plugins.tooltip.borderWidth = 1;
  Chart.defaults.plugins.tooltip.padding = 11;
}
applyChartTheme();

function chartPaletteForCanvas(canvas){
  const lightTheme = document.documentElement.dataset.theme === "light";
  return {
    text:lightTheme ? "#244f45" : "#edf6ee",
    muted:lightTheme ? "#335f54" : "#c8d8cc",
    grid:lightTheme ? "rgba(36,105,92,.20)" : "rgba(205,226,210,.18)",
    tooltipBg:lightTheme ? "#173c35" : "#101b17",
    tooltipText:"#effff8"
  };
}

function readableScales(canvas, extra = {}){
  const p = chartPaletteForCanvas(canvas);
  return {
    x:{
      grid:{color:p.grid},
      ticks:{color:p.text,font:{weight:"700"}},
      title:{color:p.text,font:{weight:"800"}},
      ...extra.x
    },
    y:{
      grid:{color:p.grid},
      ticks:{color:p.text,font:{weight:"700"}},
      title:{color:p.text,font:{weight:"800"}},
      ...extra.y
    }
  };
}

function readablePlugins(canvas, extra = {}){
  const p = chartPaletteForCanvas(canvas);
  return {
    legend:{
      labels:{
        color:p.text,
        font:{weight:"700"},
        padding:16
      }
    },
    tooltip:{
      backgroundColor:p.tooltipBg,
      titleColor:p.tooltipText,
      bodyColor:p.tooltipText,
      borderColor:p.text,
      borderWidth:1,
      padding:11
    },
    ...extra
  };
}


function makeChart(id, config) {
  if (charts[id]) charts[id].destroy();
  const canvas = byId(id);
  if (!window.Chart || !canvas) {
    if (canvas) {
      const note = document.createElement("p");
      note.className = "chart-unavailable";
      note.textContent = "Charts are temporarily unavailable. Refresh the page or check your connection.";
      canvas.replaceWith(note);
    }
    return;
  }
  const palette = chartPaletteForCanvas(canvas);
  config.options = config.options || {};
  config.options.plugins = config.options.plugins || {};

  config.options.plugins.tooltip = {
    ...(config.options.plugins.tooltip || {}),
    backgroundColor: palette.tooltipBg,
    titleColor: palette.tooltipText,
    bodyColor: palette.tooltipText,
    borderColor: palette.text,
    borderWidth: 1,
    padding: 11
  };

  if (config.options.plugins.legend?.display !== false) {
    config.options.plugins.legend = {
      ...(config.options.plugins.legend || {}),
      labels: {
        ...((config.options.plugins.legend || {}).labels || {}),
        color: palette.text,
        font: {
          ...(((config.options.plugins.legend || {}).labels || {}).font || {}),
          weight: "700"
        }
      }
    };
  }

  const scales = config.options.scales || {};
  for (const axis of Object.values(scales)) {
    axis.grid = {
      ...(axis.grid || {}),
      color: axis.grid?.display === false ? axis.grid.color : palette.grid
    };
    axis.ticks = {
      ...(axis.ticks || {}),
      color: palette.text,
      font: {
        ...((axis.ticks || {}).font || {}),
        weight: "700"
      }
    };
    if (axis.title) {
      axis.title = {
        ...axis.title,
        color: palette.text,
        font: {...(axis.title.font || {}), weight: "800"}
      };
    }
  }

  for (const dataset of config.data?.datasets || []) {
    dataset.borderWidth = Math.max(Number(dataset.borderWidth || 0), 3);
    dataset.pointHoverRadius = Math.max(Number(dataset.pointHoverRadius || 0), 5);
  }

  charts[id] = new Chart(canvas, config);
}

function rangeMilliseconds(range) {
  return ({"1h":3600000,"6h":21600000,"24h":86400000,"7d":604800000,"30d":2592000000})[range] || Infinity;
}

function filterHistory(history, range = selectedRange) {
  if (range === "all") return history;
  const cutoff = Date.now() - rangeMilliseconds(range);
  return history.filter(point => new Date(point.time).getTime() >= cutoff);
}

function median(values) {
  const sorted = values.map(Number).filter(Number.isFinite).sort((a, b) => a - b);
  if (!sorted.length) return null;
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2
    ? sorted[middle]
    : (sorted[middle - 1] + sorted[middle]) / 2;
}

function memberMedianNear(history, timestamp, radius = 20 * 60 * 1000) {
  const values = history
    .filter(point => Math.abs(new Date(point.time).getTime() - timestamp) <= radius)
    .map(point => point.members);

  return median(values);
}

function closestReading(history, timestamp, maxDistance = 45 * 60 * 1000) {
  let closest = null;
  let closestDistance = Infinity;

  for (const point of history) {
    const time = new Date(point.time).getTime();
    if (!Number.isFinite(time)) continue;

    const distance = Math.abs(time - timestamp);
    if (distance < closestDistance) {
      closest = point;
      closestDistance = distance;
    }
  }

  return closestDistance <= maxDistance ? closest : null;
}

function changeSince(history, duration) {
  const ordered = [...history]
    .filter(point => Number.isFinite(new Date(point.time).getTime()) && Number.isFinite(Number(point.members)))
    .sort((a, b) => new Date(a.time) - new Date(b.time));

  const latest = ordered.at(-1);
  if (!latest) return null;

  const latestTime = new Date(latest.time).getTime();
  const targetTime = latestTime - duration;
  const baseline = closestReading(ordered, targetTime);

  // Do not silently compare against the oldest reading when the proper
  // 24-hour baseline is missing. That was the cause of incorrect swings.
  if (!baseline) return null;

  // Discord invite member totals are approximate and can jump between
  // requests. Use local medians around both endpoints to reduce noise.
  const currentMembers =
    memberMedianNear(ordered, latestTime, 20 * 60 * 1000) ??
    Number(latest.members);

  const baselineTime = new Date(baseline.time).getTime();
  const baselineMembers =
    memberMedianNear(ordered, baselineTime, 20 * 60 * 1000) ??
    Number(baseline.members);

  return Math.round(currentMembers - baselineMembers);
}

function allTimeChange(history) {
  const ordered = history
    .map(normaliseHistoryPoint)
    .filter(Boolean)
    .sort((a, b) => new Date(a.time) - new Date(b.time));

  if (ordered.length < 2) return null;

  const firstTime = new Date(ordered[0].time).getTime();
  const lastTime = new Date(ordered.at(-1).time).getTime();

  // Use medians near the beginning and end of the complete dataset so one
  // approximate Discord invite reading cannot distort the all-time result.
  const startingMembers =
    memberMedianNear(ordered, firstTime, 30 * 60 * 1000) ??
    Number(ordered[0].members);

  const currentMembers =
    memberMedianNear(ordered, lastTime, 30 * 60 * 1000) ??
    Number(ordered.at(-1).members);

  return {
    change: Math.round(currentMembers - startingMembers),
    startingMembers: Math.round(startingMembers),
    currentMembers: Math.round(currentMembers),
    firstTime,
    lastTime
  };
}

function ageLabel(ms) {
  const seconds = Math.max(0, Math.floor(ms / 1000));
  if (seconds < 60) return `${seconds}s ago`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ${minutes % 60}m ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

function statusForAge(age) {
  if (age <= 10 * 60 * 1000) return {label:"Live", className:"live"};
  if (age <= 20 * 60 * 1000) return {label:"Delayed", className:"warning"};
  return {label:"Offline", className:"offline"};
}

function setStatus(latestTime) {
  const age = Date.now() - new Date(latestTime).getTime();
  const status = statusForAge(age);
  // Status indicators are optional presentation elements. The dashboard's
  // floating utility bar no longer contains its duplicate tracker card.
  const trackerStatus = byId("trackerStatus");
  const statusSmall = byId("statusSmall");
  const bannerStatus = byId("bannerStatus");
  const bannerAge = byId("bannerAge");
  const dataAge = byId("dataAge");
  if (trackerStatus) trackerStatus.textContent = status.label;
  if (statusSmall) statusSmall.textContent = `Updated ${ageLabel(age)}`;
  if (bannerStatus) bannerStatus.textContent = status.label === "Live" ? "Tracker is live" : status.label === "Delayed" ? "Tracker update is delayed" : "Tracker may be offline";
  if (bannerAge) bannerAge.textContent = `Last data ${ageLabel(age)}`;
  if (dataAge) dataAge.textContent = ageLabel(age);
  for (const id of ["statusDot", "bannerDot"]) {
    const dot = byId(id);
    if (dot) dot.className = `pulse ${status.className}`;
  }
  const statusBanner = byId("statusBanner");
  if (statusBanner) statusBanner.className = `status-banner ${status.className}`;
}

function insertGapPoints(history) {
  const output = [];
  for (let i = 0; i < history.length; i++) {
    const current = history[i];
    if (i > 0) {
      const previous = history[i - 1];
      const previousTime = new Date(previous.time).getTime();
      const currentTime = new Date(current.time).getTime();
      if (currentTime - previousTime > GAP_LIMIT) {
        output.push({time:new Date(previousTime + 1).toISOString(), members:null, online:null, gap:true});
      }
    }
    output.push(current);
  }
  return output;
}

function countMissingIntervals(history) {
  let missing = 0;
  for (let i = 1; i < history.length; i++) {
    const gap = new Date(history[i].time) - new Date(history[i - 1].time);
    if (gap > GAP_LIMIT) missing += Math.max(1, Math.round(gap / FIVE_MINUTES) - 1);
  }
  return missing;
}

function pointTooltip(context, field) {
  const point = context.raw;
  if (!point || point.y == null) return "No reading collected";
  const source = point.source;
  const share = source.members ? (source.online / source.members * 100).toFixed(2) : "0.00";
  return [
    `${field}: ${fmt(point.y)}`,
    `Members: ${fmt(source.members)}`,
    `Online: ${fmt(source.online)} (${share}%)`,
    `Change: ${signed(source.change || 0)}`
  ];
}

function chartData(history, key) {
  return insertGapPoints(history).map(point => ({
    x: new Date(point.time).getTime(),
    y: point[key] == null ? null : Number(point[key]),
    source: point
  }));
}

function timeScaleOptions() {
  return {
    type:"linear",
    grid:{display:false},
    ticks:{maxTicksLimit:8, callback:value => new Date(value).toLocaleString(undefined, selectedRange === "1h" || selectedRange === "6h" ? {hour:"2-digit",minute:"2-digit"} : {month:"short",day:"numeric",hour:"2-digit"})}
  };
}

function renderHeatmap(history) {
  const host = byId("heatmap");
  if (!host) return;

  const buckets = Array.from({length:7}, () => Array.from({length:24}, () => []));
  const points = Array.isArray(history) ? history : [];

  for (const point of points) {
    const time = point?.time ?? point?.timestamp ?? point?.date ?? point?.createdAt;
    const online = Number(
      point?.online ??
      point?.onlineCount ??
      point?.presenceCount ??
      point?.approximate_presence_count ??
      point?.online_count
    );
    const date = new Date(time);

    if (!Number.isFinite(date.getTime()) || !Number.isFinite(online)) continue;
    buckets[date.getDay()][date.getHours()].push(online);
  }
  const values = buckets.flat().map(items => items.length ? items.reduce((a,b)=>a+b,0)/items.length : null).filter(v => v !== null);
  const min = values.length ? Math.min(...values) : 0;
  const max = values.length ? Math.max(...values) : 1;
  const days = ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"];
  let html = `<div class="heat-corner"></div>${Array.from({length:24},(_,h)=>`<div class="heat-hour">${h % 3 === 0 ? String(h).padStart(2,"0") : ""}</div>`).join("")}`;
  for (let day = 0; day < 7; day++) {
    html += `<div class="heat-day">${days[day]}</div>`;
    for (let hour = 0; hour < 24; hour++) {
      const items = buckets[day][hour];
      const value = items.length ? items.reduce((a,b)=>a+b,0)/items.length : null;
      const intensity = value === null ? 0 : Math.max(.08, (value - min) / Math.max(1, max - min));
      html += `<div class="heat-cell ${value === null ? "empty" : ""}" style="--heat:${intensity}" title="${days[day]} ${String(hour).padStart(2,"0")}:00 · ${value === null ? "No data" : `${fmt(Math.round(value))} average online`}"></div>`;
    }
  }
  host.innerHTML = html;
}


function renderServerBadges(server) {
  const container = byId("serverBadges");
  if (!container) return;

  const features = new Set(
    [
      ...(Array.isArray(server?.features) ? server.features : []),
      ...(Array.isArray(server?.profileFeatures) ? server.profileFeatures : [])
    ].map(value => String(value).toUpperCase())
  );

  const isCommunity = Boolean(server?.community) || features.has("COMMUNITY");
  const isVerified = Boolean(server?.verified) || features.has("VERIFIED");

  const badges = [];

  if (isVerified) {
    badges.push(`
      <span class="discord-server-badge verified-badge"
            title="Verified Discord server"
            aria-label="Verified Discord server">
        <span class="badge-symbol" aria-hidden="true">✓</span>
        <span class="badge-label">Verified</span>
      </span>
    `);
  }

  if (isCommunity) {
    badges.push(`
      <span class="discord-server-badge community-badge"
            title="Community Discord server"
            aria-label="Community Discord server">
        <span class="badge-symbol community-symbol" aria-hidden="true">◆</span>
        <span class="badge-label">Community</span>
      </span>
    `);
  }

  container.innerHTML = badges.join("");
  container.classList.toggle("hidden", badges.length === 0);
}


function render(payload) {
  fullPayload = payload;
  const allHistory = Array.isArray(payload.history)
    ? payload.history
        .map(normaliseHistoryPoint)
        .filter(Boolean)
        .sort((a,b)=>new Date(a.time)-new Date(b.time))
    : [];
  const history = filterHistory(allHistory);
  const latest = allHistory.at(-1);
  if (!latest) throw new Error("No snapshots are stored yet. Open the Worker /refresh endpoint once.");
  const first = history[0] || latest;
  const selectedGrowth = Number(latest.members) - Number(first.members);
  const selectedHours = Math.max(1/12, (new Date(latest.time) - new Date(first.time)) / 3600000);
  const averagePerHour = selectedGrowth / selectedHours;
  const last24 = filterHistory(allHistory, "24h");
  const peak = last24.reduce((best,p)=>!best || p.online > best.online ? p : best, null) || latest;
  const low = last24.reduce((best,p)=>!best || p.online < best.online ? p : best, null) || latest;
  const onlineRate = latest.members ? latest.online / latest.members * 100 : 0;
  const missing = countMissingIntervals(allHistory);

  // Keep the headline milestone visible in the top status banner.
  const milestoneTargets = [1000,2500,5000,10000,25000,50000,100000,250000,500000,750000,1000000,1500000,2000000,3000000,4000000,5000000,6000000];
  const currentMembers = Number(latest.members);
  window.dispatchEvent(new CustomEvent("discord-member-count-updated", {detail:{members:currentMembers, updatedAt:latest.time}}));
  const nextMilestone = milestoneTargets.find(target => target > currentMembers);
  const previousMilestone = [...milestoneTargets].reverse().find(target => target <= currentMembers) || 0;
  const milestoneText = byId("bannerMilestoneText");
  const milestoneFill = byId("bannerMilestoneFill");
  const milestoneProgress = byId("bannerMilestoneProgress");
  if (milestoneText && milestoneFill && milestoneProgress) {
    const reachedFinalMilestone = !nextMilestone;
    const target = nextMilestone || 6000000;
    const progress = reachedFinalMilestone ? 100 : Math.max(0, Math.min(100, (currentMembers - previousMilestone) / (target - previousMilestone) * 100));
    milestoneText.textContent = reachedFinalMilestone
      ? "6,000,000 members reached!"
      : `${fmt(currentMembers)} / ${fmt(target)} · ${fmt(target - currentMembers)} to go`;
    milestoneFill.style.width = `${progress}%`;
    milestoneProgress.setAttribute("aria-valuenow", String(Math.round(progress)));
    milestoneProgress.setAttribute("aria-valuetext", `${progress.toFixed(1)}% complete`);

    // Celebrate only a newly crossed milestone, not the initial page load.
    const milestoneStorageKey = "statsdiscordmc-last-banner-members";
    let previousMembers = null;
    try {
      const stored = Number(localStorage.getItem(milestoneStorageKey));
      if (Number.isFinite(stored) && stored > 0) previousMembers = stored;
      localStorage.setItem(milestoneStorageKey, String(currentMembers));
    } catch {}
    const crossed = previousMembers === null
      ? []
      : milestoneTargets.filter(value => previousMembers < value && currentMembers >= value);
    if (crossed.length) {
      const reached = crossed.at(-1);
      const banner = milestoneProgress.closest(".status-milestone");
      if (banner) {
        banner.classList.remove("milestone-celebrating");
        banner.querySelector(".milestone-celebration")?.remove();
        const celebration = document.createElement("div");
        celebration.className = "milestone-celebration";
        celebration.setAttribute("role", "status");
        celebration.textContent = `✦ ${fmt(reached)} MEMBERS REACHED! ✦`;
        for (let i = 0; i < 24; i++) {
          const spark = document.createElement("i");
          spark.className = "milestone-spark";
          spark.style.setProperty("--spark", String(i));
          const angle = (i / 24) * Math.PI * 2;
          spark.style.setProperty("--dx", `${Math.round(Math.cos(angle) * 112)}px`);
          spark.style.setProperty("--dy", `${Math.round(Math.sin(angle) * 72 - 24)}px`);
          celebration.append(spark);
        }
        banner.append(celebration);
        void banner.offsetWidth;
        banner.classList.add("milestone-celebrating");
        celebration.addEventListener("animationend", () => celebration.remove(), { once: true });
        window.setTimeout(() => banner.classList.remove("milestone-celebrating"), 2400);
      }
    }
  }

  setAnimatedStatValue(byId("totalMembers"), fmt(latest.members));
  byId("heroMembers").textContent = fmt(latest.members);
  byId("heroOnline").textContent = fmt(latest.online);

  const server = payload.server || {};
  const icon = byId("serverIcon");
  const fallback = byId("serverIconFallback");
  const serverName = server.name || "Discord server";
  byId("heroServerName").textContent = serverName;
  renderServerBadges(server);
  fallback.textContent = serverName.trim().charAt(0).toUpperCase() || "D";

  const showFallback = () => {
    icon.style.display = "none";
    fallback.style.display = "grid";
  };

  if (server.iconUrl || server.icon) {
    icon.style.display = "block";
    fallback.style.display = "none";
    icon.onerror = showFallback;
    icon.src = server.iconUrl || server.icon;
  } else {
    showFallback();
  }

  byId("serverDescription").textContent = server.description || "";
  const inviteUrl = server.inviteUrl || (server.inviteCode ? `https://discord.gg/${server.inviteCode}` : "#");
  const inviteButton = byId("inviteButton");
  inviteButton.href = inviteUrl;
  inviteButton.classList.toggle("hidden", inviteUrl === "#");
  setAnimatedStatValue(byId("onlineMembers"), fmt(latest.online));
  byId("onlineRate").textContent = `${onlineRate.toFixed(2)}% of members`;
  const change1h = changeSince(allHistory, 3600000);
  const change24h = changeSince(allHistory, 86400000);
  const lifetime = allTimeChange(allHistory);

  setAnimatedStatValue(byId("change1h"), change1h == null ? "—" : signed(change1h));
  setAnimatedStatValue(byId("change24h"), change24h == null ? "—" : signed(change24h));
  setAnimatedStatValue(byId("changeAllTime"), lifetime == null ? "—" : signed(lifetime.change));

  const allTimeNote = byId("changeAllTimeNote");
  if (allTimeNote) {
    allTimeNote.textContent = lifetime == null
      ? "not enough collected data"
      : `since ${new Date(lifetime.firstTime).toLocaleDateString()} · ${fmt(lifetime.startingMembers)} → ${fmt(lifetime.currentMembers)}`;
  }

  const change24Card = byId("change24h")?.closest("article, .card, .stat-card");
  const change24Note = change24Card?.querySelector("small");
  if (change24Note) {
    change24Note.textContent = change24h == null
      ? "not enough data near 24 hours ago"
      : "smoothed against readings near 24 hours ago";
  }
  setAnimatedStatValue(byId("averageHour"), `${averagePerHour > 0 ? "+" : ""}${averagePerHour.toFixed(1)}`);
  setAnimatedStatValue(byId("peakOnline"), fmt(peak.online));
  byId("peakTime").textContent = new Date(peak.time).toLocaleString();
  setAnimatedStatValue(byId("lowOnline"), fmt(low.online));
  byId("lowTime").textContent = new Date(low.time).toLocaleString();
  setAnimatedStatValue(byId("dataPoints"), fmt(allHistory.length));
  byId("coverageText").textContent = `${fmt(missing)} estimated missing intervals`;
  byId("memberTimestamp").textContent = new Date(latest.time).toLocaleString();
  byId("selectedGrowth").textContent = `${signed(selectedGrowth)} net change`;
  byId("memberChartStart").textContent = fmt(first.members);
  byId("memberChartLatest").textContent = fmt(latest.members);
  byId("memberChartChange").textContent = signed(selectedGrowth);
  byId("memberChartChange").classList.toggle("is-positive", selectedGrowth > 0);
  byId("memberChartChange").classList.toggle("is-negative", selectedGrowth < 0);
  const chartGaps = countMissingIntervals(history);
  byId("memberChartFootnote").textContent = chartGaps
    ? `This range contains ${fmt(chartGaps)} estimated missing five-minute readings. The line breaks at long gaps so no growth is invented.`
    : "Each point is a saved snapshot of the server's approximate member count. No long collection gaps were detected in this range.";

  byId("serverName").textContent = payload.server?.name || "Discord server";
  byId("inviteCode").textContent = payload.server?.inviteCode || "—";
  byId("channelName").textContent = payload.server?.channel ? `#${payload.server.channel}` : "Not provided";
  byId("firstReading").textContent = new Date(allHistory[0].time).toLocaleString();
  byId("lastChecked").textContent = new Date(latest.time).toLocaleString();
  byId("lastSuccessfulFetch").textContent = new Date(latest.time).toLocaleString();
  byId("missingIntervals").textContent = fmt(missing);
  byId("nextRun").textContent = new Date(new Date(latest.time).getTime() + FIVE_MINUTES).toLocaleString();
  byId("apiStatus").textContent = "Online";
  byId("serverMeta").textContent = `Watching ${payload.server?.name || "a Discord server"} through discord.gg/${payload.server?.inviteCode || "invite"}`;
  byId("historyCount").textContent = `${fmt(history.length)} readings selected`;
  setStatus(latest.time);

  makeChart("memberChart", {
    type:"line",
    data:{datasets:[{
      label:"Recorded members",
      data:chartData(history,"members"),
      borderColor:"#75d65b",
      backgroundColor:"rgba(91,190,66,.16)",
      fill:true,
      tension:.18,
      spanGaps:false,
      borderWidth:3,
      pointRadius:history.length > 70 ? 0 : 2.5,
      pointHoverRadius:7,
      pointHitRadius:12,
      pointBackgroundColor:"#d8ff9a",
      pointBorderColor:"#245b2e"
    }]},
    options:{
      responsive:true,
      maintainAspectRatio:false,
      interaction:{intersect:false,mode:"index"},
      plugins:{
        legend:{display:false},
        tooltip:{
          displayColors:false,
          callbacks:{
            title:items=>items[0]?.raw?.source?.gap ? "Missing collection window" : (items.length ? new Date(items[0].raw.x).toLocaleString(undefined,{weekday:"short",day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"}) : ""),
            label:ctx=>ctx.raw?.y==null ? "No reading recorded here" : `Members: ${fmt(ctx.raw.y)}`,
            afterLabel:ctx=>ctx.raw?.source?.gap ? "The tracker did not collect data during this period." : "Approximate Discord invite count"
          }
        }
      },
      scales:{
        x:{...timeScaleOptions(),title:{display:true,text:"Date and time",padding:{top:10}}},
        y:{
          beginAtZero:false,
          grace:"5%",
          title:{display:true,text:"Discord members",padding:{bottom:10}},
          ticks:{callback:value=>fmt(value),maxTicksLimit:7},
          grid:{color:document.documentElement.dataset.theme==="light"?"rgba(36,105,92,.18)":"rgba(154,224,206,.20)"}
        }
      }
    }
  });

  makeChart("onlineTrendChart", {
    type:"line",
    data:{datasets:[{label:"Online",data:chartData(history,"online"),borderColor:"#007f91",backgroundColor:"rgba(0,127,145,.16)",fill:true,tension:.22,spanGaps:false,pointRadius:history.length > 70 ? 0 : 2,pointHoverRadius:5}]},
    options:{responsive:true,maintainAspectRatio:false,interaction:{intersect:false,mode:"nearest"},plugins:{legend:{display:false},tooltip:{callbacks:{title:items=>items[0]?.raw?.source?.gap ? "Collection gap" : new Date(items[0].raw.x).toLocaleString(),label:ctx=>pointTooltip(ctx,"Online")}}},scales:{x:timeScaleOptions(),y:{beginAtZero:false,ticks:{callback:value=>fmt(value)},grid:{color:document.documentElement.dataset.theme==="light"?"rgba(36,105,92,.18)":"rgba(154,224,206,.20)"}}}}
  });

  makeChart("onlineShareChart", {type:"doughnut",data:{labels:["Online","Offline"],datasets:[{data:[latest.online,Math.max(0,latest.members-latest.online)],backgroundColor:["#00dff0","#263d39"],borderWidth:4,borderColor:"#131916"}]},options:{responsive:true,maintainAspectRatio:false,cutout:"68%",plugins:{legend:{position:"bottom",labels:{boxWidth:8,usePointStyle:true,font:{size:11}}},tooltip:{callbacks:{label:ctx=>`${ctx.label}: ${fmt(ctx.raw)} (${(ctx.raw/latest.members*100).toFixed(2)}%)`}}}}});

  const hours = Array.from({length:24},(_,hour)=>({hour,change:0}));
  for (let i=1;i<history.length;i++) hours[new Date(history[i].time).getHours()].change += Number(history[i].members)-Number(history[i-1].members);
  makeChart("hourChart", {type:"bar",data:{labels:hours.map(p=>`${String(p.hour).padStart(2,"0")}:00`),datasets:[{data:hours.map(p=>p.change),backgroundColor:hours.map(p=>p.change<0?"#ff5c55":"#20e88a"),borderRadius:3}]},options:{responsive:true,maintainAspectRatio:false,plugins:{legend:{display:false},tooltip:{callbacks:{label:ctx=>`Net change: ${signed(ctx.raw)}`}}},scales:{x:{grid:{display:false},ticks:{maxTicksLimit:8}},y:{beginAtZero:true,ticks:{precision:0},grid:{color:document.documentElement.dataset.theme==="light"?"rgba(36,105,92,.18)":"rgba(154,224,206,.20)"}}}}});

  renderMessageActivity(payload);
  renderHeatmap(allHistory);

  const recent = [...history].reverse().slice(0,50);
  byId("recent").innerHTML = recent.map((row,index) => {
    const originalIndex = allHistory.indexOf(row);
    const previous = originalIndex > 0 ? allHistory[originalIndex - 1] : null;
    const change = previous ? Number(row.members)-Number(previous.members) : Number(row.change || 0);
    const share = row.members ? Number(row.online)/Number(row.members)*100 : 0;
    return `<tr><td>${escapeHtml(new Date(row.time).toLocaleString())}</td><td>${fmt(row.members)}</td><td>${fmt(row.online)}</td><td>${share.toFixed(2)}%</td><td><span class="change ${change<0?"negative":change>0?"positive":"neutral"}">${signed(change)}</span></td></tr>`;
  }).join("") || `<tr><td class="empty" colspan="5">No readings in this period.</td></tr>`;
}

function normaliseHistoryPoint(point) {
  const time = point?.time ?? point?.timestamp ?? point?.date ?? point?.createdAt;
  const members = point?.members ?? point?.memberCount ?? point?.member_count;
  const online = point?.online ?? point?.onlineCount ?? point?.presenceCount ?? point?.online_count;

  const parsedTime = new Date(time).getTime();
  const parsedMembers = Number(String(members ?? "").replaceAll(",", ""));
  const parsedOnline = Number(String(online ?? 0).replaceAll(",", ""));

  if (!Number.isFinite(parsedTime) || !Number.isFinite(parsedMembers)) return null;

  return {
    ...point,
    time: new Date(parsedTime).toISOString(),
    members: parsedMembers,
    online: Number.isFinite(parsedOnline) ? parsedOnline : 0
  };
}

function extractHistory(source) {
  if (Array.isArray(source)) return source;
  if (!source || typeof source !== "object") return [];
  const candidates = [
    source.history, source.data?.history, source.result?.history,
    source.stats?.history, source.data, source.result
  ];
  return candidates.find(Array.isArray) || [];
}

function mergeHistory(...sources) {
  const byTimestamp = new Map();
  for (const source of sources) {
    for (const rawPoint of extractHistory(source)) {
      const point = normaliseHistoryPoint(rawPoint);
      if (!point) continue;
      const previous = byTimestamp.get(point.time);
      // Keep the most complete version of a timestamp, regardless of source order.
      if (!previous || (point.online > 0 && previous.online === 0)) byTimestamp.set(point.time, point);
    }
  }
  return [...byTimestamp.values()].sort((a,b)=>new Date(a.time)-new Date(b.time));
}

async function loadLocalHistory(force = false) {
  // The collector snapshot changes on a five-minute cadence. Reuse it between
  // refreshes and let the browser revalidate its cached copy when it is due.
  if (!force && localHistoryCache && Date.now() - localHistoryCacheAt < LOCAL_HISTORY_CACHE_MS) return localHistoryCache;
  for (const file of ["./data/data.json", "./data.json"]) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    try {
      const response = await fetch(file, {cache:"no-cache", signal:controller.signal});
      if (!response.ok) continue;
      const data = await response.json();
      const history = extractHistory(data);
      if (history.length) {
        localHistoryCache = {...(Array.isArray(data)?{}:data), history};
        localHistoryCacheAt = Date.now();
        return localHistoryCache;
      }
    } catch (error) {
      console.warn(`Could not load committed history from ${file}:`, error);
    } finally {
      clearTimeout(timeout);
    }
  }
  return localHistoryCache;
}

async function fetchApiJson(url, timeoutMs = 15000) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, {
      method: "GET",
      mode: "cors",
      cache: "no-store",
      headers: {Accept: "application/json"},
      signal: controller.signal
    });
    if (!response.ok) {
      throw new Error(`API returned HTTP ${response.status} ${response.statusText || ""}.`.trim());
    }
    const contentType = response.headers.get("content-type") || "";
    if (contentType && !contentType.toLowerCase().includes("json")) {
      throw new Error(`API returned an unexpected content type: ${contentType}.`);
    }
    return await response.json();
  } catch (error) {
    if (error?.name === "AbortError") {
      throw new Error(`The API request timed out after ${Math.round(timeoutMs / 1000)} seconds.`);
    }
    if (error instanceof TypeError) {
      throw new Error("The browser could not reach the API. Check the Worker URL, DNS and Cloudflare CORS settings.");
    }
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}


function setPickaxeLoading(active) {
  const loader = byId("pickaxeLoader");
  if (!loader) return;
  loader.classList.toggle("is-active", Boolean(active));
  loader.setAttribute("aria-hidden", String(!active));
}
function showMinecraftEasterToast(message) {
  const toast = byId("minecraftEasterToast");
  if (!toast) return;
  toast.textContent = message;
  toast.hidden = false;
  toast.classList.remove("toast-pop");
  void toast.offsetWidth;
  toast.classList.add("toast-pop");
  clearTimeout(window.minecraftEasterToastTimer);
  window.minecraftEasterToastTimer = setTimeout(() => { toast.hidden = true; }, 3200);
}
function playJukeboxDiscoverySound() {
  // Original, synthesised 8-bit discovery fanfare. It only runs after the
  // visitor deliberately activates the hidden jukebox; there is no autoplay.
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) return;
  try {
    const context = new AudioContextClass();
    const notes = [523.25, 659.25, 783.99, 1046.5, 783.99];
    const startAt = context.currentTime + 0.025;
    notes.forEach((frequency, index) => {
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      const at = startAt + index * 0.105;
      oscillator.type = "square";
      oscillator.frequency.setValueAtTime(frequency, at);
      gain.gain.setValueAtTime(0.0001, at);
      gain.gain.exponentialRampToValueAtTime(0.045, at + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.09);
      oscillator.connect(gain);
      gain.connect(context.destination);
      oscillator.start(at);
      oscillator.stop(at + 0.095);
    });
    setTimeout(() => context.close().catch(() => {}), 850);
  } catch {
    // Audio is an optional flourish; discovery still works if audio is blocked.
  }
}

function setupSeasonalBannerEffects() {
  const banner = byId("serverBanner");
  if (!banner || banner.querySelector(".server-banner-seasonal")) return;
  const month = new Date().getMonth();
  const season = month === 11 || month <= 1 ? "winter" :
    month >= 2 && month <= 4 ? "spring" :
    month >= 5 && month <= 7 ? "summer" : "autumn";
  const particles = {
    winter: ["❄", "✧", "❅"],
    spring: ["✿", "❀", "✧"],
    summer: ["✦", "·", "✧"],
    autumn: ["❧", "✦", "❧"]
  };
  const layer = document.createElement("span");
  layer.className = "server-banner-seasonal";
  layer.dataset.season = season;
  layer.setAttribute("aria-hidden", "true");
  particles[season].forEach((glyph, index) => {
    for (let count = 0; count < 5; count++) {
      const particle = document.createElement("i");
      particle.textContent = glyph;
      particle.style.setProperty("--season-x", `${(index * 31 + count * 19 + 7) % 100}%`);
      particle.style.setProperty("--season-delay", `${-((index * 1.7 + count * 2.3) % 12)}s`);
      particle.style.setProperty("--season-duration", `${12 + ((index + count) % 6) * 2}s`);
      particle.style.setProperty("--season-size", `${10 + ((index + count) % 3) * 4}px`);
      layer.appendChild(particle);
    }
  });
  banner.appendChild(layer);
}

function setupMinecraftEasterEggs() {
  const konamiCode = ["ArrowUp","ArrowUp","ArrowDown","ArrowDown","ArrowLeft","ArrowRight","ArrowLeft","ArrowRight","b","a"];
  let konamiProgress = 0;
  let konamiTimer = 0;
  document.addEventListener("keydown", event => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const target = event.target;
    if (target instanceof HTMLElement && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))) return;
    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
    if (key === konamiCode[konamiProgress]) {
      konamiProgress++;
    } else {
      konamiProgress = key === konamiCode[0] ? 1 : 0;
    }
    if (konamiProgress === konamiCode.length) {
      konamiProgress = 0;
      document.body.classList.remove("konami-unlocked");
      void document.body.offsetWidth;
      document.body.classList.add("konami-unlocked");
      showMinecraftEasterToast("⬆⬆⬇⬇⬅➡⬅➡ B A — Secret mode unlocked!");
      clearTimeout(konamiTimer);
      konamiTimer = setTimeout(() => document.body.classList.remove("konami-unlocked"), 12000);
    }
  });
  const bannerSecret = document.querySelector(".banner-credit-secret");
  if (bannerSecret) {
    let flare;
    bannerSecret.addEventListener("click", () => {
      if (!flare) {
        flare = document.createElement("div");
        flare.className = "green-pixel-screen-flare";
        flare.setAttribute("aria-hidden", "true");
        document.body.appendChild(flare);
      }
      flare.classList.remove("pixel-flare-active");
      void flare.offsetWidth;
      flare.classList.add("pixel-flare-active");
      clearTimeout(window.bannerPixelFlareTimer);
      window.bannerPixelFlareTimer = setTimeout(() => flare.classList.remove("pixel-flare-active"), 760);
    });
  }

  const cube = byId("secretCube");
  let taps = [];
  cube?.addEventListener("click", () => {
    const now = Date.now();
    taps = taps.filter(time => now - time < 2600);
    taps.push(now);
    if (taps.length >= 5) {
      taps = [];
      showMinecraftEasterToast("✦ Secret discovered: The Legendary Grass Block!");
      cube.classList.add("secret-cube-found");
      setTimeout(() => cube.classList.remove("secret-cube-found"), 1500);
    }
  });

  const creeper = byId("creeperPeek");
  if (creeper) {
    const appear = () => {
      if (document.hidden) { setTimeout(appear, 12000); return; }
      creeper.hidden = false;
      creeper.classList.add("creeper-peeking");
      setTimeout(() => {
        creeper.classList.remove("creeper-peeking");
        creeper.hidden = true;
      }, 6500);
      setTimeout(() => { if (!document.hidden) setTimeout(appear, 24000 + Math.random() * 36000); }, 6800);
    };
    setTimeout(appear, 18000 + Math.random() * 30000);
    creeper.addEventListener("click", () => {
      creeper.hidden = true;
      creeper.classList.remove("creeper-peeking");
      showMinecraftEasterToast("Sssss… just kidding. Your stats are safe. 💚");
    });
  }

  // Small, optional Overworld encounters. They are created lazily and never
  // alter dashboard data or intercept normal page interaction.
  const encounters = [
    {id:"easterJukebox", label:"A hidden jukebox", glyph:"", className:"easter-jukebox", message:"Music disc discovered! A tiny Minecraft moment, no autoplay."},
    {id:"easterPortal", label:"A Nether portal", glyph:"", className:"easter-portal", message:"Portal activated! The Overworld is looking a little… Nether-y."}
  ];
  const host = document.createElement("div");
  host.className = "minecraft-easter-encounters";
  host.setAttribute("aria-label", "Hidden Minecraft encounters");
  document.body.appendChild(host);

  const portalFlash = document.createElement("div");
  portalFlash.className = "nether-portal-flash";
  portalFlash.setAttribute("aria-hidden", "true");
  document.body.appendChild(portalFlash);

  const triggerEncounter = item => {
    const button = document.createElement("button");
    button.type = "button";
    button.id = item.id;
    button.className = `minecraft-easter-encounter ${item.className}`;
    button.textContent = item.glyph;
    button.setAttribute("aria-label", item.label);
    button.title = item.label;
    host.appendChild(button);
    requestAnimationFrame(() => button.classList.add("encounter-visible"));
    const dismiss = () => {
      button.classList.remove("encounter-visible", "encounter-action");
      setTimeout(() => button.remove(), 420);
    };
    const timeout = setTimeout(dismiss, 9000);
    button.addEventListener("click", () => {
      clearTimeout(timeout);
      if (item.id === "easterJukebox") {
        button.classList.add("encounter-action");
        playJukeboxDiscoverySound();
        showMinecraftEasterToast("♫ " + item.message);
      } else if (item.id === "easterPortal") {
        portalFlash.classList.add("portal-open");
        setTimeout(() => portalFlash.classList.remove("portal-open"), 1800);
        showMinecraftEasterToast(item.message);
      }
      setTimeout(dismiss, item.id === "easterPortal" ? 1900 : 1200);
    });
  };

  let encounterIndex = 0;
  const scheduleEncounter = () => {
    if (document.hidden) { setTimeout(scheduleEncounter, 12000); return; }
    triggerEncounter(encounters[encounterIndex % encounters.length]);
    encounterIndex++;
    setTimeout(scheduleEncounter, 26000 + Math.random() * 26000);
  };
  setTimeout(scheduleEncounter, 14000 + Math.random() * 12000);
}

async function performLoad(showSpinner = false) {
  const apiStatus = byId("apiStatus");
  const errorBox = byId("errorBox");
  const refreshButton = byId("refreshButton");
  let refreshError = null;
  let apiError = null;

  const showPickaxe = showSpinner || !fullPayload?.history?.length;
  if (showPickaxe) setPickaxeLoading(true);

  if (showSpinner && refreshButton) {
    refreshButton.disabled = true;
    refreshButton.classList.remove("refresh-success", "refresh-error");
    refreshButton.classList.add("is-refreshing");
    refreshButton.setAttribute("aria-label", "Refreshing community data");
    refreshButton.title = "Refreshing community data";
  }

  try {
    if (apiStatus) apiStatus.textContent = "Loading saved history…";
    if (errorBox) {
      errorBox.textContent = "";
      errorBox.classList.add("hidden");
    }

    const apiBase = String(window.DISCORD_STATS_API || "").trim().replace(/\/+$/, "");
    const apiBaseValid = Boolean(apiBase && apiBase.toLowerCase().startsWith("https://") && !apiBase.includes("YOUR-WORKER"));
    const apiConfigError = new Error("The API URL is missing or invalid. Check config.js and set window.DISCORD_STATS_API to your Cloudflare Worker HTTPS URL.");

    // Render the committed same-origin snapshot first. Do not wait for the
    // cross-origin Worker before showing data that is already on this site.
    const localData = await loadLocalHistory(showSpinner);
    const localHistory = extractHistory(localData);
    if (localHistory.length) {
      const savedPayload = {
        ...(localData && !Array.isArray(localData) ? localData : {}),
        history: mergeHistory(localHistory)
      };
      render(savedPayload);
      window.__discordStatsPayload = savedPayload;
      if (apiStatus) apiStatus.textContent = "Backup data";
      if (typeof window.updateSiteExtras === "function") window.updateSiteExtras(savedPayload);
      window.dispatchEvent(new CustomEvent("discord-stats-updated", {detail:savedPayload}));
    }

    // The API is an enhancement to the saved snapshot, never a prerequisite.
    if (apiStatus) apiStatus.textContent = apiBaseValid
      ? (localHistory.length ? "Saved data · checking API…" : "Connecting to API…")
      : (localHistory.length ? "Backup data · API not configured" : "API unavailable");

    if (showSpinner && apiBaseValid) {
      try {
        await fetchApiJson(`${apiBase}/refresh`, 8000);
      } catch (error) {
        refreshError = error;
        console.warn("Worker /refresh request failed; trying /stats anyway.", error);
      }
    } else if (showSpinner && !apiBaseValid) {
      refreshError = apiConfigError;
    }

    let payload = null;
    if (apiBaseValid) {
      try {
        payload = await fetchApiJson(`${apiBase}/stats?cache=${Date.now()}`, 8000);
      } catch (error) {
        apiError = error;
      }
    } else {
      apiError = apiConfigError;
    }

    const apiHistory = extractHistory(payload);
    const combinedHistory = mergeHistory(localHistory, apiHistory);
    if (!combinedHistory.length) {
      throw apiError || new Error("No usable API or saved history is available.");
    }

    const mergedPayload = {
      ...(localData && !Array.isArray(localData) ? localData : {}),
      ...(payload && typeof payload === "object" && !Array.isArray(payload) ? payload : {}),
      history: combinedHistory
    };
    if (localData?.server && !mergedPayload.server) mergedPayload.server = localData.server;
    if (localData?.updatedAt && !mergedPayload.updatedAt) mergedPayload.updatedAt = localData.updatedAt;

    // Only redraw if the API supplied data or the saved snapshot had not yet
    // been rendered. A failed/empty API leaves the already-rendered snapshot.
    if (apiHistory.length || !localHistory.length) {
      render(mergedPayload);
      window.__discordStatsPayload = mergedPayload;
      if (typeof window.updateSiteExtras === "function") window.updateSiteExtras(mergedPayload);
      window.dispatchEvent(new CustomEvent("discord-stats-updated", {detail:mergedPayload}));
    }

    if (apiHistory.length && !apiError) {
      if (apiStatus) apiStatus.textContent = "Live API";
    } else {
      if (apiStatus) apiStatus.textContent = localHistory.length ? "Backup data" : "Offline";
    }

    const warnings = [];
    if (apiError) warnings.push(`Live Worker API unavailable. Showing the saved GitHub Pages snapshot instead. ${apiError.message || apiError}`);
    if (refreshError) warnings.push(`The Worker /refresh endpoint could not be reached: ${refreshError.message || refreshError}`);
    if (warnings.length && errorBox) {
      errorBox.textContent = warnings.join(" ");
      errorBox.classList.remove("hidden");
    }
  } catch (error) {
    if (showSpinner) refreshError = error;
    if (!fullPayload?.history?.length) {
      if (byId("trackerStatus")) byId("trackerStatus").textContent = "Unavailable";
      if (apiStatus) apiStatus.textContent = "Offline";
      if (byId("statusDot")) byId("statusDot").className = "pulse offline";
      if (byId("bannerDot")) byId("bannerDot").className = "pulse offline";
      if (byId("statusBanner")) byId("statusBanner").className = "status-banner offline";
      if (errorBox) {
        errorBox.textContent = error.message || String(error);
        errorBox.classList.remove("hidden");
      }
      window.dispatchEvent(new CustomEvent("discord-stats-load-failed", {detail:{message:error.message||String(error)}}));
    } else {
      console.warn("Live statistics refresh failed; keeping the rendered saved snapshot:", error);
      if (apiStatus) apiStatus.textContent = "Backup data";
      if (errorBox) {
        errorBox.textContent = "The live API could not be reached. The saved historical data is still displayed.";
        errorBox.classList.remove("hidden");
      }
    }
    console.error("Statistics API load failed:", error);
  } finally {
    if (showPickaxe) setPickaxeLoading(false);
    if (showSpinner && refreshButton) {
      const failed = Boolean(refreshError || apiError);
      refreshButton.disabled = false;
      refreshButton.classList.remove("is-refreshing");
      refreshButton.classList.toggle("refresh-error", failed);
      refreshButton.classList.toggle("refresh-success", !failed);
      const message = failed ? "Refresh finished with a connection issue" : "Community data refreshed";
      refreshButton.setAttribute("aria-label", message);
      refreshButton.title = message;
      window.setTimeout(() => {
        refreshButton.classList.remove("refresh-success", "refresh-error");
        refreshButton.setAttribute("aria-label", "Refresh community data");
        refreshButton.title = "Refresh community data";
      }, 2200);
    }
  }
}

function load(showSpinner = false) {
  if (activeLoadPromise) return activeLoadPromise;
  activeLoadPromise = performLoad(showSpinner).finally(() => {
    lastLoadCompletedAt = Date.now();
    activeLoadPromise = null;
  });
  return activeLoadPromise;
}

function download(content, filename, type) {
  const blob = new Blob([content], {type});
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

function exportData(format) {
  if (!fullPayload) return;
  const history = filterHistory(fullPayload.history || []);
  const stamp = new Date().toISOString().slice(0,10);
  if (format === "json") download(JSON.stringify({...fullPayload, history}, null, 2), `discord-stats-${stamp}.json`, "application/json");
  else {
    const rows = [["time","members","online","online_percentage","change"], ...history.map(p=>[p.time,p.members,p.online,p.members?(p.online/p.members*100).toFixed(4):0,p.change ?? 0])];
    const csv = rows.map(row=>row.map(value=>`"${String(value).replaceAll('"','""')}"`).join(",")).join("\n");
    download(csv, `discord-stats-${stamp}.csv`, "text/csv");
  }
  byId("exportPopover").classList.add("hidden");
}

byId("rangeButtons").addEventListener("click", event => {
  const button = event.target.closest("button[data-range]");
  if (!button || !fullPayload) return;
  selectedRange = button.dataset.range;
  document.querySelectorAll("#rangeButtons button").forEach(item=>item.classList.toggle("active",item===button));
  render(fullPayload);
});
byId("refreshButton").addEventListener("click",()=>load(true));
byId("exportButton").addEventListener("click",()=>{
  const popover = byId("exportPopover");
  popover.classList.toggle("hidden");
  byId("exportButton").setAttribute("aria-expanded",String(!popover.classList.contains("hidden")));
});
byId("exportPopover").addEventListener("click",event=>{
  const button = event.target.closest("button[data-export]");
  if (button) exportData(button.dataset.export);
});
document.addEventListener("click",event=>{
  if (!event.target.closest(".export-menu")) byId("exportPopover").classList.add("hidden");
});

applySiteTheme(initialSiteTheme());
setupSeasonalBannerEffects();
setupMinecraftEasterEggs();
byId("themeToggle")?.addEventListener("click", () => {
  applySiteTheme(document.documentElement.dataset.theme === "dark" ? "light" : "dark", true);
});

const STARTUP_RECOVERY_KEY = "discord-stats-startup-recovery-v1";
const startupRecoveryTimer = window.setTimeout(() => {
  if (fullPayload?.history?.length) {
    try { sessionStorage.removeItem(STARTUP_RECOVERY_KEY); } catch {}
    return;
  }
  try {
    // Allow only one automatic recovery per tab session to prevent reload loops.
    if (sessionStorage.getItem(STARTUP_RECOVERY_KEY) === "attempted") return;
    sessionStorage.setItem(STARTUP_RECOVERY_KEY, "attempted");
    window.location.reload();
  } catch (error) {
    console.warn("Automatic startup recovery was blocked by browser storage settings.", error);
  }
}, 3000);

load().then(() => {
  if (fullPayload?.history?.length) {
    clearTimeout(startupRecoveryTimer);
    try { sessionStorage.removeItem(STARTUP_RECOVERY_KEY); } catch {}
  }
}).catch(error => console.warn("Initial dashboard load did not complete:", error));
setInterval(()=>fullPayload?.history?.length && setStatus(fullPayload.history.at(-1).time), 30_000);
setInterval(() => { if (!document.hidden) load(); }, 5 * 60_000);
document.addEventListener("visibilitychange", () => {
  if (!document.hidden && Date.now() - lastLoadCompletedAt > 5 * 60_000) load();
});


function applyReadableChartOptions(chartInstance){
  if(!chartInstance?.canvas) return;
  const canvas = chartInstance.canvas;
  const palette = chartPaletteForCanvas(canvas);
  const scales = chartInstance.options.scales || {};
  for(const axis of Object.values(scales)){
    axis.grid = {...(axis.grid||{}), color:palette.grid};
    axis.ticks = {...(axis.ticks||{}), color:palette.text, font:{...((axis.ticks||{}).font||{}), weight:"700"}};
    if(axis.title) axis.title = {...axis.title, color:palette.text, font:{...(axis.title.font||{}), weight:"800"}};
  }
  chartInstance.options.plugins = chartInstance.options.plugins || {};
  chartInstance.options.plugins.legend = chartInstance.options.plugins.legend || {};
  chartInstance.options.plugins.legend.labels = {
    ...(chartInstance.options.plugins.legend.labels||{}),
    color:palette.text,
    font:{...((chartInstance.options.plugins.legend.labels||{}).font||{}), weight:"700"}
  };
  chartInstance.options.plugins.tooltip = {
    ...(chartInstance.options.plugins.tooltip||{}),
    backgroundColor:palette.tooltipBg,
    titleColor:palette.tooltipText,
    bodyColor:palette.tooltipText,
    borderColor:palette.text,
    borderWidth:1
  };
  for(const dataset of chartInstance.data?.datasets || []){
    dataset.borderWidth = Math.max(Number(dataset.borderWidth || 0), 3);
    dataset.pointRadius = dataset.pointRadius ?? 0;
    dataset.pointHoverRadius = Math.max(Number(dataset.pointHoverRadius || 0), 5);
    dataset.pointBorderWidth = Math.max(Number(dataset.pointBorderWidth || 0), 2);
  }
  chartInstance.update("none");
}

function refreshAllChartContrast(){
  if(!window.Chart?.instances) return;
  Object.values(Chart.instances).forEach(applyReadableChartOptions);
}

setTimeout(refreshAllChartContrast, 300);
setTimeout(refreshAllChartContrast, 1200);

// History is presented as a focused modal, opened from either navigation.
(() => {
  const dialog = byId("history");
  if (!dialog) return;
  let lastTrigger = null;
  const open = trigger => {
    if (dialog.open) return;
    lastTrigger = trigger || document.activeElement;
    if (typeof dialog.showModal === "function") dialog.showModal();
    else dialog.setAttribute("open", "");
    document.body.classList.add("history-modal-open");
    dialog.querySelector("[data-close-history]")?.focus();
  };
  const close = () => {
    if (typeof dialog.close === "function" && dialog.open) dialog.close();
    else dialog.removeAttribute("open");
    document.body.classList.remove("history-modal-open");
    lastTrigger?.focus?.();
  };
  document.addEventListener("click", event => {
    const button = event.target.closest("[data-open-history]");
    const link = event.target.closest('a[href$="#history"], a[href*="#history"]');
    if (button) {
      event.preventDefault();
      open(button);
      return;
    }
    if (link && new URL(link.href, location.href).pathname === location.pathname && new URL(link.href, location.href).hash === "#history") {
      event.preventDefault();
      open(link);
      return;
    }
    if (event.target.closest("[data-close-history]")) close();
  });
  dialog.addEventListener("click", event => {
    if (event.target === dialog) close();
  });
  dialog.addEventListener("close", () => {
    document.body.classList.remove("history-modal-open");
    lastTrigger?.focus?.();
  });
})();
