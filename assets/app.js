(function(){
  const cfg = window.ATS_FINDER_CONFIG || { apifyLink: () => "https://apify.com/kdata-works/ats-jobs-monitor" };
  document.querySelectorAll("[data-apify-cta]").forEach(el => {
    el.href = cfg.apifyLink(el.getAttribute("data-apify-cta") || "web");
  });

  const ATS_LABELS = {
    greenhouse: { label: "Greenhouse", cls: "badge-gh" },
    ashby: { label: "Ashby", cls: "badge-ab" },
    lever: { label: "Lever", cls: "badge-lv" },
    workable: { label: "Workable", cls: "badge-wk" },
    smartrecruiters: { label: "SmartRecruiters", cls: "badge-sr" }
  };

  function esc(s){
    return String(s == null ? "" : s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]);
  }

  function normJobs(ats, slug, data){
    if (ats === "greenhouse") {
      return (data.jobs || []).map(j => ({
        title: j.title || "",
        dept: (j.departments && j.departments[0] && j.departments[0].name) || "General",
        location: (j.location && j.location.name) || "Unspecified",
        remote: /remote/i.test((j.location && j.location.name) || "") ? "Remote" : "On-site / Hybrid",
        date: (j.updated_at || j.first_published || "").slice(0, 10),
        url: j.absolute_url || ("https://boards.greenhouse.io/" + slug + "/jobs/" + j.id)
      }));
    }
    if (ats === "ashby") {
      return (data.jobs || []).map(j => ({
        title: j.title || "",
        dept: j.department || j.team || "General",
        location: j.location || "Unspecified",
        remote: j.isRemote ? "Remote" : "On-site / Hybrid",
        date: (j.publishedAt || "").slice(0, 10),
        url: j.jobUrl || ("https://jobs.ashbyhq.com/" + slug + "/" + j.id)
      }));
    }
    if (ats === "lever") {
      return (Array.isArray(data) ? data : []).map(j => ({
        title: j.text || "",
        dept: (j.categories && (j.categories.department || j.categories.team)) || "General",
        location: (j.categories && j.categories.location) || "Unspecified",
        remote: j.workplaceType || "On-site / Hybrid",
        date: j.createdAt ? new Date(j.createdAt).toISOString().slice(0, 10) : "",
        url: j.hostedUrl || ("https://jobs.lever.co/" + slug + "/" + j.id)
      }));
    }
    if (ats === "workable") {
      return (data.jobs || []).map(j => ({
        title: j.title || "",
        dept: j.department || "General",
        location: [j.city, j.state, j.country].filter(Boolean).join(", ") || "Unspecified",
        remote: j.telecommuting ? "Remote" : "On-site / Hybrid",
        date: (j.published_on || "").slice(0, 10),
        url: j.url || ("https://apply.workable.com/" + slug + "/j/" + j.shortcode)
      }));
    }
    if (ats === "smartrecruiters") {
      return (data.content || []).map(j => ({
        title: j.name || "",
        dept: (j.department && j.department.label) || "General",
        location: (j.location && (j.location.fullLocation || [j.location.city, j.location.country].filter(Boolean).join(", "))) || "Unspecified",
        remote: (j.location && j.location.remote) ? "Remote" : "On-site / Hybrid",
        date: (j.releasedDate || "").slice(0, 10),
        url: "https://jobs.smartrecruiters.com/" + slug + "/" + j.id
      }));
    }
    return [];
  }

  async function fetchOne(ats, slug){
    const s = encodeURIComponent(slug);
    const urls = {
      greenhouse: "https://boards-api.greenhouse.io/v1/boards/" + s + "/jobs?content=false",
      ashby: "https://api.ashbyhq.com/posting-api/job-board/" + s + "?includeCompensation=true",
      lever: "https://api.lever.co/v0/postings/" + s + "?mode=json",
      workable: "https://apply.workable.com/api/v1/widget/accounts/" + s,
      smartrecruiters: "https://api.smartrecruiters.com/v1/companies/" + s + "/postings?limit=100&offset=0"
    };
    const apiUrl = urls[ats];
    const ctl = new AbortController();
    const tm = setTimeout(() => ctl.abort(), 9000);
    try {
      const r = await fetch(apiUrl, { signal: ctl.signal });
      clearTimeout(tm);
      if (!r.ok) return null;
      const d = await r.json();
      const jobs = normJobs(ats, slug, d);
      if (ats === "greenhouse" && !Array.isArray(d.jobs)) return null;
      if (ats === "ashby" && !Array.isArray(d.jobs)) return null;
      if (ats === "lever" && !Array.isArray(d)) return null;
      if (ats === "workable" && !Array.isArray(d.jobs)) return null;
      if (ats === "smartrecruiters" && !Array.isArray(d.content)) return null;
      const total = ats === "smartrecruiters" ? (d.totalFound || jobs.length) : jobs.length;
      if (jobs.length === 0) return null;
      return { ats, slug, apiUrl, total, jobs };
    } catch (_) {
      clearTimeout(tm);
      return null;
    }
  }

  function parseInput(raw){
    const t = String(raw || "").trim();
    if (!t) return { forced: null, candidates: [] };
    const low = t.toLowerCase();
    let m;
    if ((m = low.match(/(?:boards|job-boards)\.greenhouse\.io\/([a-z0-9_.-]+)/))) return { forced: ["greenhouse", m[1]], candidates: [m[1]] };
    if ((m = low.match(/jobs\.ashbyhq\.com\/([a-z0-9_.-]+)/))) return { forced: ["ashby", m[1]], candidates: [m[1]] };
    if ((m = low.match(/jobs\.lever\.co\/([a-z0-9_.-]+)/))) return { forced: ["lever", m[1]], candidates: [m[1]] };
    if ((m = low.match(/apply\.workable\.com\/([a-z0-9_.-]+)/))) return { forced: ["workable", m[1]], candidates: [m[1]] };
    if ((m = low.match(/jobs\.smartrecruiters\.com\/([a-z0-9_.-]+)/))) return { forced: ["smartrecruiters", m[1]], candidates: [m[1]] };

    let clean = low.replace(/^https?:\/\//, "").replace(/^www\./, "").split("/")[0];
    if (/\.[a-z]{2,5}$/.test(clean)) clean = clean.replace(/\.[a-z]{2,5}$/, "");
    const cands = new Set();
    const rawSlug = clean.replace(/[^a-z0-9]+/g, "");
    const dashSlug = clean.replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
    if (dashSlug) cands.add(dashSlug);
    if (rawSlug) cands.add(rawSlug);
    return { forced: null, candidates: [...cands] };
  }

  function exportCsv(slug, jobs){
    const hdr = ["title","department","location","workplace","published","url"];
    const lines = [hdr.join(",")];
    for (const j of jobs) {
      const row = [j.title, j.dept, j.location, j.remote, j.date, j.url].map(v => '"' + String(v || "").replace(/"/g, '""') + '"');
      lines.push(row.join(","));
    }
    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = slug + "-open-jobs.csv";
    a.click();
  }

  function renderResults(container, hits, queryLabel){
    if (!hits.length) {
      container.innerHTML =
        '<div class="status-bar status-warn">No public CORS ATS JSON feed found for “' + esc(queryLabel) + '”.</div>' +
        '<div class="card"><p style="margin:0 0 10px">Many enterprise companies host jobs behind Workday, iCIMS, custom APIs, or ATS vendors without public browser CORS (such as Recruitee or Personio).</p>' +
        '<div class="upsell"><div class="upsell-text"><strong>Need automated checks across 7 ATS platforms + daily new-post deltas?</strong><span>Run multi-company &amp; non-CORS ATS extraction on Apify cloud runners.</span></div>' +
        '<a class="btn btn-primary" data-apify-cta="empty-state" href="' + esc(cfg.apifyLink("empty-state")) + '" target="_blank" rel="noopener">Open ATS Jobs Monitor on Apify →</a></div></div>';
      return;
    }

    const best = hits[0];
    const meta = ATS_LABELS[best.ats] || { label: best.ats, cls: "" };
    const curl = 'curl -s "' + best.apiUrl + '"';
    const depts = [...new Set(best.jobs.map(j => j.dept))].sort();
    const otherTabs = hits.length > 1 ? '<div class="chips" style="margin-bottom:10px"><span class="chip-lbl">Also live:</span>' +
      hits.slice(1).map((h, i) => '<button class="chip" data-hit-idx="' + (i + 1) + '">' + esc((ATS_LABELS[h.ats]||{label:h.ats}).label) + ' (' + h.total + ')</button>').join("") + '</div>' : '';

    container.innerHTML =
      '<div class="status-bar"><span>Live CORS Feed Found: ' + esc(meta.label) + ' · ' + esc(best.slug) + '</span><span>' + esc(best.total) + ' open roles</span></div>' +
      otherTabs +
      '<div class="kv-grid">' +
        '<div class="kv"><div class="k">ATS Platform</div><div class="v"><span class="badge ' + meta.cls + '">' + esc(meta.label) + '</span></div></div>' +
        '<div class="kv"><div class="k">Board Slug</div><div class="v">' + esc(best.slug) + '</div></div>' +
        '<div class="kv"><div class="k">Live Open Roles</div><div class="v">' + esc(best.total) + (best.total > best.jobs.length ? ' (showing ' + best.jobs.length + ')' : '') + '</div></div>' +
      '</div>' +
      '<div class="code-box"><code>' + esc(best.apiUrl) + '</code><button class="copy-btn" data-copy="' + esc(best.apiUrl) + '">Copy API URL</button></div>' +
      '<div class="code-box"><code>' + esc(curl) + '</code><button class="copy-btn" data-copy="' + esc(curl) + '">Copy curl</button></div>' +
      '<div class="upsell"><div class="upsell-text"><strong>Track only NEW jobs every morning + Recruitee &amp; Personio</strong><span>This browser finder runs manual single-board lookups. Use our Apify Actor to get daily <code>is_new</code> deltas across 100+ companies in JSON/CSV/webhooks.</span></div>' +
      '<a class="btn btn-primary" data-apify-cta="result-panel" href="' + esc(cfg.apifyLink("result-panel")) + '" target="_blank" rel="noopener">Automate Daily Monitoring ($1.50/1k) →</a></div>' +
      '<div class="toolbar">' +
        '<input type="search" id="roleFilter" placeholder="Filter roles by title or location..." aria-label="Filter roles">' +
        '<select id="deptFilter" aria-label="Filter department"><option value="">All departments (' + best.jobs.length + ')</option>' +
          depts.map(d => '<option value="' + esc(d) + '">' + esc(d) + '</option>').join("") +
        '</select>' +
        '<button class="btn btn-sm" id="csvExportBtn">Export CSV (' + best.jobs.length + ')</button>' +
      '</div>' +
      '<div class="tbl-wrap"><table><thead><tr><th>Role</th><th>Department</th><th>Location</th><th class="hide-sm">Posted</th></tr></thead><tbody id="rolesTbody"></tbody></table></div>';

    container.querySelectorAll("[data-copy]").forEach(b => {
      b.addEventListener("click", async () => {
        try { await navigator.clipboard.writeText(b.getAttribute("data-copy")); b.textContent = "Copied"; setTimeout(() => { b.textContent = b.getAttribute("data-copy").startsWith("curl") ? "Copy curl" : "Copy API URL"; }, 1400); } catch(_){}
      });
    });
    container.querySelectorAll("[data-hit-idx]").forEach(b => {
      b.addEventListener("click", () => {
        const idx = Number(b.getAttribute("data-hit-idx"));
        const reordered = [hits[idx], ...hits.filter((_, j) => j !== idx)];
        renderResults(container, reordered, queryLabel);
      });
    });

    const tbody = container.querySelector("#rolesTbody");
    const rInp = container.querySelector("#roleFilter");
    const dSel = container.querySelector("#deptFilter");
    function drawRows(){
      const q = (rInp.value || "").toLowerCase();
      const dep = dSel.value;
      const filtered = best.jobs.filter(j => (!dep || j.dept === dep) && (!q || (j.title + " " + j.location + " " + j.dept).toLowerCase().includes(q)));
      tbody.innerHTML = filtered.slice(0, 250).map(j =>
        '<tr><td><a href="' + esc(j.url) + '" target="_blank" rel="noopener"><b>' + esc(j.title) + '</b></a></td>' +
        '<td>' + esc(j.dept) + '</td>' +
        '<td>' + esc(j.location) + '</td>' +
        '<td class="hide-sm">' + esc(j.date || "—") + '</td></tr>'
      ).join("") || '<tr><td colspan="4">No roles match current filter.</td></tr>';
    }
    drawRows();
    rInp.addEventListener("input", drawRows);
    dSel.addEventListener("change", drawRows);
    container.querySelector("#csvExportBtn").addEventListener("click", () => exportCsv(best.slug, best.jobs));
  }

  // Copy buttons on static sections
  document.querySelectorAll("[data-copy-static]").forEach(b => {
    b.addEventListener("click", async () => {
      const orig = b.textContent;
      try { await navigator.clipboard.writeText(b.getAttribute("data-copy-static")); b.textContent = "Copied"; setTimeout(() => { b.textContent = orig; }, 1400); } catch(_){}
    });
  });

  // Live refresh button on Company detail pages
  const compBtn = document.getElementById("fetchLiveCompanyBtn");
  if (compBtn) {
    compBtn.addEventListener("click", async () => {
      const ats = compBtn.getAttribute("data-ats");
      const slug = compBtn.getAttribute("data-slug");
      const out = document.getElementById("companyLiveOut");
      compBtn.disabled = true;
      compBtn.textContent = "Fetching live JSON feed...";
      const hit = await fetchOne(ats, slug);
      compBtn.disabled = false;
      compBtn.textContent = "Refresh Live Roles";
      renderResults(out, hit ? [hit] : [], slug);
    });
  }

  // Main Tool Search Engine (index.html & directory support)
  const form = document.getElementById("probeForm");
  const qInput = document.getElementById("companyQuery");
  const resBox = document.getElementById("probeResults");
  const dirListEl = document.getElementById("dirResults");
  const dirSearchEl = document.getElementById("dirSearch");
  const dirAtsEl = document.getElementById("dirAts");
  let indexCache = null;

  async function ensureIndex(){
    if (indexCache) return indexCache;
    try {
      const rel = document.body.getAttribute("data-assets") || "./assets";
      const r = await fetch(rel + "/companies.min.json");
      if (r.ok) indexCache = await r.json();
    } catch(_){}
    return indexCache || [];
  }

  async function runLookup(raw){
    if (!resBox) return;
    const query = String(raw || "").trim();
    if (!query) return;
    resBox.innerHTML = '<div class="status-bar">Probing Greenhouse, Ashby, Lever, Workable &amp; SmartRecruiters in your browser...</div>';
    const parsed = parseInput(query);
    const probes = [];
    const seen = new Set();
    const pushProbe = (a, s) => {
      const k = a + ":" + s;
      if (!seen.has(k) && s) { seen.add(k); probes.push([a, s]); }
    };

    if (parsed.forced) {
      pushProbe(parsed.forced[0], parsed.forced[1]);
    } else {
      const idx = await ensureIndex();
      const qLow = query.toLowerCase();
      const matched = idx.filter(c => c[0].toLowerCase() === qLow || c[1].toLowerCase() === qLow).slice(0, 3);
      for (const m of matched) pushProbe(m[2], m[3] || m[1]);
      const atsOrder = ["greenhouse", "ashby", "lever", "smartrecruiters", "workable"];
      for (const s of parsed.candidates.slice(0, 2)) {
        for (const a of atsOrder) pushProbe(a, s);
      }
    }

    const settled = await Promise.all(probes.map(([a, s]) => fetchOne(a, s)));
    const hits = settled.filter(Boolean).sort((a, b) => b.total - a.total);
    renderResults(resBox, hits, query);
  }

  if (form && qInput) {
    form.addEventListener("submit", e => {
      e.preventDefault();
      const val = qInput.value.trim();
      if (val) {
        const u = new URL(location.href);
        u.searchParams.set("q", val);
        history.replaceState(null, "", u);
        runLookup(val);
      }
    });
    document.querySelectorAll("[data-sample]").forEach(btn => {
      btn.addEventListener("click", () => {
        qInput.value = btn.getAttribute("data-sample");
        form.dispatchEvent(new Event("submit"));
      });
    });
    const initQ = new URLSearchParams(location.search).get("q");
    if (initQ) {
      qInput.value = initQ;
      runLookup(initQ);
    }
  }

  // Verified Company Directory browser
  if (dirListEl && dirSearchEl) {
    let dirData = [];
    const drawDir = () => {
      const q = (dirSearchEl.value || "").trim().toLowerCase();
      const ats = dirAtsEl ? dirAtsEl.value : "";
      const filtered = dirData.filter(c => (!ats || c[2] === ats) && (!q || c[0].toLowerCase().includes(q) || c[1].toLowerCase().includes(q)));
      const slice = filtered.slice(0, 60);
      const countEl = document.getElementById("dirMatchCount");
      if (countEl) countEl.textContent = filtered.length.toLocaleString() + " verified boards" + (filtered.length > 60 ? " (showing top 60)" : "");
      dirListEl.innerHTML = slice.map(c => {
        const am = ATS_LABELS[c[2]] || { label: c[2], cls: "" };
        return '<a class="dir-card" href="c/' + encodeURIComponent(c[1]) + '.html">' +
          '<div class="dir-top"><span class="dir-name">' + esc(c[0]) + '</span><span class="badge ' + am.cls + '">' + esc(am.label) + '</span></div>' +
          '<div class="dir-meta">' + esc(c[4]) + ' open roles · /' + esc(c[3] || c[1]) + '</div></a>';
      }).join("") || '<div class="card">No matching verified company in local index. Use the Live Probe above to check any slug directly!</div>';
    };
    ensureIndex().then(d => { dirData = d; drawDir(); });
    dirSearchEl.addEventListener("input", drawDir);
    if (dirAtsEl) dirAtsEl.addEventListener("change", drawDir);
  }
})();
