(() => {
  "use strict";
  const API_TIMEOUT = 8000;
  const REFRESH_INTERVAL = 5 * 60 * 1000;
  const byId = id => document.getElementById(id);
  let refreshPromise = null;
  let lastPayload = null;

  function latestPoint(payload) {
    const history = Array.isArray(payload?.history) ? payload.history : [];
    const points = history.map(point => ({
      members:Number(point?.members ?? point?.member_count),
      time:point?.time ?? point?.timestamp ?? point?.date
    })).filter(point => Number.isFinite(point.members) && point.members > 0)
      .sort((a,b) => new Date(a.time || 0) - new Date(b.time || 0));
    return points.at(-1) || null;
  }

  async function getJson(url) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), API_TIMEOUT);
    try {
      const response = await fetch(url,{cache:"no-store",headers:{Accept:"application/json"},signal:controller.signal});
      if(!response.ok) throw new Error(`HTTP ${response.status}`);
      return await response.json();
    } finally { clearTimeout(timeout); }
  }

  function applyPayload(payload, sourceLabel) {
    const latest = latestPoint(payload);
    if (!latest) return false;
    lastPayload = payload;
    const server = payload?.server || {};
    const iconUrl = server.iconUrl || server.icon || "";
    const sourceIcon = byId("serverIcon");
    const pageIcon = byId("racePageMinecraftIcon");
    const fallback = byId("racePageMinecraftFallback");
    if (iconUrl && sourceIcon && pageIcon) {
      sourceIcon.src = iconUrl;
      pageIcon.src = iconUrl;
      pageIcon.hidden = false;
      fallback.hidden = true;
    } else {
      pageIcon.hidden = true;
      fallback.hidden = false;
    }
    window.dispatchEvent(new CustomEvent("discord-member-count-updated",{detail:{members:latest.members,updatedAt:latest.time}}));
    byId("racePageStatus").textContent = `Minecraft count from ${sourceLabel} · ${latest.time ? new Date(latest.time).toLocaleString() : "latest saved reading"}`;
    return true;
  }

  async function loadMinecraftInvite() {
    const invite = await getJson("https://discord.com/api/v10/invites/minecraft?with_counts=true");
    const guild = invite?.guild || {};
    const guildId = String(guild.id || "302094807046684672");
    const iconHash = String(guild.icon || "");
    if (/^\\d+$/.test(guildId) && /^(?:a_)?[a-f0-9]+$/i.test(iconHash)) {
      const iconUrl = `https://cdn.discordapp.com/icons/${guildId}/${iconHash}.${iconHash.startsWith("a_") ? "gif" : "png"}?size=128`;
      byId("serverIcon").src = iconUrl;
      byId("racePageMinecraftIcon").src = iconUrl;
      byId("racePageMinecraftIcon").hidden = false;
      byId("racePageMinecraftFallback").hidden = true;
    }
    const count = Number(invite?.approximate_member_count);
    return Number.isFinite(count) && count > 0 ? count : null;
  }

  async function loadSaved() {
    const data = await getJson(`./data/data.json?v=${Date.now()}`);
    if (!applyPayload(data,"saved site history")) throw new Error("The saved statistics file contains no usable member count.");
    return data;
  }

  async function refreshRaceData(force = false) {
    if (refreshPromise) return refreshPromise;
    refreshPromise = (async () => {
      const status = byId("racePageStatus");
      const button = byId("raceRefreshButton");
      if (button) button.disabled = true;
      if (force) status.textContent = "Checking for the latest community counts…";
      try {
        let saved = lastPayload;
        if (!saved) {
          try { saved = await loadSaved(); }
          catch (error) { status.textContent = "Saved history unavailable; checking live API…"; }
        }
        const base = String(window.DISCORD_STATS_API || "").trim().replace(/\/+$/,"");
        if (!base.startsWith("https://")) throw new Error("The statistics API is not configured.");
        const invitePromise = loadMinecraftInvite().catch(error => { console.warn("Minecraft invite details unavailable.",error); return null; });
        const live = await getJson(`${base}/stats?cache=${Date.now()}`);
        if (!applyPayload(live,"live API")) throw new Error("The live API returned no usable member history.");
        await invitePromise;
        status.textContent = "Live Minecraft statistics connected · " + new Date().toLocaleTimeString();
      } catch (error) {
        if (!lastPayload) {
          try { await loadSaved(); status.textContent = "Showing saved Minecraft history · live API unavailable."; }
          catch (savedError) { status.textContent = "Unable to load live or saved Minecraft member counts."; }
        } else {
          status.textContent = "Showing last available Minecraft reading · live API unavailable.";
        }
        try {
          const inviteCount = await loadMinecraftInvite();
          if (inviteCount) {
            window.dispatchEvent(new CustomEvent("discord-member-count-updated",{detail:{members:inviteCount,updatedAt:new Date().toISOString()}}));
            status.textContent = "Showing live Discord invite count · statistics API unavailable.";
          }
        } catch (inviteError) { console.warn("Minecraft invite fallback unavailable.",inviteError); }
        console.warn("Standalone race refresh failed; retaining saved data.",error);
      } finally {
        if (button) button.disabled = false;
        refreshPromise = null;
      }
    })();
    return refreshPromise;
  }

  function loadMarvelPageIcon() {
    const raceIcon = byId("rivalryMarvelLogo");
    const pageIcon = byId("racePageMarvelIcon");
    const fallback = byId("racePageMarvelFallback");
    const observer = new MutationObserver(() => {
      if (raceIcon && !raceIcon.hidden && raceIcon.src) {
        pageIcon.src = raceIcon.src;
        pageIcon.hidden = false;
        fallback.hidden = true;
      }
    });
    if (raceIcon) observer.observe(raceIcon,{attributes:true,attributeFilter:["src","hidden"]});
  }

  async function copyRaceLink() {
    const button = byId("raceShareButton");
    const url = window.location.href.split("#")[0];
    try {
      if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(url);
      else {
        const field = document.createElement("textarea");
        field.value = url;field.style.position="fixed";field.style.opacity="0";
        document.body.append(field);field.select();
        const copied = document.execCommand("copy");field.remove();
        if(!copied) throw new Error("Copy unavailable");
      }
      button.textContent = "Link copied!";
    } catch {
      button.textContent = "Select the page URL to share";
    }
    setTimeout(() => {button.textContent="Copy race link";},2200);
  }

  window.refreshRaceData = refreshRaceData;
  document.addEventListener("DOMContentLoaded",() => {
    loadMarvelPageIcon();
    byId("raceShareButton")?.addEventListener("click",copyRaceLink);
    byId("raceRefreshButton")?.addEventListener("click",() => refreshRaceData(true));
    refreshRaceData(true);
    setInterval(() => refreshRaceData(false),REFRESH_INTERVAL);
  },{once:true});
})();