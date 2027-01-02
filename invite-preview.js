(() => {
  const button=document.getElementById("inviteButton");
  const dialog=document.getElementById("invitePreviewDialog");
  if(!button||!dialog)return;
  const byId=id=>document.getElementById(id);
  const close=()=>{if(dialog.open)dialog.close();};
  const number=value=>Number.isFinite(Number(value))?Number(value).toLocaleString("en-GB"):"—";
  let requestId=0;
  function inviteCode(payload){
    const code=payload?.server?.inviteCode;
    if(code)return String(code).trim();
    const url=payload?.server?.inviteUrl;
    if(url){try{const parsed=new URL(url);if(["discord.gg","discord.com","www.discord.com"].includes(parsed.hostname))return parsed.pathname.split("/").filter(Boolean).at(-1)||"";}catch(_){}}
    return "";
  }
  async function loadPreview(){
    const current=++requestId;
    const payload=window.__discordStatsPayload||{};
    const code=inviteCode(payload);
    const joinUrl=code?"https://discord.gg/"+encodeURIComponent(code):payload?.server?.inviteUrl||"";
    const join=byId("joinDiscordServer");
    const safeJoin=(()=>{try{const u=new URL(joinUrl);return ["discord.gg","discord.com","www.discord.com"].includes(u.hostname)?u.href:"";}catch(_){return "";}})();
    join.href=safeJoin||"#";
    join.hidden=!safeJoin;
    byId("invitePreviewName").textContent=payload?.server?.name||"Discord server";
    byId("invitePreviewDescription").textContent=payload?.server?.description||"Public server invite preview.";
    byId("invitePreviewMembers").textContent="—";
    byId("invitePreviewOnline").textContent="—";
    byId("invitePreviewIcon").hidden=true;
    byId("invitePreviewBanner").hidden=true;
    byId("invitePreviewStatus").textContent=code?"Fetching the latest public invite information from Discord…":"No valid Discord invite code is available.";
    if(!code)return;
    const controller=new AbortController();
    const timeout=setTimeout(()=>controller.abort(),7000);
    try{
      const response=await fetch("https://discord.com/api/v10/invites/"+encodeURIComponent(code)+"?with_counts=true&with_expiration=true",{signal:controller.signal,headers:{"Accept":"application/json"}});
      if(!response.ok)throw new Error("Discord returned "+response.status);
      const data=await response.json();
      if(current!==requestId)return;
      const guild=data.guild||{};
      byId("invitePreviewName").textContent=guild.name||payload?.server?.name||"Discord server";
      byId("invitePreviewDescription").textContent=guild.description||payload?.server?.description||"No public server description is available.";
      byId("invitePreviewMembers").textContent=number(data.approximate_member_count);
      byId("invitePreviewOnline").textContent=number(data.approximate_presence_count);
      if(guild.icon){const icon=byId("invitePreviewIcon");icon.src="https://cdn.discordapp.com/icons/"+guild.id+"/"+guild.icon+".png?size=128";icon.hidden=false;}
      if(guild.banner){const banner=byId("invitePreviewBanner");banner.style.backgroundImage='url("https://cdn.discordapp.com/banners/'+guild.id+'/'+guild.banner+'.png?size=1024")';banner.hidden=false;}
      byId("invitePreviewStatus").textContent="Live public invite information from Discord. Member counts are approximate.";
    }catch(error){
      if(current!==requestId)return;
      byId("invitePreviewStatus").textContent=error.name==="AbortError"?"Discord’s preview is taking too long. You can still open the invite directly.":"Discord’s public preview is temporarily unavailable. You can still open the invite directly.";
      byId("invitePreviewMembers").textContent=number(payload?.history?.at(-1)?.members);
      byId("invitePreviewOnline").textContent=number(payload?.history?.at(-1)?.online);
    }finally{clearTimeout(timeout);}
  }
  button.addEventListener("click",()=>{if(!dialog.open){dialog.showModal();loadPreview();}});
  dialog.querySelector("[data-close-invite-preview]")?.addEventListener("click",close);
  dialog.addEventListener("click",event=>{if(event.target===dialog)close();});
  dialog.addEventListener("close",()=>{requestId++;});
})();