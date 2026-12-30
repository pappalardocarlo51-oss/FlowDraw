(() => {
  'use strict';

  const A = window.FlowApp;
  const { state, dom, uid, showToast, getLibrary, setLibrary, serializeDocument, loadDocumentObject, syncCurrentDocToProjects } = A;

  const HOME_META_KEY = 'flowdraw_home_meta_v1';
  const FOLDER_COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#ec4899', '#8b5cf6', '#06b6d4', '#f97316'];

  function loadHomeMeta() {
    try {
      const m = JSON.parse(localStorage.getItem(HOME_META_KEY) || '{}');
      return {
        folders: Array.isArray(m.folders) ? m.folders : [],
        projectFolders: m.projectFolders && typeof m.projectFolders === 'object' ? m.projectFolders : {},
        favorites: Array.isArray(m.favorites) ? m.favorites : [],
        sortBy: ['recent', 'name', 'blocks'].includes(m.sortBy) ? m.sortBy : 'recent',
        viewMode: m.viewMode === 'list' ? 'list' : 'grid',
      };
    } catch (_) {
      return { folders: [], projectFolders: {}, favorites: [], sortBy: 'recent', viewMode: 'grid' };
    }
  }

  let homeMeta = loadHomeMeta();
  function saveHomeMeta() {
    try { localStorage.setItem(HOME_META_KEY, JSON.stringify(homeMeta)); } catch (_) {}
  }

  let homeActiveTab = 'projects';
  const homeSearchInput = document.getElementById('home-search-input');
  const homeStudioHero = document.getElementById('home-studio-hero');
  const homeResumeCard = document.getElementById('home-resume-card');
  const homeViewHeading = document.getElementById('home-view-heading');
  const homeProjectsSection = document.getElementById('home-projects-section');
  const homeProjectsHeading = document.getElementById('home-projects-heading');
  const homeTemplatesSection = document.getElementById('home-templates-section');
  const homeTemplatesHeading = document.getElementById('home-templates-heading');
  const homeProjectsGrid = document.getElementById('home-projects-grid');
  const homeTemplatesGrid = document.getElementById('home-templates-grid');
  const homeProjectsCount = document.getElementById('home-projects-count');
  const homeSortSelect = document.getElementById('home-sort-select');
  const railFoldersList = document.getElementById('rail-folders-list');
  const btnSeeAllTemplates = document.getElementById('btn-see-all-templates');
  const btnBackToEditor = document.getElementById('btn-back-to-editor');

  function formatRelativeDate(isoStr) {
    if (!isoStr) return 'Salvato in locale';
    const dt = new Date(isoStr);
    if (isNaN(dt.getTime())) return '';
    const diffMin = Math.floor((Date.now() - dt.getTime()) / 60000);
    if (diffMin < 1) return 'Modificato ora';
    if (diffMin < 60) return `Modificato ${diffMin} min fa`;
    const diffH = Math.floor(diffMin / 60);
    if (diffH < 24) return `Modificato ${diffH} ${diffH === 1 ? 'ora' : 'ore'} fa`;
    const diffD = Math.floor(diffH / 24);
    if (diffD < 7) return `Modificato ${diffD} ${diffD === 1 ? 'giorno' : 'giorni'} fa`;
    return dt.toLocaleDateString('it-IT', { day: '2-digit', month: 'short' });
  }

  const thumbSvgCache = new Map();
  function buildThumbnailSvg(rawDoc) {
    const cacheKey = rawDoc?.docId ? `${rawDoc.docId}:${rawDoc.updatedAt || ''}:${(rawDoc.nodes || []).length}` : '';
    if (cacheKey && thumbSvgCache.has(cacheKey)) return thumbSvgCache.get(cacheKey);
    let doc;
    try { doc = window.FlowSettings?.inflateDocument ? window.FlowSettings.inflateDocument(rawDoc) : rawDoc; }
    catch (_) { return '<svg viewBox="0 0 240 150"></svg>'; }
    const nodes = (doc.nodes || []).filter((n) => n.type !== 'junction');
    const edges = doc.edges || [];
    if (nodes.length === 0) {
      return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 150"><text x="120" y="78" text-anchor="middle" font-size="12" fill="#71717a" font-family="Plus Jakarta Sans,sans-serif">Foglio vuoto</text></svg>';
    }
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const n of nodes) {
      minX = Math.min(minX, n.x); minY = Math.min(minY, n.y);
      maxX = Math.max(maxX, n.x + n.width); maxY = Math.max(maxY, n.y + n.height);
    }
    const pad = 34;
    const vw = Math.max(440, (maxX - minX) + pad * 2);
    const vh = Math.max(275, (maxY - minY) + pad * 2);
    const vbX = Math.round((minX + maxX) / 2 - vw / 2);
    const vbY = Math.round((minY + maxY) / 2 - vh / 2);
    const nMap = new Map((doc.nodes || []).map((n) => [n.id, n]));

    let svgBody = '';
    for (const e of edges) {
      const f = nMap.get(e.from), t = nMap.get(e.to);
      if (!f || !t) continue;
      svgBody += `<line x1="${Math.round(f.x + f.width / 2)}" y1="${Math.round(f.y + f.height / 2)}" x2="${Math.round(t.x + t.width / 2)}" y2="${Math.round(t.y + t.height / 2)}" stroke="#71717a" stroke-width="${Math.max(2.2, vw / 170)}" stroke-opacity="0.75" />`;
    }
    for (const n of nodes) {
      const sw = Math.max(2.4, vw / 150);
      const fill = n.fill === 'transparent' ? 'none' : (n.fill || '#eff6ff');
      const stroke = n.stroke === 'transparent' ? '#71717a' : (n.stroke || '#2563eb');
      if (n.type === 'oval' || n.type === 'circle' || n.type === 'connector') {
        svgBody += `<ellipse cx="${Math.round(n.x + n.width / 2)}" cy="${Math.round(n.y + n.height / 2)}" rx="${Math.round(n.width / 2)}" ry="${Math.round(n.height / 2)}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" />`;
      } else if (n.type === 'diamond' || n.type === 'while_block' || n.type === 'dowhile_block') {
        const cx = Math.round(n.x + n.width / 2), cy = Math.round(n.y + n.height / 2);
        svgBody += `<polygon points="${cx},${n.y} ${n.x + n.width},${cy} ${cx},${n.y + n.height} ${n.x},${cy}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" />`;
      } else if (n.type === 'input' || n.type === 'output' || n.type === 'parallelogram') {
        const sk = Math.round(Math.min(26, n.width * 0.2));
        svgBody += `<polygon points="${n.x + sk},${n.y} ${n.x + n.width},${n.y} ${n.x + n.width - sk},${n.y + n.height} ${n.x},${n.y + n.height}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" />`;
      } else if (n.type === 'for') {
        const tip = Math.round(Math.min(28, n.width * 0.2));
        svgBody += `<polygon points="${n.x},${n.y} ${n.x + n.width - tip},${n.y} ${n.x + n.width},${Math.round(n.y + n.height / 2)} ${n.x + n.width - tip},${n.y + n.height} ${n.x},${n.y + n.height}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" />`;
      } else {
        svgBody += `<rect x="${n.x}" y="${n.y}" width="${n.width}" height="${n.height}" rx="6" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" />`;
      }
    }
    const result = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vbX} ${vbY} ${Math.round(vw)} ${Math.round(vh)}" preserveAspectRatio="xMidYMid meet">${svgBody}</svg>`;
    if (cacheKey) { if (thumbSvgCache.size > 120) thumbSvgCache.clear(); thumbSvgCache.set(cacheKey, result); }
    return result;
  }

  function toggleFavorite(docId) {
    const idx = homeMeta.favorites.indexOf(docId);
    if (idx >= 0) homeMeta.favorites.splice(idx, 1);
    else homeMeta.favorites.push(docId);
    saveHomeMeta();
    renderHomeView();
  }

  async function assignProjectFolder(proj) {
    if (homeMeta.folders.length === 0) {
      const name = await window.FlowDialog.prompt({ title: 'Nuova cartella', message: 'Crea la tua prima cartella per organizzare i progetti:', placeholder: 'Vettori, Cicli, Esami', confirmText: 'Crea e sposta' });
      if (!name || !name.trim()) return;
      const folder = { id: uid('fld'), name: name.trim().slice(0, 28), color: FOLDER_COLORS[0] };
      homeMeta.folders.push(folder);
      homeMeta.projectFolders[proj.docId] = folder.id;
      saveHomeMeta(); renderHomeView();
      showToast(`Spostato in "${folder.name}"`);
      return;
    }
    const curId = homeMeta.projectFolders[proj.docId] || '';
    const opts = homeMeta.folders.map((f) => ({ value: f.id, label: f.name, active: f.id === curId }));
    if (curId) opts.push({ value: '__remove__', label: 'Rimuovi dalla cartella', danger: true });
    const chosen = await window.FlowDialog.choose({ title: 'Sposta in cartella', message: `Scegli la cartella per "${proj.title || 'Nuovo Flowchart'}":`, options: opts });
    if (!chosen) return;
    if (chosen === '__remove__') { delete homeMeta.projectFolders[proj.docId]; saveHomeMeta(); renderHomeView(); showToast('Rimosso dalla cartella'); }
    else {
      const folder = homeMeta.folders.find((f) => f.id === chosen);
      if (!folder) return;
      homeMeta.projectFolders[proj.docId] = folder.id;
      saveHomeMeta(); renderHomeView();
      showToast(`Spostato in "${folder.name}"`);
    }
  }

  function renderHomeFolders(allProjects) {
    if (!railFoldersList) return;
    railFoldersList.innerHTML = '';
    if (homeMeta.folders.length === 0) { railFoldersList.innerHTML = '<div class="rail-folder-empty">Nessuna cartella</div>'; return; }
    const activeFolderId = homeActiveTab.startsWith('folder:') ? homeActiveTab.slice(7) : null;
    homeMeta.folders.forEach((fld) => {
      const cnt = allProjects.filter((p) => homeMeta.projectFolders[p.docId] === fld.id).length;
      const row = document.createElement('div');
      row.className = 'rail-folder-row';
      row.innerHTML = `<button type="button" class="rail-item${activeFolderId === fld.id ? ' active' : ''}"><span class="rail-folder-dot" style="background:${fld.color}"></span><span class="rail-item-label"></span><span class="rail-count">${cnt}</span></button><button type="button" class="rail-folder-del" title="Elimina cartella">×</button>`;
      row.querySelector('.rail-item-label').textContent = fld.name;
      row.querySelector('.rail-item').addEventListener('click', () => { homeActiveTab = `folder:${fld.id}`; renderHomeView(); });
      row.querySelector('.rail-folder-del').addEventListener('click', (e) => {
        e.stopPropagation();
        const backupFolder = { ...fld }, backupMap = { ...homeMeta.projectFolders };
        homeMeta.folders = homeMeta.folders.filter((f) => f.id !== fld.id);
        for (const [k, v] of Object.entries(homeMeta.projectFolders)) if (v === fld.id) delete homeMeta.projectFolders[k];
        if (homeActiveTab === `folder:${fld.id}`) homeActiveTab = 'projects';
        saveHomeMeta(); renderHomeView();
        showToast(`Cartella "${backupFolder.name}" eliminata`, {
          label: 'Annulla',
          onClick: () => { homeMeta.folders.push(backupFolder); homeMeta.projectFolders = backupMap; saveHomeMeta(); renderHomeView(); },
        });
      });
      railFoldersList.appendChild(row);
    });
  }

  function renderResumeCard(allProjects) {
    if (!homeResumeCard) return;
    const latest = allProjects[0];
    if (!latest) {
      homeResumeCard.innerHTML = `<div class="resume-preview"><svg viewBox="0 0 260 150" xmlns="http://www.w3.org/2000/svg"><ellipse cx="130" cy="30" rx="50" ry="18" fill="#eff6ff" stroke="#2563eb" stroke-width="2.5"/><line x1="130" y1="48" x2="130" y2="70" stroke="#71717a" stroke-width="2"/><rect x="74" y="70" width="112" height="32" rx="5" fill="#eff6ff" stroke="#2563eb" stroke-width="2.5"/><line x1="130" y1="102" x2="130" y2="120" stroke="#71717a" stroke-width="2"/><ellipse cx="130" cy="134" rx="44" ry="14" fill="#ecfdf5" stroke="#10b981" stroke-width="2.5"/></svg></div><div class="resume-info"><div><div class="resume-eyebrow">Inizia qui</div><div class="resume-title">Crea il tuo primo flowchart</div><div class="resume-sub">Disegna, simula passo-passo o esercitati sul codice C e Python.</div></div><div class="resume-actions"><button type="button" class="tool-btn primary" id="resume-btn-start">Nuovo flowchart</button><button type="button" class="tool-btn" id="resume-btn-tpl">Esplora modelli</button></div></div>`;
      homeResumeCard.querySelector('#resume-btn-start')?.addEventListener('click', () => createBlankProject(true));
      homeResumeCard.querySelector('#resume-btn-tpl')?.addEventListener('click', () => { homeActiveTab = 'templates'; renderHomeView(); });
      return;
    }
    const nCount = (latest.nodes || []).filter((n) => n.type !== 'junction').length;
    const traccia = (latest.problemText || '').trim();
    homeResumeCard.innerHTML = `<div class="resume-preview" title="Apri progetto">${buildThumbnailSvg(latest)}</div><div class="resume-info"><div><div class="resume-eyebrow">Continua da dove avevi lasciato</div><div class="resume-title"></div><div class="resume-sub">${nCount} ${nCount === 1 ? 'blocco' : 'blocchi'} · ${formatRelativeDate(latest.updatedAt)}</div>${traccia ? '<div class="resume-traccia"></div>' : ''}</div><div class="resume-actions"><button type="button" class="tool-btn primary" id="resume-btn-open">Apri</button><button type="button" class="tool-btn" id="resume-btn-sim">Esegui</button><button type="button" class="tool-btn" id="resume-btn-code">Codice</button></div></div>`;
    homeResumeCard.querySelector('.resume-title').textContent = latest.title || 'Senza titolo';
    if (traccia) homeResumeCard.querySelector('.resume-traccia').textContent = traccia;
    const openLatest = () => { loadDocumentObject(latest, true); showToast(`Aperto: ${latest.title || 'Flowchart'}`); };
    homeResumeCard.querySelector('.resume-preview')?.addEventListener('click', openLatest);
    homeResumeCard.querySelector('#resume-btn-open')?.addEventListener('click', openLatest);
    homeResumeCard.querySelector('#resume-btn-sim')?.addEventListener('click', () => { loadDocumentObject(latest, true); A.openSimulator?.(false); });
    homeResumeCard.querySelector('#resume-btn-code')?.addEventListener('click', () => { loadDocumentObject(latest, true); A.setCodePaneOpen?.(true); });
  }

  function renderHomeView() {
    if (!homeProjectsGrid || !homeTemplatesGrid) return;
    const query = (homeSearchInput?.value || '').trim().toLowerCase();
    const allProjects = getLibrary();
    const favSet = new Set(homeMeta.favorites);
    const allTemplates = window.FlowExamples || [];

    const cntAll = document.getElementById('rail-count-all');
    const cntFav = document.getElementById('rail-count-fav');
    const cntTpl = document.getElementById('rail-count-tpl');
    if (cntAll) cntAll.textContent = String(allProjects.length);
    if (cntFav) cntFav.textContent = String(allProjects.filter((p) => favSet.has(p.docId)).length);
    if (cntTpl) cntTpl.textContent = String(allTemplates.length);
    renderHomeFolders(allProjects);

    const isTemplatesOnly = homeActiveTab === 'templates';
    const isFavorites = homeActiveTab === 'favorites';
    const activeFolderId = homeActiveTab.startsWith('folder:') ? homeActiveTab.slice(7) : null;
    const activeFolder = activeFolderId ? homeMeta.folders.find((f) => f.id === activeFolderId) : null;

    if (homeViewHeading) {
      if (query) homeViewHeading.textContent = `Ricerca: "${homeSearchInput.value.trim()}"`;
      else if (isTemplatesOnly) homeViewHeading.textContent = 'Modelli';
      else if (isFavorites) homeViewHeading.textContent = 'Preferiti';
      else if (activeFolder) homeViewHeading.textContent = activeFolder.name;
      else homeViewHeading.textContent = 'Home';
    }

    homeStudioHero?.classList.toggle('hidden', Boolean(query) || homeActiveTab !== 'projects');
    if (!query && homeActiveTab === 'projects') renderResumeCard(allProjects);

    // Teacher quick-access banner to Classroom tab
    const isTeacher = window.FlowSettings?.get?.().userRole === 'teacher';
    let teacherBanner = document.getElementById('home-teacher-banner');
    if (isTeacher && !query && homeActiveTab === 'projects') {
      if (!teacherBanner && homeStudioHero?.parentNode) {
        teacherBanner = document.createElement('div');
        teacherBanner.id = 'home-teacher-banner';
        teacherBanner.className = 'home-teacher-banner';
        homeStudioHero.insertAdjacentElement('afterend', teacherBanner);
      }
      if (teacherBanner) {
        const isEn = window.FlowSettings?.get?.().language === 'en';
        teacherBanner.classList.remove('hidden');
        teacherBanner.innerHTML = `
          <div class="home-teacher-banner-info">
            <span class="home-teacher-pill">${isEn ? 'Teacher' : 'Docente'}</span>
            <strong>${isEn ? 'Create a class or locked exam' : 'Crea una classe o una verifica blindata'}</strong>
            <span>${isEn ? 'Set allowed languages, auto-tests, and collect student submissions.' : 'Imposta linguaggi consentiti, test automatici e raccogli le consegne.'}</span>
          </div>
          <button type="button" class="tool-btn primary" id="btn-home-open-classroom">${isEn ? 'Open Classroom →' : 'Apri scheda Classe →'}</button>`;
        teacherBanner.querySelector('#btn-home-open-classroom')?.addEventListener('click', () => {
          window.FlowSettings?.openSchoolSettings?.();
        });
      }
    } else if (teacherBanner) {
      teacherBanner.classList.add('hidden');
    }
    homeProjectsSection?.classList.toggle('hidden', isTemplatesOnly && !query);
    homeTemplatesSection?.classList.toggle('hidden', (isFavorites || Boolean(activeFolder)) && !query);
    if (btnBackToEditor) btnBackToEditor.classList.toggle('hidden', state.nodes.length === 0 && state.title === 'Nuovo Flowchart');

    document.querySelectorAll('[data-home-tab]').forEach((el) => el.classList.toggle('active', el.dataset.homeTab === homeActiveTab));
    if (homeSortSelect) homeSortSelect.value = homeMeta.sortBy;
    document.querySelectorAll('.home-view-btn').forEach((b) => b.classList.toggle('active', b.dataset.viewMode === homeMeta.viewMode));
    homeProjectsGrid.classList.toggle('view-list', homeMeta.viewMode === 'list');

    if (homeProjectsHeading) {
      homeProjectsHeading.textContent = isFavorites ? 'Preferiti' : (activeFolder ? activeFolder.name : 'Aperti di recente');
    }

    let projects = allProjects.filter((p) => {
      if (query && !(p.title || '').toLowerCase().includes(query) && !(p.problemText || '').toLowerCase().includes(query)) return false;
      if (isFavorites && !favSet.has(p.docId)) return false;
      if (activeFolder && homeMeta.projectFolders[p.docId] !== activeFolder.id) return false;
      return true;
    });
    projects.sort((a, b) => {
      const fa = favSet.has(a.docId) ? 1 : 0, fb = favSet.has(b.docId) ? 1 : 0;
      if (!isFavorites && fa !== fb) return fb - fa;
      if (homeMeta.sortBy === 'name') return (a.title || '').localeCompare(b.title || '', 'it');
      if (homeMeta.sortBy === 'blocks') return (b.nodes || []).filter((n) => n.type !== 'junction').length - (a.nodes || []).filter((n) => n.type !== 'junction').length;
      return String(b.updatedAt || '').localeCompare(String(a.updatedAt || ''));
    });

    if (homeProjectsCount) homeProjectsCount.textContent = `${projects.length} ${projects.length === 1 ? 'progetto' : 'progetti'}`;
    homeProjectsGrid.innerHTML = '';

    const starSvg = (filled) => filled
      ? '<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2.4c.5 0 .95.28 1.17.73l2.44 4.95 5.46.79c.98.14 1.37 1.35.66 2.04l-3.95 3.85.93 5.44c.17.98-.86 1.72-1.74 1.26L12 18.89l-4.97 2.57c-.88.46-1.91-.28-1.74-1.26l.93-5.44-3.95-3.85c-.71-.69-.32-1.9.66-2.04l5.46-.79 2.44-4.95c.22-.45.67-.73 1.17-.73z"/></svg>'
      : '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M12 2.6l2.82 5.72 6.31.92-4.57 4.45 1.08 6.29L12 17.01l-5.64 2.97 1.08-6.29L2.87 9.24l6.31-.92L12 2.6z"/></svg>';
    const moreSvg = '<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg>';

    function startInlineCardRename(titleEl, proj) {
      if (!titleEl || titleEl.querySelector('input')) return;
      const orig = proj.title || 'Senza titolo';
      const inp = document.createElement('input');
      inp.type = 'text'; inp.className = 'project-title-input'; inp.value = orig; inp.maxLength = 80;
      titleEl.textContent = ''; titleEl.appendChild(inp); inp.focus(); inp.select();
      let done = false;
      const finish = (commit) => {
        if (done) return; done = true;
        const next = inp.value.trim();
        if (commit && next && next !== orig) {
          const list = getLibrary();
          const item = list.find((p) => p.docId === proj.docId);
          if (item) { item.title = next; item.updatedAt = new Date().toISOString(); setLibrary(list); window.FlowCollab?.saveProjectToNativeDisk?.(item); }
          if (state.docId === proj.docId) { state.title = next; if (dom.docTitleInput) dom.docTitleInput.value = next; }
          proj.title = next;
        }
        titleEl.textContent = proj.title || 'Senza titolo';
      };
      inp.addEventListener('click', (e) => e.stopPropagation());
      inp.addEventListener('blur', () => finish(true));
      inp.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') { e.preventDefault(); finish(true); } else if (e.key === 'Escape') { e.preventDefault(); finish(false); } });
    }

    if (projects.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'home-empty-card';
      empty.textContent = query ? 'Nessun progetto trovato.' : (isFavorites ? 'Nessun preferito: clicca la stella su un progetto per fissarlo qui.' : (activeFolder ? 'Cartella vuota: usa "Cartella" su un progetto per spostarlo qui.' : 'Nessun progetto recente.'));
      homeProjectsGrid.appendChild(empty);
    } else {
      projects.forEach((proj) => {
        const card = document.createElement('article');
        const isStarred = favSet.has(proj.docId);
        const fldId = homeMeta.projectFolders[proj.docId];
        const fld = fldId ? homeMeta.folders.find((f) => f.id === fldId) : null;
        const nCount = (proj.nodes || []).filter((n) => n.type !== 'junction').length;
        const meta = window.FlowCollab?.getDocCollabMeta?.(proj.docId);
        const roBadge = meta?.readOnly ? '<span class="card-readonly-badge">Solo visualizzazione</span>' : '';
        const folderTag = fld ? `<span class="card-folder-tag"><span class="rail-folder-dot" style="background:${fld.color}"></span><span>${fld.name.replace(/</g, '&lt;')}</span></span>` : '';
        const collabs = Array.isArray(meta?.collaborators) && meta.collaborators.length > 1
          ? `<div class="card-collab-avatars">${meta.collaborators.slice(0, 3).map((c) => `<span class="card-avatar-dot" style="background:${c.color}" title="${(c.name || '').replace(/"/g, '')}">${((c.name || '?')[0] || '?').toUpperCase()}</span>`).join('')}${meta.collaborators.length > 3 ? `<span class="card-avatar-more">+${meta.collaborators.length - 3}</span>` : ''}</div>`
          : '';

        const doOpen = () => { loadDocumentObject(proj, true); showToast(`Aperto: ${proj.title || 'Flowchart'}`); };
        const doDup = () => {
          const list = getLibrary();
          const clone = JSON.parse(JSON.stringify(proj));
          clone.docId = uid('doc'); clone.title = `${proj.title || 'Flowchart'} (copia)`; clone.updatedAt = new Date().toISOString();
          list.unshift(clone); setLibrary(list); renderHomeView(); showToast('Progetto duplicato');
        };
        const doDel = () => {
          const backupProj = JSON.parse(JSON.stringify(proj));
          const prevFolder = homeMeta.projectFolders[proj.docId];
          const wasFav = homeMeta.favorites.includes(proj.docId);
          setLibrary(getLibrary().filter((p) => p.docId !== proj.docId));
          delete homeMeta.projectFolders[proj.docId];
          homeMeta.favorites = homeMeta.favorites.filter((id) => id !== proj.docId);
          saveHomeMeta(); window.FlowCollab?.deleteNativeProject?.(proj.docId); renderHomeView();
          showToast(`"${backupProj.title || 'Progetto'}" eliminato`, {
            label: 'Annulla',
            onClick: () => {
              const cur = getLibrary().filter((p) => p.docId !== backupProj.docId);
              cur.unshift(backupProj); setLibrary(cur);
              if (prevFolder) homeMeta.projectFolders[backupProj.docId] = prevFolder;
              if (wasFav && !homeMeta.favorites.includes(backupProj.docId)) homeMeta.favorites.push(backupProj.docId);
              saveHomeMeta(); renderHomeView();
            },
          });
        };

        if (homeMeta.viewMode === 'list') {
          card.className = 'project-card list-row';
          card.innerHTML = `<div class="list-thumb">${buildThumbnailSvg(proj)}</div><div class="list-info"><div class="project-meta-row"><div class="project-title editable-title" title="Clicca per rinominare"></div>${folderTag}${collabs}</div><div class="project-sub">${nCount} ${nCount === 1 ? 'blocco' : 'blocchi'} · ${formatRelativeDate(proj.updatedAt)}</div></div><div class="list-actions"><button type="button" class="card-star-btn${isStarred ? ' starred' : ''}" title="Preferito">${starSvg(isStarred)}</button><button type="button" class="list-act-btn btn-proj-folder">Cartella</button><button type="button" class="list-act-btn btn-proj-dup">Duplica</button><button type="button" class="list-act-btn danger btn-proj-del" title="Elimina">×</button></div>`;
        } else {
          card.className = 'project-card';
          card.innerHTML = `<div class="project-thumb">${roBadge}<div class="card-top-actions"><button type="button" class="card-star-btn${isStarred ? ' starred' : ''}" title="Preferito">${starSvg(isStarred)}</button><button type="button" class="card-more-btn" title="Azioni">${moreSvg}</button><div class="card-more-menu hidden"><button type="button" class="btn-proj-folder">Sposta in cartella</button><button type="button" class="btn-proj-dup">Duplica</button><button type="button" class="danger btn-proj-del">Elimina</button></div></div>${buildThumbnailSvg(proj)}</div><div class="project-meta"><div class="project-meta-row"><div class="project-title editable-title" title="Clicca per rinominare"></div>${folderTag}${collabs}</div><div class="project-sub">${nCount} ${nCount === 1 ? 'blocco' : 'blocchi'} · ${formatRelativeDate(proj.updatedAt)}</div></div>`;
        }

        const titleEl = card.querySelector('.project-title');
        titleEl.textContent = proj.title || 'Senza titolo';
        titleEl.addEventListener('click', (ev) => { ev.stopPropagation(); startInlineCardRename(titleEl, proj); });

        const moreBtn = card.querySelector('.card-more-btn');
        const moreMenuEl = card.querySelector('.card-more-menu');
        moreBtn?.addEventListener('click', (ev) => {
          ev.stopPropagation();
          const willOpen = moreMenuEl.classList.contains('hidden');
          document.querySelectorAll('.card-more-menu').forEach((m) => m.classList.add('hidden'));
          document.querySelectorAll('.card-more-btn').forEach((b) => b.classList.remove('open'));
          if (willOpen) { moreMenuEl.classList.remove('hidden'); moreBtn.classList.add('open'); }
        });

        card.addEventListener('click', (ev) => { if (!ev.target.closest('button, input, .card-more-menu, .editable-title')) doOpen(); });
        card.querySelector('.card-star-btn')?.addEventListener('click', (ev) => { ev.stopPropagation(); toggleFavorite(proj.docId); });
        card.querySelector('.btn-proj-folder')?.addEventListener('click', (ev) => { ev.stopPropagation(); assignProjectFolder(proj); });
        card.querySelector('.btn-proj-dup')?.addEventListener('click', (ev) => { ev.stopPropagation(); doDup(); });
        card.querySelector('.btn-proj-del')?.addEventListener('click', (ev) => { ev.stopPropagation(); doDel(); });
        homeProjectsGrid.appendChild(card);
      });
    }

    const filteredTemplates = allTemplates.filter((ex) => !query || `${ex.title} ${ex.category} ${ex.description} ${ex.kind || ''} ${ex.difficulty || ''}`.toLowerCase().includes(query));
    const templatesToShow = (!isTemplatesOnly && !query) ? filteredTemplates.slice(0, 4) : filteredTemplates;
    if (homeTemplatesHeading) homeTemplatesHeading.textContent = isTemplatesOnly ? 'Tutti i modelli ed esercizi' : 'Modelli pronti';
    if (btnSeeAllTemplates) btnSeeAllTemplates.classList.toggle('hidden', isTemplatesOnly || Boolean(query) || filteredTemplates.length <= 4);

    homeTemplatesGrid.innerHTML = '';
    templatesToShow.forEach((ex) => {
      const card = document.createElement('article');
      card.className = 'project-card template-card';
      const diffBadge = ex.difficulty ? ` · ${ex.difficulty}` : '';
      card.innerHTML = `<div class="project-thumb"><span class="template-badge">${ex.category}${diffBadge}</span>${buildThumbnailSvg(ex.doc)}<div class="project-thumb-overlay"><button type="button" class="thumb-btn primary btn-tpl-use">Usa modello</button><button type="button" class="thumb-btn btn-tpl-run">Simula</button></div></div><div class="project-meta"><div class="project-title"></div><div class="project-sub"></div></div>`;
      card.querySelector('.project-title').textContent = ex.title;
      card.querySelector('.project-sub').textContent = ex.description;
      const openTemplate = (runSim) => {
        const copy = JSON.parse(JSON.stringify(ex.doc));
        copy.docId = uid('doc');
        loadDocumentObject(copy, true);
        if (runSim) A.openSimulator?.(false);
        showToast(`Modello aperto: ${ex.title}`);
      };
      card.addEventListener('click', (ev) => { if (!ev.target.closest('button')) openTemplate(false); });
      card.querySelector('.btn-tpl-use').addEventListener('click', () => openTemplate(false));
      card.querySelector('.btn-tpl-run').addEventListener('click', () => openTemplate(true));
      homeTemplatesGrid.appendChild(card);
    });
  }

  document.getElementById('btn-new-folder')?.addEventListener('click', async () => {
    const name = await window.FlowDialog.prompt({ title: 'Nuova cartella', message: 'Dai un nome alla nuova cartella:', placeholder: 'es. Vettori, Cicli, Esami', confirmText: 'Crea cartella' });
    if (!name || !name.trim()) return;
    const fld = { id: uid('fld'), name: name.trim().slice(0, 28), color: FOLDER_COLORS[homeMeta.folders.length % FOLDER_COLORS.length] };
    homeMeta.folders.push(fld); saveHomeMeta(); homeActiveTab = `folder:${fld.id}`; renderHomeView();
  });
  homeSortSelect?.addEventListener('change', () => { homeMeta.sortBy = homeSortSelect.value; saveHomeMeta(); renderHomeView(); });
  document.querySelectorAll('.home-view-btn').forEach((btn) => {
    btn.addEventListener('click', () => { homeMeta.viewMode = btn.dataset.viewMode === 'list' ? 'list' : 'grid'; saveHomeMeta(); renderHomeView(); });
  });
  btnSeeAllTemplates?.addEventListener('click', () => { homeActiveTab = 'templates'; renderHomeView(); });
  document.addEventListener('click', (e) => {
    if (!e.target.closest?.('.card-top-actions')) {
      document.querySelectorAll('.card-more-menu').forEach((m) => m.classList.add('hidden'));
      document.querySelectorAll('.card-more-btn').forEach((b) => b.classList.remove('open'));
    }
  });

  function isHomeVisible() { return Boolean(dom.homeView && !dom.homeView.classList.contains('hidden')); }

  function showHomeView(tab = 'projects') {
    if (tab === 'templates' && window.FlowSettings?.isSchoolBlocked?.('templates')) tab = 'projects';
    A.closeInlineEditor?.(true); A.closePortQuickMenu?.(); A.closeContextMenu?.(); A.stopSimulator?.(true);
    if (state.nodes.length > 0) syncCurrentDocToProjects(serializeDocument());
    homeActiveTab = tab;
    dom.editorView?.classList.add('hidden');
    dom.homeView?.classList.remove('hidden');
    dom.homeView?.classList.remove('view-enter');
    void dom.homeView?.offsetWidth;
    dom.homeView?.classList.add('view-enter');
    try { sessionStorage.setItem('flowdraw_view', 'home'); } catch (_) {}
    renderHomeView();
  }

  function showEditorView() {
    dom.homeView?.classList.add('hidden');
    dom.editorView?.classList.remove('hidden');
    dom.editorView?.classList.remove('view-enter');
    void dom.editorView?.offsetWidth;
    dom.editorView?.classList.add('view-enter');
    try { sessionStorage.setItem('flowdraw_view', 'editor'); } catch (_) {}
    requestAnimationFrame(() => { A.updateViewportTransform(); A.renderMinimap(); });
  }

  function createBlankProject(withStarter = false) {
    A.stopSimulator?.(true);
    const nodes = [];
    if (withStarter) {
      nodes.push(A.createNodeData('vartable', 200, 140));
      nodes.push(A.createNodeData('oval', 540, 100, 'INIZIO'));
    }
    loadDocumentObject({ format: 'flowdraw', version: 3, docId: uid('doc'), title: 'Nuovo Flowchart', problemText: '', arrowMode: 'auto', nodes, edges: [] }, true);
    showToast('Nuovo progetto creato');
  }

  dom.btnGoHome?.addEventListener('click', () => showHomeView('projects'));
  btnBackToEditor?.addEventListener('click', showEditorView);
  homeSearchInput?.addEventListener('input', renderHomeView);
  document.querySelectorAll('[data-home-tab]').forEach((btn) => btn.addEventListener('click', () => { homeActiveTab = btn.dataset.homeTab; renderHomeView(); }));
  document.getElementById('rail-btn-create')?.addEventListener('click', () => createBlankProject(false));
  document.getElementById('rail-btn-import-code')?.addEventListener('click', () => A.openImportCodeModal?.());
  document.getElementById('rail-btn-open-file')?.addEventListener('click', () => { dom.fileInput.value = ''; dom.fileInput.click(); });
  document.getElementById('rail-btn-settings')?.addEventListener('click', () => window.FlowSettings?.openSettingsModal());
  document.getElementById('rail-btn-theme')?.addEventListener('click', () => { if (window.FlowSettings) window.FlowSettings.set('theme', window.FlowSettings.resolveTheme() === 'dark' ? 'light' : 'dark'); });
  document.getElementById('quick-tile-blank')?.addEventListener('click', () => createBlankProject(false));
  document.getElementById('quick-tile-notebook')?.addEventListener('click', () => createBlankProject(true));
  document.getElementById('quick-tile-join')?.addEventListener('click', () => { showEditorView(); window.FlowCollab?.openPopover?.(); setTimeout(() => document.getElementById('collab-join-input')?.focus(), 60); });
  document.getElementById('quick-tile-code')?.addEventListener('click', () => A.openImportCodeModal?.());

  document.getElementById('btn-quick-start-inizio')?.addEventListener('click', () => {
    const rect = dom.svg.getBoundingClientRect();
    const center = A.screenToWorld(rect.left + rect.width / 2, rect.top + 120);
    const n = A.addNode('oval', center.x, center.y, 'INIZIO');
    if (n) { A.setSingleSelection(n.id); A.render(); }
  });
  document.getElementById('btn-quick-import-code')?.addEventListener('click', () => A.openImportCodeModal?.());
  document.getElementById('btn-quick-open-home')?.addEventListener('click', () => showHomeView('templates'));

  window.__hydrateNativeProjects = (nativeDocs) => {
    if (!Array.isArray(nativeDocs) || nativeDocs.length === 0) return;
    const list = getLibrary();
    const known = new Set(list.map((p) => p.docId));
    let added = 0;
    for (const raw of nativeDocs) {
      if (raw && raw.docId && !known.has(raw.docId) && Array.isArray(raw.nodes)) {
        list.push(raw); known.add(raw.docId); added++;
      }
    }
    if (added > 0) {
      list.sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')));
      setLibrary(list);
      if (isHomeVisible()) renderHomeView();
    }
  };

  Object.assign(A, {
    isHomeVisible,
    showHomeView,
    showEditorView,
    renderHomeView,
    createBlankProject,
    buildThumbnailSvg,
  });
})();
