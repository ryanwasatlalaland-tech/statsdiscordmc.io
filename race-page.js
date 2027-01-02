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
  async function getJson(url, cacheMode = "no-store") {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), API_TIMEOUT);
    try {
      const response = await fetch(url,{cache:cacheMode,headers:{Accept:"application/json"},signal:controller.signal});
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

  function updateMoonPhase() {
    const moon=byId("raceMoon");
    if(!moon)return;
    const synodicMonth=29.530588853;
    const knownNewMoon=Date.UTC(2000,0,6,18,14);
    const age=((Date.now()-knownNewMoon)/86400000%synodicMonth+synodicMonth)%synodicMonth;
    const phase=age/synodicMonth;
    const names=["new moon","waxing crescent","first quarter","waxing gibbous","full moon","waning gibbous","last quarter","waning crescent"];
    const index=Math.floor((phase*8+.5)%8);
    const name=names[index];
    const clips=[
      "inset(0 0 0 0)","inset(0 16% 0 0)","inset(0 50% 0 0)","inset(0 82% 0 0)",
      "inset(0 100% 0 0)","inset(0 0 0 82%)","inset(0 0 0 50%)","inset(0 0 0 16%)"
    ];
    moon.style.setProperty("--moon-shadow-clip",clips[index]);
    moon.dataset.phase=name.replaceAll(" ","-");
    moon.title="Overworld moon · "+name;
    document.body.dataset.moonPhase=moon.dataset.phase;
  }

  function updateSnowCover() {
    if(currentWeather==="snow")snowDepth=Math.min(58,snowDepth+1.15);
    else snowDepth=Math.max(0,snowDepth-(currentWeather==="storm"?1.1:.42));
    document.body.style.setProperty("--snow-depth",snowDepth.toFixed(1)+"px");
    document.body.classList.toggle("race-snow-grounded",snowDepth>1);
  }

  function showAmbientMob() {
    const layer=byId("raceMobLayer");
    if(!layer)return;
    if(Math.random()<.42) {
      const night=document.body.dataset.cycle==="night";
      const choices=night?["bat","enderman","fox"]:["fox","bee"];
      const kind=choices[Math.floor(Math.random()*choices.length)];
      const mob=document.createElement("span");
      mob.className="race-ambient-mob mob-"+kind;
      mob.setAttribute("aria-hidden","true");
      mob.title="A wild "+kind+" appeared!";
      mob.style.setProperty("--mob-side",Math.random()<.5?"-8%":"108%");
      mob.style.setProperty("--mob-direction",mob.style.getPropertyValue("--mob-side")==="-8%"?"1":"-1");
      mob.style.setProperty("--mob-y",(Math.random()*24+8).toFixed(1)+"vh");
      mob.textContent="";
      if(kind==="enderman"){
        const eyes=document.createElement("i");eyes.setAttribute("aria-hidden","true");mob.append(eyes);
      }
      layer.append(mob);
      setTimeout(()=>mob.remove(),10500);
    }
    mobTimer=setTimeout(showAmbientMob,70000+Math.random()*80000);
  }

  function scheduleShootingStar() {
    const layer=byId("raceShootingStarLayer");
    if(!layer)return;
    if(document.body.dataset.cycle==="night"&&Math.random()<.48) {
      const star=document.createElement("i");
      star.className="race-shooting-star";
      star.style.setProperty("--star-top",(8+Math.random()*68).toFixed(1)+"%");
      star.style.setProperty("--star-left",(48+Math.random()*44).toFixed(1)+"%");
      star.style.setProperty("--star-duration",(1.1+Math.random()*.65).toFixed(2)+"s");
      layer.append(star);
      setTimeout(()=>star.remove(),2200);
    }
    shootingStarTimer=setTimeout(scheduleShootingStar,14000+Math.random()*22000);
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

  let weatherTimer = null;
  let currentWeather = "clear";
  let snowDepth = 0;
  let mobTimer = null;
  let shootingStarTimer = null;
  let secretClickCount = 0;
  let secretClickTimer = null;
  let secretCooldown = false;

  function setWeather() {
    const layer=byId("raceWeatherLayer"),label=byId("raceWeatherLabel");
    if(!layer||!label)return;
    const roll=Math.random();
    const weather=roll<.58?"clear":roll<.78?"rain":roll<.82?"storm":"snow";
    currentWeather=weather;
    updateSnowCover();
    document.body.classList.remove("race-weather-rain","race-weather-storm","race-weather-snow");
    layer.replaceChildren();
    if(weather==="rain"||weather==="storm"){
      document.body.classList.add(weather==="storm"?"race-weather-storm":"race-weather-rain");
      const amount=weather==="storm"?48:34;
      for(let i=0;i<amount;i++){
        const drop=document.createElement("i");
        drop.className="race-weather-drop";
        drop.style.setProperty("--rain-x",(Math.random()*100).toFixed(2)+"vw");
        drop.style.setProperty("--rain-delay",(-Math.random()*2.4).toFixed(2)+"s");
        drop.style.setProperty("--rain-duration",(0.75+Math.random()*.8).toFixed(2)+"s");
        drop.style.setProperty("--rain-size",(28+Math.random()*32).toFixed(0)+"px");
        drop.style.setProperty("--rain-opacity",(0.25+Math.random()*.35).toFixed(2));
        layer.append(drop);
      }
    }else if(weather==="snow"){
      document.body.classList.add("race-weather-snow");
      for(let i=0;i<42;i++){
        const flake=document.createElement("i");
        flake.className="race-weather-snowflake";
        flake.style.setProperty("--snow-x",(Math.random()*100).toFixed(2)+"vw");
        flake.style.setProperty("--snow-delay",(-Math.random()*12).toFixed(2)+"s");
        flake.style.setProperty("--snow-duration",(8+Math.random()*9).toFixed(2)+"s");
        flake.style.setProperty("--snow-size",(3+Math.random()*5).toFixed(1)+"px");
        flake.style.setProperty("--snow-drift",(-35+Math.random()*70).toFixed(0)+"px");
        flake.style.setProperty("--snow-opacity",(0.48+Math.random()*.45).toFixed(2));
        layer.append(flake);
      }
    }
    label.textContent=weather==="clear"?"☀ CLEAR SKIES":weather==="rain"?"☂ LIGHT RAIN":weather==="storm"?"ϟ THUNDERSTORM":"❄ SNOWFALL";
    label.title=weather==="clear"?"A peaceful day in the Cherry Grove":weather==="rain"?"A passing Overworld shower":weather==="storm"?"A rare Overworld thunderstorm":"A quiet snowfall across the Overworld";
  }

  function triggerSecretInteraction() {
    if(secretCooldown)return;
    const mascot=byId("rivalryCreeper"),toast=byId("raceSecretToast");
    if(!mascot||!toast)return;
    secretClickCount++;
    mascot.classList.remove("secret-bounce");
    if(secretClickTimer)clearTimeout(secretClickTimer);
    secretClickTimer=setTimeout(()=>{secretClickCount=0;},2600);
    if(secretClickCount<5)return;
    secretClickCount=0;
    secretCooldown=true;
    clearTimeout(secretClickTimer);
    mascot.classList.remove("secret-bounce");
    void mascot.offsetWidth;
    mascot.classList.add("secret-bounce");
    document.body.classList.add("race-secret-found");
    toast.hidden=false;
    addFeed("Secret discovered: the Creeper approves of your dedication.", "achievement");
    setTimeout(()=>{toast.hidden=true;document.body.classList.remove("race-secret-found");},3600);
    setTimeout(()=>{secretCooldown=false;mascot.classList.remove("secret-bounce");},4200);
  }

  function updateDayNight() {
    const now=new Date(),hour=now.getHours()+now.getMinutes()/60;
    const cycle=hour>=6&&hour<18?"day":"night";
    const phase=hour>=5&&hour<7.5?"dawn":hour>=7.5&&hour<17?"day":hour>=17&&hour<20?"sunset":"night";
    document.body.dataset.cycle=cycle;
    document.body.dataset.phase=phase;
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
  function loadCardImage(url) {
    return new Promise(resolve=>{
      if(!url){resolve(null);return;}
      const img=new Image();img.crossOrigin="anonymous";
      img.onload=()=>resolve(img);img.onerror=()=>resolve(null);img.src=url;
    });
  }
  async function renderShareCard() {
    const status=byId("raceShareStatus"),canvas=byId("raceShareCanvas");
    if(!(ourMembers>0)||!(rivalMembers>0)){
      if(status)status.textContent="The preview will be ready once both community counts have loaded.";
      return false;
    }
    if(!canvas)return false;
    const ctx=canvas.getContext("2d");if(!ctx)return false;
    const night=document.body.dataset.cycle==="night",ahead=ourMembers>rivalMembers;
    const difference=Math.abs(ourMembers-rivalMembers);
    const backgroundUrl="https://images.ctfassets.net/8y6ykjruobr4/4TbGiwmx9qMD6gzC3z6Wc/a6bde24f3614bdba062ba080ed09431c/1_20_cherry1.jpg";
    const [background,minecraftIcon,marvelIcon]=await Promise.all([
      loadCardImage(backgroundUrl),
      loadCardImage(byId("serverIcon")?.currentSrc||byId("serverIcon")?.src),
      loadCardImage(byId("rivalryMarvelLogo")?.currentSrc||byId("rivalryMarvelLogo")?.src)
    ]);
    const px=(x,y,w,h,color)=>{ctx.fillStyle=color;ctx.fillRect(x,y,w,h);};
    const fit=(value,x,y,maxWidth,size,color,fontName)=>{
      let actual=size;ctx.textAlign="center";ctx.textBaseline="middle";
      ctx.font="bold "+actual+"px "+fontName;
      while(ctx.measureText(value).width>maxWidth&&actual>12){actual--;ctx.font="bold "+actual+"px "+fontName;}
      ctx.fillStyle=color;ctx.fillText(value,x,y);
    };
    // Match the live page's single Cherry Grove photograph rather than inventing a separate scene.
    if(background){
      const scale=Math.max(1200/background.width,630/background.height);
      const sw=1200/scale,sh=630/scale,sx=(background.width-sw)/2,sy=(background.height-sh)/2;
      ctx.drawImage(background,sx,sy,sw,sh,0,0,1200,630);
    }else{
      const sky=ctx.createLinearGradient(0,0,0,630);
      sky.addColorStop(0,night?"#111a3b":"#75c9f0");sky.addColorStop(1,"#1b3026");
      ctx.fillStyle=sky;ctx.fillRect(0,0,1200,630);
    }
    px(0,0,1200,630,night?"rgba(5,10,30,.57)":"rgba(13,29,20,.34)");
    // Keep the page's sky effects subtle and above the information card.
    if(night){
      for(let i=0;i<42;i++){const x=(i*197+53)%1180+10,y=(i*83+29)%175+12,s=i%6===0?5:3;px(x,y,s,s,"#f3f2d6");}
      px(1000,42,45,45,"#e7efff");px(1012,34,45,45,night?"#28385b":"#75c9f0");
    }else{
      px(1000,42,48,48,"#ffe89a");
    }
    const cloud=(x,y,s)=>{const c=night?"rgba(226,237,255,.75)":"rgba(255,255,255,.78)";
      px(x+18*s,y,54*s,13*s,c);px(x,y+13*s,95*s,18*s,c);px(x+13*s,y+31*s,68*s,8*s,c);};
    cloud(115,55,.72);cloud(455,96,.5);cloud(790,42,.62);

    // Chunky framed panel, with a dark glass finish so the photograph remains visible.
    px(62,86,1076,466,"rgba(20,29,19,.94)");
    px(54,78,1076,466,"#59412b");
    px(62,86,1060,450,"rgba(17,31,20,.88)");
    px(72,96,1040,430,"rgba(8,20,13,.58)");
    px(62,86,1060,10,"#a77943");px(62,526,1060,10,"#a77943");
    px(62,86,10,450,"#a77943");px(1112,86,10,450,"#a77943");
    fit("MINECRAFT  ×  MARVEL RIVALS",600,133,950,22,"#ffe29a","'Press Start 2P', monospace");
    fit(ahead?"MINECRAFT TAKES THE LEAD":"THE CHASE IS ON",600,194,950,34,"#fff8dc","'Press Start 2P', monospace");

    // Use the actual Discord server icons currently loaded by the live race page.
    const drawIcon=(img,cx,cy)=>{
      ctx.save();ctx.beginPath();ctx.rect(cx-39,cy-39,78,78);ctx.clip();
      if(img)ctx.drawImage(img,cx-39,cy-39,78,78);
      else{px(cx-39,cy-39,78,78,"#466c37");px(cx-17,cy-15,10,10,"#142414");px(cx+7,cy-15,10,10,"#142414");px(cx-11,cy+8,22,17,"#142414");}
      ctx.restore();ctx.strokeStyle="#fff0bd";ctx.lineWidth=5;ctx.strokeRect(cx-41.5,cy-41.5,83,83);
    };
    px(112,246,442,190,"rgba(211,239,176,.94)");
    px(646,246,442,190,"rgba(244,204,188,.94)");
    px(112,246,442,9,"#8ac75b");px(646,246,442,9,"#d85b54");
    drawIcon(minecraftIcon,177,322);drawIcon(marvelIcon,711,322);
    fit("MINECRAFT",390,286,260,19,"#315b2a","'Press Start 2P', monospace");
    fit("MARVEL RIVALS",925,286,310,17,"#792d35","'Press Start 2P', monospace");
    fit(format(ourMembers),390,360,350,36,"#203b22","'Press Start 2P', monospace");
    fit(format(rivalMembers),925,360,350,36,"#57272b","'Press Start 2P', monospace");
    px(245,456,710,48,"#5c452b");px(253,464,694,32,"#fff0bd");
    fit(ahead?format(difference)+" MEMBERS AHEAD":format(difference)+" MEMBERS TO CATCH",600,480,660,16,"#4b3a24","'Press Start 2P', monospace");
    fit("LIVE ESTIMATES  •  "+new Date().toLocaleString("en-GB"),600,566,1000,14,"#fff2c9","bold 16px 'DM Sans', sans-serif");
    fit("STATS DISCORD MC  /  LIVE RACE",600,597,1000,12,"#e5f5cf","bold 13px 'DM Sans', sans-serif");

    try{if(document.fonts&&document.fonts.ready)await document.fonts.ready;}catch{}
    if(status)status.textContent="Preview ready · "+new Date().toLocaleString("en-GB");
    return true;
  }
  function raceCardBlob(){
    const canvas=byId("raceShareCanvas");
    return new Promise((resolve,reject)=>{
      if(!canvas){reject(new Error("Race card preview is unavailable."));return;}
      try{canvas.toBlob(blob=>blob?resolve(blob):reject(new Error("The race card could not be exported.")),"image/png");}
      catch(error){reject(error);}
    });
  }
  async function downloadShareCard() {
    const status=byId("raceShareStatus"),button=byId("raceDownloadCard");
    try{
      if(!await renderShareCard())return;
      if(button)button.disabled=true;
      const blob=await raceCardBlob(),url=URL.createObjectURL(blob),link=document.createElement("a");
      link.href=url;link.download="minecraft-discord-race-"+new Date().toISOString().slice(0,10)+".png";
      document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);
      if(status)status.textContent="Race card downloaded successfully.";
    }catch(error){
      console.warn("Race card image export failed.",error);
      if(status)status.textContent="The card could not be exported. An image host may be blocking canvas access.";
    }finally{if(button)button.disabled=false;}
  }
  async function shareShareCard(){
    const status=byId("raceShareStatus"),button=byId("raceShareImage");
    try{
      if(!await renderShareCard())return;
      const blob=await raceCardBlob(),file=new File([blob],"minecraft-discord-race.png",{type:"image/png"});
      if(typeof navigator.share==="function"&&(!navigator.canShare||navigator.canShare({files:[file]}))){
        await navigator.share({files:[file],title:"Minecraft vs. Marvel Rivals race",text:"The latest Minecraft Discord member race."});
        if(status)status.textContent="Race card shared.";
      }else{
        if(status)status.textContent="Image sharing is not available here. Download the PNG instead.";
      }
    }catch(error){
      if(error?.name==="AbortError"){if(status)status.textContent="Sharing cancelled.";return;}
      console.warn("Race card sharing failed.",error);
      if(status)status.textContent="Could not share the image on this device. Try downloading it instead.";
    }finally{if(button)button.disabled=false;}
  }
  function openRaceShareDialog(){
    const dialog=byId("raceShareDialog"),status=byId("raceShareStatus");
    if(!dialog)return;
    if(!dialog.open)dialog.showModal();
    if(status)status.textContent="Preparing your live race card…";
    renderShareCard().then(ready=>{
      const download=byId("raceDownloadCard"),share=byId("raceShareImage");
      if(download)download.disabled=!ready;
      if(share)share.disabled=!ready;
    }).catch(error=>{
      console.warn("Race card preview failed.",error);
      if(status)status.textContent="The preview could not be generated. Please try again.";
    });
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
    const data=await getJson("./data/data.json","no-cache");
    if(!applyPayload(data,"saved site history"))throw new Error("The saved statistics file contains no usable member count.");
    return data;
  }
  async function refreshRaceData(force) {
    if(refreshPromise)return refreshPromise;
    refreshPromise=(async()=>{
      const status=byId("racePageStatus"),button=byId("raceRefreshButton");
      if(button)button.disabled=true;
      if(force&&status)status.textContent="Checking for the latest community counts…";
      let invitePromise = null;
      try{
        if(!lastPayload){try{await loadSaved();}catch(error){if(status)status.textContent="Saved history unavailable; checking live API…";}}
        const base=String(window.DISCORD_STATS_API||"").trim().replace(/\/+$/,"");
        if(!base.startsWith("https://"))throw new Error("The statistics API is not configured.");
        invitePromise=loadMinecraftInvite().catch(error=>{console.warn("Minecraft invite details unavailable.",error);return null;});
        const live=await getJson(base+"/stats?cache="+Date.now());
        if(!applyPayload(live,"live API"))throw new Error("The live API returned no usable member history.");
        await invitePromise;
        if(status)status.textContent="Live Minecraft statistics connected · "+new Date().toLocaleTimeString();
      }catch(error){
        if(!lastPayload){try{await loadSaved();if(status)status.textContent="Showing saved Minecraft history · live API unavailable.";}catch(savedError){if(status)status.textContent="Unable to load live or saved Minecraft member counts.";}}
        else if(status)status.textContent="Showing last available Minecraft reading · live API unavailable.";
        try{const inviteCount=await (invitePromise||loadMinecraftInvite());if(inviteCount){ourMembers=inviteCount;ourUpdatedAt=Date.now();window.dispatchEvent(new CustomEvent("discord-member-count-updated",{detail:{members:inviteCount,updatedAt:new Date().toISOString()}}));addSample();updateProgress();if(status)status.textContent="Showing live Discord invite count · statistics API unavailable.";}}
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
  async function copyRaceLink(event) {
    const button=event?.currentTarget||byId("raceShareButton"),url=window.location.href.split("#")[0];
    try{if(navigator.clipboard&&navigator.clipboard.writeText)await navigator.clipboard.writeText(url);else{const field=document.createElement("textarea");field.value=url;field.style.position="fixed";field.style.opacity="0";document.body.append(field);field.select();const copied=document.execCommand("copy");field.remove();if(!copied)throw new Error("Copy unavailable");}button.textContent="Link copied!";}
    catch{button.textContent="Select the page URL to share";}
    setTimeout(()=>{button.textContent="Copy race link";},2200);
  }
  function openEmbedSetup() {
    const panel=byId("raceEmbedSetup");
    const dialog=panel?.querySelector(".race-embed-dialog");
    if(!panel||!dialog)return;
    panel.hidden=false;
    document.body.classList.add("race-embed-open");
    dialog.focus();
    const closeOnEscape=event=>{
      if(event.key==="Escape"){
        closeEmbedSetup();
        document.removeEventListener("keydown",closeOnEscape);
      }
    };
    document.addEventListener("keydown",closeOnEscape);
    panel._closeOnEscape=closeOnEscape;
  }
  function closeEmbedSetup() {
    const panel=byId("raceEmbedSetup");
    if(!panel)return;
    panel.hidden=true;
    document.body.classList.remove("race-embed-open");
    if(panel._closeOnEscape)document.removeEventListener("keydown",panel._closeOnEscape);
    byId("raceEmbedSetupButton")?.focus();
  }
  function init() {
    loadMarvelPageIcon();
    setWeather();
    weatherTimer=setInterval(setWeather,12*60*1000);
    byId("rivalryCreeper")?.addEventListener("click",triggerSecretInteraction);
    byId("raceShareButton")?.addEventListener("click",copyRaceLink);\n    byId("raceCopyLinkButton")?.addEventListener("click",copyRaceLink);
    byId("raceEmbedSetupButton")?.addEventListener("click",openEmbedSetup);
    if(window.location.hash==="#discord-setup")openEmbedSetup();
    byId("raceEmbedSetup")?.querySelectorAll("[data-close-embed-setup]").forEach(button=>button.addEventListener("click",closeEmbedSetup));
    byId("raceRefreshButton")?.addEventListener("click",()=>refreshRaceData(true));
    byId("raceShareCardButton")?.addEventListener("click",openRaceShareDialog);\n    byId("raceDownloadCard")?.addEventListener("click",downloadShareCard);\n    byId("raceShareImage")?.addEventListener("click",shareShareCard);\n    byId("raceShareDialog")?.addEventListener("click",event=>{if(event.target===byId("raceShareDialog"))byId("raceShareDialog").close();});\n    byId("raceShareDialog")?.querySelector("[data-close-race-share]")?.addEventListener("click",()=>byId("raceShareDialog").close());
    byId("raceSoundButton")?.addEventListener("click",event=>{
      soundEnabled=!soundEnabled;event.currentTarget.setAttribute("aria-pressed",String(soundEnabled));
      event.currentTarget.textContent=soundEnabled?"♫ Victory sound: on":"♫ Victory sound: off";
      if(soundEnabled)playVictorySound();
    });
    window.addEventListener("discord-rival-count-updated",event=>{
      const count=Number(event.detail&&event.detail.members);
      if(Number.isFinite(count)&&count>0){rivalMembers=count;rivalUpdatedAt=Number(event.detail.updatedAt)||Date.now();addSample();updateProgress();updateAchievements();renderForecast();}
    });
    renderRecords();renderFeed();drawChart();renderForecast();updateDayNight();updateMoonPhase();updateAchievements();
    refreshRaceData(true);
    setInterval(()=>{if(!document.hidden)refreshRaceData(false)},REFRESH_INTERVAL);
    document.addEventListener("visibilitychange",()=>{if(!document.hidden)refreshRaceData(false)});
    setInterval(updateDayNight,60000);
    setInterval(updateMoonPhase,60*60*1000);
    setInterval(updateSnowCover,60000);
    mobTimer=setTimeout(showAmbientMob,35000);
    shootingStarTimer=setTimeout(scheduleShootingStar,9000);
    window.addEventListener("resize",drawChart);
  }
  window.refreshRaceData=refreshRaceData;
  document.addEventListener("DOMContentLoaded",init,{once:true});
})();