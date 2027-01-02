const API_BASE = String(window.STATS_API_BASE || "https://statsdiscordmc-api.discordstatsmc.workers.dev").replace(/\/+$/,"");

const ARCHIVE_CACHE_KEY = "minecraft-changelogs-cache-v1";
const ARCHIVE_TIMEOUT_MS = 10000;
async function fetchChangelogFeed() {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), ARCHIVE_TIMEOUT_MS);
  try {
    const response = await fetch(API_BASE + "/changelogs", {cache:"no-store", signal:controller.signal});
    let data = null;
    try { data = await response.json(); }
    catch (error) {
      if (!response.ok) throw new Error(`Request failed (${response.status})`);
      throw error;
    }
    if (!response.ok) throw new Error(data?.error || `Request failed (${response.status})`);
    return data;
  } finally {
    clearTimeout(timeout);
  }
}

const state = {
  articles:[],
  query:"",
  edition:"all",
  track:"all",
  hotfixOnly:false,
  savedOnly:false,
  notificationPrefs:null,
  notificationBaseline:new Set(),
  notificationTimer:null,
  readerIndex:0,
  saved:new Set((()=>{try{return JSON.parse(localStorage.getItem("minecraft-changelog-saved")||"[]")}catch{return []}})())
};

const byId = id => document.getElementById(id);
const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g,char=>({
  "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
}[char]));

function setTheme(theme){
  document.documentElement.dataset.theme = theme;
  document.documentElement.style.colorScheme = theme;
  localStorage.setItem("discord-stats-theme",theme);
  const button = byId("themeToggle");
  button?.setAttribute("aria-pressed",String(theme === "dark"));
  const icon = button?.querySelector(".theme-icon");
  const nextLabel = theme === "dark" ? "Switch to light mode" : "Switch to dark mode";
  if(icon) icon.textContent = theme === "dark" ? "☀" : "☾";
  button?.setAttribute("aria-label",nextLabel);
  button?.setAttribute("title",nextLabel);
}

function safeArticleUrl(value){
  try{const url=new URL(String(value||""),"https://feedback.minecraft.net");return url.protocol==="https:"?url.href:""}catch{return ""}
}
function sanitiseArticleHtml(html){
  const doc=new DOMParser().parseFromString(String(html||""),"text/html");
  const allowed=new Set(["P","DIV","SPAN","BR","HR","H1","H2","H3","H4","H5","UL","OL","LI","STRONG","B","EM","I","U","S","A","IMG","FIGURE","FIGCAPTION","BLOCKQUOTE","PRE","CODE","TABLE","THEAD","TBODY","TR","TH","TD"]);
  const blocked=new Set(["SCRIPT","STYLE","IFRAME","OBJECT","EMBED","FORM","INPUT","BUTTON","SVG","MATH","VIDEO","AUDIO","SOURCE","LINK","META","BASE"]);
  function clean(node){for(const child of [...node.childNodes]){if(child.nodeType!==1)continue;if(blocked.has(child.tagName)){child.remove();continue}if(!allowed.has(child.tagName)){clean(child);child.replaceWith(...child.childNodes);continue}const tag=child.tagName,href=child.getAttribute("href"),src=child.getAttribute("src"),alt=child.getAttribute("alt"),cls=child.getAttribute("class")||"";for(const attr of [...child.attributes])child.removeAttribute(attr.name);if(tag==="A"){const safe=safeArticleUrl(href);if(safe){child.setAttribute("href",safe);child.setAttribute("target","_blank");child.setAttribute("rel","noopener noreferrer")}}if(tag==="IMG"){const safe=safeArticleUrl(src);if(!safe){child.remove();continue}child.setAttribute("src",safe);child.setAttribute("loading","lazy");child.setAttribute("decoding","async");if(alt)child.setAttribute("alt",alt)}if(tag==="CODE"){const match=cls.match(/language-[a-z0-9_-]+/i);if(match)child.setAttribute("class",match[0])}clean(child)}}
  clean(doc.body);return doc.body.innerHTML;
}

function articleDate(article){
  const raw = article.createdAt || article.updatedAt;
  if(!raw) return "Date unavailable";
  return new Intl.DateTimeFormat("en-GB",{
    day:"numeric",month:"long",year:"numeric"
  }).format(new Date(raw));
}

