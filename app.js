const charts = {};
const byId = id => document.getElementById(id);
const fmt = value => Number(value || 0).toLocaleString();
const signed = value => `${Number(value) > 0 ? "+" : ""}${Number(value || 0).toLocaleString()}`;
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
    const label = button.querySelector("span");
    if (label) label.textContent = dark ? "Dark mode" : "Light mode";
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
  byId("trackerStatus").textContent = status.label;
  byId("statusSmall").textContent = `Updated ${ageLabel(age)}`;
  byId("bannerStatus").textContent = status.label === "Live" ? "Tracker is live" : status.label === "Delayed" ? "Tracker update is delayed" : "Tracker may be offline";
  byId("bannerAge").textContent = `Last data ${ageLabel(age)}`;
  byId("dataAge").textContent = ageLabel(age);
  for (const id of ["statusDot", "bannerDot"]) {
    byId(id).className = `pulse ${status.className}`;
  }
  byId("statusBanner").className = `status-banner ${status.className}`;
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


function ensureGrowthInsightsPanel(){
  if(byId("growthInsights")) return;
  const section=document.createElement("section");
  section.id="growthInsights";
  section.className="analytics-insights";
  section.innerHTML=`
    <div class="insights-heading"><div><p class="eyebrow">Realm intelligence</p><h2>Growth & activity insights</h2><p>Daily, weekly and monthly movement calculated from your collected snapshots.</p></div><span class="insights-data-note" id="insightsCoverage">Analysing history…</span></div>
    <div class="insight-period-grid" id="insightPeriods"></div>
    <article class="panel historical-growth-panel"><div class="panel-head"><div><h2>Lifetime member growth</h2><p>Daily closing member totals across your complete stored history. Gaps remain visible rather than being filled with invented data.</p></div><span class="metric-pill" id="growthChartCoverage">All history</span></div><div class="chart-wrap large"><canvas id="lifetimeGrowthChart" aria-label="Historical daily member totals chart" role="img"></canvas></div></article>
    <div class="insight-detail-grid">
      <article class="panel insight-panel"><div class="panel-head"><div><h2>Historical records</h2><p>Highest and lowest observed readings in stored history.</p></div></div><div id="insightRecords" class="insight-list"></div></article>
      <article class="panel insight-panel"><div class="panel-head"><div><h2>Busiest community hours</h2><p>Average online members grouped by local hour.</p></div></div><div id="insightHours" class="insight-hours"></div></article>
      <article class="panel insight-panel milestone-panel"><div class="panel-head"><div><h2>Next member milestones</h2><p>Simple projections using the recent 30-day net growth rate.</p></div></div><div id="insightMilestones" class="insight-list"></div></article>
    </div>
    <article class="panel comparison-panel"><div class="panel-head"><div><h2>Period comparison</h2><p>Compare recent growth against the preceding period of equal length.</p></div></div><div class="table-wrap"><table><thead><tr><th>Window</th><th>Current growth</th><th>Previous growth</th><th>Difference</th></tr></thead><tbody id="insightComparisons"></tbody></table></div></article>
  `;
  const stats=document.querySelector(".analytics-page .stats");
  if(stats?.parentNode) stats.parentNode.insertBefore(section,stats.nextSibling);
}
function periodGrowth(history,days){
  const end=new Date(history.at(-1).time).getTime(),start=end-days*86400000;
  const current=history.filter(p=>new Date(p.time).getTime()>=start);
  const previous=history.filter(p=>{const t=new Date(p.time).getTime();return t>=start-days*86400000&&t<start});
  if(!current.length||!previous.length)return {current:null,previous:null,diff:null};
  const a=memberMedianNear(current,new Date(current[0].time).getTime(),30*60000)??Number(current[0].members);
  const b=memberMedianNear(current,new Date(current.at(-1).time).getTime(),30*60000)??Number(current.at(-1).members);
  const c=memberMedianNear(previous,new Date(previous[0].time).getTime(),30*60000)??Number(previous[0].members);
  const d=memberMedianNear(previous,new Date(previous.at(-1).time).getTime(),30*60000)??Number(previous.at(-1).members);
  return {current:Math.round(b-a),previous:Math.round(d-c),diff:Math.round((b-a)-(d-c))};
}
function renderLifetimeGrowthChart(history){
  const daily=new Map();
  for(const point of history.filter(p=>Number.isFinite(new Date(p.time).getTime())&&Number.isFinite(Number(p.members)))){
    const key=new Date(point.time).toISOString().slice(0,10);
    const existing=daily.get(key);
    if(!existing||new Date(point.time)>new Date(existing.time)) daily.set(key,point);
  }
  const keys=[...daily.keys()].sort(),points=[];
  if(keys.length){
    const first=new Date(keys[0]+"T00:00:00Z").getTime();
    const last=new Date(keys.at(-1)+"T00:00:00Z").getTime();
    for(let day=first;day<=last;day+=86400000){
      const key=new Date(day).toISOString().slice(0,10),point=daily.get(key);
      points.push({time:day,members:point?Number(point.members):null,record:point||null});
    }
  }
  const observed=points.filter(p=>p.record);
  byId("growthChartCoverage").textContent=`${fmt(observed.length)} daily readings · ${fmt(points.length-observed.length)} missing days`;
  makeChart("lifetimeGrowthChart",{
    type:"line",
    data:{datasets:[{label:"Members",data:points.map(p=>({x:p.time,y:p.members})),borderColor:"#79c95a",backgroundColor:"rgba(121,201,90,.16)",fill:true,tension:.22,pointRadius:points.length>90?0:2,pointHoverRadius:6,spanGaps:false}]},
    options:{
      responsive:true,
      maintainAspectRatio:false,
      interaction:{intersect:false,mode:"nearest"},
      plugins:{
        legend:{display:false},
        tooltip:{callbacks:{
          title:items=>items.length?new Date(items[0].raw.x).toLocaleDateString(undefined,{weekday:"short",year:"numeric",month:"short",day:"numeric",timeZone:"UTC"}):"",
          label:ctx=>ctx.raw.y==null?"No reading recorded":`Members: ${fmt(ctx.raw.y)}`,
          afterBody:items=>{
            const index=points.findIndex(p=>p.time===items[0]?.raw.x);
            if(index<0||!points[index].record)return "Missing day — no value inferred";
            const previous=points.slice(0,index).reverse().find(p=>p.record);
            return previous?`Change since previous recorded day: ${signed(points[index].members-previous.members)}`:"First recorded day";
          }
        }}
      },
      scales:{
        x:{type:"linear",grid:{display:false},ticks:{maxTicksLimit:9,callback:value=>new Date(value).toLocaleDateString(undefined,{month:"short",year:"2-digit",timeZone:"UTC"})}},
        y:{beginAtZero:false,ticks:{callback:value=>Number(value).toLocaleString()},title:{display:true,text:"Total members"}}
      }
    }
  });
}

