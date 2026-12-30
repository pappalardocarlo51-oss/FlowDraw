(() => {
  'use strict';

  const A = window.FlowApp;
  if (!A) throw new Error('FlowApp modules not loaded before app.js');

  const { state, dom, uid, clamp, SVG_NS } = A;
  const {
    svg, canvasWrapper, docTitleInput, selectArrowMode, tracciaTextarea, codePaneTabs,
  } = dom;

  // --- Initial Load ---
  function init() {
    if (typeof A.initLibraryDB === 'function') {
      A.initLibraryDB().then(() => {
        if (A.isHomeVisible()) A.renderHomeView();
      }).catch(() => {});
    }

    if (window.FlowSettings) {
      window.FlowSettings.init({
        onApply: (cfg) => {
          if (cfg && cfg.defaultCodeLang) {
            A.setActiveCodeLang(cfg.defaultCodeLang);
            codePaneTabs?.querySelectorAll('.code-tab').forEach((t) => t.classList.toggle('active', t.dataset.lang === cfg.defaultCodeLang));
          }
          A.render();
          if (A.isHomeVisible()) A.renderHomeView();
        },
        getDoc: () => A.serializeDocument(),
        loadDoc: (d) => A.loadDocumentObject(d, true),
        getNodes: () => state.nodes,
        addNote: () => {
          const rect = svg.getBoundingClientRect();
          const center = A.screenToWorld(rect.left + rect.width / 2, rect.top + rect.height / 2);
          const pos = A.findSmartSpawnPosition('note', center.x, center.y);
          return A.addNode('note', pos.x, pos.y, '');
        },
        focusNode: (id) => A.focusAndSelectNode(id),
        deleteNode: (id) => {
          state.nodes = state.nodes.filter((n) => n.id !== id);
          state.edges = state.edges.filter((e) => e.from !== id && e.to !== id);
          A.clearSelection();
          A.pushHistory();
          A.render();
        },
        clearHistory: () => {
          const cur = state.history[state.historyIndex];
          state.history = cur ? [cur] : [];
          state.historyIndex = state.history.length - 1;
          A.updateHistoryButtons();
          A.showToast('Cronologia svuotata');
        },
        getHistoryInfo: () => ({ count: state.history.length, index: state.historyIndex }),
        commitHistory: () => A.pushHistory(),
        autosave: () => A.autosave(),
        showToast: A.showToast,
      });
    }

    let loaded = false;
    let openedFromShare = false;
    const sharedDoc = window.FlowSettings ? window.FlowSettings.tryDecodeShareHash() : null;
    if (sharedDoc) {
      A.loadDocumentObject(sharedDoc, false);
      state.docId = uid('doc');
      loaded = true;
      openedFromShare = true;
      A.showToast('Flowchart condiviso caricato dal link!');
    } else {
      try {
        const saved = localStorage.getItem(A.AUTOSAVE_KEY);
        if (saved) {
          const parsed = window.FlowSettings?.inflateDocument ? window.FlowSettings.inflateDocument(JSON.parse(saved)) : JSON.parse(saved);
          if (parsed && Array.isArray(parsed.nodes) && Array.isArray(parsed.edges)) {
            state.docId = parsed.docId || uid('doc');
            state.title = parsed.title || 'Nuovo Flowchart';
            state.problemText = parsed.problemText || '';
            state.arrowMode = parsed.arrowMode || 'auto';
            state.codeMode = parsed.codeMode === 'auto' || parsed.codeMode === 'practice' ? parsed.codeMode : null;
            state.codeDrafts = parsed.codeDrafts && typeof parsed.codeDrafts === 'object' ? { ...parsed.codeDrafts } : {};
            state.subprograms = Array.isArray(parsed.subprograms) ? parsed.subprograms : [];
            state.activeTab = 'main';
            state.testCases = Array.isArray(parsed.testCases) ? parsed.testCases : [];
            state.nodes = parsed.nodes;
            state.edges = parsed.edges;
            if (docTitleInput) docTitleInput.value = state.title;
            if (selectArrowMode) selectArrowMode.value = state.arrowMode;
            if (tracciaTextarea) tracciaTextarea.value = state.problemText;
            loaded = true;
          }
        }
      } catch (_) {}
    }

    A.pushHistory();
    A.render();
    A.runValidationCheck();

    // Initialize Real-Time Collaboration Engine (Rust WS / Free Cloud Relay)
    let joinedRoom = false;
    if (window.FlowCollab) {
      window.FlowCollab.init({
        worldToScreen: (wx, wy) => ({
          x: wx * state.zoom + state.panX,
          y: wy * state.zoom + state.panY,
        }),
        getNodeRectScreen: (nid) => {
          const n = A.getNode(nid);
          if (!n) return null;
          return {
            x: n.x * state.zoom + state.panX,
            y: n.y * state.zoom + state.panY,
            w: n.width * state.zoom,
            h: n.height * state.zoom,
          };
        },
        getCompactDoc: () => {
          const full = A.serializeDocument();
          return window.FlowSettings?.serializeCompactDoc ? window.FlowSettings.serializeCompactDoc(full) : full;
        },
        applyRemoteDoc: (raw) => {
          try {
            const doc = window.FlowSettings?.inflateDocument ? window.FlowSettings.inflateDocument(raw) : raw;
            if (!doc || !Array.isArray(doc.nodes) || !Array.isArray(doc.edges)) return;
            state.docId = doc.docId || state.docId;
            state.title = doc.title || 'Flowchart Live';
            state.problemText = doc.problemText || '';
            state.arrowMode = doc.arrowMode || 'auto';
            state.nodes = doc.nodes;
            state.edges = doc.edges;
            if (Array.isArray(doc.subprograms)) state.subprograms = doc.subprograms;
            if (docTitleInput) docTitleInput.value = state.title;
            if (selectArrowMode) selectArrowMode.value = state.arrowMode;
            if (tracciaTextarea) tracciaTextarea.value = state.problemText;
            A.syncPrimarySelection();
            A.render();
          } catch (_) {}
        },
        applyRemoteOp: (op) => {
          if (typeof A.applyCollabOp === 'function') A.applyCollabOp(op);
        },
        getCurrentDocId: () => state.docId,
        panToWorldPoint: (wx, wy) => {
          const rect = canvasWrapper.getBoundingClientRect();
          state.panX = rect.width / 2 - wx * state.zoom;
          state.panY = rect.height / 2 - wy * state.zoom;
          A.updateViewportTransform();
        },
        panToNodeId: (nid) => {
          const n = A.getNode(nid);
          if (!n) return;
          const rect = canvasWrapper.getBoundingClientRect();
          state.panX = rect.width / 2 - (n.x + n.width / 2) * state.zoom;
          state.panY = rect.height / 2 - (n.y + n.height / 2) * state.zoom;
          A.updateViewportTransform();
        },
        showToast: A.showToast,
      });
      joinedRoom = window.FlowCollab.tryJoinFromHash();
    }

    let lastView = 'home';
    try { lastView = sessionStorage.getItem('flowdraw_view') || 'home'; } catch (_) {}

    if (joinedRoom || openedFromShare || lastView === 'editor') {
      A.showEditorView();
      if (loaded && state.nodes.length > 0 && !joinedRoom) A.zoomToFit();
    } else {
      A.showHomeView('projects');
    }
  }

  // =========================================================================
  // UNIVERSAL CUSTOM DROPDOWNS (Auto-upgrades every <select> in the entire app)
  // =========================================================================
  const cselectMap = new WeakMap();
  let activeCSelect = null;
  let activeCMenu = null;
  const nativeSelectValDesc = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value');

  function closeCustomSelect() {
    if (activeCMenu) { activeCMenu.remove(); activeCMenu = null; }
    if (activeCSelect) {
      const trig = cselectMap.get(activeCSelect);
      if (trig) trig.classList.remove('open');
      activeCSelect = null;
    }
  }

  function syncCustomSelectLabel(sel) {
    const trig = cselectMap.get(sel);
    if (!trig) return;
    const lbl = trig.querySelector('.cselect-label');
    const opt = sel.options[sel.selectedIndex] || sel.options[0];
    if (lbl) lbl.textContent = opt ? opt.textContent : '';
    trig.disabled = sel.disabled;
    trig.title = sel.title || (opt ? opt.textContent : '');
  }

  function openCustomSelect(sel, trig) {
    if (sel.disabled) return;
    if (activeCSelect === sel) { closeCustomSelect(); return; }
    closeCustomSelect();

    activeCSelect = sel;
    trig.classList.add('open');

    const menu = document.createElement('div');
    menu.className = 'cselect-menu';
    menu.setAttribute('role', 'listbox');

    const checkSvg = '<svg class="cselect-check" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>';

    Array.from(sel.options).forEach((opt, idx) => {
      if (opt.hidden) return;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `cselect-option${idx === sel.selectedIndex ? ' selected' : ''}`;
      btn.setAttribute('role', 'option');
      btn.setAttribute('aria-selected', idx === sel.selectedIndex ? 'true' : 'false');
      const span = document.createElement('span');
      span.textContent = opt.textContent;
      btn.appendChild(span);
      if (idx === sel.selectedIndex) btn.insertAdjacentHTML('beforeend', checkSvg);
      btn.addEventListener('click', (ev) => {
        ev.stopPropagation();
        const changed = sel.selectedIndex !== idx;
        sel.selectedIndex = idx;
        syncCustomSelectLabel(sel);
        closeCustomSelect();
        if (changed) sel.dispatchEvent(new Event('change', { bubbles: true }));
      });
      menu.appendChild(btn);
    });

    document.body.appendChild(menu);
    activeCMenu = menu;

    const r = trig.getBoundingClientRect();
    const mw = Math.max(r.width, menu.offsetWidth || 160);
    const mh = Math.min(260, menu.offsetHeight || 160);
    const left = clamp(r.left, 8, window.innerWidth - mw - 8);
    const fitsBelow = (r.bottom + 5 + mh) <= window.innerHeight - 8;
    const top = fitsBelow ? (r.bottom + 5) : Math.max(8, r.top - mh - 5);
    menu.style.left = `${left}px`;
    menu.style.top = `${top}px`;
    menu.style.minWidth = `${Math.round(r.width)}px`;
  }

  function upgradeSelect(sel) {
    if (!sel || sel.tagName !== 'SELECT' || cselectMap.has(sel)) return;
    if (sel.classList.contains('hidden') || sel.getAttribute('aria-hidden') === 'true') return;
    sel.classList.add('cselect-native');
    const trig = document.createElement('button');
    trig.type = 'button';
    trig.className = 'cselect-trigger';
    trig.innerHTML = '<span class="cselect-label"></span><svg class="cselect-chevron" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg>';
    sel.insertAdjacentElement('afterend', trig);
    cselectMap.set(sel, trig);

    if (nativeSelectValDesc && nativeSelectValDesc.set) {
      Object.defineProperty(sel, 'value', {
        configurable: true,
        get() { return nativeSelectValDesc.get.call(this); },
        set(v) {
          nativeSelectValDesc.set.call(this, v);
          syncCustomSelectLabel(this);
        },
      });
    }

    syncCustomSelectLabel(sel);
    trig.addEventListener('click', (e) => {
      e.stopPropagation();
      openCustomSelect(sel, trig);
    });
    sel.addEventListener('change', () => syncCustomSelectLabel(sel));
  }

  function initCustomSelects() {
    document.querySelectorAll('select').forEach(upgradeSelect);
    const obs = new MutationObserver((mutations) => {
      for (const m of mutations) {
        for (const node of m.addedNodes) {
          if (node.nodeType !== 1 || node.namespaceURI === SVG_NS) continue;
          if (node.tagName === 'SELECT') upgradeSelect(node);
          else if (node.querySelectorAll) node.querySelectorAll('select').forEach(upgradeSelect);
        }
      }
    });
    obs.observe(document.body, { childList: true, subtree: true });

    document.addEventListener('click', (e) => {
      if (activeCMenu && !activeCMenu.contains(e.target) && !cselectMap.get(activeCSelect)?.contains(e.target)) {
        closeCustomSelect();
      }
    });
    window.addEventListener('resize', closeCustomSelect);
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && activeCMenu) {
        e.stopPropagation();
        closeCustomSelect();
      }
    }, true);
  }

  // Adaptive Display Refresh Rate Detection (60 / 120 / 144 / 165 / 240 Hz)
  window.__displayHz = 60;
  (function detectDisplayHz() {
    let frames = 0;
    let firstTs = 0;
    const sample = (ts) => {
      if (!firstTs) firstTs = ts;
      else frames++;
      if (frames >= 24) {
        const dt = (ts - firstTs) / frames;
        if (dt > 1) {
          const rawHz = 1000 / dt;
          const std = [60, 75, 90, 120, 144, 165, 240, 360];
          const best = std.reduce((a, b) => (Math.abs(b - rawHz) < Math.abs(a - rawHz) ? b : a), 60);
          window.__displayHz = best;
          document.documentElement.dataset.hz = String(best);
        }
        return;
      }
      requestAnimationFrame(sample);
    };
    requestAnimationFrame(sample);
  })();

  initCustomSelects();
  init();

  // Reveal native desktop window only after the first full paint (zero white flash)
  if (window.ipc && typeof window.ipc.postMessage === 'function') {
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        try { window.ipc.postMessage(JSON.stringify({ cmd: 'win_ready' })); } catch (_) {}
      });
    });
  }
})();