function normaliseSearch(value){
  return String(value || "").toLowerCase().replace(/\s+/g," ").trim();
}

function filteredArticles(){
  return state.articles.filter(article=>{
    if(state.edition !== "all" && article.edition !== state.edition) return false;
    if(state.track !== "all" && article.track !== state.track) return false;
    if(state.hotfixOnly && !article.hotfix) return false;
    if(state.savedOnly && !state.saved.has(String(article.id))) return false;
    if(!state.query) return true;
    const haystack = normaliseSearch(`${article.title} ${article.summary} ${article.body}`);
    return haystack.includes(state.query);
  });
}

function enhanceArticleContent(container){
  container.querySelectorAll("img").forEach(image=>{
    image.removeAttribute("width");
    image.removeAttribute("height");
    image.loading = "lazy";
    image.decoding = "async";
    image.addEventListener("error",()=>image.closest("p,figure")?.classList.add("image-failed"),{once:true});
  });

  container.querySelectorAll("pre code").forEach(block=>{
    try { window.hljs?.highlightElement(block); } catch {}
  });

  // Some Feedback articles use inline code without pre. Preserve it without forcing block highlighting.
  container.querySelectorAll("a").forEach(link=>{
    link.target = "_blank";
    link.rel = "noopener noreferrer";
  });
}

function makeArticle(article,index){
  const details = document.createElement("details");
  details.className = "changelog-card";
  details.dataset.edition = article.edition;
  details.dataset.track = article.track || "release";
  details.dataset.hotfix = String(Boolean(article.hotfix));
  const safeId=String(article.id??index).replace(/[^a-zA-Z0-9_-]/g,"-");
  details.id = `changelog-${safeId}`;

  const badge = article.edition === "java" ? "Java" :
    article.edition === "bedrock" ? "Bedrock" : "Minecraft";
  const addedAt=new Date(article.createdAt||article.updatedAt||0).getTime();
  const recentlyAdded=Number.isFinite(addedAt)&&Date.now()-addedAt<14*86400000;
  const trackBadge = article.track === "beta_preview"
    ? '<span class="track-badge beta-preview">Beta / Preview</span>'
    : article.track === "snapshot"
      ? '<span class="track-badge snapshot">Snapshot</span>'
      : '<span class="track-badge release">Release</span>';

  details.innerHTML = `
    <summary>
      <div class="changelog-summary-main">
        <div class="changelog-primary-actions">
          <button class="read-article-link header-read-article" type="button" data-read-id="${escapeHtml(article.id)}">▣ Open reading view</button>
        </div>
        <div class="changelog-badges">
          <span class="edition-badge ${escapeHtml(article.edition)}">${badge}</span>
          ${trackBadge}
          ${article.hotfix ? '<span class="hotfix-badge">Hotfix</span>' : ""}
          ${recentlyAdded ? '<span class="recent-badge">Recently added</span>' : ""}
          <button class="save-article" type="button" data-save-id="${escapeHtml(article.id)}" aria-pressed="${state.saved.has(String(article.id))}">${state.saved.has(String(article.id))?"★ Saved":"☆ Save"}</button>
        </div>
        <h2>${escapeHtml(article.title)}</h2>
        <p>${escapeHtml(article.summary || "Open to read the full release notes.")}</p>
      </div>
      <div class="changelog-summary-meta">
        <time datetime="${escapeHtml(article.createdAt || "")}">${articleDate(article)}</time>
        <span class="chevron" aria-hidden="true">⌄</span>
      </div>
    </summary>
    <div class="changelog-body-wrap">
      <div class="changelog-body">${sanitiseArticleHtml(article.body || "<p>No article content was returned.</p>")}</div>
      <div class="article-footer">
        <span>Automatically collected from Minecraft Feedback</span>
        ${safeArticleUrl(article.url) ? `<a href="${escapeHtml(safeArticleUrl(article.url))}" target="_blank" rel="noopener noreferrer">Open original article ↗</a>` : ""}
        <button class="share-article-link" type="button" data-share-id="${escapeHtml(safeId)}">↗ Share this update</button>
      </div>
    </div>`;

  details.querySelector("summary").addEventListener("click",event=>{
    if(!window.matchMedia("(max-width: 760px)").matches)return;
    if(event.target.closest("button,a"))return;
    event.preventDefault();
    event.stopPropagation();
    const sorted=[...state.articles].sort((a,b)=>new Date(b.createdAt||b.updatedAt||0)-new Date(a.createdAt||a.updatedAt||0));
    openReader(sorted.findIndex(item=>String(item.id)===String(article.id)));
  });

  details.addEventListener("toggle",()=>{
    if(details.open){
      enhanceArticleContent(details.querySelector(".changelog-body"));
      history.replaceState(null,"",`#${details.id}`);
    }
  });

  if(location.hash === `#${details.id}`){
    details.open = true;
    setTimeout(()=>details.scrollIntoView({block:"start"}),0);
  }

  return details;
}

