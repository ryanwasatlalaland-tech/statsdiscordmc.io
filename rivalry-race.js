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
  let minecraftUpdatedAt = null;
  let lastAttempt = 0;
  let soundEnabled = false;
  let previousLeader = null;
  let raceSamples = readRaceSamples();
  let requestInFlight = null;

  const byId = id => document.getElementById(id);
  const number = value => Number(value || 0).toLocaleString();
  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

  const HISTORY_KEY = "statsdiscordmc-sidebar-race-history-v1";
  const ACHIEVEMENT_KEY = "statsdiscordmc-sidebar-race-achievements-v1";

  function readRaceSamples() {
    try {
      const saved = JSON.parse(localStorage.getItem(HISTORY_KEY) || "[]");
      return Array.isArray(saved) ? saved.filter(x => Number.isFinite(x.at) && x.ours > 0 && x.rivals > 0).slice(-1000) : [];
    } catch { return []; }
  }

  function saveRaceSample() {
    if (!(ourMembers > 0) || !(marvelMembers > 0)) return;
    const now = Date.now(), last = raceSamples[raceSamples.length - 1];
    if (last && now - last.at < 4 * 60 * 1000) return;
    raceSamples.push({at:now,ours:ourMembers,rivals:marvelMembers});
    raceSamples = raceSamples.filter(x => now - x.at <= 60 * 86400000).slice(-1000);
    try { localStorage.setItem(HISTORY_KEY, JSON.stringify(raceSamples)); } catch {}
    const previousGap = last ? Math.abs(last.rivals - last.ours) : null;
    const currentGap = Math.abs(marvelMembers - ourMembers);
    if (previousGap != null && previousGap - currentGap >= 10000) {
      announceAchievement("Gap reduced by 10,000!", "Minecraft is closing in.");
    }
    if (ourMembers - marvelMembers >= 100000 && (!last || last.ours - last.rivals < 100000)) {
      announceAchievement("100,000-member lead!", "A huge Overworld advantage.");
    }
    const milestones = [1000000, 3000000, 6000000];
    try {
      const reached = JSON.parse(localStorage.getItem(ACHIEVEMENT_KEY) || "[]");
      milestones.forEach(value => {
        const title = "Minecraft reached " + number(value) + " members!";
        if (ourMembers >= value && !reached.includes(title)) announceAchievement(title, "Community milestone unlocked.");
      });
      const peak = Number(localStorage.getItem("statsdiscordmc-sidebar-race-peak") || 0);
      if (ourMembers > peak) {
        localStorage.setItem("statsdiscordmc-sidebar-race-peak", String(ourMembers));
        if (peak > 0) announceAchievement("New Minecraft member record!", "A new high-water mark.");
      }
    } catch {}
    const leader = ourMembers > marvelMembers ? "minecraft" : ourMembers < marvelMembers ? "rivals" : "tie";
    if (previousLeader && previousLeader !== leader) {
      if (leader === "minecraft") announceAchievement("Minecraft takes the lead!", "The Creeper crossed the finish line.");
      else if (leader === "tie") showToast("IT'S A TIE! The race is neck and neck.");
      else showToast("Marvel Rivals has retaken the lead.");
    }
    previousLeader = leader;
    updateCatchup();
  }

  function showToast(message) {
    const toast = byId("rivalryToast");
    if (!toast) return;
    toast.textContent = message;
    toast.hidden = false;
    toast.classList.remove("is-visible");
    void toast.offsetWidth;
    toast.classList.add("is-visible");
    window.clearTimeout(showToast.timer);
    showToast.timer = window.setTimeout(() => { toast.classList.remove("is-visible"); toast.hidden = true; }, 4200);
  }

  function announceAchievement(title, detail) {
    const achievement = byId("rivalryAchievement");
    if (achievement) achievement.textContent = title;
    showToast("✦ ACHIEVEMENT UNLOCKED · " + title + " " + (detail || ""));
    try {
      const seen = JSON.parse(localStorage.getItem(ACHIEVEMENT_KEY) || "[]");
      if (!seen.includes(title)) { seen.push(title); localStorage.setItem(ACHIEVEMENT_KEY, JSON.stringify(seen)); }
    } catch {}
    if (soundEnabled) playRaceSound();
  }

  function playRaceSound() {
    try {
      const Audio = window.AudioContext || window.webkitAudioContext;
      if (!Audio) return;
      const ctx = new Audio();
      [659.25, 783.99, 987.77].forEach((hz, i) => {
        const osc = ctx.createOscillator(), gain = ctx.createGain(), start = ctx.currentTime + i * .11;
        osc.type = "square"; osc.frequency.value = hz;
        gain.gain.setValueAtTime(.0001, start);
        gain.gain.exponentialRampToValueAtTime(.045, start + .015);
        gain.gain.exponentialRampToValueAtTime(.0001, start + .13);
        osc.connect(gain); gain.connect(ctx.destination); osc.start(start); osc.stop(start + .14);
      });
      window.setTimeout(() => ctx.close(), 700);
    } catch {}
  }

  function updateCatchup() {
    const output = byId("rivalryCatchup");
    if (!output) return;
    if (ourMembers >= marvelMembers && ourMembers > 0) { output.textContent = "Minecraft is in the lead!"; return; }
    const recent = raceSamples.filter(x => Date.now() - x.at <= 7 * 86400000);
    if (recent.length < 2 || recent[recent.length - 1].at - recent[0].at < 86400000) {
      output.textContent = "Collecting 24h+ of paired readings";
      return;
    }
    const first = recent[0], last = recent[recent.length - 1];
    const days = (last.at - first.at) / 86400000;
    const daily = ((last.ours - first.ours) - (last.rivals - first.rivals)) / days;
    const gap = last.rivals - last.ours;
    if (daily <= 0) { output.textContent = "Gap isn't closing yet"; return; }
    const remaining = gap / daily;
    if (!Number.isFinite(remaining) || remaining > 3650) { output.textContent = "Trend too uncertain"; return; }
    output.textContent = "About " + Math.max(1, Math.round(remaining)) + " days at recent pace";
  }

  function updateDayNight() {
    const hour = new Date().getHours(), night = hour < 6 || hour >= 18;
    const race = byId("rivalryRace");
    if (race) race.dataset.cycle = night ? "night" : "day";
    const label = byId("rivalryDayNight");
    if (label) label.textContent = night ? "Overworld · Night" : "Overworld · Day";
  }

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
    const progressLabel = byId("rivalryProgressPercent");
    const gapLabel = byId("rivalryGapLabel");
    const bothFreshness = byId("rivalryBothFreshness");
    if (bothFreshness) bothFreshness.textContent = "Minecraft " + (minecraftUpdatedAt ? new Date(minecraftUpdatedAt).toLocaleTimeString("en-GB", {hour:"2-digit",minute:"2-digit"}) : "—") + " · Rivals " + (marvelUpdatedAt ? new Date(marvelUpdatedAt).toLocaleTimeString("en-GB", {hour:"2-digit",minute:"2-digit"}) : "—");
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
      if (progressLabel) progressLabel.textContent = "—";
      if (gapLabel) gapLabel.textContent = "Waiting for both member counts";
      return;
    }

    const ratio = ourMembers / marvelMembers;
    const progress = clamp(ratio * 82, 0, 82);
    if (progressLabel) progressLabel.textContent = (ratio * 100).toFixed(1) + "%";
    if (gapLabel) gapLabel.textContent = ourMembers >= marvelMembers ? number(ourMembers - marvelMembers) + " ahead" : number(marvelMembers - ourMembers) + " to catch";
    const race = byId("rivalryRace");
    race?.classList.toggle("is-close", ratio >= 0.9 && ratio <= 1.1);
    race?.classList.toggle("is-winning", ourMembers > marvelMembers);
    race?.classList.toggle("is-sprinting", ratio >= 0.8 && ratio < 1);
    race?.classList.toggle("is-exploding", ratio >= 0.97 && ratio <= 1.03);
    fill.style.width = `${progress}%`;
    creeper.style.left = `${progress}%`;
    const difference = Math.abs(ourMembers - marvelMembers);

    if (ourMembers > marvelMembers) {
      status.textContent = `WE'VE OVERTAKEN THEM! ${number(difference)} members ahead 🎉`;
      const achievement = byId("rivalryAchievement");
      if (achievement) achievement.textContent = "Creeper takes the crown!";
      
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
    saveRaceSample();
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
      minecraftUpdatedAt = event.detail?.updatedAt ? new Date(event.detail.updatedAt).getTime() : Date.now();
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
    const embedButton = byId("rivalryEmbedSetupButton");
    const embedPanel = byId("raceEmbedSetup");
    const closeEmbedSetup = () => {
      if (!embedPanel) return;
      embedPanel.hidden = true;
      document.body.classList.remove("race-embed-open");
      if (embedPanel._closeOnEscape) document.removeEventListener("keydown", embedPanel._closeOnEscape);
      embedButton?.focus();
    };
    const openEmbedSetup = () => {
      const dialog = embedPanel?.querySelector(".race-embed-dialog");
      if (!embedPanel || !dialog) return;
      embedPanel.hidden = false;
      document.body.classList.add("race-embed-open");
      dialog.focus();
      const closeOnEscape = event => {
        if (event.key === "Escape") closeEmbedSetup();
      };
      document.addEventListener("keydown", closeOnEscape);
      embedPanel._closeOnEscape = closeOnEscape;
    };
    embedButton?.addEventListener("click", openEmbedSetup);
    embedPanel?.querySelectorAll("[data-close-embed-setup]").forEach(button => button.addEventListener("click", closeEmbedSetup));
    const expand = byId("rivalryExpandToggle"), extra = byId("rivalryExtra");
    expand?.addEventListener("click", () => {
      const open = expand.getAttribute("aria-expanded") !== "true";
      expand.setAttribute("aria-expanded", String(open));
      expand.textContent = open ? "－ Hide race details" : "＋ Race details";
      if (extra) extra.hidden = !open;
    });
    byId("rivalrySoundToggle")?.addEventListener("click", event => {
      soundEnabled = !soundEnabled;
      event.currentTarget.setAttribute("aria-pressed", String(soundEnabled));
      event.currentTarget.textContent = soundEnabled ? "♫ Sound: on" : "♫ Sound: off";
      if (soundEnabled) playRaceSound();
    });
    updateDayNight();
    window.setInterval(updateDayNight, 60000);
    refreshMarvelCount(true);
    window.setInterval(() => { if (!document.hidden) refreshMarvelCount(); }, REFRESH_MS);
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden) refreshMarvelCount();
    });
  }, {once:true});
})();
