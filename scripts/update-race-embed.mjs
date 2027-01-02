import fs from "node:fs/promises";
import path from "node:path";

const minecraftInvite = process.env.DISCORD_INVITE?.trim();
const webhookInput = process.env.DISCORD_RACE_WEBHOOK_URL?.trim();
if (!minecraftInvite) throw new Error("DISCORD_INVITE is missing.");
if (!webhookInput) throw new Error("DISCORD_RACE_WEBHOOK_URL is missing.");

const inviteCode = value => value
  .replace(/^Value:\s*/i, "")
  .replace(/^https?:\/\/(www\.)?(discord\.gg|discord(app)?\.com\/invite)\//i, "")
  .split(/[/?#]/)[0];

const minecraftCode = inviteCode(minecraftInvite);
if (!minecraftCode) throw new Error("Could not extract the Minecraft Discord invite code.");
const requestJson = async url => {
  const response = await fetch(url, { signal: AbortSignal.timeout(15000) });
  if (!response.ok) throw new Error("Discord invite request failed (" + response.status + "): " + (await response.text()).slice(0, 300));
  return response.json();
};
const [minecraft, marvel] = await Promise.all([
  requestJson("https://discord.com/api/v10/invites/" + encodeURIComponent(minecraftCode) + "?with_counts=true"),
  requestJson("https://discord.com/api/v10/invites/marvelrivals?with_counts=true")
]);

const minecraftCount = Number(minecraft.approximate_member_count);
const marvelCount = Number(marvel.approximate_member_count);
if (!Number.isFinite(minecraftCount) || !Number.isFinite(marvelCount) || minecraftCount <= 0 || marvelCount <= 0) {
  throw new Error("Discord did not return valid member counts for both servers.");
}

const gap = Math.abs(marvelCount - minecraftCount);
const caughtUp = minecraftCount >= marvelCount;
const progress = caughtUp ? 100 : Math.max(0, Math.min(100, minecraftCount / marvelCount * 100));
const filled = Math.round(progress / 100 * 14);
const bar = "🟩".repeat(filled) + "⬛".repeat(14 - filled);
const format = value => Math.round(value).toLocaleString("en-GB");
const iconUrl = invite => {
  const guild = invite.guild;
  if (!guild?.id || !guild.icon) return null;
  const extension = guild.icon.startsWith("a_") ? "gif" : "png";
  return "https://cdn.discordapp.com/icons/" + guild.id + "/" + guild.icon + "." + extension + "?size=128";
};
const minecraftIcon = iconUrl(minecraft);
const marvelIcon = iconUrl(marvel);
const raceUrl = "https://ryanwasatlalaland-tech.github.io/statsdiscordmc.io/race.html";
const now = new Date();

const embed = {
  title: "⛏️ MINECRAFT VS. MARVEL RIVALS",
  url: raceUrl,
  description: caughtUp
    ? "🏆 **Minecraft has caught up and taken the lead!**"
    : "**Minecraft progress to the lead**\n" + bar + " **" + progress.toFixed(2) + "%**",
  color: caughtUp ? 0x65c466 : 0x55a84f,
  fields: [
    { name: "⛏️ Minecraft", value: "**" + format(minecraftCount) + "** members", inline: true },
    { name: "🦸 Marvel Rivals", value: "**" + format(marvelCount) + "** members", inline: true },
    { name: caughtUp ? "Lead" : "Members to catch", value: "**" + format(gap) + "**", inline: true },
    { name: "Race progress", value: "**" + progress.toFixed(2) + "%**", inline: true }
  ],
  ...(marvelIcon ? { thumbnail: { url: marvelIcon } } : {}),
  author: { name: "THE OVERWORLD RACE", ...(minecraftIcon ? { icon_url: minecraftIcon } : {}) },
  footer: { text: "Live race • Refreshes every 5 minutes" },
  timestamp: now.toISOString()
};

const webhookUrl = new URL(webhookInput);
if (!["discord.com", "discordapp.com", "canary.discord.com", "ptb.discord.com"].includes(webhookUrl.hostname)
  || !/^\/api\/webhooks\/\d+\//.test(webhookUrl.pathname)) {
  throw new Error("DISCORD_RACE_WEBHOOK_URL must be a Discord webhook URL.");
}

const statePath = path.resolve("data/race-discord-message.json");
let previousMessageId = null;
try {
  const state = JSON.parse(await fs.readFile(statePath, "utf8"));
  previousMessageId = typeof state.messageId === "string" ? state.messageId : null;
} catch {}
let messageId = previousMessageId;

const payload = JSON.stringify({ embeds: [embed], allowed_mentions: { parse: [] } });
if (messageId) {
  const editUrl = new URL(webhookUrl);
  editUrl.pathname = editUrl.pathname.replace(/\/$/, "") + "/messages/" + encodeURIComponent(messageId);
  const edited = await fetch(editUrl, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: payload,
    signal: AbortSignal.timeout(15000)
  });
  if (edited.status === 404) messageId = null;
  else if (!edited.ok) throw new Error("Could not update race embed (" + edited.status + "): " + (await edited.text()).slice(0, 300));
}

if (!messageId) {
  const postUrl = new URL(webhookUrl);
  postUrl.searchParams.set("wait", "true");
  const createdResponse = await fetch(postUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: payload,
    signal: AbortSignal.timeout(15000)
  });
  if (!createdResponse.ok) throw new Error("Could not create race embed (" + createdResponse.status + "): " + (await createdResponse.text()).slice(0, 300));
  const created = await createdResponse.json();
  if (!created.id) throw new Error("Discord did not return the new message ID.");
  messageId = created.id;
}

if (messageId !== previousMessageId) {
  await fs.mkdir(path.dirname(statePath), { recursive: true });
  await fs.writeFile(statePath, JSON.stringify({ messageId }, null, 2) + "\n");
}
console.log("Race embed updated: Minecraft " + format(minecraftCount) + " vs Marvel Rivals " + format(marvelCount) + " (gap " + format(gap) + ").");