function renderArchiveOverview(data = {}) {
  const articles = state.articles;
  const java = articles.filter(article => article.edition === "java");
  const bedrock = articles.filter(article => article.edition === "bedrock");
  const latest = [...articles].sort((a,b) =>
    new Date(b.createdAt || b.updatedAt || 0) - new Date(a.createdAt || a.updatedAt || 0)
  )[0];
  byId("statTotal").textContent = articles.length.toLocaleString("en-GB");
  byId("statJava").textContent = java.length.toLocaleString("en-GB");
  byId("statBedrock").textContent = bedrock.length.toLocaleString("en-GB");
  byId("statLatest").textContent = latest?.title || "No entries yet";
  byId("statLatestDate").textContent = latest
    ? `Added ${articleDate(latest)} · ${latest.edition === "java" ? "Java" : latest.edition === "bedrock" ? "Bedrock" : "Minecraft"}`
    : "Waiting for archive data";
  const latestLink = byId("latestEntryLink");
  if(latestLink){
    latestLink.href = latest ? `#changelog-${latest.id}` : "#";
    latestLink.setAttribute("aria-disabled",String(!latest));
    latestLink.tabIndex = latest ? 0 : -1;
  }
}


function addVersionJump(){
  if(byId("versionJump"))return;
  const wrap=document.createElement("label");wrap.className="version-jump-control";
  wrap.innerHTML='<span>Jump to version</span><select id="versionJump"><option value="">Choose a changelog…</option></select>';
  document.querySelector(".changelog-search")?.insertAdjacentElement("afterend",wrap);
  wrap.querySelector("select").addEventListener("change",event=>{
    const target=event.target.value;if(!target)return;
    state.query="";state.edition="all";state.track="all";state.hotfixOnly=false;state.savedOnly=false;
    byId("changelogSearch").value="";byId("hotfixOnly").checked=false;
    byId("editionFilters").querySelectorAll("button").forEach(b=>b.classList.toggle("active",b.dataset.edition==="all"));
    byId("trackFilters").querySelectorAll("button").forEach(b=>b.classList.toggle("active",b.dataset.track==="all"));
    byId("savedOnly")?.classList.remove("active");render();
    const card=byId(target);if(card){card.open=true;card.scrollIntoView({behavior:"smooth",block:"start"});history.replaceState(null,"","#"+card.id);}
    event.target.value="";
  });
}
function populateVersionJump(){
  const select=byId("versionJump");if(!select)return;
  select.replaceChildren(new Option("Choose a changelog…",""));
  [...state.articles].sort((a,b)=>new Date(b.createdAt||b.updatedAt||0)-new Date(a.createdAt||a.updatedAt||0)).forEach(article=>{
    const safeId=String(article.id??"").replace(/[^a-zA-Z0-9_-]/g,"-");select.add(new Option(article.title,"changelog-"+safeId));
  });
}
function openReader(index){
  const articles=[...state.articles].sort((a,b)=>new Date(b.createdAt||b.updatedAt||0)-new Date(a.createdAt||a.updatedAt||0));
  if(index<0||index>=articles.length)return;state.readerIndex=index;const article=articles[index];
  byId("readerTitle").textContent=article.title||"Minecraft changelog";
  byId("readerMeta").textContent=(article.edition==="java"?"Java":article.edition==="bedrock"?"Bedrock":"Minecraft")+" · "+articleDate(article)+" · "+(article.track==="snapshot"?"Snapshot":article.track==="beta_preview"?"Beta / Preview":"Release");
  const content=byId("readerContent");content.innerHTML=sanitiseArticleHtml(article.body||"<p>No article content was returned.</p>");enhanceArticleContent(content);
  const original=safeArticleUrl(article.url);byId("readerOriginal").hidden=!original;byId("readerOriginal").href=original||"#";
  byId("readerPrevious").disabled=index>=articles.length-1;byId("readerNext").disabled=index<=0;byId("readerProgress").style.width="0%";content.scrollTop=0;
  if(!byId("changelogReader").open)byId("changelogReader").showModal();
}
function updateReaderProgress(){const c=byId("readerContent");if(!c)return;const max=c.scrollHeight-c.clientHeight;byId("readerProgress").style.width=(max>0?Math.min(100,c.scrollTop/max*100):100)+"%";}
function setupReader(){
  byId("shareChangelogArchive").addEventListener("click",()=>shareChangelogArchive(byId("shareChangelogArchive")));
  const shareDialog=byId("shareChangelogDialog");
  shareDialog?.addEventListener("click",event=>{if(event.target===shareDialog)shareDialog.close();});
  shareDialog?.querySelector("[data-close-share-archive]")?.addEventListener("click",()=>shareDialog.close());
  byId("shareChangelogNative")?.addEventListener("click",shareArchiveNatively);
  byId("copyChangelogArchiveLink")?.addEventListener("click",copyChangelogArchiveLink);

byId("changelogList").addEventListener("click",event=>{
    const button=event.target.closest("[data-read-id]");if(!button)return;event.preventDefault();event.stopPropagation();
    const list=[...state.articles].sort((a,b)=>new Date(b.createdAt||b.updatedAt||0)-new Date(a.createdAt||a.updatedAt||0));
    openReader(list.findIndex(item=>String(item.id)===button.dataset.readId));
  });
  byId("readerContent").addEventListener("scroll",updateReaderProgress,{passive:true});
  byId("readerPrevious").addEventListener("click",()=>openReader(state.readerIndex+1));
  byId("readerNext").addEventListener("click",()=>openReader(state.readerIndex-1));
  byId("changelogReader").addEventListener("click",e=>{if(e.target===byId("changelogReader"))byId("changelogReader").close();});
  document.querySelector("[data-close-reader]").addEventListener("click",()=>byId("changelogReader").close());
}
function matchesAlertEdition(article,prefs){return article.edition==="java"?prefs.java:article.edition==="bedrock"?prefs.bedrock:Boolean(prefs.java||prefs.bedrock);}
function sendChangelogNotification(article){
  const url=new URL(location.href);url.hash="changelog-"+String(article.id).replace(/[^a-zA-Z0-9_-]/g,"-");
  const options={body:article.summary||"A new changelog has been added.",tag:"minecraft-changelog-"+article.id,data:{url:url.href}};
  if("serviceWorker" in navigator)navigator.serviceWorker.ready.then(reg=>reg.showNotification(article.title||"New Minecraft update",options)).catch(()=>{});
  else if("Notification" in window)new Notification(article.title||"New Minecraft update",options);
}
async function checkForNewChangelogs(){
  if(!state.notificationPrefs||!("Notification" in window)||Notification.permission!=="granted")return;
  try{
    const data=await fetchChangelogFeed(),articles=Array.isArray(data.articles)?data.articles:[];
    const fresh=articles.filter(a=>!state.notificationBaseline.has(String(a.id))&&matchesAlertEdition(a,state.notificationPrefs));
    articles.forEach(a=>state.notificationBaseline.add(String(a.id)));fresh.slice(0,5).forEach(sendChangelogNotification);
    try{localStorage.setItem("minecraft-changelog-notification-baseline",JSON.stringify([...state.notificationBaseline]));}catch{}
  }catch{}
}
function setupNotifications(){
  const dialog=byId("changelogNotifyDialog");
  byId("openChangelogNotifications").addEventListener("click",()=>dialog.showModal());
  dialog.addEventListener("click",e=>{if(e.target===dialog)dialog.close();});
  byId("enableChangelogNotifications").addEventListener("click",async()=>{
    const status=byId("notifyStatus");if(!("Notification" in window)){status.textContent="This browser does not support notifications.";return;}
    try{
      const permission=await Notification.requestPermission();
      if(permission!=="granted"){status.textContent=permission==="denied"?"Notifications are blocked in browser settings.":"Notification permission was not granted.";return;}
      const form=byId("notifyForm");state.notificationPrefs={java:form.elements.java.checked,bedrock:form.elements.bedrock.checked};
      localStorage.setItem("minecraft-changelog-notification-prefs",JSON.stringify(state.notificationPrefs));
      try{state.notificationBaseline=new Set(JSON.parse(localStorage.getItem("minecraft-changelog-notification-baseline")||"[]"));}catch{state.notificationBaseline=new Set();}
      const data=await fetchChangelogFeed();
      (data.articles||[]).forEach(a=>state.notificationBaseline.add(String(a.id)));
      localStorage.setItem("minecraft-changelog-notification-baseline",JSON.stringify([...state.notificationBaseline]));
      if("serviceWorker" in navigator)await navigator.serviceWorker.register("./changelog-sw.js");
      if(state.notificationTimer)clearInterval(state.notificationTimer);
      state.notificationTimer=setInterval(checkForNewChangelogs,300000);
      status.textContent="Enabled. New matching updates are checked every 5 minutes while this page is open.";
      byId("enableChangelogNotifications").textContent="Notifications enabled";
    }catch{status.textContent="Could not enable notifications. Please try again.";}
  });
  try{
    const saved=JSON.parse(localStorage.getItem("minecraft-changelog-notification-prefs")||"null");
    if(saved&&("Notification" in window)&&Notification.permission==="granted"){
      state.notificationPrefs=saved;state.notificationBaseline=new Set(JSON.parse(localStorage.getItem("minecraft-changelog-notification-baseline")||"[]"));
      if("serviceWorker" in navigator)navigator.serviceWorker.register("./changelog-sw.js").catch(()=>{});
      state.notificationTimer=setInterval(checkForNewChangelogs,300000);
      byId("notifyStatus").textContent="Notifications are enabled on this device.";byId("enableChangelogNotifications").textContent="Notifications enabled";
    }
  }catch{}
}

