let modalHistoryChart = null;
let modalHistoryPoints = [];
let modalHistoryRange = "7d";
let activeModalServer = null;

const byId = id => document.getElementById(id);
const fmt = value => Number(value || 0).toLocaleString();
const signed = value => {
  if (value == null || !Number.isFinite(Number(value))) return "—";
  const number = Math.round(Number(value));
  return `${number > 0 ? "+" : ""}${fmt(number)}`;
};
const pct = (online, members) => members ? online / members * 100 : 0;
const THEME_KEY = "discord-stats-theme";

let payload = null;
let visibleServers = [];
let chart = null;
let comparisonMetric = "members";


function downloadTopFile(filename, content, mimeType) {
  const blob = new Blob([content], {type: mimeType});
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function csvValue(value) {
  const text = value == null ? "" : String(value);
  return `"${text.replaceAll('"', '""')}"`;
}

function exportTopServers(format) {
  if (!payload?.servers?.length) {
    byId("topError").textContent = "Top Server data has not loaded yet.";
    byId("topError").classList.remove("hidden");
    return;
  }

  const exportedAt = new Date().toISOString();
  const servers = payload.servers.map((server, index) => ({
    rank: index + 1,
    name: server.name,
    inviteCode: server.code,
    inviteUrl: server.inviteUrl,
    members: Number(server.members || 0),
    online: Number(server.online || 0),
    onlineSharePercent: Number(pct(server.online, server.members).toFixed(2)),
    growth24h: server.growth24h ?? null,
    boosts: Number(server.boosts || 0),
    boostTier: Number(server.boostTier || 0),
    activityScore: server.activityScore ?? null,
    verification: server.verificationLabel || "Unknown",
    verified: Boolean(server.verified),
    community: Boolean(server.community),
    discoverable: Boolean(server.discoverable),
    collectedAt: server.collectedAt || payload.updatedAt || null
  }));

  const stamp = exportedAt.slice(0, 10);

  if (format === "json") {
    downloadTopFile(
      `top-discord-servers-${stamp}.json`,
      JSON.stringify({exportedAt, updatedAt: payload.updatedAt, servers}, null, 2),
      "application/json;charset=utf-8"
    );
    return;
  }

  const headers = Object.keys(servers[0]);
  const rows = servers.map(server => headers.map(key => csvValue(server[key])).join(","));
  const csv = [headers.join(","), ...rows].join("\r\n");

  downloadTopFile(
    `top-discord-servers-${stamp}.csv`,
    "\uFEFF" + csv,
    "text/csv;charset=utf-8"
  );
}

function applyTheme(theme, rerender = false) {
  const dark = theme !== "light";
  document.documentElement.dataset.theme = dark ? "dark" : "light";
  document.documentElement.style.colorScheme = dark ? "dark" : "light";
  localStorage.setItem(THEME_KEY, dark ? "dark" : "light");
  const button = byId("themeToggle");
  if (button) {
    button.classList.toggle("is-light", !dark);
    button.setAttribute("aria-pressed", String(dark));
    button.querySelector("span").textContent = dark ? "Dark mode" : "Light mode";
  }
  if (window.Chart) {
    Chart.defaults.color = dark ? "#94a099" : "#5f6d64";
    Chart.defaults.borderColor = dark ? "#26312b" : "#d7e0da";
  }
  if (rerender && payload) {
    renderChart();
    renderCustomComparison();
    if (typeof renderComparisonView === "function") renderComparisonView();
  }
}

function badgeHtml(server) {
  const badges = [];
  if (server.verified) badges.push('<span class="mini-badge verified">✓ Verified</span>');
  if (server.community) badges.push('<span class="mini-badge community">◆ Community</span>');
  if (server.discoverable) badges.push('<span class="mini-badge discoverable">⌕ Discoverable</span>');
  if (server.code === "minecraft") badges.push('<span class="mini-badge featured">★ Featured</span>');
  return badges.join("");
}

function growthClass(value) {
  return value > 0 ? "growth-positive" : value < 0 ? "growth-negative" : "growth-neutral";
}

function sortedServers(servers) {
  const mode = byId("serverSort").value;
  const values = {
    members: server => server.members,
    growth: server => server.growth24h ?? -Infinity,
    online: server => server.online,
    onlineRate: server => pct(server.online, server.members),
    boosts: server => server.boosts || 0,
    activity: server => server.activityScore ?? -Infinity
  };
  return [...servers].sort((a, b) => values[mode](b) - values[mode](a));
}


function renderFeaturedMinecraft(server) {
  if(!server) {
    byId("featuredMinecraft")?.classList.add("hidden");
    return;
  }

  byId("featuredMinecraft")?.classList.remove("hidden");
  byId("featuredMinecraftName").textContent = server.name || "Minecraft";
  byId("featuredMinecraftDescription").textContent =
    server.description || "The official Minecraft Discord community.";
  byId("featuredMinecraftMembers").textContent = fmt(server.members);
  byId("featuredMinecraftOnline").textContent = fmt(server.online);
  byId("featuredMinecraftRate").textContent =
    server.members ? `${pct(server.online,server.members).toFixed(1)}%` : "—";

  const icon = byId("featuredMinecraftIcon");
  if(icon){
    if(server.iconUrl){
      const image = document.createElement("img");
      image.id = "featuredMinecraftIcon";
      image.src = server.iconUrl;
      image.alt = `${server.name || "Minecraft"} Discord icon`;
      icon.replaceWith(image);
    }else if(icon.tagName === "DIV"){
      icon.textContent = String(server.name || "M").slice(0,1).toUpperCase();
    }
  }

  const link = byId("featuredMinecraftLink");
  if(link) link.href = server.inviteUrl || "https://discord.gg/minecraft";
}

function renderHighlights(servers) {
  const largest = [...servers].sort((a,b)=>b.members-a.members)[0];
  const fastest = [...servers].filter(s=>s.growth24h != null).sort((a,b)=>b.growth24h-a.growth24h)[0];
  const active = [...servers].sort((a,b)=>pct(b.online,b.members)-pct(a.online,a.members))[0];

  byId("largestServer").textContent = largest?.name || "—";
  byId("largestMembers").textContent = largest ? `${fmt(largest.members)} members · crown leader` : "Waiting for data";
  byId("fastestServer").textContent = fastest?.name || "Not enough history";
  byId("fastestGrowth").textContent = fastest ? `${signed(fastest.growth24h)} members in 24 hours` : "A full 24 hours of data is required";
  byId("mostActiveServer").textContent = active?.name || "—";
  byId("mostActiveRate").textContent = active ? `${pct(active.online,active.members).toFixed(2)}% currently online` : "Waiting for data";
}


function serverKey(server) {
  return String(
    server?.id ||
    server?.code ||
    server?.slug ||
    server?.name ||
    ""
  ).toLowerCase();
}

function renderLeaderboard(servers) {
  const ranked = [...servers].sort((a,b)=>b.members-a.members);
  const rankByCode = new Map(ranked.map((server,index)=>[serverKey(server),index+1]));

  byId("leaderboardRows").innerHTML = servers.length ? servers.map(server => {
    const rank = rankByCode.get(serverKey(server));
    return `<tr data-code="${serverKey(server)}">
      <td class="rank-cell rank-${rank}">${rank === 1 ? "♛ " : ""}#${rank}</td>
      <td><div class="table-server"><img src="${server.iconUrl || ""}" alt=""><div><strong>${server.name}</strong><small>discord.gg/${server.code}</small></div></div></td>
      <td><strong>${fmt(server.members)}</strong></td>
      <td>${fmt(server.online)} <small>(${pct(server.online,server.members).toFixed(1)}%)</small></td>
      <td class="${growthClass(server.growth24h)}">${signed(server.growth24h)}</td>
      <td>${server.boosts == null ? "—" : `${fmt(server.boosts)} · Tier ${server.boostTier ?? "—"}`}</td>
    </tr>`;
  }).join("") : '<tr><td colspan="6" class="empty">No servers match your search.</td></tr>';
}

function renderCards(servers) {
  const container = byId("serverCards");
  if(!container) return;

  const ranked = [...payload.servers].sort((a,b)=>b.members-a.members);
  const rankByCode = new Map(ranked.map((server,index)=>[serverKey(server),index+1]));

  container.innerHTML = servers.map(server => {
    const rank = rankByCode.get(serverKey(server));
    return `<article class="top-server-card" data-code="${serverKey(server)}" tabindex="0">
      <div class="card-banner" style="${server.bannerUrl ? `background-image:url('${server.bannerUrl}')` : ""}"></div>
      <span class="card-rank">#${rank}</span>
      ${rank === 1 ? '<span class="crown-mark">♛ Largest server</span>' : ""}
      <div class="card-body">
        <div class="card-title">
          <img src="${server.iconUrl || ""}" alt="${server.name} icon">
          <div class="card-title-copy"><h2>${server.name}</h2><p>discord.gg/${server.code}</p></div>
        </div>
        <div class="card-badges">${badgeHtml(server) || '<span class="mini-badge">Public invite</span>'}</div>
        <div class="card-stats">
          <div><span>Members</span><strong>${fmt(server.members)}</strong></div>
          <div><span>Online</span><strong>${fmt(server.online)}</strong></div>
          <div><span>24h growth</span><strong class="${growthClass(server.growth24h)}">${signed(server.growth24h)}</strong></div>
          <div><span>Online share</span><strong>${pct(server.online,server.members).toFixed(1)}%</strong></div>
          <div><span>Boosts</span><strong>${fmt(server.boosts || 0)}</strong></div>
          <div><span>Activity</span><strong>${server.activityScore ?? "—"}</strong></div>
        </div>
        <div class="card-footer"><span>${server.description || "Public Discord community"}</span><strong>Click to expand ↗</strong></div>
      </div>
    </article>`;
  }).join("");
}

function renderChart() {
  const canvas = byId("topServersChart");
  if (chart) chart.destroy();

  const metricMap = {
    members:{label:"Members",value:s=>s.members},
    online:{label:"Online",value:s=>s.online},
    growth24h:{label:"24-hour growth",value:s=>s.growth24h ?? 0},
    boosts:{label:"Boosts",value:s=>s.boosts || 0}
  };
  const metric = metricMap[comparisonMetric];
  const t = chartTheme();
  applyTopChartDefaults();
  chart = new Chart(canvas,{
    type:"bar",
    data:{
      labels:visibleServers.map(server=>server.name),
      datasets:[{
        label:metric.label,
        data:visibleServers.map(metric.value),
        backgroundColor:visibleServers.map((_,index)=>index===0 ? "rgba(197,255,255,.86)" : "rgba(88,229,238,.68)"),
        borderColor:visibleServers.map((_,index)=>index===0 ? t.beacon : t.diamond),
        borderWidth:1,
        borderRadius:8
      }]
    },
    options:{
      maintainAspectRatio:false,
      responsive:true,
      plugins:{legend:{display:false},tooltip:{callbacks:{label:context=>`${metric.label}: ${fmt(context.raw)}`}}},
      scales:{
        x:{grid:{display:false},ticks:{color:t.text,font:{weight:"700"}}},
        y:{beginAtZero:comparisonMetric!=="growth24h",grid:{color:t.grid},ticks:{color:t.text,font:{weight:"700"},callback:value=>Number(value).toLocaleString(undefined,{notation:"compact",maximumFractionDigits:1})}}
      }
    }
  });
}

function filterAndRender() {
  if (!payload) return;
  const query = byId("serverSearch").value.trim().toLowerCase();
  visibleServers = sortedServers(payload.servers.filter(server =>
    !query ||
    server.name.toLowerCase().includes(query) ||
    server.code.toLowerCase().includes(query) ||
    String(server.description || "").toLowerCase().includes(query)
  ));
  renderLeaderboard(visibleServers);
  renderCards(visibleServers);
  renderChart();
}


function topHistoryKey(server){
  return String(server?.id || server?.code || server?.slug || server?.name || "").toLowerCase();
}

function historyRangeMs(range){
  return range === "24h" ? 24*60*60*1000 :
    range === "30d" ? 30*24*60*60*1000 :
    7*24*60*60*1000;
}

function filteredModalHistory(){
  const cutoff = Date.now()-historyRangeMs(modalHistoryRange);
  return modalHistoryPoints.filter(point=>new Date(point.time).getTime()>=cutoff);
}

function renderModalHistory(){
  const canvas = byId("modalHistoryChart");
  const status = byId("modalHistoryStatus");
  if(!canvas || !window.Chart) return;

  const points = filteredModalHistory();
  modalHistoryChart?.destroy();

  if(points.length < 2){
    if(status) status.textContent = "Not enough stored history for this range yet.";
    modalHistoryChart = null;
    return;
  }

  const t = chartTheme();
  applyTopChartDefaults();
  modalHistoryChart = new Chart(canvas,{
    type:"line",
    data:{
      labels:points.map(point=>new Date(point.time)),
      datasets:[
        {
          label:"Members",
          data:points.map(point=>point.members),
          borderColor:t.diamond,
          backgroundColor:"rgba(88,229,238,.18)",
          fill:true,
          tension:.28,
          pointRadius:0,
          yAxisID:"members"
        },
        {
          label:"Online",
          data:points.map(point=>point.online),
          borderColor:t.lapis,
          backgroundColor:"transparent",
          tension:.28,
          pointRadius:0,
          yAxisID:"online"
        }
      ]
    },
    options:{
      responsive:true,
      maintainAspectRatio:false,
      interaction:{mode:"index",intersect:false},
      plugins:{legend:{position:"top"}},
      scales:{
        x:{
          type:"time",
          time:{tooltipFormat:"dd MMM yyyy, HH:mm"},
          grid:{display:false},
          ticks:{maxTicksLimit:7,color:t.text,font:{weight:"700"}}
        },
        members:{position:"left",beginAtZero:false,grid:{color:t.grid},ticks:{color:t.text,font:{weight:"700"}}},
        online:{position:"right",beginAtZero:false,grid:{display:false}}
      }
    }
  });

  if(status){
    status.textContent = `${points.length.toLocaleString()} stored readings · ${new Date(points[0].time).toLocaleDateString()} to ${new Date(points.at(-1).time).toLocaleString()}`;
  }
}

async function loadModalHistory(server){
  const status = byId("modalHistoryStatus");
  modalHistoryPoints = [];
  modalHistoryChart?.destroy();
  modalHistoryChart = null;
  if(status) status.textContent = "Loading stored history…";

  try{
    const key = encodeURIComponent(topHistoryKey(server));
    const response = await fetch(`${API_BASE}/top-server-history?key=${key}`,{cache:"no-store"});
    const data = await response.json();
    if(!response.ok) throw new Error(data.error || `History request failed (${response.status})`);
    modalHistoryPoints = Array.isArray(data.history) ? data.history : [];
    renderModalHistory();
  }catch(error){
    if(status) status.textContent = error.message || "No stored history is available yet.";
  }
}

function openModal(code) {
  const server = payload?.servers.find(item=>item.code===code);
  if (!server) return;
  const modal = byId("serverModal");
  activeModalServer = server;
  byId("modalServerName").textContent = server.name;
  byId("modalIcon").src = server.iconUrl || "";
  byId("modalDescription").textContent = server.description || "No public server description is provided by this invite.";
  byId("modalBanner").style.backgroundImage = server.bannerUrl ? `url("${server.bannerUrl}")` : "";
  byId("modalBadges").innerHTML = badgeHtml(server) || '<span class="mini-badge">Public invite</span>';
  byId("modalStats").innerHTML = `
    <article><span>Members</span><strong>${fmt(server.members)}</strong></article>
    <article><span>Online</span><strong>${fmt(server.online)}</strong></article>
    <article><span>24h growth</span><strong class="${growthClass(server.growth24h)}">${signed(server.growth24h)}</strong></article>
    <article><span>Online share</span><strong>${pct(server.online,server.members).toFixed(2)}%</strong></article>
    <article><span>Boosts</span><strong>${fmt(server.boosts || 0)}</strong></article>
    <article><span>Boost tier</span><strong>Tier ${server.boostTier || 0}</strong></article>
    <article><span>Activity score</span><strong>${server.activityScore ?? "—"}</strong></article>
    <article><span>Verification</span><strong>${server.verificationLabel || "Unknown"}</strong></article>`;
  byId("modalDetails").innerHTML = `
    <div><span>Invite code</span><strong>${server.code}</strong></div>
    <div><span>Guild ID</span><strong>${server.id || "Unavailable"}</strong></div>
    <div><span>Invite channel</span><strong>${server.channel || "Unavailable"}</strong></div>
    <div><span>Message activity updated</span><strong>${server.activityUpdatedAt ? new Date(server.activityUpdatedAt).toLocaleString() : "Unavailable"}</strong></div>
    <div><span>Latest collection</span><strong>${new Date(server.collectedAt).toLocaleString()}</strong></div>`;
  byId("modalInvite").href = server.inviteUrl;
  modal.classList.remove("hidden");
  document.body.classList.add("modal-open");
}

function closeModal() {
  byId("serverModal")?.classList.add("hidden");
  document.body.classList.remove("modal-open");
}

function render(data) {
  data.servers = [...(data.servers || [])].sort((a,b)=>b.members-a.members).slice(0,10);
  data.featuredServer = data.featuredServer ? {
    ...data.featuredServer,
    isFeaturedMinecraft: true,
    code: data.featuredServer.code || "minecraft",
    name: data.featuredServer.name || "Minecraft"
  } : null;
  renderFeaturedMinecraft(data.featuredServer);
  payload = data;
  renderHighlights(data.servers);
  byId("topUpdated").textContent = `Updated ${new Date(data.updatedAt).toLocaleString()}`;
  byId("trackerStatus").textContent = data.errors?.length ? "Tracker partially live" : "Tracker live";
  byId("statusSmall").textContent = `${data.servers.length} servers available`;
  byId("statusDot").className = data.errors?.length ? "pulse warning" : "pulse";
  if(data.errors?.length){
    byId("topError").textContent = `Discord temporarily rejected some invite lookups: ${data.errors.join(" | ")}. Cached results remain visible where available.`;
    byId("topError").classList.remove("hidden");
  }else{
    byId("topError").classList.add("hidden");
  }
  filterAndRender();
  if(!selectedCompareKeys.length && data.servers?.length){
    selectedCompareKeys = data.servers.slice(0,3).map(stableServerKey);
  }
  renderCustomComparison();
}

async function load(force=false) {
  const apiBase = String(window.DISCORD_STATS_API || "").replace(/\/$/,"");
  const button = byId("refreshTopButton");
  try {
    if (button) button.textContent = force ? "Refreshing…" : "Refresh stats";
    const path = force ? "/refresh-top-servers" : "/top-servers";
    const response = await fetch(`${apiBase}${path}?cache=${Date.now()}`,{cache:"no-store"});
    const contentType = response.headers.get("content-type") || "";
    if (!contentType.includes("application/json")) {
      const preview = (await response.text()).slice(0, 180);
      throw new Error(`Worker returned a non-JSON response (${response.status}): ${preview}`);
    }
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || `Worker returned ${response.status}`);
    if (!Array.isArray(data.servers)) {
      throw new Error("The Worker response did not contain a servers list.");
    }
    render(data);
  } catch(error) {
    byId("trackerStatus").textContent = "Tracker error";
    byId("statusDot").className = "pulse offline";
    byId("topError").textContent = error.message;
    byId("topError").classList.remove("hidden");
  } finally {
    if (button) button.textContent = "Refresh stats";
  }
}



