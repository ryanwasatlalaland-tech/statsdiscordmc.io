(()=>{
"use strict";
const $=id=>document.getElementById(id),fmt=n=>Number(n||0).toLocaleString("en-GB"),date=v=>{const d=new Date(v);return Number.isNaN(d.getTime())?null:d},safe=(fn,fallback)=>{try{return fn()}catch{return fallback}},store={get:(k,f)=>safe(()=>JSON.parse(localStorage.getItem(k)||"null"),f),set:(k,v)=>safe(()=>localStorage.setItem(k,JSON.stringify(v)),null)};
const LAST_VISIT=Number(store.get("minecraft-changelogs-last-visit",0));let visitMarked=false;let remoteChangelogs=null;let remoteChangelogsLoading=false;let lastDashboardSignature="";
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
 root.innerHTML='<div class="insights-heading"><div><p class="eyebrow">Realm intelligence</p><h2>Records, forecasts & tools</h2><p>Long-range estimates and locally saved planning tools, built from the existing history.</p></div><span class="site-extra-note" id="extrasFreshness">Waiting for history…</span></div><div class="site-extra-grid"><article class="panel"><div class="panel-head"><div><h2>Data quality</h2><p>Estimated collection coverage from the five-minute schedule.</p></div><strong id="qualityScore" class="quality-score">—</strong></div><div class="quality-track"><span id="qualityFill"></span></div><p id="qualityDetail" class="site-muted">Waiting for readings.</p></article><article class="panel"><div class="panel-head"><div><h2>Community records</h2><p>Best readings found in the stored history.</p></div></div><div id="communityRecords" class="site-record-list"></div></article><article class="panel"><div class="panel-head"><div><h2>Growth forecast</h2><p>Scenario estimates based on recent seven- and 30-day growth.</p></div></div><div id="growthForecast" class="site-record-list"></div><small class="site-muted">Projections are estimates, not guarantees. Negative or insufficient growth is not extrapolated.</small></article><article class="panel"><div class="panel-head"><div><h2>Milestone history</h2><p>Milestones observed by this browser from now on.</p></div></div><div id="milestoneHistory" class="site-record-list"></div></article></div><div class="site-extra-grid site-extra-grid-wide"><article class="panel"><div class="panel-head"><div><h2>Compare the last two weeks</h2><p>Daily member totals aligned by weekday.</p></div></div><div class="chart-wrap"><canvas id="periodOverlayChart" aria-label="Comparison of daily member growth over two weeks"></canvas></div></article><article class="panel"><div class="panel-head"><div><h2>Weekly realm report</h2><p>Generate a summary from the latest seven days.</p></div><button id="weeklyReportDownload" type="button" class="site-tool-button">Download report</button></div><div id="weeklyReport" class="site-record-list"></div></article></div><div class="site-extra-grid site-extra-grid-wide"><article class="panel"><div class="panel-head"><div><h2>History annotations</h2><p>Save local notes for important community events.</p></div></div><form id="annotationForm" class="site-annotation-form"><label>Date<input id="annotationDate" type="date" required></label><label>Event or note<input id="annotationText" maxlength="120" placeholder="Community event, announcement…" required></label><button type="submit" class="site-tool-button">Add note</button></form><div id="annotationList" class="site-record-list"></div></article><article class="panel"><div class="panel-head"><div><h2>Share community snapshot</h2><p>Create a Minecraft-themed image from the latest readings.</p></div></div><div id="sharePreview" class="share-preview">Waiting for the latest statistics…</div><button id="shareCardButton" type="button" class="site-tool-button" disabled>Generate share card</button></article></div><article class="panel site-customiser"><div class="panel-head"><div><h2>Dashboard layout</h2><p>Choose which main sections are visible. Your choices stay in this browser.</p></div><button id="resetDashboardLayout" type="button" class="site-tool-button">Reset layout</button></div><div id="dashboardToggles" class="site-toggle-list"></div></article>';
 const target=document.querySelector(".stats");target.insertAdjacentElement("afterend",root);
 $("annotationDate").value=new Date().toISOString().slice(0,10);
 buildDashboardToggles();
 $("annotationForm").addEventListener("submit",e=>{e.preventDefault();const date=$("annotationDate").value,label=$("annotationText").value.trim();if(!date||!label)return;const items=store.get("minecraft-stats-annotations",[]);items.push({date,label,createdAt:Date.now()});store.set("minecraft-stats-annotations",items.slice(-100));$("annotationText").value="";renderAnnotations()});
 $("resetDashboardLayout").addEventListener("click",()=>{store.set("minecraft-stats-layout",{});applyDashboardLayout();});
 $("weeklyReportDownload").addEventListener("click",downloadWeeklyReport);
 $("shareCardButton").addEventListener("click",makeShareCard);
}
function buildDashboardToggles(){
 const sections=[["stats","Stat cards"],["members","Member growth"],["online","Online activity"],["activity","Activity insights"],["diagnostics","Diagnostics"],["history","Reading history"],["growthInsights","Growth insights"],["plusAnalytics","Advanced analytics"],["messageActivityPanel","Message activity"]];
 const host=$("dashboardToggles");if(!host)return;const available=sections.filter(([id])=>id==="stats"?document.querySelector(".stats"):$(id));if(host.childElementCount===available.length)return;host.replaceChildren();
 sections.forEach(([id,label])=>{const el=id==="stats"?document.querySelector(".stats"):$(id);if(!el)return;const item=document.createElement("div");item.className="site-toggle-item";const l=document.createElement("label"),c=document.createElement("input");c.type="checkbox";c.checked=true;c.dataset.panel=id;c.addEventListener("change",()=>{const prefs=store.get("minecraft-stats-layout",{});prefs[id]=c.checked;store.set("minecraft-stats-layout",prefs);applyDashboardLayout()});l.append(c,document.createTextNode(label));const controls=document.createElement("span");controls.className="site-order-controls";[["↑",-1,"Move "+label+" up"],["↓",1,"Move "+label+" down"]].forEach(([txt,dir,title])=>{const b=document.createElement("button");b.type="button";b.textContent=txt;b.title=title;b.setAttribute("aria-label",title);b.addEventListener("click",()=>movePanel(id,dir));controls.append(b)});item.append(l,controls);host.append(item)});
 applyDashboardLayout();
}
function movePanel(id,dir){const prefs=store.get("minecraft-stats-layout",{}),ids=[...document.querySelectorAll("#dashboardToggles input")].map(c=>c.dataset.panel),order=Array.isArray(prefs.order)?prefs.order.filter(x=>ids.includes(x)):ids.slice();ids.forEach(x=>{if(!order.includes(x))order.push(x)});const i=order.indexOf(id),j=i+dir;if(j<0||j>=order.length)return;[order[i],order[j]]=[order[j],order[i]];prefs.order=order;store.set("minecraft-stats-layout",prefs);applyDashboardLayout()}
function applyDashboardLayout(){const prefs=store.get("minecraft-stats-layout",{});Object.entries(prefs||{}).forEach(([id,show])=>{if(id==="order")return;const el=id==="stats"?document.querySelector(".stats"):$(id);if(el)el.classList.toggle("user-hidden",show===false)});document.querySelectorAll("#dashboardToggles input").forEach(c=>c.checked=prefs[c.dataset.panel]!==false);const main=document.querySelector(".analytics-page main");if(main){const nodes=[...document.querySelectorAll("#dashboardToggles input")].map(c=>c.dataset.panel==="stats"?document.querySelector(".stats"):$(c.dataset.panel)).filter(el=>el&&el.parentElement===main),slots=[...main.children].map((el,i)=>nodes.includes(el)?i:-1).filter(i=>i>=0),order=Array.isArray(prefs.order)?prefs.order:[];nodes.sort((a,b)=>{const ka=a.classList.contains("stats")?"stats":a.id,kb=b.classList.contains("stats")?"stats":b.id,ia=order.indexOf(ka),ib=order.indexOf(kb);return (ia<0?999:ia)-(ib<0?999:ib)});const children=[...main.children];slots.forEach((slot,i)=>children[slot]=nodes[i]);children.forEach(el=>main.append(el))}}
function addRow(host,label,value,note=""){const row=document.createElement("div");row.className="site-record";const a=document.createElement("span"),b=document.createElement("strong"),c=document.createElement("small");a.textContent=label;b.textContent=value;c.textContent=note;row.append(a,b);if(note)row.append(c);host.append(row)}
function dailyMap(rows){const m=new Map();rows.forEach(p=>{const k=p.time.toISOString().slice(0,10),old=m.get(k);if(!old||p.time>old.time)m.set(k,p)});return m}
function updateMilestones(rows){
 const history=store.get("minecraft-stats-milestone-history",[]);
 const seen=new Set(history.map(item=>Number(item.target)));
 // Reconstruct crossings from the stored snapshots, so milestones collected
 // before this browser first opened the dashboard are not lost.
 for(let i=0;i<rows.length;i++){
  const point=rows[i],previous=rows[i-1];
  MILESTONES.forEach(target=>{
   if(!seen.has(target)&&point.members>=target&&(!previous||previous.members<target)){
    history.push({target,date:point.time.toISOString(),members:point.members});
    seen.add(target);
   }
  });
 }
 history.sort((a,b)=>new Date(a.date)-new Date(b.date));
 store.set("minecraft-stats-milestone-history",history.slice(-100));
 store.set("minecraft-stats-last-members",rows.at(-1)?.members??null);
 const host=$("milestoneHistory");if(!host)return;host.replaceChildren();
 if(!history.length){addRow(host,"No milestones recorded yet","—","Milestones will appear when stored readings reach a target.");return}
 history.slice().reverse().forEach(item=>addRow(host,fmt(item.target)+" members",date(item.date)?.toLocaleDateString("en-GB")||"Date unavailable","First observed at "+fmt(item.members)+" members"));
}
function makeReport(rows){
 const end=rows.at(-1);if(!end)return null;
 const startTime=end.time.getTime()-7*86400000,priorStart=startTime-7*86400000;
 const now=rows.filter(p=>p.time.getTime()>=startTime),before=rows.filter(p=>p.time.getTime()>=priorStart&&p.time.getTime()<startTime);
 const delta=a=>a.length>1?Math.round(a.at(-1).members-a[0].members):null;
 const peak=now.reduce((a,p)=>!a||p.online>a.online?p:a,null);
 const low=now.reduce((a,p)=>!a||p.online<a.online?p:a,null);
 const average=now.length?now.reduce((sum,p)=>sum+p.online,0)/now.length:null;
 return {latest:end,week:delta(now),previous:delta(before),peak,low,average,readings:now.length,first:now[0]||null};
}
let currentReport=null,currentRows=[],lastShareCardUrl=null;
function downloadWeeklyReport(){
 if(!currentReport){const host=$("weeklyReport");if(host){host.replaceChildren();addRow(host,"Report unavailable","—","Waiting for enough live or backup readings.");}return}
 const r=currentReport,fmtChange=n=>n===null?"Insufficient data":(n>0?"+":"")+fmt(n);
 const txt=[
  "Minecraft Discord Stats — Weekly realm report",
  "Generated: "+new Date().toLocaleString("en-GB"),
  "Reporting window: "+(r.first?r.first.time.toLocaleString("en-GB"):"Insufficient data")+" to "+r.latest.time.toLocaleString("en-GB"),
  "Latest members: "+fmt(r.latest.members),
  "Latest online: "+fmt(r.latest.online),
  "Last 7 days net change: "+fmtChange(r.week),
  "Previous 7 days net change: "+fmtChange(r.previous),
  "Change versus previous week: "+(r.week===null||r.previous===null?"Insufficient data":fmtChange(r.week-r.previous)),
  "Average online this week: "+(r.average===null?"No data":fmt(Math.round(r.average))),
  "Highest online this week: "+(r.peak?fmt(r.peak.online)+" on "+r.peak.time.toLocaleString("en-GB"):"No data"),
  "Lowest online this week: "+(r.low?fmt(r.low.online)+" on "+r.low.time.toLocaleString("en-GB"):"No data"),
  "Readings this week: "+r.readings,
  "Data source: configured Discord statistics API and available stored snapshots",
  "Figures are based on collected readings; missing collection intervals may affect comparisons."
 ].join("\n");
 downloadText("weekly-realm-report.txt",txt);
}
function makeShareCard(){
 const r=currentRows.at(-1),preview=$("sharePreview");
 if(!r){if(preview)preview.textContent="No statistics are available yet. Wait for the dashboard to load.";return}
 try{
  const c=document.createElement("canvas");c.width=1200;c.height=630;
  const x=c.getContext("2d");if(!x)throw new Error("Your browser could not create the share-card canvas.");
  const g=x.createLinearGradient(0,0,1200,630);g.addColorStop(0,"#14271b");g.addColorStop(1,"#263b32");
  x.fillStyle=g;x.fillRect(0,0,1200,630);x.strokeStyle="#75bd55";x.lineWidth=12;x.strokeRect(24,24,1152,582);
  x.fillStyle="#b9e68a";x.font="bold 26px sans-serif";x.fillText("MINECRAFT COMMUNITY PULSE",72,105);
  x.fillStyle="#f3f7e9";x.font="bold 66px sans-serif";x.fillText(fmt(r.members)+" MEMBERS",72,235);
  x.fillStyle="#9de6c0";x.font="bold 38px sans-serif";x.fillText(fmt(r.online)+" ONLINE NOW",76,310);
  const w=currentReport?.week;x.fillStyle="#e9f1d9";x.font="28px sans-serif";
  x.fillText("7-day growth: "+(w===null||w===undefined?"—":(w>0?"+":"")+fmt(w)),76,395);
  x.fillStyle="#a9bea9";x.font="20px sans-serif";x.fillText("Updated "+r.time.toLocaleString("en-GB"),76,520);
  x.fillText("statsdiscordmc.io · Independent community statistics",76,560);
  const url=c.toDataURL("image/png"),a=document.createElement("a");a.href=url;a.download="minecraft-community-pulse.png";document.body.append(a);a.click();a.remove();
  lastShareCardUrl=url;
  if(preview){preview.replaceChildren();const img=document.createElement("img");img.src=url;img.alt="Generated Minecraft community statistics share card";img.className="share-card-preview-image";preview.append(img);const note=document.createElement("small");note.textContent="PNG generated. If the download did not start, use the preview's context menu to save the image.";preview.append(note)}
 }catch(error){console.error("Could not generate community share card:",error);if(preview)preview.textContent="Could not generate the share card: "+(error.message||error)}
}
function downloadText(name,txt){const a=document.createElement("a"),u=URL.createObjectURL(new Blob([txt],{type:"text/plain;charset=utf-8"}));a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)}
function registerAnnotationPlugin(){if(!window.Chart||window.__realmAnnotationPlugin)return;Chart.register({id:"realmAnnotations",afterDatasetsDraw(chart){if(!["memberChart","lifetimeGrowthChart"].includes(chart.canvas?.id))return;const notes=store.get("minecraft-stats-annotations",[]);if(!notes.length)return;const scale=chart.scales?.x,area=chart.chartArea;if(!scale||!area)return;const ctx=chart.ctx;ctx.save();ctx.beginPath();ctx.rect(area.left,area.top,area.right-area.left,area.bottom-area.top);ctx.clip();notes.forEach(note=>{const time=new Date(note.date+"T12:00:00").getTime(),x=scale.getPixelForValue(time);if(!Number.isFinite(x)||x<area.left||x>area.right)return;ctx.strokeStyle="#e7c45e";ctx.fillStyle="#f5d978";ctx.lineWidth=1.5;ctx.setLineDash([4,4]);ctx.beginPath();ctx.moveTo(x,area.top);ctx.lineTo(x,area.bottom);ctx.stroke();ctx.setLineDash([]);ctx.font="bold 10px sans-serif";ctx.fillText(String(note.label).slice(0,22),Math.min(x+4,area.right-110),area.top+13)});ctx.restore()}});window.__realmAnnotationPlugin=true}
function renderAnnotations(){const host=$("annotationList");if(!host)return;host.replaceChildren();const items=store.get("minecraft-stats-annotations",[]).slice().sort((a,b)=>b.date.localeCompare(a.date));if(!items.length)addRow(host,"No annotations yet","Add your first event","Notes are stored only in this browser.");else items.forEach(item=>{const row=document.createElement("div");row.className="site-record";const a=document.createElement("span"),b=document.createElement("strong"),c=document.createElement("button");a.textContent=item.date;b.textContent=item.label;c.type="button";c.textContent="Remove";c.className="site-remove-note";c.addEventListener("click",()=>{const all=store.get("minecraft-stats-annotations",[]);all.splice(all.findIndex(x=>x.createdAt===item.createdAt),1);store.set("minecraft-stats-annotations",all);renderAnnotations()});row.append(a,b,c);host.append(row)});if(window.Chart){["memberChart","lifetimeGrowthChart"].forEach(id=>{const chart=Chart.getChart(id);if(chart)chart.draw()})}}
function renderDashboard(rows){
 if(!Array.isArray(rows)||!rows.length)return;
 const ordered=rows.filter(p=>p?.time instanceof Date&&!Number.isNaN(p.time.getTime())&&Number.isFinite(Number(p.members))).slice().sort((a,b)=>a.time-b.time);
 if(!ordered.length)return;
 const first=ordered[0],last=ordered.at(-1);
 const signature=ordered.length+"|"+first.time.getTime()+"|"+last.time.getTime()+"|"+last.members+"|"+last.online;
 currentRows=ordered;
 const safePanel=(name,fn)=>{try{fn()}catch(error){console.error("Could not update "+name+":",error);const host=$(name);if(host){host.replaceChildren();addRow(host,"Temporarily unavailable","—",error.message||"An error occurred while updating this panel.")}}};

 safePanel("communityRecords",()=>{
  const span=last.time-first.time,expected=Math.max(1,Math.floor(span/300000)+1),score=Math.max(0,Math.min(100,ordered.length/expected*100));
  $("qualityScore").textContent=Math.round(score)+"%";$("qualityFill").style.width=score+"%";
  $("qualityDetail").textContent=span<3600000?"Early sample — allow more readings for a meaningful coverage estimate.":fmt(ordered.length)+" readings across "+(span/86400000).toFixed(1)+" days; estimated coverage against five-minute intervals.";
  $("extrasFreshness").textContent="Updated "+last.time.toLocaleTimeString("en-GB");
  const host=$("communityRecords");host.replaceChildren();
  const maxMembers=ordered.reduce((a,p)=>!a||p.members>a.members?p:a,null),maxOnline=ordered.reduce((a,p)=>!a||p.online>a.online?p:a,null);
  addRow(host,"Highest recorded members",fmt(maxMembers.members),maxMembers.time.toLocaleString("en-GB"));
  addRow(host,"Highest online count",fmt(maxOnline.online),maxOnline.time.toLocaleString("en-GB"));
  const dm=dailyMap(ordered),keys=[...dm.keys()].sort(),changes=keys.slice(1).map((key,i)=>({change:dm.get(key).members-dm.get(keys[i]).members,date:key}));
  const best=changes.reduce((a,x)=>!a||x.change>a.change?x:a,null),worst=changes.reduce((a,x)=>!a||x.change<a.change?x:a,null);
  addRow(host,"Biggest daily gain",best?(best.change>0?"+":"")+fmt(best.change):"—",best?.date||"Need multiple days");
  addRow(host,"Biggest daily loss",worst?(worst.change>0?"+":"")+fmt(worst.change):"—",worst?.date||"Need multiple days");
  const recent=ordered.filter(p=>p.time>=new Date(last.time.getTime()-86400000)),pulse=recent.length>1?recent.at(-1).members-recent[0].members:null;
  addRow(host,"Live activity trend",pulse===null?"Not enough data":pulse>0?"Growing":pulse<0?"Declining":"Stable",pulse===null?"Need more recent readings":(pulse>0?"+":"")+fmt(pulse)+" members in the last 24 hours");
 });

 safePanel("growthForecast",()=>{
  const host=$("growthForecast");host.replaceChildren();
  const rate=days=>{
   const target=last.time.getTime()-days*86400000;let point=null,distance=Infinity;
   ordered.forEach(item=>{const d=Math.abs(item.time.getTime()-target);if(d<distance){distance=d;point=item}});
   return point&&distance<=2*60*60*1000?(last.members-point.members)/days:null;
  };
  const rates=[rate(7),rate(30)].filter(Number.isFinite);
  if(!rates.length||rates.every(value=>value<=0)){addRow(host,"Projection unavailable","—","Need a reading within two hours of the 7-day or 30-day comparison point and positive growth.");return}
  const average=rates.reduce((sum,value)=>sum+value,0)/rates.length,targets=MILESTONES.filter(target=>target>last.members).slice(0,3);
  if(!targets.length){addRow(host,"All listed milestones reached","6,000,000+","No higher target is currently configured.");return}
  targets.forEach(target=>{
   const gap=target-last.members;
   [["Conservative",average*.5],["Expected",average],["Optimistic",average*1.5]].forEach(([label,daily])=>{
    const days=gap/daily;
    addRow(host,fmt(target)+" · "+label,Math.ceil(days)+" days","Estimated "+new Date(last.time.getTime()+days*86400000).toLocaleDateString("en-GB")+" · "+daily.toFixed(1)+" members/day");
   });
  });
 });

 safePanel("milestoneHistory",()=>updateMilestones(ordered));
 safePanel("weeklyReport",()=>{
  currentReport=makeReport(ordered);const host=$("weeklyReport");host.replaceChildren();
  if(!currentReport){addRow(host,"Report unavailable","—","Waiting for collected readings.");return}
  const r=currentReport,change=value=>value===null?"Insufficient data":(value>0?"+":"")+fmt(value);
  addRow(host,"7-day member change",change(r.week),r.readings+" readings");
  addRow(host,"Previous 7-day change",change(r.previous),"Comparison period");
  addRow(host,"Week-on-week difference",r.week===null||r.previous===null?"Insufficient data":change(r.week-r.previous),"Current week minus previous week");
  addRow(host,"Average online",r.average===null?"—":fmt(Math.round(r.average)),"Across the latest seven days");
  addRow(host,"Weekly online peak",r.peak?fmt(r.peak.online):"—",r.peak?.time.toLocaleString("en-GB")||"No data");
  addRow(host,"Weekly online low",r.low?fmt(r.low.online):"—",r.low?.time.toLocaleString("en-GB")||"No data");
  const button=$("weeklyReportDownload");if(button)button.disabled=false;
 });

 safePanel("annotationList",renderAnnotations);
 safePanel("sharePreview",()=>{
  const button=$("shareCardButton");if(button)button.disabled=!ordered.length;
  const preview=$("sharePreview");
  if(preview&&!preview.querySelector("img"))preview.textContent=fmt(last.members)+" members · "+fmt(last.online)+" online · "+(currentReport?.week===null||currentReport?.week===undefined?"7-day growth unavailable":(currentReport.week>0?"+":"")+fmt(currentReport.week)+" this week");
 });

 safePanel("periodOverlayChart",()=>{
  if(!window.Chart||!$("periodOverlayChart"))return;
  const daily=dailyMap(ordered),labels=[],now=[],before=[];
  for(let i=6;i>=0;i--){
   const day=new Date(last.time);day.setDate(day.getDate()-i);const key=day.toISOString().slice(0,10),prior=new Date(day);prior.setDate(prior.getDate()-7);
   labels.push(day.toLocaleDateString("en-GB",{weekday:"short"}));now.push(daily.get(key)?.members??null);before.push(daily.get(prior.toISOString().slice(0,10))?.members??null);
  }
  Chart.getChart("periodOverlayChart")?.destroy();
  new Chart($("periodOverlayChart"),{type:"line",data:{labels,datasets:[
   {label:"Latest 7 days",data:now,borderColor:"#79c95a",backgroundColor:"rgba(121,201,90,.12)",spanGaps:false,tension:.25},
   {label:"Previous 7 days",data:before,borderColor:"#55b8d8",backgroundColor:"rgba(85,184,216,.08)",borderDash:[6,4],spanGaps:false,tension:.25}
  ]},options:{responsive:true,maintainAspectRatio:false,interaction:{mode:"index",intersect:false},plugins:{legend:{labels:{color:getComputedStyle(document.documentElement).getPropertyValue("--text")||"#ddd"}},tooltip:{callbacks:{label:c=>c.dataset.label+": "+(c.raw==null?"No reading":fmt(c.raw))}}},scales:{y:{ticks:{callback:value=>fmt(value)}}}}});
 });
 lastDashboardSignature=signature;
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
 addStyleLink();buildSearch();buildDashboard();observeChangelogs();registerAnnotationPlugin();
 const main=document.querySelector(".analytics-page main");if(main){main.setAttribute("aria-busy","true");const skip=document.createElement("a");skip.className="site-skip-link";skip.href="#overview";skip.textContent="Skip to main content";document.body.prepend(skip)}
 document.querySelectorAll("canvas").forEach(c=>{if(!c.hasAttribute("aria-label"))c.setAttribute("aria-label",(c.closest(".panel")?.querySelector("h2")?.textContent||"Statistics")+" chart")});
 const enhancePayload=payload=>{
  if(!payload)return;
  try{
   const pickHistory=source=>{
    if(Array.isArray(source))return source;
    if(!source||typeof source!=="object")return [];
    return [source.history,source.data?.history,source.result?.history,source.stats?.history,source.data,source.result].find(Array.isArray)||[];
   };
   const history=pickHistory(payload);
   // Accept the same field aliases as the core dashboard plus common wrapped Worker responses.
   const rows=history.map(p=>({
    time:date(p.time??p.timestamp??p.date??p.createdAt),
    members:Number(String(p.members??p.memberCount??p.member_count??"").replaceAll(",","")),
    online:Number(String(p.online??p.onlineCount??p.presenceCount??p.online_count??0).replaceAll(",",""))
   })).filter(p=>p.time&&Number.isFinite(p.members)&&Number.isFinite(p.online))
    .sort((a,b)=>a.time-b.time);
   if(rows.length){renderDashboard(rows);buildDashboardToggles();const button=$("shareCardButton");if(button)button.disabled=false}
   else{
    const preview=$("sharePreview"),button=$("shareCardButton");
    if(preview)preview.textContent="The dashboard responded, but no usable member-history rows were found. Check the API response format and data history.";
    if(button)button.disabled=true;
   }
  }catch(error){console.warn("Realm intelligence panels could not update",error)}
 };
 // Direct callback avoids depending on event-listener timing between deferred scripts.
 // The app also retains the last accepted payload so late script loads can replay it.
 window.updateSiteExtras = payload => {
  enhancePayload(payload);
  document.querySelector(".analytics-page main")?.setAttribute("aria-busy","false");
 };
 // Load the committed Pages snapshot independently of the Worker. This makes
 // the tools work even if the API never responds or only returns stale data.
 const loadCommittedSnapshot=async()=>{
  for(const path of ["./data/data.json","./data.json"]){
   try{
    const response=await fetch(path+"?snapshot="+Date.now(),{cache:"no-store"});
    if(!response.ok)continue;
    const data=await response.json();
    const history=pickHistory(data);
    if(history.length){
     const current=window.__discordStatsPayload||{};
     const merged=new Map();
     [...history,...pickHistory(current)].forEach(point=>{
      const stamp=point.time??point.timestamp??point.date??point.createdAt;
      const key=new Date(stamp).getTime();
      const members=Number(String(point.members??point.memberCount??point.member_count??"").replaceAll(",",""));
      const online=Number(String(point.online??point.onlineCount??point.presenceCount??point.online_count??0).replaceAll(",",""));
      if(Number.isFinite(key)&&Number.isFinite(members))merged.set(key,{...point,time:new Date(key),members,online:Number.isFinite(online)?online:0});
     });
     const rows=[...merged.values()].sort((a,b)=>a.time-b.time);
     if(rows.length){
      renderDashboard(rows);
      buildDashboardToggles();
      const button=$("shareCardButton");if(button)button.disabled=false;
      const preview=$("sharePreview");
      if(preview&&preview.textContent.includes("Waiting"))preview.textContent="Loaded "+fmt(rows.length)+" saved readings · latest "+rows.at(-1).time.toLocaleString("en-GB")+" · waiting for newer live data.";
      if(!window.__discordStatsPayload)window.__discordStatsPayload={...data,history:rows};
     }
     return;
    }
   }catch(error){console.warn("Could not load committed snapshot for analytics tools:",error)}
  }
 };
 loadCommittedSnapshot();
 window.addEventListener("discord-stats-updated",event=>{
  // The direct callback runs first on current builds; keep the event as a fallback
  // for older app builds without rendering the same payload twice.
  if(event.detail!==window.__discordStatsPayload)window.updateSiteExtras(event.detail);
 });
 window.addEventListener("discord-stats-load-failed",event=>{
  const preview=$("sharePreview"),button=$("shareCardButton");
  if(preview)preview.textContent="Statistics could not be loaded: "+String(event.detail?.message||"check the API status above.");
  if(button)button.disabled=true;
  document.querySelector(".analytics-page main")?.setAttribute("aria-busy","false");
 });
 if(window.__discordStatsPayload)window.updateSiteExtras(window.__discordStatsPayload);
 else if($("sharePreview"))$("sharePreview").textContent="Connected to dashboard. Waiting for the first valid statistics response…";
 const originalSearch=$("changelogSearch");originalSearch?.addEventListener("input",()=>setTimeout(highlightSearchMatches,0));
 document.addEventListener("keydown",e=>{if(e.key==="/"&&!/input|textarea|select/i.test(document.activeElement?.tagName||"")){e.preventDefault();if($("globalSearchDialog")&&!$("globalSearchDialog").open)$("globalSearchDialog").showModal();$("globalSearchInput")?.focus()}});
}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init,{once:true});else init();
})();