function render(){
  const list = byId("changelogList");
  const empty = byId("emptyState");
  const articles = filteredArticles().sort((a,b)=>new Date(b.createdAt||b.updatedAt||0)-new Date(a.createdAt||a.updatedAt||0));
  list.replaceChildren(...articles.map(makeArticle));
  classifyRenderedChangelogBadges();
  empty.classList.toggle("hidden",articles.length > 0);
  byId("pageStatus").textContent = `${articles.length} changelog${articles.length === 1 ? "" : "s"} shown`;
}

function addSavedFilter(){
  const actions=document.querySelector(".collapse-actions");if(!actions||byId("savedOnly"))return;
  const button=document.createElement("button");button.id="savedOnly";button.type="button";button.className="saved-filter";button.textContent="☆ Saved only";
  button.addEventListener("click",()=>{state.savedOnly=!state.savedOnly;button.classList.toggle("active",state.savedOnly);button.textContent=state.savedOnly?"★ Saved only":"☆ Saved only";render()});actions.prepend(button);
}

function addVersionCompare(){
  const button=byId("openVersionCompare"),dialog=byId("versionCompareDialog");
  if(!button||!dialog)return;
  button.addEventListener("click",()=>{
    populateVersionCompare();
    if(!dialog.open)dialog.showModal();
  });
  dialog.addEventListener("click",event=>{if(event.target===dialog)dialog.close();});
  dialog.querySelector("[data-close-version-compare]")?.addEventListener("click",()=>dialog.close());
  byId("versionCompareRun")?.addEventListener("click",runVersionCompare);
}
function populateVersionCompare(){
  const older=byId("versionOlder"),newer=byId("versionNewer");
  if(!older||!newer)return;
  const previousOlder=older.value,previousNewer=newer.value;
  const items=[...state.articles].sort((x,y)=>new Date(x.createdAt||x.updatedAt||0)-new Date(y.createdAt||y.updatedAt||0));
  [older,newer].forEach(select=>{
    select.replaceChildren();
    items.forEach(item=>{
      const option=document.createElement("option");
      option.value=String(item.id);
      option.textContent=(item.title||"Minecraft update")+" · "+articleDate(item);
      select.append(option);
    });
  });
  if(items.length){
    older.value=items.some(item=>String(item.id)===previousOlder)?previousOlder:String(items[0].id);
    newer.value=items.some(item=>String(item.id)===previousNewer)?previousNewer:String(items.at(-1).id);
  }
  const run=byId("versionCompareRun");
  if(run)run.disabled=items.length<2;
  if(items.length<2)byId("versionCompareResult").textContent="At least two collected updates are needed to compare versions.";
}
function runVersionCompare(){
  const older=byId("versionOlder"),newer=byId("versionNewer"),out=byId("versionCompareResult");
  if(!older||!newer||!out)return;
  const old=state.articles.find(item=>String(item.id)===older.value);
  const fresh=state.articles.find(item=>String(item.id)===newer.value);
  if(!old||!fresh||old===fresh){out.textContent="Choose two different updates to compare.";return;}
  const lines=item=>{
    const doc=new DOMParser().parseFromString(String(item.body||""),"text/html");
    return [...doc.body.querySelectorAll("h1,h2,h3,h4,p,li")].map(node=>node.textContent.trim()).filter(Boolean);
  };
  const before=lines(old),after=lines(fresh),beforeSet=new Set(before),afterSet=new Set(after);
  const added=after.filter(line=>!beforeSet.has(line)),removed=before.filter(line=>!afterSet.has(line));
  out.replaceChildren();
  const heading=document.createElement("p");
  heading.className="compare-result-heading";
  heading.textContent=old.title+" → "+fresh.title;
  out.append(heading);
  [["Added",added,"diff-added"],["Removed",removed,"diff-removed"]].forEach(([label,items,className])=>{
    const section=document.createElement("section");section.className="diff-section "+className;
    const title=document.createElement("h3");title.textContent=label+" ("+items.length+")";section.append(title);
    const list=document.createElement("ul");
    items.slice(0,100).forEach(line=>{const li=document.createElement("li");li.textContent=line;list.append(li);});
    if(items.length>100){const more=document.createElement("li");more.textContent=(items.length-100)+" more differences not shown.";list.append(more);}
    section.append(list);out.append(section);
  });
  if(!added.length&&!removed.length)out.append(document.createTextNode("No text differences found in headings, paragraphs or lists."));
}