function renderGrowthInsights(history){
  ensureGrowthInsightsPanel();
  renderLifetimeGrowthChart(history);
  const periods=[["24 hours",1],["7 days",7],["30 days",30]];
  byId("insightPeriods").innerHTML=periods.map(([label,days])=>{
    const result=periodGrowth(history,days);
    return `<article class="insight-period"><span>${label}</span><strong>${result.current==null?"Insufficient data":signed(result.current)}</strong><small>${result.current==null?"Need readings spanning this period":`Previous period: ${signed(result.previous)} members`}</small></article>`;
  }).join("");
  const start=history[0],end=history.at(-1);
  byId("insightsCoverage").textContent=`${fmt(history.length)} snapshots · ${Math.max(0,(new Date(end.time)-new Date(start.time))/86400000).toFixed(1)} days covered`;
  const maxMembers=history.reduce((a,p)=>!a||p.members>a.members?p:a,null);
  const maxOnline=history.reduce((a,p)=>!a||p.online>a.online?p:a,null);
  const minOnline=history.reduce((a,p)=>!a||p.online<a.online?p:a,null);
  byId("insightRecords").innerHTML=[
    ["Largest member count",maxMembers, p=>fmt(p.members)],
    ["All-time online peak",maxOnline,p=>fmt(p.online)],
    ["All-time online low",minOnline,p=>fmt(p.online)]
  ].map(([label,p,format])=>`<div class="insight-row"><span>${label}</span><strong>${p?format(p):"—"}</strong><small>${p?new Date(p.time).toLocaleString():"No data"}</small></div>`).join("");
  const hours=Array.from({length:24},(_,hour)=>({hour,values:history.filter(p=>new Date(p.time).getHours()===hour).map(p=>p.online)}))
    .filter(x=>x.values.length).map(x=>({...x,average:x.values.reduce((a,b)=>a+b,0)/x.values.length}))
    .sort((a,b)=>b.average-a.average).slice(0,5);
  byId("insightHours").innerHTML=hours.length?hours.map((x,i)=>`<div class="hour-row"><span class="hour-rank">#${i+1}</span><span>${String(x.hour).padStart(2,"0")}:00–${String((x.hour+1)%24).padStart(2,"0")}:00</span><strong>${fmt(Math.round(x.average))} avg.</strong></div>`).join(""):"<p>Not enough activity data yet.</p>";
  const last30=periodGrowth(history,30);
  const dailyRate=last30.current==null?null:last30.current/30;
  const members=Number(end.members);
  const targets=[1000,2500,5000,10000,25000,50000,100000,250000,500000,750000,1000000,1500000,2000000,3000000,4000000,5000000,6000000].filter(n=>n>members).slice(0,3);
  byId("insightMilestones").innerHTML=dailyRate==null||dailyRate<=0
    ?'<p class="insight-unavailable">A positive 30-day growth trend is needed to estimate milestones. These are projections, not guarantees.</p>'
    :targets.map(target=>{const days=(target-members)/dailyRate;const date=new Date(new Date(end.time).getTime()+days*86400000);return `<div class="insight-row"><span>${fmt(target)} members</span><strong>${Math.ceil(days)} days</strong><small>Estimated ${date.toLocaleDateString()}</small></div>`;}).join("")||'<p>Current member count has passed the listed milestones.</p>';
  byId("insightComparisons").innerHTML=periods.map(([label,days])=>{const x=periodGrowth(history,days);return `<tr><td>${label}</td><td>${x.current==null?"—":signed(x.current)}</td><td>${x.previous==null?"—":signed(x.previous)}</td><td>${x.diff==null?"—":signed(x.diff)}</td></tr>`;}).join("");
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
  renderGrowthInsights(allHistory);

  // Keep the headline milestone visible in the top status banner.
  const milestoneTargets = [1000,2500,5000,10000,25000,50000,100000,250000,500000,750000,1000000,1500000,2000000,3000000,4000000,5000000,6000000];
  const currentMembers = Number(latest.members);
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
        for (let i = 0; i < 14; i++) {
          const spark = document.createElement("i");
          spark.className = "milestone-spark";
          spark.style.setProperty("--spark", String(i));
          const angle = (i / 14) * Math.PI * 2;
          spark.style.setProperty("--dx", `${Math.round(Math.cos(angle) * 76)}px`);
          spark.style.setProperty("--dy", `${Math.round(Math.sin(angle) * 48 - 20)}px`);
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

  byId("totalMembers").textContent = fmt(latest.members);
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

  const banner = byId("serverBanner");
  if (server.bannerUrl) {
    banner.style.backgroundImage = `linear-gradient(180deg,transparent,rgba(9,13,11,.72)),url("${server.bannerUrl}")`;
  } else {
    banner.style.backgroundImage = "";
  }

  byId("serverDescription").textContent = server.description || "";
  const inviteUrl = server.inviteUrl || (server.inviteCode ? `https://discord.gg/${server.inviteCode}` : "#");
  const inviteButton = byId("inviteButton");
  inviteButton.href = inviteUrl;
  inviteButton.classList.toggle("hidden", inviteUrl === "#");
  byId("onlineMembers").textContent = fmt(latest.online);
  byId("onlineRate").textContent = `${onlineRate.toFixed(2)}% of members`;
  const change1h = changeSince(allHistory, 3600000);
  const change24h = changeSince(allHistory, 86400000);
  const lifetime = allTimeChange(allHistory);

  byId("change1h").textContent = change1h == null ? "—" : signed(change1h);
  byId("change24h").textContent = change24h == null ? "—" : signed(change24h);
  byId("changeAllTime").textContent = lifetime == null ? "—" : signed(lifetime.change);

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
  byId("averageHour").textContent = `${averagePerHour > 0 ? "+" : ""}${averagePerHour.toFixed(1)}`;
  byId("peakOnline").textContent = fmt(peak.online);
  byId("peakTime").textContent = new Date(peak.time).toLocaleString();
  byId("lowOnline").textContent = fmt(low.online);
  byId("lowTime").textContent = new Date(low.time).toLocaleString();
  byId("dataPoints").textContent = fmt(allHistory.length);
  byId("coverageText").textContent = `${fmt(missing)} estimated missing intervals`;
  byId("memberTimestamp").textContent = new Date(latest.time).toLocaleString();
  byId("selectedGrowth").textContent = `${signed(selectedGrowth)} selected period`;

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
    data:{datasets:[{label:"Members",data:chartData(history,"members"),borderColor:"#007a46",backgroundColor:"rgba(20,150,88,.18)",fill:true,tension:.22,spanGaps:false,pointRadius:history.length > 70 ? 0 : 2,pointHoverRadius:5}]},
    options:{responsive:true,maintainAspectRatio:false,interaction:{intersect:false,mode:"nearest"},plugins:{legend:{display:false},tooltip:{callbacks:{title:items=>items[0]?.raw?.source?.gap ? "Collection gap" : new Date(items[0].raw.x).toLocaleString(),label:ctx=>pointTooltip(ctx,"Members")}}},scales:{x:timeScaleOptions(),y:{beginAtZero:false,ticks:{callback:value=>fmt(value)},grid:{color:document.documentElement.dataset.theme==="light"?"rgba(36,105,92,.18)":"rgba(154,224,206,.20)"}}}}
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

async function loadLocalHistory() {
  // The committed collector snapshot is a first-class data source, not merely
  // an emergency fallback. It is merged with API data on every request.
  for (const file of ["./data/data.json", "./data.json"]) {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 8000);
      let response;
      try { response = await fetch(`${file}?v=${Date.now()}`, {cache:"no-store", signal:controller.signal}); }
      finally { clearTimeout(timeout); }
      if (!response.ok) continue;
      const data = await response.json();
      const history = extractHistory(data);
      if (history.length) return {...(Array.isArray(data)?{}:data), history};
    } catch (error) {
      console.warn(`Could not load committed history from ${file}:`, error);
    }
  }
  return null;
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
      throw new Error("The API request timed out after 15 seconds.");
    }
    if (error instanceof TypeError) {
      throw new Error("The browser could not reach the API. Check the Worker URL, DNS and Cloudflare CORS settings.");
    }
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}

async function load(showSpinner = false) {
  const apiStatus = byId("apiStatus");
  const errorBox = byId("errorBox");
  const refreshButton = byId("refreshButton");
  let refreshError = null;
  let apiError = null;

  try {
    if (showSpinner && refreshButton) refreshButton.textContent = "Loading saved data…";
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
    const localData = await loadLocalHistory();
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
    if (showSpinner && refreshButton) refreshButton.textContent = "Refreshing API…";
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
    if (refreshButton) refreshButton.textContent = "Refresh data";
  }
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
byId("themeToggle")?.addEventListener("click", () => {
  applySiteTheme(document.documentElement.dataset.theme === "dark" ? "light" : "dark", true);
});

load();
setInterval(()=>fullPayload?.history?.length && setStatus(fullPayload.history.at(-1).time), 30_000);
setInterval(load, 60_000);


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