let discoveryPayload = null;
let discoveryPage = 1;

function escapeDiscoveryHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, character => ({
    "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
  })[character]);
}

function discoveryUrl(value) {
  try {
    const url = new URL(String(value || ""));
    return url.protocol === "https:" ? url.href : "";
  } catch {
    return "";
  }
}

function discoveryCategoryList(server) {
  const values = [...(Array.isArray(server?.categories) ? server.categories : []),
    ...(Array.isArray(server?.tags) ? server.tags : []),
    ...(Array.isArray(server?.topics) ? server.topics : [])];
  return [...new Set(values.map(value => {
    if (typeof value === "string") return value.trim();
    return String(value?.name || value?.label || "").trim();
  }).filter(Boolean))];
}

function renderDiscoveryCategoryOptions() {
  const select = byId("discoveryCategory");
  if (!select) return;
  const selected = select.value;
  const categories = [...new Set((discoveryPayload?.servers || []).flatMap(discoveryCategoryList))]
    .sort((a,b)=>a.localeCompare(b));
  select.innerHTML = '<option value="">All categories</option>' +
    categories.map(category => `<option value="${escapeDiscoveryHtml(category)}">${escapeDiscoveryHtml(category)}</option>`).join("");
  select.value = categories.includes(selected) ? selected : "";
}