async function load(){
  const errorBox = byId("changelogError");
  try{
    const data = await fetchChangelogFeed();
    state.articles = Array.isArray(data.articles) ? data.articles : [];
    try { localStorage.setItem(ARCHIVE_CACHE_KEY, JSON.stringify({cachedAt:Date.now(), data})); } catch {}
    byId("statusDot")?.classList.remove("offline");
    byId("statusDot")?.classList.add("live");
    byId("pageStatusDot")?.classList.remove("offline");
    byId("pageStatusDot")?.classList.add("live");
    const trackerStatus = byId("trackerStatus");
    if (trackerStatus) trackerStatus.textContent = "Connected";
    const statusSmall = byId("statusSmall");
    if (statusSmall) statusSmall.textContent = "Minecraft Feedback";
    const counts = data.counts || {};
    const countText = [
      counts.release != null ? `${counts.release} releases` : null,
      counts.betaPreview != null ? `${counts.betaPreview} beta/preview` : null,
      counts.snapshot ? `${counts.snapshot} snapshots` : null
    ].filter(Boolean).join(" · ");
    byId("changelogMeta").textContent =
      `Checked ${data.checkedAt ? new Date(data.checkedAt).toLocaleString("en-GB") : "recently"}${countText ? ` · ${countText}` : ""}`;
    renderArchiveOverview(data);
    addSavedFilter();
    addVersionCompare();populateVersionCompare();
    addVersionJump();populateVersionJump();
    render();
    errorBox.classList.add("hidden");
  }catch(error){
    let cached = null;
    try { cached = JSON.parse(localStorage.getItem(ARCHIVE_CACHE_KEY) || "null"); } catch {}
    if (Array.isArray(cached?.data?.articles) && cached.data.articles.length) {
      const data = cached.data;
      state.articles = data.articles;
      byId("statusDot")?.classList.remove("live");
      byId("statusDot")?.classList.add("offline");
      byId("pageStatusDot")?.classList.remove("live");
      byId("pageStatusDot")?.classList.add("offline");
      const trackerStatus = byId("trackerStatus");
      if (trackerStatus) trackerStatus.textContent = "Saved archive";
      const cachedAt = cached.cachedAt ? new Date(cached.cachedAt).toLocaleString("en-GB") : "an earlier visit";
      byId("changelogMeta").textContent = `Saved archive from ${cachedAt} · live service unavailable`;
      renderArchiveOverview(data);
      addSavedFilter();
      addVersionCompare();populateVersionCompare();
      addVersionJump();populateVersionJump();
      render();
      errorBox.textContent = "The live changelog service could not be reached. Showing the last saved archive from this device.";
      errorBox.classList.remove("hidden");
      return;
    }
    errorBox.textContent = error.name === "AbortError"
      ? "The changelog service took too long to respond. Please try again."
      : (error.message || "Unable to load changelogs.");
    errorBox.classList.remove("hidden");
    byId("pageStatus").textContent = "Changelogs unavailable";
    const trackerStatus = byId("trackerStatus");
    if (trackerStatus) trackerStatus.textContent = "Connection error";
    byId("statusDot")?.classList.remove("live");
    byId("statusDot")?.classList.add("offline");
    byId("pageStatusDot")?.classList.remove("live");
    byId("pageStatusDot")?.classList.add("offline");
    byId("changelogList").replaceChildren();
  }
}

