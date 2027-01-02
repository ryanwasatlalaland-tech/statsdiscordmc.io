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

  function fitText(text, x, y, maxWidth, size, colour, family="Arial", weight=900) {
    let fontSize=size;
    ctx.font=`${weight} ${fontSize}px ${family}`;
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

  const bannerImage = new Image();
  bannerImage.src = "./2026-12-25_14.51.06.png";
  bannerImage.addEventListener("load", () => { if (latestCard) renderCard(latestCard); }, { once:true });

  function renderCard(data) {
    latestCard=data;
    const w=1200,h=630;
    ctx.clearRect(0,0,w,h);

    // Use the actual community banner as the full-bleed backdrop.
    if (bannerImage.complete && bannerImage.naturalWidth) {
      const scale=Math.max(w/bannerImage.naturalWidth,h/bannerImage.naturalHeight);
      const sw=w/scale,sh=h/scale,sx=(bannerImage.naturalWidth-sw)/2,sy=(bannerImage.naturalHeight-sh)/2;
      ctx.drawImage(bannerImage,sx,sy,sw,sh,0,0,w,h);
    } else {
      const fallback=ctx.createLinearGradient(0,0,w,h);
      fallback.addColorStop(0,"#315b36");fallback.addColorStop(.55,"#172b20");fallback.addColorStop(1,"#0a1710");
      ctx.fillStyle=fallback;ctx.fillRect(0,0,w,h);
    }

    // Let the artwork lead: only a very light readability wash sits over the banner.
    const scrim=ctx.createLinearGradient(0,0,0,h);
    scrim.addColorStop(0,"rgba(5,15,9,.025)");
    scrim.addColorStop(.48,"rgba(5,15,9,.075)");
    scrim.addColorStop(1,"rgba(4,13,8,.19)");
    ctx.fillStyle=scrim;ctx.fillRect(0,0,w,h);
    const edgeShade=ctx.createRadialGradient(600,300,260,600,300,790);
    edgeShade.addColorStop(0,"rgba(4,12,7,0)");
    edgeShade.addColorStop(1,"rgba(4,12,7,.13)");
    ctx.fillStyle=edgeShade;ctx.fillRect(0,0,w,h);
    const glow=ctx.createRadialGradient(600,175,30,600,175,610);
    glow.addColorStop(0,"rgba(125,226,87,.12)");glow.addColorStop(1,"rgba(74,184,72,0)");
    ctx.fillStyle=glow;ctx.fillRect(0,0,w,h);

    // Pixel sparks stay at the edges so the banner remains the main visual.
    const sparks=[[82,88,5],[145,154,3],[1080,92,5],[1118,178,3],[72,470,4],[1124,478,5],[230,570,3],[970,570,3],[1010,135,2],[188,95,2],[1045,545,2],[155,515,2]];
    for(let i=0;i<sparks.length;i++){
      const [x,y,size]=sparks[i];
      ctx.fillStyle=i%3===0?"rgba(183,255,126,.9)":"rgba(235,255,218,.72)";
      ctx.shadowColor="#7ee65a";ctx.shadowBlur=10;ctx.fillRect(x,y,size,size);
    }
    ctx.shadowBlur=0;

    // Transparent pixel-frame: no opaque backing plate or wooden surround.
    ctx.strokeStyle="rgba(174,235,135,.72)";ctx.lineWidth=2;ctx.strokeRect(38,28,1124,574);
    ctx.strokeStyle="rgba(235,247,218,.30)";ctx.lineWidth=1;ctx.strokeRect(46,36,1108,558);
    // Small block corners echo the dashboard's Minecraft borders.
    ctx.fillStyle="#8fce60";
    ctx.fillRect(38,28,34,4);ctx.fillRect(38,28,4,34);
    ctx.fillRect(1128,28,34,4);ctx.fillRect(1158,28,4,34);
    ctx.fillRect(38,598,34,4);ctx.fillRect(38,568,4,34);
    ctx.fillRect(1128,598,34,4);ctx.fillRect(1158,568,4,34);
    ctx.textAlign="center";ctx.textBaseline="middle";

    fitText("MINECRAFT COMMUNITY",600,91,980,16,"#c9ed9e",\'"Press Start 2P", monospace\',700);
    fitText(data.serverName,600,143,980,38,"#fff8df",\'"Manrope", system-ui, sans-serif\',800);
    ctx.fillStyle="rgba(147,207,111,.42)";ctx.fillRect(104,179,992,2);
    ctx.fillStyle="rgba(113,194,79,.12)";ctx.fillRect(104,184,992,1);

    const tiles=[
      {label:"TOTAL MEMBERS",value:number(data.members),x:92,y:207,w:320,colour:"#8fce60"},
      {label:"ONLINE NOW",value:number(data.online),x:440,y:207,w:320,colour:"#65cbd1"},
      {label:"ONLINE SHARE",value:`${data.onlineRate.toFixed(1)}%`,x:788,y:207,w:320,colour:"#c5d99b"},
      {label:"GROWTH · 1 HOUR",value:signed(data.oneHour),x:92,y:354,w:320,colour:"#9bdb83"},
      {label:"GROWTH · 24 HOURS",value:signed(data.day),x:440,y:354,w:320,colour:"#f0c46e"},
      {label:"ALL-TIME GROWTH",value:signed(data.lifetime),x:788,y:354,w:320,colour:"#e99b7b"}
    ];
    for(const tile of tiles){
      ctx.save();
      ctx.shadowColor=tile.colour;ctx.shadowBlur=17;
      ctx.fillStyle="rgba(8,22,13,.22)";ctx.fillRect(tile.x,tile.y,tile.w,112);
      ctx.restore();
      ctx.strokeStyle="rgba(213,241,190,.52)";ctx.lineWidth=1.5;ctx.strokeRect(tile.x+.75,tile.y+.75,tile.w-1.5,110.5);
      ctx.fillStyle=tile.colour;ctx.fillRect(tile.x,tile.y,6,tile.h||112);
      ctx.fillStyle="rgba(255,255,255,.13)";ctx.fillRect(tile.x+8,tile.y+10,tile.w-16,1);
      ctx.fillStyle="#e0ecd9";ctx.font=\'700 10px "Press Start 2P", monospace\';ctx.shadowColor="rgba(0,0,0,.9)";ctx.shadowBlur=5;ctx.fillText(tile.label,tile.x+tile.w/2,tile.y+34);ctx.shadowBlur=0;
      ctx.shadowColor="rgba(0,0,0,.95)";ctx.shadowBlur=7;fitText(tile.value,tile.x+tile.w/2,tile.y+78,tile.w-24,36,"#fff8df","system-ui, sans-serif",850);ctx.shadowBlur=0;
    }

    ctx.textAlign="left";ctx.fillStyle="#c6d7c1";ctx.font=\'600 13px "DM Sans", system-ui, sans-serif\';
    ctx.fillText("LIVE SERVER SNAPSHOT",92,505);
    ctx.textAlign="right";ctx.fillText(`UPDATED ${new Date(data.time).toLocaleString("en-GB")}`,1108,505);
    ctx.textAlign="center";ctx.fillStyle="#e3f4d5";ctx.font=\'700 11px "DM Sans", system-ui, sans-serif\';
    ctx.shadowColor="rgba(126,230,90,.75)";ctx.shadowBlur=8;
    ctx.fillText("BANNER ART BY ZOBIE  •  YOUTUBE.COM/@ZOBI_3",600,528);
    ctx.shadowBlur=0;
    ctx.fillStyle="#d8edc7";ctx.font=\'800 12px "DM Sans", system-ui, sans-serif\';
    ctx.fillText("STATS DISCORD MC  •  MINECRAFT ANALYTICS",600,548);

    // A bright pixel-XP footer gives the card a clear Minecraft finish.
    ctx.fillStyle="rgba(8,18,10,.32)";ctx.fillRect(92,566,1016,5);
    ctx.fillStyle="rgba(121,211,76,.88)";ctx.fillRect(92,566,Math.max(90,Math.min(1016,1016*data.onlineRate/100)),5);
    ctx.fillStyle="rgba(226,255,202,.9)";ctx.fillRect(92,566,Math.max(18,Math.min(1016,1016*data.onlineRate/100)),1);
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