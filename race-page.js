(() => {
  "use strict";
  const API_TIMEOUT = 8000;
  const REFRESH_INTERVAL = 5 * 60 * 1000;
  const HISTORY_KEY = "statsdiscordmc-race-history-v1";
  const FEED_KEY = "statsdiscordmc-race-feed-v1";
  const RECORDS_KEY = "statsdiscordmc-race-records-v1";
  const MAX_SAMPLES = 2500;
  const MAX_AGE = 60 * 24 * 60 * 60 * 1000;
  const byId = id => document.getElementById(id);
  let refreshPromise = null;
  let lastPayload = null;
  let ourMembers = null;
  let rivalMembers = null;
  let ourUpdatedAt = null;
  let rivalUpdatedAt = null;
  let samples = readStore(HISTORY_KEY, []);
  let feed = readStore(FEED_KEY, []);
  let records = readStore(RECORDS_KEY, {});
  let soundEnabled = false;
  let lastMilestone = 0;

  function readStore(key, fallback) {
    try { const value = JSON.parse(localStorage.getItem(key) || "null"); return value == null ? fallback : value; }
    catch { return fallback; }
  }
  function saveStore(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch (error) { console.warn("Race history could not be saved.", error); }
  }
  function format(value) { return Number(value || 0).toLocaleString("en-GB"); }
  function latestPoint(payload) {
    const history = Array.isArray(payload && payload.history) ? payload.history : [];
    const points = history.map(point => ({
      members:Number(point && (point.members ?? point.member_count)),
      time:point && (point.time ?? point.timestamp ?? point.date)
    })).filter(point => Number.isFinite(point.members) && point.members > 0)
      .sort((a,b) => new Date(a.time || 0) - new Date(b.time || 0));
    return points[points.length - 1] || null;
  }
  async function getJson(url) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), API_TIMEOUT);
    try {
      const response = await fetch(url,{cache:"no-store",headers:{Accept:"application/json"},signal:controller.signal});
      if (!response.ok) throw new Error("HTTP " + response.status);
      return await response.json();
    } finally { clearTimeout(timeout); }
  }
  function addFeed(message, kind) {
    if (!message) return;
    const newest = feed[0];
    if (newest && newest.message === message && Date.now() - newest.at < 60000) return;
    feed.unshift({message:message,kind:kind || "normal",at:Date.now()});
    feed = feed.slice(0,30);
    saveStore(FEED_KEY,feed);
    renderFeed();
  }
  function addSample() {
    if (!(ourMembers > 0) || !(rivalMembers > 0)) return;
    const now = Date.now();
    const last = samples[samples.length - 1];
    if (last && now - last.at < 4 * 60 * 1000) return;
    const sample = {at:now,ours:ourMembers,rivals:rivalMembers};
    const previous = last;
    samples.push(sample);
    samples = samples.filter(item => now - item.at <= MAX_AGE).slice(-MAX_SAMPLES);
    saveStore(HISTORY_KEY,samples);
    if (previous) {
      const oldLeader = previous.ours > previous.rivals ? "Minecraft" : previous.ours < previous.rivals ? "Marvel Rivals" : "Neither server";
      const newLeader = sample.ours > sample.rivals ? "Minecraft" : sample.ours < sample.rivals ? "Marvel Rivals" : "Neither server";
      if (oldLeader !== newLeader) addFeed(newLeader === "Minecraft" ? "MINECRAFT TAKES THE LEAD!" : newLeader === "Marvel Rivals" ? "Marvel Rivals retakes the lead." : "The race is tied!", "event");
      if (sample.ours > previous.ours) addFeed("Minecraft gained " + format(sample.ours - previous.ours) + " members since the last saved race reading.");
      if (sample.rivals > previous.rivals) addFeed("Marvel Rivals gained " + format(sample.rivals - previous.rivals) + " members since the last saved race reading.");
    } else addFeed("The first shared race reading has been saved.", "event");
    updateRecords();
    updateAchievements();
    drawChart();
    renderRecords();
    renderForecast();
  }
  function updateRecords() {
    if (!samples.length) return;
    const maxMembers = Math.max.apply(null,samples.map(x => x.ours));
    const gaps = samples.map(x => Math.abs(x.ours - x.rivals));
    const closest = Math.min.apply(null,gaps);
    const maxLead = Math.max.apply(null,samples.map(x => x.ours - x.rivals));
    records.peakMembers = Math.max(Number(records.peakMembers || 0),maxMembers);
    records.biggestLead = Math.max(Number(records.biggestLead || 0),maxLead,0);
    records.closestGap = records.closestGap == null ? closest : Math.min(Number(records.closestGap),closest);
    if (!records.firstOvertake && samples.some(x => x.ours > x.rivals)) {
      const first = samples.find(x => x.ours > x.rivals);
      records.firstOvertake = first.at;
    }
    const latest = samples[samples.length - 1];
    records.lastLeader = latest.ours > latest.rivals ? "Minecraft" : latest.ours < latest.rivals ? "Marvel Rivals" : "Tie";
    saveStore(RECORDS_KEY,records);
  }
  function updateAchievements() {
    const latest = samples[samples.length - 1];
    if (!latest) return;
    const milestones = [1000000,2000000,3000000,4000000,5000000,6000000];
    const crossed = milestones.filter(value => latest.ours >= value && Number(records.highestMilestone || 0) < value);
    if (crossed.length) {
      records.highestMilestone = Math.max(Number(records.highestMilestone || 0),Math.max.apply(null,crossed));
      crossed.forEach(value => addFeed("Achievement unlocked: Minecraft reached " + format(value) + " members!", "achievement"));
      saveStore(RECORDS_KEY,records);
    }
    if (latest.ours > latest.rivals && !records.firstOvertake) {
      records.firstOvertake = latest.at;
      addFeed("Achievement unlocked: first recorded lead over Marvel Rivals!", "achievement");
      saveStore(RECORDS_KEY,records);
    }
    let leadStart = null;
    if (latest.ours > latest.rivals) {
      for (let i = samples.length - 1; i >= 0; i--) {
        if (samples[i].ours <= samples[i].rivals) break;
        leadStart = samples[i].at;
      }
    }
    if (leadStart && Date.now() - leadStart >= 7 * 86400000 && !records.sevenDayLead) {
      records.sevenDayLead = Date.now();
      addFeed("Achievement unlocked: held the lead for seven days!", "achievement");
      saveStore(RECORDS_KEY,records);
    }
  }
  function renderRecords() {
    const set = (id,value) => { const el=byId(id); if(el) el.textContent=value; };
    set("raceRecordPeak",records.peakMembers ? format(records.peakMembers) : "Collecting…");
    set("raceRecordLead",records.biggestLead ? format(records.biggestLead) : "Not yet");
    set("raceRecordClosest",records.closestGap != null ? format(records.closestGap) : "Collecting…");
    set("raceRecordFirst",records.firstOvertake ? new Date(records.firstOvertake).toLocaleDateString("en-GB") : "Still chasing");
  }
  function renderFeed() {
    const host=byId("raceActivityFeed");
    if(!host) return;
    host.replaceChildren();
    if(!feed.length) {
      const p=document.createElement("p");p.className="race-empty";p.textContent="Race events will appear here as fresh readings arrive.";host.append(p);return;
    }
    feed.slice(0,8).forEach(item => {
      const row=document.createElement("div");row.className="race-feed-item " + (item.kind || "");
      const time=document.createElement("time");time.dateTime=new Date(item.at).toISOString();time.textContent=new Date(item.at).toLocaleString("en-GB",{dateStyle:"short",timeStyle:"short"});
      const message=document.createElement("span");message.textContent=item.message;
      row.append(time,message);host.append(row);
    });
  }
  function drawChart() {
    const canvas=byId("raceHistoryChart");
    if(!canvas) return;
    const ctx=canvas.getContext("2d");
    const width=Math.max(300,canvas.clientWidth || 600),height=260,dpr=Math.min(window.devicePixelRatio || 1,2);
    canvas.width=width*dpr;canvas.height=height*dpr;ctx.scale(dpr,dpr);
    ctx.clearRect(0,0,width,height);
    ctx.fillStyle="rgba(4,12,7,.35)";ctx.fillRect(0,0,width,height);
    if(samples.length<2) {
      ctx.fillStyle="#a4b4a5";ctx.font="13px sans-serif";ctx.textAlign="center";
      ctx.fillText("Chart will grow as race readings are collected.",width/2,height/2);return;
    }
    const recent=samples.slice(-Math.min(samples.length,240));
    const min=Math.min.apply(null,recent.flatMap(x=>[x.ours,x.rivals]));
    const max=Math.max.apply(null,recent.flatMap(x=>[x.ours,x.rivals]));
    const pad={l:58,r:14,t:18,b:34},plotW=width-pad.l-pad.r,plotH=height-pad.t-pad.b;
    const low=min-(max-min)*.08,high=max+(max-min)*.08 || max+1;
    ctx.font="10px sans-serif";ctx.textAlign="right";ctx.textBaseline="middle";
    for(let i=0;i<5;i++){
      const y=pad.t+plotH*i/4;ctx.strokeStyle="rgba(190,220,180,.13)";ctx.beginPath();ctx.moveTo(pad.l,y);ctx.lineTo(width-pad.r,y);ctx.stroke();
      ctx.fillStyle="#9cac9c";ctx.fillText((high-(high-low)*i/4/1e6).toFixed(2)+"m",pad.l-8,y);
    }
    const drawLine=(key,color)=>{
      ctx.strokeStyle=color;ctx.lineWidth=2.5;ctx.beginPath();
      recent.forEach((point,i)=>{
        const x=pad.l+plotW*i/(recent.length-1),y=pad.t+plotH-(point[key]-low)/(high-low)*plotH;
        if(i===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);
      });ctx.stroke();
    };
    drawLine("ours","#91d96b");drawLine("rivals","#ed7777");
    ctx.fillStyle="#a4b4a5";ctx.textAlign="left";ctx.textBaseline="alphabetic";
    ctx.fillText(new Date(recent[0].at).toLocaleDateString("en-GB"),pad.l,height-9);
    ctx.textAlign="right";ctx.fillText(new Date(recent[recent.length-1].at).toLocaleDateString("en-GB"),width-pad.r,height-9);
  }
  function renderForecast() {
    const el=byId("raceForecast");if(!el)return;
    if(samples.length<2){el.textContent="A catch-up estimate will appear after we have collected readings over time.";return;}
    const now=Date.now(),recent=samples.filter(x=>now-x.at<=7*86400000);
    if(recent.length<2 || recent[recent.length-1].at-recent[0].at<86400000){el.textContent="Collecting at least 24 hours of readings before estimating a trend.";return;}
    const first=recent[0],last=recent[recent.length-1],days=(last.at-first.at)/86400000;
    const relativeDaily=((last.ours-first.ours)-(last.rivals-first.rivals))/days;
    const gap=last.rivals-last.ours;
    if(gap<=0){el.textContent="Minecraft is currently ahead. Keep the lead growing!";return;}
    if(relativeDaily<=0){el.textContent="Current trend is not closing the gap, so a catch-up date would be misleading.";return;}
    const daysLeft=gap/relativeDaily;
    if(!Number.isFinite(daysLeft)||daysLeft>3650){el.textContent="The current trend is too uncertain for a useful catch-up estimate.";return;}
    const date=new Date(now+daysLeft*86400000);
    el.textContent="At the average relative growth rate over the last " + Math.round(days) + " days, the gap could close in about " + Math.max(1,Math.round(daysLeft)) + " days (" + date.toLocaleDateString("en-GB") + "). This is an estimate, not a prediction.";
  }
  function updateProgress() {
    const gap=Math.abs((ourMembers || 0)-(rivalMembers || 0));
    const gapEl=byId("raceGapValue"),pctEl=byId("raceProgressValue"),bar=byId("raceProgressBar"),trend=byId("raceGapChange");
    if(gapEl)gapEl.textContent=format(gap)+(ourMembers>=rivalMembers?" ahead":" to catch");
    const pct=rivalMembers>0?Math.min(100,ourMembers/rivalMembers*100):0;
    if(pctEl)pctEl.textContent=pct.toFixed(2)+"%";
    if(bar){bar.style.width=pct+"%";bar.setAttribute("aria-valuenow",String(Math.min(100,Math.round(pct))));}
    if(trend && samples.length>1){
      const previous=samples[samples.length-2],current=samples[samples.length-1];
      const oldGap=previous.rivals-previous.ours,newGap=current.rivals-current.ours;
      const change=Math.abs(oldGap)-Math.abs(newGap);
      trend.textContent=change>0?"Gap narrowed by "+format(change)+" since the last saved reading":change<0?"Gap widened by "+format(-change)+" since the last saved reading":"Gap unchanged since the last saved reading";
    }
    const title=byId("racePageLiveTitle");
    if(title)title.textContent=ourMembers>rivalMembers?"MINECRAFT HAS TAKEN THE LEAD":ourMembers===rivalMembers?"THE RACE IS TIED":"MINECRAFT IS CHASING THE FINISH LINE";
    const currentLeader=ourMembers>rivalMembers?"Minecraft":ourMembers<rivalMembers?"Marvel Rivals":"Tie";
    if(currentLeader==="Minecraft" && records.lastCelebratedLeader!=="Minecraft"){
      celebrateVictory();
      addFeed("MINECRAFT HAS OVERTAKEN MARVEL RIVALS!", "event");
    }
    records.lastCelebratedLeader=currentLeader;
    saveStore(RECORDS_KEY,records);
  }
  function celebrateVictory() {
    const banner=byId("raceVictoryBanner");
    if(banner){banner.hidden=false;banner.classList.remove("race-celebrate");void banner.offsetWidth;banner.classList.add("race-celebrate");}
    const burst=byId("raceCelebration");
    if(burst){burst.hidden=false;burst.classList.remove("race-burst");void burst.offsetWidth;burst.classList.add("race-burst");setTimeout(()=>{burst.hidden=true;},3200);}
    if(soundEnabled)playVictorySound();
  }
  function playVictorySound() {
    try{
      const Audio=window.AudioContext||window.webkitAudioContext;if(!Audio)return;
      const audio=new Audio(),now=audio.currentTime;
      [523.25,659.25,783.99,1046.5].forEach((frequency,i)=>{
        const oscillator=audio.createOscillator(),gain=audio.createGain();
        oscillator.type="square";oscillator.frequency.value=frequency;
        gain.gain.setValueAtTime(.0001,now+i*.13);gain.gain.exponentialRampToValueAtTime(.08,now+i*.13+.02);gain.gain.exponentialRampToValueAtTime(.0001,now+i*.13+.2);
        oscillator.connect(gain);gain.connect(audio.destination);oscillator.start(now+i*.13);oscillator.stop(now+i*.13+.22);
      });
      setTimeout(()=>audio.close(),1100);
    }catch(error){console.warn("Victory sound unavailable.",error);}
  }
  function updateDayNight() {
    const hour=new Date().getHours();
    const cycle=hour>=6&&hour<18?"day":"night";
    document.body.dataset.cycle=cycle;
    const label=byId("raceCycleLabel");if(label)label.textContent=cycle==="day"?"OVERWORLD · DAYTIME":"OVERWORLD · NIGHTTIME";
  }
  function updateAchievements() {
    const host=byId("raceAchievements");if(!host)return;
    const current=ourMembers||0,leading=current>(rivalMembers||Infinity);
    const definitions=[
      ["first-million","First million","Reach 1 million members",current>=1000000],
      ["three-million","Diamond community","Reach 3 million members",current>=3000000],
      ["six-million","The Endgame","Reach 6 million members",current>=6000000],
      ["first-lead","Creeper takes the crown","Overtake Marvel Rivals",leading],
      ["week-lead","Seven-day reign","Hold the lead for seven days",Boolean(records.sevenDayLead)],
      ["big-lead","100K advantage","Build a 100,000 member lead",current-(rivalMembers||0)>=100000]
    ];
    host.replaceChildren();
    definitions.forEach(item=>{
      const el=document.createElement("div");el.className="race-achievement"+(item[3]?" unlocked":"");
      const icon=document.createElement("span");icon.textContent=item[3]?"✓":"◇";
      const copy=document.createElement("div"),name=document.createElement("strong"),desc=document.createElement("small");
      name.textContent=item[1];desc.textContent=item[2];copy.append(name,desc);el.append(icon,copy);host.append(el);
    });
  }
  function downloadShareCard() {
    if(!(ourMembers>0)||!(rivalMembers>0)){addFeed("Share card is waiting for both member counts.","normal");return;}
    const canvas=document.createElement("canvas");canvas.width=1200;canvas.height=630;
    const ctx=canvas.getContext("2d");
    const gradient=ctx.createLinearGradient(0,0,1200,630);gradient.addColorStop(0,"#142b18");gradient.addColorStop(1,"#080e0a");
    ctx.fillStyle=gradient;ctx.fillRect(0,0,1200,630);
    ctx.strokeStyle="rgba(150,210,115,.15)";ctx.lineWidth=1;
    for(let x=0;x<1200;x+=40){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,630);ctx.stroke();}
    for(let y=0;y<630;y+=40){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(1200,y);ctx.stroke();}
    ctx.fillStyle="#a5d783";ctx.font="900 25px sans-serif";ctx.textAlign="center";ctx.fillText("THE GREAT DISCORD SERVER RACE",600,85);
    ctx.fillStyle="#f2f7ed";ctx.font="900 62px sans-serif";ctx.fillText(ourMembers>rivalMembers?"MINECRAFT TAKES THE LEAD":"THE CHASE IS ON",600,180);
    ctx.fillStyle="#91d96b";ctx.font="900 30px sans-serif";ctx.fillText("MINECRAFT",310,285);
    ctx.fillStyle="#ed7777";ctx.fillText("MARVEL RIVALS",890,285);
    ctx.fillStyle="#fff";ctx.font="900 58px sans-serif";ctx.fillText(format(ourMembers),310,375);ctx.fillText(format(rivalMembers),890,375);
    ctx.fillStyle="#b9c9b7";ctx.font="700 25px sans-serif";
    const difference=Math.abs(ourMembers-rivalMembers);
    ctx.fillText(ourMembers>rivalMembers?format(difference)+" MEMBERS AHEAD":format(difference)+" MEMBERS TO CATCH",600,475);
    ctx.fillStyle="#819184";ctx.font="18px sans-serif";ctx.fillText("Live estimates · "+new Date().toLocaleString("en-GB"),600,555);
    ctx.fillStyle="#a5d783";ctx.font="700 17px sans-serif";ctx.fillText("ryanwasatlalaland-tech.github.io/statsdiscordmc.io/race.html",600,590);
    canvas.toBlob(blob=>{
      if(!blob)return;
      const url=URL.createObjectURL(blob),link=document.createElement("a");
      link.href=url;link.download="minecraft-discord-race-"+new Date().toISOString().slice(0,10)+".png";
      document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);
      addFeed("A shareable race card was generated.","normal");
    },"image/png");
  }
  function applyPayload(payload,sourceLabel) {
    const latest=latestPoint(payload);if(!latest)return false;
    lastPayload=payload;ourMembers=latest.members;ourUpdatedAt=latest.time?new Date(latest.time).getTime():Date.now();
    const server=payload.server||{},iconUrl=server.iconUrl||server.icon||"",sourceIcon=byId("serverIcon");
    if(iconUrl&&sourceIcon&&sourceIcon.src!==iconUrl)sourceIcon.src=iconUrl;
    window.dispatchEvent(new CustomEvent("discord-member-count-updated",{detail:{members:latest.members,updatedAt:latest.time}}));
    const status=byId("racePageStatus");
    if(status)status.textContent="Minecraft count from "+sourceLabel+" · "+(latest.time?new Date(latest.time).toLocaleString():"latest saved reading");
    addSample();updateProgress();updateAchievements();renderForecast();return true;
  }
  async function loadMinecraftInvite() {
    const invite=await getJson("https://discord.com/api/v10/invites/minecraft?with_counts=true");
    const guild=invite.guild||{},guildId=String(guild.id||"302094807046684672"),iconHash=String(guild.icon||"");
    if(/^\d+$/.test(guildId)&&/^(?:a_)?[a-f0-9]+$/i.test(iconHash)){
      const iconUrl="https://cdn.discordapp.com/icons/"+guildId+"/"+iconHash+"."+(iconHash.startsWith("a_")?"gif":"png")+"?size=128";
      const sourceIcon=byId("serverIcon");if(sourceIcon&&sourceIcon.src!==iconUrl)sourceIcon.src=iconUrl;
    }
    const count=Number(invite.approximate_member_count);
    return Number.isFinite(count)&&count>0?count:null;
  }
  async function loadSaved() {
    const data=await getJson("./data/data.json?v="+Date.now());
    if(!applyPayload(data,"saved site history"))throw new Error("The saved statistics file contains no usable member count.");
    return data;
  }
  async function refreshRaceData(force) {
    if(refreshPromise)return refreshPromise;
    refreshPromise=(async()=>{
      const status=byId("racePageStatus"),button=byId("raceRefreshButton");
      if(button)button.disabled=true;
      if(force&&status)status.textContent="Checking for the latest community counts…";
      try{
        if(!lastPayload){try{await loadSaved();}catch(error){if(status)status.textContent="Saved history unavailable; checking live API…";}}
        const base=String(window.DISCORD_STATS_API||"").trim().replace(/\/+$/,"");
        if(!base.startsWith("https://"))throw new Error("The statistics API is not configured.");
        const invitePromise=loadMinecraftInvite().catch(error=>{console.warn("Minecraft invite details unavailable.",error);return null;});
        const live=await getJson(base+"/stats?cache="+Date.now());
        if(!applyPayload(live,"live API"))throw new Error("The live API returned no usable member history.");
        await invitePromise;
        if(status)status.textContent="Live Minecraft statistics connected · "+new Date().toLocaleTimeString();
      }catch(error){
        if(!lastPayload){try{await loadSaved();if(status)status.textContent="Showing saved Minecraft history · live API unavailable.";}catch(savedError){if(status)status.textContent="Unable to load live or saved Minecraft member counts.";}}
        else if(status)status.textContent="Showing last available Minecraft reading · live API unavailable.";
        try{const inviteCount=await loadMinecraftInvite();if(inviteCount){ourMembers=inviteCount;ourUpdatedAt=Date.now();window.dispatchEvent(new CustomEvent("discord-member-count-updated",{detail:{members:inviteCount,updatedAt:new Date().toISOString()}}));addSample();updateProgress();if(status)status.textContent="Showing live Discord invite count · statistics API unavailable.";}}
        catch(inviteError){console.warn("Minecraft invite fallback unavailable.",inviteError);}
        console.warn("Standalone race refresh failed; retaining saved data.",error);
      }finally{if(button)button.disabled=false;refreshPromise=null;renderRecords();renderForecast();drawChart();updateAchievements();}
    })();
    return refreshPromise;
  }
  function loadMarvelPageIcon() {
    const raceIcon=byId("rivalryMarvelLogo");if(!raceIcon)return;
    const observer=new MutationObserver(()=>{
      if(raceIcon&&!raceIcon.hidden&&raceIcon.src){const fallback=byId("racePageMarvelFallback");if(fallback)fallback.hidden=true;}
    });
    observer.observe(raceIcon,{attributes:true,attributeFilter:["src","hidden"]});
  }
  async function copyRaceLink() {
    const button=byId("raceShareButton"),url=window.location.href.split("#")[0];
    try{if(navigator.clipboard&&navigator.clipboard.writeText)await navigator.clipboard.writeText(url);else{const field=document.createElement("textarea");field.value=url;field.style.position="fixed";field.style.opacity="0";document.body.append(field);field.select();const copied=document.execCommand("copy");field.remove();if(!copied)throw new Error("Copy unavailable");}button.textContent="Link copied!";}
    catch{button.textContent="Select the page URL to share";}
    setTimeout(()=>{button.textContent="Copy race link";},2200);
  }
  function init() {
    loadMarvelPageIcon();
    byId("raceShareButton")?.addEventListener("click",copyRaceLink);
    byId("raceRefreshButton")?.addEventListener("click",()=>refreshRaceData(true));
    byId("raceShareCardButton")?.addEventListener("click",downloadShareCard);
    byId("raceSoundButton")?.addEventListener("click",event=>{
      soundEnabled=!soundEnabled;event.currentTarget.setAttribute("aria-pressed",String(soundEnabled));
      event.currentTarget.textContent=soundEnabled?"♫ Victory sound: on":"♫ Victory sound: off";
      if(soundEnabled)playVictorySound();
    });
    window.addEventListener("discord-rival-count-updated",event=>{
      const count=Number(event.detail&&event.detail.members);
      if(Number.isFinite(count)&&count>0){rivalMembers=count;rivalUpdatedAt=Number(event.detail.updatedAt)||Date.now();addSample();updateProgress();updateAchievements();renderForecast();}
    });
    renderRecords();renderFeed();drawChart();renderForecast();updateDayNight();updateAchievements();
    refreshRaceData(true);
    setInterval(()=>refreshRaceData(false),REFRESH_INTERVAL);
    setInterval(updateDayNight,60000);
    window.addEventListener("resize",drawChart);
  }
  window.refreshRaceData=refreshRaceData;
  document.addEventListener("DOMContentLoaded",init,{once:true});
})();