byId("latestEntryLink").addEventListener("click",event=>{
  const latest = [...state.articles].sort((a,b)=>
    new Date(b.createdAt || b.updatedAt || 0) - new Date(a.createdAt || a.updatedAt || 0)
  )[0];
  if(!latest){ event.preventDefault(); return; }
  // Clear active filters so the latest article is always present in the list.
  state.query = ""; state.edition = "all"; state.track = "all"; state.hotfixOnly = false; state.savedOnly=false;
  byId("changelogSearch").value = "";
  byId("hotfixOnly").checked = false;
  byId("savedOnly")?.classList.remove("active");
  byId("editionFilters").querySelectorAll("button").forEach(button=>button.classList.toggle("active",button.dataset.edition === "all"));
  byId("trackFilters").querySelectorAll("button").forEach(button=>button.classList.toggle("active",button.dataset.track === "all"));
  render();
  const card = byId(`changelog-${latest.id}`);
  if(card){
    card.open = true;
    enhanceArticleContent(card.querySelector(".changelog-body"));
    history.replaceState(null,"",`#${card.id}`);
    card.scrollIntoView({behavior:"smooth",block:"start"});
  }
});

function archiveShareData(){
  const url=new URL(location.href);url.hash="";
  return {
    title:"Minecraft Changelogs — Java & Bedrock Update Library",
    text:"Explore the Minecraft community changelog library, with Java releases and snapshots, Bedrock updates, betas and previews, searchable notes, and links to original release information.",
    url:url.href
  };
}
function shareChangelogArchive(){
  const dialog=byId("shareChangelogDialog");
  if(dialog&&!dialog.open)dialog.showModal();
}
async function shareArchiveNatively(){
  const status=byId("shareChangelogStatus"),data=archiveShareData();
  if(typeof navigator.share!=="function"){
    if(status)status.textContent="Native sharing is not available in this browser. Use Copy archive link instead.";
    return;
  }
  try{
    await navigator.share(data);
    if(status)status.textContent="Archive shared successfully.";
  }catch(error){
    if(status)status.textContent=error?.name==="AbortError"?"Sharing cancelled.":"Could not open the share sheet. You can copy the archive link instead.";
  }
}
async function copyChangelogArchiveLink(){
  const status=byId("shareChangelogStatus"),button=byId("copyChangelogArchiveLink"),url=archiveShareData().url;
  let copied=false;
  try{if(navigator.clipboard?.writeText){await navigator.clipboard.writeText(url);copied=true;}}catch{}
  if(!copied){
    const field=document.createElement("textarea");field.value=url;field.setAttribute("readonly","");
    field.style.position="fixed";field.style.opacity="0";document.body.append(field);field.select();
    try{copied=document.execCommand("copy");}catch{}
    field.remove();
  }
  if(status)status.textContent=copied?"Archive link copied.":"Copy was blocked. Select the page address in your browser to share it.";
  if(button&&copied){const original=button.textContent;button.textContent="✓ Copied";setTimeout(()=>{button.textContent=original;},2200);}
}