function discoverySummaries(server) {
  const webPresence = server?.webPresence || {};
  const summaries = server?.channelSummaries || server?.publicChannelSummaries ||
    webPresence.channelSummaries || [];
  return Array.isArray(summaries) ? summaries.filter(item =>
    item && typeof (item.summary || item.text || item.content) === "string"
  ).slice(0,3) : [];
}

function discoveryIntelHtml(server) {
  const summaries = discoverySummaries(server);
  const topics = Array.isArray(server?.topics) ? server.topics :
    Array.isArray(server?.tags) ? server.tags : [];
  const topicMarkup = topics.slice(0,5).map(topic => {
    const label = typeof topic === "string" ? topic : topic?.name || topic?.label;
    return label ? `<span class="discovery-topic">${escapeDiscoveryHtml(label)}</span>` : "";
  }).join("");
  const summaryMarkup = summaries.map(item => {
    const channel = item.channelName || item.channel || item.name || "Public channel";
    const summary = item.summary || item.text || item.content;
    return `<article class="discovery-summary">
      <span>${escapeDiscoveryHtml(channel)}</span>
      <p>${escapeDiscoveryHtml(summary)}</p>
    </article>`;
  }).join("");
  const webPage = discoveryUrl(server?.serverWebPageUrl || server?.webPageUrl || server?.serverPageUrl || server?.landingPageUrl);
  if (!topicMarkup && !summaryMarkup && !webPage) return "";
  return `<section class="discovery-intel" aria-label="Public server topics">
    ${topicMarkup ? `<div class="discovery-topics">${topicMarkup}</div>` : ""}
    ${summaryMarkup ? `<div class="discovery-summaries"><h4>Public channel summaries</h4>${summaryMarkup}</div>` : ""}
    ${webPage ? `<a class="discovery-webpage-link" href="${webPage}" target="_blank" rel="noopener noreferrer">Open server web page ↗</a>` : ""}
  </section>`;
}

