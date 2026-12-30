(() => {
  'use strict';

  const SVG_NS = 'http://www.w3.org/2000/svg';
  const GRID_SIZE = 20;
  const AUTOSAVE_KEY = 'flowdraw_autosave_v1';
  const LIBRARY_KEY = 'flowdraw_library_v1';

  const SHAPE_DEFAULTS = {
    rect:          { w: 160, h: 72,  fill: '#eef2ff', stroke: '#4f46e5', textColor: '#1e293b' },
    rounded:       { w: 160, h: 72,  fill: '#ecfdf5', stroke: '#10b981', textColor: '#1e293b' },
    oval:          { w: 160, h: 64,  fill: '#f0f9ff', stroke: '#0284c7', textColor: '#1e293b' },
    diamond:       { w: 160, h: 100, fill: '#fffbeb', stroke: '#d97706', textColor: '#1e293b' },
    input:         { w: 180, h: 68,  fill: '#fdf2f8', stroke: '#db2777', textColor: '#1e293b' },
    output:        { w: 180, h: 68,  fill: '#f0fdf4', stroke: '#16a34a', textColor: '#1e293b' },
    for:           { w: 200, h: 68,  fill: '#ecfeff', stroke: '#0891b2', textColor: '#1e293b' },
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

  // Application State
  const state = {
    docId: uid('doc'),
    title: 'Nuovo Flowchart',
    problemText: '',
    arrowMode: 'auto', // 'auto' | 'all' | 'none'
    codeMode: null,    // null | 'auto' | 'practice' (saved per project!)
    codeDrafts: {},    // { c?: string, python?: string }
    nodes: [],
    edges: [],
    selectedNodeId: null,
    selectedNodeIds: new Set(),
    selectedEdgeId: null,
    errorNodeId: null,
    simActiveNodeId: null,
    simFlashNodeId: null,
    simFlashType: null,
    panX: 0,
    panY: 0,
    zoom: 1,
    snapToGrid: true,
    history: [],
    historyIndex: -1,
  };

  // Interaction state
  let interaction = null; // { mode: 'pan'|'drag-node'|'resize'|'connect'|'marquee'|..., ... }
  let editingTarget = null; // { kind: 'node'|'edge', id }
  let quickMenuContext = null; // { nodeId, port }
  let clipboard = null; // { nodes: [], edges: [] }
  let spacePressed = false;
  let alignGuides = []; // [{ type: 'v'|'h', pos }]
  let toastTimer = null;
  let draggingPayload = null;

  // DOM References
  const homeView = document.getElementById('home-view');
  const editorView = document.getElementById('editor-view');
  const btnGoHome = document.getElementById('btn-go-home');
  const canvasWrapper = document.getElementById('canvas-wrapper');
  const svg = document.getElementById('canvas-svg');
  const svgDefs = svg.querySelector('defs');
  const dotGrid = document.getElementById('dot-grid');
  const squareGrid = document.getElementById('square-grid');
  const viewport = document.getElementById('viewport');
  const edgesLayer = document.getElementById('edges-layer');
  const nodesLayer = document.getElementById('nodes-layer');
  const overlayLayer = document.getElementById('overlay-layer');
  const inlineEditor = document.getElementById('inline-editor');
  const portQuickMenu = document.getElementById('port-quick-menu');

  const docTitleInput = document.getElementById('doc-title');
  const btnNew = document.getElementById('btn-new');
  const btnOpen = document.getElementById('btn-open');
  const btnSave = document.getElementById('btn-save');
  const btnImportCode = document.getElementById('btn-import-code');
  const btnAutoLayout = document.getElementById('btn-auto-layout');
  const btnSimulate = document.getElementById('btn-simulate');
  const btnCmdPalette = document.getElementById('btn-cmd-palette');
  const btnUndo = document.getElementById('btn-undo');
  const btnRedo = document.getElementById('btn-redo');
  const btnSnap = document.getElementById('btn-snap');
  const selectArrowMode = document.getElementById('select-arrow-mode');
  const btnExportMenu = document.getElementById('btn-export-menu');
  const exportMenu = document.getElementById('export-menu');
  const btnExportPng = document.getElementById('btn-export-png');
  const btnExportSvg = document.getElementById('btn-export-svg');
  const btnExportMermaid = document.getElementById('btn-export-mermaid');
  const btnShareQuick = document.getElementById('btn-share-quick');
  const btnPrintDiagram = document.getElementById('btn-print-diagram');
  const btnCodegen = document.getElementById('btn-codegen');

  const codePane = document.getElementById('code-pane');
  const codePaneTabs = document.getElementById('code-pane-tabs');
  const codePaneError = document.getElementById('code-pane-error');
  const codePaneLines = document.getElementById('code-pane-lines');
  const btnCloseCodePane = document.getElementById('btn-close-code-pane');
  const btnCopyCode = document.getElementById('btn-copy-code');
  const btnDownloadCode = document.getElementById('btn-download-code');

  const importCodeModal = document.getElementById('import-code-modal');
  const btnCloseImportCode = document.getElementById('btn-close-import-code');
  const importCodeLang = document.getElementById('import-code-lang');
  const importCodeError = document.getElementById('import-code-error');
  const importCodeInput = document.getElementById('import-code-input');
  const btnRunImportCode = document.getElementById('btn-run-import-code');

  const mermaidModal = document.getElementById('mermaid-modal');
  const btnCloseMermaid = document.getElementById('btn-close-mermaid');
  const mermaidOutput = document.getElementById('mermaid-output');
  const btnCopyMermaid = document.getElementById('btn-copy-mermaid');
  const btnDownloadMermaid = document.getElementById('btn-download-mermaid');
  const cmdPaletteModal = document.getElementById('cmd-palette-modal');
  const cmdPaletteInput = document.getElementById('cmd-palette-input');
  const cmdPaletteList = document.getElementById('cmd-palette-list');
  const contextMenu = document.getElementById('context-menu');
  const emptyStateEl = document.getElementById('empty-state');
  const btnToggleMinimap = document.getElementById('btn-toggle-minimap');
  const minimapBox = document.getElementById('minimap-box');
  const minimapSvg = document.getElementById('minimap-svg');
  const statusValidationPill = document.getElementById('status-validation-pill');
  const statusCounts = document.getElementById('status-counts');
  const statusValidText = document.getElementById('status-valid-text');

  const btnZoomOut = document.getElementById('btn-zoom-out');
  const btnZoomIn = document.getElementById('btn-zoom-in');
  const btnZoomFit = document.getElementById('btn-zoom-fit');
  const zoomLabel = document.getElementById('zoom-label');

  const inspectorTitle = document.getElementById('inspector-title');
  const inspectorEmpty = document.getElementById('inspector-empty');
  const inspectorMulti = document.getElementById('inspector-multi');
  const multiCount = document.getElementById('multi-count');
  const btnMultiDuplicate = document.getElementById('btn-multi-duplicate');
  const btnMultiDelete = document.getElementById('btn-multi-delete');
  const inspectorNode = document.getElementById('inspector-node');
  const inspectorEdge = document.getElementById('inspector-edge');

  const fieldIoSwitch = document.getElementById('field-io-switch');
  const fieldNodeType = document.getElementById('field-node-type');
  const propType = document.getElementById('prop-type');
  const fieldDiamondSwap = document.getElementById('field-diamond-swap');
  const btnSwapVf = document.getElementById('btn-swap-vf');
  const fieldPropText = document.getElementById('field-prop-text');
  const fieldNodeColors = document.getElementById('field-node-colors');
  const fieldPropFill = document.getElementById('field-prop-fill');
  const fieldPropStroke = document.getElementById('field-prop-stroke');
  const fieldColorSwatches = document.getElementById('field-color-swatches');
  const fieldNodeTypography = document.getElementById('field-node-typography');
  const fieldPropStrokeWidth = document.getElementById('field-prop-stroke-width');
  const fieldPropHeight = document.getElementById('field-prop-height');
  const propText = document.getElementById('prop-text');
  const propFill = document.getElementById('prop-fill');
  const propStroke = document.getElementById('prop-stroke');
  const propTextColor = document.getElementById('prop-text-color');
  const propFontSize = document.getElementById('prop-font-size');
  const propStrokeWidth = document.getElementById('prop-stroke-width');
  const propWidth = document.getElementById('prop-width');
  const propHeight = document.getElementById('prop-height');
  const btnDuplicateNode = document.getElementById('btn-duplicate-node');
  const btnDeleteNode = document.getElementById('btn-delete-node');

  const edgeLabelInput = document.getElementById('edge-label');
  const edgeStyleSelect = document.getElementById('edge-style');
  const edgeArrowSelect = document.getElementById('edge-arrow');
  const edgeColorInput = document.getElementById('edge-color');
  const edgeDashedSelect = document.getElementById('edge-dashed');
  const btnReverseEdge = document.getElementById('btn-reverse-edge');
  const btnResetEdgeRoute = document.getElementById('btn-reset-edge-route');
  const btnDeleteEdge = document.getElementById('btn-delete-edge');

  const fileInput = document.getElementById('file-input');
  const toastEl = document.getElementById('toast');

  // --- Utilities ---
  function uid(prefix = 'id') {
    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  }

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
    toastEl.innerHTML = '';
    const span = document.createElement('span');
    span.textContent = msg;
    toastEl.appendChild(span);
    if (action && action.label && typeof action.onClick === 'function') {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'toast-action-btn';
      btn.textContent = action.label;
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        action.onClick();
        toastEl.classList.add('hidden');
      });
      toastEl.appendChild(btn);
    }
    toastEl.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl.classList.add('hidden');
    }, action ? 6000 : 2400);
  }

  function screenToWorld(clientX, clientY) {
    const rect = svg.getBoundingClientRect();
    return {
      x: (clientX - rect.left - state.panX) / state.zoom,
      y: (clientY - rect.top - state.panY) / state.zoom,
    };
  }

  function guardReadOnly() {
    if (window.FlowCollab && window.FlowCollab.isReadOnly()) {
      showToast('Solo lettura');
      return true;
    }
    return false;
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
    // Prune any deleted node IDs
    for (const id of Array.from(state.selectedNodeIds)) {
      if (!getNode(id)) state.selectedNodeIds.delete(id);
    }
    if (state.selectedNodeIds.size === 1) {
      state.selectedNodeId = Array.from(state.selectedNodeIds)[0];
    } else {
      state.selectedNodeId = null;
    }
  }

  function getNode(id) {
    return state.nodes.find((n) => n.id === id) || null;
  }

  function getEdge(id) {
    return state.edges.find((e) => e.id === id) || null;
  }

  function getPortLocalCoords(node, port) {
    if (node.type === 'junction') {
      return { x: node.width / 2, y: node.height / 2 };
    }
    const w = node.width;
    const h = node.height;
    if (node.type === 'parallelogram' || node.type === 'input' || node.type === 'output') {
      const skew = Math.min(26, w * 0.2);
      switch (port) {
        case 'top':    return { x: w / 2, y: 0 };
        case 'right':  return { x: w - skew / 2, y: h / 2 };
        case 'bottom': return { x: w / 2, y: h };
        case 'left':   return { x: skew / 2, y: h / 2 };
      }
    }
    if (node.type === 'triangle') {
      switch (port) {
        case 'top':    return { x: w / 2, y: 0 };
        case 'right':  return { x: (w * 3) / 4, y: h / 2 };
        case 'bottom': return { x: w / 2, y: h };
        case 'left':   return { x: w / 4, y: h / 2 };
      }
    }
    switch (port) {
      case 'top':    return { x: w / 2, y: 0 };
      case 'right':  return { x: w, y: h / 2 };
      case 'bottom': return { x: w / 2, y: h };
      case 'left':   return { x: 0, y: h / 2 };
      default:       return { x: w / 2, y: h / 2 };
    }
  }

  function getPortCoords(node, port) {
    const local = getPortLocalCoords(node, port);
    return { x: node.x + local.x, y: node.y + local.y };
  }

  function getClosestPort(node, x, y) {
    const ports = ['top', 'right', 'bottom', 'left'];
    let best = 'top';
    let bestDist = Infinity;
    for (const p of ports) {
      const c = getPortCoords(node, p);
      const d = Math.hypot(c.x - x, c.y - y);
      if (d < bestDist) {
        bestDist = d;
        best = p;
      }
    }
    return best;
  }

  // --- History (Undo / Redo) ---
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

  function updateHistoryButtons() {
    btnUndo.disabled = state.historyIndex <= 0;
    btnRedo.disabled = state.historyIndex >= state.history.length - 1;
  }

  function undo() {
    if (guardReadOnly()) return;
    if (state.historyIndex <= 0) return;
    closeInlineEditor(true);
    state.historyIndex--;
    restoreSnapshot(state.history[state.historyIndex]);
    window.FlowCollab?.notifyDocChanged();
  }

  function redo() {
    if (guardReadOnly()) return;
    if (state.historyIndex >= state.history.length - 1) return;
    closeInlineEditor(true);
    state.historyIndex++;
    restoreSnapshot(state.history[state.historyIndex]);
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
    docTitleInput.value = state.title;
    window.FlowCollab?.setDesktopWindowTitle?.(state.title);
    if (tracciaTextarea) tracciaTextarea.value = state.problemText;
    selectArrowMode.value = state.arrowMode;
    updateHistoryButtons();
    autosave();
    render();
    clearTimeout(validationTimer);
    runValidationCheck();
  }

  let autosaveTimer = null;
  function autosaveNow() {
    if (window.FlowSettings && !window.FlowSettings.get().autosaveEnabled) return;
    try {
      const payload = serializeDocument();
      localStorage.setItem(AUTOSAVE_KEY, JSON.stringify(payload));
      if (state.nodes.length > 0) syncCurrentDocToProjects(payload);
    } catch (_) {
      // Ignore storage quota errors
    }
  }
  function autosave() {
    clearTimeout(autosaveTimer);
    autosaveTimer = setTimeout(autosaveNow, 220);
  }

  // --- Dynamic Arrow Markers ---
  function getArrowMarkerId(color) {
    const clean = (color || '#475569').replace(/[^a-zA-Z0-9]/g, '');
    const id = `arrow_${clean}`;
    if (!document.getElementById(id)) {
      const marker = createSvgEl('marker', {
        id,
        viewBox: '0 0 10 10',
        refX: '8.5',
        refY: '5',
        markerWidth: '7',
        markerHeight: '7',
        orient: 'auto-start-reverse',
      });
      marker.appendChild(createSvgEl('path', {
        d: 'M 0 1.5 L 10 5 L 0 8.5 z',
        fill: color || '#475569',
      }));
      svgDefs.appendChild(marker);
    }
    return id;
  }

  // --- Shape Geometry Builder ---
  function buildShapeElements(node) {
    const { type, width: w, height: h, fill, stroke, strokeWidth } = node;
    const sw = strokeWidth || 2;
    const baseAttrs = {
      fill,
      stroke,
      'stroke-width': sw,
      class: 'node-shape',
    };

    switch (type) {
      case 'rect':
        return [createSvgEl('rect', { ...baseAttrs, x: 0, y: 0, width: w, height: h, rx: 4 })];

      case 'rounded':
        return [createSvgEl('rect', { ...baseAttrs, x: 0, y: 0, width: w, height: h, rx: Math.min(w, h) * 0.42 })];

      case 'oval':
      case 'circle':
      case 'connector':
        return [createSvgEl('ellipse', { ...baseAttrs, cx: w / 2, cy: h / 2, rx: w / 2, ry: h / 2 })];

      case 'diamond':
        return [createSvgEl('polygon', {
          ...baseAttrs,
          points: `${w / 2},0 ${w},${h / 2} ${w / 2},${h} 0,${h / 2}`,
        })];

      case 'for': {
        const tip = Math.min(28, w * 0.2);
        return [createSvgEl('polygon', {
          ...baseAttrs,
          points: `0,0 ${w - tip},0 ${w},${h / 2} ${w - tip},${h} 0,${h}`,
        })];
      }

      case 'while_block': {
        const poly = createSvgEl('polygon', {
          ...baseAttrs,
          points: `${w / 2},0 ${w},${h / 2} ${w / 2},${h} 0,${h / 2}`,
        });
        const tag = createSvgEl('text', {
          x: w / 2,
          y: Math.min(26, h * 0.27),
          'text-anchor': 'middle',
          'font-family': 'Inter, Arial, sans-serif',
          'font-size': 9.5,
          'font-weight': 700,
          fill: stroke || '#2563eb',
          'pointer-events': 'none',
        });
        tag.textContent = 'WHILE';
        return [poly, tag];
      }

      case 'dowhile_block': {
        const poly = createSvgEl('polygon', {
          ...baseAttrs,
          points: `${w / 2},0 ${w},${h / 2} ${w / 2},${h} 0,${h / 2}`,
        });
        const tag = createSvgEl('text', {
          x: w / 2,
          y: Math.min(26, h * 0.27),
          'text-anchor': 'middle',
          'font-family': 'Inter, Arial, sans-serif',
          'font-size': 9,
          'font-weight': 700,
          fill: stroke || '#b45309',
          'pointer-events': 'none',
        });
        tag.textContent = 'DO-WHILE';
        return [poly, tag];
      }

      case 'input':
      case 'output':
      case 'parallelogram': {
        const skew = Math.min(26, w * 0.2);
        const poly = createSvgEl('polygon', {
          ...baseAttrs,
          points: `${skew},0 ${w},0 ${w - skew},${h} 0,${h}`,
        });
        if (type === 'input' || type === 'output') {
          const badge = createSvgEl('text', {
            x: w - 4,
            y: 16,
            'text-anchor': 'end',
            'font-family': 'Inter, Arial, sans-serif',
            'font-size': 18,
            'font-weight': 700,
            fill: stroke || '#334155',
            'pointer-events': 'none',
          });
          badge.textContent = type === 'input' ? "'" : '°';
          return [poly, badge];
        }
        return [poly];
      }

      case 'prompt':
        return [createSvgEl('rect', {
          x: 0,
          y: 0,
          width: w,
          height: h,
          rx: 4,
          fill: 'transparent',
          stroke: 'transparent',
          'stroke-width': 1.5,
          class: 'node-shape prompt-hover-box',
        })];

      case 'triangle':
        return [createSvgEl('polygon', {
          ...baseAttrs,
          points: `${w / 2},0 ${w},${h} 0,${h}`,
        })];

      case 'hexagon': {
        const inset = Math.min(26, w * 0.22);
        return [createSvgEl('polygon', {
          ...baseAttrs,
          points: `${inset},0 ${w - inset},0 ${w},${h / 2} ${w - inset},${h} ${inset},${h} 0,${h / 2}`,
        })];
      }

      case 'cylinder': {
        const ry = Math.min(14, h * 0.16);
        const body = createSvgEl('path', {
          ...baseAttrs,
          d: `M 0,${ry} A ${w / 2},${ry} 0 0,1 ${w},${ry} L ${w},${h - ry} A ${w / 2},${ry} 0 0,1 0,${h - ry} Z`,
        });
        const top = createSvgEl('ellipse', {
          cx: w / 2,
          cy: ry,
          rx: w / 2,
          ry,
          fill,
          stroke,
          'stroke-width': sw,
          class: 'node-shape',
        });
        return [body, top];
      }

      case 'note':
        return [createSvgEl('rect', {
          ...baseAttrs,
          x: 0,
          y: 0,
          width: w,
          height: h,
          rx: 4,
          'stroke-dasharray': '6 4',
        })];

      default:
        return [createSvgEl('rect', { ...baseAttrs, x: 0, y: 0, width: w, height: h, rx: 4 })];
    }
  }

  function getTextPadding(node) {
    switch (node.type) {
      case 'diamond':       return '18px 28px';
      case 'triangle':      return `${Math.round(node.height * 0.34)}px 18px 8px`;
      case 'parallelogram':
      case 'input':
      case 'output':        return '8px 24px';
      case 'for':           return '8px 28px 8px 12px';
      case 'while_block':
      case 'dowhile_block': return '22px 28px 14px 28px';
      case 'hexagon':       return '8px 22px';
      case 'connector':     return '4px';
      case 'cylinder':      return `${Math.round(Math.min(24, node.height * 0.24))}px 10px 8px`;
      case 'prompt':        return '6px 8px';
      default:              return '8px 12px';
    }
  }

  function autoResizeNodeForText(node) {
    if (!node || node.type === 'junction' || node.type === 'vartable' || node.type === 'connector') return;
    const text = (node.text || '').trim();
    if (!text) return;

    const cfgFs = (window.FlowSettings && window.FlowSettings.get().fontSize) || 14;
    const fontSize = node.customFontSize ? (node.fontSize || cfgFs) : Math.max(node.fontSize || 14, cfgFs);
    const charW = fontSize * 0.68;
    const lineH = fontSize * 1.42;
    const rawLines = text.split('\n');
    const longestLineLen = Math.max(...rawLines.map((l) => l.length));
    const origCx = node.x + node.width / 2;

    if (node.type === 'diamond' || node.type === 'while_block' || node.type === 'dowhile_block') {
      const neededW = clamp(Math.ceil(longestLineLen * charW * 1.65 + 76), 160, 480);
      const wrapChars = Math.max(8, Math.floor((neededW * 0.52) / charW));
      const estLines = wrapLines(text, wrapChars).length;
      const neededH = clamp(Math.ceil(estLines * lineH * 1.65 + 56), 100, 260);
      const newW = state.snapToGrid ? Math.ceil(neededW / GRID_SIZE) * GRID_SIZE : Math.ceil(neededW / 2) * 2;
      if (newW > node.width) {
        node.width = newW;
        node.x = Math.round(origCx - node.width / 2);
      }
      if (neededH > node.height) {
        node.height = state.snapToGrid ? Math.ceil(neededH / GRID_SIZE) * GRID_SIZE : Math.ceil(neededH / 2) * 2;
      }
      return;
    }

    const horizPad = (node.type === 'input' || node.type === 'output' || node.type === 'parallelogram' || node.type === 'for') ? 68 : 34;
    const maxAutoW = node.type === 'prompt' ? 540 : 420;
    const neededW = clamp(Math.ceil(longestLineLen * charW + horizPad), node.width, maxAutoW);
    const newW = state.snapToGrid ? Math.ceil(neededW / GRID_SIZE) * GRID_SIZE : Math.ceil(neededW / 2) * 2;
    if (newW > node.width) {
      node.width = newW;
      if (node.type !== 'prompt') node.x = Math.round(origCx - node.width / 2);
    }

    const usableW = Math.max(40, node.width - horizPad);
    const wrapChars = Math.max(8, Math.floor(usableW / charW));
    const estLines = wrapLines(text, wrapChars).length;
    const neededH = Math.ceil(estLines * lineH + 28);
    if (neededH > node.height) {
      node.height = state.snapToGrid ? Math.ceil(neededH / GRID_SIZE) * GRID_SIZE : Math.ceil(neededH);
    }
  }

  function getEdgeLabelPosition(edge, geom) {
    const fromNode = getNode(edge.from);
    const label = (edge.label || '').trim();
    if (fromNode && fromNode.type === 'diamond' && (label === 'V' || label === 'F' || edge.branch === 'V' || edge.branch === 'F')) {
      const p1 = getPortCoords(fromNode, edge.fromPort);
      switch (edge.fromPort) {
        case 'right':  return { x: p1.x + 22, y: p1.y - 14 };
        case 'left':   return { x: p1.x - 22, y: p1.y - 14 };
        case 'bottom': return { x: p1.x + 18, y: p1.y + 18 };
        case 'top':    return { x: p1.x + 18, y: p1.y - 18 };
      }
    }
    return { x: geom.midX, y: geom.midY };
  }

  function syncEdgeBranchFromLabel(edge) {
    if (!edge) return;
    const fromNode = getNode(edge.from);
    if (!fromNode || fromNode.type !== 'diamond') {
      edge.branch = null;
      return;
    }
    const lbl = (edge.label || '').trim().toUpperCase();
    if (lbl === 'V' || lbl === 'TRUE' || lbl === 'SI' || lbl === 'SÌ') {
      edge.branch = 'V';
    } else if (lbl === 'F' || lbl === 'FALSE' || lbl === 'NO') {
      edge.branch = 'F';
    } else {
      edge.branch = null;
    }
  }

  function getNextConnectorNumber() {
    let maxNum = 0;
    for (const n of state.nodes) {
      if (n.type === 'connector') {
        const val = parseInt(n.text, 10);
        if (!isNaN(val) && val > maxNum) maxNum = val;
      }
    }
    return String(maxNum + 1);
  }

  function updateVarTableHeight(node) {
    const rows = Array.isArray(node.rows) ? node.rows : [];
    // Tightly matches compact table header (~48px) + rows (~22px each) with no dead bottom space
    node.height = Math.max(76, Math.round(52 + rows.length * 22.5));
  }

  // --- Edge Path Computation & Obstacle-Avoiding Orthogonal Routing ---
  function hasBacktrack(rawPts) {
    const pts = [rawPts[0]];
    for (let i = 1; i < rawPts.length; i++) {
      const prev = pts[pts.length - 1];
      const cur = rawPts[i];
      if (Math.abs(cur.x - prev.x) >= 0.5 || Math.abs(cur.y - prev.y) >= 0.5) {
        pts.push(cur);
      }
    }
    for (let i = 1; i < pts.length - 1; i++) {
      const dx1 = pts[i].x - pts[i - 1].x;
      const dy1 = pts[i].y - pts[i - 1].y;
      const dx2 = pts[i + 1].x - pts[i].x;
      const dy2 = pts[i + 1].y - pts[i].y;
      if (
        (Math.abs(dx1) < 0.5 && Math.abs(dx2) < 0.5 && dy1 * dy2 < -0.25) ||
        (Math.abs(dy1) < 0.5 && Math.abs(dy2) < 0.5 && dx1 * dx2 < -0.25)
      ) {
        return true;
      }
    }
    return false;
  }

  function matchesPortDir(a, b, port) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    switch (port) {
      case 'top':    return dy < -0.5 && Math.abs(dx) < 0.5;
      case 'bottom': return dy > 0.5 && Math.abs(dx) < 0.5;
      case 'left':   return dx < -0.5 && Math.abs(dy) < 0.5;
      case 'right':  return dx > 0.5 && Math.abs(dy) < 0.5;
      default:       return true;
    }
  }

  function simplifyPolyline(pts) {
    if (pts.length <= 2) return pts;
    const out = [pts[0]];
    for (let i = 1; i < pts.length; i++) {
      const prev = out[out.length - 1];
      const cur = pts[i];
      if (Math.abs(cur.x - prev.x) < 0.5 && Math.abs(cur.y - prev.y) < 0.5) continue;
      if (out.length >= 2) {
        const pp = out[out.length - 2];
        const sameX = Math.abs(pp.x - prev.x) < 0.5 && Math.abs(prev.x - cur.x) < 0.5;
        const sameY = Math.abs(pp.y - prev.y) < 0.5 && Math.abs(prev.y - cur.y) < 0.5;
        // Only merge collinear segments continuing in the SAME direction (never collapse 180-deg reversals)
        if (sameX && (prev.y - pp.y) * (cur.y - prev.y) > 0) {
          out[out.length - 1] = cur;
          continue;
        }
        if (sameY && (prev.x - pp.x) * (cur.x - prev.x) > 0) {
          out[out.length - 1] = cur;
          continue;
        }
      }
      out.push(cur);
    }
    return out;
  }

  function segmentIntersectsRect(a, b, r) {
    const minX = Math.min(a.x, b.x);
    const maxX = Math.max(a.x, b.x);
    const minY = Math.min(a.y, b.y);
    const maxY = Math.max(a.y, b.y);
    if (maxX <= r.x1 || minX >= r.x2 || maxY <= r.y1 || minY >= r.y2) return false;
    return true;
  }

  function polylineMidpoint(pts) {
    if (pts.length < 2) return pts[0] || { x: 0, y: 0 };
    let total = 0;
    const lens = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const len = Math.hypot(pts[i + 1].x - pts[i].x, pts[i + 1].y - pts[i].y);
      lens.push(len);
      total += len;
    }
    if (total === 0) return pts[0];
    let target = total / 2;
    for (let i = 0; i < lens.length; i++) {
      if (target <= lens[i]) {
        const t = lens[i] > 0 ? target / lens[i] : 0;
        return {
          x: pts[i].x + (pts[i + 1].x - pts[i].x) * t,
          y: pts[i].y + (pts[i + 1].y - pts[i].y) * t,
        };
      }
      target -= lens[i];
    }
    return pts[pts.length - 1];
  }

  function routeOrthogonal(p1, fromPort, p2, toPort, edge) {
    const fromNode = getNode(edge.from);
    const toNode = getNode(edge.to);
    const dist = Math.hypot(p2.x - p1.x, p2.y - p1.y);
    const baseStub = dist < 50 ? Math.max(1, Math.min(24, Math.floor(dist / 2) - 1)) : 24;
    const junctionNeedsBottomStub =
      fromNode && fromNode.type === 'junction' &&
      fromPort === 'bottom' &&
      (edge.isReturn || p2.y < p1.y - 8);
    const stub1 = (fromNode && fromNode.type === 'junction' && !junctionNeedsBottomStub) ? 0 : baseStub;
    const stub2 = toNode && toNode.type === 'junction' ? 0 : baseStub;

    const s1 = stub1 > 0 ? offsetPoint(p1, fromPort, stub1) : { ...p1 };
    const e1 = stub2 > 0 ? offsetPoint(p2, toPort, stub2) : { ...p2 };

    const pad = 14;
    const obstacles = [];
    const innerRects = new Map();
    for (const n of state.nodes) {
      if (n.type === 'junction') continue;
      obstacles.push({
        id: n.id,
        x1: n.x - pad,
        y1: n.y - pad,
        x2: n.x + n.width + pad,
        y2: n.y + n.height + pad,
      });
      innerRects.set(n.id, {
        x1: n.x + 1,
        y1: n.y + 1,
        x2: n.x + n.width - 1,
        y2: n.y + n.height - 1,
      });
    }

    const midX = (s1.x + e1.x) / 2;
    const midY = (s1.y + e1.y) / 2;

    const candidates = [
      // Direct L-bends
      [p1, s1, { x: s1.x, y: e1.y }, e1, p2],
      [p1, s1, { x: e1.x, y: s1.y }, e1, p2],
      // Standard Z-bends
      [p1, s1, { x: midX, y: s1.y }, { x: midX, y: e1.y }, e1, p2],
      [p1, s1, { x: s1.x, y: midY }, { x: e1.x, y: midY }, e1, p2],
    ];

    // Add detour candidates around all obstacles in the vertical/horizontal bands
    const corridorMinX = Math.min(s1.x, e1.x) - 30;
    const corridorMaxX = Math.max(s1.x, e1.x) + 30;
    const corridorMinY = Math.min(s1.y, e1.y) - 30;
    const corridorMaxY = Math.max(s1.y, e1.y) + 30;

    let minObsX = Math.min(s1.x, e1.x) - 36;
    let maxObsX = Math.max(s1.x, e1.x) + 36;
    let minObsY = Math.min(s1.y, e1.y) - 36;
    let maxObsY = Math.max(s1.y, e1.y) + 36;

    const detourXs = new Set();
    const detourYs = new Set();
    for (const o of obstacles) {
      if (o.y2 >= corridorMinY && o.y1 <= corridorMaxY) {
        detourXs.add(o.x1 - 14);
        detourXs.add(o.x2 + 14);
        minObsX = Math.min(minObsX, o.x1 - 16);
        maxObsX = Math.max(maxObsX, o.x2 + 16);
      }
      if (o.x2 >= corridorMinX && o.x1 <= corridorMaxX) {
        detourYs.add(o.y1 - 14);
        detourYs.add(o.y2 + 14);
        minObsY = Math.min(minObsY, o.y1 - 16);
        maxObsY = Math.max(maxObsY, o.y2 + 16);
      }
    }
    detourXs.add(minObsX);
    detourXs.add(maxObsX);
    detourYs.add(minObsY);
    detourYs.add(maxObsY);

    for (const dx of detourXs) {
      candidates.push([p1, s1, { x: dx, y: s1.y }, { x: dx, y: e1.y }, e1, p2]);
    }
    for (const dy of detourYs) {
      candidates.push([p1, s1, { x: s1.x, y: dy }, { x: e1.x, y: dy }, e1, p2]);
    }

    // 2-detour U-wrap candidates for opposite-side or same-side loop-backs (e.g. bottom -> top)
    for (const dx of [minObsX, maxObsX]) {
      for (const dy of [minObsY, maxObsY]) {
        candidates.push([p1, s1, { x: s1.x, y: dy }, { x: dx, y: dy }, { x: dx, y: e1.y }, e1, p2]);
        candidates.push([p1, s1, { x: dx, y: s1.y }, { x: dx, y: dy }, { x: e1.x, y: dy }, e1, p2]);
      }
    }

    let bestPts = simplifyPolyline(candidates[0]);
    let bestScore = Infinity;

    for (const raw of candidates) {
      const backtrackPenalty = hasBacktrack(raw) ? 500000 : 0;
      const pts = simplifyPolyline(raw);
      if (pts.length < 2) continue;

      let dirPenalty = 0;
      if (stub1 > 0 && !matchesPortDir(pts[0], pts[1], fromPort)) {
        dirPenalty += 500000;
      }
      if (stub2 > 0 && !matchesPortDir(pts[pts.length - 1], pts[pts.length - 2], toPort)) {
        dirPenalty += 500000;
      }

      let hits = 0;
      let length = 0;
      for (let i = 0; i < pts.length - 1; i++) {
        const a = pts[i];
        const b = pts[i + 1];
        length += Math.hypot(b.x - a.x, b.y - a.y);
        for (const o of obstacles) {
          // Allow the first stub to leave fromNode padding and last stub to enter toNode padding,
          // but NEVER allow passing through the interior of fromNode or toNode!
          if (i === 0 && o.id === edge.from) {
            const inner = innerRects.get(o.id);
            if (inner && segmentIntersectsRect(a, b, inner)) hits++;
            continue;
          }
          if (i === pts.length - 2 && o.id === edge.to) {
            const inner = innerRects.get(o.id);
            if (inner && segmentIntersectsRect(a, b, inner)) hits++;
            continue;
          }
          if (segmentIntersectsRect(a, b, o)) {
            hits++;
          }
        }
      }
      const bends = Math.max(0, pts.length - 2);
      const score = backtrackPenalty + dirPenalty + hits * 100000 + length + bends * 24;
      if (score < bestScore) {
        bestScore = score;
        bestPts = pts;
      }
    }

    return bestPts;
  }

  function shouldShowArrow(edge, p1, p2) {
    if (edge.arrow === 'show') return true;
    if (edge.arrow === 'hide') return false;
    if (state.arrowMode === 'none') return false;
    if (edge.isReturn) return true;
    const toNode = getNode(edge.to);
    if (toNode && toNode.type === 'junction') return false;

    if (state.arrowMode === 'all') return true;

    // 'auto': arrowhead only on upward / backward return lines
    if (p2.y < p1.y - 4) return true;
    const fromNode = getNode(edge.from);
    if (fromNode && toNode) {
      const fromCy = fromNode.y + fromNode.height / 2;
      const toCy = toNode.y + toNode.height / 2;
      if (toCy < fromCy - 8) return true;
    }
    return false;
  }

  function computeEdgePath(edge) {
    const fromNode = getNode(edge.from);
    const toNode = getNode(edge.to);
    if (!fromNode || !toNode) return null;

    const p1 = getPortCoords(fromNode, edge.fromPort);
    const p2 = getPortCoords(toNode, edge.toPort);
    const style = edge.style || 'orthogonal';

    // If user manually positioned waypoints, render polyline through them
    if (Array.isArray(edge.waypoints) && edge.waypoints.length > 0) {
      const pts = [p1, ...edge.waypoints.map((w) => ({ x: w.x, y: w.y })), p2];
      const d = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');
      const mid = polylineMidpoint(pts);
      return { d, midX: mid.x, midY: mid.y, points: pts };
    }

    if (style === 'straight') {
      return {
        d: `M ${p1.x} ${p1.y} L ${p2.x} ${p2.y}`,
        midX: (p1.x + p2.x) / 2,
        midY: (p1.y + p2.y) / 2,
        points: [p1, p2],
      };
    }

    if (style === 'orthogonal') {
      // Eliminate ugly micro-doglegs when ports are nearly aligned vertically or horizontally
      if ((edge.fromPort === 'bottom' && edge.toPort === 'top' && p2.y > p1.y + 4) ||
          (edge.fromPort === 'top' && edge.toPort === 'bottom' && p1.y > p2.y + 4)) {
        if (Math.abs(p1.x - p2.x) <= 12) {
          const ax = Math.round((p1.x + p2.x) / 2);
          const pts = [{ x: ax, y: p1.y }, { x: ax, y: p2.y }];
          return { d: `M ${ax} ${p1.y} L ${ax} ${p2.y}`, midX: ax, midY: (p1.y + p2.y) / 2, points: pts };
        }
      }
      if ((edge.fromPort === 'right' && edge.toPort === 'left' && p2.x > p1.x + 4) ||
          (edge.fromPort === 'left' && edge.toPort === 'right' && p1.x > p2.x + 4)) {
        if (Math.abs(p1.y - p2.y) <= 12) {
          const ay = Math.round((p1.y + p2.y) / 2);
          const pts = [{ x: p1.x, y: ay }, { x: p2.x, y: ay }];
          return { d: `M ${p1.x} ${ay} L ${p2.x} ${ay}`, midX: (p1.x + p2.x) / 2, midY: ay, points: pts };
        }
      }
      const pts = routeOrthogonal(p1, edge.fromPort, p2, edge.toPort, edge);
      const d = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');
      const mid = polylineMidpoint(pts);
      return { d, midX: mid.x, midY: mid.y, points: pts };
    }

    // Smooth cubic bezier curve
    const dist = Math.hypot(p2.x - p1.x, p2.y - p1.y);
    const offset = clamp(dist * 0.4, 30, 140);
    const cp1 = offsetPoint(p1, edge.fromPort, offset);
    const cp2 = offsetPoint(p2, edge.toPort, offset);

    const midX = 0.125 * p1.x + 0.375 * cp1.x + 0.375 * cp2.x + 0.125 * p2.x;
    const midY = 0.125 * p1.y + 0.375 * cp1.y + 0.375 * cp2.y + 0.125 * p2.y;

    const samples = [];
    for (let t = 0; t <= 1.001; t += 0.1) {
      const mt = 1 - t;
      samples.push({
        x: mt * mt * mt * p1.x + 3 * mt * mt * t * cp1.x + 3 * mt * t * t * cp2.x + t * t * t * p2.x,
        y: mt * mt * mt * p1.y + 3 * mt * mt * t * cp1.y + 3 * mt * t * t * cp2.y + t * t * t * p2.y,
      });
    }

    return {
      d: `M ${p1.x} ${p1.y} C ${cp1.x} ${cp1.y}, ${cp2.x} ${cp2.y}, ${p2.x} ${p2.y}`,
      midX,
      midY,
      points: samples,
    };
  }

  function pointToSegmentDist(pt, a, b) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const lenSq = dx * dx + dy * dy;
    let t = lenSq > 0 ? ((pt.x - a.x) * dx + (pt.y - a.y) * dy) / lenSq : 0;
    t = clamp(t, 0, 1);
    const projX = a.x + t * dx;
    const projY = a.y + t * dy;
    return { dist: Math.hypot(pt.x - projX, pt.y - projY), projX, projY };
  }

  const edgeGeomCache = new WeakMap();

  function findEdgeAtPoint(pt, excludeEdgeId = null, threshold = 16) {
    let best = null;
    for (const edge of state.edges) {
      if (edge.id === excludeEdgeId) continue;
      const geom = edgeGeomCache.get(edge) || computeEdgePath(edge);
      if (!geom || !geom.points || geom.points.length < 2) continue;
      for (let i = 0; i < geom.points.length - 1; i++) {
        const res = pointToSegmentDist(pt, geom.points[i], geom.points[i + 1]);
        if (res.dist <= threshold && (!best || res.dist < best.dist)) {
          best = { edge, dist: res.dist, projX: res.projX, projY: res.projY };
        }
      }
    }
    return best;
  }

  function splitEdgeWithJunction(targetEdge, worldX, worldY) {
    const jx = snap(worldX) - 6;
    const jy = snap(worldY) - 6;
    const junction = {
      id: uid('junc'),
      type: 'junction',
      x: jx,
      y: jy,
      width: 12,
      height: 12,
      text: '',
      fill: '#4f46e5',
      stroke: '#4f46e5',
      strokeWidth: 2,
      textColor: '#1e293b',
      fontSize: 12,
    };
    state.nodes.push(junction);

    const edge1 = {
      id: uid('edge'),
      from: targetEdge.from,
      fromPort: targetEdge.fromPort,
      to: junction.id,
      toPort: 'top',
      label: targetEdge.label || '',
      stroke: targetEdge.stroke || '#475569',
      strokeWidth: targetEdge.strokeWidth || 2,
      style: targetEdge.style || 'orthogonal',
      dashed: !!targetEdge.dashed,
      arrow: targetEdge.arrow || 'inherit',
      branch: targetEdge.branch || null,
    };

    const edge2 = {
      id: uid('edge'),
      from: junction.id,
      fromPort: 'bottom',
      to: targetEdge.to,
      toPort: targetEdge.toPort,
      label: '',
      stroke: targetEdge.stroke || '#475569',
      strokeWidth: targetEdge.strokeWidth || 2,
      style: targetEdge.style || 'orthogonal',
      dashed: !!targetEdge.dashed,
      arrow: targetEdge.arrow || 'inherit',
      isReturn: !!targetEdge.isReturn,
    };

    const idx = state.edges.findIndex((e) => e.id === targetEdge.id);
    if (idx >= 0) {
      state.edges.splice(idx, 1, edge1, edge2);
    } else {
      state.edges.push(edge1, edge2);
    }
    return junction;
  }

  function offsetPoint(pt, port, amount) {
    switch (port) {
      case 'top':    return { x: pt.x, y: pt.y - amount };
      case 'right':  return { x: pt.x + amount, y: pt.y };
      case 'bottom': return { x: pt.x, y: pt.y + amount };
      case 'left':   return { x: pt.x - amount, y: pt.y };
      default:       return pt;
    }
  }

  // --- Rendering ---
  let minimapTimer = null;
  function scheduleMinimapRender() {
    if (minimapTimer) return;
    minimapTimer = setTimeout(() => {
      minimapTimer = null;
      renderMinimap();
    }, 120);
  }

  function updateViewportTransformFast() {
    viewport.setAttribute('transform', `translate(${state.panX}, ${state.panY}) scale(${state.zoom})`);
  }

  function updateViewportTransform() {
    updateViewportTransformFast();
    const gridStep = GRID_SIZE * state.zoom;
    for (const pat of [dotGrid, squareGrid]) {
      if (!pat) continue;
      pat.setAttribute('width', String(gridStep));
      pat.setAttribute('height', String(gridStep));
      pat.setAttribute('x', String(state.panX % gridStep));
      pat.setAttribute('y', String(state.panY % gridStep));
    }
    zoomLabel.textContent = `${Math.round(state.zoom * 100)}%`;
    scheduleMinimapRender();
    window.FlowCollab?.repositionOverlays();
  }

  function computeContentBounds() {
    if (state.nodes.length === 0 && state.edges.length === 0) return null;
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;

    for (const n of state.nodes) {
      minX = Math.min(minX, n.x);
      minY = Math.min(minY, n.y);
      maxX = Math.max(maxX, n.x + n.width);
      maxY = Math.max(maxY, n.y + n.height);
    }

    for (const edge of state.edges) {
      const geom = computeEdgePath(edge);
      if (!geom) continue;
      if (geom.points) {
        for (const p of geom.points) {
          minX = Math.min(minX, p.x - 10);
          minY = Math.min(minY, p.y - 10);
          maxX = Math.max(maxX, p.x + 10);
          maxY = Math.max(maxY, p.y + 10);
        }
      }
      if (edge.label && edge.label.trim()) {
        const lpos = getEdgeLabelPosition(edge, geom);
        const boxW = Math.max(26, edge.label.trim().length * 7.6 + 14);
        const boxH = 22;
        minX = Math.min(minX, lpos.x - boxW / 2 - 4);
        minY = Math.min(minY, lpos.y - boxH / 2 - 4);
        maxX = Math.max(maxX, lpos.x + boxW / 2 + 4);
        maxY = Math.max(maxY, lpos.y + boxH / 2 + 4);
      }
    }

    if (!isFinite(minX)) return null;
    return { minX, minY, maxX, maxY };
  }

  let dragRenderRaf = null;
  let dragRenderFull = false;
  function scheduleDragRender(fullNodes = true) {
    if (fullNodes) dragRenderFull = true;
    if (dragRenderRaf !== null) return;
    dragRenderRaf = requestAnimationFrame(() => {
      dragRenderRaf = null;
      const doNodes = dragRenderFull;
      dragRenderFull = false;
      renderEdges();
      if (doNodes) renderNodes();
      renderSelectionOverlay();
      scheduleMinimapRender();
      window.FlowCollab?.repositionOverlays();
    });
  }

  function render() {
    updateViewportTransform();
    renderEdges();
    renderNodes();
    renderSelectionOverlay();
    renderInspector();
    if (emptyStateEl) {
      emptyStateEl.classList.toggle('hidden', state.nodes.length > 0);
    }
    scheduleMinimapRender();
    scheduleValidationCheck();
    scheduleLiveCodeUpdate();
    window.FlowCollab?.repositionOverlays();
  }

  function updateSelectionUI() {
    syncPrimarySelection();
    const nodeMap = new Map(state.nodes.map((n) => [n.id, n]));
    const edgeMap = new Map(state.edges.map((e) => [e.id, e]));
    nodesLayer.querySelectorAll('.node-group').forEach((g) => {
      g.classList.toggle('selected', state.selectedNodeIds.has(g.dataset.nodeId));
    });
    edgesLayer.querySelectorAll('.edge-group').forEach((g) => {
      const edgeId = g.dataset.edgeId;
      const edge = edgeMap.get(edgeId);
      const isSelected = edgeId === state.selectedEdgeId;
      g.classList.toggle('selected', isSelected);
      if (edge) {
        const fromNode = nodeMap.get(edge.from);
        const toNode = nodeMap.get(edge.to);
        const p1 = fromNode ? getPortCoords(fromNode, edge.fromPort) : { x: 0, y: 0 };
        const p2 = toNode ? getPortCoords(toNode, edge.toPort) : { x: 0, y: 0 };
        const color = isSelected ? '#4f46e5' : (edge.stroke || '#475569');
        const showArrow = shouldShowArrow(edge, p1, p2);
        const path = g.querySelector('.edge-path');
        if (path) {
          path.setAttribute('stroke', color);
          path.setAttribute('stroke-width', String(isSelected ? 2.8 : (edge.strokeWidth || 2)));
          if (showArrow) {
            const markerId = getArrowMarkerId(color);
            path.setAttribute('marker-end', `url(#${markerId})`);
          } else {
            path.removeAttribute('marker-end');
          }
        }
      }
    });
    renderSelectionOverlay();
    renderInspector();
    syncCodeLineHighlights();
  }

  function renderSelectionOverlay() {
    if (interaction && (interaction.mode === 'connect' || interaction.mode === 'reconnect-edge' || interaction.mode === 'marquee')) return;
    overlayLayer.innerHTML = '';

    // Alignment guides while dragging
    if (alignGuides.length > 0) {
      for (const guide of alignGuides) {
        if (guide.type === 'v') {
          overlayLayer.appendChild(createSvgEl('line', {
            class: 'align-guide',
            x1: guide.pos,
            y1: guide.min - 40,
            x2: guide.pos,
            y2: guide.max + 40,
          }));
        } else {
          overlayLayer.appendChild(createSvgEl('line', {
            class: 'align-guide',
            x1: guide.min - 40,
            y1: guide.pos,
            x2: guide.max + 40,
            y2: guide.pos,
          }));
        }
      }
    }

    // Multi-selection outlines
    if (state.selectedNodeIds.size > 1) {
      for (const id of state.selectedNodeIds) {
        const n = getNode(id);
        if (!n || n.type === 'junction') continue;
        overlayLayer.appendChild(createSvgEl('rect', {
          x: n.x - 3,
          y: n.y - 3,
          width: n.width + 6,
          height: n.height + 6,
          fill: 'none',
          stroke: '#4f46e5',
          'stroke-width': 1.5,
          'stroke-dasharray': '4 3',
          'pointer-events': 'none',
        }));
      }
      return;
    }

    const node = getNode(state.selectedNodeId);
    if (node && node.type !== 'junction') {
      const g = createSvgEl('g', { transform: `translate(${node.x}, ${node.y})` });
      g.appendChild(createSvgEl('rect', {
        x: -3,
        y: -3,
        width: node.width + 6,
        height: node.height + 6,
        fill: 'none',
        stroke: '#4f46e5',
        'stroke-width': 1.5,
        'stroke-dasharray': '4 3',
        'pointer-events': 'none',
      }));

      const handles = node.type === 'vartable'
        ? [
            { id: 'w', x: -5, y: node.height / 2 - 4 },
            { id: 'e', x: node.width - 3, y: node.height / 2 - 4 },
          ]
        : [
            { id: 'nw', x: -5, y: -5 },
            { id: 'ne', x: node.width - 3, y: -5 },
            { id: 'sw', x: -5, y: node.height - 3 },
            { id: 'se', x: node.width - 3, y: node.height - 3 },
          ];
      for (const h of handles) {
        g.appendChild(createSvgEl('rect', {
          class: 'resize-handle',
          'data-handle': h.id,
          'data-node-id': node.id,
          x: h.x,
          y: h.y,
          width: 8,
          height: 8,
          rx: 2,
        }));
      }
      // 1-click floating Input ' <-> Output ° pill right above selected I/O block
      if (node.type === 'input' || node.type === 'output' || node.type === 'parallelogram') {
        const pillG = createSvgEl('g', {
          class: 'io-quick-pill',
          'data-node-id': node.id,
          transform: `translate(${Math.max(0, node.width - 112)}, -30)`,
        });
        pillG.appendChild(createSvgEl('rect', {
          x: 0, y: 0, width: 112, height: 22, rx: 11,
          fill: node.type === 'output' ? '#16a34a' : '#db2777',
          class: 'io-pill-bg',
        }));
        const pt = createSvgEl('text', {
          x: 56, y: 11.5,
          'text-anchor': 'middle',
          'dominant-baseline': 'central',
          'font-family': 'Inter, Arial, sans-serif',
          'font-size': 10.5,
          'font-weight': 700,
          fill: '#ffffff',
          'pointer-events': 'none',
        });
        pt.textContent = node.type === 'output' ? "Output ° ⇄ '" : "Input ' ⇄ °";
        pillG.appendChild(pt);
        g.appendChild(pillG);
      }
      overlayLayer.appendChild(g);
      return;
    }

    const edge = getEdge(state.selectedEdgeId);
    if (edge) {
      const geom = computeEdgePath(edge);
      if (!geom || !geom.points || geom.points.length < 2) return;
      const pts = geom.points;

      // Draggable segment midpoints & corner waypoints for orthogonal/waypoint edges
      const style = edge.style || 'orthogonal';
      if (style === 'orthogonal' || (Array.isArray(edge.waypoints) && edge.waypoints.length > 0)) {
        // Segment handles
        for (let i = 1; i < pts.length - 2; i++) {
          const a = pts[i];
          const b = pts[i + 1];
          const len = Math.hypot(b.x - a.x, b.y - a.y);
          if (len < 20) continue;
          const isHoriz = Math.abs(b.y - a.y) < 1;
          const isVert = Math.abs(b.x - a.x) < 1;
          if (!isHoriz && !isVert) continue;
          const mx = (a.x + b.x) / 2;
          const my = (a.y + b.y) / 2;
          overlayLayer.appendChild(createSvgEl('rect', {
            class: `edge-segment-handle ${isHoriz ? 'seg-h' : 'seg-v'}`,
            'data-edge-id': edge.id,
            'data-seg-idx': i,
            'data-seg-dir': isHoriz ? 'h' : 'v',
            x: mx - 5,
            y: my - 5,
            width: 10,
            height: 10,
            rx: 2,
          }));
        }

        // Waypoint handles (intermediate corners)
        for (let i = 1; i < pts.length - 1; i++) {
          overlayLayer.appendChild(createSvgEl('circle', {
            class: 'edge-waypoint-handle',
            'data-edge-id': edge.id,
            'data-wp-idx': i - 1,
            cx: pts[i].x,
            cy: pts[i].y,
            r: 4.5,
          }));
        }
      }

      // Start & end draggable endpoint handles
      const pStart = pts[0];
      const pEnd = pts[pts.length - 1];
      overlayLayer.appendChild(createSvgEl('circle', {
        class: 'edge-endpoint-handle',
        'data-edge-id': edge.id,
        'data-end': 'start',
        cx: pStart.x,
        cy: pStart.y,
        r: 6,
      }));
      overlayLayer.appendChild(createSvgEl('circle', {
        class: 'edge-endpoint-handle',
        'data-edge-id': edge.id,
        'data-end': 'end',
        cx: pEnd.x,
        cy: pEnd.y,
        r: 6,
      }));
    }
  }

  function renderEdges() {
    edgesLayer.innerHTML = '';
    const nodeMap = new Map(state.nodes.map((n) => [n.id, n]));
    for (const edge of state.edges) {
      const geom = computeEdgePath(edge);
      if (!geom) continue;
      edgeGeomCache.set(edge, geom);

      const fromNode = nodeMap.get(edge.from);
      const toNode = nodeMap.get(edge.to);
      const p1 = getPortCoords(fromNode, edge.fromPort);
      const p2 = getPortCoords(toNode, edge.toPort);

      const isSelected = edge.id === state.selectedEdgeId;
      const color = isSelected ? '#4f46e5' : (edge.stroke || '#475569');
      const showArrow = shouldShowArrow(edge, p1, p2);

      const g = createSvgEl('g', {
        class: `edge-group${isSelected ? ' selected' : ''}`,
        'data-edge-id': edge.id,
      });

      const hit = createSvgEl('path', {
        class: 'edge-hit',
        d: geom.d,
      });

      const pathAttrs = {
        class: 'edge-path',
        d: geom.d,
        stroke: color,
        'stroke-width': isSelected ? 2.8 : (edge.strokeWidth || 2),
      };
      if (showArrow) {
        const markerId = getArrowMarkerId(color);
        pathAttrs['marker-end'] = `url(#${markerId})`;
      }
      if (edge.dashed) {
        pathAttrs['stroke-dasharray'] = '7 5';
      }
      const path = createSvgEl('path', pathAttrs);

      g.appendChild(hit);
      g.appendChild(path);

      if (edge.label && edge.label.trim() !== '') {
        const labelText = edge.label.trim();
        const lpos = getEdgeLabelPosition(edge, geom);
        const isVF = (labelText === 'V' || labelText === 'F') && fromNode?.type === 'diamond';
        const boxW = isVF ? 22 : Math.max(32, labelText.length * 7.6 + 16);
        const boxH = 22;
        const bg = createSvgEl('rect', {
          class: 'edge-label-bg',
          x: lpos.x - boxW / 2,
          y: lpos.y - boxH / 2,
          width: boxW,
          height: boxH,
        });
        const txt = createSvgEl('text', {
          class: 'edge-label-text',
          x: lpos.x,
          y: lpos.y,
        });
        if (isVF) {
          txt.setAttribute('font-weight', '700');
          txt.setAttribute('fill', labelText === 'V' ? '#16a34a' : '#dc2626');
        }
        txt.textContent = labelText;
        g.appendChild(bg);
        g.appendChild(txt);
      }

      edgesLayer.appendChild(g);
    }
  }

  function renderNodes() {
    nodesLayer.innerHTML = '';
    const hideNotes = !!(window.FlowSettings && window.FlowSettings.get().hideNotes);
    const isReadOnly = !!(window.FlowCollab && window.FlowCollab.isReadOnly());
    const inCounts = new Map();
    const outCounts = new Map();
    for (const e of state.edges) {
      inCounts.set(e.to, (inCounts.get(e.to) || 0) + 1);
      outCounts.set(e.from, (outCounts.get(e.from) || 0) + 1);
    }
    for (const node of state.nodes) {
      if (hideNotes && node.type === 'note') continue;
      const isSelected = state.selectedNodeIds.has(node.id);
      if (node.type === 'junction') {
        const g = createSvgEl('g', {
          class: `node-group junction-node${isSelected ? ' selected' : ''}`,
          transform: `translate(${node.x}, ${node.y})`,
          'data-node-id': node.id,
        });
        const inCount = inCounts.get(node.id) || 0;
        const outCount = outCounts.get(node.id) || 0;
        // Open merge junction (like If 1-way / If 2-way meeting point): show crisp downward exit stem!
        if (inCount >= 2 && outCount === 0) {
          g.appendChild(createSvgEl('line', {
            class: 'edge-path',
            x1: node.width / 2,
            y1: node.height / 2,
            x2: node.width / 2,
            y2: node.height / 2 + 28,
            stroke: '#475569',
            'stroke-width': 2,
          }));
        }
        g.appendChild(createSvgEl('circle', {
          class: 'junction-hit',
          cx: node.width / 2,
          cy: node.height / 2,
          r: 11,
        }));
        g.appendChild(createSvgEl('circle', {
          class: 'junction-dot',
          cx: node.width / 2,
          cy: node.height / 2,
          r: 4.5,
        }));
        g.appendChild(createSvgEl('circle', {
          class: 'port',
          'data-port': 'bottom',
          'data-node-id': node.id,
          cx: node.width / 2,
          cy: (inCount >= 2 && outCount === 0) ? (node.height / 2 + 28) : (node.height / 2),
          r: 5,
        }));
        nodesLayer.appendChild(g);
        continue;
      }

      if (node.type === 'vartable') {
        if (!Array.isArray(node.rows)) {
          node.rows = [{ nome: '', tipo: 'INT', vc: 'V', iol: 'I' }];
        }
        if (!Array.isArray(node.columns) || node.columns.length === 0) {
          node.columns = [
            { key: 'nome', label: 'NOME' },
            { key: 'tipo', label: 'TIPO' },
            { key: 'vc', label: 'V/C' },
            { key: 'iol', label: 'I/O/L' },
          ];
        }
        const vtCfg = (window.FlowSettings && window.FlowSettings.get().varTable) || {
          title: 'Tabella Variabili',
          font: 'inherit',
          buttonMode: 'both',
          headerBg: '#f1f5f9',
          borderColor: '#475569',
          bgColor: '#ffffff',
          textColor: '#0f172a',
        };
        const isDarkTheme = !!(window.FlowSettings && window.FlowSettings.resolveTheme() === 'dark');
        const vtBg = (isDarkTheme && vtCfg.bgColor === '#ffffff') ? '#1e293b' : (vtCfg.bgColor || '#ffffff');
        const vtHeaderBg = (isDarkTheme && vtCfg.headerBg === '#f1f5f9') ? '#0f172a' : (vtCfg.headerBg || '#f1f5f9');
        const vtBorder = (isDarkTheme && vtCfg.borderColor === '#475569') ? '#64748b' : (vtCfg.borderColor || '#475569');
        const vtText = (isDarkTheme && vtCfg.textColor === '#0f172a') ? '#f1f5f9' : (vtCfg.textColor || '#0f172a');
        updateVarTableHeight(node);
        const g = createSvgEl('g', {
          class: `node-group vartable-node${isSelected ? ' selected' : ''}${node.id === state.errorNodeId ? ' node-error' : ''}`,
          transform: `translate(${node.x}, ${node.y})`,
          'data-node-id': node.id,
        });
        const fo = createSvgEl('foreignObject', {
          class: 'vartable-fo',
          x: 0,
          y: 0,
          width: node.width,
          height: node.height,
        });
        const card = document.createElement('div');
        card.setAttribute('xmlns', 'http://www.w3.org/1999/xhtml');
        card.className = 'vartable-card';
        card.style.height = 'auto';
        card.style.background = vtBg;
        card.style.borderColor = vtBorder;
        card.style.color = vtText;
        if (vtCfg.font && vtCfg.font !== 'inherit') card.style.fontFamily = vtCfg.font;

        const hdr = document.createElement('div');
        hdr.className = 'vartable-header';
        hdr.style.background = vtHeaderBg;
        hdr.style.color = vtText;
        const hdrTitle = document.createElement('span');
        hdrTitle.textContent = vtCfg.title || 'Tabella Variabili';
        hdr.appendChild(hdrTitle);

        const hdrBtns = document.createElement('div');
        hdrBtns.style.display = 'flex';
        hdrBtns.style.gap = '4px';

        if (vtCfg.buttonMode === 'rows' || vtCfg.buttonMode === 'both') {
          const addBtn = document.createElement('button');
          addBtn.className = 'vartable-add-btn';
          addBtn.type = 'button';
          addBtn.textContent = '+ Riga';
          addBtn.addEventListener('pointerdown', (ev) => ev.stopPropagation());
          addBtn.addEventListener('click', (ev) => {
            ev.stopPropagation();
            if (guardReadOnly()) return;
            node.rows.push({ nome: '', tipo: 'INT', vc: 'V', iol: 'L' });
            updateVarTableHeight(node);
            pushHistory();
            render();
            const newInput = nodesLayer.querySelector(`.node-group[data-node-id="${node.id}"] tr:last-child input`);
            if (newInput) newInput.focus();
          });
          hdrBtns.appendChild(addBtn);
        }

        if (vtCfg.buttonMode === 'cols' || vtCfg.buttonMode === 'both') {
          const addColBtn = document.createElement('button');
          addColBtn.className = 'vartable-add-btn';
          addColBtn.type = 'button';
          addColBtn.textContent = '+ Col';
          addColBtn.title = 'Aggiungi colonna';
          addColBtn.addEventListener('pointerdown', (ev) => ev.stopPropagation());
          addColBtn.addEventListener('click', async (ev) => {
            ev.stopPropagation();
            if (guardReadOnly()) return;
            const colName = await window.FlowDialog.prompt({
              title: 'Nuova colonna',
              message: 'Inserisci il nome della nuova colonna:',
              defaultValue: `COL${node.columns.length + 1}`,
              placeholder: 'NOTE',
              confirmText: 'Aggiungi',
            });
            if (!colName || !colName.trim()) return;
            const key = `col_${Date.now().toString(36)}`;
            node.columns.push({ key, label: colName.trim().toUpperCase() });
            node.width = Math.min(640, node.width + 72);
            pushHistory();
            render();
          });
          hdrBtns.appendChild(addColBtn);
        }

        hdr.appendChild(hdrBtns);
        card.appendChild(hdr);

        const tbl = document.createElement('table');
        tbl.className = 'vartable-table';
        const colgroup = document.createElement('colgroup');
        if (node.columns.length === 4) {
          ['38%', '24%', '14%', '16%'].forEach((pct) => {
            const c = document.createElement('col');
            c.style.width = pct;
            colgroup.appendChild(c);
          });
        } else {
          node.columns.forEach(() => colgroup.appendChild(document.createElement('col')));
        }
        const colDel = document.createElement('col');
        colDel.style.width = '24px';
        colgroup.appendChild(colDel);
        tbl.appendChild(colgroup);
        const thead = document.createElement('thead');
        const htr = document.createElement('tr');
        node.columns.forEach((colObj) => {
          const th = document.createElement('th');
          th.textContent = colObj.label;
          th.style.background = vtHeaderBg;
          th.style.color = vtText;
          htr.appendChild(th);
        });
        const thDel = document.createElement('th');
        thDel.style.width = '24px';
        thDel.style.background = vtHeaderBg;
        htr.appendChild(thDel);
        thead.appendChild(htr);
        tbl.appendChild(thead);

        const tbody = document.createElement('tbody');
        node.rows.forEach((row, rIdx) => {
          const tr = document.createElement('tr');
          node.columns.forEach((colObj, cIdx) => {
            const colKey = colObj.key;
            const td = document.createElement('td');
            const inp = document.createElement('input');
            inp.type = 'text';
            inp.value = row[colKey] || '';
            inp.readOnly = isReadOnly;
            inp.style.color = vtText;
            if (vtCfg.font && vtCfg.font !== 'inherit') inp.style.fontFamily = vtCfg.font;
            inp.setAttribute('data-row', String(rIdx));
            inp.setAttribute('data-col', colKey);
            inp.addEventListener('pointerdown', (ev) => ev.stopPropagation());
            inp.addEventListener('input', () => {
              if (guardReadOnly()) { inp.value = row[colKey] || ''; return; }
              row[colKey] = inp.value;
              autosave();
              scheduleValidationCheck();
            });
            inp.addEventListener('change', () => {
              if (guardReadOnly()) return;
              pushHistory();
            });
            inp.addEventListener('keydown', (ev) => {
              ev.stopPropagation();
              if (ev.key === 'Tab' && !ev.shiftKey && rIdx === node.rows.length - 1 && cIdx === node.columns.length - 1) {
                ev.preventDefault();
                if (guardReadOnly()) return;
                node.rows.push({ nome: '', tipo: 'INT', vc: 'V', iol: 'L' });
                updateVarTableHeight(node);
                pushHistory();
                render();
                const nextInp = nodesLayer.querySelector(`.node-group[data-node-id="${node.id}"] tr:last-child input`);
                if (nextInp) nextInp.focus();
              }
            });
            td.appendChild(inp);
            tr.appendChild(td);
          });

          const tdDel = document.createElement('td');
          const delBtn = document.createElement('button');
          delBtn.type = 'button';
          delBtn.className = 'vartable-del-btn';
          delBtn.textContent = '×';
          delBtn.title = 'Elimina riga';
          delBtn.addEventListener('pointerdown', (ev) => ev.stopPropagation());
          delBtn.addEventListener('click', (ev) => {
            ev.stopPropagation();
            if (guardReadOnly()) return;
            node.rows.splice(rIdx, 1);
            if (node.rows.length === 0) node.rows.push({ nome: '', tipo: 'INT', vc: 'V', iol: 'I' });
            updateVarTableHeight(node);
            pushHistory();
            render();
          });
          tdDel.appendChild(delBtn);
          tr.appendChild(tdDel);
          tbody.appendChild(tr);
        });
        tbl.appendChild(tbody);
        card.appendChild(tbl);
        fo.appendChild(card);
        g.appendChild(fo);
        nodesLayer.appendChild(g);
        const exactH = Math.max(76, Math.ceil(card.offsetHeight) + 2);
        if (exactH > 76 && Math.abs(exactH - node.height) >= 1) {
          node.height = exactH;
          fo.setAttribute('height', exactH);
        }
        continue;
      }

      const isSimActive = node.id === state.simActiveNodeId;
      const simFlashCls = (node.id === state.simFlashNodeId && state.simFlashType) ? ` node-sim-${state.simFlashType}` : '';
      const g = createSvgEl('g', {
        class: `node-group${node.type === 'prompt' ? ' prompt-node' : ''}${isSelected ? ' selected' : ''}${node.id === state.errorNodeId ? ' node-error' : ''}${isSimActive ? ' node-sim-active' : ''}${simFlashCls}`,
        transform: `translate(${node.x}, ${node.y})`,
        'data-node-id': node.id,
      });

      // Shape elements
      const shapes = buildShapeElements(node);
      shapes.forEach((el) => g.appendChild(el));

      // Text via foreignObject (safe plain text only — never executes anything)
      const fo = createSvgEl('foreignObject', {
        class: 'node-text-fo',
        x: 0,
        y: 0,
        width: node.width,
        height: node.height,
      });
      const div = document.createElement('div');
      div.setAttribute('xmlns', 'http://www.w3.org/1999/xhtml');
      div.className = `node-text-box${node.type === 'prompt' ? ' prompt-text' : ''}`;
      const isDarkUi = !!(window.FlowSettings && window.FlowSettings.resolveTheme() === 'dark');
      const promptDarkText = (node.type === 'prompt' && isDarkUi && (!node.textColor || node.textColor === '#0f172a')) ? '#f1f5f9' : null;
      const cfgFontSize = (window.FlowSettings && window.FlowSettings.get().fontSize) || 14;
      div.style.color = promptDarkText || node.textColor || '#1e293b';
      div.style.fontSize = `${node.customFontSize ? node.fontSize : (node.type === 'connector' ? (node.fontSize || 16) : (node.fontSize && node.fontSize !== 14 ? node.fontSize : cfgFontSize))}px`;
      if (node.type === 'connector') div.style.fontWeight = '700';
      div.style.padding = getTextPadding(node);
      const rawNodeText = node.text || '';
      const varTrig = (window.FlowSettings && window.FlowSettings.get().varTriggerChar) || '@';
      if ((node.type === 'output' || node.type === 'input') && rawNodeText.includes(varTrig)) {
        const escT = varTrig.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const pillRe = new RegExp(`(${escT}[A-Za-z_][A-Za-z0-9_]*(?:\\[[^\\]]+\\])?)`, 'g');
        const parts = rawNodeText.split(pillRe);
        for (let pi = 0; pi < parts.length; pi++) {
          const part = parts[pi];
          if (!part) continue;
          if (pi % 2 === 1) {
            const pill = document.createElement('span');
            pill.className = 'var-mention-pill';
            pill.textContent = part;
            div.appendChild(pill);
          } else {
            div.appendChild(document.createTextNode(part));
          }
        }
      } else {
        div.textContent = rawNodeText;
      }
      fo.appendChild(div);
      g.appendChild(fo);

      // Connection ports (top, right, bottom, left) on actual shape border (not for prompt/vartable)
      if (node.type !== 'prompt' && node.type !== 'vartable') {
        const portNames = ['top', 'right', 'bottom', 'left'];
        for (const name of portNames) {
          const pt = getPortLocalCoords(node, name);
          g.appendChild(createSvgEl('circle', {
            class: 'port',
            'data-port': name,
            'data-node-id': node.id,
            cx: pt.x,
            cy: pt.y,
            r: 5.5,
          }));
        }
      }

      nodesLayer.appendChild(g);
    }
  }

  function renderInspector() {
    const node = getNode(state.selectedNodeId);
    const edge = getEdge(state.selectedEdgeId);

    inspectorEmpty.classList.add('hidden');
    inspectorMulti.classList.add('hidden');
    inspectorNode.classList.add('hidden');
    inspectorEdge.classList.add('hidden');

    if (state.selectedNodeIds.size > 1) {
      inspectorTitle.textContent = 'Selezione Multipla';
      multiCount.textContent = `${state.selectedNodeIds.size} elementi selezionati`;
      inspectorMulti.classList.remove('hidden');
      return;
    }

    if (node) {
      if (node.type === 'junction') {
        inspectorTitle.textContent = 'Punto di unione';
        inspectorEmpty.classList.remove('hidden');
        return;
      }
      const isVarTable = node.type === 'vartable';
      const isPrompt = node.type === 'prompt';
      const isIO = node.type === 'input' || node.type === 'output' || node.type === 'parallelogram';
      inspectorTitle.textContent = isVarTable ? 'Tabella Variabili' : (isPrompt ? 'Testo libero' : 'Proprietà Blocco');
      inspectorNode.classList.remove('hidden');

      if (fieldIoSwitch) {
        fieldIoSwitch.classList.toggle('hidden', !isIO);
        fieldIoSwitch.querySelectorAll('.io-seg-btn').forEach((b) => {
          b.classList.toggle('active', b.dataset.ioMode === node.type);
        });
      }
      fieldNodeType.classList.toggle('hidden', isVarTable);
      fieldPropText.classList.toggle('hidden', isVarTable);
      fieldDiamondSwap.classList.toggle('hidden', node.type !== 'diamond');

      fieldNodeColors.classList.toggle('hidden', isVarTable);
      fieldPropFill.classList.toggle('hidden', isVarTable || isPrompt);
      fieldPropStroke.classList.toggle('hidden', isVarTable || isPrompt);
      fieldColorSwatches.classList.toggle('hidden', isVarTable || isPrompt);
      fieldNodeTypography.classList.toggle('hidden', isVarTable);
      fieldPropStrokeWidth.classList.toggle('hidden', isVarTable || isPrompt);
      fieldPropHeight.classList.toggle('hidden', isVarTable);

      if (!isVarTable) {
        propType.value = node.type;
        if (document.activeElement !== propText) propText.value = node.text || '';
      }
      propFill.value = (node.fill && node.fill !== 'transparent') ? node.fill : '#ffffff';
      propStroke.value = (node.stroke && node.stroke !== 'transparent') ? node.stroke : '#475569';
      propTextColor.value = node.textColor || '#1e293b';
      propFontSize.value = node.fontSize || 14;
      propStrokeWidth.value = node.strokeWidth || 2;
      propWidth.value = Math.round(node.width);
      propHeight.value = Math.round(node.height);
    } else if (edge) {
      inspectorTitle.textContent = 'Proprietà Freccia';
      inspectorEdge.classList.remove('hidden');
      if (document.activeElement !== edgeLabelInput) edgeLabelInput.value = edge.label || '';
      edgeStyleSelect.value = edge.style || 'orthogonal';
      edgeArrowSelect.value = edge.arrow || 'inherit';
      edgeColorInput.value = edge.stroke || '#475569';
      edgeDashedSelect.value = edge.dashed ? 'dashed' : 'solid';
    } else {
      inspectorTitle.textContent = 'Proprietà';
      inspectorEmpty.classList.remove('hidden');
    }
  }

  // --- Node & Edge Mutations ---
  function createNodeData(type, centerX, centerY, initialText = null) {
    const actualType = type === 'end' ? 'oval' : type;
    const def = SHAPE_DEFAULTS[actualType] || SHAPE_DEFAULTS.rect;
    const isJunction = actualType === 'junction';
    const cx = isJunction ? Math.round(centerX) : snap(centerX);
    const cy = isJunction ? Math.round(centerY) : snap(centerY);
    const defaultFs = (window.FlowSettings && window.FlowSettings.get().fontSize) || 14;
    const node = {
      id: uid('node'),
      type: actualType,
      x: Math.round(cx - def.w / 2),
      y: Math.round(cy - def.h / 2),
      width: def.w,
      height: def.h,
      text: initialText !== null
        ? initialText
        : (type === 'end' ? 'FINE' : (actualType === 'connector' ? getNextConnectorNumber() : '')),
      fill: def.fill,
      stroke: def.stroke,
      strokeWidth: 2,
      textColor: def.textColor,
      fontSize: actualType === 'connector' ? 16 : defaultFs,
    };
    if (actualType === 'diamond') {
      node.truePort = 'right';
      node.falsePort = 'left';
    }
    if (actualType === 'vartable') {
      node.rows = [
        { nome: '', tipo: 'INT', vc: 'V', iol: 'I' },
        { nome: '', tipo: 'INT', vc: 'V', iol: 'L' },
      ];
      updateVarTableHeight(node);
    }
    if (node.text) autoResizeNodeForText(node);
    return node;
  }

  function createEdgeData(from, fromPort, to, toPort, opts = {}) {
    return {
      id: uid('edge'),
      from,
      fromPort,
      to,
      toPort,
      label: opts.label || '',
      branch: opts.branch || null,
      stroke: opts.stroke || '#475569',
      strokeWidth: opts.strokeWidth || 2,
      style: opts.style || 'orthogonal',
      dashed: !!opts.dashed,
      arrow: opts.arrow || 'inherit',
      isReturn: !!opts.isReturn,
    };
  }

  function computeFragmentBounds(nodes, edges = []) {
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;

    for (const n of nodes) {
      minX = Math.min(minX, n.x);
      maxX = Math.max(maxX, n.x + n.width);
      minY = Math.min(minY, n.y);
      maxY = Math.max(maxY, n.y + n.height);
    }

    // Account for routing stubs/detours on internal return edges (left loop-back and bottom return stub)
    const hasLeftReturn = edges.some((e) => e.isReturn && e.toPort === 'left');
    const hasBottomReturn = edges.some((e) => e.isReturn && e.fromPort === 'bottom');
    if (hasLeftReturn) minX -= 32;
    if (hasBottomReturn) maxY += 28;

    return {
      minX,
      maxX,
      minY,
      maxY,
      width: maxX - minX,
      height: maxY - minY,
    };
  }

  function translateFragment(frag, dx, dy) {
    const rdx = Math.round(dx);
    const rdy = Math.round(dy);
    if (rdx === 0 && rdy === 0) return;
    for (const n of frag.nodes) {
      n.x += rdx;
      n.y += rdy;
    }
    for (const e of frag.edges) {
      if (Array.isArray(e.waypoints)) {
        e.waypoints = e.waypoints.map((w) => ({ x: w.x + rdx, y: w.y + rdy }));
      }
    }
    frag.bounds = {
      minX: frag.bounds.minX + rdx,
      maxX: frag.bounds.maxX + rdx,
      minY: frag.bounds.minY + rdy,
      maxY: frag.bounds.maxY + rdy,
      width: frag.bounds.width,
      height: frag.bounds.height,
    };
  }

  function setNodeIoMode(node, targetMode) {
    if (guardReadOnly()) return;
    if (!node || (targetMode !== 'input' && targetMode !== 'output')) return;
    if (node.type === targetMode) return;
    const oldDef = SHAPE_DEFAULTS[node.type] || SHAPE_DEFAULTS.input;
    const newDef = SHAPE_DEFAULTS[targetMode];
    node.type = targetMode;
    if (node.fill === oldDef.fill) node.fill = newDef.fill;
    if (node.stroke === oldDef.stroke) node.stroke = newDef.stroke;
    if (node.textColor === oldDef.textColor) node.textColor = newDef.textColor;
    pushHistory();
    render();
    showToast(targetMode === 'input' ? 'Input' : 'Output');
  }

  fieldIoSwitch?.querySelectorAll('.io-seg-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const node = getNode(state.selectedNodeId);
      if (node) setNodeIoMode(node, btn.dataset.ioMode);
    });
  });

  // --- Inline @Variable Mention Autocomplete (like AI agent @skills) ---
  function getVarTriggerChar() {
    const v = window.FlowSettings && window.FlowSettings.get().varTriggerChar;
    if (v === 'none') return '';
    return v || '@';
  }

  function collectFlowVariableEntries() {
    const map = new Map();
    const reserved = new Set(['if', 'else', 'for', 'while', 'do', 'int', 'float', 'double', 'char', 'bool', 'string', 'true', 'false', 'vero', 'falso', 'and', 'or', 'not', 'mod', 'div', 'return', 'print', 'printf', 'scanf', 'input']);
    for (const n of state.nodes) {
      if (n.type === 'vartable' && Array.isArray(n.rows)) {
        for (const r of n.rows) {
          const name = String(r.nome || r.name || '').trim().replace(/\[.*\]$/, '');
          if (/^[A-Za-z_][A-Za-z0-9_]*$/.test(name) && !reserved.has(name.toLowerCase())) {
            map.set(name, String(r.tipo || r.type || '').trim());
          }
        }
      } else if (n.type === 'input' || n.type === 'parallelogram') {
        const parts = String(n.text || '').split(/[,;]+/);
        for (const p of parts) {
          const name = p.trim().replace(/^['°]\s*/, '').replace(/\[.*\]$/, '');
          if (/^[A-Za-z_][A-Za-z0-9_]*$/.test(name) && !reserved.has(name.toLowerCase()) && !map.has(name)) {
            map.set(name, '');
          }
        }
      } else if (n.type === 'rect' || n.type === 'for') {
        const matches = String(n.text || '').matchAll(/\b([A-Za-z_][A-Za-z0-9_]*)\s*(?:=|←)/g);
        for (const m of matches) {
          if (!reserved.has(m[1].toLowerCase()) && !map.has(m[1])) map.set(m[1], '');
        }
      }
    }
    return Array.from(map.entries()).map(([name, type]) => ({ name, type }));
  }

  let mentionMenuEl = null;
  let mentionState = null; // { ta, startIdx, items, activeIdx }

  function closeVarMentionMenu() {
    if (mentionMenuEl) { mentionMenuEl.remove(); mentionMenuEl = null; }
    mentionState = null;
  }

  function applyVarMentionChoice(item) {
    if (!mentionState || !item) return;
    const { ta, startIdx } = mentionState;
    const trig = getVarTriggerChar();
    const curPos = ta.selectionStart;
    const val = ta.value;
    const inserted = `${trig}${item.name}`;
    const nextVal = `${val.slice(0, startIdx)}${inserted}${val.slice(curPos)}`;
    const nextPos = startIdx + inserted.length;
    closeVarMentionMenu();
    ta.value = nextVal;
    ta.selectionStart = ta.selectionEnd = nextPos;
    ta.dispatchEvent(new Event('input', { bubbles: true }));
    ta.focus();
  }

  function renderVarMentionMenu() {
    if (!mentionState) { closeVarMentionMenu(); return; }
    const { ta, items, activeIdx } = mentionState;
    if (items.length === 0) { closeVarMentionMenu(); return; }

    if (!mentionMenuEl) {
      mentionMenuEl = document.createElement('div');
      mentionMenuEl.className = 'var-mention-menu';
      document.body.appendChild(mentionMenuEl);
    }
    const trig = getVarTriggerChar();
    mentionMenuEl.innerHTML = '';
    items.forEach((it, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `var-mention-item${idx === activeIdx ? ' active' : ''}`;
      btn.innerHTML = `<span class="var-mention-item-name"><span class="var-mention-item-trig"></span><span class="var-mention-item-txt"></span></span>${it.type ? `<span class="var-mention-item-type">${it.type}</span>` : ''}`;
      btn.querySelector('.var-mention-item-trig').textContent = trig;
      btn.querySelector('.var-mention-item-txt').textContent = it.name;
      btn.addEventListener('mousedown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        applyVarMentionChoice(it);
      });
      mentionMenuEl.appendChild(btn);
    });

    const r = ta.getBoundingClientRect();
    const mw = mentionMenuEl.offsetWidth || 180;
    const mh = Math.min(210, mentionMenuEl.offsetHeight || 140);
    const left = clamp(r.left, 8, window.innerWidth - mw - 8);
    const fitsBelow = (r.bottom + 5 + mh) <= window.innerHeight - 8;
    const top = fitsBelow ? (r.bottom + 5) : Math.max(8, r.top - mh - 5);
    mentionMenuEl.style.left = `${left}px`;
    mentionMenuEl.style.top = `${top}px`;
  }

  function attachVarMentionAutocomplete(ta, isEnabledFn) {
    if (!ta) return;
    const updateMention = () => {
      if (!isEnabledFn()) { closeVarMentionMenu(); return; }
      const trig = getVarTriggerChar();
      const pos = ta.selectionStart;
      const before = ta.value.slice(0, pos);
      const escT = trig.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const m = before.match(new RegExp(`(?:^|[\\s,:;(])${escT}([A-Za-z0-9_]*)$`));
      if (!m) { closeVarMentionMenu(); return; }
      const q = m[1].toLowerCase();
      const startIdx = pos - m[1].length - trig.length;
      const all = collectFlowVariableEntries();
      const items = q ? all.filter((v) => v.name.toLowerCase().includes(q)) : all;
      if (items.length === 0) { closeVarMentionMenu(); return; }
      mentionState = { ta, startIdx, items, activeIdx: 0 };
      renderVarMentionMenu();
    };

    ta.addEventListener('input', updateMention);
    ta.addEventListener('click', updateMention);
    ta.addEventListener('blur', () => setTimeout(() => {
      if (mentionState && mentionState.ta === ta) closeVarMentionMenu();
    }, 120));
    ta.addEventListener('keydown', (e) => {
      if (!mentionState || mentionState.ta !== ta) return;
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        e.stopPropagation();
        mentionState.activeIdx = (mentionState.activeIdx + 1) % mentionState.items.length;
        renderVarMentionMenu();
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        e.stopPropagation();
        mentionState.activeIdx = (mentionState.activeIdx - 1 + mentionState.items.length) % mentionState.items.length;
        renderVarMentionMenu();
      } else if (e.key === 'Enter' || e.key === 'Tab') {
        e.preventDefault();
        e.stopPropagation();
        applyVarMentionChoice(mentionState.items[mentionState.activeIdx]);
      } else if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        closeVarMentionMenu();
      }
    }, true);
  }

  attachVarMentionAutocomplete(inlineEditor, () => {
    if (!editingTarget || editingTarget.kind !== 'node') return false;
    const n = getNode(editingTarget.id);
    return Boolean(n && n.type === 'output');
  });
  attachVarMentionAutocomplete(propText, () => {
    const n = getNode(state.selectedNodeId);
    return Boolean(n && n.type === 'output');
  });

  function buildFragment(action, centerX, topY) {
    const cx = snap(centerX);
    const ty = snap(topY);
    const actual = action === 'end' ? 'oval' : action;
    const def = SHAPE_DEFAULTS[actual] || SHAPE_DEFAULTS.rect;
    const node = createNodeData(action, cx, ty + def.h / 2);
    const bounds = computeFragmentBounds([node], []);
    return {
      nodes: [node],
      edges: [],
      entryNode: node,
      entryPort: 'top',
      exitNode: node,
      exitPort: actual === 'for' ? 'right' : 'bottom',
      focusNode: node,
      bounds,
      totalHeight: bounds.height,
    };
  }

  function alignDeltaUp(delta) {
    if (delta <= 0) return 0;
    return state.snapToGrid ? Math.ceil(delta / GRID_SIZE) * GRID_SIZE : Math.ceil(delta);
  }

  // Ensure a newly placed fragment off a port does not overlap the anchor node or neighboring branches
  function resolveFragmentPortCollisions(frag, port, anchorNode, anchorPt, excludeIds = new Set()) {
    const gap = 48;
    const sidePad = 40;

    if (port === 'right') {
      let minAllowedX = Math.max(anchorPt.x + gap, anchorNode.x + anchorNode.width + gap);
      // Avoid overlapping any existing nodes to the left of or crossing into the new fragment's vertical band
      for (const other of state.nodes) {
        if (excludeIds.has(other.id) || other.type === 'junction') continue;
        const vertOverlap = other.y < frag.bounds.maxY + 24 && (other.y + other.height) > frag.bounds.minY - 24;
        if (!vertOverlap) continue;
        const otherCx = other.x + other.width / 2;
        if (otherCx <= anchorNode.x + anchorNode.width / 2 + 20) {
          minAllowedX = Math.max(minAllowedX, other.x + other.width + sidePad);
        }
      }
      if (frag.bounds.minX < minAllowedX) {
        translateFragment(frag, alignDeltaUp(minAllowedX - frag.bounds.minX), 0);
      }
      return;
    }

    if (port === 'left') {
      let maxAllowedX = Math.min(anchorPt.x - gap, anchorNode.x - gap);
      for (const other of state.nodes) {
        if (excludeIds.has(other.id) || other.type === 'junction') continue;
        const vertOverlap = other.y < frag.bounds.maxY + 24 && (other.y + other.height) > frag.bounds.minY - 24;
        if (!vertOverlap) continue;
        const otherCx = other.x + other.width / 2;
        if (otherCx >= anchorNode.x + anchorNode.width / 2 - 20) {
          maxAllowedX = Math.min(maxAllowedX, other.x - sidePad);
        }
      }
      if (frag.bounds.maxX > maxAllowedX) {
        translateFragment(frag, -alignDeltaUp(frag.bounds.maxX - maxAllowedX), 0);
      }
      return;
    }

    if (port === 'top') {
      const maxAllowedY = anchorPt.y - gap;
      if (frag.bounds.maxY > maxAllowedY) {
        translateFragment(frag, 0, -alignDeltaUp(frag.bounds.maxY - maxAllowedY));
      }
      return;
    }

    if (port === 'bottom') {
      const minAllowedY = anchorPt.y + gap;
      if (frag.bounds.minY < minAllowedY) {
        translateFragment(frag, 0, alignDeltaUp(minAllowedY - frag.bounds.minY));
      }
    }
  }

  function shiftDownstream(startNodeId, deltaY, excludeIds) {
    if (deltaY <= 0) return;
    const startNode = getNode(startNodeId);
    if (!startNode) return;
    const minY = startNode.y - 10;
    const origYMap = new Map(state.nodes.map((n) => [n.id, n.y]));
    const visited = new Set();
    const queue = [startNodeId];
    while (queue.length > 0) {
      const id = queue.shift();
      if (visited.has(id) || excludeIds.has(id)) continue;
      const node = getNode(id);
      if (!node) continue;
      const curOrigY = origYMap.get(id);
      if (curOrigY < minY) continue;
      visited.add(id);
      node.y = node.type === 'junction' ? Math.round(node.y + deltaY) : snap(node.y + deltaY);
      for (const e of state.edges) {
        if (e.from !== id || e.isReturn || visited.has(e.to) || excludeIds.has(e.to)) continue;
        const targetOrigY = origYMap.get(e.to);
        if (targetOrigY === undefined || targetOrigY < curOrigY - 8) continue;
        queue.push(e.to);
      }
    }
    // Clear manual waypoints on edges touching shifted nodes so routing stays clean
    for (const e of state.edges) {
      if (visited.has(e.from) || visited.has(e.to)) {
        e.waypoints = null;
      }
    }
  }

  function insertFragmentIntoEdge(action, targetEdge) {
    if (guardReadOnly()) return null;
    const fromNode = getNode(targetEdge.from);
    const toNode = getNode(targetEdge.to);
    if (!fromNode || !toNode) return null;

    const p1 = getPortCoords(fromNode, targetEdge.fromPort);
    const p2 = getPortCoords(toNode, targetEdge.toPort);
    const fromCx = fromNode.x + fromNode.width / 2;

    let insertX;
    let insertTopY;

    if (targetEdge.isReturn) {
      // Align with the source block's spine so blocks inserted into a loop return stay on-axis
      insertX = targetEdge.fromPort === 'right'
        ? p1.x + 120
        : targetEdge.fromPort === 'left'
          ? p1.x - 120
          : fromCx;
      insertTopY = p1.y + 48;
    } else if (targetEdge.fromPort === 'right') {
      insertX = Math.max(p1.x + 120, p2.x);
      insertTopY = p1.y + 44;
    } else if (targetEdge.fromPort === 'left') {
      insertX = Math.min(p1.x - 120, p2.x);
      insertTopY = p1.y + 44;
    } else {
      insertX = fromCx;
      insertTopY = Math.max(p1.y + 48, Math.min(p1.y, p2.y) + 44);
    }

    const frag = buildFragment(action, insertX, insertTopY);
    const newIds = new Set(frag.nodes.map((n) => n.id));
    newIds.add(targetEdge.from);

    // If inserting onto a lateral branch (e.g., V/F of an IF or exit of FOR), prevent horizontal collisions
    if (targetEdge.fromPort === 'right' || targetEdge.fromPort === 'left') {
      const excludeForSide = new Set([...newIds, targetEdge.to]);
      resolveFragmentPortCollisions(frag, targetEdge.fromPort, fromNode, p1, excludeForSide);
    }

    const requiredBottom = frag.bounds.maxY + 48;

    if (!targetEdge.isReturn) {
      if (toNode.y < requiredBottom) {
        shiftDownstream(toNode.id, alignDeltaUp(requiredBottom - toNode.y), newIds);
      }
    } else {
      // Return edge: never move the loop header (toNode) or anything upstream,
      // but push down any blocks sitting below fromNode that would overlap the new fragment.
      const excludeUp = new Set(newIds);
      excludeUp.add(targetEdge.to);
      for (const n of state.nodes) {
        if (n.y < p1.y - 10) excludeUp.add(n.id);
      }
      const blockers = state.nodes.filter((n) => {
        if (excludeUp.has(n.id)) return false;
        const horizOverlap = n.x < frag.bounds.maxX + 32 && (n.x + n.width) > frag.bounds.minX - 32;
        const vertCollide = n.y >= p1.y - 10 && n.y < requiredBottom;
        return horizOverlap && vertCollide;
      });
      if (blockers.length > 0) {
        const minBlockerY = Math.min(...blockers.map((n) => n.y));
        const shiftDelta = alignDeltaUp(requiredBottom - minBlockerY);
        for (const b of blockers) {
          shiftDownstream(b.id, shiftDelta, excludeUp);
        }
      }
    }

    state.nodes.push(...frag.nodes);
    state.edges.push(...frag.edges);

    const preservedStyle = {
      stroke: targetEdge.stroke || '#475569',
      strokeWidth: targetEdge.strokeWidth || 2,
      style: targetEdge.style || 'orthogonal',
      dashed: !!targetEdge.dashed,
      arrow: targetEdge.arrow || 'inherit',
    };

    const eIn = createEdgeData(targetEdge.from, targetEdge.fromPort, frag.entryNode.id, frag.entryPort, {
      ...preservedStyle,
      label: targetEdge.label || '',
      branch: targetEdge.branch || null,
    });

    const eOut = createEdgeData(frag.exitNode.id, frag.exitPort, targetEdge.to, targetEdge.toPort, {
      ...preservedStyle,
      label: frag.exitBranch || '',
      branch: frag.exitBranch || null,
      isReturn: !!targetEdge.isReturn,
    });

    const idx = state.edges.findIndex((e) => e.id === targetEdge.id);
    if (idx >= 0) state.edges.splice(idx, 1, eIn, eOut);
    else state.edges.push(eIn, eOut);

    setSingleSelection(frag.focusNode.id);
    pushHistory();
    render();
    return frag;
  }

  function addNode(type, worldX, worldY, initialText = null) {
    if (guardReadOnly()) return null;
    const node = createNodeData(type, worldX, worldY, initialText);
    state.nodes.push(node);
    setSingleSelection(node.id);
    pushHistory();
    render();
    return node;
  }

  function deleteSelected() {
    if (guardReadOnly()) return;
    closeInlineEditor(false);
    if (state.selectedNodeIds.size > 0) {
      const ids = new Set(state.selectedNodeIds);
      // If deleting a single junction with 1 incoming and 1 outgoing edge, stitch them back together
      if (ids.size === 1) {
        const jId = Array.from(ids)[0];
        const jNode = getNode(jId);
        if (jNode && jNode.type === 'junction') {
          const ins = state.edges.filter((e) => e.to === jId && e.from !== jId);
          const outs = state.edges.filter((e) => e.from === jId && e.to !== jId);
          if (ins.length === 1 && outs.length === 1 && ins[0].from !== outs[0].to) {
            const stitched = createEdgeData(ins[0].from, ins[0].fromPort, outs[0].to, outs[0].toPort, {
              label: ins[0].label || outs[0].label || '',
              branch: ins[0].branch || outs[0].branch || null,
              stroke: ins[0].stroke || '#475569',
              strokeWidth: ins[0].strokeWidth || 2,
              style: ins[0].style || 'orthogonal',
              dashed: !!(ins[0].dashed || outs[0].dashed),
              arrow: ins[0].arrow || 'inherit',
              isReturn: !!(ins[0].isReturn || outs[0].isReturn),
            });
            state.nodes = state.nodes.filter((n) => n.id !== jId);
            state.edges = state.edges.filter((e) => e.from !== jId && e.to !== jId);
            state.edges.push(stitched);
            clearSelection();
            pushHistory();
            render();
            return;
          }
        }
      }
      state.nodes = state.nodes.filter((n) => !ids.has(n.id));
      state.edges = state.edges.filter((e) => !ids.has(e.from) && !ids.has(e.to));
      clearSelection();
      pushHistory();
      render();
    } else if (state.selectedEdgeId) {
      const id = state.selectedEdgeId;
      state.edges = state.edges.filter((e) => e.id !== id);
      state.selectedEdgeId = null;
      pushHistory();
      render();
    }
  }

  function copySelection() {
    if (state.selectedNodeIds.size === 0) return;
    const ids = new Set(state.selectedNodeIds);
    const nodesCopy = state.nodes
      .filter((n) => ids.has(n.id))
      .map((n) => JSON.parse(JSON.stringify(n)));
    const edgesCopy = state.edges
      .filter((e) => ids.has(e.from) && ids.has(e.to))
      .map((e) => JSON.parse(JSON.stringify(e)));
    clipboard = { nodes: nodesCopy, edges: edgesCopy };
    showToast(`Copiati ${nodesCopy.length} elementi`);
  }

  function pasteSelection() {
    if (guardReadOnly()) return;
    if (!clipboard || clipboard.nodes.length === 0) return;
    closeInlineEditor(true);
    const idMap = new Map();
    const newNodes = [];
    for (const orig of clipboard.nodes) {
      const clone = JSON.parse(JSON.stringify(orig));
      const newId = uid(clone.type === 'junction' ? 'junc' : 'node');
      idMap.set(orig.id, newId);
      clone.id = newId;
      clone.x = snap(clone.x + 30);
      clone.y = snap(clone.y + 30);
      newNodes.push(clone);
    }
    const newEdges = [];
    for (const origE of clipboard.edges) {
      const cloneE = JSON.parse(JSON.stringify(origE));
      cloneE.id = uid('edge');
      cloneE.from = idMap.get(origE.from);
      cloneE.to = idMap.get(origE.to);
      if (Array.isArray(cloneE.waypoints)) {
        cloneE.waypoints = cloneE.waypoints.map((w) => ({ x: snap(w.x + 30), y: snap(w.y + 30) }));
      }
      if (cloneE.from && cloneE.to) newEdges.push(cloneE);
    }
    state.nodes.push(...newNodes);
    state.edges.push(...newEdges);
    // Offset clipboard for consecutive pastes
    clipboard.nodes.forEach((n) => { n.x += 30; n.y += 30; });

    state.selectedNodeIds.clear();
    newNodes.forEach((n) => state.selectedNodeIds.add(n.id));
    state.selectedEdgeId = null;
    syncPrimarySelection();
    pushHistory();
    render();
    showToast(`Incollati ${newNodes.length} elementi`);
  }

  function duplicateSelectedNode() {
    if (state.selectedNodeIds.size > 1) {
      copySelection();
      pasteSelection();
      return;
    }
    const node = getNode(state.selectedNodeId);
    if (!node) return;
    const copy = JSON.parse(JSON.stringify(node));
    copy.id = uid('node');
    copy.x = snap(node.x + 24);
    copy.y = snap(node.y + 24);
    state.nodes.push(copy);
    setSingleSelection(copy.id);
    pushHistory();
    render();
  }

  // --- Inline Text Editing ---
  function openInlineEditor(nodeId) {
    if (guardReadOnly()) return;
    if (editingTarget) closeInlineEditor(true);
    const node = getNode(nodeId);
    if (!node || node.type === 'junction' || node.type === 'vartable') return;
    editingTarget = { kind: 'node', id: nodeId };
    window.FlowCollab?.notifySelection([nodeId], nodeId);

    const screenX = node.x * state.zoom + state.panX;
    const screenY = node.y * state.zoom + state.panY;
    const screenW = Math.max(90, node.width * state.zoom);
    const screenH = Math.max(44, node.height * state.zoom);
    const fs = Math.max(11, (node.fontSize || 14) * state.zoom);
    const lines = Math.max(1, (node.text || '').split('\n').length);
    const padTop = Math.max(6, Math.round((screenH - lines * fs * 1.3) / 2));

    inlineEditor.style.left = `${screenX}px`;
    inlineEditor.style.top = `${screenY}px`;
    inlineEditor.style.width = `${screenW}px`;
    inlineEditor.style.height = `${screenH}px`;
    inlineEditor.style.fontSize = `${fs}px`;
    inlineEditor.style.paddingTop = `${padTop}px`;
    inlineEditor.style.color = node.textColor || '#1e293b';
    inlineEditor.classList.add('node-overlay-mode');
    nodesLayer.querySelectorAll('.node-group.node-editing').forEach((g) => g.classList.remove('node-editing'));
    nodesLayer.querySelector(`.node-group[data-node-id="${nodeId}"]`)?.classList.add('node-editing');
    const placeholders = {
      for: 'init; condizione; passo',
      diamond: 'condizione…',
      input: 'Nome variabile',
      output: getVarTriggerChar() ? `Risultato: ${getVarTriggerChar()}max` : '"Somma:", somma',
      rect: 'istruzione…',
      oval: 'INIZIO / FINE',
      note: 'Scrivi una nota…',
    };
    inlineEditor.placeholder = placeholders[node.type] || 'Scrivi...';
    inlineEditor.value = node.text || '';
    inlineEditor.classList.remove('hidden');
    inlineEditor.focus();
    inlineEditor.select();
  }

  function openEdgeLabelEditor(edgeId) {
    if (guardReadOnly()) return;
    if (editingTarget) closeInlineEditor(true);
    const edge = getEdge(edgeId);
    if (!edge) return;
    const geom = computeEdgePath(edge);
    if (!geom) return;
    const lpos = getEdgeLabelPosition(edge, geom);
    editingTarget = { kind: 'edge', id: edgeId };

    const screenW = 110;
    const screenH = 34;
    const screenX = lpos.x * state.zoom + state.panX - screenW / 2;
    const screenY = lpos.y * state.zoom + state.panY - screenH / 2;

    inlineEditor.style.left = `${screenX}px`;
    inlineEditor.style.top = `${screenY}px`;
    inlineEditor.style.width = `${screenW}px`;
    inlineEditor.style.height = `${screenH}px`;
    inlineEditor.style.fontSize = '13px';
    inlineEditor.style.paddingTop = '6px';
    inlineEditor.style.color = '';
    inlineEditor.classList.remove('node-overlay-mode');
    inlineEditor.value = edge.label || '';
    inlineEditor.classList.remove('hidden');
    inlineEditor.focus();
    inlineEditor.select();
  }

  function closeInlineEditor(commit = true) {
    if (!editingTarget) return;
    const target = editingTarget;
    editingTarget = null;
    inlineEditor.classList.add('hidden');
    inlineEditor.classList.remove('node-overlay-mode');
    inlineEditor.style.color = '';
    inlineEditor.style.paddingTop = '';
    nodesLayer.querySelectorAll('.node-group.node-editing').forEach((g) => g.classList.remove('node-editing'));

    if (commit) {
      if (target.kind === 'node') {
        const node = getNode(target.id);
        if (node && node.text !== inlineEditor.value) {
          node.text = inlineEditor.value;
          autoResizeNodeForText(node);
          pushHistory();
        }
      } else if (target.kind === 'edge') {
        const edge = getEdge(target.id);
        const val = inlineEditor.value.replace(/\n/g, ' ').trim();
        if (edge && (edge.label || '') !== val) {
          edge.label = val;
          syncEdgeBranchFromLabel(edge);
          pushHistory();
        }
      }
    }
    window.FlowCollab?.notifySelection(Array.from(state.selectedNodeIds), null);
    render();
  }

  inlineEditor.addEventListener('input', () => {
    if (editingTarget && editingTarget.kind === 'node') {
      const node = getNode(editingTarget.id);
      if (node) {
        node.text = inlineEditor.value;
        autoResizeNodeForText(node);
        inlineEditor.style.left = `${node.x * state.zoom + state.panX}px`;
        inlineEditor.style.top = `${node.y * state.zoom + state.panY}px`;
        inlineEditor.style.width = `${Math.max(90, node.width * state.zoom)}px`;
        inlineEditor.style.height = `${Math.max(44, node.height * state.zoom)}px`;
      }
    }
  });
  inlineEditor.addEventListener('blur', () => closeInlineEditor(true));
  inlineEditor.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      closeInlineEditor(true);
    } else if (
      e.key === 'Enter' &&
      (e.ctrlKey ||
        e.metaKey ||
        (editingTarget && editingTarget.kind === 'edge') ||
        (!e.shiftKey && editingTarget && editingTarget.kind === 'node' && getNode(editingTarget.id)?.type === 'oval'))
    ) {
      e.preventDefault();
      closeInlineEditor(true);
    }
    e.stopPropagation();
  });

  function findSmartSpawnPosition(shapeType, prefX, prefY) {
    const def = SHAPE_DEFAULTS[shapeType] || SHAPE_DEFAULTS.rect;
    const w = def.w;
    const h = def.h;
    const nonJunc = state.nodes.filter((n) => n.type !== 'junction');

    // Special smart placement for Tabella Variabili: dock cleanly to the left of the flowchart if nodes exist
    if (shapeType === 'vartable' && nonJunc.length > 0) {
      const flowNodes = nonJunc.filter((n) => n.type !== 'vartable');
      if (flowNodes.length > 0) {
        const minX = Math.min(...flowNodes.map((n) => n.x));
        const minY = Math.min(...flowNodes.map((n) => n.y));
        const existingTables = nonJunc.filter((n) => n.type === 'vartable');
        const yOffset = existingTables.reduce((acc, tbl) => Math.max(acc, tbl.y + tbl.height + 24), minY);
        return { x: snap(minX - w / 2 - 48), y: snap(yOffset + h / 2) };
      }
    }

    function overlapsAny(cx, cy) {
      const x1 = cx - w / 2 - 14;
      const y1 = cy - h / 2 - 14;
      const x2 = cx + w / 2 + 14;
      const y2 = cy + h / 2 + 14;
      return nonJunc.some((n) => x1 < n.x + n.width && x2 > n.x && y1 < n.y + n.height && y2 > n.y);
    }

    if (!overlapsAny(prefX, prefY)) return { x: prefX, y: prefY };
    for (let step = 1; step <= 12; step++) {
      const offsets = [
        [0, step * 90],
        [step * 200, 0],
        [-step * 200, 0],
        [step * 180, step * 80],
        [-step * 180, step * 80],
      ];
      for (const [ox, oy] of offsets) {
        if (!overlapsAny(prefX + ox, prefY + oy)) {
          return { x: prefX + ox, y: prefY + oy };
        }
      }
    }
    const fallback = (state.nodes.length % 6) * 28;
    return { x: prefX + fallback, y: prefY + fallback };
  }

  // --- Palette Drag & Click ---
  const paletteItems = document.querySelectorAll('.shape-item');
  paletteItems.forEach((item) => {
    item.addEventListener('click', () => {
      const rect = svg.getBoundingClientRect();
      const center = screenToWorld(rect.left + rect.width / 2, rect.top + rect.height / 2);
      const shapeType = item.dataset.shape;
      const pos = findSmartSpawnPosition(shapeType, center.x, center.y);
      const node = addNode(shapeType, pos.x, pos.y);
      if (shapeType !== 'vartable' && shapeType !== 'connector') {
        openInlineEditor(node.id);
      }
    });

    item.addEventListener('dragstart', (e) => {
      draggingPayload = item.dataset.shape;
      e.dataTransfer.setData('text/plain', draggingPayload);
      e.dataTransfer.effectAllowed = 'copy';
    });

    item.addEventListener('dragend', () => {
      draggingPayload = null;
      edgesLayer.querySelectorAll('.edge-path.edge-drop-highlight').forEach((el) => {
        el.classList.remove('edge-drop-highlight');
      });
    });
  });

  function cycleGridStyle() {
    if (!window.FlowSettings) return;
    const order = ['dots', 'squares', 'none'];
    const cur = window.FlowSettings.get().gridStyle || 'dots';
    const next = order[(order.indexOf(cur) + 1) % order.length];
    if (next !== 'none') window.FlowSettings.set('lastGridStyle', next);
    window.FlowSettings.set('gridStyle', next);
    state.snapToGrid = next !== 'none';
    btnSnap?.classList.toggle('active', state.snapToGrid);
    const labels = { dots: 'Griglia a puntini', squares: 'Foglio a quadretti', none: 'Foglio bianco' };
    showToast(labels[next]);
  }

  document.getElementById('sidebar-btn-import')?.addEventListener('click', () => openImportCodeModal());
  document.getElementById('btn-cycle-grid-style')?.addEventListener('click', cycleGridStyle);
  document.getElementById('btn-open-onboarding-menu')?.addEventListener('click', () => window.FlowSettings?.openOnboarding());
  document.getElementById('btn-toggle-inspector')?.addEventListener('click', () => {
    const el = document.getElementById('inspector');
    if (el) el.classList.toggle('hidden');
  });
  document.getElementById('btn-close-inspector')?.addEventListener('click', () => {
    document.getElementById('inspector')?.classList.add('hidden');
  });

  canvasWrapper.addEventListener('dragover', (e) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
    edgesLayer.querySelectorAll('.edge-path.edge-drop-highlight').forEach((el) => {
      el.classList.remove('edge-drop-highlight');
    });
    // Non-connectable blocks (vartable / prompt) cannot be inserted onto an edge
    if (draggingPayload === 'vartable' || draggingPayload === 'prompt') return;
    const pt = screenToWorld(e.clientX, e.clientY);
    const hitEdge = findEdgeAtPoint(pt, null, 20);
    if (hitEdge) {
      const p = edgesLayer.querySelector(`.edge-group[data-edge-id="${hitEdge.edge.id}"] .edge-path`);
      if (p) p.classList.add('edge-drop-highlight');
    }
  });

  canvasWrapper.addEventListener('dragleave', () => {
    edgesLayer.querySelectorAll('.edge-path.edge-drop-highlight').forEach((el) => {
      el.classList.remove('edge-drop-highlight');
    });
  });

  canvasWrapper.addEventListener('drop', (e) => {
    e.preventDefault();
    edgesLayer.querySelectorAll('.edge-path.edge-drop-highlight').forEach((el) => {
      el.classList.remove('edge-drop-highlight');
    });
    const payload = e.dataTransfer.getData('text/plain') || draggingPayload;
    draggingPayload = null;
    if (!payload) return;
    const pt = screenToWorld(e.clientX, e.clientY);
    if (!SHAPE_DEFAULTS[payload]) return;

    // Check if dropped onto an existing edge (not for vartable/prompt)
    if (payload !== 'vartable' && payload !== 'prompt') {
      const hitEdge = findEdgeAtPoint(pt, null, 20);
      if (hitEdge) {
        const frag = insertFragmentIntoEdge(payload, hitEdge.edge);
        if (frag && frag.focusNode && payload !== 'connector') {
          openInlineEditor(frag.focusNode.id);
        }
        return;
      }
    }

    const node = addNode(payload, pt.x, pt.y);
    if (payload !== 'vartable' && payload !== 'connector') {
      openInlineEditor(node.id);
    }
  });

  // --- Port Quick Menu ---
  function openPortQuickMenu(nodeId, port, clientX, clientY) {
    quickMenuContext = { nodeId, port };
    portQuickMenu.classList.remove('hidden');
    const rect = canvasWrapper.getBoundingClientRect();
    const menuW = portQuickMenu.offsetWidth || 182;
    const menuH = portQuickMenu.offsetHeight || 345;
    const left = clamp(clientX - rect.left + 10, 8, rect.width - menuW - 8);
    const top = clamp(clientY - rect.top - 10, 8, rect.height - menuH - 8);
    portQuickMenu.style.left = `${left}px`;
    portQuickMenu.style.top = `${top}px`;
  }

  function closePortQuickMenu() {
    quickMenuContext = null;
    portQuickMenu.classList.add('hidden');
  }

  function executePortQuickAction(action) {
    if (!quickMenuContext) return;
    const { nodeId, port } = quickMenuContext;
    closePortQuickMenu();

    const sourceNode = getNode(nodeId);
    if (!sourceNode) return;

    // If this port already has an outgoing edge, insert the new block/structure in the middle!
    const existingEdge = state.edges.find((e) => e.from === nodeId && e.fromPort === port);
    if (existingEdge) {
      const frag = insertFragmentIntoEdge(action, existingEdge);
      if (frag && frag.focusNode && action !== 'connector' && action !== 'end') {
        openInlineEditor(frag.focusNode.id);
      }
      return;
    }

    // Otherwise place relative to source port using real fragment bounds to avoid collisions
    const p1 = getPortCoords(sourceNode, port);
    let targetX = sourceNode.x + sourceNode.width / 2;
    let targetTopY = sourceNode.y + sourceNode.height + 52;

    if (port === 'right') {
      targetX = p1.x + 140;
      targetTopY = (sourceNode.type === 'diamond' || sourceNode.type === 'for')
        ? (p1.y + 40)
        : (p1.y - 34);
    } else if (port === 'left') {
      targetX = p1.x - 140;
      targetTopY = (sourceNode.type === 'diamond' || sourceNode.type === 'for')
        ? (p1.y + 40)
        : (p1.y - 34);
    } else if (port === 'top') {
      targetX = p1.x;
      targetTopY = p1.y - 140;
    }

    const frag = buildFragment(action, targetX, targetTopY);
    resolveFragmentPortCollisions(frag, port, sourceNode, p1, new Set([sourceNode.id]));

    state.nodes.push(...frag.nodes);
    state.edges.push(...frag.edges);

    // Determine auto V/F label if source is diamond
    let autoBranch = null;
    let autoLabel = '';
    if (sourceNode.type === 'diamond') {
      const truePort = sourceNode.truePort || 'right';
      const falsePort = sourceNode.falsePort || 'left';
      if (port === truePort) {
        autoBranch = 'V';
        autoLabel = 'V';
      } else if (port === falsePort) {
        autoBranch = 'F';
        autoLabel = 'F';
      }
    }

    const conn = createEdgeData(sourceNode.id, port, frag.entryNode.id, frag.entryPort, {
      branch: autoBranch,
      label: autoLabel,
    });
    state.edges.push(conn);

    // If added inside a FOR / WHILE / DO-WHILE block body (bottom port), auto-close the loop back to its left port!
    const isLoopHeaderBlock = sourceNode.type === 'for' || sourceNode.type === 'while_block' || sourceNode.type === 'dowhile_block';
    if (isLoopHeaderBlock && port === 'bottom' && action !== 'end' && action !== 'connector') {
      const loopBack = createEdgeData(frag.exitNode.id, frag.exitPort, sourceNode.id, 'left', {
        isReturn: true,
        branch: frag.exitBranch || null,
        label: frag.exitBranch || '',
      });
      state.edges.push(loopBack);
    }

    setSingleSelection(frag.focusNode.id);
    pushHistory();
    render();
    if (frag.focusNode && action !== 'connector' && action !== 'end') {
      const focusId = frag.focusNode.id;
      setTimeout(() => openInlineEditor(focusId), 0);
    }
  }

  portQuickMenu.querySelectorAll('button[data-action]').forEach((btn) => {
    btn.addEventListener('pointerdown', (e) => e.stopPropagation());
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      executePortQuickAction(btn.dataset.action);
    });
  });

  // Suppress native browser right-click menu outside text inputs/textareas
  document.addEventListener('contextmenu', (e) => {
    const tag = e.target && e.target.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || e.target?.isContentEditable) return;
    e.preventDefault();
  });

  document.addEventListener('pointerdown', (e) => {
    if (!quickMenuContext) return;
    if (e.target.closest && (e.target.closest('#port-quick-menu') || e.target.classList.contains('port'))) return;
    closePortQuickMenu();
  });

  // --- Canvas Pointer Interactions ---
  svg.addEventListener('pointermove', (e) => {
    if (window.FlowCollab && window.FlowCollab.isActive()) {
      const pt = screenToWorld(e.clientX, e.clientY);
      window.FlowCollab.notifyPointerMove(pt.x, pt.y);
    }
  }, { passive: true });

  svg.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 && e.button !== 1) return;
    closeInlineEditor(true);
    closePortQuickMenu();
    closeContextMenu();
    exportMenu.classList.remove('open');

    // Alt + Clic -> Live laser ping ripple visible to everyone (Editors & Viewers!)
    if (e.altKey && e.button === 0 && window.FlowCollab && window.FlowCollab.isActive()) {
      e.preventDefault();
      const pt = screenToWorld(e.clientX, e.clientY);
      window.FlowCollab.sendPing(pt.x, pt.y);
      return;
    }

    const target = e.target;

    // 1. Middle button or Space -> Pan
    if (e.button === 1 || spacePressed) {
      startPan(e);
      return;
    }

    // Read-only Viewer mode: allow selecting blocks for inspection, pan on empty canvas, block mutations
    if (window.FlowCollab && window.FlowCollab.isReadOnly()) {
      const ng = target.closest ? target.closest('.node-group') : null;
      if (ng) {
        setSingleSelection(ng.dataset.nodeId);
        updateSelectionUI();
      } else {
        startPan(e);
      }
      return;
    }

    // 1b. Floating 1-click Input/Output toggle pill on selected I/O block
    const ioPill = target.closest ? target.closest('.io-quick-pill') : null;
    if (ioPill) {
      e.stopPropagation();
      const n = getNode(ioPill.dataset.nodeId);
      if (n) setNodeIoMode(n, n.type === 'output' ? 'input' : 'output');
      return;
    }

    // 2a. Edge endpoint handle -> Reconnect start or end of existing edge
    if (target.classList.contains('edge-endpoint-handle')) {
      const edgeId = target.dataset.edgeId;
      const end = target.dataset.end; // 'start' | 'end'
      const edge = getEdge(edgeId);
      if (!edge) return;
      const anchorNode = getNode(end === 'start' ? edge.to : edge.from);
      const anchorPort = end === 'start' ? edge.toPort : edge.fromPort;
      if (!anchorNode) return;
      const anchorPt = getPortCoords(anchorNode, anchorPort);
      const pt = screenToWorld(e.clientX, e.clientY);
      const tempPath = createSvgEl('path', {
        class: 'temp-edge',
        d: `M ${anchorPt.x} ${anchorPt.y} L ${pt.x} ${pt.y}`,
        'marker-end': 'url(#arrowhead-selected)',
      });
      overlayLayer.innerHTML = '';
      overlayLayer.appendChild(tempPath);
      svg.classList.add('connecting');
      interaction = {
        mode: 'reconnect-edge',
        edgeId,
        end,
        anchorPt,
        tempPath,
      };
      return;
    }

    // 2b. Edge waypoint handle -> Drag bend point
    if (target.classList.contains('edge-waypoint-handle')) {
      const edgeId = target.dataset.edgeId;
      const wpIdx = Number(target.dataset.wpIdx);
      const edge = getEdge(edgeId);
      if (!edge) return;
      if (!Array.isArray(edge.waypoints) || edge.waypoints.length === 0) {
        const geom = computeEdgePath(edge);
        if (!geom || geom.points.length <= 2) return;
        edge.waypoints = geom.points.slice(1, -1).map((p) => ({ x: p.x, y: p.y }));
      }
      interaction = {
        mode: 'drag-waypoint',
        edgeId,
        wpIdx,
        moved: false,
      };
      return;
    }

    // 2c. Edge segment handle -> Drag horizontal or vertical segment
    if (target.classList.contains('edge-segment-handle')) {
      const edgeId = target.dataset.edgeId;
      const segIdx = Number(target.dataset.segIdx);
      const segDir = target.dataset.segDir; // 'h' | 'v'
      const edge = getEdge(edgeId);
      if (!edge) return;
      if (!Array.isArray(edge.waypoints) || edge.waypoints.length === 0) {
        const geom = computeEdgePath(edge);
        if (!geom || geom.points.length <= 2) return;
        edge.waypoints = geom.points.slice(1, -1).map((p) => ({ x: p.x, y: p.y }));
      }
      interaction = {
        mode: 'drag-segment',
        edgeId,
        wpA: segIdx - 1,
        wpB: segIdx,
        segDir,
        moved: false,
      };
      return;
    }

    // 2d. Connection port -> Click opens quick menu; drag draws edge
    if (target.classList.contains('port')) {
      const fromId = target.dataset.nodeId;
      const fromPort = target.dataset.port;
      const fromNode = getNode(fromId);
      if (!fromNode) return;
      const startPt = getPortCoords(fromNode, fromPort);
      interaction = {
        mode: 'port-pending',
        fromId,
        fromPort,
        startPt,
        startClientX: e.clientX,
        startClientY: e.clientY,
        tempPath: null,
      };
      return;
    }

    // 3. Resize handle
    if (target.classList.contains('resize-handle')) {
      const nodeId = target.dataset.nodeId;
      const handle = target.dataset.handle;
      const node = getNode(nodeId);
      if (!node) return;
      interaction = {
        mode: 'resize',
        nodeId,
        handle,
        startMouse: screenToWorld(e.clientX, e.clientY),
        orig: { x: node.x, y: node.y, w: node.width, h: node.height },
      };
      svg.setPointerCapture(e.pointerId);
      return;
    }

    // 4. Node body -> Select (with Shift multi-select) & group drag (do NOT mutate DOM on pointerdown so dblclick always fires)
    const nodeGroup = target.closest('.node-group');
    if (nodeGroup) {
      const nodeId = nodeGroup.dataset.nodeId;
      const node = getNode(nodeId);
      if (!node) return;
      state.selectedEdgeId = null;
      const wasAlreadyMultiSelected = !e.shiftKey && state.selectedNodeIds.size > 1 && state.selectedNodeIds.has(nodeId);
      if (e.shiftKey) {
        if (state.selectedNodeIds.has(nodeId)) {
          state.selectedNodeIds.delete(nodeId);
        } else {
          state.selectedNodeIds.add(nodeId);
        }
        syncPrimarySelection();
      } else if (!state.selectedNodeIds.has(nodeId)) {
        setSingleSelection(nodeId);
      }
      updateSelectionUI();

      const dragItems = [];
      for (const id of state.selectedNodeIds) {
        const n = getNode(id);
        if (n) dragItems.push({ id: n.id, origX: n.x, origY: n.y });
      }
      const dragSet = new Set(dragItems.map((d) => d.id));
      const internalEdges = state.edges
        .filter((ed) => dragSet.has(ed.from) && dragSet.has(ed.to) && Array.isArray(ed.waypoints) && ed.waypoints.length > 0)
        .map((ed) => ({ id: ed.id, origWps: ed.waypoints.map((w) => ({ x: w.x, y: w.y })) }));

      interaction = {
        mode: 'drag-node',
        nodeId,
        wasAlreadyMultiSelected,
        dragItems,
        dragSet,
        internalEdges,
        startMouse: screenToWorld(e.clientX, e.clientY),
        moved: false,
      };
      return;
    }

    // 5. Edge -> Select
    const edgeGroup = target.closest('.edge-group');
    if (edgeGroup) {
      clearSelection();
      state.selectedEdgeId = edgeGroup.dataset.edgeId;
      updateSelectionUI();
      return;
    }

    // 6. Empty canvas -> Start selection marquee (unless Shift held, clear selection)
    if (!e.shiftKey) {
      clearSelection();
      updateSelectionUI();
    }
    const startPt = screenToWorld(e.clientX, e.clientY);
    const marqueeEl = createSvgEl('rect', {
      class: 'selection-marquee',
      x: startPt.x,
      y: startPt.y,
      width: 0,
      height: 0,
    });
    overlayLayer.innerHTML = '';
    overlayLayer.appendChild(marqueeEl);
    interaction = {
      mode: 'marquee',
      startPt,
      marqueeEl,
      additive: e.shiftKey,
      baseSelection: new Set(state.selectedNodeIds),
    };
  });

  function startPan(e) {
    window.FlowCollab?.cancelFollow();
    svg.classList.add('panning');
    interaction = {
      mode: 'pan',
      startX: e.clientX,
      startY: e.clientY,
      origPanX: state.panX,
      origPanY: state.panY,
    };
    svg.setPointerCapture(e.pointerId);
  }

  window.addEventListener('pointermove', (e) => {
    if (!interaction) return;

    const panSens = (window.FlowSettings && window.FlowSettings.get().panSensitivity) || 1;
    if (interaction.mode === 'pan') {
      state.panX = interaction.origPanX + (e.clientX - interaction.startX) * panSens;
      state.panY = interaction.origPanY + (e.clientY - interaction.startY) * panSens;
      updateViewportTransform();
      return;
    }

    const pt = screenToWorld(e.clientX, e.clientY);

    if (interaction.mode === 'marquee') {
      const x1 = Math.min(interaction.startPt.x, pt.x);
      const y1 = Math.min(interaction.startPt.y, pt.y);
      const x2 = Math.max(interaction.startPt.x, pt.x);
      const y2 = Math.max(interaction.startPt.y, pt.y);
      interaction.marqueeEl.setAttribute('x', String(x1));
      interaction.marqueeEl.setAttribute('y', String(y1));
      interaction.marqueeEl.setAttribute('width', String(x2 - x1));
      interaction.marqueeEl.setAttribute('height', String(y2 - y1));

      state.selectedNodeIds = new Set(interaction.additive ? interaction.baseSelection : []);
      for (const n of state.nodes) {
        if (n.x + n.width >= x1 && n.x <= x2 && n.y + n.height >= y1 && n.y <= y2) {
          state.selectedNodeIds.add(n.id);
        }
      }
      syncPrimarySelection();
      nodesLayer.querySelectorAll('.node-group').forEach((g) => {
        g.classList.toggle('selected', state.selectedNodeIds.has(g.dataset.nodeId));
      });
      return;
    }

    if (interaction.mode === 'drag-node') {
      const primary = getNode(interaction.nodeId);
      if (!primary) return;
      let dx = pt.x - interaction.startMouse.x;
      let dy = pt.y - interaction.startMouse.y;
      if (!interaction.moved && (Math.abs(dx) > 3 || Math.abs(dy) > 3)) {
        interaction.moved = true;
      }
      if (!interaction.moved) return;

      // Alignment guides against non-dragged nodes (when dragging regular node)
      alignGuides = [];
      const primaryOrig = interaction.dragItems.find((d) => d.id === primary.id);
      if (primaryOrig && primary.type !== 'junction') {
        // Snap node CENTER X to grid so blocks of different widths always align cleanly on the same vertical spine
        const rawCx = primaryOrig.origX + primary.width / 2 + dx;
        const targetX = Math.round(snap(rawCx) - primary.width / 2);
        const targetY = snap(primaryOrig.origY + dy);
        const cx = targetX + primary.width / 2;
        const cy = targetY + primary.height / 2;
        const threshold = 12;

        let bestSnapX = null;
        let bestSnapY = null;
        for (const other of state.nodes) {
          if (interaction.dragSet.has(other.id) || other.type === 'junction') continue;
          const ocx = other.x + other.width / 2;
          const ocy = other.y + other.height / 2;

          // Center X alignment
          if (Math.abs(cx - ocx) <= threshold && (!bestSnapX || Math.abs(cx - ocx) < bestSnapX.dist)) {
            bestSnapX = { dist: Math.abs(cx - ocx), delta: ocx - cx, guidePos: ocx, min: Math.min(targetY, other.y), max: Math.max(targetY + primary.height, other.y + other.height) };
          }
          // Left X alignment
          if (Math.abs(targetX - other.x) <= threshold && (!bestSnapX || Math.abs(targetX - other.x) < bestSnapX.dist)) {
            bestSnapX = { dist: Math.abs(targetX - other.x), delta: other.x - targetX, guidePos: other.x, min: Math.min(targetY, other.y), max: Math.max(targetY + primary.height, other.y + other.height) };
          }
          // Center Y alignment
          if (Math.abs(cy - ocy) <= threshold && (!bestSnapY || Math.abs(cy - ocy) < bestSnapY.dist)) {
            bestSnapY = { dist: Math.abs(cy - ocy), delta: ocy - cy, guidePos: ocy, min: Math.min(targetX, other.x), max: Math.max(targetX + primary.width, other.x + other.width) };
          }
          // Top Y alignment
          if (Math.abs(targetY - other.y) <= threshold && (!bestSnapY || Math.abs(targetY - other.y) < bestSnapY.dist)) {
            bestSnapY = { dist: Math.abs(targetY - other.y), delta: other.y - targetY, guidePos: other.y, min: Math.min(targetX, other.x), max: Math.max(targetX + primary.width, other.x + other.width) };
          }
        }
        if (bestSnapX) {
          dx = (targetX + bestSnapX.delta) - primaryOrig.origX;
          alignGuides.push({ type: 'v', pos: bestSnapX.guidePos, min: bestSnapX.min, max: bestSnapX.max });
        } else {
          dx = targetX - primaryOrig.origX;
        }
        if (bestSnapY) {
          dy = (targetY + bestSnapY.delta) - primaryOrig.origY;
          alignGuides.push({ type: 'h', pos: bestSnapY.guidePos, min: bestSnapY.min, max: bestSnapY.max });
        } else {
          dy = targetY - primaryOrig.origY;
        }
      }

      if (primaryOrig && primary.type === 'junction') {
        const snappedCx = snap(primaryOrig.origX + primary.width / 2 + dx);
        const snappedCy = snap(primaryOrig.origY + primary.height / 2 + dy);
        dx = (snappedCx - primary.width / 2) - primaryOrig.origX;
        dy = (snappedCy - primary.height / 2) - primaryOrig.origY;
      }

      for (const item of interaction.dragItems) {
        const n = getNode(item.id);
        if (!n) continue;
        n.x = Math.round(item.origX + dx);
        n.y = Math.round(item.origY + dy);
      }
      const internalEdgeIds = new Set(interaction.internalEdges.map((ie) => ie.id));
      for (const ie of interaction.internalEdges) {
        const ed = getEdge(ie.id);
        if (!ed) continue;
        ed.waypoints = ie.origWps.map((w) => ({ x: Math.round(w.x + dx), y: Math.round(w.y + dy) }));
      }
      // Reset manual waypoints on edges connecting dragged nodes to non-dragged nodes so they don't go diagonal
      for (const ed of state.edges) {
        if (internalEdgeIds.has(ed.id)) continue;
        if (Array.isArray(ed.waypoints) && ed.waypoints.length > 0 && (interaction.dragSet.has(ed.from) || interaction.dragSet.has(ed.to))) {
          ed.waypoints = null;
        }
      }
      scheduleDragRender(true);
      return;
    }

    if (interaction.mode === 'resize') {
      const node = getNode(interaction.nodeId);
      if (!node) return;
      const dx = pt.x - interaction.startMouse.x;
      const dy = pt.y - interaction.startMouse.y;
      const { x, y, w, h } = interaction.orig;
      const minW = 60;
      const minH = 44;

      if (interaction.handle.includes('e')) {
        node.width = Math.max(minW, snap(w + dx));
      }
      if (interaction.handle.includes('s')) {
        node.height = Math.max(minH, snap(h + dy));
      }
      if (interaction.handle.includes('w')) {
        const newX = Math.min(x + w - minW, snap(x + dx));
        node.width = x + w - newX;
        node.x = newX;
      }
      if (interaction.handle.includes('n')) {
        const newY = Math.min(y + h - minH, snap(y + dy));
        node.height = y + h - newY;
        node.y = newY;
      }
      scheduleDragRender(true);
      return;
    }

    if (interaction.mode === 'drag-waypoint') {
      const edge = getEdge(interaction.edgeId);
      if (!edge || !Array.isArray(edge.waypoints)) return;
      const wp = edge.waypoints[interaction.wpIdx];
      if (!wp) return;
      wp.x = snap(pt.x);
      wp.y = snap(pt.y);
      interaction.moved = true;
      scheduleDragRender(false);
      return;
    }

    if (interaction.mode === 'drag-segment') {
      const edge = getEdge(interaction.edgeId);
      if (!edge || !Array.isArray(edge.waypoints)) return;
      const a = edge.waypoints[interaction.wpA];
      const b = edge.waypoints[interaction.wpB];
      if (!a || !b) return;
      if (interaction.segDir === 'h') {
        const y = snap(pt.y);
        a.y = y;
        b.y = y;
      } else {
        const x = snap(pt.x);
        a.x = x;
        b.x = x;
      }
      interaction.moved = true;
      scheduleDragRender(false);
      return;
    }

    if (interaction.mode === 'port-pending') {
      if (Math.hypot(e.clientX - interaction.startClientX, e.clientY - interaction.startClientY) > 5) {
        const tempPath = createSvgEl('path', {
          class: 'temp-edge',
          d: `M ${interaction.startPt.x} ${interaction.startPt.y} L ${pt.x} ${pt.y}`,
          'marker-end': 'url(#arrowhead-selected)',
        });
        overlayLayer.innerHTML = '';
        overlayLayer.appendChild(tempPath);
        svg.classList.add('connecting');
        interaction.mode = 'connect';
        interaction.tempPath = tempPath;
      }
      return;
    }

    if (interaction.mode === 'connect' || interaction.mode === 'reconnect-edge') {
      const startPt = interaction.mode === 'connect' ? interaction.startPt : interaction.anchorPt;
      interaction.tempPath.setAttribute('d', `M ${startPt.x} ${startPt.y} L ${pt.x} ${pt.y}`);
      // Highlight target edge if hovering over one
      edgesLayer.querySelectorAll('.edge-path.edge-drop-highlight').forEach((el) => {
        el.classList.remove('edge-drop-highlight');
      });
      const hitEdge = findEdgeAtPoint(pt, interaction.edgeId || null, 16);
      if (hitEdge) {
        const g = edgesLayer.querySelector(`.edge-group[data-edge-id="${hitEdge.edge.id}"] .edge-path`);
        if (g) g.classList.add('edge-drop-highlight');
      }
    }
  });

  window.addEventListener('pointerup', (e) => {
    if (!interaction) return;

    if (interaction.mode === 'port-pending') {
      // It was a click without dragging -> open port quick menu!
      openPortQuickMenu(interaction.fromId, interaction.fromPort, e.clientX, e.clientY);
    } else if (interaction.mode === 'marquee') {
      overlayLayer.innerHTML = '';
      interaction = null;
      updateSelectionUI();
      return;
    } else if (interaction.mode === 'pan') {
      svg.classList.remove('panning');
    } else if (interaction.mode === 'drag-node') {
      const moved = interaction.moved;
      const collapseToId = (!moved && interaction.wasAlreadyMultiSelected) ? interaction.nodeId : null;
      alignGuides = [];
      interaction = null;
      if (moved) {
        pushHistory();
        render();
      } else if (collapseToId) {
        setSingleSelection(collapseToId);
        updateSelectionUI();
      }
      // Do NOT call render() when !moved so nodesLayer DOM stays intact and dblclick always fires!
      return;
    } else if (interaction.mode === 'resize') {
      pushHistory();
    } else if (interaction.mode === 'drag-waypoint' || interaction.mode === 'drag-segment') {
      if (interaction.moved) pushHistory();
      render();
    } else if (interaction.mode === 'connect' || interaction.mode === 'reconnect-edge') {
      svg.classList.remove('connecting');
      overlayLayer.innerHTML = '';
      edgesLayer.querySelectorAll('.edge-path.edge-drop-highlight').forEach((el) => {
        el.classList.remove('edge-drop-highlight');
      });

      const pt = screenToWorld(e.clientX, e.clientY);
      const excludeNodeId = interaction.mode === 'connect'
        ? interaction.fromId
        : (interaction.end === 'start' ? getEdge(interaction.edgeId)?.to : getEdge(interaction.edgeId)?.from);

      // Find target node under cursor (top-most first, excluding non-connectable nodes)
      let targetNode = null;
      for (let i = state.nodes.length - 1; i >= 0; i--) {
        const n = state.nodes[i];
        if (n.id === excludeNodeId) continue;
        if (n.type === 'vartable' || n.type === 'prompt') continue;
        const pad = 14;
        if (pt.x >= n.x - pad && pt.x <= n.x + n.width + pad && pt.y >= n.y - pad && pt.y <= n.y + n.height + pad) {
          targetNode = n;
          break;
        }
      }

      // If no node under cursor, check if released over another edge -> create junction!
      if (!targetNode && (interaction.mode === 'connect' || interaction.end === 'end')) {
        const hitEdge = findEdgeAtPoint(pt, interaction.edgeId || null, 16);
        if (hitEdge) {
          targetNode = splitEdgeWithJunction(hitEdge.edge, hitEdge.projX, hitEdge.projY);
        }
      }

      if (targetNode) {
        const targetPort = targetNode.type === 'junction' ? 'top' : getClosestPort(targetNode, pt.x, pt.y);
        if (interaction.mode === 'connect') {
          const fromNode = getNode(interaction.fromId);
          let autoBranch = null;
          let autoLabel = '';
          if (fromNode && fromNode.type === 'diamond') {
            const truePort = fromNode.truePort || 'right';
            const falsePort = fromNode.falsePort || 'left';
            if (interaction.fromPort === truePort) {
              autoBranch = 'V';
              autoLabel = 'V';
            } else if (interaction.fromPort === falsePort) {
              autoBranch = 'F';
              autoLabel = 'F';
            }
          }

          // Auto-create meeting point (junction with T-stem) for manual If 1-way & If 2-way!
          const isIf1Way =
            fromNode && fromNode.type === 'diamond' &&
            (interaction.fromPort === 'left' || interaction.fromPort === 'right') &&
            targetNode.type !== 'junction' && targetPort === 'bottom' &&
            (targetNode.y + targetNode.height / 2) >= (fromNode.y + fromNode.height / 2 - 10);

          const isIf1WayRev =
            fromNode && fromNode.type !== 'junction' && interaction.fromPort === 'bottom' &&
            targetNode.type === 'diamond' && (targetPort === 'left' || targetPort === 'right') &&
            (fromNode.y + fromNode.height / 2) >= (targetNode.y + targetNode.height / 2 - 10) &&
            !state.edges.some((e) => e.from === targetNode.id && e.fromPort === targetPort);

          const isIf2Way =
            fromNode && fromNode.type !== 'junction' && targetNode.type !== 'junction' &&
            interaction.fromPort === 'bottom' && targetPort === 'bottom';

          if (isIf1Way || isIf1WayRev) {
            const diam = isIf1Way ? fromNode : targetNode;
            const diamPort = isIf1Way ? interaction.fromPort : targetPort;
            const proc = isIf1Way ? targetNode : fromNode;
            const tPort = diam.truePort || 'right';
            const fPort = diam.falsePort || 'left';
            const br = diamPort === tPort ? 'V' : (diamPort === fPort ? 'F' : null);

            const jx = snap(diam.x + diam.width / 2);
            const jy = snap(proc.y + proc.height + 40);
            const junc = createNodeData('junction', jx, jy, '');
            state.nodes.push(junc);

            const jDiamSide = diamPort === 'left' ? 'left' : 'right';
            const jProcSide = (proc.x + proc.width / 2) >= jx ? 'right' : 'left';
            const eDiam = createEdgeData(diam.id, diamPort, junc.id, jDiamSide, { branch: br, label: br || '' });
            const eProc = createEdgeData(proc.id, 'bottom', junc.id, jProcSide);
            state.edges.push(eDiam, eProc);
            setSingleSelection(junc.id);
            pushHistory();
            render();
            if (window.FlowSettings) window.FlowSettings.feedback('connect');
            showToast('Punto di incontro creato');
          } else if (isIf2Way) {
            const cx1 = fromNode.x + fromNode.width / 2;
            const cx2 = targetNode.x + targetNode.width / 2;
            const jx = snap((cx1 + cx2) / 2);
            const jy = snap(Math.max(fromNode.y + fromNode.height, targetNode.y + targetNode.height) + 40);
            const junc = createNodeData('junction', jx, jy, '');
            state.nodes.push(junc);

            const side1 = cx1 <= jx ? 'left' : 'right';
            const side2 = cx2 >= jx ? 'right' : 'left';
            const e1 = createEdgeData(fromNode.id, 'bottom', junc.id, side1);
            const e2 = createEdgeData(targetNode.id, 'bottom', junc.id, side2);
            state.edges.push(e1, e2);
            setSingleSelection(junc.id);
            pushHistory();
            render();
            if (window.FlowSettings) window.FlowSettings.feedback('connect');
            showToast('Punto di incontro creato');
          } else {
            const isLoopBack = (targetNode.type === 'for' || targetNode.type === 'while_block' || targetNode.type === 'dowhile_block') && targetPort === 'left';
            const newEdge = {
              id: uid('edge'),
              from: interaction.fromId,
              fromPort: interaction.fromPort,
              to: targetNode.id,
              toPort: targetPort,
              label: autoLabel,
              branch: autoBranch,
              stroke: '#475569',
              strokeWidth: 2,
              style: 'orthogonal',
              dashed: false,
              arrow: 'inherit',
              isReturn: isLoopBack,
            };
            state.edges.push(newEdge);
            clearSelection();
            state.selectedEdgeId = newEdge.id;
            pushHistory();
            render();
          }
        } else {
          const edge = getEdge(interaction.edgeId);
          if (edge) {
            if (interaction.end === 'start') {
              edge.from = targetNode.id;
              edge.fromPort = targetPort;
              syncEdgeBranchFromLabel(edge);
            } else {
              edge.to = targetNode.id;
              edge.toPort = targetPort;
            }
            const dstType = getNode(edge.to)?.type;
            edge.isReturn = (dstType === 'for' || dstType === 'while_block' || dstType === 'dowhile_block') && edge.toPort === 'left';
            edge.waypoints = null;
            pushHistory();
            render();
          }
        }
      } else {
        renderSelectionOverlay();
      }
    }

    try {
      svg.releasePointerCapture(e.pointerId);
    } catch (_) {}
    interaction = null;
  });

  function cancelActiveInteraction() {
    if (!interaction) return;
    svg.classList.remove('panning', 'connecting');
    edgesLayer.querySelectorAll('.edge-path.edge-drop-highlight').forEach((el) => {
      el.classList.remove('edge-drop-highlight');
    });
    alignGuides = [];
    interaction = null;
    overlayLayer.innerHTML = '';
    renderSelectionOverlay();
  }

  window.addEventListener('pointercancel', cancelActiveInteraction);
  window.addEventListener('blur', () => {
    spacePressed = false;
    svg.classList.remove('space-pan');
    cancelActiveInteraction();
  });

  // Double-click to edit node text or edge label (use elementFromPoint so pointer capture never breaks it)
  svg.addEventListener('dblclick', (e) => {
    const hitEl = document.elementFromPoint(e.clientX, e.clientY) || e.target;
    if (window.FlowCollab?.isReadOnly?.()) return;
    const nodeGroup = hitEl.closest ? hitEl.closest('.node-group') : null;
    if (nodeGroup) {
      setSingleSelection(nodeGroup.dataset.nodeId);
      updateSelectionUI();
      openInlineEditor(nodeGroup.dataset.nodeId);
      return;
    }

    const edgeGroup = hitEl.closest ? hitEl.closest('.edge-group') : null;
    if (edgeGroup) {
      const edgeId = edgeGroup.dataset.edgeId;
      clearSelection();
      state.selectedEdgeId = edgeId;
      updateSelectionUI();
      openEdgeLabelEditor(edgeId);
    }
  });

  // Zoom with mouse wheel
  svg.addEventListener('wheel', (e) => {
    e.preventDefault();
    closeInlineEditor(true);
    const rect = svg.getBoundingClientRect();
    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;

    const zoomSens = (window.FlowSettings && window.FlowSettings.get().zoomSensitivity) || 1;
    const step = 0.1 * zoomSens;
    const factor = e.deltaY < 0 ? (1 + step) : (1 / (1 + step));
    const newZoom = clamp(state.zoom * factor, 0.25, 3);
    const ratio = newZoom / state.zoom;

    state.panX = mouseX - (mouseX - state.panX) * ratio;
    state.panY = mouseY - (mouseY - state.panY) * ratio;
    state.zoom = newZoom;
    updateViewportTransform();
  }, { passive: false });

  // --- Zoom Buttons ---
  function zoomBy(factor) {
    closeInlineEditor(true);
    const rect = svg.getBoundingClientRect();
    const cx = rect.width / 2;
    const cy = rect.height / 2;
    const newZoom = clamp(state.zoom * factor, 0.25, 3);
    const ratio = newZoom / state.zoom;
    state.panX = cx - (cx - state.panX) * ratio;
    state.panY = cy - (cy - state.panY) * ratio;
    state.zoom = newZoom;
    updateViewportTransform();
  }

  function zoomToFit() {
    closeInlineEditor(true);
    const rect = svg.getBoundingClientRect();
    const bounds = computeContentBounds();
    if (!bounds) {
      state.panX = 0;
      state.panY = 0;
      state.zoom = 1;
      updateViewportTransform();
      return;
    }

    const { minX, minY, maxX, maxY } = bounds;
    const pad = 60;
    const contentW = Math.max(100, maxX - minX + pad * 2);
    const contentH = Math.max(100, maxY - minY + pad * 2);
    const scale = clamp(Math.min(rect.width / contentW, rect.height / contentH), 0.3, 1.5);

    state.zoom = scale;
    state.panX = rect.width / 2 - ((minX + maxX) / 2) * scale;
    state.panY = rect.height / 2 - ((minY + maxY) / 2) * scale;
    updateViewportTransform();
  }

  btnZoomIn.addEventListener('click', () => zoomBy(1.15));
  btnZoomOut.addEventListener('click', () => zoomBy(0.85));
  btnZoomFit.addEventListener('click', zoomToFit);

  // --- Inspector Listeners ---
  propType.addEventListener('change', () => {
    const node = getNode(state.selectedNodeId);
    if (!node || node.type === 'vartable' || node.type === 'junction') return;
    const oldDef = SHAPE_DEFAULTS[node.type] || SHAPE_DEFAULTS.rect;
    const newType = propType.value;
    const newDef = SHAPE_DEFAULTS[newType] || SHAPE_DEFAULTS.rect;
    const origCx = node.x + node.width / 2;
    node.type = newType;
    if (node.fill === oldDef.fill) node.fill = newDef.fill;
    if (node.stroke === oldDef.stroke) node.stroke = newDef.stroke;
    if (node.textColor === oldDef.textColor) node.textColor = newDef.textColor;
    if (newType === 'diamond') {
      node.truePort = node.truePort || 'right';
      node.falsePort = node.falsePort || 'left';
    }
    if (newType === 'connector') {
      node.width = newDef.w;
      node.height = newDef.h;
      if (!node.text) node.text = getNextConnectorNumber();
    } else {
      node.width = Math.max(node.width, newDef.w);
      node.height = Math.max(node.height, newDef.h);
    }
    node.x = Math.round(origCx - node.width / 2);
    autoResizeNodeForText(node);
    pushHistory();
    render();
    showToast('Tipo blocco cambiato');
  });

  btnSwapVf.addEventListener('click', () => {
    const node = getNode(state.selectedNodeId);
    if (!node || node.type !== 'diamond') return;
    const oldTrue = node.truePort || 'right';
    const oldFalse = node.falsePort || 'left';
    node.truePort = oldFalse;
    node.falsePort = oldTrue;
    for (const edge of state.edges) {
      if (edge.from !== node.id) continue;
      const lbl = (edge.label || '').trim().toUpperCase();
      if (edge.branch === 'V' || lbl === 'V') {
        edge.branch = 'F';
        edge.label = 'F';
      } else if (edge.branch === 'F' || lbl === 'F') {
        edge.branch = 'V';
        edge.label = 'V';
      }
    }
    pushHistory();
    render();
    showToast('Uscite V / F scambiate');
  });

  propText.addEventListener('input', () => {
    const node = getNode(state.selectedNodeId);
    if (!node) return;
    node.text = propText.value;
    autoResizeNodeForText(node);
    render();
  });
  propText.addEventListener('change', () => pushHistory());

  propFill.addEventListener('input', () => {
    const node = getNode(state.selectedNodeId);
    if (!node) return;
    node.fill = propFill.value;
    renderNodes();
  });
  propFill.addEventListener('change', () => pushHistory());

  propStroke.addEventListener('input', () => {
    const node = getNode(state.selectedNodeId);
    if (!node) return;
    node.stroke = propStroke.value;
    renderNodes();
  });
  propStroke.addEventListener('change', () => pushHistory());

  propTextColor.addEventListener('input', () => {
    const node = getNode(state.selectedNodeId);
    if (!node) return;
    node.textColor = propTextColor.value;
    renderNodes();
  });
  propTextColor.addEventListener('change', () => pushHistory());

  propFontSize.addEventListener('change', () => {
    const node = getNode(state.selectedNodeId);
    if (!node) return;
    node.fontSize = clamp(Number(propFontSize.value) || 14, 10, 36);
    node.customFontSize = true;
    autoResizeNodeForText(node);
    pushHistory();
    render();
  });

  propStrokeWidth.addEventListener('change', () => {
    const node = getNode(state.selectedNodeId);
    if (!node) return;
    node.strokeWidth = clamp(Number(propStrokeWidth.value) || 2, 1, 8);
    pushHistory();
    render();
  });

  propWidth.addEventListener('change', () => {
    const node = getNode(state.selectedNodeId);
    if (!node) return;
    node.width = clamp(Number(propWidth.value) || 160, 50, 800);
    pushHistory();
    render();
  });

  propHeight.addEventListener('change', () => {
    const node = getNode(state.selectedNodeId);
    if (!node) return;
    node.height = clamp(Number(propHeight.value) || 80, 40, 600);
    pushHistory();
    render();
  });

  document.querySelectorAll('#color-swatches .swatch').forEach((btn) => {
    btn.addEventListener('click', () => {
      const node = getNode(state.selectedNodeId);
      if (!node) return;
      node.fill = btn.dataset.fill;
      node.stroke = btn.dataset.stroke;
      pushHistory();
      render();
    });
  });

  btnDuplicateNode.addEventListener('click', duplicateSelectedNode);
  btnDeleteNode.addEventListener('click', deleteSelected);
  btnMultiDuplicate.addEventListener('click', duplicateSelectedNode);
  btnMultiDelete.addEventListener('click', deleteSelected);

  document.querySelectorAll('#inspector-multi button[data-align]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const nodes = Array.from(state.selectedNodeIds).map(getNode).filter((n) => n && n.type !== 'junction');
      if (nodes.length < 2) return;
      const mode = btn.dataset.align;
      if (mode === 'left') {
        const minX = Math.min(...nodes.map((n) => n.x));
        nodes.forEach((n) => { n.x = snap(minX); });
      } else if (mode === 'right') {
        const maxR = Math.max(...nodes.map((n) => n.x + n.width));
        nodes.forEach((n) => { n.x = snap(maxR - n.width); });
      } else if (mode === 'center-x') {
        const avgCx = nodes.reduce((s, n) => s + n.x + n.width / 2, 0) / nodes.length;
        nodes.forEach((n) => { n.x = snap(avgCx - n.width / 2); });
      } else if (mode === 'top') {
        const minY = Math.min(...nodes.map((n) => n.y));
        nodes.forEach((n) => { n.y = snap(minY); });
      } else if (mode === 'center-y') {
        const avgCy = nodes.reduce((s, n) => s + n.y + n.height / 2, 0) / nodes.length;
        nodes.forEach((n) => { n.y = snap(avgCy - n.height / 2); });
      } else if (mode === 'dist-v' && nodes.length >= 3) {
        nodes.sort((a, b) => a.y - b.y);
        const firstTop = nodes[0].y;
        const lastBottom = nodes[nodes.length - 1].y + nodes[nodes.length - 1].height;
        const totalH = nodes.reduce((s, n) => s + n.height, 0);
        const gap = Math.max(20, (lastBottom - firstTop - totalH) / (nodes.length - 1));
        let curY = firstTop;
        nodes.forEach((n) => {
          n.y = snap(curY);
          curY += n.height + gap;
        });
      }
      const movedSet = new Set(nodes.map((n) => n.id));
      state.edges.forEach((e) => {
        if (movedSet.has(e.from) || movedSet.has(e.to)) e.waypoints = null;
      });
      pushHistory();
      render();
    });
  });

  document.querySelectorAll('#multi-color-swatches .swatch').forEach((btn) => {
    btn.addEventListener('click', () => {
      let changed = false;
      for (const id of state.selectedNodeIds) {
        const n = getNode(id);
        if (!n || n.type === 'junction' || n.type === 'vartable' || n.type === 'prompt') continue;
        n.fill = btn.dataset.fill;
        n.stroke = btn.dataset.stroke;
        changed = true;
      }
      if (changed) {
        pushHistory();
        render();
      }
    });
  });

  edgeLabelInput.addEventListener('input', () => {
    const edge = getEdge(state.selectedEdgeId);
    if (!edge) return;
    edge.label = edgeLabelInput.value;
    syncEdgeBranchFromLabel(edge);
    renderEdges();
  });
  edgeLabelInput.addEventListener('change', () => pushHistory());

  function reverseSelectedEdge() {
    const edge = getEdge(state.selectedEdgeId);
    if (!edge) return;
    const tmpNode = edge.from;
    const tmpPort = edge.fromPort;
    edge.from = edge.to;
    edge.fromPort = edge.toPort;
    edge.to = tmpNode;
    edge.toPort = tmpPort;
    edge.isReturn = false;
    syncEdgeBranchFromLabel(edge);
    if (Array.isArray(edge.waypoints)) {
      edge.waypoints.reverse();
    }
    pushHistory();
    render();
    showToast('Verso della freccia invertito');
  }

  edgeStyleSelect.addEventListener('change', () => {
    const edge = getEdge(state.selectedEdgeId);
    if (!edge) return;
    edge.style = edgeStyleSelect.value;
    edge.waypoints = null;
    pushHistory();
    render();
  });

  edgeArrowSelect.addEventListener('change', () => {
    const edge = getEdge(state.selectedEdgeId);
    if (!edge) return;
    edge.arrow = edgeArrowSelect.value;
    pushHistory();
    renderEdges();
  });

  btnReverseEdge.addEventListener('click', reverseSelectedEdge);

  btnResetEdgeRoute.addEventListener('click', () => {
    const edge = getEdge(state.selectedEdgeId);
    if (!edge) return;
    edge.waypoints = null;
    pushHistory();
    render();
    showToast('Percorso automatico ripristinato');
  });

  selectArrowMode.addEventListener('change', () => {
    state.arrowMode = selectArrowMode.value;
    pushHistory();
    renderEdges();
  });

  edgeColorInput.addEventListener('input', () => {
    const edge = getEdge(state.selectedEdgeId);
    if (!edge) return;
    edge.stroke = edgeColorInput.value;
    renderEdges();
  });
  edgeColorInput.addEventListener('change', () => pushHistory());

  edgeDashedSelect.addEventListener('change', () => {
    const edge = getEdge(state.selectedEdgeId);
    if (!edge) return;
    edge.dashed = edgeDashedSelect.value === 'dashed';
    pushHistory();
    renderEdges();
  });

  btnDeleteEdge.addEventListener('click', deleteSelected);

  // --- Topbar Actions ---
  docTitleInput.addEventListener('input', () => {
    if (guardReadOnly()) { docTitleInput.value = state.title; return; }
    state.title = docTitleInput.value.trim() || 'Nuovo Flowchart';
    window.FlowCollab?.setDesktopWindowTitle?.(state.title);
    autosave();
  });
  docTitleInput.addEventListener('change', () => {
    if (guardReadOnly()) return;
    pushHistory();
  });

  btnUndo.addEventListener('click', undo);
  btnRedo.addEventListener('click', redo);

  btnSnap.addEventListener('click', () => {
    const cfg = window.FlowSettings ? window.FlowSettings.get() : null;
    const isCurrentlyVisible = cfg ? cfg.gridStyle !== 'none' : state.snapToGrid;
    const turnOn = !isCurrentlyVisible;
    state.snapToGrid = turnOn;
    btnSnap.classList.toggle('active', turnOn);
    if (window.FlowSettings) {
      if (turnOn) {
        const prevStyle = (cfg && cfg.lastGridStyle && cfg.lastGridStyle !== 'none') ? cfg.lastGridStyle : 'dots';
        window.FlowSettings.set('gridStyle', prevStyle);
      } else {
        if (cfg && cfg.gridStyle !== 'none') window.FlowSettings.set('lastGridStyle', cfg.gridStyle);
        window.FlowSettings.set('gridStyle', 'none');
      }
    }
    showToast(turnOn ? 'Griglia attiva' : 'Griglia nascosta');
  });

  btnNew.addEventListener('click', () => {
    closeInlineEditor(true);
    if (state.nodes.length > 0) syncCurrentDocToProjects(serializeDocument());
    createBlankProject(false);
  });

  // --- Save & Open JSON Files ---
  function serializeDocument() {
    return {
      format: 'flowdraw',
      version: 2,
      docId: state.docId,
      title: state.title,
      problemText: state.problemText || '',
      arrowMode: state.arrowMode,
      codeMode: state.codeMode || null,
      codeDrafts: state.codeDrafts || {},
      updatedAt: new Date().toISOString(),
      nodes: state.nodes,
      edges: state.edges,
    };
  }

  function sanitizeFilename(name) {
    return (name || 'flowchart').replace(/[<>:"/\\|?*]+/g, '_').trim() || 'flowchart';
  }

  async function saveToFile() {
    closeInlineEditor(true);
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
    closeInlineEditor(false);
    stopSimulator(false);
    state.docId = data.docId || uid('doc');
    state.title = typeof data.title === 'string' && data.title.trim() ? data.title.trim() : 'Flowchart aperto';
    state.problemText = typeof data.problemText === 'string' ? data.problemText : '';
    state.arrowMode = data.arrowMode || 'auto';
    state.codeMode = data.codeMode === 'auto' || data.codeMode === 'practice' ? data.codeMode : null;
    state.codeDrafts = data.codeDrafts && typeof data.codeDrafts === 'object' ? { ...data.codeDrafts } : {};
    state.nodes = JSON.parse(JSON.stringify(data.nodes));
    state.edges = JSON.parse(JSON.stringify(data.edges));
    clearSelection();
    state.errorNodeId = null;
    state.history = [];
    state.historyIndex = -1;
    docTitleInput.value = state.title;
    window.FlowCollab?.setDesktopWindowTitle?.(state.title);
    if (tracciaTextarea) tracciaTextarea.value = state.problemText;
    selectArrowMode.value = state.arrowMode;
    if (window.location.hash && window.history && window.history.replaceState) {
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    }
    if (openInEditor) showEditorView();
    pushHistory();
    render();
    renderCodePaneMode();
    runValidationCheck();
    zoomToFit();
  }

  btnSave.addEventListener('click', saveToFile);
  btnOpen.addEventListener('click', () => {
    fileInput.value = '';
    fileInput.click();
  });

  fileInput.addEventListener('change', (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        loadDocumentObject(parsed, true);
        showToast(`Aperto: ${file.name}`);
      } catch (_) {
        showToast('Impossibile aprire il file: usa un file .flowdraw o .json valido.');
      }
    };
    reader.readAsText(file);
  });

  // --- Browser Projects Storage (used by Canva-style Home Dashboard) ---
  function getLibrary() {
    try {
      const raw = localStorage.getItem(LIBRARY_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch (_) {
      return [];
    }
  }

  function setLibrary(items) {
    try {
      localStorage.setItem(LIBRARY_KEY, JSON.stringify(items.slice(0, 40)));
      return true;
    } catch (_) {
      showToast('Spazio archivio browser quasi esaurito: esporta come file .flowdraw.');
      return false;
    }
  }

  function syncCurrentDocToProjects(doc) {
    if (!doc || !Array.isArray(doc.nodes) || doc.nodes.length === 0) return;
    const compact = window.FlowSettings?.serializeCompactDoc ? window.FlowSettings.serializeCompactDoc(doc) : doc;
    const list = getLibrary();
    list.forEach((it) => { if (!it.docId) it.docId = uid('doc'); });
    const idx = list.findIndex((i) => i.docId === compact.docId);
    if (idx >= 0) list.splice(idx, 1);
    list.unshift(compact);
    setLibrary(list);
    window.FlowCollab?.saveProjectToRustDisk?.(compact);
  }

  // --- Export SVG & PNG & More Menu Dropdowns ---
  const btnMoreMenu = document.getElementById('btn-more-menu');
  const moreMenu = document.getElementById('more-menu');
  btnExportMenu.addEventListener('click', (e) => {
    e.stopPropagation();
    moreMenu?.classList.remove('open');
    exportMenu.classList.toggle('open');
  });
  btnMoreMenu?.addEventListener('click', (e) => {
    e.stopPropagation();
    exportMenu.classList.remove('open');
    moreMenu?.classList.toggle('open');
  });
  document.addEventListener('click', () => {
    exportMenu.classList.remove('open');
    moreMenu?.classList.remove('open');
  });

  function wrapLines(text, maxChars) {
    if (!text) return [];
    const paragraphs = text.split('\n');
    const lines = [];
    for (const para of paragraphs) {
      if (!para.trim()) {
        lines.push('');
        continue;
      }
      const words = para.split(/\s+/);
      let current = '';
      for (const word of words) {
        if (!current) {
          current = word;
        } else if ((current + ' ' + word).length <= maxChars) {
          current += ' ' + word;
        } else {
          lines.push(current);
          current = word;
        }
      }
      if (current) lines.push(current);
    }
    return lines;
  }

  function buildStandaloneSvgString() {
    const bounds = computeContentBounds();
    if (!bounds) return null;

    const cfg = window.FlowSettings ? window.FlowSettings.get() : {};
    const styleMode = cfg.diagramStyle || 'classic';
    const isDark = window.FlowSettings ? window.FlowSettings.resolveTheme() === 'dark' : false;
    const fontMap = {
      Inter: "Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', Arial, sans-serif",
      System: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Arial, sans-serif",
      Mono: "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace",
      Serif: "Georgia, 'Times New Roman', serif",
      Rounded: "'Segoe UI', 'Trebuchet MS', Arial, sans-serif",
    };
    const exportFont = fontMap[cfg.fontFamily] || fontMap.Inter;

    let canvasBg = '#ffffff';
    if (styleMode === 'blueprint') canvasBg = '#0c2340';
    else if (styleMode === 'neon') canvasBg = '#09090b';
    else if (isDark && styleMode !== 'minimal') canvasBg = '#0f172a';

    const { minX, minY, maxX, maxY } = bounds;
    const pad = 40;
    const baseWidth = Math.max(420, Math.ceil(maxX - minX + pad * 2));

    // Optional Problem Statement (Traccia) header banner if enabled in Settings
    const includeTraccia = cfg.tracciaExport !== false && (state.problemText || '').trim().length > 0;
    let tracciaLines = [];
    let tracciaBannerH = 0;
    if (includeTraccia) {
      const bannerUsableW = baseWidth - pad * 2 - 28;
      const maxCharsBanner = Math.max(36, Math.floor(bannerUsableW / 7.5));
      tracciaLines = wrapLines(state.problemText.trim(), maxCharsBanner);
      tracciaBannerH = 38 + tracciaLines.length * 19 + 16;
    }

    const width = baseWidth;
    const height = Math.ceil(maxY - minY + pad * 2 + tracciaBannerH);
    const vbX = minX - pad;
    const vbY = minY - pad - tracciaBannerH;

    const outSvg = createSvgEl('svg', {
      xmlns: SVG_NS,
      width,
      height,
      viewBox: `${vbX} ${vbY} ${width} ${height}`,
    });

    const defs = createSvgEl('defs');
    outSvg.appendChild(defs);

    outSvg.appendChild(createSvgEl('rect', {
      x: vbX,
      y: vbY,
      width,
      height,
      fill: canvasBg,
    }));

    // Render Traccia banner at top of exported image
    if (includeTraccia) {
      const boxX = vbX + 20;
      const boxY = vbY + 14;
      const boxW = width - 40;
      const boxH = tracciaBannerH - 22;
      const bannerBg = styleMode === 'blueprint' ? '#133159'
        : styleMode === 'neon' ? '#18181b'
        : (isDark && styleMode !== 'minimal') ? '#1e293b' : '#f8fafc';
      const bannerStroke = styleMode === 'blueprint' ? '#7dd3fc'
        : styleMode === 'neon' ? '#22d3ee'
        : (isDark && styleMode !== 'minimal') ? '#334155' : '#cbd5e1';
      const bannerTitleColor = (styleMode === 'blueprint' || styleMode === 'neon' || (isDark && styleMode !== 'minimal')) ? '#e2e8f0' : '#334155';
      const bannerTextColor = (styleMode === 'blueprint' || styleMode === 'neon' || (isDark && styleMode !== 'minimal')) ? '#cbd5e1' : '#0f172a';

      outSvg.appendChild(createSvgEl('rect', {
        x: boxX, y: boxY, width: boxW, height: boxH, rx: 8,
        fill: bannerBg, stroke: bannerStroke, 'stroke-width': 1.5,
      }));
      const hdr = createSvgEl('text', {
        x: boxX + 14, y: boxY + 18,
        'font-family': exportFont, 'font-size': 11, 'font-weight': 700, fill: bannerTitleColor,
      });
      hdr.textContent = (cfg.language === 'en' ? 'PROBLEM STATEMENT' : 'TRACCIA DEL PROBLEMA');
      outSvg.appendChild(hdr);

      tracciaLines.forEach((line, idx) => {
        const lt = createSvgEl('text', {
          x: boxX + 14, y: boxY + 38 + idx * 19,
          'font-family': exportFont, 'font-size': 13, fill: bannerTextColor,
        });
        lt.textContent = line;
        outSvg.appendChild(lt);
      });
    }

    const usedMarkers = new Set();
    function ensureMarker(color) {
      const clean = (color || '#475569').replace(/[^a-zA-Z0-9]/g, '');
      const id = `exp_arrow_${clean}`;
      if (!usedMarkers.has(id)) {
        usedMarkers.add(id);
        const m = createSvgEl('marker', {
          id,
          viewBox: '0 0 10 10',
          refX: '8.5',
          refY: '5',
          markerWidth: '7',
          markerHeight: '7',
          orient: 'auto-start-reverse',
        });
        m.appendChild(createSvgEl('path', { d: 'M 0 1.5 L 10 5 L 0 8.5 z', fill: color || '#475569' }));
        defs.appendChild(m);
      }
      return id;
    }

    function effectiveEdgeColor(edge) {
      if (styleMode === 'blueprint') return '#7dd3fc';
      if (styleMode === 'neon') return '#a855f7';
      if (styleMode === 'minimal') return '#0f172a';
      if (isDark && (!edge.stroke || edge.stroke === '#475569')) return '#94a3b8';
      return edge.stroke || '#475569';
    }

    // Edges
    for (const edge of state.edges) {
      const geom = computeEdgePath(edge);
      if (!geom) continue;
      const fromNode = getNode(edge.from);
      const toNode = getNode(edge.to);
      const p1 = getPortCoords(fromNode, edge.fromPort);
      const p2 = getPortCoords(toNode, edge.toPort);
      const color = effectiveEdgeColor(edge);
      const showArrow = shouldShowArrow(edge, p1, p2);
      const attrs = {
        d: geom.d,
        fill: 'none',
        stroke: color,
        'stroke-width': edge.strokeWidth || 2,
      };
      if (showArrow) {
        const markerId = ensureMarker(color);
        attrs['marker-end'] = `url(#${markerId})`;
      }
      if (edge.dashed) attrs['stroke-dasharray'] = '7 5';
      outSvg.appendChild(createSvgEl('path', attrs));

      if (edge.label && edge.label.trim()) {
        const label = edge.label.trim();
        const lpos = getEdgeLabelPosition(edge, geom);
        const isVF = (label === 'V' || label === 'F') && fromNode && fromNode.type === 'diamond';
        const boxW = isVF ? 22 : Math.max(32, label.length * 7.6 + 16);
        const boxH = 22;
        const lblBg = (isDark || styleMode === 'blueprint' || styleMode === 'neon') && styleMode !== 'minimal' ? '#1e293b' : '#ffffff';
        const lblStroke = (isDark || styleMode === 'blueprint' || styleMode === 'neon') && styleMode !== 'minimal' ? '#475569' : '#e2e8f0';
        outSvg.appendChild(createSvgEl('rect', {
          x: lpos.x - boxW / 2,
          y: lpos.y - boxH / 2,
          width: boxW,
          height: boxH,
          rx: 4,
          fill: lblBg,
          stroke: lblStroke,
        }));
        const txt = createSvgEl('text', {
          x: lpos.x,
          y: lpos.y,
          'text-anchor': 'middle',
          'dominant-baseline': 'central',
          'font-family': exportFont,
          'font-size': 12,
          'font-weight': isVF ? 700 : 500,
          fill: isVF ? (label === 'V' ? '#16a34a' : '#dc2626') : ((isDark || styleMode === 'blueprint' || styleMode === 'neon') && styleMode !== 'minimal' ? '#f1f5f9' : '#334155'),
        });
        txt.textContent = label;
        outSvg.appendChild(txt);
      }
    }

    // Nodes
    const hideNotesExp = !!cfg.hideNotes;
    const vtCfg = cfg.varTable || {
      title: 'Tabella Variabili',
      font: 'inherit',
      headerBg: '#f1f5f9',
      borderColor: '#475569',
      bgColor: '#ffffff',
      textColor: '#0f172a',
    };
    const vtFont = (vtCfg.font && vtCfg.font !== 'inherit') ? vtCfg.font : exportFont;

    for (const node of state.nodes) {
      if (node.type === 'junction') {
        const inCount = state.edges.filter((e) => e.to === node.id).length;
        const outCount = state.edges.filter((e) => e.from === node.id).length;
        if (inCount >= 2 && outCount === 0) {
          outSvg.appendChild(createSvgEl('line', {
            x1: node.x + node.width / 2,
            y1: node.y + node.height / 2,
            x2: node.x + node.width / 2,
            y2: node.y + node.height / 2 + 28,
            stroke: effectiveEdgeColor({}),
            'stroke-width': 2,
          }));
        }
        continue;
      }
      if (hideNotesExp && node.type === 'note') continue;
      const g = createSvgEl('g', { transform: `translate(${node.x}, ${node.y})` });

      if (node.type === 'vartable') {
        const rows = Array.isArray(node.rows) ? node.rows : [];
        const cols = (Array.isArray(node.columns) && node.columns.length > 0)
          ? node.columns
          : [
              { key: 'nome', label: 'NOME' },
              { key: 'tipo', label: 'TIPO' },
              { key: 'vc', label: 'V/C' },
              { key: 'iol', label: 'I/O/L' },
            ];
        const w = node.width;
        const headerH = 28;
        const colH = 24;
        const rowH = 28;
        const h = Math.max(node.height, headerH + colH + rows.length * rowH + 4);

        const colWidths = cols.length === 4
          ? [w * 0.36, w * 0.26, w * 0.16, w * 0.22]
          : cols.map(() => w / cols.length);
        const colXs = [];
        let accX = 0;
        for (const cw of colWidths) { colXs.push(accX); accX += cw; }

        const useDarkVt = (isDark || styleMode === 'blueprint' || styleMode === 'neon') && styleMode !== 'minimal';
        const vtBg = (useDarkVt && vtCfg.bgColor === '#ffffff') ? '#1e293b' : (vtCfg.bgColor || '#ffffff');
        const vtHdrBg = (useDarkVt && vtCfg.headerBg === '#f1f5f9') ? '#0f172a' : (vtCfg.headerBg || '#f1f5f9');
        const vtBorder = (useDarkVt && vtCfg.borderColor === '#475569') ? '#64748b' : (vtCfg.borderColor || '#475569');
        const vtText = (useDarkVt && vtCfg.textColor === '#0f172a') ? '#f1f5f9' : (vtCfg.textColor || '#0f172a');
        const vtGrid = useDarkVt ? '#334155' : '#e2e8f0';

        g.appendChild(createSvgEl('rect', { x: 0, y: 0, width: w, height: h, rx: 6, fill: vtBg, stroke: vtBorder, 'stroke-width': 2 }));
        g.appendChild(createSvgEl('rect', { x: 1, y: 1, width: w - 2, height: headerH, fill: vtHdrBg }));
        const titleT = createSvgEl('text', {
          x: 10,
          y: headerH / 2 + 1,
          'dominant-baseline': 'central',
          'font-family': vtFont,
          'font-size': 11,
          'font-weight': 700,
          fill: vtText,
        });
        titleT.textContent = vtCfg.title || 'Tabella Variabili';
        g.appendChild(titleT);

        g.appendChild(createSvgEl('rect', { x: 1, y: headerH, width: w - 2, height: colH, fill: vtHdrBg, 'fill-opacity': '0.75' }));
        g.appendChild(createSvgEl('line', { x1: 0, y1: headerH, x2: w, y2: headerH, stroke: vtBorder, 'stroke-width': 1 }));
        g.appendChild(createSvgEl('line', { x1: 0, y1: headerH + colH, x2: w, y2: headerH + colH, stroke: vtBorder, 'stroke-width': 1 }));

        cols.forEach((colObj, ci) => {
          const t = createSvgEl('text', {
            x: colXs[ci] + colWidths[ci] / 2,
            y: headerH + colH / 2,
            'text-anchor': 'middle',
            'dominant-baseline': 'central',
            'font-family': vtFont,
            'font-size': 10,
            'font-weight': 700,
            fill: vtText,
          });
          t.textContent = colObj.label;
          g.appendChild(t);
          if (ci > 0) {
            g.appendChild(createSvgEl('line', { x1: colXs[ci], y1: headerH, x2: colXs[ci], y2: h, stroke: vtGrid, 'stroke-width': 1 }));
          }
        });

        rows.forEach((row, rIdx) => {
          const ry = headerH + colH + rIdx * rowH;
          if (rIdx > 0) {
            g.appendChild(createSvgEl('line', { x1: 0, y1: ry, x2: w, y2: ry, stroke: vtGrid, 'stroke-width': 1 }));
          }
          cols.forEach((colObj, ci) => {
            const clipId = `vt_${node.id.replace(/[^a-zA-Z0-9]/g, '')}_${rIdx}_${ci}`;
            const cp = createSvgEl('clipPath', { id: clipId });
            cp.appendChild(createSvgEl('rect', {
              x: colXs[ci] + 3,
              y: ry,
              width: Math.max(4, colWidths[ci] - 6),
              height: rowH,
            }));
            defs.appendChild(cp);
            const t = createSvgEl('text', {
              x: colXs[ci] + colWidths[ci] / 2,
              y: ry + rowH / 2,
              'text-anchor': 'middle',
              'dominant-baseline': 'central',
              'font-family': vtFont,
              'font-size': 11.5,
              fill: vtText,
              'clip-path': `url(#${clipId})`,
            });
            t.textContent = row[colObj.key] || '';
            g.appendChild(t);
          });
        });

        outSvg.appendChild(g);
        continue;
      }

      // Build styled copy of node for export theme fidelity
      const styledNode = { ...node };
      if (styleMode === 'minimal') {
        styledNode.fill = '#ffffff';
        styledNode.stroke = '#0f172a';
        styledNode.textColor = '#0f172a';
      } else if (styleMode === 'blueprint') {
        styledNode.fill = '#1e4073';
        styledNode.stroke = '#7dd3fc';
        styledNode.textColor = '#e0f2fe';
      } else if (styleMode === 'neon') {
        styledNode.fill = '#18181b';
        styledNode.stroke = '#22d3ee';
        styledNode.textColor = '#ecfeff';
      } else if (node.type === 'prompt' && isDark && (!node.textColor || node.textColor === '#0f172a')) {
        styledNode.textColor = '#f1f5f9';
      }

      if (node.type !== 'prompt') {
        buildShapeElements(styledNode).forEach((el) => {
          if (styleMode === 'pastel' && el.classList && el.classList.contains('node-shape')) {
            el.setAttribute('fill-opacity', '0.72');
          }
          g.appendChild(el);
        });
      }

      const cfgFs = cfg.fontSize || 14;
      const fontSize = node.customFontSize ? node.fontSize : (node.type === 'connector' ? (node.fontSize || 16) : (node.fontSize && node.fontSize !== 14 ? node.fontSize : cfgFs));
      let usableW = node.width - 24;
      if (node.type === 'diamond' || node.type === 'while_block' || node.type === 'dowhile_block') usableW = node.width * 0.54;
      else if (node.type === 'triangle') usableW = node.width * 0.56;
      else if (node.type === 'input' || node.type === 'output' || node.type === 'parallelogram' || node.type === 'for') usableW = node.width - 52;
      else if (node.type === 'hexagon') usableW = node.width - 44;
      const maxChars = Math.max(5, Math.floor(Math.max(30, usableW) / (fontSize * 0.6)));
      const lines = wrapLines(node.text || '', maxChars);
      const lineHeight = fontSize * 1.3;
      const totalH = lines.length * lineHeight;
      const isPrompt = node.type === 'prompt';
      let centerY = node.height / 2;
      if (node.type === 'triangle') centerY = node.height * 0.64;
      else if (node.type === 'while_block' || node.type === 'dowhile_block') centerY = node.height * 0.55;
      const startY = isPrompt ? (10 + lineHeight / 2) : (centerY - totalH / 2 + lineHeight / 2);

      lines.forEach((line, idx) => {
        const t = createSvgEl('text', {
          x: isPrompt ? 8 : node.width / 2,
          y: startY + idx * lineHeight,
          'text-anchor': isPrompt ? 'start' : 'middle',
          'dominant-baseline': 'central',
          'font-family': exportFont,
          'font-size': fontSize,
          'font-weight': node.type === 'connector' ? 700 : 400,
          fill: styledNode.textColor || '#1e293b',
        });
        t.textContent = line;
        g.appendChild(t);
      });

      outSvg.appendChild(g);
    }

    const serializer = new XMLSerializer();
    return { svgString: serializer.serializeToString(outSvg), width, height };
  }

  btnExportSvg.addEventListener('click', () => {
    closeInlineEditor(true);
    const res = buildStandaloneSvgString();
    if (!res) {
      showToast('Aggiungi almeno una figura prima di esportare');
      return;
    }
    const blob = new Blob([res.svgString], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${sanitizeFilename(state.title)}.svg`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast('SVG esportato');
  });

  btnExportPng.addEventListener('click', () => {
    closeInlineEditor(true);
    const res = buildStandaloneSvgString();
    if (!res) {
      showToast('Aggiungi almeno una figura prima di esportare');
      return;
    }
    const scale = 2;
    const img = new Image();
    const svgBlob = new Blob([res.svgString], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(svgBlob);

    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = res.width * scale;
      canvas.height = res.height * scale;
      const ctx = canvas.getContext('2d');
      ctx.scale(scale, scale);
      ctx.drawImage(img, 0, 0);
      URL.revokeObjectURL(url);

      canvas.toBlob((pngBlob) => {
        if (!pngBlob) return;
        const pngUrl = URL.createObjectURL(pngBlob);
        const a = document.createElement('a');
        a.href = pngUrl;
        a.download = `${sanitizeFilename(state.title)}.png`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(pngUrl);
        showToast('PNG esportato');
      }, 'image/png');
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      showToast('Errore durante esportazione PNG');
    };
    img.src = url;
  });

  // --- Mermaid Export & Print / PDF ---
  let lastMermaidCode = '';
  function openMermaidExport() {
    closeInlineEditor(true);
    if (state.nodes.length === 0) {
      showToast('Aggiungi almeno una figura prima di esportare');
      return;
    }
    lastMermaidCode = window.FlowCodegen.exportMermaid(serializeDocument());
    if (mermaidOutput) mermaidOutput.textContent = lastMermaidCode;
    if (mermaidModal) mermaidModal.classList.remove('hidden');
  }

  btnExportMermaid?.addEventListener('click', openMermaidExport);
  btnCloseMermaid?.addEventListener('click', () => mermaidModal?.classList.add('hidden'));
  mermaidModal?.addEventListener('click', (e) => { if (e.target === mermaidModal) mermaidModal.classList.add('hidden'); });
  btnCopyMermaid?.addEventListener('click', async () => {
    if (!lastMermaidCode) return;
    try {
      await navigator.clipboard.writeText(lastMermaidCode);
    } catch (_) {
      const ta = document.createElement('textarea');
      ta.value = lastMermaidCode;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    }
    showToast('Codice Mermaid copiato negli appunti');
  });
  btnDownloadMermaid?.addEventListener('click', () => {
    if (!lastMermaidCode) return;
    const blob = new Blob([lastMermaidCode], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${sanitizeFilename(state.title)}.mmd`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast('File .mmd scaricato');
  });

  btnShareQuick?.addEventListener('click', () => {
    if (window.FlowSettings) window.FlowSettings.openShareModal();
  });

  btnPrintDiagram?.addEventListener('click', () => {
    closeInlineEditor(true);
    const res = buildStandaloneSvgString();
    if (!res) {
      showToast('Aggiungi almeno un blocco');
      return;
    }
    const html = `<!DOCTYPE html><html lang="it"><head><title>${state.title.replace(/</g, '&lt;')}</title><style>body{margin:0;padding:24px;display:flex;flex-direction:column;align-items:center;font-family:Inter,Arial,sans-serif;}h2{margin:0 0 16px;font-size:18px;color:#0f172a;}svg{max-width:100%;height:auto;}@media print{body{padding:0;}h2{margin-bottom:10px;}}</style></head><body><h2>${state.title.replace(/</g, '&lt;')}</h2>${res.svgString}</body></html>`;
    let frame = document.getElementById('flowdraw-print-frame');
    if (frame) frame.remove();
    frame = document.createElement('iframe');
    frame.id = 'flowdraw-print-frame';
    frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden;';
    document.body.appendChild(frame);
    const doc = frame.contentDocument || frame.contentWindow?.document;
    if (!doc) { showToast('Impossibile stampare'); return; }
    doc.open();
    doc.write(html);
    doc.close();
    setTimeout(() => {
      try { frame.contentWindow.focus(); frame.contentWindow.print(); } catch (_) { showToast('Impossibile stampare'); }
    }, 120);
  });

  // --- Helper: Check if ANY Modal is Open ---
  function getAllModals() {
    return [
      importCodeModal,
      mermaidModal,
      cmdPaletteModal,
      document.getElementById('settings-modal'),
      document.getElementById('notes-binder-modal'),
      document.getElementById('share-modal'),
    ].filter(Boolean);
  }

  function isAnyModalOpen() {
    return getAllModals().some((m) => !m.classList.contains('hidden'));
  }

  function closeAllModals() {
    getAllModals().forEach((m) => m.classList.add('hidden'));
  }

  function isHomeVisible() {
    return homeView && !homeView.classList.contains('hidden');
  }

  // --- Keyboard Shortcuts ---
  document.addEventListener('keydown', (e) => {
    const activeTag = document.activeElement ? document.activeElement.tagName : '';
    const isTyping = activeTag === 'INPUT' || activeTag === 'TEXTAREA' || activeTag === 'SELECT';

    if ((e.ctrlKey || e.metaKey) && (e.key.toLowerCase() === 'k' || e.key === '/')) {
      e.preventDefault();
      if (cmdPaletteModal && !cmdPaletteModal.classList.contains('hidden')) {
        closeCommandPalette();
      } else {
        closeAllModals();
        openCommandPalette();
      }
      return;
    }

    if (isAnyModalOpen()) {
      if (e.key === 'Escape') {
        e.preventDefault();
        closeAllModals();
      }
      return;
    }

    if (isHomeVisible()) return;

    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
      e.preventDefault();
      saveToFile();
      return;
    }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'o') {
      e.preventDefault();
      fileInput.value = '';
      fileInput.click();
      return;
    }

    if (e.key === 'F5') {
      e.preventDefault();
      openSimulator(true);
      return;
    }
    if (e.key === 'F10') {
      e.preventDefault();
      if (simPanel && !simPanel.classList.contains('hidden')) {
        simStepAction();
      } else {
        openSimulator(false);
        simStepAction();
      }
      return;
    }

    if (isTyping) return;

    // Handle Port Quick Menu keyboard shortcuts when menu is open
    if (quickMenuContext) {
      if (e.key === 'Escape') {
        e.preventDefault();
        closePortQuickMenu();
        return;
      }
      const keyMap = {
        p: 'rect',
        i: 'input',
        o: 'output',
        r: 'diamond',
        f: 'for',
        c: 'connector',
        x: 'end',
      };
      const act = keyMap[e.key.toLowerCase()];
      const allowed = window.FlowSettings ? new Set(window.FlowSettings.get().quickMenuItems || []) : null;
      if (act && (!allowed || allowed.has(act))) {
        e.preventDefault();
        executePortQuickAction(act);
        return;
      }
    }

    if (e.key === 'Escape') {
      closeContextMenu();
      if (state.selectedNodeIds.size > 0 || state.selectedEdgeId) {
        e.preventDefault();
        clearSelection();
        updateSelectionUI();
      }
      return;
    }

    if (e.code === 'Space') {
      e.preventDefault();
      spacePressed = true;
      svg.classList.add('space-pan');
      return;
    }

    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'a') {
      e.preventDefault();
      state.selectedEdgeId = null;
      state.selectedNodeIds.clear();
      state.nodes.forEach((n) => { if (n.type !== 'junction') state.selectedNodeIds.add(n.id); });
      syncPrimarySelection();
      updateSelectionUI();
      return;
    }
    if (((e.ctrlKey || e.metaKey) && e.key === '0') || (e.shiftKey && e.key === '!')) {
      e.preventDefault();
      zoomToFit();
      return;
    }
    if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'l') {
      e.preventDefault();
      if (!guardReadOnly()) autoLayoutFlowchart();
      return;
    }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'c') {
      e.preventDefault();
      copySelection();
      return;
    }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'v') {
      e.preventDefault();
      pasteSelection();
      return;
    }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
      e.preventDefault();
      if (e.shiftKey) redo();
      else undo();
      return;
    }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
      e.preventDefault();
      redo();
      return;
    }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'd') {
      e.preventDefault();
      if (!guardReadOnly()) duplicateSelectedNode();
      return;
    }

    // T -> instant toggle between Input (') and Output (°) on selected I/O block
    if (e.key.toLowerCase() === 't' && !e.ctrlKey && !e.metaKey && state.selectedNodeId) {
      const sel = getNode(state.selectedNodeId);
      if (sel && (sel.type === 'input' || sel.type === 'output' || sel.type === 'parallelogram')) {
        e.preventDefault();
        setNodeIoMode(sel, sel.type === 'output' ? 'input' : 'output');
        return;
      }
    }

    // Arrow key nudging for selected nodes
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key) && state.selectedNodeIds.size > 0) {
      e.preventDefault();
      if (guardReadOnly()) return;
      const step = e.shiftKey ? 2 : (state.snapToGrid ? GRID_SIZE : 8);
      const dx = e.key === 'ArrowLeft' ? -step : (e.key === 'ArrowRight' ? step : 0);
      const dy = e.key === 'ArrowUp' ? -step : (e.key === 'ArrowDown' ? step : 0);
      const movedSet = new Set(state.selectedNodeIds);
      for (const id of movedSet) {
        const n = getNode(id);
        if (n) { n.x += dx; n.y += dy; }
      }
      for (const ed of state.edges) {
        if (movedSet.has(ed.from) && movedSet.has(ed.to) && Array.isArray(ed.waypoints)) {
          ed.waypoints = ed.waypoints.map((w) => ({ x: w.x + dx, y: w.y + dy }));
        } else if (movedSet.has(ed.from) || movedSet.has(ed.to)) {
          ed.waypoints = null;
        }
      }
      pushHistory();
      render();
      return;
    }

    if (e.key === 'Delete' || e.key === 'Backspace') {
      if (state.selectedNodeIds.size > 0 || state.selectedEdgeId) {
        e.preventDefault();
        deleteSelected();
      }
      return;
    }

    if (e.key.toLowerCase() === 'r' && state.selectedEdgeId && !e.ctrlKey && !e.metaKey) {
      e.preventDefault();
      if (!guardReadOnly()) reverseSelectedEdge();
      return;
    }

    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && state.selectedNodeId) {
      e.preventDefault();
      const sel = getNode(state.selectedNodeId);
      if (sel && sel.type !== 'vartable' && sel.type !== 'prompt') {
        const port = (sel.type === 'for' || sel.type === 'while_block' || sel.type === 'dowhile_block') ? 'right' : 'bottom';
        quickMenuContext = { nodeId: sel.id, port };
        executePortQuickAction('rect');
      }
      return;
    }

    if (e.key === 'Enter' && state.selectedNodeId) {
      e.preventDefault();
      openInlineEditor(state.selectedNodeId);
    }
  });

  document.addEventListener('keyup', (e) => {
    if (e.code === 'Space') {
      spacePressed = false;
      svg.classList.remove('space-pan');
    }
  });

  // =========================================================================
  // IDEA 1: LIVE FLOWCHART <-> CODE SYNC SPLIT-PANE
  // =========================================================================
  let lastGeneratedCode = '';
  let activeCodeLang = (window.FlowSettings && window.FlowSettings.get().defaultCodeLang) || 'c';
  let liveCodeTimer = null;

  function highlightCodeLine(line, lang) {
    const esc = line.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const strings = [];
    let s = esc.replace(/(&quot;|"|')((?:\\.|(?!\1).)*?)\1/g, (m) => {
      strings.push(`<span class="tok-str">${m}</span>`);
      return `__STR_${strings.length - 1}__`;
    });
    s = s.replace(/(\/\/.*$|\/\*.*?\*\/|#[^i].*$)/g, '<span class="tok-com">$1</span>');
    s = s.replace(/\b(\d+(?:\.\d+)?)\b/g, '<span class="tok-num">$1</span>');
    const kwRegex = lang === 'pseudocode'
      ? /\b(ALGORITMO|COSTANTI|VARIABILI|INIZIO|FINE|LEGGI|SCRIVI|SE|ALLORA|ALTRIMENTI|PER|MENTRE|RIPETI|FINCHÉ|ESEGUI|AND|OR|NOT|VERO|FALSO)\b/g
      : /\b(int|float|double|char|bool|void|return|if|else|for|while|do|break|continue|const|let|def|import|in|range|True|False|true|false|and|or|not|printf|scanf|print|input|console|Math|math)\b/g;
    s = s.replace(kwRegex, '<span class="tok-kw">$1</span>');
    return s.replace(/__STR_(\d+)__/g, (_, i) => strings[Number(i)]);
  }

  function scheduleLiveCodeUpdate() {
    if (!codePane || codePane.classList.contains('hidden')) return;
    clearTimeout(liveCodeTimer);
    liveCodeTimer = setTimeout(updateLiveCodePane, 120);
  }

  function syncCodeLineHighlights() {
    if (!codePaneLines || !codePane || codePane.classList.contains('hidden')) return;
    let firstActiveEl = null;
    codePaneLines.querySelectorAll('.code-line').forEach((row) => {
      const nid = row.dataset.nodeId;
      const isSim = Boolean(nid && nid === state.simActiveNodeId);
      const isSel = Boolean(nid && state.selectedNodeIds.has(nid));
      row.classList.toggle('code-line-sim', isSim);
      row.classList.toggle('code-line-selected', !isSim && isSel);
      if (isSim && !firstActiveEl) firstActiveEl = row;
    });
    if (firstActiveEl) {
      firstActiveEl.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
  }

  function updateLiveCodePane() {
    if (!codePane || codePane.classList.contains('hidden') || !codePaneLines || state.codeMode !== 'auto') return;
    const doc = serializeDocument();
    const decSep = (window.FlowSettings && window.FlowSettings.get().decimalSeparator) || '.';
    const cMainStyle = (window.FlowSettings && window.FlowSettings.get().cMainStyle) || 'simple';
    const res = window.FlowCodegen.generate(doc, activeCodeLang, { decimalSeparator: decSep, cMainStyle });

    if (!res.ok) {
      lastGeneratedCode = '';
      if (codePaneError) {
        codePaneError.innerHTML = '';
        const msgSpan = document.createElement('span');
        msgSpan.textContent = res.error;
        codePaneError.appendChild(msgSpan);
        appendSmartErrorFixes(codePaneError, res, () => {
          updateLiveCodePane();
          scheduleValidationCheck();
        });
        codePaneError.classList.remove('hidden');
      }
      codePaneLines.innerHTML = '';
      if (btnCopyCode) btnCopyCode.disabled = true;
      if (btnDownloadCode) btnDownloadCode.disabled = true;
      return;
    }

    lastGeneratedCode = res.code;
    if (codePaneError) codePaneError.classList.add('hidden');
    if (btnCopyCode) btnCopyCode.disabled = false;
    if (btnDownloadCode) btnDownloadCode.disabled = false;

    const lines = res.code.replace(/\n$/, '').split('\n');
    const lineMap = res.lineMap || [];
    const frag = document.createDocumentFragment();

    lines.forEach((line, idx) => {
      const nid = lineMap[idx] || '';
      const row = document.createElement('div');
      row.className = `code-line${nid ? ' clickable' : ''}`;
      if (nid) row.dataset.nodeId = nid;
      row.innerHTML = `<span class="code-ln">${idx + 1}</span><span class="code-txt">${highlightCodeLine(line, activeCodeLang) || ' '}</span>`;
      if (nid) {
        row.addEventListener('mouseenter', () => {
          nodesLayer.querySelector(`.node-group[data-node-id="${nid}"]`)?.classList.add('node-code-hover');
        });
        row.addEventListener('mouseleave', () => {
          nodesLayer.querySelector(`.node-group[data-node-id="${nid}"]`)?.classList.remove('node-code-hover');
        });
        row.addEventListener('click', () => focusAndSelectNode(nid));
      }
      frag.appendChild(row);
    });
    codePaneLines.innerHTML = '';
    codePaneLines.appendChild(frag);
    syncCodeLineHighlights();
  }

  // Bidirectional hover: hovering a block on canvas highlights its lines in Live Code Pane
  nodesLayer.addEventListener('pointerover', (e) => {
    if (!codePane || codePane.classList.contains('hidden')) return;
    const ng = e.target.closest ? e.target.closest('.node-group') : null;
    if (!ng) return;
    const nid = ng.dataset.nodeId;
    codePaneLines?.querySelectorAll('.code-line-hover').forEach((el) => el.classList.remove('code-line-hover'));
    codePaneLines?.querySelectorAll(`.code-line[data-node-id="${nid}"]`).forEach((el) => el.classList.add('code-line-hover'));
  });
  nodesLayer.addEventListener('pointerout', (e) => {
    if (!codePane || codePane.classList.contains('hidden')) return;
    const ng = e.target.closest ? e.target.closest('.node-group') : null;
    if (!ng) return;
    codePaneLines?.querySelectorAll('.code-line-hover').forEach((el) => el.classList.remove('code-line-hover'));
  });

  // --- Code Pane: Per-Project Auto vs Practice ("Scrivi tu") + Manual Dev-C++ Checker ---
  const codeModeSwitch = document.getElementById('code-mode-switch');
  const codePaneSubbar = document.getElementById('code-pane-subbar');
  const codePracticeActions = document.getElementById('code-practice-actions');
  const codeModeChooser = document.getElementById('code-mode-chooser');
  const codeAutoView = document.getElementById('code-auto-view');
  const codePracticeView = document.getElementById('code-practice-view');
  const codePracticeGutter = document.getElementById('code-practice-gutter');
  const codePracticeEditor = document.getElementById('code-practice-editor');
  const codeCheckOutput = document.getElementById('code-check-output');
  const btnCheckCode = document.getElementById('btn-check-code');
  const btnResetSkeleton = document.getElementById('btn-reset-skeleton');
  let practiceErrorLines = new Set();

  function getDefaultSkeleton(lang) {
    const cfg = window.FlowSettings ? window.FlowSettings.get() : {};
    if (lang === 'python') return typeof cfg.codeSkeletonPython === 'string' ? cfg.codeSkeletonPython : '';
    return typeof cfg.codeSkeletonC === 'string' ? cfg.codeSkeletonC : '#include <stdio.h>\n\nint main() {\n    \n    return 0;\n}';
  }

  function updatePracticeGutter() {
    if (!codePracticeGutter || !codePracticeEditor) return;
    const count = Math.max(1, codePracticeEditor.value.split('\n').length);
    const parts = [];
    for (let i = 1; i <= count; i++) {
      parts.push(`<div class="gutter-ln${practiceErrorLines.has(i) ? ' err' : ''}">${i}</div>`);
    }
    codePracticeGutter.innerHTML = parts.join('');
    codePracticeGutter.scrollTop = codePracticeEditor.scrollTop;
  }

  function loadPracticeDraftForLang() {
    if (!codePracticeEditor) return;
    const lang = activeCodeLang === 'python' ? 'python' : 'c';
    if (!state.codeDrafts || typeof state.codeDrafts !== 'object') state.codeDrafts = {};
    if (typeof state.codeDrafts[lang] !== 'string') {
      state.codeDrafts[lang] = getDefaultSkeleton(lang);
    }
    codePracticeEditor.value = state.codeDrafts[lang];
    practiceErrorLines = new Set();
    if (codeCheckOutput) { codeCheckOutput.innerHTML = ''; codeCheckOutput.classList.add('hidden'); }
    updatePracticeGutter();
    updatePracticeHighlight();
  }

  function jumpToPracticeLine(lineNo) {
    if (!codePracticeEditor) return;
    const lines = codePracticeEditor.value.split('\n');
    const idx = Math.max(0, Math.min(lines.length - 1, lineNo - 1));
    let pos = 0;
    for (let i = 0; i < idx; i++) pos += lines[i].length + 1;
    codePracticeEditor.focus();
    codePracticeEditor.setSelectionRange(pos, pos + (lines[idx] ? lines[idx].length : 0));
    const approxTop = Math.max(0, idx * 19 - 60);
    codePracticeEditor.scrollTop = approxTop;
    if (codePracticeGutter) codePracticeGutter.scrollTop = approxTop;
  }

  function renderCodePaneMode() {
    if (!codePane || codePane.classList.contains('hidden')) return;
    const noAuto = !!window.FlowSettings?.isSchoolBlocked?.('codegen');
    const noPractice = !!window.FlowSettings?.isSchoolBlocked?.('practice');
    if (noAuto && noPractice) {
      codePane.classList.add('hidden');
      return;
    }
    if (noAuto && state.codeMode !== 'practice') state.codeMode = 'practice';
    else if (noPractice && state.codeMode !== 'auto') state.codeMode = 'auto';
    const mode = state.codeMode;

    if (!mode) {
      codeModeSwitch?.classList.add('hidden');
      codePaneSubbar?.classList.add('hidden');
      codeModeChooser?.classList.remove('hidden');
      codeAutoView?.classList.add('hidden');
      codePracticeView?.classList.add('hidden');
      if (btnCopyCode) btnCopyCode.disabled = true;
      if (btnDownloadCode) btnDownloadCode.disabled = true;
      return;
    }

    codeModeChooser?.classList.add('hidden');
    codeModeSwitch?.classList.remove('hidden');
    codePaneSubbar?.classList.remove('hidden');
    codeModeSwitch?.querySelectorAll('.code-mode-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.mode === mode);
    });

    const isPractice = mode === 'practice';
    codeAutoView?.classList.toggle('hidden', isPractice);
    codePracticeView?.classList.toggle('hidden', !isPractice);
    codePracticeActions?.classList.toggle('hidden', !isPractice);
    codePaneTabs?.querySelectorAll('.auto-only-tab').forEach((t) => t.classList.toggle('hidden', isPractice));

    if (isPractice) {
      if (activeCodeLang !== 'c' && activeCodeLang !== 'python') activeCodeLang = 'c';
      codePaneTabs?.querySelectorAll('.code-tab').forEach((t) => t.classList.toggle('active', t.dataset.lang === activeCodeLang));
      if (btnCopyCode) btnCopyCode.disabled = false;
      if (btnDownloadCode) btnDownloadCode.disabled = false;
      loadPracticeDraftForLang();
    } else {
      updateLiveCodePane();
    }
  }

  function selectCodeMode(mode) {
    state.codeMode = mode;
    autosave();
    renderCodePaneMode();
  }

  document.getElementById('btn-choose-code-auto')?.addEventListener('click', () => selectCodeMode('auto'));
  document.getElementById('btn-choose-code-practice')?.addEventListener('click', () => selectCodeMode('practice'));
  codeModeSwitch?.querySelectorAll('.code-mode-btn').forEach((btn) => {
    btn.addEventListener('click', () => selectCodeMode(btn.dataset.mode));
  });

  function attachDevCppEditor(ta, getLang) {
    if (!ta || ta.dataset.devcppBound) return;
    ta.dataset.devcppBound = '1';
    const INDENT = '    ';
    const PAIRS = { '{': '}', '(': ')', '[': ']', '"': '"', "'": "'" };
    const CLOSERS = new Set(['}', ')', ']', '"', "'"]);

    const applyEdit = (nextVal, nextStart, nextEnd = nextStart) => {
      ta.value = nextVal;
      ta.selectionStart = nextStart;
      ta.selectionEnd = nextEnd;
      ta.dispatchEvent(new Event('input', { bubbles: true }));
    };

    ta.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.ctrlKey || e.metaKey || e.altKey) return;

      const val = ta.value;
      const s = ta.selectionStart;
      const end = ta.selectionEnd;
      const lang = typeof getLang === 'function' ? getLang() : 'c';
      const isPy = lang === 'python';

      // 1. Tab / Shift+Tab (single & multi-line indent/dedent)
      if (e.key === 'Tab') {
        e.preventDefault();
        if (e.shiftKey || (s !== end && val.slice(s, end).includes('\n'))) {
          const lineStart = val.lastIndexOf('\n', s - 1) + 1;
          const block = val.slice(lineStart, end);
          const lines = block.split('\n');
          let firstDelta = 0;
          let totalDelta = 0;
          const updated = lines.map((ln, idx) => {
            if (e.shiftKey) {
              const m = ln.match(/^( {1,4}|\t)/);
              const rm = m ? m[0].length : 0;
              if (idx === 0) firstDelta = -rm;
              totalDelta -= rm;
              return ln.slice(rm);
            }
            if (idx === 0) firstDelta = INDENT.length;
            totalDelta += INDENT.length;
            return INDENT + ln;
          });
          const nextVal = val.slice(0, lineStart) + updated.join('\n') + val.slice(end);
          const newStart = Math.max(lineStart, s + firstDelta);
          const newEnd = Math.max(newStart, end + totalDelta);
          applyEdit(nextVal, newStart, newEnd);
          return;
        }
        applyEdit(`${val.slice(0, s)}${INDENT}${val.slice(end)}`, s + INDENT.length);
        return;
      }

      // 2. Smart Enter (Dev-C++ auto-indent & brace expansion)
      if (e.key === 'Enter') {
        e.preventDefault();
        const lineStart = val.lastIndexOf('\n', s - 1) + 1;
        const lineBefore = val.slice(lineStart, s);
        const indentMatch = lineBefore.match(/^[ \t]*/);
        const indent = indentMatch ? indentMatch[0] : '';
        const beforeTrim = lineBefore.trim();
        const afterChar = val[end] || '';

        if (!isPy && beforeTrim.endsWith('{') && afterChar === '}') {
          const ins = `\n${indent}${INDENT}\n${indent}`;
          applyEdit(`${val.slice(0, s)}${ins}${val.slice(end)}`, s + 1 + indent.length + INDENT.length);
          return;
        }

        let nextIndent = indent;
        if (isPy) {
          if (beforeTrim.endsWith(':')) {
            nextIndent = indent + INDENT;
          } else if (/^(return(\s+.*)?|break|continue|pass)$/.test(beforeTrim) && indent.endsWith(INDENT)) {
            nextIndent = indent.slice(0, -INDENT.length);
          }
        } else {
          const opensBlock = beforeTrim.endsWith('{')
            || /^(if|else\s+if|for|while|switch)\s*\(.*\)$/.test(beforeTrim)
            || /^(else|do)$/.test(beforeTrim)
            || /^(case\b.*|default)\s*:$/.test(beforeTrim);
          if (opensBlock) nextIndent = indent + INDENT;
        }

        applyEdit(`${val.slice(0, s)}\n${nextIndent}${val.slice(end)}`, s + 1 + nextIndent.length);
        return;
      }

      // 3. Auto-dedent when typing '}' on an indented line in C
      if (!isPy && e.key === '}' && s === end) {
        const lineStart = val.lastIndexOf('\n', s - 1) + 1;
        const lineBefore = val.slice(lineStart, s);
        if (/^[ ]{4,}$/.test(lineBefore)) {
          e.preventDefault();
          const dedented = lineBefore.slice(0, -4);
          if (val[s] === '}') {
            applyEdit(`${val.slice(0, lineStart)}${dedented}${val.slice(s)}`, lineStart + dedented.length + 1);
          } else {
            applyEdit(`${val.slice(0, lineStart)}${dedented}}${val.slice(s)}`, lineStart + dedented.length + 1);
          }
          return;
        }
      }

      // 4. Skip-over closing delimiter if already right after cursor
      if (s === end && CLOSERS.has(e.key) && val[s] === e.key) {
        e.preventDefault();
        ta.selectionStart = ta.selectionEnd = s + 1;
        return;
      }

      // 5. Auto-close pairs (or wrap selection)
      if (Object.prototype.hasOwnProperty.call(PAIRS, e.key)) {
        const close = PAIRS[e.key];
        if (s !== end) {
          e.preventDefault();
          applyEdit(`${val.slice(0, s)}${e.key}${val.slice(s, end)}${close}${val.slice(end)}`, s + 1, end + 1);
          return;
        }
        const prev = val[s - 1] || '';
        const next = val[s] || '';
        const isQuote = e.key === '"' || e.key === "'";
        const canClose = (!next || /[\s)\]},;:]/.test(next)) && (!isQuote || !/[A-Za-z0-9_\\]/.test(prev));
        if (canClose) {
          e.preventDefault();
          applyEdit(`${val.slice(0, s)}${e.key}${close}${val.slice(end)}`, s + 1);
          return;
        }
      }

      // 6. Smart Backspace (delete empty pair or full 4-space indent stop)
      if (e.key === 'Backspace' && s === end && s > 0) {
        const prev = val[s - 1];
        const next = val[s] || '';
        if (PAIRS[prev] === next) {
          e.preventDefault();
          applyEdit(`${val.slice(0, s - 1)}${val.slice(s + 1)}`, s - 1);
          return;
        }
        const lineStart = val.lastIndexOf('\n', s - 1) + 1;
        const lineBefore = val.slice(lineStart, s);
        if (lineBefore.length >= 4 && /^ +$/.test(lineBefore)) {
          e.preventDefault();
          const rm = (lineBefore.length % 4) || 4;
          applyEdit(`${val.slice(0, s - rm)}${val.slice(s)}`, s - rm);
        }
      }
    });
  }
  window.attachDevCppEditor = attachDevCppEditor;

  // --- Code Font Size Zoom (A- / A+) ---
  function applyCodeFontSize(px) {
    const size = clamp(Number(px) || 13, 11, 22);
    document.documentElement.style.setProperty('--code-font-size', `${size}px`);
    return size;
  }
  applyCodeFontSize(window.FlowSettings ? window.FlowSettings.get().codeFontSize : 13);
  document.querySelectorAll('[data-code-zoom]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const delta = Number(btn.dataset.codeZoom) || 0;
      const cur = Number(window.FlowSettings ? window.FlowSettings.get().codeFontSize : 13) || 13;
      const next = applyCodeFontSize(cur + delta);
      if (window.FlowSettings) window.FlowSettings.set('codeFontSize', next);
    });
  });

  // --- Resizable Code Sidebar & Presentation Code Drawer (Drag Left Edge) ---
  function attachCodePaneResizer(handleEl, paneEl, storageKey, minW = 260, maxW = 780) {
    if (!handleEl || !paneEl) return;
    try {
      const saved = Number(localStorage.getItem(storageKey));
      if (saved >= minW && saved <= maxW) paneEl.style.width = `${saved}px`;
    } catch (_) {}

    let resizing = null;
    handleEl.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      e.preventDefault();
      e.stopPropagation();
      resizing = { startX: e.clientX, startW: paneEl.getBoundingClientRect().width };
      handleEl.classList.add('dragging');
      handleEl.setPointerCapture(e.pointerId);
      document.body.style.cursor = 'col-resize';
      document.body.style.userSelect = 'none';
    });
    handleEl.addEventListener('pointermove', (e) => {
      if (!resizing) return;
      const maxAllowed = Math.min(maxW, window.innerWidth - 220);
      const nextW = Math.round(clamp(resizing.startW + (resizing.startX - e.clientX), minW, maxAllowed));
      paneEl.style.width = `${nextW}px`;
      if (paneEl === presentCodeDrawer && typeof avoidCodeVarsOverlap === 'function') {
        avoidCodeVarsOverlap();
      }
    });
    const endResize = (e) => {
      if (!resizing) return;
      const finalW = Math.round(paneEl.getBoundingClientRect().width);
      resizing = null;
      handleEl.classList.remove('dragging');
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
      try { handleEl.releasePointerCapture(e.pointerId); } catch (_) {}
      try { localStorage.setItem(storageKey, String(finalW)); } catch (_) {}
    };
    handleEl.addEventListener('pointerup', endResize);
    handleEl.addEventListener('pointercancel', endResize);
  }
  attachCodePaneResizer(document.getElementById('code-pane-resize-handle'), codePane, 'flowdraw_code_pane_w_v1');
  attachCodePaneResizer(document.getElementById('present-code-resize-handle'), document.getElementById('present-code-drawer'), 'flowdraw_present_code_w_v1');

  // --- Dev-C++ Style Syntax Highlighting for Practice Editor ---
  const codePracticeHighlight = document.getElementById('code-practice-highlight');

  function highlightPracticeCode(code, lang) {
    const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const isPy = lang === 'python';
    const kwSet = isPy
      ? new Set(['if', 'elif', 'else', 'for', 'while', 'in', 'range', 'def', 'return', 'break', 'continue', 'and', 'or', 'not', 'True', 'False', 'None', 'import', 'from', 'pass'])
      : new Set(['if', 'else', 'for', 'while', 'do', 'switch', 'case', 'default', 'break', 'continue', 'return', 'const', 'sizeof', 'struct']);
    const typeSet = isPy
      ? new Set(['int', 'float', 'str', 'bool', 'list'])
      : new Set(['int', 'float', 'double', 'char', 'bool', 'void', 'long', 'short', 'unsigned']);
    const fnSet = isPy
      ? new Set(['print', 'input', 'len', 'abs', 'min', 'max', 'sum', 'round', 'sorted', 'reversed', 'chr', 'ord', 'bin', 'hex', 'oct'])
      : new Set(['printf', 'scanf', 'main', 'puts', 'gets', 'getchar', 'putchar', 'sqrt', 'cbrt', 'pow', 'abs', 'fabs', 'sin', 'cos', 'tan', 'log', 'log10', 'exp', 'floor', 'ceil', 'round', 'rand', 'srand', 'time', 'clock', 'strlen', 'strcmp', 'strcpy', 'strcat', 'atoi', 'atof', 'toupper', 'tolower', 'isalpha', 'isdigit']);

    const tokenRe = isPy
      ? /(#[^\n]*|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\b\d+(?:\.\d+)?\b|\b[A-Za-z_][A-Za-z0-9_]*\b)/g
      : /(\/\/[^\n]*|\/\*[\s\S]*?\*\/|^\s*#[A-Za-z_]+[^\n]*|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\b\d+(?:\.\d+)?\b|\b[A-Za-z_][A-Za-z0-9_]*\b)/gm;

    let out = '';
    let last = 0;
    let m;
    while ((m = tokenRe.exec(code)) !== null) {
      if (m.index > last) out += esc(code.slice(last, m.index));
      const tok = m[0];
      if ((!isPy && (tok.startsWith('//') || tok.startsWith('/*'))) || (isPy && tok.startsWith('#'))) {
        out += `<span class="tok-com">${esc(tok)}</span>`;
      } else if (!isPy && /^\s*#/.test(tok)) {
        out += `<span class="tok-pre">${esc(tok)}</span>`;
      } else if (tok.startsWith('"') || tok.startsWith("'")) {
        out += `<span class="tok-str">${esc(tok)}</span>`;
      } else if (/^\d/.test(tok)) {
        out += `<span class="tok-num">${esc(tok)}</span>`;
      } else if (kwSet.has(tok)) {
        out += `<span class="tok-kw">${esc(tok)}</span>`;
      } else if (typeSet.has(tok)) {
        out += `<span class="tok-type">${esc(tok)}</span>`;
      } else if (fnSet.has(tok)) {
        out += `<span class="tok-fn">${esc(tok)}</span>`;
      } else {
        out += esc(tok);
      }
      last = tokenRe.lastIndex;
    }
    if (last < code.length) out += esc(code.slice(last));
    return out + '\n';
  }

  function updatePracticeHighlight() {
    if (!codePracticeHighlight || !codePracticeEditor) return;
    const lang = activeCodeLang === 'python' ? 'python' : 'c';
    codePracticeHighlight.innerHTML = highlightPracticeCode(codePracticeEditor.value, lang);
    codePracticeHighlight.scrollTop = codePracticeEditor.scrollTop;
    codePracticeHighlight.scrollLeft = codePracticeEditor.scrollLeft;
  }

  let practiceSaveTimer = null;
  codePracticeEditor?.addEventListener('input', () => {
    const lang = activeCodeLang === 'python' ? 'python' : 'c';
    state.codeDrafts[lang] = codePracticeEditor.value;
    practiceErrorLines.clear();
    updatePracticeGutter();
    updatePracticeHighlight();
    clearTimeout(practiceSaveTimer);
    practiceSaveTimer = setTimeout(autosave, 250);
  });
  codePracticeEditor?.addEventListener('scroll', () => {
    if (codePracticeGutter) codePracticeGutter.scrollTop = codePracticeEditor.scrollTop;
    if (codePracticeHighlight) {
      codePracticeHighlight.scrollTop = codePracticeEditor.scrollTop;
      codePracticeHighlight.scrollLeft = codePracticeEditor.scrollLeft;
    }
  });
  attachDevCppEditor(codePracticeEditor, () => (activeCodeLang === 'python' ? 'python' : 'c'));
  attachDevCppEditor(importCodeInput, () => (importCodeLang?.value === 'python' ? 'python' : 'c'));

  btnResetSkeleton?.addEventListener('click', async () => {
    const lang = activeCodeLang === 'python' ? 'python' : 'c';
    const defSkel = getDefaultSkeleton(lang);
    const cur = state.codeDrafts[lang] || '';
    if (cur.trim() && cur.trim() !== defSkel.trim()) {
      const choice = await window.FlowDialog.choose({
        title: 'Ripristinare il codice iniziale?',
        message: 'Il codice che hai scritto verrà cancellato e sostituito con il modello iniziale.',
        options: [{ value: 'yes', label: 'Sì, ripristina codice', danger: true }],
        cancelText: 'Annulla',
      });
      if (choice !== 'yes') return;
    }
    state.codeDrafts[lang] = defSkel;
    loadPracticeDraftForLang();
    autosave();
  });

  btnCheckCode?.addEventListener('click', () => {
    if (!window.FlowChecker || !codePracticeEditor || !codeCheckOutput) return;
    const lang = activeCodeLang === 'python' ? 'python' : 'c';
    const decSep = (window.FlowSettings && window.FlowSettings.get().decimalSeparator) || '.';
    const res = window.FlowChecker.check(codePracticeEditor.value, lang, serializeDocument(), { decimalSeparator: decSep });

    practiceErrorLines = new Set(res.diagnostics.filter((d) => d.severity === 'error').map((d) => d.line));
    updatePracticeGutter();
    codeCheckOutput.innerHTML = '';
    codeCheckOutput.classList.remove('hidden');

    if (res.ok && res.diagnostics.length === 0) {
      codeCheckOutput.innerHTML = '<div class="check-ok">✓ Corretto</div>';
      return;
    }

    if (res.ok) {
      const okBar = document.createElement('div');
      okBar.className = 'check-ok';
      okBar.textContent = '✓ Corretto';
      codeCheckOutput.appendChild(okBar);
    }

    res.diagnostics.forEach((d) => {
      const row = document.createElement('button');
      row.type = 'button';
      row.className = `check-row ${d.severity}`;
      row.innerHTML = `<span class="check-ln">Riga ${d.line}:</span><span class="check-msg"></span>`;
      row.querySelector('.check-msg').textContent = d.message;
      row.addEventListener('click', () => {
        jumpToPracticeLine(d.line);
        if (d.nodeId && getNode(d.nodeId)) focusAndSelectNode(d.nodeId);
      });
      codeCheckOutput.appendChild(row);
    });
  });

  function setCodePaneOpen(open) {
    if (!codePane) return;
    if (open && window.FlowSettings?.isSchoolBlocked?.('codepane')) {
      codePane.classList.add('hidden');
      showToast('Pannello codice disattivato dalla classe');
      return;
    }
    codePane.classList.toggle('hidden', !open);
    btnCodegen?.classList.toggle('active', open);
    if (open) renderCodePaneMode();
  }

  btnCodegen?.addEventListener('click', () => {
    const willOpen = codePane?.classList.contains('hidden');
    setCodePaneOpen(willOpen);
  });
  btnCloseCodePane?.addEventListener('click', () => setCodePaneOpen(false));

  codePaneTabs?.querySelectorAll('.code-tab').forEach((tab) => {
    tab.addEventListener('click', () => {
      activeCodeLang = tab.dataset.lang;
      codePaneTabs.querySelectorAll('.code-tab').forEach((t) => t.classList.toggle('active', t === tab));
      if (state.codeMode === 'practice') loadPracticeDraftForLang();
      else updateLiveCodePane();
    });
  });

  function focusAndSelectNode(nodeId) {
    const target = getNode(nodeId);
    if (!target) return;
    setSingleSelection(target.id);
    const rect = svg.getBoundingClientRect();
    state.panX = rect.width / 2 - (target.x + target.width / 2) * state.zoom;
    state.panY = rect.height / 2 - (target.y + target.height / 2) * state.zoom;
    render();
  }

  function getActiveCodeText() {
    if (state.codeMode === 'practice' && codePracticeEditor) return codePracticeEditor.value;
    return lastGeneratedCode;
  }

  btnCopyCode?.addEventListener('click', async () => {
    const txt = getActiveCodeText();
    if (!txt) return;
    try {
      await navigator.clipboard.writeText(txt);
      showToast('Copiato');
    } catch (_) {
      const ta = document.createElement('textarea');
      ta.value = txt;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
      showToast('Copiato');
    }
  });

  window.__onFileSaved = (fullPath, folderPath) => {
    const shortPath = fullPath.length > 52 ? `...${fullPath.slice(-49)}` : fullPath;
    showToast(`Salvato in: ${shortPath}`, {
      label: 'Apri cartella',
      onClick: () => {
        if (window.ipc && typeof window.ipc.postMessage === 'function') {
          window.ipc.postMessage(JSON.stringify({ cmd: 'open_folder', path: folderPath }));
        }
      },
    });
  };

  btnDownloadCode?.addEventListener('click', () => {
    const txt = getActiveCodeText();
    if (!txt) return;
    const extMap = { c: 'c', python: 'py', pseudocode: 'txt', javascript: 'js' };
    const ext = extMap[activeCodeLang] || 'txt';
    const fname = `${sanitizeFilename(state.title)}.${ext}`;
    if (window.ipc && typeof window.ipc.postMessage === 'function') {
      window.ipc.postMessage(JSON.stringify({
        cmd: 'save_project_file',
        project: state.title || 'Progetto',
        subfolder: 'codice',
        filename: fname,
        content: txt,
      }));
      return;
    }
    const blob = new Blob([txt], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fname;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast(`Scaricato nella cartella Download: ${fname}`);
  });

  // =========================================================================
  // IDEA 3: IMPORT CODE (C / PYTHON) -> FLOWCHART
  // =========================================================================
  const SAMPLE_C_CODE = `#include <stdio.h>\n\nint main(void) {\n    int n, i, somma = 0, x;\n    scanf("%d", &n);\n    for (i = 0; i < n; i++) {\n        scanf("%d", &x);\n        if (x > 0) {\n            somma = somma + x;\n        }\n    }\n    printf("Somma positivi: %d\\n", somma);\n    return 0;\n}`;
  const SAMPLE_PY_CODE = `n = int(input())\nsomma = 0\nfor i in range(n):\n    x = int(input())\n    if x % 2 == 0:\n        somma = somma + x\nprint("Somma pari:", somma)`;

  function openImportCodeModal() {
    if (!importCodeModal) return;
    if (window.FlowSettings?.isSchoolBlocked?.('import')) {
      showToast('Importazione codice disattivata dalla Modalità Scuola');
      return;
    }
    if (guardReadOnly()) return;
    showEditorView();
    if (importCodeError) importCodeError.classList.add('hidden');
    importCodeModal.classList.remove('hidden');
    setTimeout(() => importCodeInput?.focus(), 0);
  }

  btnImportCode?.addEventListener('click', openImportCodeModal);
  btnCloseImportCode?.addEventListener('click', () => importCodeModal?.classList.add('hidden'));
  importCodeModal?.addEventListener('click', (e) => { if (e.target === importCodeModal) importCodeModal.classList.add('hidden'); });
  document.getElementById('btn-sample-c')?.addEventListener('click', () => {
    if (importCodeInput) importCodeInput.value = SAMPLE_C_CODE;
    if (importCodeLang) importCodeLang.value = 'c';
  });
  document.getElementById('btn-sample-py')?.addEventListener('click', () => {
    if (importCodeInput) importCodeInput.value = SAMPLE_PY_CODE;
    if (importCodeLang) importCodeLang.value = 'python';
  });

  btnRunImportCode?.addEventListener('click', () => {
    if (window.FlowSettings?.isSchoolBlocked?.('import') || guardReadOnly()) return;
    const src = importCodeInput?.value || '';
    const lang = importCodeLang?.value || 'auto';
    const res = window.FlowCodegen.importFromCode(src, lang, 'Flowchart da codice');
    if (!res.ok) {
      if (importCodeError) {
        importCodeError.textContent = res.error;
        importCodeError.classList.remove('hidden');
      }
      return;
    }
    importCodeModal?.classList.add('hidden');
    stopSimulator(true);
    loadDocumentObject(res.doc, true);
    state.codeMode = 'auto';
    state.nodes.forEach((n) => autoResizeNodeForText(n));
    activeCodeLang = res.lang === 'python' ? 'python' : (res.lang === 'javascript' ? 'javascript' : 'c');
    codePaneTabs?.querySelectorAll('.code-tab').forEach((t) => t.classList.toggle('active', t.dataset.lang === activeCodeLang));
    setCodePaneOpen(true);
    autoLayoutFlowchart();
    requestAnimationFrame(() => zoomToFit());
    showToast(`Codice ${res.lang.toUpperCase()} convertito in flowchart!`);
  });

  // =========================================================================
  // AUTO-LAYOUT (Hierarchical Layered Flowchart Arranger)
  // =========================================================================
  function autoLayoutFlowchart() {
    closeInlineEditor(true);
    const flowNodes = state.nodes.filter((n) => n.type !== 'vartable' && n.type !== 'prompt' && n.type !== 'note');
    const varTables = state.nodes.filter((n) => n.type === 'vartable');
    const auxNotes = state.nodes.filter((n) => n.type === 'prompt' || n.type === 'note');
    if (flowNodes.length === 0) {
      showToast('Nessun blocco da riordinare');
      return;
    }

    const flowIds = new Set(flowNodes.map((n) => n.id));
    const adj = new Map();
    const inDeg = new Map();
    flowNodes.forEach((n) => { adj.set(n.id, []); inDeg.set(n.id, 0); });

    // Ignore explicit return edges and upward back-edges when building DAG layers
    const dagEdges = [];
    for (const e of state.edges) {
      if (!flowIds.has(e.from) || !flowIds.has(e.to) || e.from === e.to) continue;
      if (e.isReturn) continue;
      const toNode = getNode(e.to);
      if (toNode && (toNode.type === 'for' || toNode.type === 'while_block' || toNode.type === 'dowhile_block') && e.toPort === 'left') {
        continue;
      }
      dagEdges.push(e);
    }

    // Break any remaining cycles via DFS from INIZIO / roots
    const startNode = flowNodes.find((n) => (n.type === 'oval' || n.type === 'rounded') && /^(inizio|start)$/i.test((n.text || '').trim())) || flowNodes[0];
    const visited = new Set();
    const onStack = new Set();
    const safeEdges = [];
    const rawOut = new Map();
    flowNodes.forEach((n) => rawOut.set(n.id, []));
    dagEdges.forEach((e) => rawOut.get(e.from).push(e));

    function dfsBreakCycles(u) {
      visited.add(u);
      onStack.add(u);
      for (const e of rawOut.get(u) || []) {
        if (onStack.has(e.to)) continue; // back-edge -> skip
        safeEdges.push(e);
        if (!visited.has(e.to)) dfsBreakCycles(e.to);
      }
      onStack.delete(u);
    }

    if (startNode) dfsBreakCycles(startNode.id);
    for (const n of flowNodes) {
      if (!visited.has(n.id)) dfsBreakCycles(n.id);
    }

    safeEdges.forEach((e) => {
      adj.get(e.from).push(e);
      inDeg.set(e.to, (inDeg.get(e.to) || 0) + 1);
    });

    // Assign longest-path layer (row) and ideal horizontal column
    const layer = new Map();
    const colPref = new Map();
    const queue = [];
    if (startNode && inDeg.get(startNode.id) === 0) {
      queue.push(startNode.id);
      layer.set(startNode.id, 0);
      colPref.set(startNode.id, 0);
    }
    for (const n of flowNodes) {
      if (inDeg.get(n.id) === 0 && !layer.has(n.id)) {
        queue.push(n.id);
        layer.set(n.id, 0);
        colPref.set(n.id, queue.length - 1);
      }
    }
    if (queue.length === 0) {
      queue.push(startNode.id);
      layer.set(startNode.id, 0);
      colPref.set(startNode.id, 0);
    }

    const parentCols = new Map();
    flowNodes.forEach((n) => parentCols.set(n.id, []));

    const remainingIn = new Map(inDeg);
    const topoOrder = [];
    while (queue.length > 0) {
      const u = queue.shift();
      topoOrder.push(u);
      const uLayer = layer.get(u) || 0;
      const uNode = getNode(u);
      const pCols = parentCols.get(u);
      if (pCols && pCols.length > 0) {
        const avg = pCols.reduce((a, b) => a + b, 0) / pCols.length;
        colPref.set(u, avg);
      }
      const uCol = colPref.get(u) || 0;

      for (const e of adj.get(u) || []) {
        const v = e.to;
        const nextL = Math.max(layer.get(v) || 0, uLayer + 1);
        layer.set(v, nextL);

        let childCol = uCol;
        if (uNode && uNode.type === 'diamond') {
          if (e.fromPort === 'right') childCol = uCol + 1.05;
          else if (e.fromPort === 'left') childCol = uCol - 1.05;
        } else if (uNode && (uNode.type === 'for' || uNode.type === 'while_block' || uNode.type === 'dowhile_block')) {
          if (e.fromPort === 'right') childCol = uCol + 1.45;
        }
        parentCols.get(v).push(childCol);

        const deg = (remainingIn.get(v) || 1) - 1;
        remainingIn.set(v, deg);
        if (deg <= 0) queue.push(v);
      }
    }

    // Any unplaced nodes
    let maxLayer = 0;
    for (const lv of layer.values()) maxLayer = Math.max(maxLayer, lv);
    for (const n of flowNodes) {
      if (!layer.has(n.id)) {
        layer.set(n.id, ++maxLayer);
        colPref.set(n.id, 0);
      }
    }

    // Group by layer and compute Y coordinates
    const byLayer = new Map();
    for (const n of flowNodes) {
      const lv = layer.get(n.id);
      if (!byLayer.has(lv)) byLayer.set(lv, []);
      byLayer.get(lv).push(n);
    }

    const sortedLayers = Array.from(byLayer.keys()).sort((a, b) => a - b);
    const colSpacing = 240;
    const baseCenterX = 560;
    let curY = 40;

    for (const lv of sortedLayers) {
      const rowNodes = byLayer.get(lv);
      rowNodes.sort((a, b) => (colPref.get(a.id) || 0) - (colPref.get(b.id) || 0));

      const maxH = Math.max(...rowNodes.map((n) => n.height));
      // Place at preferred X then resolve horizontal overlaps cleanly
      const desired = rowNodes.map((n) => ({
        node: n,
        cx: baseCenterX + (colPref.get(n.id) || 0) * colSpacing,
      }));
      for (let i = 1; i < desired.length; i++) {
        const prev = desired[i - 1];
        const cur = desired[i];
        const minGap = prev.node.width / 2 + cur.node.width / 2 + 56;
        if (cur.cx - prev.cx < minGap) {
          cur.cx = prev.cx + minGap;
        }
      }
      // Re-center row if shifted while keeping single-node spines aligned by CENTER X
      for (const item of desired) {
        const n = item.node;
        const yOff = Math.round((maxH - n.height) / 2);
        n.x = n.type === 'junction' ? Math.round(item.cx - n.width / 2) : Math.round(snap(item.cx) - n.width / 2);
        n.y = n.type === 'junction' ? Math.round(curY + yOff) : snap(curY + yOff);
      }

      curY += maxH + (rowNodes.every((n) => n.type === 'junction') ? 44 : 52);
    }

    // Dock variable tables cleanly to the left of the arranged flowchart
    const minFlowX = Math.min(...flowNodes.map((n) => n.x));
    const maxFlowX = Math.max(...flowNodes.map((n) => n.x + n.width));
    let vtY = 40;
    for (const vt of varTables) {
      vt.x = snap(minFlowX - vt.width - 72);
      vt.y = snap(vtY);
      vtY += vt.height + 28;
    }

    // Dock prompt / notes neatly to the right
    let noteY = 40;
    for (const nt of auxNotes) {
      nt.x = snap(maxFlowX + 72);
      nt.y = snap(noteY);
      noteY += nt.height + 24;
    }

    // Clear stale manual waypoints so orthogonal router generates crisp fresh paths
    state.edges.forEach((e) => { e.waypoints = null; });

    pushHistory();
    render();
    zoomToFit();
    if (window.FlowSettings) window.FlowSettings.feedback('save');
    showToast('Flowchart riordinato automaticamente');
  }

  btnAutoLayout?.addEventListener('click', autoLayoutFlowchart);

  // =========================================================================
  // LIVE FLOWCHART SIMULATOR & STEP-BY-STEP DEBUGGER
  // =========================================================================
  const simPanel = document.getElementById('sim-panel');
  const simStatusBadge = document.getElementById('sim-status-badge');
  const simStepsLabel = document.getElementById('sim-steps-label');
  const simBtnPlay = document.getElementById('sim-btn-play');
  const simBtnPause = document.getElementById('sim-btn-pause');
  const simBtnStep = document.getElementById('sim-btn-step');
  const simBtnReset = document.getElementById('sim-btn-reset');
  const simSpeed = document.getElementById('sim-speed');
  const simErrorBar = document.getElementById('sim-error-bar');
  const simInputBar = document.getElementById('sim-input-bar');
  const simInputLabel = document.getElementById('sim-input-label');
  const simInputField = document.getElementById('sim-input-field');
  const simConsole = document.getElementById('sim-console');
  const simWatch = document.getElementById('sim-watch');
  const btnCloseSim = document.getElementById('btn-close-sim');

  let simSession = null;
  let simTimer = null;
  let simAutoRunning = false;
  let simFlashTimer = null;

  function getSimDelayMs() {
    const v = Number(simSpeed?.value || 6);
    // 1 -> 1100ms (slow teaching pace), 10 -> 60ms (fast)
    return Math.round(1220 - v * 116);
  }

  function clearSimTimer() {
    if (simTimer) {
      clearTimeout(simTimer);
      simTimer = null;
    }
  }

  function panToNodeIfOffscreen(nodeId) {
    const n = getNode(nodeId);
    if (!n) return;
    const rect = svg.getBoundingClientRect();
    const sx1 = n.x * state.zoom + state.panX;
    const sy1 = n.y * state.zoom + state.panY;
    const sx2 = (n.x + n.width) * state.zoom + state.panX;
    const sy2 = (n.y + n.height) * state.zoom + state.panY;
    const margin = 70;
    const simOverlapBottom = (simPanel && !simPanel.classList.contains('hidden')) ? 260 : 80;
    if (sx1 < margin || sx2 > rect.width - margin || sy1 < margin || sy2 > rect.height - simOverlapBottom) {
      state.panX = rect.width / 2 - (n.x + n.width / 2) * state.zoom;
      state.panY = (rect.height - simOverlapBottom) / 2 - (n.y + n.height / 2) * state.zoom;
      updateViewportTransform();
    }
  }

  function renderSimUI(st) {
    if (!simPanel) return;
    const badgeMap = {
      ready: ['Pronto', 'ready'],
      running: ['In esecuzione', 'running'],
      'waiting-input': ['Attesa Input', 'waiting'],
      finished: ['Terminato', 'finished'],
      error: ['Errore', 'error'],
    };
    const [lbl, cls] = badgeMap[st.status] || ['Pronto', 'ready'];
    if (simStatusBadge) {
      simStatusBadge.textContent = lbl;
      simStatusBadge.className = `sim-badge ${cls}`;
    }
    if (simStepsLabel) {
      simStepsLabel.textContent = `${st.stepsExecuted} ${st.stepsExecuted === 1 ? 'passo' : 'passi'}`;
    }

    const doneOrErr = st.status === 'finished' || st.status === 'error';
    if (simBtnPlay) simBtnPlay.disabled = simAutoRunning || doneOrErr || st.status === 'waiting-input';
    if (simBtnPause) simBtnPause.disabled = !simAutoRunning;
    if (simBtnStep) simBtnStep.disabled = simAutoRunning || doneOrErr || st.status === 'waiting-input';

    if (simErrorBar) {
      if (st.inputError || (st.status === 'error' && st.errorMsg)) {
        simErrorBar.textContent = st.inputError || st.errorMsg;
        simErrorBar.classList.remove('hidden');
      } else {
        simErrorBar.classList.add('hidden');
      }
    }

    if (simInputBar) {
      if (st.status === 'waiting-input' && st.pendingInput) {
        simInputBar.classList.remove('hidden');
        if (simInputLabel) {
          simInputLabel.textContent = `Inserisci ${st.pendingInput.target}:`;
        }
        if (simInputField && document.activeElement !== simInputField) {
          simInputField.value = '';
          setTimeout(() => simInputField.focus(), 0);
        }
      } else {
        simInputBar.classList.add('hidden');
      }
    }

    // Console log
    if (simConsole) {
      simConsole.innerHTML = '';
      if (st.consoleLog.length === 0) {
        const empty = document.createElement('div');
        empty.className = 'sim-log-sys';
        empty.textContent = 'Premi ▶ Esegui o ⏭ Passo per avviare...';
        simConsole.appendChild(empty);
      } else {
        for (const entry of st.consoleLog) {
          const line = document.createElement('div');
          line.className = `sim-log-${entry.kind}`;
          line.textContent = entry.text;
          simConsole.appendChild(line);
        }
        simConsole.scrollTop = simConsole.scrollHeight;
      }
    }

    // Watch Variables Table
    if (simWatch) {
      simWatch.innerHTML = '';
      if (st.watch.length === 0) {
        const empty = document.createElement('div');
        empty.className = 'sim-log-sys';
        empty.textContent = 'Nessuna variabile dichiarata.';
        simWatch.appendChild(empty);
      } else {
        const tbl = document.createElement('table');
        tbl.className = 'sim-watch-table';
        tbl.innerHTML = '<thead><tr><th>Variabile</th><th>Tipo</th><th>Valore</th></tr></thead>';
        const tb = document.createElement('tbody');
        for (const item of st.watch) {
          const tr = document.createElement('tr');
          if (item.changed) tr.className = 'watch-changed';
          const tdN = document.createElement('td');
          tdN.textContent = item.name;
          if (item.isConst) {
            const cTag = document.createElement('span');
            cTag.className = 'watch-type';
            cTag.textContent = ' cost.';
            tdN.appendChild(cTag);
          }
          const tdT = document.createElement('td');
          tdT.className = 'watch-type';
          tdT.textContent = item.isArray ? `${item.type}[]` : item.type;
          const tdV = document.createElement('td');
          tdV.className = 'watch-val';
          if (item.isArray && item.initialized && typeof item.value === 'string' && item.value.trim().startsWith('[')) {
            const rawStr = item.value.trim();
            if (rawStr.startsWith('[[')) {
              // 2D Matrix visual grid
              const grid = document.createElement('div');
              grid.className = 'watch-mat-grid';
              const rowMatches = rawStr.slice(1, -1).match(/\[[^\]]*\]/g) || [];
              rowMatches.slice(0, 8).forEach((rStr) => {
                const rowEl = document.createElement('div');
                rowEl.className = 'watch-mat-row';
                rStr.slice(1, -1).split(',').map((s) => s.trim()).filter((s) => s !== '').slice(0, 8).forEach((val) => {
                  const cell = document.createElement('span');
                  cell.className = 'watch-mat-cell';
                  cell.textContent = val;
                  rowEl.appendChild(cell);
                });
                grid.appendChild(rowEl);
              });
              tdV.appendChild(grid);
            } else {
              // 1D Vector indexed strip
              const strip = document.createElement('div');
              strip.className = 'watch-arr-strip';
              const cells = rawStr.slice(1, -1).split(',').map((s) => s.trim()).filter((s) => s !== '');
              cells.slice(0, 16).forEach((val, idx) => {
                const cell = document.createElement('span');
                cell.className = 'watch-arr-cell';
                cell.innerHTML = `<small>${idx}</small><b></b>`;
                cell.querySelector('b').textContent = val;
                strip.appendChild(cell);
              });
              if (cells.length > 16) {
                const more = document.createElement('span');
                more.className = 'watch-arr-more';
                more.textContent = `+${cells.length - 16}`;
                strip.appendChild(more);
              }
              tdV.appendChild(strip);
            }
          } else {
            tdV.textContent = item.initialized ? item.value : '—';
          }
          tr.appendChild(tdN);
          tr.appendChild(tdT);
          tr.appendChild(tdV);
          tb.appendChild(tr);
        }
        tbl.appendChild(tb);
        simWatch.appendChild(tbl);
      }
    }

    // Highlight active executing node on canvas
    state.simActiveNodeId = st.status === 'finished' ? st.lastNodeId : (st.currentNodeId || st.lastNodeId);
    if (st.lastBranchResult) {
      state.simFlashNodeId = st.lastBranchResult.nodeId;
      state.simFlashType = st.lastBranchResult.result ? 'true' : 'false';
      clearTimeout(simFlashTimer);
      simFlashTimer = setTimeout(() => {
        state.simFlashNodeId = null;
        state.simFlashType = null;
        renderNodes();
      }, 450);
    }
    renderNodes();
    syncCodeLineHighlights();
    if (state.simActiveNodeId) panToNodeIfOffscreen(state.simActiveNodeId);
  }

  function inferVariableSpec(varName) {
    const escaped = varName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const reIdx = new RegExp(`\\b${escaped}\\s*\\[`, 'i');
    const reAssignStr = new RegExp(`\\b${escaped}\\s*(?:=|←)\\s*["']`, 'i');
    const reAssignBool = new RegExp(`\\b${escaped}\\s*(?:=|←)\\s*(?:true|false|vero|falso)\\b`, 'i');
    const reAssignFloat = new RegExp(`\\b${escaped}\\s*(?:=|←)\\s*[^;\\n]*(?:\\d+\\.\\d+|\\/)`, 'i');
    const reIdent = new RegExp(`\\b${escaped}\\b`, 'i');
    let isArray = false;
    let tipo = 'int';
    let inInput = false;
    let inOutput = false;
    for (const n of state.nodes) {
      const txt = String(n.text || '');
      if (!reIdent.test(txt)) continue;
      if (reIdx.test(txt)) isArray = true;
      if (n.type === 'input') inInput = true;
      if (n.type === 'output') inOutput = true;
      if (reAssignStr.test(txt)) tipo = 'string';
      else if (reAssignBool.test(txt) && tipo === 'int') tipo = 'bool';
      else if (reAssignFloat.test(txt) && tipo === 'int') tipo = 'float';
    }
    if (tipo === 'int' && /^(media|avg|perc|percent|prezzo|totale_euro|area|raggio|pi|peso|altezza|temp)/i.test(varName)) {
      tipo = 'float';
    }
    const iol = inInput && inOutput ? 'I/O' : (inInput ? 'I' : (inOutput ? 'O' : 'L'));
    return { nome: isArray ? `${varName}[10]` : varName, tipo, vc: 'V', iol };
  }

  function appendSmartErrorFixes(container, res, onAfterFix) {
    if (!container || !res || !res.error) return;
    if (window.FlowSettings?.isSchoolBlocked?.('autofix')) {
      if (res.nodeId && getNode(res.nodeId)) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'error-fix-btn secondary';
        b.textContent = 'Vai al blocco';
        b.addEventListener('click', () => focusAndSelectNode(res.nodeId));
        container.appendChild(b);
      }
      return;
    }
    const err = String(res.error);
    const wrap = document.createElement('span');
    wrap.className = 'error-fix-actions';

    const addBtn = (label, fn, secondary = false) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `error-fix-btn${secondary ? ' secondary' : ''}`;
      b.textContent = label;
      b.addEventListener('click', () => {
        if (!secondary && guardReadOnly()) return;
        fn();
      });
      wrap.appendChild(b);
    };

    const flowNodes = () => state.nodes.filter((n) => !['vartable', 'note', 'prompt', 'junction'].includes(n.type));
    const connectIfMissing = (fromId, toId) => {
      if (!fromId || !toId || fromId === toId) return;
      if (state.edges.some((e) => e.from === fromId && e.to === toId)) return;
      state.edges.push(createEdgeData(fromId, 'bottom', toId, 'top'));
    };

    const undeclMatch = err.match(/Variabile\s+"([^"]+)"\s+non dichiarata/i);
    if (undeclMatch) {
      const varName = undeclMatch[1];
      const spec = inferVariableSpec(varName);
      addBtn(`+ Dichiara "${spec.nome}" (${spec.tipo})`, () => {
        let vt = state.nodes.find((n) => n.type === 'vartable');
        if (!vt) vt = addNode('vartable', 120, 140);
        if (vt) {
          if (!Array.isArray(vt.rows)) vt.rows = [];
          const hasVar = vt.rows.some((r) => String(r.nome || r.name || '').trim().replace(/\[.*\]$/, '').toLowerCase() === varName.toLowerCase());
          if (!hasVar) {
            const emptyRow = vt.rows.find((r) => !String(r.nome || r.name || '').trim());
            if (emptyRow) {
              emptyRow.nome = spec.nome;
              emptyRow.tipo = spec.tipo;
              emptyRow.vc = spec.vc;
              emptyRow.iol = spec.iol;
            } else {
              vt.rows.push(spec);
            }
          }
          pushHistory();
          render();
          showToast(`Variabile "${spec.nome}" (${spec.tipo}) aggiunta`);
          if (onAfterFix) onAfterFix();
        }
      });
    } else if (/manca.*FINE|nessun.*FINE|blocco\s+FINE/i.test(err)) {
      addBtn('+ Aggiungi e collega FINE', () => {
        const nodes = flowNodes();
        const lowest = nodes.reduce((best, n) => (!best || (n.y + n.height) > (best.y + best.height) ? n : best), null);
        const targetX = lowest ? lowest.x + lowest.width / 2 : 460;
        const targetY = lowest ? lowest.y + lowest.height + 90 : 460;
        const fineNode = addNode('oval', targetX, targetY, 'FINE');
        if (fineNode) {
          const leaves = nodes.filter((n) => n.id !== fineNode.id && !state.edges.some((e) => e.from === n.id));
          leaves.forEach((leaf) => connectIfMissing(leaf.id, fineNode.id));
          pushHistory();
          render();
          zoomToFit();
          if (onAfterFix) onAfterFix();
        }
      });
    } else if (/manca.*INIZIO|nessun.*INIZIO|blocco\s+INIZIO/i.test(err)) {
      addBtn('+ Aggiungi e collega INIZIO', () => {
        const nodes = flowNodes();
        const highest = nodes.reduce((best, n) => (!best || n.y < best.y ? n : best), null);
        const targetX = highest ? highest.x + highest.width / 2 : 460;
        const targetY = highest ? Math.max(60, highest.y - 90) : 100;
        const startNode = addNode('oval', targetX, targetY, 'INIZIO');
        if (startNode) {
          if (highest && highest.id !== startNode.id) connectIfMissing(startNode.id, highest.id);
          pushHistory();
          render();
          zoomToFit();
          if (onAfterFix) onAfterFix();
        }
      });
    } else if (/Tabella Variabili/i.test(err)) {
      addBtn('+ Crea Tabella Variabili', () => {
        addNode('vartable', 120, 140);
        if (onAfterFix) onAfterFix();
      });
    } else if (/usa\s*==|assegnamento.*condizione/i.test(err) && res.nodeId && getNode(res.nodeId)) {
      addBtn('Correggi in ==', () => {
        const nd = getNode(res.nodeId);
        if (nd) {
          nd.text = String(nd.text || '').replace(/(?<![=!<>])=(?!=)/g, '==');
          pushHistory();
          render();
          showToast('Condizione corretta con ==');
          if (onAfterFix) onAfterFix();
        }
      });
    } else if (/Input.*Output|parallelogramma/i.test(err) && res.nodeId && getNode(res.nodeId)) {
      addBtn("Imposta Input '", () => {
        const nd = getNode(res.nodeId);
        if (nd) { setNodeIoMode(nd, 'input'); if (onAfterFix) onAfterFix(); }
      });
      addBtn('Imposta Output °', () => {
        const nd = getNode(res.nodeId);
        if (nd) { setNodeIoMode(nd, 'output'); if (onAfterFix) onAfterFix(); }
      }, true);
    } else if (/vuoto/i.test(err) && res.nodeId && getNode(res.nodeId)) {
      addBtn('Scrivi testo', () => {
        focusAndSelectNode(res.nodeId);
        openInlineEditor(res.nodeId);
      });
    } else if (/non è collegato|nessuna freccia in uscita|non raggiunge FINE/i.test(err) && res.nodeId && getNode(res.nodeId)) {
      const nd = getNode(res.nodeId);
      const isStart = nd.type === 'oval' && /^inizio$/i.test(String(nd.text || '').trim());
      if (isStart) {
        addBtn('Collega al primo blocco', () => {
          const candidates = flowNodes().filter((n) => n.id !== nd.id && n.y >= nd.y);
          const next = candidates.sort((a, b) => a.y - b.y)[0];
          if (next) {
            connectIfMissing(nd.id, next.id);
            pushHistory();
            render();
            if (onAfterFix) onAfterFix();
          } else {
            focusAndSelectNode(nd.id);
          }
        });
      } else {
        addBtn('Collega a FINE', () => {
          let fineNode = state.nodes.find((n) => n.type === 'oval' && /^fine$/i.test(String(n.text || '').trim()));
          if (!fineNode) fineNode = addNode('oval', nd.x + nd.width / 2, nd.y + nd.height + 90, 'FINE');
          if (fineNode) {
            connectIfMissing(nd.id, fineNode.id);
            pushHistory();
            render();
            if (onAfterFix) onAfterFix();
          }
        });
      }
    }

    if (res.nodeId && getNode(res.nodeId)) {
      addBtn('Vai al blocco', () => focusAndSelectNode(res.nodeId), true);
    }

    if (wrap.childNodes.length > 0) container.appendChild(wrap);
  }

  function initSimSession() {
    clearSimTimer();
    simAutoRunning = false;
    closeInlineEditor(true);
    const decSep = (window.FlowSettings && window.FlowSettings.get().decimalSeparator) || '.';
    const res = window.FlowSimulator.createSession(serializeDocument(), { decimalSeparator: decSep });
    if (!res.ok) {
      simSession = null;
      state.errorNodeId = res.nodeId || null;
      state.simActiveNodeId = null;
      if (simErrorBar) {
        simErrorBar.innerHTML = '';
        const sp = document.createElement('span');
        sp.textContent = res.error;
        simErrorBar.appendChild(sp);
        appendSmartErrorFixes(simErrorBar, res, () => {
          initSimSession();
        });
        simErrorBar.classList.remove('hidden');
      }
      if (simStatusBadge) { simStatusBadge.textContent = 'Errore'; simStatusBadge.className = 'sim-badge error'; }
      if (simBtnPlay) simBtnPlay.disabled = true;
      if (simBtnPause) simBtnPause.disabled = true;
      if (simBtnStep) simBtnStep.disabled = true;
      if (simInputBar) simInputBar.classList.add('hidden');
      if (simConsole) {
        simConsole.innerHTML = '';
        const errDiv = document.createElement('div');
        errDiv.className = 'sim-log-err';
        errDiv.textContent = res.error;
        simConsole.appendChild(errDiv);
      }
      if (simWatch) simWatch.innerHTML = '';
      renderNodes();
      return false;
    }

    state.errorNodeId = null;
    simSession = res;
    renderSimUI(simSession.getState());
    return true;
  }

  function simScheduleNext() {
    clearSimTimer();
    if (!simAutoRunning || !simSession) return;
    simTimer = setTimeout(() => {
      if (!simAutoRunning || !simSession) return;
      const st = simSession.step();
      renderSimUI(st);
      if (st.status === 'running') {
        simScheduleNext();
      } else if (st.status === 'finished' || st.status === 'error') {
        simAutoRunning = false;
        renderSimUI(st);
      } else if (st.status === 'waiting-input') {
        clearSimTimer();
      }
    }, getSimDelayMs());
  }

  function simPlayAction() {
    if (!simSession || simSession.getState().status === 'finished' || simSession.getState().status === 'error') {
      if (!initSimSession()) return;
    }
    simAutoRunning = true;
    const st = simSession.step();
    renderSimUI(st);
    if (st.status === 'running') {
      simScheduleNext();
    } else if (st.status === 'finished' || st.status === 'error') {
      simAutoRunning = false;
      renderSimUI(st);
    }
  }

  function simPauseAction() {
    simAutoRunning = false;
    clearSimTimer();
    if (simSession) renderSimUI(simSession.getState());
  }

  function simStepAction() {
    if (!simSession || simSession.getState().status === 'finished' || simSession.getState().status === 'error') {
      if (!initSimSession()) return;
    }
    simAutoRunning = false;
    clearSimTimer();
    const st = simSession.step();
    renderSimUI(st);
  }

  function openSimulator(autoStart = false) {
    if (!simPanel) return;
    if (window.FlowSettings?.isSchoolBlocked?.('simulator')) {
      showToast('Simulatore disattivato dalla classe');
      return;
    }
    simPanel.classList.remove('hidden');
    canvasWrapper?.classList.add('sim-open');
    if (initSimSession() && autoStart) {
      simPlayAction();
    }
  }

  function stopSimulator(hidePanel = true) {
    simAutoRunning = false;
    clearSimTimer();
    clearTimeout(simFlashTimer);
    simSession = null;
    state.simActiveNodeId = null;
    state.simFlashNodeId = null;
    state.simFlashType = null;
    state.errorNodeId = null;
    if (hidePanel && simPanel) {
      simPanel.classList.add('hidden');
      canvasWrapper?.classList.remove('sim-open');
    }
    renderNodes();
  }

  btnSimulate?.addEventListener('click', () => openSimulator(false));
  btnCloseSim?.addEventListener('click', () => stopSimulator(true));
  document.getElementById('btn-expand-sim')?.addEventListener('click', (e) => {
    if (!simPanel) return;
    const expanded = simPanel.classList.toggle('sim-expanded');
    e.currentTarget.textContent = expanded ? '⤡' : '⤢';
    e.currentTarget.title = expanded ? 'Riduci simulatore' : 'Ingrandisci simulatore';
  });
  simBtnPlay?.addEventListener('click', simPlayAction);
  simBtnPause?.addEventListener('click', simPauseAction);
  simBtnStep?.addEventListener('click', simStepAction);
  simBtnReset?.addEventListener('click', () => initSimSession());
  simInputBar?.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!simSession || !simInputField) return;
    const st = simSession.submitInput(simInputField.value);
    renderSimUI(st);
    if (!st.inputError && simAutoRunning && st.status === 'running') {
      simScheduleNext();
    }
  });

  // =========================================================================
  // PHOTOMATH-STYLE PRESENTATION / STUDY MODE
  // =========================================================================
  const btnPresent = document.getElementById('btn-present');
  const presentHud = document.getElementById('present-hud');
  const presentDocTitle = document.getElementById('present-doc-title');
  const presentStepCounter = document.getElementById('present-step-counter');
  const presentStepCard = document.getElementById('present-step-card');
  const presentStepBadge = document.getElementById('present-step-badge');
  const presentStepExpr = document.getElementById('present-step-expr');
  const presentStepDesc = document.getElementById('present-step-desc');
  const presentInputForm = document.getElementById('present-input-form');
  const presentInputLabel = document.getElementById('present-input-label');
  const presentInputField = document.getElementById('present-input-field');
  const presentVarsDrawer = document.getElementById('present-vars-drawer');
  const presentVarsList = document.getElementById('present-vars-list');
  const presentCodeDrawer = document.getElementById('present-code-drawer');
  const presentCodeLines = document.getElementById('present-code-lines');
  const presentCodeTabs = document.getElementById('present-code-tabs');
  const presentOutputStrip = document.getElementById('present-output-strip');
  const presentOutputLines = document.getElementById('present-output-lines');
  const presentInkCanvas = document.getElementById('present-ink-canvas');
  const presentInkToolbar = document.getElementById('present-ink-toolbar');
  const presentInkColors = document.getElementById('present-ink-colors');
  const presentInkSizes = document.getElementById('present-ink-sizes');
  const presentInkEraser = document.getElementById('present-ink-eraser');
  const presentInkUndo = document.getElementById('present-ink-undo');
  const presentInkClear = document.getElementById('present-ink-clear');
  const presentBtnLaser = document.getElementById('present-btn-laser');
  const presentBtnCode = document.getElementById('present-btn-code');
  const presentBtnVars = document.getElementById('present-btn-vars');
  const presentBtnFit = document.getElementById('present-btn-fit');
  const presentBtnRestart = document.getElementById('present-btn-restart');
  const presentBtnExit = document.getElementById('present-btn-exit');
  const presentBtnPrev = document.getElementById('present-btn-prev');
  const presentBtnPlay = document.getElementById('present-btn-play');
  const presentBtnNext = document.getElementById('present-btn-next');

  const presentBtnSpeed = document.getElementById('present-btn-speed');
  const PRESENT_SPEED_KEY = 'flowdraw_present_speed_v1';
  const PRESENT_SPEED_ORDER = ['normal', 'fast', 'slow'];
  const PRESENT_SPEED_LABELS = { slow: '0.5x', normal: '1x', fast: '1.5x' };
  const PRESENT_SPEEDS = {
    slow:   { cam: 780, edge: 1050, auto: 3200 },
    normal: { cam: 520, edge: 680,  auto: 2200 },
    fast:   { cam: 320, edge: 380,  auto: 1300 },
  };
  let presentCodeLang = 'c';
  let presentCodeLineMap = new Map();
  let presentLaserActive = false;
  let presentSpeed = (() => {
    try {
      const s = localStorage.getItem(PRESENT_SPEED_KEY);
      return PRESENT_SPEEDS[s] ? s : 'normal';
    } catch (_) { return 'normal'; }
  })();

  let presentActive = false;
  let presentMode = 'structural'; // 'sim' | 'structural'
  let presentSim = null;
  let presentSteps = [];
  let presentIdx = -1;
  let presentAutoTimer = null;
  let presentCamRaf = null;
  let presentEdgeRaf = null;
  let presentSavedView = null;

  const NODE_TYPE_LABELS = {
    oval: 'Inizio / Fine',
    rect: 'Processo',
    input: 'Input',
    output: 'Output',
    parallelogram: 'Input / Output',
    diamond: 'Condizione',
    for: 'Ciclo For',
    while_block: 'Ciclo While',
    dowhile_block: 'Do-While',
    connector: 'Connettore',
    note: 'Nota',
  };

  function buildStructuralWalkOrder() {
    const flowNodes = state.nodes.filter((n) => n.type !== 'junction' && n.type !== 'vartable' && n.type !== 'prompt');
    if (flowNodes.length === 0) return [];
    const byId = new Map(state.nodes.map((n) => [n.id, n]));
    const outEdges = new Map();
    for (const e of state.edges) {
      if (!outEdges.has(e.from)) outEdges.set(e.from, []);
      outEdges.get(e.from).push(e);
    }

    const start = flowNodes.find((n) => (n.type === 'oval' || n.type === 'rounded') && /^(inizio|start)$/i.test((n.text || '').trim()))
      || [...flowNodes].sort((a, b) => a.y - b.y || a.x - b.x)[0];

    const order = [];
    const seen = new Set();
    const resolveRealTargets = (nid, guard = new Set()) => {
      if (guard.has(nid)) return [];
      guard.add(nid);
      const res = [];
      for (const e of outEdges.get(nid) || []) {
        const dst = byId.get(e.to);
        if (!dst) continue;
        if (dst.type === 'junction') res.push(...resolveRealTargets(dst.id, guard));
        else res.push(dst.id);
      }
      return res;
    };

    const queue = [start.id];
    while (queue.length > 0) {
      const id = queue.shift();
      if (seen.has(id)) continue;
      seen.add(id);
      order.push(id);
      for (const nxt of resolveRealTargets(id)) {
        if (!seen.has(nxt)) queue.push(nxt);
      }
    }
    for (const n of flowNodes) {
      if (!seen.has(n.id)) order.push(n.id);
    }
    return order;
  }

  const STD_FUNC_EXPLANATIONS = {
    srand: 'Imposta il "seme" iniziale del generatore di numeri casuali',
    time: 'Legge l\'orario attuale del computer (secondi dal 1970)',
    clock: 'Misura il tempo trascorso dall\'avvio del programma',
    difftime: 'Calcola la differenza in secondi tra due istanti di tempo',
    rand: 'Estrae un numero intero casuale',
    random: 'Genera un numero decimale casuale tra 0 e 1',
    randint: 'Estrae un numero intero casuale nell\'intervallo indicato',
    uniform: 'Genera un numero decimale casuale nell\'intervallo indicato',
    sqrt: 'Calcola la radice quadrata del numero',
    cbrt: 'Calcola la radice cubica del numero',
    pow: 'Eleva il primo numero alla potenza del secondo',
    abs: 'Calcola il valore assoluto (rende positivo il numero)',
    fabs: 'Calcola il valore assoluto di un numero decimale',
    labs: 'Calcola il valore assoluto di un numero intero lungo',
    sin: 'Calcola il seno dell\'angolo (in radianti)',
    cos: 'Calcola il coseno dell\'angolo (in radianti)',
    tan: 'Calcola la tangente dell\'angolo (in radianti)',
    asin: 'Calcola l\'arcoseno (angolo inverso del seno)',
    acos: 'Calcola l\'arcocoseno (angolo inverso del coseno)',
    atan: 'Calcola l\'arcotangente',
    atan2: 'Calcola l\'angolo corretto a partire dalle coordinate (y, x)',
    exp: 'Calcola l\'esponenziale naturale (e elevato al numero)',
    log: 'Calcola il logaritmo naturale (base e)',
    log10: 'Calcola il logaritmo in base 10',
    log2: 'Calcola il logaritmo in base 2',
    floor: 'Arrotonda il numero per difetto all\'intero inferiore',
    ceil: 'Arrotonda il numero per eccesso all\'intero superiore',
    round: 'Arrotonda il numero all\'intero più vicino',
    trunc: 'Elimina la parte decimale tenendo solo la parte intera',
    fmod: 'Calcola il resto della divisione tra numeri decimali',
    fmax: 'Sceglie il maggiore tra i numeri indicati',
    max: 'Sceglie il valore massimo',
    fmin: 'Sceglie il minore tra i numeri indicati',
    min: 'Sceglie il valore minimo',
    hypot: 'Calcola l\'ipotenusa (radice di x² + y²)',
    gcd: 'Calcola il Massimo Comune Divisore (MCD)',
    lcm: 'Calcola il Minimo Comune Multiplo (mcm)',
    factorial: 'Calcola il fattoriale (n!)',
    clamp: 'Limita il numero all\'interno di un intervallo minimo e massimo',
    strlen: 'Conta quanti caratteri ha la stringa di testo',
    len: 'Restituisce la lunghezza (numero di elementi o caratteri)',
    strcmp: 'Confronta due stringhe in ordine alfabetico (0 se sono uguali)',
    strncmp: 'Confronta i primi N caratteri di due stringhe',
    strcasecmp: 'Confronta due stringhe ignorando maiuscole e minuscole',
    strcpy: 'Copia una stringa dentro un\'altra',
    strcat: 'Unisce (concatena) una stringa alla fine di un\'altra',
    strchr: 'Cerca la prima posizione di un carattere nella stringa',
    strstr: 'Cerca una sottostringa all\'interno di un testo',
    toupper: 'Converte un carattere o testo in MAIUSCOLO',
    upper: 'Converte tutto il testo in MAIUSCOLO',
    tolower: 'Converte un carattere o testo in minuscolo',
    lower: 'Converte tutto il testo in minuscolo',
    strip: 'Rimuove gli spazi vuoti all\'inizio e alla fine del testo',
    trim: 'Rimuove gli spazi vuoti all\'inizio e alla fine del testo',
    isalpha: 'Controlla se il carattere è una lettera (A-Z, a-z)',
    isdigit: 'Controlla se il carattere è una cifra numerica (0-9)',
    isalnum: 'Controlla se il carattere è una lettera o una cifra',
    isspace: 'Controlla se il carattere è uno spazio bianco',
    isupper: 'Controlla se il carattere è una lettera MAIUSCOLA',
    islower: 'Controlla se il carattere è una lettera minuscola',
    atoi: 'Converte una stringa di testo in un numero intero',
    atof: 'Converte una stringa di testo in un numero decimale',
    parseint: 'Converte un testo in un numero intero',
    parsefloat: 'Converte un testo in un numero decimale',
    chr: 'Restituisce il carattere corrispondente a un codice numerico ASCII/Unicode',
    ord: 'Restituisce il codice numerico ASCII/Unicode del carattere',
    sum: 'Somma tutti i valori indicati',
    bin: 'Converte il numero in formato binario (base 2)',
    hex: 'Converte il numero in formato esadecimale (base 16)',
    oct: 'Converte il numero in formato ottale (base 8)',
    assert: 'Verifica che la condizione sia vera, altrimenti blocca per errore',
    atexit: 'Registra una funzione da eseguire automaticamente alla chiusura del programma',
    at_quick_exit: 'Registra una funzione da eseguire alla chiusura rapida del programma',
    quick_exit: 'Termina subito il programma in modo rapido',
    malloc: 'Alloca (riserva) un blocco di memoria dinamica nella RAM',
    calloc: 'Alloca memoria dinamica per un array azzerando tutti i valori',
    realloc: 'Ridimensiona un blocco di memoria già allocato',
    free: 'Libera la memoria dinamica precedentemente allocata',
    fopen: 'Apre un file su disco per leggerlo o scriverci dentro',
    fclose: 'Chiude il file aperto e salva le modifiche su disco',
    fwrite: 'Scrive dati binari o testo dentro il file aperto',
    fread: 'Legge dati dal file aperto',
    fgets: 'Legge una riga di testo dal file o dalla tastiera',
    fgetc: 'Legge un singolo carattere dal file',
    ungetc: 'Rimette un carattere indietro nel flusso del file',
    setvbuf: 'Configura il buffer (memoria temporanea) del file',
    fgetpos: 'Salva la posizione corrente di lettura/scrittura nel file',
    fsetpos: 'Riporta il cursore di lettura/scrittura alla posizione salvata',
    clearerr: 'Azzera eventuali errori di lettura/scrittura del file',
    remove: 'Elimina il file indicato dal disco',
    signal: 'Collega un gestore personalizzato a un segnale di sistema (es. SIGINT)',
    raise: 'Invia un segnale di sistema al programma stesso',
    setjmp: 'Salva un punto di ritorno nello stato del programma',
    longjmp: 'Salta indietro al punto salvato con setjmp()',
    setlocale: 'Imposta la lingua/formato locale del programma (es. virgole e date)',
    localeconv: 'Legge le regole di formattazione numerica della lingua attiva',
    strtok: 'Spezza una stringa in pezzi (token) usando un separatore',
    strpbrk: 'Cerca il primo carattere della stringa che appartiene a un insieme',
    strcspn: 'Conta quanti caratteri iniziali non contengono i caratteri vietati',
    strerror: 'Trasforma un codice di errore numerico in un messaggio leggibile',
    getenv: 'Legge il valore di una variabile d\'ambiente del sistema (es. PATH)',
    qsort: 'Ordina velocemente un array con l\'algoritmo Quicksort',
    bsearch: 'Cerca un elemento in un array ordinato con la ricerca binaria',
    modf: 'Separa un numero decimale in parte intera e parte frazionaria',
    copysign: 'Copia il segno (+ o -) del secondo numero sul primo',
    fdim: 'Calcola la differenza positiva tra due numeri (0 se negativa)',
    imaxabs: 'Calcola il valore assoluto di un intero di dimensione massima',
    imaxdiv: 'Calcola quoziente e resto di una divisione tra interi',
    llround: 'Arrotonda il numero decimale all\'intero lungo più vicino',
    strtod: 'Converte una stringa di testo in un numero decimale (double)',
    strtol: 'Converte una stringa di testo in un numero intero (long)',
    puts: 'Stampa una stringa di testo a schermo andando a capo',
    putchar: 'Stampa un singolo carattere a schermo',
    vsnprintf: 'Formatta una stringa di testo in modo sicuro con limite di lunghezza',
    counter: 'Conta automaticamente quante volte appare ogni elemento',
    defaultdict: 'Crea un dizionario che inizializza da solo i valori mancanti',
    groupby: 'Raggruppa elementi consecutivi uguali',
    combinations: 'Genera tutte le combinazioni possibili di elementi',
    reduce: 'Riduce una lista a un singolo valore combinando gli elementi',
    sample: 'Estrae casualmente alcuni elementi senza ripetizioni',
    findall: 'Trova tutte le corrispondenze di un pattern (regex) nel testo',
    sub: 'Sostituisce nel testo tutto ciò che corrisponde al pattern',
    dumps: 'Converte i dati in una stringa JSON',
    loads: 'Converte una stringa JSON in dati utilizzabili',
    write_text: 'Scrive del testo dentro un file',
    read_text: 'Legge tutto il contenuto testuale di un file',
    map: 'Trasforma ogni elemento di una lista applicando una funzione',
    filter: 'Filtra la lista tenendo solo gli elementi che rispettano la condizione',
    flatmap: 'Trasforma ogni elemento e appiattisce le liste risultanti in una sola',
    reduceright: 'Combina gli elementi della lista da destra verso sinistra',
    some: 'Controlla se almeno un elemento rispetta la condizione',
    every: 'Controlla se tutti gli elementi rispettano la condizione',
    startswith: 'Controlla se il testo inizia con i caratteri indicati',
    replaceall: 'Sostituisce tutte le occorrenze di un testo con un altro',
    padstart: 'Aggiunge caratteri all\'inizio del testo fino a raggiungere la lunghezza voluta',
    freeze: 'Blocca l\'oggetto impedendo modifiche future',
    assign: 'Copia le proprietà da un oggetto a un altro',
    entries: 'Trasforma un oggetto in una lista di coppie [chiave, valore]',
    encodeuricomponent: 'Codifica il testo in formato sicuro per essere inserito in un URL',
    decodeuricomponent: 'Decodifica un testo codificato per URL tornando al testo originale',
    stringify: 'Converte un oggetto o array in testo JSON',
    allsettled: 'Attende il completamento di tutte le operazioni asincrone (Promise)',
    table: 'Stampa i dati formattati in una tabella',
  };

  function explainStdFunctionsInExpr(expr, changedVar = null) {
    const raw = String(expr || '').trim();
    if (!raw) return '';

    // Rich pattern 1: srand(time(NULL))
    if (/\bsrand\s*\(\s*time\s*\(/i.test(raw)) {
      return 'Inizializza il generatore di numeri casuali usando l\'orario attuale (time), così i numeri estratti saranno diversi a ogni avvio.';
    }
    // Rich pattern 2: (rand() % N) + M  or  rand() % N + M
    const randRange = raw.match(/\brand\s*\(\s*\)\s*%\s*(\d+)\s*\)?\s*\+\s*(\d+)/i);
    if (randRange) {
      const span = Number(randRange[1]);
      const base = Number(randRange[2]);
      const hi = base + span - 1;
      const tail = changedVar ? ` → ${changedVar.name} = ${changedVar.value}` : '';
      return `Estrae un numero casuale compreso tra ${base} e ${hi} usando rand()${tail}.`;
    }
    // Rich pattern 3: rand() % N
    const randMod = raw.match(/\brand\s*\(\s*\)\s*%\s*(\d+)/i);
    if (randMod) {
      const hi = Number(randMod[1]) - 1;
      const tail = changedVar ? ` → ${changedVar.name} = ${changedVar.value}` : '';
      return `Estrae un numero casuale compreso tra 0 e ${hi} usando rand()${tail}.`;
    }

    // General lookup of standard library functions used in the expression
    const found = [];
    const seen = new Set();
    const re = /\b([A-Za-z_][A-Za-z0-9_]*)\s*\(/g;
    let m;
    while ((m = re.exec(raw)) !== null) {
      const fn = m[1].toLowerCase();
      if (STD_FUNC_EXPLANATIONS[fn] && !seen.has(fn)) {
        seen.add(fn);
        found.push(`${m[1]}(): ${STD_FUNC_EXPLANATIONS[fn]}`);
      }
    }
    if (found.length > 0) {
      const summary = found.slice(0, 2).join('; ');
      return changedVar ? `${summary} → ${changedVar.name} = ${changedVar.value}.` : `${summary}.`;
    }
    return '';
  }

  function describeNodeStep(node, simSnapshot) {
    if (!node) return { badge: 'Passo', expr: '', desc: '' };
    const txt = (node.text || '').trim();
    const isStart = (node.type === 'oval' || node.type === 'rounded') && /^(inizio|start)$/i.test(txt);
    const isEnd = (node.type === 'oval' || node.type === 'rounded') && /^(fine|end)$/i.test(txt);
    let badge = isStart ? 'Inizio' : (isEnd ? 'Fine' : (NODE_TYPE_LABELS[node.type] || 'Blocco'));
    let desc = '';

    if (simSnapshot && simSnapshot.lastLog) {
      desc = simSnapshot.lastLog;
    } else if (isStart) {
      desc = 'Avvio dell\'algoritmo.';
    } else if (isEnd) {
      desc = 'Termine dell\'esecuzione.';
    } else if (node.type === 'input' || node.type === 'parallelogram') {
      desc = txt ? `Acquisisce in ingresso: ${txt}` : 'Acquisisce un dato in ingresso.';
    } else if (node.type === 'output') {
      desc = txt ? `Mostra in uscita: ${txt}` : 'Mostra il risultato in uscita.';
    } else if (node.type === 'diamond') {
      desc = txt ? `Valuta la condizione: ${txt}` : 'Valuta una condizione Vero / Falso.';
    } else if (node.type === 'for') {
      desc = txt ? `Ripete il ciclo: ${txt}` : 'Esegue un ciclo controllato.';
    } else {
      const fnHelp = explainStdFunctionsInExpr(txt);
      desc = fnHelp || (txt ? `Esegue l'operazione: ${txt}` : 'Esegue un passaggio elaborativo.');
    }
    return { badge, expr: txt, desc };
  }

  function computeCameraTargetForNode(node) {
    const rect = svg.getBoundingClientRect();
    const codeOffset = (presentCodeDrawer && !presentCodeDrawer.classList.contains('hidden')) ? (presentCodeDrawer.offsetWidth / 2) : 0;
    const availW = Math.max(320, rect.width - codeOffset * 2);
    const targetZoom = clamp(Math.min((availW * 0.42) / Math.max(node.width, 160), (rect.height * 0.34) / Math.max(node.height, 90)), 0.92, 1.42);
    const centerX = (rect.width - codeOffset * 2) / 2;
    const centerY = rect.height * 0.4;
    const targetPanX = centerX - (node.x + node.width / 2) * targetZoom;
    const targetPanY = centerY - (node.y + node.height / 2) * targetZoom;
    return { targetZoom, targetPanX, targetPanY, centerX, centerY };
  }

  function glideCameraToNode(nodeId) {
    const node = getNode(nodeId);
    if (!node) return;
    if (presentCamRaf) cancelAnimationFrame(presentCamRaf);

    const { targetZoom, targetPanX, targetPanY } = computeCameraTargetForNode(node);

    const startZoom = state.zoom;
    const startPanX = state.panX;
    const startPanY = state.panY;
    const t0 = performance.now();
    const dur = (PRESENT_SPEEDS[presentSpeed] || PRESENT_SPEEDS.normal).cam;

    const tick = (now) => {
      const p = Math.min(1, (now - t0) / dur);
      const ease = 1 - Math.pow(1 - p, 3);
      state.zoom = startZoom + (targetZoom - startZoom) * ease;
      state.panX = startPanX + (targetPanX - startPanX) * ease;
      state.panY = startPanY + (targetPanY - startPanY) * ease;
      updateViewportTransformFast();
      if (p < 1 && presentActive) {
        presentCamRaf = requestAnimationFrame(tick);
      } else {
        presentCamRaf = null;
        updateViewportTransform();
      }
    };
    presentCamRaf = requestAnimationFrame(tick);
  }

  function findConnectingEdgeIds(fromId, toId) {
    if (!fromId || !toId) return [];
    const direct = state.edges.find((e) => e.from === fromId && e.to === toId);
    if (direct) return [direct.id];
    // Search through up to 3 intermediate junction nodes
    const q = [[fromId, []]];
    const seen = new Set([fromId]);
    while (q.length > 0) {
      const [cur, path] = q.shift();
      if (path.length >= 4) continue;
      for (const e of state.edges) {
        if (e.from !== cur) continue;
        const nextPath = [...path, e.id];
        if (e.to === toId) return nextPath;
        const dst = getNode(e.to);
        if (dst && dst.type === 'junction' && !seen.has(dst.id)) {
          seen.add(dst.id);
          q.push([dst.id, nextPath]);
        }
      }
    }
    return [];
  }

  function clearPresentFlowOverlay() {
    overlayLayer.querySelectorAll('.present-flow-halo, .present-flow-trail, .present-flow-orb-halo, .present-flow-orb').forEach((el) => el.remove());
  }

  function animateFlowEdge(fromId, toId, onArrive) {
    if (presentEdgeRaf) cancelAnimationFrame(presentEdgeRaf);
    clearPresentFlowOverlay();

    const edgeIds = findConnectingEdgeIds(fromId, toId);
    if (edgeIds.length === 0) {
      glideCameraToNode(toId);
      if (typeof onArrive === 'function') onArrive(true);
      return;
    }

    const paths = [];
    for (const eid of edgeIds) {
      const srcPath = edgesLayer.querySelector(`.edge-group[data-edge-id="${eid}"] .edge-path`);
      if (!srcPath) continue;
      const d = srcPath.getAttribute('d');
      if (!d) continue;
      const halo = createSvgEl('path', { class: 'present-flow-halo', d });
      const trail = createSvgEl('path', { class: 'present-flow-trail', d });
      overlayLayer.appendChild(halo);
      overlayLayer.appendChild(trail);
      const len = trail.getTotalLength ? trail.getTotalLength() : 0;
      if (len > 0) {
        halo.style.strokeDasharray = `${len}`;
        halo.style.strokeDashoffset = `${len}`;
        trail.style.strokeDasharray = `${len}`;
        trail.style.strokeDashoffset = `${len}`;
        paths.push({ halo, trail, len });
      }
    }
    if (paths.length === 0) {
      glideCameraToNode(toId);
      if (typeof onArrive === 'function') onArrive(true);
      return;
    }

    const totalLen = paths.reduce((acc, p) => acc + p.len, 0);
    const orbHalo = createSvgEl('circle', { class: 'present-flow-orb-halo', r: 12.5, cx: 0, cy: 0 });
    const orb = createSvgEl('circle', { class: 'present-flow-orb', r: 6, cx: 0, cy: 0 });
    overlayLayer.appendChild(orbHalo);
    overlayLayer.appendChild(orb);

    if (presentCamRaf) { cancelAnimationFrame(presentCamRaf); presentCamRaf = null; }
    const dstNode = getNode(toId);
    const camTarget = dstNode ? computeCameraTargetForNode(dstNode) : null;
    const startZoom = state.zoom;
    const startPanX = state.panX;
    const startPanY = state.panY;

    const t0 = performance.now();
    const dur = (PRESENT_SPEEDS[presentSpeed] || PRESENT_SPEEDS.normal).edge;
    let arrived = false;

    const stepAnim = (now) => {
      const p = Math.min(1, (now - t0) / dur);
      const ease = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
      let rem = ease * totalLen;
      let orbPt = null;

      for (const seg of paths) {
        const drawn = Math.max(0, Math.min(seg.len, rem));
        const off = `${seg.len - drawn}`;
        seg.halo.style.strokeDashoffset = off;
        seg.trail.style.strokeDashoffset = off;
        if (rem >= 0 && rem <= seg.len && seg.trail.getPointAtLength) {
          orbPt = seg.trail.getPointAtLength(drawn);
        }
        rem -= seg.len;
      }
      if (!orbPt) {
        const last = paths[paths.length - 1];
        if (last.trail.getPointAtLength) orbPt = last.trail.getPointAtLength(last.len);
      }
      if (orbPt) {
        orbHalo.setAttribute('cx', orbPt.x);
        orbHalo.setAttribute('cy', orbPt.y);
        orb.setAttribute('cx', orbPt.x);
        orb.setAttribute('cy', orbPt.y);

        // Smoothly follow the orb in real time and blend into final node framing
        if (camTarget) {
          const curZoom = startZoom + (camTarget.targetZoom - startZoom) * ease;
          const orbPanX = camTarget.centerX - orbPt.x * curZoom;
          const orbPanY = camTarget.centerY - orbPt.y * curZoom;
          const linearPanX = startPanX + (camTarget.targetPanX - startPanX) * ease;
          const linearPanY = startPanY + (camTarget.targetPanY - startPanY) * ease;
          // Peak orb-tracking in the middle of the edge, settling cleanly onto the target node
          const trackWeight = Math.sin(p * Math.PI) * 0.55;
          state.zoom = curZoom;
          state.panX = linearPanX * (1 - trackWeight) + orbPanX * trackWeight;
          state.panY = linearPanY * (1 - trackWeight) + orbPanY * trackWeight;
          updateViewportTransformFast();
        }
      }

      if (!arrived && p >= 0.88) {
        arrived = true;
        if (typeof onArrive === 'function') onArrive(true);
      }

      if (p < 1 && presentActive) {
        presentEdgeRaf = requestAnimationFrame(stepAnim);
      } else {
        orbHalo.remove();
        orb.remove();
        presentEdgeRaf = null;
        if (camTarget) {
          state.zoom = camTarget.targetZoom;
          state.panX = camTarget.targetPanX;
          state.panY = camTarget.targetPanY;
          updateViewportTransform();
        }
        if (!arrived && typeof onArrive === 'function') onArrive(true);
      }
    };
    presentEdgeRaf = requestAnimationFrame(stepAnim);
  }

  function renderPresentCodePanel(activeNodeId) {
    if (!presentCodeDrawer || presentCodeDrawer.classList.contains('hidden') || !presentCodeLines) return;
    if (presentCodeLines.dataset.lang !== presentCodeLang || presentCodeLines.childElementCount === 0) {
      const cfg = window.FlowSettings ? window.FlowSettings.get() : {};
      const res = window.FlowCodegen?.generate ? window.FlowCodegen.generate(serializeDocument(), presentCodeLang, { decimalSeparator: cfg.decimalSeparator || '.', cMainStyle: cfg.cMainStyle || 'simple' }) : null;
      presentCodeLines.dataset.lang = presentCodeLang;
      presentCodeLines.innerHTML = '';
      presentCodeLineMap = new Map();
      if (!res || !res.ok) {
        presentCodeLines.innerHTML = `<div class="small-muted" style="padding:12px">${res?.error || 'Codice non disponibile'}</div>`;
        return;
      }
      if (res.lineMap) {
        for (const [ln, nid] of Object.entries(res.lineMap)) {
          if (!presentCodeLineMap.has(nid)) presentCodeLineMap.set(nid, []);
          presentCodeLineMap.get(nid).push(Number(ln));
        }
      }
      const lines = res.code.split('\n');
      lines.forEach((txt, idx) => {
        const row = document.createElement('div');
        row.className = 'present-code-line';
        row.dataset.ln = String(idx + 1);
        row.innerHTML = `<span class="code-ln">${idx + 1}</span><span></span>`;
        row.querySelector('span:last-child').textContent = txt;
        presentCodeLines.appendChild(row);
      });
    }

    const activeLines = new Set(presentCodeLineMap.get(activeNodeId) || []);
    let firstActiveEl = null;
    presentCodeLines.querySelectorAll('.present-code-line').forEach((el) => {
      const isAct = activeLines.has(Number(el.dataset.ln));
      el.classList.toggle('active', isAct);
      if (isAct && !firstActiveEl) firstActiveEl = el;
    });
    if (firstActiveEl) firstActiveEl.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }

  function renderPresentStep(animateTransition = true) {
    if (!presentActive) return;
    const step = presentSteps[presentIdx];
    const prevStep = presentIdx > 0 ? presentSteps[presentIdx - 1] : null;
    if (!step) return;

    const commitArrival = (skipCamera = false) => {
      if (!presentActive) return;
      const visitedIds = new Set(presentSteps.slice(0, presentIdx).map((s) => s.nodeId));
      nodesLayer.querySelectorAll('.node-group').forEach((g) => {
        const nid = g.dataset.nodeId;
        g.classList.toggle('node-present-active', nid === step.nodeId);
        g.classList.toggle('node-present-visited', nid !== step.nodeId && visitedIds.has(nid));
      });

      if (presentStepCounter) {
        const totalLabel = presentMode === 'structural' ? ` / ${presentSteps.length}` : '';
        presentStepCounter.textContent = `Passo ${presentIdx + 1}${totalLabel}`;
      }

      const node = getNode(step.nodeId);
      const info = describeNodeStep(node, step);
      if (presentStepBadge) presentStepBadge.textContent = info.badge;
      if (presentStepExpr) presentStepExpr.textContent = info.expr || '';
      if (presentStepDesc) presentStepDesc.textContent = step.descOverride || info.desc;

      if (presentOutputStrip && presentOutputLines) {
        const outList = step.outputs || [];
        presentOutputStrip.classList.toggle('hidden', outList.length === 0);
        if (outList.length > 0) {
          presentOutputLines.innerHTML = '';
          outList.forEach((txt, idx) => {
            const line = document.createElement('div');
            line.className = `present-output-line${idx === outList.length - 1 ? ' latest' : ''}`;
            line.textContent = txt;
            presentOutputLines.appendChild(line);
          });
          presentOutputLines.scrollTop = presentOutputLines.scrollHeight;
        }
      }

      const waitingInput = Boolean(step.waitingInput && presentIdx === presentSteps.length - 1);
      presentInputForm?.classList.toggle('hidden', !waitingInput);
      if (waitingInput && presentInputLabel && presentInputField) {
        presentInputLabel.textContent = step.inputPrompt || 'Inserisci valore:';
        presentInputField.value = '';
        setTimeout(() => presentInputField.focus(), 40);
      }

      if (presentVarsList) {
        const vars = step.vars || [];
        const prevVarMap = new Map((prevStep?.vars || []).map((pv) => [pv.name, pv]));
        presentVarsList.innerHTML = '';
        if (vars.length === 0) {
          presentVarsList.innerHTML = '<div class="small-muted" style="padding:4px 6px">Nessuna variabile attiva</div>';
        } else {
          for (const v of vars) {
            const prevV = prevVarMap.get(v.name);
            const isArr = Boolean(v.isArray && Array.isArray(v.rawValue));
            const isCharBuf = isArr && v.type === 'CHAR';

            if (isArr && !isCharBuf) {
              const is2D = v.rawValue.length > 0 && Array.isArray(v.rawValue[0]);
              const box = document.createElement('div');
              box.className = `present-var-array-wrap${v.changed ? ' changed' : ''}`;
              const hdr = document.createElement('div');
              hdr.className = 'present-var-array-head';
              hdr.innerHTML = `<span class="present-var-name"></span><span class="present-var-len"></span>`;
              hdr.querySelector('.present-var-name').textContent = v.name;
              hdr.querySelector('.present-var-len').textContent = is2D
                ? `[${v.rawValue.length}×${v.rawValue[0].length}]`
                : `[${v.rawValue.length}]`;
              box.appendChild(hdr);

              if (is2D) {
                const tbl = document.createElement('table');
                tbl.className = 'present-var-matrix-tbl';
                const cols = v.rawValue[0].length;
                const thead = document.createElement('tr');
                thead.innerHTML = `<th></th>${Array.from({ length: cols }, (_, c) => `<th>[${c}]</th>`).join('')}`;
                tbl.appendChild(thead);
                const prevMat = Array.isArray(prevV?.rawValue) ? prevV.rawValue : [];
                v.rawValue.forEach((rowArr, r) => {
                  const tr = document.createElement('tr');
                  const th = document.createElement('th');
                  th.textContent = `[${r}]`;
                  tr.appendChild(th);
                  (Array.isArray(rowArr) ? rowArr : []).forEach((cellVal, c) => {
                    const td = document.createElement('td');
                    const prevCell = Array.isArray(prevMat[r]) ? prevMat[r][c] : undefined;
                    if (v.changed && prevCell !== undefined && String(prevCell) !== String(cellVal)) td.classList.add('changed');
                    td.textContent = (cellVal === '' || cellVal === undefined || cellVal === null) ? '—' : String(cellVal);
                    tr.appendChild(td);
                  });
                  tbl.appendChild(tr);
                });
                box.appendChild(tbl);
                presentVarsList.appendChild(box);
                continue;
              }

              const grid = document.createElement('div');
              grid.className = 'present-var-array-grid';
              const prevArr = Array.isArray(prevV?.rawValue) ? prevV.rawValue : [];
              const maxShow = 8;
              const renderCells = (limit) => {
                grid.innerHTML = '';
                const slice = v.rawValue.slice(0, limit);
                slice.forEach((cellVal, idx) => {
                  const cell = document.createElement('div');
                  const cellChanged = v.changed && prevArr[idx] !== undefined && String(prevArr[idx]) !== String(cellVal);
                  cell.className = `present-var-cell${cellChanged ? ' changed' : ''}`;
                  const idxEl = document.createElement('span');
                  idxEl.className = 'present-var-idx';
                  idxEl.textContent = `[${idx}]`;
                  const valEl = document.createElement('span');
                  valEl.className = 'present-var-cell-val';
                  valEl.textContent = (cellVal === '' || cellVal === undefined || cellVal === null) ? '—' : String(cellVal);
                  cell.appendChild(idxEl);
                  cell.appendChild(valEl);
                  grid.appendChild(cell);
                });
              };
              renderCells(Math.min(v.rawValue.length, maxShow));
              box.appendChild(grid);

              if (v.rawValue.length > maxShow) {
                let expanded = false;
                const moreBtn = document.createElement('button');
                moreBtn.type = 'button';
                moreBtn.className = 'present-var-more-btn';
                moreBtn.textContent = `Mostra tutti (${v.rawValue.length})`;
                moreBtn.addEventListener('click', () => {
                  expanded = !expanded;
                  renderCells(expanded ? v.rawValue.length : maxShow);
                  moreBtn.textContent = expanded ? 'Mostra meno' : `Mostra tutti (${v.rawValue.length})`;
                });
                box.appendChild(moreBtn);
              }
              presentVarsList.appendChild(box);
              continue;
            }

            const row = document.createElement('div');
            row.className = `present-var-row${v.changed ? ' changed' : ''}`;
            const nameEl = document.createElement('span');
            nameEl.className = 'present-var-name';
            nameEl.textContent = v.name;
            const valEl = document.createElement('span');
            valEl.className = 'present-var-val';
            const displayVal = (v.value === '' || v.value === undefined || v.value === null)
              ? (v.type === 'STRING' || v.type === 'CHAR' ? '""' : '—')
              : String(v.value);
            const prevVal = prevV ? String(prevV.value) : undefined;
            if (v.changed && prevVal !== undefined && prevVal !== String(v.value)) {
              const oldEl = document.createElement('span');
              oldEl.className = 'present-var-old';
              oldEl.textContent = prevVal === '' ? '""' : prevVal;
              const arrEl = document.createElement('span');
              arrEl.className = 'present-var-arrow';
              arrEl.textContent = '→';
              valEl.appendChild(oldEl);
              valEl.appendChild(arrEl);
              valEl.appendChild(document.createTextNode(displayVal));
            } else if (displayVal === '—' || displayVal === '""') {
              const emptyEl = document.createElement('span');
              emptyEl.className = 'present-var-empty';
              emptyEl.textContent = displayVal;
              valEl.appendChild(emptyEl);
            } else {
              valEl.textContent = displayVal;
            }
            row.appendChild(nameEl);
            row.appendChild(valEl);
            presentVarsList.appendChild(row);
          }
        }
      }

      if (presentBtnPrev) presentBtnPrev.disabled = presentIdx <= 0;
      const isFinished = presentMode === 'structural'
        ? presentIdx >= presentSteps.length - 1
        : Boolean(step.finished && presentIdx === presentSteps.length - 1);
      if (presentBtnNext) presentBtnNext.disabled = waitingInput || isFinished;

      renderPresentCodePanel(step.nodeId);
      if (!skipCamera) glideCameraToNode(step.nodeId);
    };

    if (animateTransition && prevStep && prevStep.nodeId !== step.nodeId) {
      // Update card, variables, output, and active block immediately so rapid clicking never drops updates or waits for orb arrival
      commitArrival(true);
      animateFlowEdge(prevStep.nodeId, step.nodeId, null);
    } else {
      clearPresentFlowOverlay();
      commitArrival(false);
    }
  }

  function snapshotSimVars(st) {
    const watch = Array.isArray(st?.watch) ? st.watch : [];
    return watch.map((w) => ({
      name: w.name,
      type: w.type || 'INT',
      isArray: Boolean(w.isArray),
      value: String(w.value),
      rawValue: w.rawValue,
      changed: Boolean(w.changed),
      initialized: Boolean(w.initialized),
    }));
  }

  function formatConditionHuman(cond, vars) {
    if (!cond) return '';
    const valMap = new Map((vars || []).map((v) => [v.name, v.value]));
    let text = String(cond).trim();

    // Substitute known variable names with "name (value)"
    text = text.replace(/\b([A-Za-z_][A-Za-z0-9_]*)\b/g, (m) => {
      if (valMap.has(m)) return `${m} (${valMap.get(m)})`;
      return m;
    });

    // Replace logical & comparison operators with natural Italian
    text = text
      .replace(/\s*>=\s*|\s*≥\s*/g, ' è maggiore o uguale a ')
      .replace(/\s*<=\s*|\s*≤\s*/g, ' è minore o uguale a ')
      .replace(/\s*!=\s*|\s*≠\s*|\s*<>\s*/g, ' è diverso da ')
      .replace(/\s*==\s*/g, ' è uguale a ')
      .replace(/\s*>\s*/g, ' è maggiore di ')
      .replace(/\s*<\s*/g, ' è minore di ')
      .replace(/\s*&&\s*|\bAND\b/gi, ' e ')
      .replace(/\s*\|\|\s*|\bOR\b/gi, ' oppure ');

    return `Se ${text}`;
  }

  function presentAdvance() {
    if (!presentActive) return;
    if (presentIdx < presentSteps.length - 1) {
      presentIdx++;
      renderPresentStep(true);
      return;
    }
    if (presentMode !== 'sim' || !presentSim) {
      stopPresentAuto();
      return;
    }
    const prev = presentSteps[presentIdx];
    const prevLogLen = prev?.logLen || 0;
    const st = presentSim.step();
    const logs = Array.isArray(st.consoleLog) ? st.consoleLog : [];
    const newOutLogs = logs.slice(prevLogLen).filter((l) => l.kind === 'out').map((l) => l.text);
    const vars = snapshotSimVars(st);
    const changedVar = vars.find((v) => v.changed);
    const nodeId = st.lastNodeId || st.currentNodeId || prev?.nodeId;

    const curNodeObj = getNode(nodeId);
    const fnExplanation = curNodeObj ? explainStdFunctionsInExpr(curNodeObj.text, changedVar) : '';

    let lastLog = '';
    if (newOutLogs.length > 0) {
      lastLog = `Stampa: ${newOutLogs[newOutLogs.length - 1]}`;
    } else if (st.lastBranchResult) {
      const human = formatConditionHuman(st.lastBranchResult.cond, vars);
      lastLog = `${human} → ${st.lastBranchResult.result ? 'Vero' : 'Falso'}`;
    } else if (fnExplanation) {
      lastLog = fnExplanation;
    } else if (changedVar) {
      lastLog = `Aggiorna ${changedVar.name} = ${changedVar.value}`;
    }
    const inputName = st.pendingInput?.target || st.pendingInput?.rawTarget || 'valore';
    const inputPromptText = st.pendingInput?.prompt || `Inserisci ${inputName}:`;
    if (st.status === 'waiting-input') lastLog = st.pendingInput?.prompt ? `${st.pendingInput.prompt} (in attesa di ${inputName})` : `In attesa di input per ${inputName}...`;
    if (st.status === 'finished') lastLog = 'Esecuzione completata con successo.';
    if (st.status === 'error') lastLog = st.errorMsg || 'Errore durante l\'esecuzione.';

    const allOutputs = logs.filter((l) => l.kind === 'out').map((l) => l.text);
    presentSteps.push({
      nodeId,
      vars,
      outputs: allOutputs,
      logLen: logs.length,
      lastLog,
      waitingInput: st.status === 'waiting-input',
      inputPrompt: inputPromptText,
      finished: st.status === 'finished' || st.status === 'error',
    });
    presentIdx = presentSteps.length - 1;
    renderPresentStep(true);

    if (st.status === 'waiting-input' || st.status === 'finished' || st.status === 'error') {
      stopPresentAuto();
    }
  }

  function presentPrev() {
    if (!presentActive || presentIdx <= 0) return;
    stopPresentAuto();
    presentIdx--;
    renderPresentStep(true);
  }

  function stopPresentAuto() {
    if (presentAutoTimer) {
      clearInterval(presentAutoTimer);
      presentAutoTimer = null;
    }
    if (presentBtnPlay) presentBtnPlay.textContent = '▶ Riproduci';
  }

  function togglePresentAuto() {
    if (presentAutoTimer) {
      stopPresentAuto();
      return;
    }
    if (presentBtnPlay) presentBtnPlay.textContent = '⏸ Pausa';
    presentAdvance();
    const intervalMs = (PRESENT_SPEEDS[presentSpeed] || PRESENT_SPEEDS.normal).auto;
    presentAutoTimer = setInterval(() => {
      if (!presentActive) { stopPresentAuto(); return; }
      presentAdvance();
    }, intervalMs);
  }

  function syncPresentSpeedUI() {
    if (presentBtnSpeed) {
      presentBtnSpeed.textContent = PRESENT_SPEED_LABELS[presentSpeed] || '1x';
    }
  }

  presentBtnSpeed?.addEventListener('click', () => {
    const idx = PRESENT_SPEED_ORDER.indexOf(presentSpeed);
    const next = PRESENT_SPEED_ORDER[(idx + 1) % PRESENT_SPEED_ORDER.length];
    presentSpeed = next;
    try { localStorage.setItem(PRESENT_SPEED_KEY, next); } catch (_) {}
    syncPresentSpeedUI();
    if (presentAutoTimer) {
      stopPresentAuto();
      togglePresentAuto();
    }
  });

  function openPresentationMode() {
    if (window.FlowSettings?.isSchoolBlocked?.('present')) {
      showToast('Presentazione disattivata dalla classe');
      return;
    }
    const flowNodes = state.nodes.filter((n) => n.type !== 'junction' && n.type !== 'vartable' && n.type !== 'prompt');
    if (flowNodes.length === 0) {
      showToast('Aggiungi almeno un blocco per presentare');
      return;
    }
    closeInlineEditor(true);
    closePortQuickMenu();
    closeContextMenu();
    stopSimulator(true);

    presentSavedView = { zoom: state.zoom, panX: state.panX, panY: state.panY };
    presentActive = true;
    presentSteps = [];
    presentIdx = 0;

    document.body.classList.add('present-mode');
    if (nodesLayer) nodesLayer.inert = true;
    presentHud?.classList.remove('hidden');
    if (presentDocTitle) presentDocTitle.textContent = state.title || 'FlowDraw';
    syncPresentSpeedUI();

    // Try live simulated walkthrough first; fall back cleanly to structural walkthrough
    const decSep = (window.FlowSettings && window.FlowSettings.get().decimalSeparator) || '.';
    const simRes = window.FlowSimulator?.createSession ? window.FlowSimulator.createSession(serializeDocument(), { decimalSeparator: decSep }) : null;
    presentHud?.querySelector('.present-warn-pill')?.remove();

    if (simRes && simRes.ok) {
      presentMode = 'sim';
      presentSim = simRes;
      // Consume the initial Start node immediately so Step 1 is already "Inizio" and pressing "Avanti" moves right away to the next block
      const st0 = presentSim.getState();
      const startId = st0.currentNodeId || buildStructuralWalkOrder()[0];
      const stAfterStart = presentSim.step();
      presentSteps = [{
        nodeId: stAfterStart.lastNodeId || startId,
        vars: snapshotSimVars(stAfterStart),
        outputs: (stAfterStart.consoleLog || []).filter((l) => l.kind === 'out').map((l) => l.text),
        logLen: (stAfterStart.consoleLog || []).length,
        lastLog: 'Avvio dell\'algoritmo.',
        waitingInput: stAfterStart.status === 'waiting-input',
        finished: stAfterStart.status === 'finished' || stAfterStart.status === 'error',
      }];
      presentVarsDrawer?.classList.remove('hidden');
      presentBtnVars?.classList.add('active');
    } else {
      presentMode = 'structural';
      presentSim = null;
      // Still display variables declared in Variable Tables so the drawer is never falsely empty
      const declaredVars = [];
      for (const n of state.nodes) {
        if (n.type === 'vartable' && Array.isArray(n.rows)) {
          for (const r of n.rows) {
            const name = String(r.nome || r.name || '').trim();
            if (name) declaredVars.push({ name, value: r.tipo || r.type || '—', changed: false });
          }
        }
      }
      presentSteps = buildStructuralWalkOrder().map((nid) => ({ nodeId: nid, vars: declaredVars }));
      if (declaredVars.length > 0) {
        presentVarsDrawer?.classList.remove('hidden');
        presentBtnVars?.classList.add('active');
      } else {
        presentVarsDrawer?.classList.add('hidden');
        presentBtnVars?.classList.remove('active');
      }
      if (simRes && simRes.error) {
        const pill = document.createElement('span');
        pill.className = 'present-warn-pill';
        pill.textContent = `Solo anteprima: ${simRes.error}`;
        pill.title = simRes.error;
        presentDocTitle?.parentElement?.appendChild(pill);
      }
    }

    requestAnimationFrame(() => renderPresentStep(true));
  }

  function closePresentationMode() {
    if (!presentActive) return;
    stopPresentAuto();
    if (presentCamRaf) { cancelAnimationFrame(presentCamRaf); presentCamRaf = null; }
    if (presentEdgeRaf) { cancelAnimationFrame(presentEdgeRaf); presentEdgeRaf = null; }
    presentActive = false;
    presentSim = null;
    setPresentLaser(false);
    presentCodeDrawer?.classList.add('hidden');
    presentBtnCode?.classList.remove('active');
    if (presentCodeLines) presentCodeLines.innerHTML = '';
    document.body.classList.remove('present-mode');
    if (nodesLayer) nodesLayer.inert = false;
    presentHud?.classList.add('hidden');
    clearPresentFlowOverlay();
    nodesLayer.querySelectorAll('.node-group').forEach((g) => {
      g.classList.remove('node-present-active', 'node-present-visited');
    });
    if (presentSavedView) {
      state.zoom = presentSavedView.zoom;
      state.panX = presentSavedView.panX;
      state.panY = presentSavedView.panY;
      updateViewportTransform();
    }
  }

  function avoidCodeVarsOverlap() {
    if (!presentVarsDrawer || !presentCodeDrawer) return;
    if (presentVarsDrawer.classList.contains('hidden') || presentCodeDrawer.classList.contains('hidden')) return;
    const vRect = presentVarsDrawer.getBoundingClientRect();
    const cRect = presentCodeDrawer.getBoundingClientRect();
    const overlaps = !(vRect.right <= cRect.left + 4 || vRect.left >= cRect.right - 4 || vRect.bottom <= cRect.top + 4 || vRect.top >= cRect.bottom - 4);
    if (overlaps) {
      const w = presentVarsDrawer.offsetWidth || 240;
      const targetLeft = clamp(cRect.left - w - 14, 12, window.innerWidth - w - 12);
      presentVarsDrawer.style.left = `${targetLeft}px`;
      presentVarsDrawer.style.right = 'auto';
    }
  }

  btnPresent?.addEventListener('click', openPresentationMode);
  presentBtnRestart?.addEventListener('click', () => {
    if (!presentActive) return;
    stopPresentAuto();
    const savedView = presentSavedView;
    const codeWasOpen = presentCodeDrawer && !presentCodeDrawer.classList.contains('hidden');
    openPresentationMode();
    presentSavedView = savedView;
    if (codeWasOpen && presentCodeDrawer) {
      presentCodeDrawer.classList.remove('hidden');
      presentBtnCode?.classList.add('active');
      requestAnimationFrame(() => {
        avoidCodeVarsOverlap();
        if (presentSteps[presentIdx]) renderPresentCodePanel(presentSteps[presentIdx].nodeId);
      });
    }
  });
  presentBtnExit?.addEventListener('click', closePresentationMode);
  presentBtnNext?.addEventListener('click', () => { stopPresentAuto(); presentAdvance(); });
  presentBtnPrev?.addEventListener('click', presentPrev);
  presentBtnPlay?.addEventListener('click', togglePresentAuto);
  presentBtnVars?.addEventListener('click', () => {
    const show = presentVarsDrawer?.classList.toggle('hidden') === false;
    presentBtnVars?.classList.toggle('active', show);
    if (show) requestAnimationFrame(avoidCodeVarsOverlap);
  });
  presentBtnCode?.addEventListener('click', () => {
    const show = presentCodeDrawer?.classList.toggle('hidden') === false;
    presentBtnCode?.classList.toggle('active', show);
    if (show) {
      requestAnimationFrame(avoidCodeVarsOverlap);
      if (presentSteps[presentIdx]) {
        renderPresentCodePanel(presentSteps[presentIdx].nodeId);
        glideCameraToNode(presentSteps[presentIdx].nodeId);
      }
    }
  });
  presentCodeTabs?.querySelectorAll('.present-code-tab').forEach((tab) => {
    tab.addEventListener('click', () => {
      presentCodeLang = tab.dataset.lang === 'python' ? 'python' : 'c';
      presentCodeTabs.querySelectorAll('.present-code-tab').forEach((t) => t.classList.toggle('active', t === tab));
      if (presentCodeLines) presentCodeLines.innerHTML = '';
      if (presentSteps[presentIdx]) renderPresentCodePanel(presentSteps[presentIdx].nodeId);
    });
  });

  // Persistent Whiteboard (Colors, Thickness, Eraser, Undo, Clear)
  let inkStrokes = [];
  let inkActiveStroke = null;
  let inkColor = '#ef4444';
  let inkSize = 5;
  let inkEraserMode = false;

  function redrawInkCanvas() {
    if (!presentInkCanvas) return;
    const ctx = presentInkCanvas.getContext('2d');
    const w = presentInkCanvas.width;
    const h = presentInkCanvas.height;
    ctx.clearRect(0, 0, w, h);

    for (const st of inkStrokes) {
      if (st.pts.length === 0) continue;
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      if (st.eraser) {
        ctx.globalCompositeOperation = 'destination-out';
        ctx.strokeStyle = 'rgba(0,0,0,1)';
        ctx.lineWidth = Math.max(16, st.size * 3.5);
      } else {
        ctx.globalCompositeOperation = 'source-over';
        ctx.strokeStyle = st.color;
        ctx.lineWidth = st.size;
      }
      ctx.beginPath();
      if (st.pts.length === 1) {
        ctx.arc(st.pts[0].x, st.pts[0].y, ctx.lineWidth / 2, 0, Math.PI * 2);
        ctx.fillStyle = ctx.strokeStyle;
        ctx.fill();
      } else {
        ctx.moveTo(st.pts[0].x, st.pts[0].y);
        for (let i = 1; i < st.pts.length; i++) ctx.lineTo(st.pts[i].x, st.pts[i].y);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  function setPresentLaser(on) {
    presentLaserActive = Boolean(on);
    presentBtnLaser?.classList.toggle('active', presentLaserActive);
    presentInkCanvas?.classList.toggle('hidden', !presentLaserActive);
    presentInkToolbar?.classList.toggle('hidden', !presentLaserActive);
    if (presentLaserActive && presentInkCanvas) {
      if (presentInkCanvas.width !== window.innerWidth || presentInkCanvas.height !== window.innerHeight) {
        presentInkCanvas.width = window.innerWidth;
        presentInkCanvas.height = window.innerHeight;
      }
      redrawInkCanvas();
    } else {
      inkActiveStroke = null;
      if (!presentActive) {
        inkStrokes = [];
        redrawInkCanvas();
      }
    }
  }

  presentInkColors?.querySelectorAll('.ink-color-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      inkColor = btn.dataset.color || '#ef4444';
      inkEraserMode = false;
      presentInkEraser?.classList.remove('active');
      presentInkColors.querySelectorAll('.ink-color-btn').forEach((b) => b.classList.toggle('active', b === btn));
    });
  });

  presentInkSizes?.querySelectorAll('.ink-size-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      inkSize = Number(btn.dataset.size) || 5;
      presentInkSizes.querySelectorAll('.ink-size-btn').forEach((b) => b.classList.toggle('active', b === btn));
    });
  });

  presentInkEraser?.addEventListener('click', () => {
    inkEraserMode = !inkEraserMode;
    presentInkEraser.classList.toggle('active', inkEraserMode);
  });

  presentInkUndo?.addEventListener('click', () => {
    if (inkStrokes.length > 0) {
      inkStrokes.pop();
      redrawInkCanvas();
    }
  });

  presentInkClear?.addEventListener('click', async () => {
    if (inkStrokes.length > 0) {
      const choice = await window.FlowDialog.choose({
        title: 'Pulire tutta la lavagna?',
        message: 'Tutti i tratti disegnati sulla lavagna verranno cancellati.',
        options: [{ value: 'yes', label: 'Sì, pulisci lavagna', danger: true }],
        cancelText: 'Annulla',
      });
      if (choice !== 'yes') return;
    }
    inkStrokes = [];
    inkActiveStroke = null;
    redrawInkCanvas();
  });

  presentBtnLaser?.addEventListener('click', () => setPresentLaser(!presentLaserActive));
  presentInkCanvas?.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    presentInkCanvas.setPointerCapture(e.pointerId);
    const pt = { x: e.clientX, y: e.clientY };
    inkActiveStroke = { pts: [pt], color: inkColor, size: inkSize, eraser: inkEraserMode };
    inkStrokes.push(inkActiveStroke);
    redrawInkCanvas();
  });
  presentInkCanvas?.addEventListener('pointermove', (e) => {
    if (!inkActiveStroke) return;
    inkActiveStroke.pts.push({ x: e.clientX, y: e.clientY });
    redrawInkCanvas();
  });
  const endInkStroke = (e) => {
    if (inkActiveStroke) {
      inkActiveStroke = null;
    }
    try { presentInkCanvas?.releasePointerCapture(e.pointerId); } catch (_) {}
  };
  presentInkCanvas?.addEventListener('pointerup', endInkStroke);
  presentInkCanvas?.addEventListener('pointercancel', endInkStroke);
  presentBtnFit?.addEventListener('click', () => {
    stopPresentAuto();
    zoomToFit();
  });
  presentInputForm?.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!presentActive || !presentSim || !presentInputField) return;
    const prev = presentSteps[presentIdx];
    const st = presentSim.submitInput(presentInputField.value);
    if (st.inputError) {
      showToast(st.inputError);
      return;
    }
    const vars = snapshotSimVars(st);
    presentSteps[presentIdx] = {
      ...prev,
      vars,
      waitingInput: false,
      lastLog: `Input ricevuto: ${presentInputField.value}`,
    };
    presentAdvance();
  });

  // Draggable Variables Drawer in Presentation Mode
  const presentVarsHead = document.getElementById('present-vars-head');
  if (presentVarsHead && presentVarsDrawer) {
    let dragVars = null;
    presentVarsHead.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      e.preventDefault();
      const rect = presentVarsDrawer.getBoundingClientRect();
      dragVars = { dx: e.clientX - rect.left, dy: e.clientY - rect.top };
      presentVarsHead.setPointerCapture(e.pointerId);
    });
    presentVarsHead.addEventListener('pointermove', (e) => {
      if (!dragVars) return;
      const w = presentVarsDrawer.offsetWidth || 240;
      const h = presentVarsDrawer.offsetHeight || 160;
      const nx = clamp(e.clientX - dragVars.dx, 8, window.innerWidth - w - 8);
      const ny = clamp(e.clientY - dragVars.dy, 8, window.innerHeight - h - 8);
      presentVarsDrawer.style.left = `${nx}px`;
      presentVarsDrawer.style.top = `${ny}px`;
      presentVarsDrawer.style.right = 'auto';
    });
    const endVarDrag = (e) => {
      if (!dragVars) return;
      dragVars = null;
      try { presentVarsHead.releasePointerCapture(e.pointerId); } catch (_) {}
    };
    presentVarsHead.addEventListener('pointerup', endVarDrag);
    presentVarsHead.addEventListener('pointercancel', endVarDrag);
  }

  // Mouse Side Buttons (Back = 3, Forward = 4)
  window.addEventListener('mousedown', (e) => {
    if (e.button === 3 || e.button === 4) e.preventDefault();
  });
  window.addEventListener('mouseup', (e) => {
    if (e.button !== 3 && e.button !== 4) return;
    e.preventDefault();
    if (presentActive) {
      stopPresentAuto();
      if (e.button === 3) presentPrev();
      else presentAdvance();
      return;
    }
    if (e.button === 3 && !isHomeVisible()) {
      showHomeView('projects');
    } else if (e.button === 4 && isHomeVisible() && (state.nodes.length > 0 || state.title !== 'Nuovo Flowchart')) {
      showEditorView();
    }
  });
  window.addEventListener('auxclick', (e) => {
    if (e.button === 3 || e.button === 4) e.preventDefault();
  });

  window.addEventListener('keydown', (e) => {
    if (!presentActive) return;
    if (document.activeElement === presentInputField) {
      if (e.key === 'Escape') { e.preventDefault(); closePresentationMode(); }
      return;
    }
    if (e.key === 'Escape') { e.preventDefault(); closePresentationMode(); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); stopPresentAuto(); presentAdvance(); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); presentPrev(); }
    else if (e.key === ' ') { e.preventDefault(); togglePresentAuto(); }
    else if (e.key === 'r' || e.key === 'R') { e.preventDefault(); document.getElementById('present-btn-restart')?.click(); }
    else if (e.key === 'l' || e.key === 'L') { e.preventDefault(); document.getElementById('present-btn-laser')?.click(); }
    else if ((e.key === 'c' || e.key === 'C') && !window.FlowSettings?.isSchoolBlocked?.('codegen')) { e.preventDefault(); document.getElementById('present-btn-code')?.click(); }
    else if (e.key === 'v' || e.key === 'V') { e.preventDefault(); document.getElementById('present-btn-vars')?.click(); }
  });

  // =========================================================================
  // INTERACTIVE MINIMAP
  // =========================================================================
  let minimapTransform = null;
  let minimapDragging = false;

  function renderMinimap() {
    if (!minimapSvg || !minimapBox || minimapBox.classList.contains('hidden')) return;
    const w = 180;
    const h = 120;
    minimapSvg.innerHTML = '';

    const bounds = computeContentBounds();
    const rect = svg.getBoundingClientRect();
    const visMinX = -state.panX / state.zoom;
    const visMinY = -state.panY / state.zoom;
    const visW = (rect.width || 800) / state.zoom;
    const visH = (rect.height || 600) / state.zoom;

    const pad = 60;
    const minX = bounds ? Math.min(bounds.minX - pad, visMinX) : visMinX;
    const minY = bounds ? Math.min(bounds.minY - pad, visMinY) : visMinY;
    const maxX = bounds ? Math.max(bounds.maxX + pad, visMinX + visW) : (visMinX + visW);
    const maxY = bounds ? Math.max(bounds.maxY + pad, visMinY + visH) : (visMinY + visH);

    const worldW = Math.max(200, maxX - minX);
    const worldH = Math.max(140, maxY - minY);
    const scale = Math.min((w - 12) / worldW, (h - 12) / worldH);
    const offX = (w - worldW * scale) / 2 - minX * scale;
    const offY = (h - worldH * scale) / 2 - minY * scale;
    minimapTransform = { scale, offX, offY };

    // Edges
    for (const e of state.edges) {
      const f = getNode(e.from);
      const t = getNode(e.to);
      if (!f || !t) continue;
      minimapSvg.appendChild(createSvgEl('line', {
        x1: (f.x + f.width / 2) * scale + offX,
        y1: (f.y + f.height / 2) * scale + offY,
        x2: (t.x + t.width / 2) * scale + offX,
        y2: (t.y + t.height / 2) * scale + offY,
        stroke: '#94a3b8',
        'stroke-width': 1,
        'stroke-opacity': 0.65,
      }));
    }

    // Nodes
    for (const n of state.nodes) {
      if (n.type === 'junction') continue;
      const isActive = n.id === state.simActiveNodeId;
      const isSel = state.selectedNodeIds.has(n.id);
      minimapSvg.appendChild(createSvgEl('rect', {
        x: n.x * scale + offX,
        y: n.y * scale + offY,
        width: Math.max(3, n.width * scale),
        height: Math.max(2.5, n.height * scale),
        rx: n.type === 'oval' || n.type === 'connector' ? 3 : 1,
        fill: isActive ? '#10b981' : (isSel ? '#4f46e5' : (n.stroke && n.stroke !== 'transparent' ? n.stroke : '#64748b')),
        'fill-opacity': 0.85,
      }));
    }

    // Viewport frame
    minimapSvg.appendChild(createSvgEl('rect', {
      x: visMinX * scale + offX,
      y: visMinY * scale + offY,
      width: Math.max(8, visW * scale),
      height: Math.max(6, visH * scale),
      fill: 'rgba(79, 70, 229, 0.12)',
      stroke: '#4f46e5',
      'stroke-width': 1.5,
      rx: 2,
    }));
  }

  function panFromMinimapEvent(e) {
    if (!minimapTransform || !minimapSvg) return;
    const mRect = minimapSvg.getBoundingClientRect();
    const mx = ((e.clientX - mRect.left) / mRect.width) * 180;
    const my = ((e.clientY - mRect.top) / mRect.height) * 120;
    const worldX = (mx - minimapTransform.offX) / minimapTransform.scale;
    const worldY = (my - minimapTransform.offY) / minimapTransform.scale;
    const cRect = svg.getBoundingClientRect();
    state.panX = cRect.width / 2 - worldX * state.zoom;
    state.panY = cRect.height / 2 - worldY * state.zoom;
    updateViewportTransform();
  }

  minimapSvg?.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    minimapDragging = true;
    minimapSvg.setPointerCapture(e.pointerId);
    panFromMinimapEvent(e);
  });
  minimapSvg?.addEventListener('pointermove', (e) => {
    if (!minimapDragging) return;
    panFromMinimapEvent(e);
  });
  minimapSvg?.addEventListener('pointerup', (e) => {
    minimapDragging = false;
    try { minimapSvg.releasePointerCapture(e.pointerId); } catch (_) {}
  });

  btnToggleMinimap?.addEventListener('click', () => {
    if (window.FlowSettings) {
      const next = !window.FlowSettings.get().showMinimap;
      window.FlowSettings.set('showMinimap', next);
      if (next) renderMinimap();
    } else if (minimapBox) {
      minimapBox.classList.toggle('hidden');
      renderMinimap();
    }
  });

  // =========================================================================
  // LIVE VALIDATION STATUS BADGE (Debounced)
  // =========================================================================
  let validationTimer = null;
  let lastValidationIssue = null;

  function scheduleValidationCheck() {
    clearTimeout(validationTimer);
    validationTimer = setTimeout(runValidationCheck, 220);
  }

  function runValidationCheck() {
    if (!statusCounts || !statusValidText || !statusValidationPill) return;
    const realNodes = state.nodes.filter((n) => n.type !== 'junction');
    const nCnt = realNodes.length;
    const eCnt = state.edges.length;
    statusCounts.textContent = `${nCnt} ${nCnt === 1 ? 'blocco' : 'blocchi'} · ${eCnt} ${eCnt === 1 ? 'freccia' : 'frecce'}`;

    if (nCnt === 0) {
      lastValidationIssue = null;
      statusValidText.textContent = 'Vuoto';
      statusValidationPill.className = 'status-pill';
      statusValidationPill.title = 'Aggiungi blocchi per iniziare';
      return;
    }

    const res = window.FlowCodegen ? window.FlowCodegen.compileToIR(serializeDocument()) : { ok: true };
    if (res.ok) {
      lastValidationIssue = null;
      statusValidText.textContent = '✓ Pronto';
      statusValidationPill.className = 'status-pill valid';
      statusValidationPill.title = 'Flowchart valido! Clicca per avviare il Simulatore.';
    } else {
      lastValidationIssue = res;
      statusValidText.textContent = '⚠ Da completare';
      statusValidationPill.className = 'status-pill warn';
      statusValidationPill.title = res.error;
    }
  }

  statusValidationPill?.addEventListener('click', () => {
    if (state.nodes.length === 0) {
      showHomeView(window.FlowSettings?.isSchoolBlocked?.('templates') ? 'projects' : 'templates');
      return;
    }
    if (lastValidationIssue) {
      state.errorNodeId = lastValidationIssue.nodeId || null;
      if (lastValidationIssue.nodeId && getNode(lastValidationIssue.nodeId)) {
        focusAndSelectNode(lastValidationIssue.nodeId);
      } else {
        renderNodes();
      }
      showToast(lastValidationIssue.error);
    } else {
      openSimulator(false);
    }
  });

  // =========================================================================
  // RIGHT-CLICK CONTEXT MENU
  // =========================================================================
  function closeContextMenu() {
    if (contextMenu) contextMenu.classList.add('hidden');
  }

  function openContextMenu(clientX, clientY, items) {
    if (!contextMenu) return;
    contextMenu.innerHTML = '';
    for (const it of items) {
      if (it.divider) {
        const hr = document.createElement('div');
        hr.className = 'ctx-divider';
        contextMenu.appendChild(hr);
        continue;
      }
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `ctx-item${it.danger ? ' danger' : ''}`;
      btn.innerHTML = `<span>${it.label}</span>${it.kbd ? `<kbd>${it.kbd}</kbd>` : ''}`;
      btn.addEventListener('click', (ev) => {
        ev.stopPropagation();
        closeContextMenu();
        it.action();
      });
      contextMenu.appendChild(btn);
    }
    contextMenu.classList.remove('hidden');
    const rect = canvasWrapper.getBoundingClientRect();
    const mw = contextMenu.offsetWidth || 210;
    const mh = contextMenu.offsetHeight || 220;
    contextMenu.style.left = `${clamp(clientX - rect.left, 8, rect.width - mw - 8)}px`;
    contextMenu.style.top = `${clamp(clientY - rect.top, 8, rect.height - mh - 8)}px`;
  }

  svg.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    closeInlineEditor(true);
    closePortQuickMenu();
    exportMenu.classList.remove('open');

    const hitEl = document.elementFromPoint(e.clientX, e.clientY) || e.target;
    if (window.FlowCollab?.isReadOnly?.()) return;
    const nodeGroup = hitEl.closest ? hitEl.closest('.node-group') : null;
    if (nodeGroup) {
      const nodeId = nodeGroup.dataset.nodeId;
      const node = getNode(nodeId);
      if (!node) return;
      if (!state.selectedNodeIds.has(nodeId)) {
        setSingleSelection(nodeId);
        updateSelectionUI();
      }
      const items = [];
      if (node.type !== 'junction' && node.type !== 'vartable') {
        items.push({ label: 'Modifica testo', kbd: 'Invio', action: () => openInlineEditor(nodeId) });
      }
      if (node.type === 'input' || node.type === 'output' || node.type === 'parallelogram') {
        const nextMode = node.type === 'output' ? 'input' : 'output';
        items.push({
          label: nextMode === 'input' ? "Cambia in Input '" : 'Cambia in Output °',
          kbd: 'T',
          action: () => setNodeIoMode(node, nextMode),
        });
      }
      if (node.type === 'diamond') {
        items.push({ label: 'Inverti Vero / Falso', action: () => btnSwapVf.click() });
      }
      items.push({ label: 'Copia', kbd: 'Ctrl+C', action: copySelection });
      items.push({ label: 'Duplica', kbd: 'Ctrl+D', action: duplicateSelectedNode });
      items.push({
        label: 'Porta in primo piano',
        action: () => {
          const idx = state.nodes.findIndex((n) => n.id === nodeId);
          if (idx >= 0) {
            const [item] = state.nodes.splice(idx, 1);
            state.nodes.push(item);
            pushHistory();
            render();
          }
        },
      });
      items.push({ divider: true });
      items.push({ label: 'Elimina', kbd: 'Canc', danger: true, action: deleteSelected });
      openContextMenu(e.clientX, e.clientY, items);
      return;
    }

    const edgeGroup = hitEl.closest ? hitEl.closest('.edge-group') : null;
    if (edgeGroup) {
      const edgeId = edgeGroup.dataset.edgeId;
      clearSelection();
      state.selectedEdgeId = edgeId;
      updateSelectionUI();
      openContextMenu(e.clientX, e.clientY, [
        { label: 'Modifica etichetta', action: () => openEdgeLabelEditor(edgeId) },
        { label: 'Inverti verso', kbd: 'R', action: reverseSelectedEdge },
        { label: 'Ripristina percorso automatico', action: () => btnResetEdgeRoute.click() },
        { divider: true },
        { label: 'Elimina freccia', kbd: 'Canc', danger: true, action: deleteSelected },
      ]);
      return;
    }

    const pt = screenToWorld(e.clientX, e.clientY);
    const items = [
      { label: '+ Processo', action: () => { const n = addNode('rect', pt.x, pt.y); openInlineEditor(n.id); } },
      { label: "+ Input '", action: () => { const n = addNode('input', pt.x, pt.y); openInlineEditor(n.id); } },
      { label: '+ Output °', action: () => { const n = addNode('output', pt.x, pt.y); openInlineEditor(n.id); } },
      { label: '+ Condizione', action: () => { const n = addNode('diamond', pt.x, pt.y); openInlineEditor(n.id); } },
      { label: '+ Tabella Variabili', action: () => addNode('vartable', pt.x, pt.y) },
      { divider: true },
    ];
    if (clipboard && clipboard.nodes.length > 0) {
      items.push({ label: 'Incolla', kbd: 'Ctrl+V', action: pasteSelection });
    }
    items.push(
      { label: 'Riordina automaticamente', kbd: 'Ctrl+Shift+L', action: autoLayoutFlowchart },
      { label: 'Seleziona tutto', kbd: 'Ctrl+A', action: () => {
        state.selectedEdgeId = null;
        state.selectedNodeIds.clear();
        state.nodes.forEach((n) => { if (n.type !== 'junction') state.selectedNodeIds.add(n.id); });
        syncPrimarySelection();
        updateSelectionUI();
      } },
      { label: 'Adatta alla finestra', kbd: 'Ctrl+0', action: zoomToFit }
    );
    openContextMenu(e.clientX, e.clientY, items);
  });

  // Suppress native browser right-click menu outside text inputs/textareas
  document.addEventListener('contextmenu', (e) => {
    const tag = e.target && e.target.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || e.target?.isContentEditable) return;
    e.preventDefault();
  });

  document.addEventListener('pointerdown', (e) => {
    if (contextMenu && !contextMenu.classList.contains('hidden')) {
      if (!e.target.closest || !e.target.closest('#context-menu')) closeContextMenu();
    }
  });

  // =========================================================================
  // HOME / STUDIO WORKSPACE (Folders, Favorites, Resume Card, Grid/List)
  // =========================================================================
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

  let homeActiveTab = 'projects'; // 'projects' | 'favorites' | 'templates' | 'folder:<id>'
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
    try {
      doc = window.FlowSettings?.inflateDocument ? window.FlowSettings.inflateDocument(rawDoc) : rawDoc;
    } catch (_) {
      return '<svg viewBox="0 0 240 150"></svg>';
    }
    const nodes = (doc.nodes || []).filter((n) => n.type !== 'junction');
    const edges = doc.edges || [];
    if (nodes.length === 0) {
      return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 150"><text x="120" y="78" text-anchor="middle" font-size="12" fill="#71717a" font-family="Plus Jakarta Sans,sans-serif">Foglio vuoto</text></svg>';
    }

    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const n of nodes) {
      minX = Math.min(minX, n.x);
      minY = Math.min(minY, n.y);
      maxX = Math.max(maxX, n.x + n.width);
      maxY = Math.max(maxY, n.y + n.height);
    }
    const pad = 34;
    const rawW = (maxX - minX) + pad * 2;
    const rawH = (maxY - minY) + pad * 2;
    const vw = Math.max(440, rawW);
    const vh = Math.max(275, rawH);
    const midX = (minX + maxX) / 2;
    const midY = (minY + maxY) / 2;
    const vbX = Math.round(midX - vw / 2);
    const vbY = Math.round(midY - vh / 2);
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
    if (cacheKey) {
      if (thumbSvgCache.size > 120) thumbSvgCache.clear();
      thumbSvgCache.set(cacheKey, result);
    }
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
      const name = await window.FlowDialog.prompt({
        title: 'Nuova cartella',
        message: 'Crea la tua prima cartella per organizzare i progetti:',
        placeholder: 'Vettori, Cicli, Esami',
        confirmText: 'Crea e sposta',
      });
      if (!name || !name.trim()) return;
      const folder = { id: uid('fld'), name: name.trim().slice(0, 28), color: FOLDER_COLORS[0] };
      homeMeta.folders.push(folder);
      homeMeta.projectFolders[proj.docId] = folder.id;
      saveHomeMeta();
      renderHomeView();
      showToast(`Spostato in "${folder.name}"`);
      return;
    }
    const curId = homeMeta.projectFolders[proj.docId] || '';
    const opts = homeMeta.folders.map((f) => ({
      value: f.id,
      label: f.name,
      active: f.id === curId,
    }));
    if (curId) opts.push({ value: '__remove__', label: 'Rimuovi dalla cartella', danger: true });
    const chosen = await window.FlowDialog.choose({
      title: 'Sposta in cartella',
      message: `Scegli la cartella per "${proj.title || 'Nuovo Flowchart'}":`,
      options: opts,
    });
    if (!chosen) return;
    if (chosen === '__remove__') {
      delete homeMeta.projectFolders[proj.docId];
      saveHomeMeta();
      renderHomeView();
      showToast('Rimosso dalla cartella');
    } else {
      const folder = homeMeta.folders.find((f) => f.id === chosen);
      if (!folder) return;
      homeMeta.projectFolders[proj.docId] = folder.id;
      saveHomeMeta();
      renderHomeView();
      showToast(`Spostato in "${folder.name}"`);
    }
  }

  async function renameLibraryProject(proj) {
    const next = await window.FlowDialog.prompt({
      title: 'Rinomina progetto',
      message: 'Inserisci il nuovo nome del progetto:',
      defaultValue: proj.title || 'Nuovo Flowchart',
      placeholder: 'Nome progetto',
      confirmText: 'Salva',
    });
    if (!next || !next.trim()) return;
    const trimmed = next.trim().slice(0, 80);
    const list = getLibrary();
    const item = list.find((p) => p.docId === proj.docId);
    if (item) {
      item.title = trimmed;
      item.updatedAt = new Date().toISOString();
      setLibrary(list);
      window.FlowCollab?.saveProjectToNativeDisk?.(item);
    }
    if (state.docId === proj.docId) {
      state.title = trimmed;
      docTitleInput.value = trimmed;
    }
    renderHomeView();
  }

  function renderHomeFolders(allProjects) {
    if (!railFoldersList) return;
    railFoldersList.innerHTML = '';
    if (homeMeta.folders.length === 0) {
      railFoldersList.innerHTML = '<div class="rail-folder-empty">Nessuna cartella</div>';
      return;
    }
    const activeFolderId = homeActiveTab.startsWith('folder:') ? homeActiveTab.slice(7) : null;
    homeMeta.folders.forEach((fld) => {
      const cnt = allProjects.filter((p) => homeMeta.projectFolders[p.docId] === fld.id).length;
      const row = document.createElement('div');
      row.className = 'rail-folder-row';
      row.innerHTML = `
        <button type="button" class="rail-item${activeFolderId === fld.id ? ' active' : ''}">
          <span class="rail-folder-dot" style="background:${fld.color}"></span>
          <span class="rail-item-label"></span>
          <span class="rail-count">${cnt}</span>
        </button>
        <button type="button" class="rail-folder-del" title="Elimina cartella">×</button>
      `;
      row.querySelector('.rail-item-label').textContent = fld.name;
      row.querySelector('.rail-item').addEventListener('click', () => {
        homeActiveTab = `folder:${fld.id}`;
        renderHomeView();
      });
      row.querySelector('.rail-folder-del').addEventListener('click', (e) => {
        e.stopPropagation();
        const backupFolder = { ...fld };
        const backupMap = { ...homeMeta.projectFolders };
        homeMeta.folders = homeMeta.folders.filter((f) => f.id !== fld.id);
        for (const [k, v] of Object.entries(homeMeta.projectFolders)) {
          if (v === fld.id) delete homeMeta.projectFolders[k];
        }
        if (homeActiveTab === `folder:${fld.id}`) homeActiveTab = 'projects';
        saveHomeMeta();
        renderHomeView();
        showToast(`Cartella "${backupFolder.name}" eliminata`, {
          label: 'Annulla',
          onClick: () => {
            homeMeta.folders.push(backupFolder);
            homeMeta.projectFolders = backupMap;
            saveHomeMeta();
            renderHomeView();
          },
        });
      });
      railFoldersList.appendChild(row);
    });
  }

  function renderResumeCard(allProjects) {
    if (!homeResumeCard) return;
    const latest = allProjects[0];
    if (!latest) {
      homeResumeCard.innerHTML = `
        <div class="resume-preview">
          <svg viewBox="0 0 260 150" xmlns="http://www.w3.org/2000/svg">
            <ellipse cx="130" cy="30" rx="50" ry="18" fill="#eff6ff" stroke="#2563eb" stroke-width="2.5"/>
            <line x1="130" y1="48" x2="130" y2="70" stroke="#71717a" stroke-width="2"/>
            <rect x="74" y="70" width="112" height="32" rx="5" fill="#eff6ff" stroke="#2563eb" stroke-width="2.5"/>
            <line x1="130" y1="102" x2="130" y2="120" stroke="#71717a" stroke-width="2"/>
            <ellipse cx="130" cy="134" rx="44" ry="14" fill="#ecfdf5" stroke="#10b981" stroke-width="2.5"/>
          </svg>
        </div>
        <div class="resume-info">
          <div>
            <div class="resume-eyebrow">Inizia qui</div>
            <div class="resume-title">Crea il tuo primo flowchart</div>
            <div class="resume-sub">Disegna, simula passo-passo o esercitati sul codice C e Python.</div>
          </div>
          <div class="resume-actions">
            <button type="button" class="tool-btn primary" id="resume-btn-start">Nuovo flowchart</button>
            <button type="button" class="tool-btn" id="resume-btn-tpl">Esplora modelli</button>
          </div>
        </div>
      `;
      homeResumeCard.querySelector('#resume-btn-start')?.addEventListener('click', () => createBlankProject(true));
      homeResumeCard.querySelector('#resume-btn-tpl')?.addEventListener('click', () => { homeActiveTab = 'templates'; renderHomeView(); });
      return;
    }

    const nCount = (latest.nodes || []).filter((n) => n.type !== 'junction').length;
    const traccia = (latest.problemText || '').trim();
    homeResumeCard.innerHTML = `
      <div class="resume-preview" title="Apri progetto">${buildThumbnailSvg(latest)}</div>
      <div class="resume-info">
        <div>
          <div class="resume-eyebrow">Continua da dove avevi lasciato</div>
          <div class="resume-title"></div>
          <div class="resume-sub">${nCount} ${nCount === 1 ? 'blocco' : 'blocchi'} · ${formatRelativeDate(latest.updatedAt)}</div>
          ${traccia ? '<div class="resume-traccia"></div>' : ''}
        </div>
        <div class="resume-actions">
          <button type="button" class="tool-btn primary" id="resume-btn-open">Apri</button>
          <button type="button" class="tool-btn" id="resume-btn-sim">Esegui</button>
          <button type="button" class="tool-btn" id="resume-btn-code">Codice</button>
        </div>
      </div>
    `;
    homeResumeCard.querySelector('.resume-title').textContent = latest.title || 'Senza titolo';
    if (traccia) homeResumeCard.querySelector('.resume-traccia').textContent = traccia;
    const openLatest = () => { loadDocumentObject(latest, true); showToast(`Aperto: ${latest.title || 'Flowchart'}`); };
    homeResumeCard.querySelector('.resume-preview')?.addEventListener('click', openLatest);
    homeResumeCard.querySelector('#resume-btn-open')?.addEventListener('click', openLatest);
    homeResumeCard.querySelector('#resume-btn-sim')?.addEventListener('click', () => {
      loadDocumentObject(latest, true);
      openSimulator(false);
    });
    homeResumeCard.querySelector('#resume-btn-code')?.addEventListener('click', () => {
      loadDocumentObject(latest, true);
      setCodePaneOpen(true);
    });
  }

  function renderHomeView() {
    if (!homeProjectsGrid || !homeTemplatesGrid) return;
    const query = (homeSearchInput?.value || '').trim().toLowerCase();
    const allProjects = getLibrary();
    const favSet = new Set(homeMeta.favorites);
    const allTemplates = window.FlowExamples || [];

    // Update sidebar counts & folders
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

    // Show Studio Hero only on Home when not searching
    homeStudioHero?.classList.toggle('hidden', Boolean(query) || homeActiveTab !== 'projects');
    if (!query && homeActiveTab === 'projects') renderResumeCard(allProjects);

    homeProjectsSection?.classList.toggle('hidden', isTemplatesOnly && !query);
    homeTemplatesSection?.classList.toggle('hidden', (isFavorites || Boolean(activeFolder)) && !query);
    if (btnBackToEditor) btnBackToEditor.classList.toggle('hidden', state.nodes.length === 0 && state.title === 'Nuovo Flowchart');

    // Sync active sidebar tab
    document.querySelectorAll('[data-home-tab]').forEach((el) => {
      el.classList.toggle('active', el.dataset.homeTab === homeActiveTab);
    });

    // Sync sort & view controls
    if (homeSortSelect) homeSortSelect.value = homeMeta.sortBy;
    document.querySelectorAll('.home-view-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.viewMode === homeMeta.viewMode);
    });
    homeProjectsGrid.classList.toggle('view-list', homeMeta.viewMode === 'list');

    if (homeProjectsHeading) {
      if (isFavorites) homeProjectsHeading.textContent = 'Preferiti';
      else if (activeFolder) homeProjectsHeading.textContent = activeFolder.name;
      else homeProjectsHeading.textContent = 'Aperti di recente';
    }

    // 1. Filter & Sort User Projects
    let projects = allProjects.filter((p) => {
      if (query && !(p.title || '').toLowerCase().includes(query) && !(p.problemText || '').toLowerCase().includes(query)) return false;
      if (isFavorites && !favSet.has(p.docId)) return false;
      if (activeFolder && homeMeta.projectFolders[p.docId] !== activeFolder.id) return false;
      return true;
    });

    projects.sort((a, b) => {
      const fa = favSet.has(a.docId) ? 1 : 0;
      const fb = favSet.has(b.docId) ? 1 : 0;
      if (!isFavorites && fa !== fb) return fb - fa;
      if (homeMeta.sortBy === 'name') return (a.title || '').localeCompare(b.title || '', 'it');
      if (homeMeta.sortBy === 'blocks') {
        const na = (a.nodes || []).filter((n) => n.type !== 'junction').length;
        const nb = (b.nodes || []).filter((n) => n.type !== 'junction').length;
        return nb - na;
      }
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
      inp.type = 'text';
      inp.className = 'project-title-input';
      inp.value = orig;
      inp.maxLength = 80;
      titleEl.textContent = '';
      titleEl.appendChild(inp);
      inp.focus();
      inp.select();

      let done = false;
      const finish = (commit) => {
        if (done) return;
        done = true;
        const next = inp.value.trim();
        if (commit && next && next !== orig) {
          const list = getLibrary();
          const item = list.find((p) => p.docId === proj.docId);
          if (item) {
            item.title = next;
            item.updatedAt = new Date().toISOString();
            setLibrary(list);
            window.FlowCollab?.saveProjectToNativeDisk?.(item);
          }
          if (state.docId === proj.docId) {
            state.title = next;
            docTitleInput.value = next;
          }
          proj.title = next;
        }
        titleEl.textContent = proj.title || 'Senza titolo';
      };

      inp.addEventListener('click', (e) => e.stopPropagation());
      inp.addEventListener('blur', () => finish(true));
      inp.addEventListener('keydown', (e) => {
        e.stopPropagation();
        if (e.key === 'Enter') { e.preventDefault(); finish(true); }
        else if (e.key === 'Escape') { e.preventDefault(); finish(false); }
      });
    }

    if (projects.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'home-empty-card';
      empty.textContent = query
        ? 'Nessun progetto trovato.'
        : (isFavorites ? 'Nessun preferito: clicca la stella su un progetto per fissarlo qui.' : (activeFolder ? 'Cartella vuota: usa "Cartella" su un progetto per spostarlo qui.' : 'Nessun progetto recente.'));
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
          clone.docId = uid('doc');
          clone.title = `${proj.title || 'Flowchart'} (copia)`;
          clone.updatedAt = new Date().toISOString();
          list.unshift(clone);
          setLibrary(list);
          renderHomeView();
          showToast('Progetto duplicato');
        };
        const doDel = () => {
          const backupProj = JSON.parse(JSON.stringify(proj));
          const prevFolder = homeMeta.projectFolders[proj.docId];
          const wasFav = homeMeta.favorites.includes(proj.docId);
          const list = getLibrary().filter((p) => p.docId !== proj.docId);
          setLibrary(list);
          delete homeMeta.projectFolders[proj.docId];
          homeMeta.favorites = homeMeta.favorites.filter((id) => id !== proj.docId);
          saveHomeMeta();
          window.FlowCollab?.deleteNativeProject?.(proj.docId);
          renderHomeView();
          showToast(`"${backupProj.title || 'Progetto'}" eliminato`, {
            label: 'Annulla',
            onClick: () => {
              const cur = getLibrary().filter((p) => p.docId !== backupProj.docId);
              cur.unshift(backupProj);
              setLibrary(cur);
              if (prevFolder) homeMeta.projectFolders[backupProj.docId] = prevFolder;
              if (wasFav && !homeMeta.favorites.includes(backupProj.docId)) homeMeta.favorites.push(backupProj.docId);
              saveHomeMeta();
              renderHomeView();
            },
          });
        };

        if (homeMeta.viewMode === 'list') {
          card.className = 'project-card list-row';
          card.innerHTML = `
            <div class="list-thumb">${buildThumbnailSvg(proj)}</div>
            <div class="list-info">
              <div class="project-meta-row">
                <div class="project-title editable-title" title="Clicca per rinominare"></div>
                ${folderTag}
                ${collabs}
              </div>
              <div class="project-sub">${nCount} ${nCount === 1 ? 'blocco' : 'blocchi'} · ${formatRelativeDate(proj.updatedAt)}</div>
            </div>
            <div class="list-actions">
              <button type="button" class="card-star-btn${isStarred ? ' starred' : ''}" title="Preferito">${starSvg(isStarred)}</button>
              <button type="button" class="list-act-btn btn-proj-folder">Cartella</button>
              <button type="button" class="list-act-btn btn-proj-dup">Duplica</button>
              <button type="button" class="list-act-btn danger btn-proj-del" title="Elimina">×</button>
            </div>
          `;
        } else {
          card.className = 'project-card';
          card.innerHTML = `
            <div class="project-thumb">
              ${roBadge}
              <div class="card-top-actions">
                <button type="button" class="card-star-btn${isStarred ? ' starred' : ''}" title="Preferito">${starSvg(isStarred)}</button>
                <button type="button" class="card-more-btn" title="Azioni">${moreSvg}</button>
                <div class="card-more-menu hidden">
                  <button type="button" class="btn-proj-folder">Sposta in cartella</button>
                  <button type="button" class="btn-proj-dup">Duplica</button>
                  <button type="button" class="danger btn-proj-del">Elimina</button>
                </div>
              </div>
              ${buildThumbnailSvg(proj)}
            </div>
            <div class="project-meta">
              <div class="project-meta-row">
                <div class="project-title editable-title" title="Clicca per rinominare"></div>
                ${folderTag}
                ${collabs}
              </div>
              <div class="project-sub">${nCount} ${nCount === 1 ? 'blocco' : 'blocchi'} · ${formatRelativeDate(proj.updatedAt)}</div>
            </div>
          `;
        }

        const titleEl = card.querySelector('.project-title');
        titleEl.textContent = proj.title || 'Senza titolo';
        titleEl.addEventListener('click', (ev) => {
          ev.stopPropagation();
          startInlineCardRename(titleEl, proj);
        });

        const moreBtn = card.querySelector('.card-more-btn');
        const moreMenu = card.querySelector('.card-more-menu');
        moreBtn?.addEventListener('click', (ev) => {
          ev.stopPropagation();
          const willOpen = moreMenu.classList.contains('hidden');
          document.querySelectorAll('.card-more-menu').forEach((m) => m.classList.add('hidden'));
          document.querySelectorAll('.card-more-btn').forEach((b) => b.classList.remove('open'));
          if (willOpen) {
            moreMenu.classList.remove('hidden');
            moreBtn.classList.add('open');
          }
        });

        card.addEventListener('click', (ev) => {
          if (ev.target.closest('button, input, .card-more-menu, .editable-title')) return;
          doOpen();
        });
        card.querySelector('.card-star-btn')?.addEventListener('click', (ev) => { ev.stopPropagation(); toggleFavorite(proj.docId); });
        card.querySelector('.btn-proj-folder')?.addEventListener('click', (ev) => { ev.stopPropagation(); assignProjectFolder(proj); });
        card.querySelector('.btn-proj-dup')?.addEventListener('click', (ev) => { ev.stopPropagation(); doDup(); });
        card.querySelector('.btn-proj-del')?.addEventListener('click', (ev) => { ev.stopPropagation(); doDel(); });
        homeProjectsGrid.appendChild(card);
      });
    }

    // 2. Templates Grid (compact strip of 4 on Home, full catalog on Templates tab or search)
    const filteredTemplates = allTemplates.filter((ex) => !query || `${ex.title} ${ex.category} ${ex.description}`.toLowerCase().includes(query));
    const templatesToShow = (!isTemplatesOnly && !query) ? filteredTemplates.slice(0, 4) : filteredTemplates;
    if (homeTemplatesHeading) homeTemplatesHeading.textContent = isTemplatesOnly ? 'Tutti i modelli' : 'Modelli pronti';
    if (btnSeeAllTemplates) btnSeeAllTemplates.classList.toggle('hidden', isTemplatesOnly || Boolean(query) || filteredTemplates.length <= 4);

    homeTemplatesGrid.innerHTML = '';
    templatesToShow.forEach((ex) => {
      const card = document.createElement('article');
      card.className = 'project-card template-card';
      card.innerHTML = `
        <div class="project-thumb">
          <span class="template-badge">${ex.category}</span>
          ${buildThumbnailSvg(ex.doc)}
          <div class="project-thumb-overlay">
            <button type="button" class="thumb-btn primary btn-tpl-use">Usa modello</button>
            <button type="button" class="thumb-btn btn-tpl-run">Simula</button>
          </div>
        </div>
        <div class="project-meta">
          <div class="project-title"></div>
          <div class="project-sub"></div>
        </div>
      `;
      card.querySelector('.project-title').textContent = ex.title;
      card.querySelector('.project-sub').textContent = ex.description;
      const openTemplate = (runSim) => {
        const copy = JSON.parse(JSON.stringify(ex.doc));
        copy.docId = uid('doc');
        loadDocumentObject(copy, true);
        if (runSim) openSimulator(false);
        showToast(`Modello aperto: ${ex.title}`);
      };
      card.addEventListener('click', (ev) => { if (!ev.target.closest('button')) openTemplate(false); });
      card.querySelector('.btn-tpl-use').addEventListener('click', () => openTemplate(false));
      card.querySelector('.btn-tpl-run').addEventListener('click', () => openTemplate(true));
      homeTemplatesGrid.appendChild(card);
    });
  }

  // Wire new Home controls (Folders, Sort, Grid/List, See All Templates)
  document.getElementById('btn-new-folder')?.addEventListener('click', async () => {
    const name = await window.FlowDialog.prompt({
      title: 'Nuova cartella',
      message: 'Dai un nome alla nuova cartella:',
      placeholder: 'es. Vettori, Cicli, Esami',
      confirmText: 'Crea cartella',
    });
    if (!name || !name.trim()) return;
    const color = FOLDER_COLORS[homeMeta.folders.length % FOLDER_COLORS.length];
    const fld = { id: uid('fld'), name: name.trim().slice(0, 28), color };
    homeMeta.folders.push(fld);
    saveHomeMeta();
    homeActiveTab = `folder:${fld.id}`;
    renderHomeView();
  });
  homeSortSelect?.addEventListener('change', () => {
    homeMeta.sortBy = homeSortSelect.value;
    saveHomeMeta();
    renderHomeView();
  });
  document.querySelectorAll('.home-view-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      homeMeta.viewMode = btn.dataset.viewMode === 'list' ? 'list' : 'grid';
      saveHomeMeta();
      renderHomeView();
    });
  });
  btnSeeAllTemplates?.addEventListener('click', () => {
    homeActiveTab = 'templates';
    renderHomeView();
  });
  document.addEventListener('click', (e) => {
    if (!e.target.closest?.('.card-top-actions')) {
      document.querySelectorAll('.card-more-menu').forEach((m) => m.classList.add('hidden'));
      document.querySelectorAll('.card-more-btn').forEach((b) => b.classList.remove('open'));
    }
  });

  function showHomeView(tab = 'projects') {
    if (tab === 'templates' && window.FlowSettings?.isSchoolBlocked?.('templates')) tab = 'projects';
    closeInlineEditor(true);
    closePortQuickMenu();
    closeContextMenu();
    stopSimulator(true);
    if (state.nodes.length > 0) syncCurrentDocToProjects(serializeDocument());
    homeActiveTab = tab;
    editorView?.classList.add('hidden');
    homeView?.classList.remove('hidden');
    homeView?.classList.remove('view-enter');
    void homeView?.offsetWidth;
    homeView?.classList.add('view-enter');
    try { sessionStorage.setItem('flowdraw_view', 'home'); } catch (_) {}
    renderHomeView();
  }

  function showEditorView() {
    homeView?.classList.add('hidden');
    editorView?.classList.remove('hidden');
    editorView?.classList.remove('view-enter');
    void editorView?.offsetWidth;
    editorView?.classList.add('view-enter');
    try { sessionStorage.setItem('flowdraw_view', 'editor'); } catch (_) {}
    requestAnimationFrame(() => {
      updateViewportTransform();
      renderMinimap();
    });
  }

  function createBlankProject(withStarter = false) {
    stopSimulator(true);
    const nodes = [];
    if (withStarter) {
      nodes.push(createNodeData('vartable', 200, 140));
      nodes.push(createNodeData('oval', 540, 100, 'INIZIO'));
    }
    loadDocumentObject({
      format: 'flowdraw',
      version: 3,
      docId: uid('doc'),
      title: 'Nuovo Flowchart',
      problemText: '',
      arrowMode: 'auto',
      nodes,
      edges: [],
    }, true);
    showToast('Nuovo progetto creato');
  }

  btnGoHome?.addEventListener('click', () => showHomeView('projects'));
  btnBackToEditor?.addEventListener('click', showEditorView);
  homeSearchInput?.addEventListener('input', renderHomeView);
  document.querySelectorAll('[data-home-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      homeActiveTab = btn.dataset.homeTab;
      renderHomeView();
    });
  });
  document.getElementById('rail-btn-create')?.addEventListener('click', () => createBlankProject(false));
  document.getElementById('rail-btn-import-code')?.addEventListener('click', openImportCodeModal);
  document.getElementById('rail-btn-open-file')?.addEventListener('click', () => { fileInput.value = ''; fileInput.click(); });
  document.getElementById('rail-btn-settings')?.addEventListener('click', () => window.FlowSettings?.openSettingsModal());
  document.getElementById('rail-btn-theme')?.addEventListener('click', () => {
    if (!window.FlowSettings) return;
    const next = window.FlowSettings.resolveTheme() === 'dark' ? 'light' : 'dark';
    window.FlowSettings.set('theme', next);
  });
  document.getElementById('quick-tile-blank')?.addEventListener('click', () => createBlankProject(false));
  document.getElementById('quick-tile-notebook')?.addEventListener('click', () => createBlankProject(true));
  document.getElementById('quick-tile-join')?.addEventListener('click', () => {
    showEditorView();
    window.FlowCollab?.openPopover?.();
    setTimeout(() => document.getElementById('collab-join-input')?.focus(), 60);
  });
  document.getElementById('quick-tile-code')?.addEventListener('click', openImportCodeModal);

  // Empty state quick-start buttons
  document.getElementById('btn-quick-start-inizio')?.addEventListener('click', () => {
    const rect = svg.getBoundingClientRect();
    const center = screenToWorld(rect.left + rect.width / 2, rect.top + 120);
    const n = addNode('oval', center.x, center.y, 'INIZIO');
    if (n) {
      setSingleSelection(n.id);
      render();
    }
  });
  document.getElementById('btn-quick-import-code')?.addEventListener('click', openImportCodeModal);
  document.getElementById('btn-quick-open-home')?.addEventListener('click', () => showHomeView('templates'));

  // =========================================================================
  // COMMAND PALETTE (Ctrl+K / Ctrl+/)
  // =========================================================================
  let cmdActiveIdx = 0;
  let cmdFiltered = [];

  function getCommandEntries() {
    const rect = svg.getBoundingClientRect();
    const center = screenToWorld(rect.left + rect.width / 2, rect.top + rect.height / 2);
    const blocked = (f) => !!window.FlowSettings?.isSchoolBlocked?.(f);
    const isRO = !!window.FlowCollab?.isReadOnly?.();
    const spawn = (type, label) => ({
      title: `Inserisci: ${label}`,
      group: 'Blocchi',
      run: () => {
        if (guardReadOnly()) return;
        showEditorView();
        const pos = findSmartSpawnPosition(type, center.x, center.y);
        const n = addNode(type, pos.x, pos.y);
        if (type !== 'vartable' && type !== 'connector') openInlineEditor(n.id);
      },
    });
    const list = [
      { title: 'Vai alla Home', group: 'Navigazione', run: () => showHomeView('projects') },
      ...(!blocked('templates') ? [{ title: 'Apri Modelli pronti', group: 'Navigazione', run: () => showHomeView('templates') }] : []),
      ...(!blocked('simulator') ? [{ title: 'Esegui flowchart', group: 'Esecuzione', kbd: 'F5', run: () => { showEditorView(); openSimulator(false); } }] : []),
      ...(!blocked('codepane') ? [{ title: 'Mostra o nascondi Codice', group: 'Codice', run: () => { showEditorView(); setCodePaneOpen(codePane?.classList.contains('hidden')); } }] : []),
      ...(!blocked('import') && !isRO ? [{ title: 'Importa da codice', group: 'Codice', run: openImportCodeModal }] : []),
      ...(!isRO ? [{ title: 'Riordina blocchi', group: 'Layout', kbd: 'Ctrl+Shift+L', run: autoLayoutFlowchart }] : []),
      { title: 'Cambia sfondo foglio', group: 'Vista', run: cycleGridStyle },
      { title: 'Mostra o nascondi Proprietà blocco', group: 'Vista', run: () => document.getElementById('inspector')?.classList.toggle('hidden') },
      { title: 'Configurazione guidata', group: 'Sistema', run: () => window.FlowSettings?.openOnboarding() },
      { title: 'Modalità Scuola / Docente', group: 'Sistema', run: () => window.FlowSettings?.openSchoolSettings?.() },
      { title: 'Cambia tema Chiaro / Scuro', group: 'Aspetto', run: () => {
        if (!window.FlowSettings) return;
        const next = window.FlowSettings.resolveTheme() === 'dark' ? 'light' : 'dark';
        window.FlowSettings.set('theme', next);
      } },
      { title: 'Esporta immagine PNG', group: 'Esporta', run: () => btnExportPng.click() },
      { title: 'Esporta immagine SVG', group: 'Esporta', run: () => btnExportSvg.click() },
      { title: 'Esporta testo diagramma', group: 'Esporta', run: openMermaidExport },
      ...(!blocked('share') ? [{ title: 'Condividi Link e QR', group: 'Esporta', run: () => window.FlowSettings?.openShareModal() }] : []),
      { title: 'Stampa o PDF', group: 'Esporta', run: () => btnPrintDiagram?.click() },
      { title: 'Mostra o nascondi Mappa', group: 'Vista', run: () => btnToggleMinimap?.click() },
      { title: 'Adatta alla vista', group: 'Vista', kbd: 'Ctrl+0', run: zoomToFit },
      { title: 'Apri Note', group: 'Note', run: () => window.FlowSettings?.openNotesBinder() },
      { title: 'Apri Impostazioni', group: 'Sistema', run: () => window.FlowSettings?.openSettingsModal() },
      { title: 'Salva file', group: 'File', kbd: 'Ctrl+S', run: saveToFile },
      { title: 'Nuovo flowchart vuoto', group: 'File', run: () => createBlankProject(false) },
    ];
    if (!isRO) {
      list.push(
        spawn('oval', 'Inizio / Fine'),
        spawn('rect', 'Processo'),
        spawn('input', "Input '"),
        spawn('output', 'Output °'),
        spawn('diamond', 'Condizione'),
        spawn('for', 'Ciclo For'),
        spawn('vartable', 'Tabella Variabili'),
        spawn('connector', 'Connettore'),
        spawn('note', 'Nota')
      );
    }
    return list;
  }

  function renderCommandPalette() {
    if (!cmdPaletteList || !cmdPaletteInput) return;
    const q = cmdPaletteInput.value.trim().toLowerCase();
    const all = getCommandEntries();
    const icons = {
      Navigazione: '🏠', Esecuzione: '▶', Codice: '💻', Layout: '✨',
      Vista: '👁', Aspetto: '🎨', Esporta: '📤', Note: '📝',
      Sistema: '⚙', File: '📁', Blocchi: '＋',
    };
    cmdFiltered = q
      ? all.filter((c) => `${c.title} ${c.group}`.toLowerCase().includes(q))
      : all.filter((c) => c.group !== 'Blocchi');
    cmdActiveIdx = clamp(cmdActiveIdx, 0, Math.max(0, cmdFiltered.length - 1));

    cmdPaletteList.innerHTML = '';
    if (cmdFiltered.length === 0) {
      cmdPaletteList.innerHTML = '<div class="cmd-empty">Nessun comando trovato.</div>';
      return;
    }

    // Group visually by category so it is calm and easy to scan
    const groups = new Map();
    cmdFiltered.forEach((item, idx) => {
      if (!groups.has(item.group)) groups.set(item.group, []);
      groups.get(item.group).push({ item, idx });
    });

    for (const [grpName, entries] of groups.entries()) {
      const hdr = document.createElement('div');
      hdr.className = 'cmd-section-hdr';
      hdr.textContent = grpName;
      cmdPaletteList.appendChild(hdr);

      for (const { item, idx } of entries) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `cmd-item${idx === cmdActiveIdx ? ' active' : ''}`;
        btn.dataset.cmdIdx = String(idx);
        const ico = icons[item.group] || '•';
        btn.innerHTML = `<span class="cmd-item-main"><span class="cmd-icon-badge">${ico}</span><span></span></span>${item.kbd ? `<kbd>${item.kbd}</kbd>` : ''}`;
        btn.querySelector('.cmd-item-main > span:last-child').textContent = item.title;
        btn.addEventListener('mouseenter', () => {
          cmdActiveIdx = idx;
          cmdPaletteList.querySelectorAll('.cmd-item').forEach((el) => el.classList.toggle('active', Number(el.dataset.cmdIdx) === idx));
        });
        btn.addEventListener('click', () => {
          closeCommandPalette();
          item.run();
        });
        cmdPaletteList.appendChild(btn);
      }
    }
  }

  function openCommandPalette() {
    if (!cmdPaletteModal || !cmdPaletteInput) return;
    closeContextMenu();
    closePortQuickMenu();
    cmdPaletteInput.value = '';
    cmdActiveIdx = 0;
    renderCommandPalette();
    cmdPaletteModal.classList.remove('hidden');
    setTimeout(() => cmdPaletteInput.focus(), 0);
  }

  function closeCommandPalette() {
    if (cmdPaletteModal) cmdPaletteModal.classList.add('hidden');
  }

  btnCmdPalette?.addEventListener('click', openCommandPalette);
  cmdPaletteModal?.addEventListener('click', (e) => { if (e.target === cmdPaletteModal) closeCommandPalette(); });
  cmdPaletteInput?.addEventListener('input', () => { cmdActiveIdx = 0; renderCommandPalette(); });
  cmdPaletteInput?.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (cmdFiltered.length > 0) { cmdActiveIdx = (cmdActiveIdx + 1) % cmdFiltered.length; renderCommandPalette(); }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (cmdFiltered.length > 0) { cmdActiveIdx = (cmdActiveIdx - 1 + cmdFiltered.length) % cmdFiltered.length; renderCommandPalette(); }
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (cmdFiltered[cmdActiveIdx]) {
        const act = cmdFiltered[cmdActiveIdx];
        closeCommandPalette();
        act.run();
      }
    } else if (e.key === 'Escape') {
      e.preventDefault();
      closeCommandPalette();
    }
  });

  // Wire Traccia compartment textarea
  const tracciaTextarea = document.getElementById('traccia-textarea');
  if (tracciaTextarea) {
    tracciaTextarea.addEventListener('input', () => {
      if (guardReadOnly()) { tracciaTextarea.value = state.problemText; return; }
      state.problemText = tracciaTextarea.value;
      autosave();
    });
    tracciaTextarea.addEventListener('change', () => {
      if (guardReadOnly()) return;
      pushHistory();
    });
  }

  // Native Desktop project hydration hook (called by Rust FlowDraw.exe on startup)
  window.__hydrateNativeProjects = (nativeDocs) => {
    if (!Array.isArray(nativeDocs) || nativeDocs.length === 0) return;
    const list = getLibrary();
    const known = new Set(list.map((p) => p.docId));
    let added = 0;
    for (const raw of nativeDocs) {
      if (raw && raw.docId && !known.has(raw.docId) && Array.isArray(raw.nodes)) {
        list.push(raw);
        known.add(raw.docId);
        added++;
      }
    }
    if (added > 0) {
      list.sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')));
      setLibrary(list);
      if (isHomeVisible()) renderHomeView();
    }
  };

  // --- Initial Load ---
  function init() {
    if (window.FlowSettings) {
      window.FlowSettings.init({
        onApply: (cfg) => {
          if (cfg && cfg.defaultCodeLang) {
            activeCodeLang = cfg.defaultCodeLang;
            codePaneTabs?.querySelectorAll('.code-tab').forEach((t) => t.classList.toggle('active', t.dataset.lang === activeCodeLang));
          }
          render();
          if (isHomeVisible()) renderHomeView();
        },
        getDoc: () => serializeDocument(),
        loadDoc: (d) => loadDocumentObject(d, true),
        getNodes: () => state.nodes,
        addNote: () => {
          const rect = svg.getBoundingClientRect();
          const center = screenToWorld(rect.left + rect.width / 2, rect.top + rect.height / 2);
          const pos = findSmartSpawnPosition('note', center.x, center.y);
          return addNode('note', pos.x, pos.y, '');
        },
        focusNode: (id) => focusAndSelectNode(id),
        deleteNode: (id) => {
          state.nodes = state.nodes.filter((n) => n.id !== id);
          state.edges = state.edges.filter((e) => e.from !== id && e.to !== id);
          clearSelection();
          pushHistory();
          render();
        },
        clearHistory: () => {
          const cur = state.history[state.historyIndex];
          state.history = cur ? [cur] : [];
          state.historyIndex = state.history.length - 1;
          updateHistoryButtons();
          showToast('Cronologia svuotata');
        },
        getHistoryInfo: () => ({ count: state.history.length, index: state.historyIndex }),
        commitHistory: () => pushHistory(),
        autosave: () => autosave(),
        showToast,
      });
    }

    let loaded = false;
    let openedFromShare = false;
    const sharedDoc = window.FlowSettings ? window.FlowSettings.tryDecodeShareHash() : null;
    if (sharedDoc) {
      state.docId = uid('doc');
      state.title = sharedDoc.title;
      state.problemText = sharedDoc.problemText || '';
      state.arrowMode = sharedDoc.arrowMode || 'auto';
      state.nodes = sharedDoc.nodes;
      state.edges = sharedDoc.edges;
      docTitleInput.value = state.title;
      selectArrowMode.value = state.arrowMode;
      if (tracciaTextarea) tracciaTextarea.value = state.problemText;
      loaded = true;
      openedFromShare = true;
      showToast('Flowchart condiviso caricato dal link!');
    } else {
      try {
        const saved = localStorage.getItem(AUTOSAVE_KEY);
        if (saved) {
          const parsed = window.FlowSettings?.inflateDocument ? window.FlowSettings.inflateDocument(JSON.parse(saved)) : JSON.parse(saved);
          if (parsed && Array.isArray(parsed.nodes) && Array.isArray(parsed.edges)) {
            state.docId = parsed.docId || uid('doc');
            state.title = parsed.title || 'Nuovo Flowchart';
            state.problemText = parsed.problemText || '';
            state.arrowMode = parsed.arrowMode || 'auto';
            state.codeMode = parsed.codeMode === 'auto' || parsed.codeMode === 'practice' ? parsed.codeMode : null;
            state.codeDrafts = parsed.codeDrafts && typeof parsed.codeDrafts === 'object' ? { ...parsed.codeDrafts } : {};
            state.nodes = parsed.nodes;
            state.edges = parsed.edges;
            docTitleInput.value = state.title;
            selectArrowMode.value = state.arrowMode;
            if (tracciaTextarea) tracciaTextarea.value = state.problemText;
            loaded = true;
          }
        }
      } catch (_) {}
    }

    pushHistory();
    render();
    runValidationCheck();

    // Initialize Real-Time Collaboration Engine (Rust WS / Free Cloud Relay)
    let joinedRoom = false;
    if (window.FlowCollab) {
      window.FlowCollab.init({
        worldToScreen: (wx, wy) => ({
          x: wx * state.zoom + state.panX,
          y: wy * state.zoom + state.panY,
        }),
        getNodeRectScreen: (nid) => {
          const n = getNode(nid);
          if (!n) return null;
          return {
            x: n.x * state.zoom + state.panX,
            y: n.y * state.zoom + state.panY,
            w: n.width * state.zoom,
            h: n.height * state.zoom,
          };
        },
        getCompactDoc: () => {
          const full = serializeDocument();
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
            docTitleInput.value = state.title;
            selectArrowMode.value = state.arrowMode;
            if (tracciaTextarea) tracciaTextarea.value = state.problemText;
            syncPrimarySelection();
            render();
          } catch (_) {}
        },
        getCurrentDocId: () => state.docId,
        panToWorldPoint: (wx, wy) => {
          const rect = canvasWrapper.getBoundingClientRect();
          state.panX = rect.width / 2 - wx * state.zoom;
          state.panY = rect.height / 2 - wy * state.zoom;
          updateViewportTransform();
        },
        panToNodeId: (nid) => {
          const n = getNode(nid);
          if (!n) return;
          const rect = canvasWrapper.getBoundingClientRect();
          state.panX = rect.width / 2 - (n.x + n.width / 2) * state.zoom;
          state.panY = rect.height / 2 - (n.y + n.height / 2) * state.zoom;
          updateViewportTransform();
        },
        showToast,
      });
      joinedRoom = window.FlowCollab.tryJoinFromHash();
    }

    let lastView = 'home';
    try { lastView = sessionStorage.getItem('flowdraw_view') || 'home'; } catch (_) {}

    if (joinedRoom || openedFromShare || lastView === 'editor') {
      showEditorView();
      if (loaded && state.nodes.length > 0 && !joinedRoom) zoomToFit();
    } else {
      showHomeView('projects');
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

    // Intercept programmatic sel.value = '...' so trigger always stays in sync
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