async function shareArticlePermalink(button){
  const card=button.closest(".changelog-card");
  if(!card)return;
  const article=state.articles.find(item=>String(item.id)===card.id.replace(/^changelog-/,""));
  const url=new URL(location.href);
  url.hash=card.id;
  const shareData={
    title:article?.title || "Minecraft changelog",
    text:article?.summary || "Read this Minecraft community changelog.",
    url:url.href
  };
  const original=button.textContent;
  button.disabled=true;
  button.setAttribute("aria-live","polite");

  // Invoke the native share sheet directly from the user's click.
  if(typeof navigator.share==="function"){
    try{
      await navigator.share(shareData);
      button.textContent="✓ Shared";
      button.classList.add("copied");
      window.setTimeout(()=>{
        button.textContent=original;
        button.classList.remove("copied");
        button.disabled=false;
      },2600);
      return;
    }catch(error){
      if(error?.name==="AbortError"){
        button.textContent=original;
        button.disabled=false;
        return;
      }
      // Fall through to copying if the native share sheet is unavailable.
    }
  }

  let copied=false;
  try{
    if(navigator.clipboard?.writeText){
      await navigator.clipboard.writeText(url.href);
      copied=true;
    }
  }catch{}
  if(!copied){
    const field=document.createElement("textarea");
    field.value=url.href;
    field.setAttribute("readonly","");
    field.style.position="fixed";
    field.style.opacity="0";
    document.body.append(field);
    field.select();
    try{copied=document.execCommand("copy")}catch{}
    field.remove();
  }
  button.textContent=copied?"✓ Link copied":"Copy link manually";
  button.classList.toggle("copied",copied);
  if(!copied) button.title=url.href;
  button.disabled=false;
  window.setTimeout(()=>{
    button.textContent=original;
    button.classList.remove("copied");
    button.removeAttribute("title");
  },2600);
}