function discoverySorted(servers) {
  const mode = byId("discoverySort")?.value || "discovery";
  const query = (byId("discoverySearch")?.value || "").trim().toLowerCase();
  const category = (byId("discoveryCategory")?.value || "").toLowerCase();
  const filtered = servers.filter(server => {
    const categories = discoveryCategoryList(server);
    const searchable = [
      server.name, server.description, server.code,
      ...categories,
      ...(Array.isArray(server.topics) ? server.topics.map(item => typeof item === "string" ? item : item?.name || "") : []),
      ...discoverySummaries(server).map(item => item.summary || item.text || item.content || "")
    ].join(" ").toLowerCase();
    return (!query || searchable.includes(query)) &&
      (!category || categories.some(item => item.toLowerCase() === category));
  });

  const copy = [...filtered];
  if(mode === "members") copy.sort((a,b)=>Number(b.members || 0)-Number(a.members || 0));
  if(mode === "online") copy.sort((a,b)=>Number(b.online || 0)-Number(a.online || 0));
  if(mode === "onlineRate") copy.sort((a,b)=>pct(b.online,b.members)-pct(a.online,a.members));
  if(mode === "name") copy.sort((a,b)=>String(a.name || "").localeCompare(String(b.name || "")));
  if(mode === "recent") copy.sort((a,b)=>{
    const dateA = new Date(a.firstSeenAt || a.discoveredAt || a.addedAt || a.createdAt || 0).getTime();
    const dateB = new Date(b.firstSeenAt || b.discoveredAt || b.addedAt || b.createdAt || 0).getTime();
    return dateB - dateA;
  });
  return copy;
}

function discoveryBadge(server) {
  const badges = [];
  if(server.verified) badges.push('<span class="mini-badge verified">✓ Verified</span>');
  if(server.partnered) badges.push('<span class="mini-badge partnered">◆ Partnered</span>');
  if(server.discoverable !== false && !badges.length) badges.push('<span class="mini-badge discoverable">⌕ Discovery</span>');
  return badges.join("");
}

function renderDiscoveryCards() {
  if(!discoveryPayload) return;
  const servers = discoverySorted(discoveryPayload.servers || []);
  byId("discoveryCards").innerHTML = servers.length ? servers.map(server => {
    const name = escapeDiscoveryHtml(server.name || "Unnamed server");
    const description = escapeDiscoveryHtml(server.description || "Public Discord Discovery community.");
    const iconUrl = discoveryUrl(server.iconUrl);
    const bannerUrl = discoveryUrl(server.bannerUrl);
    const pageUrl = discoveryUrl(server.discoveryUrl);
    const key = escapeDiscoveryHtml(stableServerKey(server));
    const categories = discoveryCategoryList(server).slice(0,3).map(category =>
      `<span class="discovery-topic">${escapeDiscoveryHtml(category)}</span>`).join("");
    return `
    <article class="discovery-card">
      <div class="discovery-card-banner" style="${bannerUrl ? `background-image:url(&quot;${bannerUrl}&quot;)` : ""}"></div>
      <div class="discovery-card-content">
        <div class="discovery-title">
          ${iconUrl ? `<img src="${iconUrl}" alt="">` : '<span class="discovery-icon-fallback">◆</span>'}
          <div>
            <h3>${name}</h3>
            <div class="card-badges">${discoveryBadge(server)}</div>
          </div>
        </div>
        <p>${description}</p>
        ${categories ? `<div class="discovery-topics" aria-label="Server categories">${categories}</div>` : ""}
        <div class="discovery-stats">
          <div><span>Members</span><strong>${fmt(server.members)}</strong></div>
          <div><span>Online</span><strong>${fmt(server.online)}</strong></div>
          <div><span>Online share</span><strong>${pct(server.online,server.members).toFixed(1)}%</strong></div>
        </div>
        ${discoveryIntelHtml(server)}
        <div class="discovery-actions">
          ${pageUrl ? `<a class="secondary discovery-open" href="${pageUrl}" target="_blank" rel="noopener noreferrer">View on Discord ↗</a>` : '<span class="discovery-open-unavailable">Discord page unavailable</span>'}
          <button type="button" class="discovery-compare-button" data-compare-key="${key}">+ Compare</button>
        </div>
      </div>
    </article>`;
  }).join("") : '<p class="empty">No servers on this page match your filters.</p>';
}

function renderDiscoveryPagination() {
  const totalPages = Math.max(1,Number(discoveryPayload?.totalPages || discoveryPage + 1));
  byId("discoveryPrevious").disabled = discoveryPage <= 1;
  byId("discoveryNext").disabled = discoveryPage >= totalPages;

  const start = Math.max(1,discoveryPage - 2);
  const end = Math.min(totalPages,discoveryPage + 2);
  const pages = [];
  if(start > 1) pages.push(1);
  if(start > 2) pages.push("…");
  for(let page = start; page <= end; page++) pages.push(page);
  if(end < totalPages - 1) pages.push("…");
  if(end < totalPages) pages.push(totalPages);

  byId("discoveryPageNumbers").innerHTML = pages.map(page =>
    page === "…"
      ? '<span class="page-gap">…</span>'
      : `<button type="button" class="${page === discoveryPage ? "active" : ""}" data-discovery-page="${page}">${page}</button>`
  ).join("");
}

async function loadDiscovery(page = 1,force = false) {
  const apiBase = String(window.DISCORD_STATS_API || "").replace(/\/$/,"");
  discoveryPage = Math.max(1,Number(page) || 1);
  byId("discoveryCards").innerHTML = '<p class="empty">Loading Discord Discovery…</p>';

  try {
    const response = await fetch(`${apiBase}/discovery?page=${discoveryPage}${force ? "&refresh=1" : ""}&cache=${Date.now()}`,{cache:"no-store"});
    const data = await response.json();
    if(!response.ok) throw new Error(data.error || `Discovery returned ${response.status}`);
    discoveryPayload = data;
    renderDiscoveryCategoryOptions();
    byId("discoveryCount").textContent = data.totalResults
      ? `${fmt(data.totalResults)} servers · page ${discoveryPage} of ${fmt(data.totalPages)}`
      : `Page ${discoveryPage}`;
    renderDiscoveryCards();
    renderDiscoveryPagination();
  } catch(error) {
    byId("discoveryCards").innerHTML = `<p class="empty">${error.message}</p>`;
  }
}

