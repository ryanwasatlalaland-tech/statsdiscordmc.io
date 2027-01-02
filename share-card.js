(() => {
  "use strict";

  const canvas = document.getElementById("statsShareCanvas");
  const status = document.getElementById("statsShareStatus");
  const downloadButton = document.getElementById("downloadStatsCard");
  const shareButton = document.getElementById("shareStatsCard");
  const notice = document.getElementById("statsShareNotice");
  const noticeTitle = document.getElementById("statsShareNoticeTitle");
  const noticeMessage = document.getElementById("statsShareNoticeMessage");
  const closeNoticeButton = document.getElementById("closeStatsShareNotice");
  const cardDialog = document.getElementById("statsShareDialog");
  const openCardButton = document.getElementById("openStatsShareDialog");
  if (!canvas || !downloadButton || !shareButton) return;

  function showNotice(title, message) {
    if (!notice || !noticeTitle || !noticeMessage) {
      status.textContent = message;
      return;
    }
    cardDialog?.close();
    noticeTitle.textContent = title;
    noticeMessage.textContent = message;
    notice.hidden = false;
    document.body.classList.add("stats-share-dialog-open");
    closeNoticeButton?.focus();
  }
  function closeNotice() {
    if (!notice || notice.hidden) return;
    notice.hidden = true;
    document.body.classList.remove("stats-share-dialog-open");
    openCardButton?.focus();
  }

  const ctx = canvas.getContext("2d");
  let latestCard = null;
  const number = value => Number(value || 0).toLocaleString("en-GB");
  const signed = value => value == null ? "—" : `${value > 0 ? "+" : ""}${number(value)}`;
  const pointsFrom = payload => (Array.isArray(payload?.history) ? payload.history : [])
    .map(point => ({
      members:Number(point?.members ?? point?.member_count),
      online:Number(point?.online ?? point?.presence_count ?? 0),
      time:new Date(point?.time ?? point?.timestamp ?? point?.date).getTime()
    }))
    .filter(point => Number.isFinite(point.members) && point.members > 0 && Number.isFinite(point.time))
    .sort((a,b) => a.time-b.time);

  function changeSince(points, duration) {
    if (!points.length) return null;
    const latest = points.at(-1);
    const target = latest.time-duration;
    let previous = null;
    for (const point of points) {
      if (point.time <= target && (!previous || point.time > previous.time)) previous = point;
    }
    if (!previous) return null;
    return latest.members-previous.members;
  }

  function fitText(text, x, y, maxWidth, size, colour, family="Arial") {
    let fontSize=size;
    ctx.font=`900 ${fontSize}px ${family}`;
    while (ctx.measureText(String(text)).width>maxWidth && fontSize>12) {
      fontSize--;
      ctx.font=`900 ${fontSize}px ${family}`;
    }
    ctx.fillStyle=colour;
    ctx.fillText(String(text),x,y);
  }

  function drawPixelTree(x,y,scale) {
    ctx.fillStyle="#68452b";ctx.fillRect(x+13*scale,y+24*scale,8*scale,20*scale);
    ctx.fillStyle="#3d813c";ctx.fillRect(x+3*scale,y+9*scale,28*scale,19*scale);
    ctx.fillStyle="#68a94b";ctx.fillRect(x+8*scale,y,18*scale,14*scale);
    ctx.fillStyle="#82c85c";ctx.fillRect(x+8*scale,y,8*scale,5*scale);
  }

  function renderCard(data) {
    latestCard=data;
    const w=1200,h=630;
    const gradient=ctx.createLinearGradient(0,0,w,h);
    gradient.addColorStop(0,"#6db6d4");gradient.addColorStop(.48,"#b6d9b1");gradient.addColorStop(1,"#315b36");
    ctx.fillStyle=gradient;ctx.fillRect(0,0,w,h);

    // Chunky Overworld scenery and block-built framing.
    ctx.fillStyle="rgba(255,255,255,.48)";
    [[105,78,120,24],[145,57,76,21],[760,105,160,23],[810,83,82,22]].forEach(([x,y,bw,bh])=>ctx.fillRect(x,y,bw,bh));
    ctx.fillStyle="#ffe79a";ctx.fillRect(1010,48,58,58);ctx.fillStyle="#fff2bd";ctx.fillRect(1020,38,38,12);
    for(let i=0;i<11;i++)drawPixelTree(25+i*112,450+(i%3)*12,.9+(i%2)*.18);
    ctx.fillStyle="#477b3b";ctx.fillRect(0,520,w,110);ctx.fillStyle="#6da64b";ctx.fillRect(0,520,w,18);
    ctx.fillStyle="#3b6336";ctx.fillRect(0,538,w,92);

    // Main dark inventory-style panel.
    ctx.fillStyle="rgba(12,25,18,.94)";ctx.fillRect(48,42,1104,546);
    ctx.fillStyle="#8a6237";ctx.fillRect(40,34,1104,546);
    ctx.fillStyle="#182b20";ctx.fillRect(50,44,1084,526);
    ctx.fillStyle="#b78b52";ctx.fillRect(50,44,1084,9);ctx.fillRect(50,561,1084,9);
    ctx.fillStyle="#b78b52";ctx.fillRect(50,44,9,526);ctx.fillRect(1125,44,9,526);
    ctx.textAlign="center";ctx.textBaseline="middle";
    fitText("MINECRAFT COMMUNITY",600,94,980,23,"#c9ed9e","'Courier New', monospace");
    fitText(data.serverName,600,153,980,39,"#fff5d8","'Arial', sans-serif");
    ctx.fillStyle="#273e2c";ctx.fillRect(92,193,1016,2);

    const tiles=[
      {label:"TOTAL MEMBERS",value:number(data.members),x:92,y:220,w:320,colour:"#8fce60"},
      {label:"ONLINE NOW",value:number(data.online),x:440,y:220,w:320,colour:"#65cbd1"},
      {label:"ONLINE SHARE",value:`${data.onlineRate.toFixed(1)}%`,x:788,y:220,w:320,colour:"#c5a4ed"},
      {label:"GROWTH · 1 HOUR",value:signed(data.oneHour),x:92,y:370,w:320,colour:"#9bdb83"},
      {label:"GROWTH · 24 HOURS",value:signed(data.day),x:440,y:370,w:320,colour:"#f0c46e"},
      {label:"ALL-TIME GROWTH",value:signed(data.lifetime),x:788,y:370,w:320,colour:"#e99b7b"}
    ];
    for(const tile of tiles){
      ctx.fillStyle="#24392a";ctx.fillRect(tile.x,tile.y,tile.w,112);
      ctx.fillStyle=tile.colour;ctx.fillRect(tile.x,tile.y,tile.w,8);
      ctx.fillStyle="#b7c9b6";ctx.font="900 15px Arial";ctx.fillText(tile.label,tile.x+tile.w/2,tile.y+33);
      fitText(tile.value,tile.x+tile.w/2,tile.y+78,tile.w-24,34,"#fff8df","Arial");
    }
    ctx.textAlign="left";ctx.fillStyle="#c6d7c1";ctx.font="700 13px Arial";
    ctx.fillText("LIVE SERVER SNAPSHOT",92,520);
    ctx.textAlign="right";ctx.fillText(`UPDATED ${new Date(data.time).toLocaleString("en-GB")}`,1108,520);
    ctx.textAlign="center";ctx.fillStyle="#d8edc7";ctx.font="800 14px Arial";
    ctx.fillText("STATS DISCORD MC  •  MINECRAFT ANALYTICS",600,542);
  }

  function update(payload) {
    const points=pointsFrom(payload);
    if(!points.length)return;
    const latest=points.at(-1);
    const first=points[0];
    const serverName=payload?.server?.name || "Minecraft Discord";
    const oneHour=changeSince(points,3600000);
    const day=changeSince(points,86400000);
    const lifetime=latest.members-first.members;
    const onlineRate=latest.members?latest.online/latest.members*100:0;
    renderCard({serverName,members:latest.members,online:latest.online,onlineRate,oneHour,day,lifetime,time:latest.time});
    status.textContent="Card preview updated from the latest available statistics.";
    downloadButton.disabled=false;shareButton.disabled=false;
  }

  function makeBlob() {
    return new Promise(resolve=>canvas.toBlob(resolve,"image/png"));
  }
  async function download() {
    if(!latestCard)return;
    const blob=await makeBlob();
    if(!blob){status.textContent="The PNG could not be created in this browser.";return;}
    const url=URL.createObjectURL(blob),link=document.createElement("a");
    link.href=url;link.download=`minecraft-community-stats-${new Date().toISOString().slice(0,10)}.png`;
    document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);
    status.textContent="Your Minecraft stats card has been downloaded.";
  }
  async function copyDashboardLink(url) {
    if (navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(url);
        return true;
      } catch (_) {
        // Fall through to the legacy copy method for browsers that block Clipboard API.
      }
    }
    const field=document.createElement("textarea");
    field.value=url;
    field.setAttribute("readonly","");
    field.style.position="fixed";
    field.style.opacity="0";
    field.style.pointerEvents="none";
    document.body.append(field);
    field.select();
    field.setSelectionRange(0,field.value.length);
    let copied=false;
    try { copied=document.execCommand("copy"); } catch (_) {}
    field.remove();
    return copied;
  }

  async function share() {
    if(!latestCard)return;
    const blob=await makeBlob();
    if(!blob){status.textContent="The PNG could not be created in this browser.";return;}
    const file=new File([blob],`minecraft-community-stats-${new Date().toISOString().slice(0,10)}.png`,{type:"image/png"});
    const shareUrl=window.location.href.split("#")[0];
    try {
      if(navigator.share && navigator.canShare && navigator.canShare({files:[file]})) {
        await navigator.share({title:"Minecraft community stats",text:`${latestCard.serverName} — ${number(latestCard.members)} members`,files:[file]});
        status.textContent="Stats image shared.";
        return;
      }
      if(navigator.share) {
        await navigator.share({title:"Minecraft community stats",text:`${latestCard.serverName} — ${number(latestCard.members)} members`,url:shareUrl});
        status.textContent="Dashboard link shared. Download the PNG separately to share the image itself.";
        return;
      }
      const copied=await copyDashboardLink(shareUrl);
      if(copied) {
        showNotice("Link copied!", "No share feature is available on this device, so the dashboard link has been copied to your clipboard. Paste it into a message or post to share your community stats. Use Download PNG if you want to share the image itself.");
      } else {
        showNotice("Copy the dashboard link", "This device could not open a share menu or copy automatically. Copy the dashboard URL from your browser's address bar, then paste it wherever you want to share your stats.");
      }
      return;
    } catch(error) {
      if(error.name!=="AbortError") status.textContent="Sharing was unavailable. You can still download the PNG or copy the page link.";
    }
  }

  function closeCardDialog() { if(cardDialog?.open) cardDialog.close(); }
  openCardButton?.addEventListener("click",()=>{ if(cardDialog && !cardDialog.open) cardDialog.showModal(); });
  cardDialog?.querySelectorAll("[data-close-stats-card]").forEach(button=>button.addEventListener("click",closeCardDialog));
  cardDialog?.addEventListener("click",event=>{if(event.target===cardDialog)closeCardDialog();});
  downloadButton.addEventListener("click",download);
  shareButton.addEventListener("click",share);
  closeNoticeButton?.addEventListener("click",closeNotice);
  notice?.querySelectorAll("[data-close-share-notice]").forEach(button=>button.addEventListener("click",closeNotice));
  document.addEventListener("keydown",event=>{if(event.key==="Escape")closeNotice();});
  window.addEventListener("discord-stats-updated",event=>update(event.detail));
  document.addEventListener("DOMContentLoaded",()=>{
    const payload=window.__discordStatsPayload || window.__discordStatsPayload;
    if(payload)update(payload);
  },{once:true});
  if(window.__discordStatsPayload)update(window.__discordStatsPayload);
})();