byId("changelogList").addEventListener("click",event=>{
  const shareButton=event.target.closest("[data-share-id]");
  if(shareButton){
    event.preventDefault();
    event.stopPropagation();
    shareArticlePermalink(shareButton);
    return;
  }
  const button=event.target.closest("[data-save-id]");if(!button)return;
  event.preventDefault();event.stopPropagation();const id=String(button.dataset.saveId);
  if(state.saved.has(id))state.saved.delete(id);else state.saved.add(id);
  try{localStorage.setItem("minecraft-changelog-saved",JSON.stringify([...state.saved]));}catch{}
  render();
});

byId("changelogSearch").addEventListener("input",event=>{
  state.query = normaliseSearch(event.target.value);
  render();
});

byId("editionFilters").addEventListener("click",event=>{
  const button = event.target.closest("[data-edition]");
  if(!button) return;
  state.edition = button.dataset.edition;
  byId("editionFilters").querySelectorAll("button").forEach(item=>item.classList.toggle("active",item === button));
  render();
});

byId("trackFilters").addEventListener("click",event=>{
  const button = event.target.closest("[data-track]");
  if(!button) return;
  state.track = button.dataset.track;
  byId("trackFilters").querySelectorAll("button").forEach(item=>item.classList.toggle("active",item === button));
  render();
});

byId("hotfixOnly").addEventListener("change",event=>{
  state.hotfixOnly = event.target.checked;
  render();
});

byId("expandAll").addEventListener("click",()=>{
  document.querySelectorAll(".changelog-card").forEach(details=>{
    details.open = true;
    enhanceArticleContent(details.querySelector(".changelog-body"));
  });
});

byId("collapseAll").addEventListener("click",()=>{
  document.querySelectorAll(".changelog-card").forEach(details=>details.open = false);
});

byId("themeToggle").addEventListener("click",()=>{
  setTheme(document.documentElement.dataset.theme === "dark" ? "light" : "dark");
});

setTheme(document.documentElement.dataset.theme || "dark");
setupReader();
setupNotifications();
load();


function classifyRenderedChangelogBadges(){
  document.querySelectorAll(".edition-badge,.hotfix-badge,.track-badge").forEach(badge=>{
    const text=(badge.textContent||"").trim().toLowerCase();
    if(text.includes("bedrock")) badge.classList.add("bedrock");
    if(text.includes("java")) badge.classList.add("java");
    if(text.includes("hotfix")) badge.classList.add("hotfix-badge");
  });
}
// Badge styling is applied once after each archive render, avoiding a
// document-wide observer that rescans every badge after unrelated DOM changes.
