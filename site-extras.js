(()=>{
"use strict";
const $=id=>document.getElementById(id),fmt=n=>Number(n||0).toLocaleString("en-GB"),date=v=>{const d=new Date(v);return Number.isNaN(d.getTime())?null:d},safe=(fn,fallback)=>{try{return fn()}catch{return fallback}},store={get:(k,f)=>safe(()=>JSON.parse(localStorage.getItem(k)||"null"),f),set:(k,v)=>safe(()=>localStorage.setItem(k,JSON.stringify(v)),null)};
const LAST_VISIT=Number(store.get("minecraft-changelogs-last-visit",0));let visitMarked=false;let remoteChangelogs=null;let remoteChangelogsLoading=false;
const MILESTONES=[1000,2500,5000,10000,25000,50000,100000,250000,500000,750000,1000000,1500000,2000000,3000000,4000000,5000000,6000000];
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function addStyleLink(){if(!$("siteExtrasStyle")){const l=document.createElement("link");l.id="siteExtrasStyle";l.rel="stylesheet";l.href="./site-extras.css";document.head.append(l)}}
function buildSearch(){
 if($("globalSearchDialog"))return;
 const b=document.createElement("button");b.id="globalSearchOpen";b.type="button";b.className="site-search-trigger";b.textContent="⌕ Search site";b.setAttribute("aria-keyshortcuts","Control+K");(document.querySelector(".header-actions")||document.querySelector(".source-links")||document.querySelector(".page-actions"))?.append(b);
 const d=document.createElement("dialog");d.id="globalSearchDialog";d.className="site-search-dialog";d.innerHTML='<form method="dialog" class="site-search-box"><div class="site-search-head"><label for="globalSearchInput">Search the realm</label><button value="close" aria-label="Close search">✕</button></div><input id="globalSearchInput" type="search" placeholder="Search analytics, releases, snapshots…" autocomplete="off"><p class="site-search-hint">Press Ctrl + K to open · Esc to close</p><div id="globalSearchResults" class="site-search-results" role="listbox"></div></form>';document.body.append(d);
 b.addEventListener("click",()=>{d.showModal();$("globalSearchInput").focus()});
 $("globalSearchInput").addEventListener("input",()=>searchAll($("globalSearchInput").value));
 document.addEventListener("keydown",e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==="k"){e.preventDefault();if(!d.open)d.showModal();$("globalSearchInput").focus()}});
}
function searchAll(q){
 const out=$("globalSearchResults");if(!out)return;out.replaceChildren();q=q.trim().toLowerCase();if(!q){out.textContent="Start typing to search dashboard sections and Minecraft updates.";return}
 const items=[];
 document.querySelectorAll("main section[id],main article.panel").forEach(el=>{const title=el.querySelector("h2,h3")?.textContent?.trim()||el.id;if((title+" "+el.textContent).toLowerCase().includes(q))items.push({title,desc:el.textContent.trim().replace(/\s+/g," ").slice(0,125),url:location.pathname.includes("changelogs")?"./index.html#"+(el.id||"overview"):"#"+(el.id||"overview")})});
 document.querySelectorAll(".changelog-card").forEach(el=>{const title=el.querySelector("summary")?.textContent?.trim()||"Minecraft update";if((title+" "+el.textContent).toLowerCase().includes(q))items.push({title,desc:el.textContent.trim().replace(/\s+/g," ").slice(0,125),url:"#"+el.id})});
 if(!document.querySelector(".changelog-card")&&!remoteChangelogs&&!remoteChangelogsLoading&&window.DISCORD_STATS_API){remoteChangelogsLoading=true;fetch(String(window.DISCORD_STATS_API).replace(/\/$/,"")+"/changelogs",{cache:"no-store"}).then(r=>r.ok?r.json():null).then(data=>{remoteChangelogs=Array.isArray(data?.articles)?data.articles:[]}).catch(()=>{remoteChangelogs=[]}).finally(()=>{remoteChangelogsLoading=false;if($("globalSearchInput")?.value.trim())searchAll($("globalSearchInput").value)})}if(Array.isArray(remoteChangelogs)){remoteChangelogs.forEach(article=>{const title=String(article.title||"Minecraft update"),desc=String(article.summary||article.body||"").replace(/<[^>]*>/g," ").replace(/\s+/g," ").slice(0,125),hay=(title+" "+desc+" "+String(article.body||"").replace(/<[^>]*>/g," ")).toLowerCase();if(hay.includes(q))items.push({title,desc,url:"./changelogs.html#changelog-"+String(article.id??"").replace(/[^a-zA-Z0-9_-]/g,"-")})})}items.slice(0,18).forEach(item=>{const a=document.createElement("a");a.className="site-search-result";a.href=item.url;const strong=document.createElement("strong"),small=document.createElement("small");strong.textContent=item.title;small.textContent=item.desc;a.append(strong,small);a.addEventListener("click",()=>{if($("globalSearchDialog")?.open)$("globalSearchDialog").close();if(item.url.startsWith("#")){const target=$(item.url.slice(1));if(target?.classList.contains("changelog-card")){target.open=true;target.scrollIntoView({behavior:"smooth",block:"start"})}}});out.append(a)});
 if(!items.length)out.textContent="No matching sections or updates found.";
}
function buildDashboard(){
 if(!$("stats")&&!document.querySelector(".stats"))return;
 if($("siteExtras"))return;
 const root=document.createElement("section");root.id="siteExtras";root.className="site-extras";
 root.innerHTML='<div class="insights-heading"><div><p class="eyebrow">Realm intelligence</p><h2>Community insights</h2><p>Clear summaries built from live statistics and the saved collection history.</p></div><span class="site-extra-note" id="extrasFreshness">Loading saved history…</span></div><div class="site-extra-grid"><article class="panel"><div class="panel-head"><div><h2>Collection health</h2><p>How complete the five-minute snapshot history is.</p></div><strong id="qualityScore" class="quality-score">—</strong></div><div class="quality-track"><span id="qualityFill"></span></div><p id="qualityDetail" class="site-muted">Checking stored readings…</p></article><article class="panel"><div class="panel-head"><div><h2>Community records</h2><p>Highest and lowest values in the available history.</p></div></div><div id="communityRecords" class="site-record-list"></div></article><article class="panel"><div class="panel-head"><div><h2>Growth outlook</h2><p>Simple estimates from observed seven- and 30-day change.</p></div></div><div id="growthForecast" class="site-record-list"></div><p class="site-muted">Estimates are shown only when enough historical readings exist.</p></article><article class="panel"><div class="panel-head"><div><h2>Milestone history</h2><p>Milestones reconstructed from all available snapshots.</p></div></div><div id="milestoneHistory" class="site-record-list"></div></article></div><div class="site-extra-grid"><article class="panel"><div class="panel-head"><div><h2>Weekly realm report</h2><p>Summary of the latest seven days compared with the previous week.</p></div><button id="weeklyReportDownload" type="button" class="site-tool-button">Download report</button></div><div id="weeklyReport" class="site-record-list"></div></article><article class="panel"><div class="panel-head"><div><h2>Share community snapshot</h2><p>Create an image using the latest available member and online counts.</p></div></div><div id="sharePreview" class="share-preview">Loading saved statistics…</div><button id="shareCardButton" type="button" class="site-tool-button" disabled>Generate share image</button></article></div><article class="panel"><div class="panel-head"><div><h2>History notes</h2><p>Optional notes saved only in this browser.</p></div></div><form id="annotationForm" class="site-annotation-form"><label>Date<input id="annotationDate" type="date" required></label><label>Note<input id="annotationText" maxlength="120" placeholder="Community event or milestone…" required></label><button type="submit" class="site-tool-button">Save note</button></form><div id="annotationList" class="site-record-list"></div></article>';
 document.querySelector(".stats").insertAdjacentElement("afterend",root);
 $("annotationDate").value=new Date().toISOString().slice(0,10);
 $("weeklyReportDownload").addEventListener("click",downloadWeeklyReport);
 $("shareCardButton").addEventListener("click",makeShareCard);
 $("annotationForm").addEventListener("submit",event=>{event.preventDefault();const day=$("annotationDate").value,label=$("annotationText").value.trim();if(!day||!label)return;const notes=store.get("minecraft-stats-annotations",[]);notes.push({date:day,label});store.set("minecraft-stats-annotations",notes.slice(-100));$("annotationText").value="";renderAnnotations()});
 renderAnnotations();
}
function historyFrom(source){
 if(Array.isArray(source))return source;
 if(!source||typeof source!=="object")return [];
 return [source.history,source.data?.history,source.result?.history,source.stats?.history,source.data,source.result].find(Array.isArray)||[];
}
function normaliseInsightPoint(point){
 const stamp=point?.time??point?.timestamp??point?.date??point?.createdAt;
 const time=new Date(stamp),members=Number(String(point?.members??point?.memberCount??point?.member_count??"").replaceAll(",","")),online=Number(String(point?.online??point?.onlineCount??point?.presenceCount??point?.online_count??0).replaceAll(",",""));
 if(!Number.isFinite(time.getTime())||!Number.isFinite(members))return null;
 return {time,members,online:Number.isFinite(online)?online:0};
}
function mergeInsightRows(...sources){
 const map=new Map();
 sources.flatMap(historyFrom).forEach(raw=>{const point=normaliseInsightPoint(raw);if(!point)return;const key=point.time.getTime(),old=map.get(key);if(!old||(point.online>0&&old.online===0))map.set(key,point)});
 return [...map.values()].sort((a,b)=>a.time-b.time);
}
let savedSnapshotRows=[],currentRows=[],currentReport=null,shareCardUrl=null,insightsChart=null;
function addInsightRow(host,label,value,note=""){
 if(!host)return;const row=document.createElement("div");row.className="site-record";const name=document.createElement("span"),strong=document.createElement("strong"),small=document.createElement("small");name.textContent=label;strong.textContent=value;row.append(name,strong);if(note){small.textContent=note;row.append(small)}host.append(row);
}
function renderAnnotations(){
 const host=$("annotationList");if(!host)return;host.replaceChildren();const notes=store.get("minecraft-stats-annotations",[]).slice().sort((a,b)=>b.date.localeCompare(a.date));
 if(!notes.length){addInsightRow(host,"No notes saved","—","Notes are private to this browser.");return}
 notes.slice(0,12).forEach((note,index)=>{const row=document.createElement("div");row.className="site-record";const label=document.createElement("span"),value=document.createElement("strong"),remove=document.createElement("button");label.textContent=note.label;value.textContent=new Date(note.date+"T12:00:00").toLocaleDateString("en-GB");remove.type="button";remove.className="site-remove-note";remove.textContent="Remove";remove.setAttribute("aria-label","Remove note: "+note.label);remove.addEventListener("click",()=>{const all=store.get("minecraft-stats-annotations",[]);all.splice(all.findIndex(x=>x.date===note.date&&x.label===note.label),1);store.set("minecraft-stats-annotations",all);renderAnnotations()});row.append(label,value,remove);host.append(row)});
}
function reportFor(rows){
 const latest=rows.at(-1);if(!latest)return null;const weekStart=latest.time.getTime()-7*86400000,priorStart=weekStart-7*86400000,week=rows.filter(p=>p.time.getTime()>=weekStart),prior=rows.filter(p=>p.time.getTime()>=priorStart&&p.time.getTime()<weekStart);
 const change=list=>list.length>1?list.at(-1).members-list[0].members:null,online=week.map(p=>p.online);
 return {latest,week,prior,weekChange:change(week),priorChange:change(prior),peak:week.length?Math.max(...online):null,low:week.length?Math.min(...online):null,average:online.length?online.reduce((a,b)=>a+b,0)/online.length:null};
}
function renderInsights(rows){
 currentRows=rows;currentReport=reportFor(rows);
 const freshness=$("extrasFreshness"),quality=$("qualityScore"),fill=$("qualityFill"),detail=$("qualityDetail"),records=$("communityRecords"),forecast=$("growthForecast"),milestones=$("milestoneHistory"),weekly=$("weeklyReport"),preview=$("sharePreview"),button=$("shareCardButton");
 if(!rows.length){if(freshness)freshness.textContent="No saved history found";if(preview)preview.textContent="No saved readings are available yet.";if(button)button.disabled=true;return}
 const latest=rows.at(-1),first=rows[0],expected=Math.max(1,Math.floor((latest.time-first.time)/300000)+1),coverage=Math.min(100,rows.length/expected*100),apiLive=$("apiStatus")?.textContent==="Live API";
 if(freshness)freshness.textContent=(apiLive?"Live API + saved history":"Saved history"+(navigator.onLine?" · checking live API":" · offline"))+" · "+rows.length.toLocaleString("en-GB")+" readings";
 if(quality)quality.textContent=Math.round(coverage)+"%";if(fill)fill.style.width=coverage+"%";
 if(detail)detail.textContent=rows.length.toLocaleString("en-GB")+" readings from "+first.time.toLocaleDateString("en-GB")+" to "+latest.time.toLocaleString("en-GB")+". "+(expected-rows.length>0?(expected-rows.length).toLocaleString("en-GB")+" estimated collection gaps.":"No estimated gaps.");
 if(records){records.replaceChildren();const maxMembers=rows.reduce((a,p)=>p.members>a.members?p:a,rows[0]),maxOnline=rows.reduce((a,p)=>p.online>a.online?p:a,rows[0]),minOnline=rows.reduce((a,p)=>p.online<a.online?p:a,rows[0]);addInsightRow(records,"Latest members",fmt(latest.members),latest.time.toLocaleString("en-GB"));addInsightRow(records,"Highest member count",fmt(maxMembers.members),maxMembers.time.toLocaleDateString("en-GB"));addInsightRow(records,"Online peak",fmt(maxOnline.online),maxOnline.time.toLocaleString("en-GB"));addInsightRow(records,"Online low",fmt(minOnline.online),minOnline.time.toLocaleString("en-GB"))}
 if(forecast){forecast.replaceChildren();const deltaAt=days=>{const target=latest.time.getTime()-days*86400000;let base=null;for(const p of rows){if(p.time.getTime()<=target)base=p;else break}return base?latest.members-base.members:null};const d7=deltaAt(7),d30=deltaAt(30);addInsightRow(forecast,"Latest member count",fmt(latest.members));addInsightRow(forecast,"7-day net change",d7===null?"Not enough history":(d7>0?"+":"")+fmt(d7));addInsightRow(forecast,"30-day net change",d30===null?"Not enough history":(d30>0?"+":"")+fmt(d30));if(d7!==null&&d30!==null&&d7>0&&d30>0){addInsightRow(forecast,"30-day pace estimate",fmt(Math.round(d30/30*30))+" members","A simple repeat of the last 30-day rate; not a prediction.")}else addInsightRow(forecast,"Outlook","Not projected","A positive, measurable growth trend is not yet available.")}
 if(milestones){milestones.replaceChildren();const targets=[1000,2500,5000,10000,25000,50000,100000,250000,500000,750000,1000000,1500000,2000000,3000000,4000000,5000000,6000000],crossed=[];for(let i=0;i<rows.length;i++)for(const target of targets)if(rows[i].members>=target&&(!i||rows[i-1].members<target))crossed.push({target,point:rows[i]});crossed.slice(-8).reverse().forEach(item=>addInsightRow(milestones,fmt(item.target)+" members",item.point.time.toLocaleDateString("en-GB"),"First observed at "+fmt(item.point.members)+" members"));if(!crossed.length)addInsightRow(milestones,"No thresholds crossed yet","—","Milestones will appear as the saved history reaches them.")}
 if(weekly){weekly.replaceChildren();const r=currentReport;addInsightRow(weekly,"Last 7 days",r.weekChange===null?"Insufficient data":(r.weekChange>0?"+":"")+fmt(r.weekChange),"Net member change");addInsightRow(weekly,"Previous 7 days",r.priorChange===null?"Insufficient data":(r.priorChange>0?"+":"")+fmt(r.priorChange),"Comparison period");addInsightRow(weekly,"Average online",r.average===null?"—":fmt(Math.round(r.average)));addInsightRow(weekly,"Weekly online peak",r.peak===null?"—":fmt(r.peak));}
 if(preview&&preview.textContent.includes("Loading"))preview.textContent=fmt(latest.members)+" MEMBERS  ·  "+fmt(latest.online)+" ONLINE  ·  "+latest.time.toLocaleString("en-GB");
 if(button)button.disabled=false;
 if(window.Chart&&$("periodOverlayChart")){const byDay=new Map();rows.forEach(p=>byDay.set(p.time.toISOString().slice(0,10),p));const days=[...byDay.entries()].slice(-14);const labels=days.map(([day])=>new Date(day+"T12:00:00").toLocaleDateString("en-GB",{weekday:"short",day:"numeric"}));if(insightsChart)insightsChart.destroy();const canvas=$("periodOverlayChart");if(canvas){canvas.remove();} }
}
function downloadWeeklyReport(){
 if(!currentReport)return;const r=currentReport,change=n=>n===null?"Insufficient data":(n>0?"+":"")+fmt(n);
 const lines=["Minecraft Discord Stats — Weekly realm report","Generated: "+new Date().toLocaleString("en-GB"),"Latest reading: "+r.latest.time.toLocaleString("en-GB"),"Members: "+fmt(r.latest.members),"Online: "+fmt(r.latest.online),"Last seven days: "+change(r.weekChange),"Previous seven days: "+change(r.priorChange),"Average online: "+(r.average===null?"No data":fmt(Math.round(r.average))),"Online peak: "+(r.peak===null?"No data":fmt(r.peak)),"Online low: "+(r.low===null?"No data":fmt(r.low)),"Readings used: "+r.week.length,"Source: merged live API and committed history snapshot."];
 const url=URL.createObjectURL(new Blob([lines.join("\n")],{type:"text/plain;charset=utf-8"})),a=document.createElement("a");a.href=url;a.download="minecraft-weekly-realm-report.txt";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function makeShareCard(){
 const latest=currentRows.at(-1),preview=$("sharePreview");if(!latest){if(preview)preview.textContent="No saved or live readings are available.";return}
 try{const canvas=document.createElement("canvas");canvas.width=1200;canvas.height=630;const ctx=canvas.getContext("2d");if(!ctx)throw new Error("Canvas is unavailable in this browser.");const gradient=ctx.createLinearGradient(0,0,1200,630);gradient.addColorStop(0,"#14271b");gradient.addColorStop(1,"#304b36");ctx.fillStyle=gradient;ctx.fillRect(0,0,1200,630);ctx.strokeStyle="#8bcf5c";ctx.lineWidth=12;ctx.strokeRect(24,24,1152,582);ctx.fillStyle="#c9ed9b";ctx.font="bold 28px sans-serif";ctx.fillText("MINECRAFT COMMUNITY PULSE",72,105);ctx.fillStyle="#fff";ctx.font="bold 76px sans-serif";ctx.fillText(fmt(latest.members)+" MEMBERS",72,235);ctx.fillStyle="#a8f0c5";ctx.font="bold 44px sans-serif";ctx.fillText(fmt(latest.online)+" ONLINE",76,320);ctx.fillStyle="#e8f0df";ctx.font="26px sans-serif";const growth=currentReport?.weekChange;ctx.fillText("7-day change: "+(growth===null||growth===undefined?"—":(growth>0?"+":"")+fmt(growth)),76,410);ctx.fillStyle="#bdcdbb";ctx.font="20px sans-serif";ctx.fillText("Reading: "+latest.time.toLocaleString("en-GB"),76,530);ctx.fillText("statsdiscordmc.io · Community statistics",76,568);const url=canvas.toDataURL("image/png"),a=document.createElement("a");a.href=url;a.download="minecraft-community-pulse.png";a.click();if(preview){preview.replaceChildren();const img=document.createElement("img");img.src=url;img.alt="Minecraft community statistics share card";img.className="share-card-preview-image";preview.append(img)}}
 catch(error){if(preview)preview.textContent="Could not create image: "+error.message;console.error(error)}
}
async function loadSavedSnapshot(){
 for(const path of ["./data/data.json","./data.json"]){try{const response=await fetch(path+"?snapshot="+Date.now(),{cache:"no-store"});if(!response.ok)continue;const data=await response.json(),rows=mergeInsightRows(data);if(rows.length){savedSnapshotRows=rows;renderInsights(mergeInsightRows(savedSnapshotRows,window.__discordStatsPayload||{}));return}}catch(error){console.warn("Saved statistics snapshot could not be loaded:",error)}}
 const preview=$("sharePreview");if(preview&&!currentRows.length)preview.textContent="Saved history could not be loaded. The live API will still be checked.";
}
function updateInsights(payload){
 const rows=mergeInsightRows(savedSnapshotRows,payload);if(rows.length)renderInsights(rows);
 document.querySelector(".analytics-page main")?.setAttribute("aria-busy","false");
}

function buildChangelogExtras(){
 const list=$("changelogList");if(!list)return;
 const articles=[...list.querySelectorAll(".changelog-card")];if(!articles.length)return;
 let panel=$("releaseTimeline");if(!panel){panel=document.createElement("section");panel.id="releaseTimeline";panel.className="panel release-timeline";panel.innerHTML='<div class="panel-head"><div><h2>Release timeline</h2><p>Browse the latest collected Java, Bedrock and snapshot updates.</p></div><span id="newReleaseCount" class="metric-pill"></span></div><div id="releaseTimelineItems" class="release-timeline-items"></div>';const toolbar=document.querySelector(".changelog-toolbar");(toolbar||list).insertAdjacentElement("afterend",panel)}
 const timeline=$("releaseTimelineItems");timeline.replaceChildren();const savedAt=LAST_VISIT;const sorted=articles.slice().sort((a,b)=>{const ta=date(a.querySelector("time")?.dateTime||a.dataset.date||"")?.getTime()||0,tb=date(b.querySelector("time")?.dateTime||b.dataset.date||"")?.getTime()||0;return tb-ta});const fresh=articles.filter(a=>{const t=date(a.querySelector("time")?.dateTime||a.dataset.date||"")?.getTime();return t&&t>savedAt});$("newReleaseCount").textContent=!savedAt?"First visit":fresh.length?fresh.length+" new":"Up to date";
 sorted.slice(0,14).forEach(el=>{const a=document.createElement("a");a.className="release-timeline-item";a.href="#"+el.id;const title=el.querySelector("summary")?.textContent?.trim()||"Minecraft update",time=el.querySelector("time")?.textContent?.trim()||"";const strong=document.createElement("strong"),small=document.createElement("small");strong.textContent=title;small.textContent=time+(fresh.includes(el)?" · New since last visit":"");a.append(strong,small);a.addEventListener("click",()=>{el.open=true;setTimeout(()=>el.scrollIntoView({behavior:"smooth",block:"start"}),0)});timeline.append(a)});
 if(!visitMarked){store.set("minecraft-changelogs-last-visit",Date.now());visitMarked=true;}
 articles.forEach(el=>{const summary=el.querySelector("summary");if(summary&&!summary.querySelector(".article-link-copy")){const b=document.createElement("button");b.type="button";b.className="article-link-copy";b.textContent="↗ Share";b.setAttribute("aria-label","Copy link to "+(summary.textContent||"this update"));b.addEventListener("click",async e=>{e.preventDefault();e.stopPropagation();const url=location.origin+location.pathname+"#"+el.id;try{await navigator.clipboard.writeText(url);b.textContent="Copied"}catch{b.textContent="Select URL in address bar"}setTimeout(()=>b.textContent="↗ Share",1800)});summary.append(b)}})
}
function highlightSearchMatches(){
 const q=$("changelogSearch")?.value?.trim();if(!q)return;
 const terms=q.split(/\s+/).filter(x=>x.length>1).slice(0,5);document.querySelectorAll(".changelog-card[open] .changelog-body").forEach(body=>{body.querySelectorAll("mark.site-search-mark").forEach(m=>m.replaceWith(document.createTextNode(m.textContent)));if(!terms.length)return;const walker=document.createTreeWalker(body,NodeFilter.SHOW_TEXT);const nodes=[];while(walker.nextNode())if(terms.some(t=>walker.currentNode.nodeValue.toLowerCase().includes(t.toLowerCase())))nodes.push(walker.currentNode);nodes.slice(0,100).forEach(node=>{const text=node.nodeValue,lower=text.toLowerCase();let parts=[],pos=0;while(pos<text.length){let ix=-1,term="";terms.forEach(t=>{const n=lower.indexOf(t.toLowerCase(),pos);if(n>=0&&(ix<0||n<ix)){ix=n;term=t}});if(ix<0){parts.push(document.createTextNode(text.slice(pos)));break}if(ix>pos)parts.push(document.createTextNode(text.slice(pos,ix)));const mark=document.createElement("mark");mark.className="site-search-mark";mark.textContent=text.slice(ix,ix+term.length);parts.push(mark);pos=ix+term.length}node.replaceWith(...parts)})})
}
function observeChangelogs(){if(!$("changelogList")||window.__siteExtrasChangelogObserver)return;window.__siteExtrasChangelogObserver=new MutationObserver(()=>{buildChangelogExtras();highlightSearchMatches()});window.__siteExtrasChangelogObserver.observe($("changelogList"),{childList:true,subtree:true});buildChangelogExtras()}
function init(){
 addStyleLink();buildSearch();buildDashboard();observeChangelogs();
 const main=document.querySelector(".analytics-page main");
 if(main){main.setAttribute("aria-busy","true");const skip=document.createElement("a");skip.className="site-skip-link";skip.href="#overview";skip.textContent="Skip to main content";document.body.prepend(skip)}
 document.querySelectorAll("canvas").forEach(c=>{if(!c.hasAttribute("aria-label"))c.setAttribute("aria-label",(c.closest(".panel")?.querySelector("h2")?.textContent||"Statistics")+" chart")});
 window.updateSiteExtras=updateInsights;
 window.addEventListener("discord-stats-updated",event=>updateInsights(event.detail));
 window.addEventListener("discord-stats-load-failed",()=>{if(currentRows.length){const f=$("extrasFreshness");if(f)f.textContent="Saved history · live API unavailable";}});
 loadSavedSnapshot();
 if(window.__discordStatsPayload)updateInsights(window.__discordStatsPayload);
 $("changelogSearch")?.addEventListener("input",()=>setTimeout(highlightSearchMatches,0));
 document.addEventListener("keydown",e=>{if(e.key==="/"&&!/input|textarea|select/i.test(document.activeElement?.tagName||"")){e.preventDefault();if($("globalSearchDialog")&&!$("globalSearchDialog").open)$("globalSearchDialog").showModal();$("globalSearchInput")?.focus()}});
}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init,{once:true});else init();
})();