applyTheme(localStorage.getItem(THEME_KEY) || "dark");
byId("themeToggle").addEventListener("click",()=>applyTheme(document.documentElement.dataset.theme==="dark"?"light":"dark",true));
byId("refreshTopButton")?.addEventListener("click",()=>load(true));
const exportTopButton = byId("exportTopButton");
const exportTopPopover = byId("exportTopPopover");

exportTopButton?.addEventListener("click",event=>{
  event.stopPropagation();
  if (!exportTopPopover) return;
  const opening = exportTopPopover.classList.contains("hidden");
  exportTopPopover.classList.toggle("hidden", !opening);
  exportTopButton.setAttribute("aria-expanded", String(opening));
});

exportTopPopover?.addEventListener("click",event=>{
  const button = event.target.closest("[data-top-export]");
  if (!button) return;
  exportTopServers(button.dataset.topExport);
  exportTopPopover.classList.add("hidden");
  exportTopButton?.setAttribute("aria-expanded", "false");
});
byId("serverSearch").addEventListener("input",filterAndRender);
byId("serverSort").addEventListener("change",filterAndRender);
byId("comparisonButtons").addEventListener("click",event=>{
  const button = event.target.closest("button[data-metric]");
  if (!button) return;
  comparisonMetric = button.dataset.metric;
  document.querySelectorAll("#comparisonButtons button").forEach(item=>item.classList.toggle("active",item===button));
  renderChart();
});
document.addEventListener("click",event=>{
  if (!event.target.closest(".export-menu")) {
    byId("exportTopPopover")?.classList.add("hidden");
    byId("exportTopButton")?.setAttribute("aria-expanded", "false");
  }
  if (event.target.closest("[data-close-modal]")) closeModal();
});
document.addEventListener("keydown",event=>{
  if (event.key==="Escape") closeModal();
});

byId("discoverySearch")?.addEventListener("input", renderDiscoveryCards);
byId("discoverySort")?.addEventListener("change", renderDiscoveryCards);
byId("discoveryCategory")?.addEventListener("change", renderDiscoveryCards);

byId("discoveryPrevious")?.addEventListener("click", () => {
  if (discoveryPage > 1) loadDiscovery(discoveryPage - 1);
});

byId("discoveryNext")?.addEventListener("click", () => {
  const totalPages = Number(discoveryPayload?.totalPages || Infinity);
  if (discoveryPage < totalPages) loadDiscovery(discoveryPage + 1);
});

byId("discoveryPageNumbers")?.addEventListener("click", event => {
  const button = event.target.closest("[data-discovery-page]");
  if (button) loadDiscovery(Number(button.dataset.discoveryPage));
});

load();
loadDiscovery(1);
setInterval(load,60_000);



let customCompareChart = null;
let selectedCompareKeys = [];

function stableServerKey(server) {
  return String(server?.id || server?.code || server?.slug || server?.name || "").toLowerCase();
}

function customMetricConfig(metric) {
  const configs = {
    members:{label:"Members",value:s=>Number(s.members || 0),format:v=>fmt(v)},
    online:{label:"Online",value:s=>Number(s.online || 0),format:v=>fmt(v)},
    onlineRate:{label:"Online share",value:s=>pct(s.online,s.members),format:v=>`${Number(v).toFixed(1)}%`},
    growth24h:{label:"24-hour growth",value:s=>s.growth24h == null ? null : Number(s.growth24h),format:v=>signed(v)},
    boosts:{label:"Boosts",value:s=>s.boosts == null ? null : Number(s.boosts),format:v=>v == null ? "—" : fmt(v)},
    activityScore:{label:"Activity score",value:s=>s.activityScore == null ? null : Number(s.activityScore),format:v=>v == null ? "—" : fmt(v)}
  };
  return configs[metric] || configs.members;
}

