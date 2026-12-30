(() => {
  'use strict';

  const SVG_NS = 'http://www.w3.org/2000/svg';
  const GRID_SIZE = 20;
  const AUTOSAVE_KEY = 'flowdraw_autosave_v1';
  const LIBRARY_KEY = 'flowdraw_library_v1';
  const IDB_NAME = 'FlowDrawDB';
  const IDB_VERSION = 1;
  const IDB_STORE = 'projects';

  const SHAPE_DEFAULTS = {
    rect:          { w: 160, h: 72,  fill: '#eef2ff', stroke: '#4f46e5', textColor: '#1e293b' },
    rounded:       { w: 160, h: 72,  fill: '#ecfdf5', stroke: '#10b981', textColor: '#1e293b' },
    oval:          { w: 160, h: 64,  fill: '#f0f9ff', stroke: '#0284c7', textColor: '#1e293b' },
    diamond:       { w: 160, h: 100, fill: '#fffbeb', stroke: '#d97706', textColor: '#1e293b' },
    input:         { w: 180, h: 68,  fill: '#fdf2f8', stroke: '#db2777', textColor: '#1e293b' },
    output:        { w: 180, h: 68,  fill: '#f0fdf4', stroke: '#16a34a', textColor: '#1e293b' },
    for:           { w: 200, h: 68,  fill: '#ecfeff', stroke: '#0891b2', textColor: '#1e293b' },
    call:          { w: 190, h: 68,  fill: '#f0fdfa', stroke: '#0d9488', textColor: '#1e293b' },
    while_block:   { w: 160, h: 100, fill: '#eff6ff', stroke: '#2563eb', textColor: '#1e293b' },
    dowhile_block: { w: 160, h: 100, fill: '#fef3c7', stroke: '#b45309', textColor: '#1e293b' },
    connector:     { w: 48,  h: 48,  fill: '#f5f3ff', stroke: '#7c3aed', textColor: '#5b21b6' },
    vartable:      { w: 320, h: 112, fill: '#ffffff', stroke: '#475569', textColor: '#0f172a' },
    prompt:        { w: 300, h: 68,  fill: 'transparent', stroke: 'transparent', textColor: '#0f172a' },
    parallelogram: { w: 180, h: 68,  fill: '#fdf2f8', stroke: '#db2777', textColor: '#1e293b' },
    circle:        { w: 100, h: 100, fill: '#f5f3ff', stroke: '#7c3aed', textColor: '#1e293b' },
    triangle:      { w: 140, h: 110, fill: '#fef2f2', stroke: '#dc2626', textColor: '#1e293b' },
    hexagon:       { w: 160, h: 76,  fill: '#ecfeff', stroke: '#0891b2', textColor: '#1e293b' },
    cylinder:      { w: 140, h: 96,  fill: '#f1f5f9', stroke: '#475569', textColor: '#1e293b' },
    note:          { w: 160, h: 76,  fill: '#fefce8', stroke: '#ca8a04', textColor: '#713f12' },
    junction:      { w: 12,  h: 12,  fill: '#4f46e5', stroke: '#4f46e5', textColor: '#1e293b' },
  };

  function uid(prefix = 'id') {
    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  }

  const state = {
    docId: uid('doc'),
    title: 'Nuovo Flowchart',
    problemText: '',
    arrowMode: 'auto',
    codeMode: null,
    codeDrafts: {},
    nodes: [],
    edges: [],
    selectedNodeId: null,
    selectedNodeIds: new Set(),
    selectedEdgeId: null,
    errorNodeId: null,
    simActiveNodeId: null,
    simFlashNodeId: null,
    simFlashType: null,
    breakpoints: new Set(),
    panX: 0,
    panY: 0,
    zoom: 1,
    snapToGrid: true,
    history: [],
    historyIndex: -1,
  };

  const runtime = {
    interaction: null,
    editingTarget: null,
    quickMenuContext: null,
    clipboard: null,
    spacePressed: false,
    alignGuides: [],
    draggingPayload: null,
  };

  const $ = (id) => document.getElementById(id);
  const svg = $('canvas-svg');
  const dom = {
    homeView: $('home-view'),
    editorView: $('editor-view'),
    btnGoHome: $('btn-go-home'),
    canvasWrapper: $('canvas-wrapper'),
    svg,
    svgDefs: svg ? svg.querySelector('defs') : null,
    dotGrid: $('dot-grid'),
    squareGrid: $('square-grid'),
    viewport: $('viewport'),
    edgesLayer: $('edges-layer'),
    nodesLayer: $('nodes-layer'),
    overlayLayer: $('overlay-layer'),
    inlineEditor: $('inline-editor'),
    portQuickMenu: $('port-quick-menu'),
    docTitleInput: $('doc-title'),
    tracciaTextarea: $('traccia-textarea'),
    btnNew: $('btn-new'),
    btnOpen: $('btn-open'),
    btnSave: $('btn-save'),
    btnImportCode: $('btn-import-code'),
    btnAutoLayout: $('btn-auto-layout'),
    btnSimulate: $('btn-simulate'),
    btnCmdPalette: $('btn-cmd-palette'),
    btnUndo: $('btn-undo'),
    btnRedo: $('btn-redo'),
    btnSnap: $('btn-snap'),
    selectArrowMode: $('select-arrow-mode'),
    btnExportMenu: $('btn-export-menu'),
    exportMenu: $('export-menu'),
    btnExportPng: $('btn-export-png'),
    btnExportSvg: $('btn-export-svg'),
    btnExportMermaid: $('btn-export-mermaid'),
    btnShareQuick: $('btn-share-quick'),
    btnPrintDiagram: $('btn-print-diagram'),
    btnCodegen: $('btn-codegen'),
    codePane: $('code-pane'),
    codePaneTabs: $('code-pane-tabs'),
    codePaneError: $('code-pane-error'),
    codePaneLines: $('code-pane-lines'),
    btnCloseCodePane: $('btn-close-code-pane'),
    btnCopyCode: $('btn-copy-code'),
    btnDownloadCode: $('btn-download-code'),
    importCodeModal: $('import-code-modal'),
    btnCloseImportCode: $('btn-close-import-code'),
    importCodeLang: $('import-code-lang'),
    importCodeError: $('import-code-error'),
    importCodeInput: $('import-code-input'),
    btnRunImportCode: $('btn-run-import-code'),
    mermaidModal: $('mermaid-modal'),
    btnCloseMermaid: $('btn-close-mermaid'),
    mermaidOutput: $('mermaid-output'),
    btnCopyMermaid: $('btn-copy-mermaid'),
    btnDownloadMermaid: $('btn-download-mermaid'),
    cmdPaletteModal: $('cmd-palette-modal'),
    cmdPaletteInput: $('cmd-palette-input'),
    cmdPaletteList: $('cmd-palette-list'),
    contextMenu: $('context-menu'),
    emptyStateEl: $('empty-state'),
    btnToggleMinimap: $('btn-toggle-minimap'),
    minimapBox: $('minimap-box'),
    minimapSvg: $('minimap-svg'),
    statusValidationPill: $('status-validation-pill'),
    statusCounts: $('status-counts'),
    statusValidText: $('status-valid-text'),
    btnZoomOut: $('btn-zoom-out'),
    btnZoomIn: $('btn-zoom-in'),
    btnZoomFit: $('btn-zoom-fit'),
    zoomLabel: $('zoom-label'),
    inspectorTitle: $('inspector-title'),
    inspectorEmpty: $('inspector-empty'),
    inspectorMulti: $('inspector-multi'),
    multiCount: $('multi-count'),
    btnMultiDuplicate: $('btn-multi-duplicate'),
    btnMultiDelete: $('btn-multi-delete'),
    inspectorNode: $('inspector-node'),
    inspectorEdge: $('inspector-edge'),
    fieldIoSwitch: $('field-io-switch'),
    fieldNodeType: $('field-node-type'),
    propType: $('prop-type'),
    fieldDiamondSwap: $('field-diamond-swap'),
    btnSwapVf: $('btn-swap-vf'),
    fieldPropText: $('field-prop-text'),
    fieldNodeColors: $('field-node-colors'),
    fieldPropFill: $('field-prop-fill'),
    fieldPropStroke: $('field-prop-stroke'),
    fieldColorSwatches: $('field-color-swatches'),
    fieldNodeTypography: $('field-node-typography'),
    fieldPropStrokeWidth: $('field-prop-stroke-width'),
    fieldPropHeight: $('field-prop-height'),
    propText: $('prop-text'),
    propFill: $('prop-fill'),
    propStroke: $('prop-stroke'),
    propTextColor: $('prop-text-color'),
    propFontSize: $('prop-font-size'),
    propStrokeWidth: $('prop-stroke-width'),
    propWidth: $('prop-width'),
    propHeight: $('prop-height'),
    btnDuplicateNode: $('btn-duplicate-node'),
    btnDeleteNode: $('btn-delete-node'),
    edgeLabelInput: $('edge-label'),
    edgeStyleSelect: $('edge-style'),
    edgeArrowSelect: $('edge-arrow'),
    edgeColorInput: $('edge-color'),
    edgeDashedSelect: $('edge-dashed'),
    btnReverseEdge: $('btn-reverse-edge'),
    btnResetEdgeRoute: $('btn-reset-edge-route'),
    btnDeleteEdge: $('btn-delete-edge'),
    fileInput: $('file-input'),
    toastEl: $('toast'),
  };

  let toastTimer = null;
  let autosaveTimer = null;

  function snap(val) {
    if (!state.snapToGrid) return Math.round(val);
    return Math.round(val / GRID_SIZE) * GRID_SIZE;
  }

  function clamp(val, min, max) {
    return Math.max(min, Math.min(max, val));
  }

  function createSvgEl(tag, attrs = {}) {
    const el = document.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs)) {
      el.setAttribute(k, String(v));
    }
    return el;
  }

  function showToast(msg, action = null) {
    if (!dom.toastEl) return;
    dom.toastEl.innerHTML = '';
    const span = document.createElement('span');
    span.textContent = msg;
    dom.toastEl.appendChild(span);
    if (action && action.label && typeof action.onClick === 'function') {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'toast-action-btn';
      btn.textContent = action.label;
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        action.onClick();
        dom.toastEl.classList.add('hidden');
      });
      dom.toastEl.appendChild(btn);
    }
    dom.toastEl.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      dom.toastEl.classList.add('hidden');
    }, action ? 6000 : 2400);
  }

  function screenToWorld(clientX, clientY) {
    const rect = dom.svg.getBoundingClientRect();
    return {
      x: (clientX - rect.left - state.panX) / state.zoom,
      y: (clientY - rect.top - state.panY) / state.zoom,
    };
  }

  function worldToScreen(wx, wy) {
    return {
      x: wx * state.zoom + state.panX,
      y: wy * state.zoom + state.panY,
    };
  }

  function guardReadOnly() {
    if (window.FlowCollab && window.FlowCollab.isReadOnly()) {
      showToast('Solo lettura');
      return true;
    }
    return false;
  }

  function getNode(id) {
    return state.nodes.find((n) => n.id === id) || null;
  }

  function getEdge(id) {
    return state.edges.find((e) => e.id === id) || null;
  }

  function setSingleSelection(nodeId) {
    state.selectedNodeIds.clear();
    if (nodeId) state.selectedNodeIds.add(nodeId);
    state.selectedNodeId = nodeId || null;
    if (nodeId) state.selectedEdgeId = null;
    window.FlowCollab?.notifySelection(Array.from(state.selectedNodeIds), null);
  }

  function clearSelection() {
    state.selectedNodeIds.clear();
    state.selectedNodeId = null;
    state.selectedEdgeId = null;
    window.FlowCollab?.notifySelection([], null);
  }

  function syncPrimarySelection() {
    for (const id of Array.from(state.selectedNodeIds)) {
      if (!getNode(id)) state.selectedNodeIds.delete(id);
    }
    state.selectedNodeId = state.selectedNodeIds.size === 1
      ? Array.from(state.selectedNodeIds)[0]
      : null;
  }

  // =========================================================================
  // IndexedDB Project Library (Unlimited Storage + Transparent localStorage Migration)
  // =========================================================================
  let idbConn = null;
  let idbInitPromise = null;
  let libraryCache = readLegacyLocalLibrary();

  function readLegacyLocalLibrary() {
    try {
      const raw = localStorage.getItem(LIBRARY_KEY);
      if (!raw) return [];
      const arr = JSON.parse(raw);
      return Array.isArray(arr) ? arr : [];
    } catch (_) {
      return [];
    }
  }

  function sortLibraryInPlace(list) {
    list.sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')));
    return list;
  }

  function openLibraryIDB() {
    if (typeof indexedDB === 'undefined') return Promise.resolve(null);
    if (idbConn) return Promise.resolve(idbConn);
    return new Promise((resolve) => {
      try {
        const req = indexedDB.open(IDB_NAME, IDB_VERSION);
        req.onupgradeneeded = (ev) => {
          const db = ev.target.result;
          if (!db.objectStoreNames.contains(IDB_STORE)) {
            db.createObjectStore(IDB_STORE, { keyPath: 'docId' });
          }
        };
        req.onsuccess = () => {
          idbConn = req.result;
          resolve(idbConn);
        };
        req.onerror = () => resolve(null);
      } catch (_) {
        resolve(null);
      }
    });
  }

  function idbGetAll(db) {
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(IDB_STORE, 'readonly');
        const req = tx.objectStore(IDB_STORE).getAll();
        req.onsuccess = () => resolve(Array.isArray(req.result) ? req.result : []);
        req.onerror = () => resolve([]);
      } catch (_) {
        resolve([]);
      }
    });
  }

  function idbPutMany(db, items) {
    return new Promise((resolve) => {
      if (!db || !items.length) { resolve(true); return; }
      try {
        const tx = db.transaction(IDB_STORE, 'readwrite');
        const store = tx.objectStore(IDB_STORE);
        for (const it of items) {
          if (it && it.docId) store.put(it);
        }
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => resolve(false);
      } catch (_) {
        resolve(false);
      }
    });
  }

  function idbReplaceAll(db, items) {
    return new Promise((resolve) => {
      if (!db) { resolve(false); return; }
      try {
        const tx = db.transaction(IDB_STORE, 'readwrite');
        const store = tx.objectStore(IDB_STORE);
        store.clear();
        for (const it of items) {
          if (it && it.docId) store.put(it);
        }
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => resolve(false);
      } catch (_) {
        resolve(false);
      }
    });
  }

  async function initLibraryDB() {
    if (idbInitPromise) return idbInitPromise;
    idbInitPromise = (async () => {
      const db = await openLibraryIDB();
      if (!db) return libraryCache;

      const existing = await idbGetAll(db);
      const legacy = readLegacyLocalLibrary();
      const map = new Map();
      for (const item of existing) {
        if (item && item.docId) map.set(item.docId, item);
      }

      const toMigrate = [];
      for (const item of legacy) {
        if (!item) continue;
        if (!item.docId) item.docId = uid('doc');
        const cur = map.get(item.docId);
        if (!cur || String(item.updatedAt || '') > String(cur.updatedAt || '')) {
          map.set(item.docId, item);
          toMigrate.push(item);
        }
      }

      if (toMigrate.length > 0) {
        await idbPutMany(db, toMigrate);
        try { localStorage.removeItem(LIBRARY_KEY); } catch (_) {}
      }

      libraryCache = sortLibraryInPlace(Array.from(map.values()));
      if (window.FlowApp?.isHomeVisible?.()) window.FlowApp.renderHomeView?.();
      return libraryCache;
    })();
    return idbInitPromise;
  }

  function getLibrary() {
    return libraryCache.slice();
  }

  function setLibrary(items) {
    const clean = (Array.isArray(items) ? items : []).map((it) => {
      if (it && !it.docId) it.docId = uid('doc');
      return it;
    }).filter(Boolean);
    libraryCache = clean;

    if (typeof indexedDB !== 'undefined') {
      openLibraryIDB().then((db) => {
        if (db) {
          idbReplaceAll(db, clean);
        } else {
          try { localStorage.setItem(LIBRARY_KEY, JSON.stringify(clean)); } catch (_) {}
        }
      });
      return true;
    }

    try {
      localStorage.setItem(LIBRARY_KEY, JSON.stringify(clean));
      return true;
    } catch (_) {
      showToast('Spazio archivio browser quasi esaurito: esporta come file .flowdraw.');
      return false;
    }
  }

  function syncCurrentDocToProjects(doc) {
    if (!doc || !Array.isArray(doc.nodes) || doc.nodes.length === 0) return;
    const compact = window.FlowSettings?.serializeCompactDoc ? window.FlowSettings.serializeCompactDoc(doc) : doc;
    if (!compact.docId) compact.docId = uid('doc');
    const list = getLibrary();
    const idx = list.findIndex((i) => i.docId === compact.docId);
    if (idx >= 0) list.splice(idx, 1);
    list.unshift(compact);
    setLibrary(list);
    window.FlowCollab?.saveProjectToRustDisk?.(compact);
  }

  // =========================================================================
  // History (Undo / Redo) & Document Serialization
  // =========================================================================
  function updateHistoryButtons() {
    if (dom.btnUndo) dom.btnUndo.disabled = state.historyIndex <= 0;
    if (dom.btnRedo) dom.btnRedo.disabled = state.historyIndex >= state.history.length - 1;
  }

  function pushHistory() {
    state.errorNodeId = null;
    const snapshot = JSON.stringify({
      title: state.title,
      problemText: state.problemText,
      arrowMode: state.arrowMode,
      nodes: state.nodes,
      edges: state.edges,
    });
    if (state.historyIndex >= 0 && state.history[state.historyIndex] === snapshot) {
      return;
    }
    const maxHistory = (window.FlowSettings && window.FlowSettings.get().historyLimit) || 60;
    state.history = state.history.slice(0, state.historyIndex + 1);
    state.history.push(snapshot);
    while (state.history.length > maxHistory) {
      state.history.shift();
    }
    state.historyIndex = state.history.length - 1;
    updateHistoryButtons();
    autosave();
    window.FlowCollab?.notifyDocChanged();
  }

  function restoreSnapshot(jsonStr) {
    const data = JSON.parse(jsonStr);
    state.title = data.title || 'Nuovo Flowchart';
    state.problemText = typeof data.problemText === 'string' ? data.problemText : '';
    state.arrowMode = data.arrowMode || 'auto';
    state.nodes = data.nodes || [];
    state.edges = data.edges || [];
    syncPrimarySelection();
    if (!getEdge(state.selectedEdgeId)) state.selectedEdgeId = null;
    if (dom.docTitleInput) dom.docTitleInput.value = state.title;
    window.FlowCollab?.setDesktopWindowTitle?.(state.title);
    if (dom.tracciaTextarea) dom.tracciaTextarea.value = state.problemText;
    if (dom.selectArrowMode) dom.selectArrowMode.value = state.arrowMode;
    updateHistoryButtons();
    autosave();
    window.FlowApp.render?.();
    window.FlowApp.runValidationCheck?.();
  }

  function undo() {
    if (guardReadOnly()) return;
    if (state.historyIndex <= 0) return;
    window.FlowApp.closeInlineEditor?.(true);
    state.historyIndex--;
    restoreSnapshot(state.history[state.historyIndex]);
    window.FlowCollab?.notifyDocChanged();
  }

  function redo() {
    if (guardReadOnly()) return;
    if (state.historyIndex >= state.history.length - 1) return;
    window.FlowApp.closeInlineEditor?.(true);
    state.historyIndex++;
    restoreSnapshot(state.history[state.historyIndex]);
    window.FlowCollab?.notifyDocChanged();
  }

  let mainGraphBuffer = null;

  function syncActiveTabBuffer() {
    if (state.activeTab === 'main') {
      mainGraphBuffer = { nodes: state.nodes, edges: state.edges };
    } else {
      const sp = (state.subprograms || []).find((s) => s.id === state.activeTab);
      if (sp) { sp.nodes = state.nodes; sp.edges = state.edges; }
    }
  }

  function renderSubprogramTabs() {
    const listEl = document.getElementById('subprogram-tabs-list');
    if (!listEl) return;
    listEl.innerHTML = '';
    const mkTab = (id, label, removable = false) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `subprogram-tab${state.activeTab === id ? ' active' : ''}`;
      btn.dataset.tabId = id;
      const span = document.createElement('span');
      span.textContent = label;
      btn.appendChild(span);
      btn.addEventListener('click', () => switchSubprogramTab(id));
      if (removable) {
        const x = document.createElement('span');
        x.className = 'subprogram-tab-del';
        x.textContent = '×';
        x.title = 'Elimina sottoprogramma';
        x.addEventListener('click', (ev) => { ev.stopPropagation(); deleteSubprogramTab(id); });
        btn.appendChild(x);
      }
      listEl.appendChild(btn);
    };
    mkTab('main', 'main', false);
    for (const sp of state.subprograms || []) {
      const pSig = (sp.params || []).map((p) => p.name).join(', ');
      mkTab(sp.id, `${sp.name}(${pSig})`, true);
    }
  }

  function switchSubprogramTab(tabId) {
    if (tabId === state.activeTab) return;
    window.FlowApp.closeInlineEditor?.(true);
    syncActiveTabBuffer();
    if (tabId === 'main') {
      state.activeTab = 'main';
      if (mainGraphBuffer) {
        state.nodes = mainGraphBuffer.nodes;
        state.edges = mainGraphBuffer.edges;
      }
    } else {
      const sp = (state.subprograms || []).find((s) => s.id === tabId);
      if (!sp) return;
      state.activeTab = sp.id;
      state.nodes = Array.isArray(sp.nodes) ? sp.nodes : [];
      state.edges = Array.isArray(sp.edges) ? sp.edges : [];
    }
    clearSelection();
    renderSubprogramTabs();
    window.FlowApp.render?.();
    window.FlowApp.zoomToFit?.();
  }

  function addSubprogramTab(nameRaw, paramsRaw, returnType = 'INT') {
    if (guardReadOnly()) return null;
    syncActiveTabBuffer();
    const cleanName = String(nameRaw || '').trim().replace(/[^A-Za-z0-9_]/g, '') || `funzione_${(state.subprograms || []).length + 1}`;
    const params = Array.isArray(paramsRaw)
      ? paramsRaw
      : String(paramsRaw || '').split(',').map((p) => p.trim()).filter(Boolean).map((p) => {
        const parts = p.split(/\s+/);
        if (parts.length >= 2) return { type: parts[0].toUpperCase(), name: parts[1] };
        return { type: 'INT', name: parts[0] };
      });
    const id = uid('sp');
    const sp = {
      id,
      name: cleanName,
      params,
      returnType: String(returnType || 'INT').toUpperCase(),
      returnExpr: '',
      nodes: [
        { id: uid('n'), type: 'oval', x: 360, y: 80, width: 160, height: 60, text: 'INIZIO', fill: '#f0f9ff', stroke: '#0284c7', strokeWidth: 2, textColor: '#1e293b', fontSize: 14 },
        { id: uid('n'), type: 'oval', x: 360, y: 260, width: 160, height: 60, text: 'FINE', fill: '#f0f9ff', stroke: '#0284c7', strokeWidth: 2, textColor: '#1e293b', fontSize: 14 },
      ],
      edges: [],
    };
    sp.edges.push({ id: uid('e'), from: sp.nodes[0].id, fromPort: 'bottom', to: sp.nodes[1].id, toPort: 'top', label: '', stroke: '#475569', strokeWidth: 2, style: 'orthogonal', dashed: false, arrow: 'inherit', isReturn: false });
    if (!Array.isArray(state.subprograms)) state.subprograms = [];
    state.subprograms.push(sp);
    switchSubprogramTab(id);
    autosave();
    return sp;
  }

  function deleteSubprogramTab(id) {
    if (guardReadOnly()) return;
    if (state.activeTab === id) switchSubprogramTab('main');
    state.subprograms = (state.subprograms || []).filter((s) => s.id !== id);
    renderSubprogramTabs();
    autosave();
    window.FlowApp.scheduleLiveCodeUpdate?.();
  }

  function openNewSubprogramModal() {
    if (guardReadOnly()) return;
    const defName = `func_${(state.subprograms || []).length + 1}`;
    const existing = document.getElementById('new-subprogram-modal');
    if (existing) existing.remove();

    const overlay = document.createElement('div');
    overlay.id = 'new-subprogram-modal';
    overlay.className = 'modal-backdrop';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.innerHTML = `
      <div class="modal-card flow-dialog-card" style="max-width:420px">
        <div class="modal-header">
          <h3>Nuova funzione / sottoprogramma</h3>
          <button type="button" class="modal-close" aria-label="Chiudi">&times;</button>
        </div>
        <form class="modal-body" id="subprog-create-form" style="display:flex;flex-direction:column;gap:12px">
          <div class="field">
            <label for="subprog-name-inp">Nome funzione</label>
            <input type="text" id="subprog-name-inp" value="${defName}" placeholder="es. doppio, calcolaMedia" autocomplete="off" required />
          </div>
          <div class="field">
            <label for="subprog-params-inp">Parametri (separati da virgola, opzionale)</label>
            <input type="text" id="subprog-params-inp" value="int x" placeholder="es. int x, float y" autocomplete="off" />
          </div>
          <div class="field">
            <label for="subprog-ret-sel">Tipo di ritorno</label>
            <select id="subprog-ret-sel">
              <option value="INT" selected>INT (numero intero)</option>
              <option value="FLOAT">FLOAT (numero decimale)</option>
              <option value="BOOL">BOOL (vero / falso)</option>
              <option value="STRING">STRING (testo)</option>
              <option value="VOID">VOID (nessun ritorno)</option>
            </select>
          </div>
          <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:4px">
            <button type="button" class="tool-btn" id="subprog-cancel-btn">Annulla</button>
            <button type="submit" class="tool-btn primary">Crea funzione</button>
          </div>
        </form>
      </div>
    `;
    document.body.appendChild(overlay);

    const close = () => {
      document.removeEventListener('keydown', onKey);
      overlay.remove();
    };
    const onKey = (ev) => {
      if (ev.key === 'Escape') { ev.preventDefault(); close(); }
    };
    document.addEventListener('keydown', onKey);
    overlay.addEventListener('click', (ev) => { if (ev.target === overlay) close(); });
    overlay.querySelector('.modal-close')?.addEventListener('click', close);
    overlay.querySelector('#subprog-cancel-btn')?.addEventListener('click', close);

    const nameInp = overlay.querySelector('#subprog-name-inp');
    const paramsInp = overlay.querySelector('#subprog-params-inp');
    const retSel = overlay.querySelector('#subprog-ret-sel');
    setTimeout(() => { nameInp?.focus(); nameInp?.select(); }, 0);

    overlay.querySelector('#subprog-create-form')?.addEventListener('submit', (ev) => {
      ev.preventDefault();
      const name = (nameInp?.value || '').trim();
      if (!name) { nameInp?.focus(); return; }
      const params = (paramsInp?.value || '').trim();
      const ret = (retSel?.value || 'INT').toUpperCase();
      close();
      addSubprogramTab(name, params, ret);
    });
  }

  document.getElementById('btn-add-subprogram')?.addEventListener('click', openNewSubprogramModal);

  function serializeDocument() {
    syncActiveTabBuffer();
    const mainNodes = mainGraphBuffer ? mainGraphBuffer.nodes : state.nodes;
    const mainEdges = mainGraphBuffer ? mainGraphBuffer.edges : state.edges;
    return {
      format: 'flowdraw',
      version: 3,
      docId: state.docId,
      title: state.title,
      problemText: state.problemText || '',
      arrowMode: state.arrowMode,
      codeMode: state.codeMode || null,
      codeDrafts: state.codeDrafts || {},
      updatedAt: new Date().toISOString(),
      nodes: mainNodes,
      edges: mainEdges,
      ...(Array.isArray(state.subprograms) && state.subprograms.length ? { subprograms: state.subprograms } : {}),
      ...(Array.isArray(state.testCases) && state.testCases.length ? { testCases: state.testCases } : {}),
    };
  }

  function sanitizeFilename(name) {
    return (name || 'flowchart').replace(/[<>:"/\\|?*]+/g, '_').trim() || 'flowchart';
  }

  function autosaveNow() {
    if (window.FlowSettings && !window.FlowSettings.get().autosaveEnabled) return;
    try {
      const payload = serializeDocument();
      localStorage.setItem(AUTOSAVE_KEY, JSON.stringify(payload));
      if (state.nodes.length > 0) syncCurrentDocToProjects(payload);
    } catch (_) {}
  }

  function autosave() {
    clearTimeout(autosaveTimer);
    autosaveTimer = setTimeout(autosaveNow, 220);
  }

  async function saveToFile() {
    window.FlowApp.closeInlineEditor?.(true);
    const fullDoc = serializeDocument();
    syncCurrentDocToProjects(fullDoc);
    const s = window.FlowSettings ? window.FlowSettings.get() : {};
    const useCompact = (s.saveFormat || 'flowdraw') === 'flowdraw' && window.FlowSettings?.serializeCompactDoc;
    const payload = useCompact ? window.FlowSettings.serializeCompactDoc(fullDoc) : fullDoc;
    const jsonStr = useCompact ? JSON.stringify(payload) : JSON.stringify(payload, null, 2);
    const ext = useCompact ? 'flowdraw' : 'json';
    const prefix = (!window.FlowSettings?.getDefaultDirHandle() && s.defaultFolderLabel) ? `${sanitizeFilename(s.defaultFolderLabel)}_` : '';
    const filename = `${prefix}${sanitizeFilename(state.title)}.${ext}`;

    const dirHandle = window.FlowSettings ? window.FlowSettings.getDefaultDirHandle() : null;
    if (dirHandle) {
      try {
        const fileHandle = await dirHandle.getFileHandle(filename, { create: true });
        const writable = await fileHandle.createWritable();
        await writable.write(jsonStr);
        await writable.close();
        if (window.FlowSettings) window.FlowSettings.feedback('save');
        showToast(`Salvato in ${dirHandle.name}/${filename}`);
        return;
      } catch (_) {}
    }

    if (window.showSaveFilePicker) {
      try {
        const handle = await window.showSaveFilePicker({
          suggestedName: filename,
          types: [{
            description: useCompact ? 'Progetto FlowDraw (.flowdraw)' : 'FlowDraw JSON (.json)',
            accept: { 'application/json': [`.${ext}`] },
          }],
        });
        const writable = await handle.createWritable();
        await writable.write(jsonStr);
        await writable.close();
        if (window.FlowSettings) window.FlowSettings.feedback('save');
        showToast(`Salvato: ${handle.name}`);
        return;
      } catch (err) {
        if (err && err.name === 'AbortError') return;
      }
    }

    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast(`File scaricato: ${filename}`);
  }

  function loadDocumentObject(rawData, openInEditor = true) {
    const data = window.FlowSettings?.inflateDocument ? window.FlowSettings.inflateDocument(rawData) : rawData;
    if (!data || !Array.isArray(data.nodes) || !Array.isArray(data.edges)) {
      throw new Error('Formato file non valido');
    }
    window.FlowApp.closeInlineEditor?.(false);
    window.FlowApp.stopSimulator?.(false);
    state.docId = data.docId || uid('doc');
    state.title = typeof data.title === 'string' && data.title.trim() ? data.title.trim() : 'Flowchart aperto';
    state.problemText = typeof data.problemText === 'string' ? data.problemText : '';
    state.arrowMode = data.arrowMode || 'auto';
    state.codeMode = data.codeMode === 'auto' || data.codeMode === 'practice' ? data.codeMode : null;
    state.codeDrafts = data.codeDrafts && typeof data.codeDrafts === 'object' ? { ...data.codeDrafts } : {};
    state.nodes = JSON.parse(JSON.stringify(data.nodes));
    state.edges = JSON.parse(JSON.stringify(data.edges));
    state.subprograms = Array.isArray(data.subprograms) ? JSON.parse(JSON.stringify(data.subprograms)) : [];
    state.testCases = Array.isArray(data.testCases) ? JSON.parse(JSON.stringify(data.testCases)) : [];
    state.activeTab = 'main';
    mainGraphBuffer = { nodes: state.nodes, edges: state.edges };
    state.breakpoints.clear();
    renderSubprogramTabs();
    clearSelection();
    state.errorNodeId = null;
    state.history = [];
    state.historyIndex = -1;
    if (dom.docTitleInput) dom.docTitleInput.value = state.title;
    window.FlowCollab?.setDesktopWindowTitle?.(state.title);
    if (dom.tracciaTextarea) dom.tracciaTextarea.value = state.problemText;
    if (dom.selectArrowMode) dom.selectArrowMode.value = state.arrowMode;
    if (window.location.hash && window.history && window.history.replaceState) {
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    }
    if (openInEditor) window.FlowApp.showEditorView?.();
    pushHistory();
    window.FlowApp.render?.();
    window.FlowApp.renderCodePaneMode?.();
    window.FlowApp.runValidationCheck?.();
    window.FlowApp.zoomToFit?.();
  }

  const opClockMap = new Map();

  function applyCollabOp(op) {
    if (!op || !op.op) return false;
    const key = `${op.op.split(':')[0]}:${op.id || 'meta'}`;
    const prevClock = opClockMap.get(key) || 0;
    const clk = Number(op.clock) || 0;
    if (clk > 0 && clk < prevClock) return false;
    if (clk > 0) opClockMap.set(key, clk);

    if (op.op === 'meta:update' && op.patch) {
      if (typeof op.patch.title === 'string') {
        state.title = op.patch.title;
        if (dom.docTitleInput) dom.docTitleInput.value = state.title;
      }
      if (typeof op.patch.problemText === 'string') {
        state.problemText = op.patch.problemText;
        if (dom.tracciaTextarea) dom.tracciaTextarea.value = state.problemText;
      }
      if (op.patch.arrowMode) {
        state.arrowMode = op.patch.arrowMode;
        if (dom.selectArrowMode) dom.selectArrowMode.value = state.arrowMode;
      }
    } else if (op.op === 'node:add' && op.node) {
      if (!state.nodes.some((n) => n.id === op.node.id)) {
        state.nodes.push(JSON.parse(JSON.stringify(op.node)));
      }
    } else if ((op.op === 'node:update' || op.op === 'vartable:update') && op.node) {
      const idx = state.nodes.findIndex((n) => n.id === op.node.id);
      if (idx >= 0) state.nodes[idx] = JSON.parse(JSON.stringify(op.node));
      else state.nodes.push(JSON.parse(JSON.stringify(op.node)));
    } else if (op.op === 'node:delete' && op.id) {
      state.nodes = state.nodes.filter((n) => n.id !== op.id);
      state.edges = state.edges.filter((e) => e.from !== op.id && e.to !== op.id);
    } else if (op.op === 'edge:add' && op.edge) {
      if (!state.edges.some((e) => e.id === op.edge.id)) {
        state.edges.push(JSON.parse(JSON.stringify(op.edge)));
      }
    } else if (op.op === 'edge:update' && op.edge) {
      const idx = state.edges.findIndex((e) => e.id === op.edge.id);
      if (idx >= 0) state.edges[idx] = JSON.parse(JSON.stringify(op.edge));
      else state.edges.push(JSON.parse(JSON.stringify(op.edge)));
    } else if (op.op === 'edge:delete' && op.id) {
      state.edges = state.edges.filter((e) => e.id !== op.id);
    }
    window.FlowApp.render?.();
    return true;
  }

  window.FlowApp = Object.assign(window.FlowApp || {}, {
    SVG_NS,
    GRID_SIZE,
    AUTOSAVE_KEY,
    LIBRARY_KEY,
    SHAPE_DEFAULTS,
    state,
    runtime,
    dom,
    uid,
    snap,
    clamp,
    createSvgEl,
    showToast,
    screenToWorld,
    worldToScreen,
    guardReadOnly,
    getNode,
    getEdge,
    setSingleSelection,
    clearSelection,
    syncPrimarySelection,
    initLibraryDB,
    getLibrary,
    setLibrary,
    syncCurrentDocToProjects,
    pushHistory,
    updateHistoryButtons,
    undo,
    redo,
    restoreSnapshot,
    serializeDocument,
    sanitizeFilename,
    autosaveNow,
    autosave,
    saveToFile,
    loadDocumentObject,
    renderSubprogramTabs,
    switchSubprogramTab,
    addSubprogramTab,
    deleteSubprogramTab,
    applyCollabOp,
  });
})();
