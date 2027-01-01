(() => {
  "use strict";

  const INVITE_API = "https://discord.com/api/v10/invites/marvelrivals?with_counts=true";
  const CACHE_KEY = "statsdiscordmc-marvel-rivals-count-v1";
  const REFRESH_MS = 5 * 60 * 1000;
  const TIMEOUT_MS = 8000;
  let ourMembers = null;
  let marvelMembers = null;
  let marvelUpdatedAt = null;
  let marvelIconUrl = null;
  let lastAttempt = 0;
  let requestInFlight = null;

  const byId = id => document.getElementById(id);
  const number = value => Number(value || 0).toLocaleString();
  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

  function readCachedMarvelCount() {
    try {
      const saved = JSON.parse(localStorage.getItem(CACHE_KEY) || "null");
      if (Number.isFinite(Number(saved?.count)) && Number(saved.count) > 0) {
        marvelMembers = Number(saved.count);
        marvelUpdatedAt = Number(saved.savedAt) || null;
        marvelIconUrl = typeof saved.iconUrl === "string" ? saved.iconUrl : null;
      }
    } catch {}
  }

  function freshnessLabel() {
    if (!marvelUpdatedAt) return "No saved Marvel Rivals reading yet";
    const age = Math.max(0, Date.now() - marvelUpdatedAt);
    const minutes = Math.floor(age / 60000);
    if (minutes < 1) return "Marvel Rivals estimate updated just now";
    if (minutes < 60) return `Marvel Rivals estimate updated ${minutes}m ago`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `Saved estimate · ${hours}h ${minutes % 60}m ago`;
    return `Saved estimate · ${Math.floor(hours / 24)}d ago`;
  }

  function syncMinecraftServerIcon() {
    const source = byId("serverIcon");
    const raceIcon = byId("rivalryMinecraftLogo");
    const runner = byId("rivalryCreeper");
    if (!source || !raceIcon || !runner) return;
    const sourceUrl = source.getAttribute("src");
    const available = Boolean(sourceUrl && source.style.display !== "none" && source.complete && source.naturalWidth > 0);
    if (available) {
      if (raceIcon.getAttribute("src") !== sourceUrl) raceIcon.src = sourceUrl;
      raceIcon.hidden = false;
      runner.hidden = false;
    } else {
      raceIcon.hidden = true;
      runner.hidden = true;
    }
  }

  function render() {
    syncMinecraftServerIcon();
    const status = byId("rivalryRaceStatus");
    const ourCount = byId("rivalryOurCount");
    const theirCount = byId("rivalryTheirCount");
    const fill = byId("rivalryTrackFill");
    const creeper = byId("rivalryCreeper");
    const freshness = byId("rivalryRaceFreshness");
    const logo = byId("rivalryMarvelLogo");
    const wordmark = byId("rivalryMarvelWordmark");
    if (!status || !ourCount || !theirCount || !fill || !creeper || !freshness) return;

    ourCount.textContent = ourMembers == null ? "—" : number(ourMembers);
    theirCount.textContent = marvelMembers == null ? "—" : number(marvelMembers);
    freshness.textContent = freshnessLabel();
    window.dispatchEvent(new CustomEvent("discord-rival-count-updated", {
      detail: {members: marvelMembers, updatedAt: marvelUpdatedAt, cached: true}
    }));
    if (logo && wordmark) {
      if (marvelIconUrl) {
        logo.src = marvelIconUrl;
        logo.hidden = false;
        wordmark.hidden = true;
      } else {
        logo.hidden = true;
        wordmark.hidden = false;
      }
    }

    if (!(ourMembers > 0) || !(marvelMembers > 0)) {
      status.textContent = ourMembers > 0 ? "Creeper is gearing up…" : "Waiting for our member count…";
      fill.style.width = "0%";
      creeper.style.left = "0%";
      return;
    }

    const ratio = ourMembers / marvelMembers;
    const progress = clamp(ratio * 82, 0, 82);
    const race = byId("rivalryRace");
    race?.classList.toggle("is-close", ratio >= 0.9 && ratio <= 1.1);
    race?.classList.toggle("is-winning", ourMembers > marvelMembers);
    fill.style.width = `${progress}%`;
    creeper.style.left = `${progress}%`;
    const difference = Math.abs(ourMembers - marvelMembers);

    if (ourMembers > marvelMembers) {
      status.textContent = `WE'VE OVERTAKEN THEM! ${number(difference)} members ahead 🎉`;
      status.classList.add("is-winning");
      byId("rivalryRace")?.classList.add("is-winning");
    } else if (ourMembers === marvelMembers) {
      status.textContent = "IT'S A TIE! One more member could decide it.";
      status.classList.remove("is-winning");
      byId("rivalryRace")?.classList.remove("is-winning");
    } else {
      status.textContent = `${number(difference)} members to catch them · ${(ratio * 100).toFixed(1)}% of the way`;
      status.classList.remove("is-winning");
      byId("rivalryRace")?.classList.remove("is-winning");
    }
  }

  async function refreshMarvelCount(force = false) {
    if (requestInFlight) return requestInFlight;
    if (!force && Date.now() - lastAttempt < REFRESH_MS) return;
    lastAttempt = Date.now();

    requestInFlight = (async () => {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), TIMEOUT_MS);
      try {
        const response = await fetch(INVITE_API, {
          method: "GET",
          headers: {Accept: "application/json"},
          cache: "no-store",
          signal: controller.signal
        });
        if (!response.ok) throw new Error(`Discord returned HTTP ${response.status}`);
        const invite = await response.json();
        const count = Number(invite?.approximate_member_count);
        if (!Number.isFinite(count) || count <= 0) throw new Error("Discord did not return a usable approximate member count.");

        marvelMembers = count;
        marvelUpdatedAt = Date.now();
        const guildId = String(invite?.guild?.id || "");
        const iconHash = String(invite?.guild?.icon || "");
        marvelIconUrl = /^\d+$/.test(guildId) && /^(?:a_)?[a-f0-9]+$/i.test(iconHash)
          ? `https://cdn.discordapp.com/icons/${guildId}/${iconHash}.${iconHash.startsWith("a_") ? "gif" : "png"}?size=64`
          : null;
        try {
          localStorage.setItem(CACHE_KEY, JSON.stringify({count, savedAt:marvelUpdatedAt, iconUrl:marvelIconUrl}));
        } catch {}
      } catch (error) {
        console.warn("Marvel Rivals invite count unavailable; retaining the last saved estimate.", error);
      } finally {
        clearTimeout(timeout);
        requestInFlight = null;
        render();
      }
    })();

    return requestInFlight;
  }

  window.addEventListener("discord-member-count-updated", event => {
    const count = Number(event.detail?.members);
    if (Number.isFinite(count) && count > 0) {
      ourMembers = count;
      render();
    }
  });

  document.addEventListener("DOMContentLoaded", () => {
    readCachedMarvelCount();
    const serverIcon = byId("serverIcon");
    if (serverIcon) {
      new MutationObserver(syncMinecraftServerIcon).observe(serverIcon, {attributes:true, attributeFilter:["src","style"]});
      serverIcon.addEventListener("load", syncMinecraftServerIcon);
      serverIcon.addEventListener("error", syncMinecraftServerIcon);
    }
    syncMinecraftServerIcon();
    render();
    refreshMarvelCount(true);
    window.setInterval(() => refreshMarvelCount(), REFRESH_MS);
  }, {once:true});
})();
