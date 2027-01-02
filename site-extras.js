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
  if(!document.querySelector(".changelog-card")&&!remoteChangelogs&&!remoteChangelogsLoading){
   const cached=safe(()=>JSON.parse(localStorage.getItem("minecraft-changelogs-cache-v1")||"null"),null);
   if(Array.isArray(cached?.data?.articles))remoteChangelogs=cached.data.articles;
   else if(window.DISCORD_STATS_API){
    remoteChangelogsLoading=true;
    const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),8000);
    fetch(String(window.DISCORD_STATS_API).replace(/\/$/,"")+"/changelogs",{cache:"no-store",signal:controller.signal})
     .then(r=>r.ok?r.json():null).then(data=>{remoteChangelogs=Array.isArray(data?.articles)?data.articles:[]})
     .catch(()=>{remoteChangelogs=[]}).finally(()=>{clearTimeout(timeout);remoteChangelogsLoading=false;if($("globalSearchInput")?.value.trim())searchAll($("globalSearchInput").value)});
   }else remoteChangelogs=[];
  }
  if(Array.isArray(remoteChangelogs)){remoteChangelogs.forEach(article=>{const title=String(article.title||"Minecraft update"),desc=String(article.summary||article.body||"").replace(/<[^>]*>/g," ").replace(/\s+/g," ").slice(0,125),hay=(title+" "+desc+" "+String(article.body||"").replace(/<[^>]*>/g," ")).toLowerCase();if(hay.includes(q))items.push({title,desc,url:"./changelogs.html#changelog-"+String(article.id??"").replace(/[^a-zA-Z0-9_-]/g,"-")})})}
  items.slice(0,18).forEach(item=>{const a=document.createElement("a");a.className="site-search-result";a.href=item.url;const strong=document.createElement("strong"),small=document.createElement("small");strong.textContent=item.title;small.textContent=item.desc;a.append(strong,small);a.addEventListener("click",()=>{if($("globalSearchDialog")?.open)$("globalSearchDialog").close();if(item.url.startsWith("#")){const target=$(item.url.slice(1));if(target?.classList.contains("changelog-card")){target.open=true;target.scrollIntoView({behavior:"smooth",block:"start"})}}});out.append(a)});
 if(!items.length)out.textContent="No matching sections or updates found.";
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
 addStyleLink();buildSearch();observeChangelogs();
 document.querySelectorAll("canvas").forEach(c=>{if(!c.hasAttribute("aria-label"))c.setAttribute("aria-label",(c.closest(".panel")?.querySelector("h2")?.textContent||"Statistics")+" chart")});
 $("changelogSearch")?.addEventListener("input",()=>setTimeout(highlightSearchMatches,0));
 document.addEventListener("keydown",e=>{if(e.key==="/"&&!/input|textarea|select/i.test(document.activeElement?.tagName||"")){e.preventDefault();if($("globalSearchDialog")&&!$("globalSearchDialog").open)$("globalSearchDialog").showModal();$("globalSearchInput")?.focus()}});
}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init,{once:true});else init();
})();