function compareServersAvailable() {
  const featured = payload?.featuredServer ? [payload.featuredServer] : [];
  const ranked = Array.isArray(payload?.servers) ? payload.servers : [];
  const discovered = Array.isArray(discoveryPayload?.servers) ? discoveryPayload.servers : [];
  const seen = new Set();

  return [...featured, ...ranked, ...discovered].filter(server => {
    const key = stableServerKey(server);
    if(!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function isFeaturedMinecraft(server) {
  return Boolean(
    server?.isFeaturedMinecraft ||
    String(server?.code || "").toLowerCase() === "minecraft" ||
    stableServerKey(server) === stableServerKey(payload?.featuredServer)
  );
}

function renderComparePicker() {
  const picker = byId("compareServerPicker");
  if(!picker) return;
  picker.innerHTML = compareServersAvailable().map(server=>{
    const key = stableServerKey(server);
    const checked = selectedCompareKeys.includes(key);
    const featured = isFeaturedMinecraft(server);
    return `<label class="compare-server-option ${checked ? "selected" : ""} ${featured ? "featured-compare-option" : ""}">
      <input type="checkbox" value="${key}" ${checked ? "checked" : ""}>
      ${server.iconUrl ? `<img src="${server.iconUrl}" alt="">` : `<span class="compare-server-letter">${String(server.name || "?").slice(0,1)}</span>`}
      <span>
        <strong>${featured ? "★ " : ""}${server.name}</strong>
        <small>${featured ? "Featured Minecraft · " : ""}${fmt(server.members)} members</small>
      </span>
      <b>${checked ? "✓" : "+"}</b>
    </label>`;
  }).join("");
}

function openCompareDrawer() {
  renderComparePicker();
  byId("compareDrawer")?.classList.remove("hidden");
  document.body.style.overflow = "hidden";
}

function closeCompareDrawer() {
  byId("compareDrawer")?.classList.add("hidden");
  document.body.style.overflow = "";
}

function renderCustomComparison() {
  const metricName = byId("customCompareMetric")?.value || "members";
  const metric = customMetricConfig(metricName);
  const selected = compareServersAvailable().filter(server=>selectedCompareKeys.includes(stableServerKey(server)));

  byId("compareMetricLabel").textContent = metric.label;
  byId("compareSelectionSummary").innerHTML = selected.length
    ? selected.map(server=>`<span class="compare-chip ${isFeaturedMinecraft(server) ? "featured-minecraft-chip" : ""}">${server.iconUrl ? `<img src="${server.iconUrl}" alt="">` : ""}${isFeaturedMinecraft(server) ? "★ " : ""}${server.name}</span>`).join("")
    : "<span>No servers selected yet</span>";

  const values = selected
    .map(server=>({server,value:metric.value(server)}))
    .filter(item=>item.value != null && Number.isFinite(Number(item.value)))
    .sort((a,b)=>b.value-a.value);

  const winner = values[0];
  const last = values.at(-1);
  byId("compareWinner").textContent = winner?.server.name || "—";
  byId("compareWinnerNote").textContent = winner ? metric.format(winner.value) : "Choose servers to begin";

  if(values.length > 1){
    const gap = winner.value - last.value;
    byId("compareGap").textContent = metric.format(gap);
    byId("compareGapNote").textContent = `${winner.server.name} vs ${last.server.name}`;
  }else{
    byId("compareGap").textContent = "—";
    byId("compareGapNote").textContent = "Select at least two servers";
  }

  const canvas = byId("customCompareChart");
  if(!canvas || !window.Chart) return;
  if(customCompareChart) customCompareChart.destroy();

  customCompareChart = new Chart(canvas,{
    type:"bar",
    data:{
      labels:selected.map(server=>server.name),
      datasets:[{
        data:selected.map(server=>metric.value(server) ?? 0),
        borderWidth:1,
        borderRadius:12,
        backgroundColor:selected.map((_,index)=>index===0 ? "rgba(99,216,255,.72)" : "rgba(78,143,255,.62)"),
        borderColor:selected.map((_,index)=>index===0 ? t.beacon : t.diamond)
      }]
    },
    options:{
      maintainAspectRatio:false,
      responsive:true,
      plugins:{
        legend:{display:false},
        tooltip:{callbacks:{label:context=>`${metric.label}: ${metric.format(context.raw)}`}}
      },
      scales:{
        x:{grid:{display:false}},
        y:{
          beginAtZero:metricName!=="growth24h",
          ticks:{callback:value=>metricName==="onlineRate" ? `${value}%` : Number(value).toLocaleString(undefined,{notation:"compact",maximumFractionDigits:1})}
        }
      }
    }
  });
}

byId("compareFeaturedMinecraft")?.addEventListener("click",()=>{
  const server = payload?.featuredServer;
  if(!server) return;
  const key = stableServerKey(server);
  if(!selectedCompareKeys.includes(key)){
    if(selectedCompareKeys.length >= 4) selectedCompareKeys.pop();
    selectedCompareKeys.unshift(key);
  }
  syncCompareUI();
  renderCustomComparison();
  openCompareDrawer();
});

byId("openCompareButton")?.addEventListener("click",openCompareDrawer);
byId("closeCompareButton")?.addEventListener("click",closeCompareDrawer);
byId("closeCompareBackdrop")?.addEventListener("click",closeCompareDrawer);
byId("clearCompareButton")?.addEventListener("click",()=>{
  selectedCompareKeys = [];
  renderComparePicker();
});
byId("compareServerPicker")?.addEventListener("change",event=>{
  const input = event.target.closest('input[type="checkbox"]');
  if(!input) return;
  const key = input.value;
  if(input.checked){
    if(selectedCompareKeys.length >= 4){
      input.checked = false;
      return;
    }
    if(!selectedCompareKeys.includes(key)) selectedCompareKeys.push(key);
  }else{
    selectedCompareKeys = selectedCompareKeys.filter(item=>item!==key);
  }
  renderComparePicker();
});
byId("applyCompareButton")?.addEventListener("click",()=>{
  closeCompareDrawer();
  renderCustomComparison();
  byId("compareStudio")?.scrollIntoView({behavior:"smooth",block:"start"});
});
byId("customCompareMetric")?.addEventListener("change",renderCustomComparison);


function syncCompareUI(){
  const featuredButton = byId("compareFeaturedMinecraft");
  if(featuredButton && payload?.featuredServer){
    const featuredSelected = selectedCompareKeys.includes(stableServerKey(payload.featuredServer));
    featuredButton.classList.toggle("active", featuredSelected);
    featuredButton.textContent = featuredSelected ? "✓ Minecraft added" : "+ Compare Minecraft";
  }

  document.querySelectorAll("[data-compare-key]").forEach(button=>{
    button.classList.toggle("active",selectedCompareKeys.includes(button.dataset.compareKey));
    button.textContent = selectedCompareKeys.includes(button.dataset.compareKey) ? "Added" : "+ Compare";
  });

  const bar = byId("stickyCompareBar");
  if(!bar) return;
  const selected = compareServersAvailable().filter(server=>selectedCompareKeys.includes(stableServerKey(server)));
  bar.classList.toggle("hidden",selected.length===0);
  byId("stickyCompareServers").innerHTML = selected.map(server=>`
    <span class="sticky-server-chip ${isFeaturedMinecraft(server) ? "featured-minecraft-chip" : ""}">
      ${server.iconUrl ? `<img src="${server.iconUrl}" alt="">` : ""}
      ${isFeaturedMinecraft(server) ? "★ " : ""}${server.name}
    </span>
  `).join("");
}

function toggleServerComparison(key){
  if(selectedCompareKeys.includes(key)){
    selectedCompareKeys = selectedCompareKeys.filter(item=>item!==key);
  }else{
    if(selectedCompareKeys.length>=4) return;
    selectedCompareKeys.push(key);
  }
  syncCompareUI();
}

function injectComparisonButtons(){
  const rows = document.querySelectorAll(".top-table tbody tr");
  rows.forEach((row,index)=>{
    const server = payload?.servers?.[index];
    if(!server || row.querySelector(".compare-row-button")) return;
    const key = stableServerKey(server);
    const cell = document.createElement("td");
    cell.innerHTML = `<button type="button" class="compare-row-button" data-compare-key="${key}">+ Compare</button>`;
    row.appendChild(cell);
  });

  const headRow = document.querySelector(".top-table thead tr");
  if(headRow && !headRow.querySelector(".compare-heading")){
    const th = document.createElement("th");
    th.className = "compare-heading";
    th.textContent = "Compare";
    headRow.appendChild(th);
  }

  syncCompareUI();
}

document.addEventListener("click",event=>{
  const button = event.target.closest("[data-compare-key]");
  if(!button) return;
  event.preventDefault();
  toggleServerComparison(button.dataset.compareKey);
});

byId("heroCompareButton")?.addEventListener("click",openCompareDrawer);

byId("stickyCompareMetric")?.addEventListener("change",event=>{
  const metricSelect = byId("customCompareMetric");
  if(metricSelect) metricSelect.value = event.target.value;
});
byId("stickyCompareRun")?.addEventListener("click",()=>{
  const metricSelect = byId("customCompareMetric");
  if(metricSelect) metricSelect.value = byId("stickyCompareMetric")?.value || "members";
  renderCustomComparison();
  byId("compareStudio")?.scrollIntoView({behavior:"smooth",block:"start"});
});
byId("stickyCompareClear")?.addEventListener("click",()=>{
  selectedCompareKeys = [];
  syncCompareUI();
  renderCustomComparison();
});

const originalFilterAndRender = typeof filterAndRender === "function" ? filterAndRender : null;
if(originalFilterAndRender){
  filterAndRender = function(...args){
    const result = originalFilterAndRender.apply(this,args);
    requestAnimationFrame(injectComparisonButtons);
    return result;
  };
}

const originalRenderDiscovery = typeof renderDiscovery === "function" ? renderDiscovery : null;
if(originalRenderDiscovery){
  renderDiscovery = function(...args){
    const result = originalRenderDiscovery.apply(this,args);
    requestAnimationFrame(injectComparisonButtons);
    return result;
  };
}

window.addEventListener("load",()=>setTimeout(injectComparisonButtons,600));


/* ---------- v3 comparison, trend and profile enhancements ---------- */
let customCompareView = "bar";

function trendInfo(server){
  const growth = server?.growth24h;
  if(growth == null) return {label:"New history",className:"new",note:"Waiting for a full 24-hour baseline"};
  const base = Number(server.members || 0) - Number(growth || 0);
  const rate = base > 0 ? (Number(growth) / base) * 100 : 0;
  if(rate > 0.08) return {label:"Growing",className:"growing",note:`${rate.toFixed(2)}% growth over 24h`};
  if(rate < -0.08) return {label:"Declining",className:"declining",note:`${Math.abs(rate).toFixed(2)}% decline over 24h`};
  return {label:"Stable",className:"stable",note:"Movement is within the stable range"};
}

function rankMovementHtml(server){
  const movement = Number(server?.rankChange ?? server?.rankMovement ?? 0);
  if(!movement) return '<span class="rank-movement neutral">•</span>';
  if(movement > 0) return `<span class="rank-movement up">↑${movement}</span>`;
  return `<span class="rank-movement down">↓${Math.abs(movement)}</span>`;
}

function serverProfileKey(server){
  return String(server?.id || server?.code || server?.name || "").toLowerCase();
}

function renderEnhancedLeaderboard(){
  if(!payload) return;
  const query = byId("serverSearch")?.value.trim().toLowerCase() || "";
  const servers = sortedServers(payload.servers.filter(server =>
    !query ||
    String(server.name || "").toLowerCase().includes(query) ||
    String(server.code || "").toLowerCase().includes(query) ||
    String(server.description || "").toLowerCase().includes(query)
  ));
  visibleServers = servers;

  const ranked = [...payload.servers].sort((a,b)=>b.members-a.members);
  const rankByKey = new Map(ranked.map((server,index)=>[serverProfileKey(server),index+1]));

  const rows = byId("leaderboardRows");
  if(!rows) return;
  rows.innerHTML = servers.length ? servers.map(server=>{
    const rank = rankByKey.get(serverProfileKey(server));
    const trend = trendInfo(server);
    return `<tr data-code="${server.code || ""}" data-profile-key="${serverProfileKey(server)}">
      <td class="rank-cell rank-${rank}">
        <span>${rank === 1 ? "♛ " : ""}#${rank}</span>
        ${rankMovementHtml(server)}
      </td>
      <td>
        <button class="server-profile-trigger" type="button" data-open-profile="${serverProfileKey(server)}">
          ${server.iconUrl ? `<img src="${server.iconUrl}" alt="">` : `<span class="server-letter">${String(server.name || "?").slice(0,1)}</span>`}
          <span><strong>${server.name}</strong><small>${server.code ? `discord.gg/${server.code}` : "Public Discord community"}</small></span>
        </button>
      </td>
      <td><strong>${fmt(server.members)}</strong></td>
      <td>${fmt(server.online)} <small>(${pct(server.online,server.members).toFixed(1)}%)</small></td>
      <td>
        <div class="growth-stack">
          <strong class="${growthClass(server.growth24h)}">${signed(server.growth24h)}</strong>
          <span class="trend-badge ${trend.className}">${trend.label}</span>
        </div>
      </td>
      <td>${server.boosts == null ? "—" : `${fmt(server.boosts)} · Tier ${server.boostTier ?? "—"}`}</td>
      <td><button type="button" class="compare-row-button" data-compare-key="${serverProfileKey(server)}">+ Compare</button></td>
    </tr>`;
  }).join("") : '<tr><td colspan="7" class="empty">No servers match your search.</td></tr>';

  const head = document.querySelector(".top-table thead tr");
  if(head && head.children.length === 6){
    const th = document.createElement("th");
    th.textContent = "Compare";
    head.appendChild(th);
  }
  syncCompareUI();
}

function selectedComparisonServers(){
  return compareServersAvailable().filter(server=>selectedCompareKeys.includes(stableServerKey(server)));
}

function allComparisonMetrics(){
  return [
    {key:"members",label:"Members",value:s=>Number(s.members || 0),format:v=>fmt(v)},
    {key:"online",label:"Online",value:s=>Number(s.online || 0),format:v=>fmt(v)},
    {key:"onlineRate",label:"Online share",value:s=>pct(s.online,s.members),format:v=>`${Number(v).toFixed(1)}%`},
    {key:"growth24h",label:"24h growth",value:s=>s.growth24h == null ? null : Number(s.growth24h),format:v=>v == null ? "—" : signed(v)},
    {key:"boosts",label:"Boosts",value:s=>s.boosts == null ? null : Number(s.boosts),format:v=>v == null ? "—" : fmt(v)},
    {key:"activityScore",label:"Activity",value:s=>s.activityScore == null ? null : Number(s.activityScore),format:v=>v == null ? "—" : fmt(v)}
  ];
}

function normalisedMetricValues(servers, metric){
  const raw = servers.map(server=>metric.value(server));
  const valid = raw.filter(value=>value != null && Number.isFinite(Number(value)));
  const max = Math.max(...valid.map(Number),1);
  const min = Math.min(...valid.map(Number),0);
  return raw.map(value=>{
    if(value == null || !Number.isFinite(Number(value))) return 0;
    if(metric.key === "growth24h" && min < 0) return ((Number(value)-min)/(max-min || 1))*100;
    return (Number(value)/max)*100;
  });
}

function renderComparisonTable(){
  const host = byId("comparisonStatTable");
  if(!host) return;
  const servers = selectedComparisonServers();
  const metrics = allComparisonMetrics();
  if(!servers.length){
    host.innerHTML = '<div class="empty">Choose servers to build the comparison table.</div>';
    return;
  }

  host.innerHTML = `<div class="comparison-table-scroll"><table>
    <thead><tr><th>Metric</th>${servers.map(server=>`<th>${server.name}</th>`).join("")}</tr></thead>
    <tbody>${metrics.map(metric=>{
      const values = servers.map(server=>metric.value(server));
      const valid = values.filter(value=>value != null && Number.isFinite(Number(value)));
      const best = valid.length ? Math.max(...valid.map(Number)) : null;
      return `<tr><th>${metric.label}</th>${values.map(value=>`
        <td class="${best != null && Number(value) === best ? "metric-winner" : ""}">
          ${metric.format(value)}
          ${best != null && Number(value) === best ? '<span class="winner-badge">Winner</span>' : ""}
        </td>`).join("")}</tr>`;
    }).join("")}</tbody>
  </table></div>`;
}

function renderComparisonView(){
  const servers = selectedComparisonServers();
  const chartWrap = byId("customCompareChartWrap");
  const table = byId("comparisonStatTable");
  const canvas = byId("customCompareChart");

  document.querySelectorAll("#compareViewButtons [data-view]").forEach(button=>{
    button.classList.toggle("active",button.dataset.view === customCompareView);
  });

  if(customCompareView === "table"){
    chartWrap?.classList.add("hidden");
    table?.classList.remove("hidden");
    renderComparisonTable();
    return;
  }

  chartWrap?.classList.remove("hidden");
  table?.classList.add("hidden");
  if(!canvas || !window.Chart) return;
  if(customCompareChart) customCompareChart.destroy();

  if(customCompareView === "radar"){
    const metrics = allComparisonMetrics();
    customCompareChart = new Chart(canvas,{
      type:"radar",
      data:{
        labels:metrics.map(metric=>metric.label),
        datasets:servers.map((server,index)=>({
          label:server.name,
          data:metrics.map(metric=>normalisedMetricValues(servers,metric)[index]),
          borderWidth:3,
          pointRadius:3,
          backgroundColor:`hsla(${205 + index*28},85%,60%,.12)`,
          borderColor:`hsl(${205 + index*28},85%,68%)`,
          pointBackgroundColor:`hsl(${205 + index*28},85%,68%)`
        }))
      },
      options:{
        maintainAspectRatio:false,
        responsive:true,
        scales:{r:{beginAtZero:true,max:100,ticks:{display:false},grid:{color:"rgba(120,170,225,.15)"},angleLines:{color:"rgba(120,170,225,.15)"},pointLabels:{color:"#bcd4f4"}}},
        plugins:{legend:{position:"bottom",labels:{usePointStyle:true,boxWidth:8}}}
      }
    });
    return;
  }

  const metricName = byId("customCompareMetric")?.value || "members";
  const metric = customMetricConfig(metricName);
  customCompareChart = new Chart(canvas,{
    type:"bar",
    data:{
      labels:servers.map(server=>server.name),
      datasets:[{
        label:metric.label,
        data:servers.map(server=>metric.value(server) ?? 0),
        borderWidth:1,
        borderRadius:13,
        backgroundColor:servers.map((_,index)=>`hsla(${205 + index*22},85%,60%,.62)`),
        borderColor:servers.map((_,index)=>`hsl(${205 + index*22},85%,68%)`)
      }]
    },
    options:{
      maintainAspectRatio:false,
      responsive:true,
      plugins:{legend:{display:false},tooltip:{callbacks:{label:context=>`${metric.label}: ${metric.format(context.raw)}`}}},
      scales:{
        x:{grid:{display:false}},
        y:{beginAtZero:metricName!=="growth24h",grid:{color:"rgba(120,170,225,.12)"},ticks:{callback:value=>metricName==="onlineRate" ? `${value}%` : Number(value).toLocaleString(undefined,{notation:"compact",maximumFractionDigits:1})}}
      }
    }
  });
}

function exportComparisonPng(){
  const canvas = byId("customCompareChart");
  if(customCompareView === "table"){
    alert("Switch to Bars or Radar before exporting the comparison.");
    return;
  }
  if(!canvas || !selectedComparisonServers().length) return;
  const source = canvas.toDataURL("image/png");
  const link = document.createElement("a");
  link.download = `discord-server-comparison-${new Date().toISOString().slice(0,10)}.png`;
  link.href = source;
  link.click();
}

function openEnhancedProfile(key){
  const topTenServers = Array.isArray(payload?.servers) ? payload.servers.slice(0,10) : [];
  const server = topTenServers.find(item=>serverProfileKey(item)===key);
  if(!server) return;
  openModal(server.code);
  const trend = trendInfo(server);
  const details = byId("modalDetails");
  if(details){
    details.insertAdjacentHTML("afterbegin",`
      <div><span>1-hour growth</span><strong>${server.growth1h == null ? "—" : signed(server.growth1h)}</strong></div>
      <div><span>7-day growth</span><strong>${server.growth7d == null ? "—" : signed(server.growth7d)}</strong></div>
      <div><span>30-day growth</span><strong>${server.growth30d == null ? "—" : signed(server.growth30d)}</strong></div>
      <div><span>Rank movement</span><strong>${server.rankChange == null ? "New history" : server.rankChange > 0 ? `↑ ${server.rankChange}` : server.rankChange < 0 ? `↓ ${Math.abs(server.rankChange)}` : "No change"}</strong></div>
      <div><span>First seen</span><strong>${server.firstSeenAt ? new Date(server.firstSeenAt).toLocaleString() : "—"}</strong></div>
      <div><span>Momentum</span><strong><span class="trend-badge ${trend.className}">${trend.label}</span></strong></div>
      <div><span>Trend insight</span><strong>${trend.note}</strong></div>`);
  }
}

document.addEventListener("click",event=>{
  const profile = event.target.closest("[data-open-profile]");
  if(profile){
    event.preventDefault();
    openEnhancedProfile(profile.dataset.openProfile);
  }
});

byId("compareViewButtons")?.addEventListener("click",event=>{
  const button = event.target.closest("[data-view]");
  if(!button) return;
  customCompareView = button.dataset.view;
  renderComparisonView();
});
byId("exportComparisonButton")?.addEventListener("click",exportComparisonPng);

const previousRenderCustomComparison = renderCustomComparison;
renderCustomComparison = function(){
  previousRenderCustomComparison();
  renderComparisonView();
};

const previousFilterAndRenderV3 = filterAndRender;
filterAndRender = function(){
  previousFilterAndRenderV3();
  renderEnhancedLeaderboard();
};

window.addEventListener("load",()=>{
  setTimeout(()=>{
    renderEnhancedLeaderboard();
    renderComparisonView();
  },800);
});

byId("modalHistoryRanges")?.addEventListener("click",event=>{
  const button = event.target.closest("[data-history-range]");
  if(!button) return;
  modalHistoryRange = button.dataset.historyRange;
  document.querySelectorAll("[data-history-range]").forEach(item=>item.classList.toggle("active",item===button));
  renderModalHistory();
});


// Discord hero status mirrors the latest successful page refresh.
(function(){
  const heroUpdated = document.getElementById("heroUpdated");
  if(!heroUpdated) return;
  const observer = new MutationObserver(()=>{
    const candidates = [
      document.getElementById("statusSmall"),
      document.getElementById("lastUpdated"),
      document.querySelector("[data-last-updated]")
    ].filter(Boolean);
    const text = candidates.map(node=>node.textContent?.trim()).find(Boolean);
    if(text) heroUpdated.textContent = text;
  });
  observer.observe(document.body,{subtree:true,childList:true,characterData:true});
  setTimeout(()=>{
    if(heroUpdated.textContent.includes("Waiting")){
      heroUpdated.textContent = "Live data updates automatically";
    }
  },2500);
})();


function reinforceTopChartContrast(){
  if(!window.Chart?.instances) return;
  const t = chartTheme();
  Object.values(Chart.instances).forEach(chartInstance=>{
    if(!chartInstance?.canvas) return;
    const scales = chartInstance.options.scales || {};
    for(const axis of Object.values(scales)){
      axis.grid = {...(axis.grid||{}), color:t.grid};
      axis.ticks = {...(axis.ticks||{}), color:t.text, font:{...((axis.ticks||{}).font||{}),weight:"700"}};
    }
    chartInstance.options.plugins = chartInstance.options.plugins || {};
    chartInstance.options.plugins.legend = chartInstance.options.plugins.legend || {};
    chartInstance.options.plugins.legend.labels = {
      ...(chartInstance.options.plugins.legend.labels||{}),
      color:t.text,
      font:{...((chartInstance.options.plugins.legend.labels||{}).font||{}),weight:"700"}
    };
    for(const dataset of chartInstance.data?.datasets || []){
      dataset.borderWidth = Math.max(Number(dataset.borderWidth || 0),3);
      dataset.pointHoverRadius = Math.max(Number(dataset.pointHoverRadius || 0),5);
    }
    chartInstance.update("none");
  });
}
setTimeout(reinforceTopChartContrast,300);
setTimeout(reinforceTopChartContrast,1200);
