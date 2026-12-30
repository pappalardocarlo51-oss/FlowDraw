(() => {
  'use strict';

  const SETTINGS_KEY = 'flowdraw_settings_v1';
  const APP_VERSION = '1.5.0';

  const DEFAULT_SETTINGS = {
    theme: 'light',            // 'light' | 'dark' | 'system'
    gridStyle: 'dots',         // 'dots' | 'squares' | 'none'
    diagramStyle: 'classic',   // 'classic' | 'modern' | 'minimal' | 'blueprint' | 'pastel' | 'neon'
    fontFamily: 'Inter',       // 'Inter' | 'System' | 'Mono' | 'Serif' | 'Rounded'
    fontSize: 14,              // 11..22
    colorblind: 'none',        // 'none' | 'deuteranopia' | 'protanopia' | 'tritanopia' | 'high-contrast'
    reducedMotion: false,
    language: 'it',            // 'it' | 'en'
    defaultCodeLang: 'c',      // 'c' | 'python' | 'pseudocode' | 'javascript'
    cMainStyle: 'simple',      // 'simple' (int main()) | 'void' (int main(void))
    defaultArrowMode: 'auto',  // 'auto' | 'all' | 'none'
    lastGridStyle: 'dots',     // remembers last visible grid when toggling off
    codeFontSize: 13,          // 11..22
    onboardingDone: false,     // shows first-run student questionnaire once
    varTriggerChar: '@',       // '@' | '$' | '/' | '#'
    codeSkeletonC: '#include <stdio.h>\n\nint main() {\n    \n    return 0;\n}',
    codeSkeletonPython: '',
    tracciaMode: 'top',        // 'top' | 'side' | 'floating' | 'hidden'
    tracciaExport: true,
    notesControlPos: 'topbar', // 'topbar' | 'floating' | 'settings'
    hideNotes: false,
    showMinimap: true,
    soundFeedback: false,
    hapticFeedback: false,
    zoomSensitivity: 1.0,      // 0.5..2.0
    panSensitivity: 1.0,       // 0.5..2.0
    historyLimit: 60,          // 20..200
    autosaveEnabled: true,
    saveFormat: 'flowdraw',    // 'flowdraw' (compact) | 'json' (verbose)
    updateRepo: 'pappalardocarlo51-oss/FlowDraw',
    defaultFolderLabel: '',
    decimalSeparator: '.',     // '.' | ','
    disabledBlocks: [],
    quickMenuItems: [
      'rect', 'input', 'output', 'diamond', 'for', 'connector', 'end',
    ],
    varTable: {
      title: 'Tabella Variabili',
      font: 'inherit',
      buttonMode: 'both',      // 'rows' | 'cols' | 'both' | 'none'
      headerBg: '#f1f5f9',
      borderColor: '#475569',
      bgColor: '#ffffff',
      textColor: '#0f172a',
    },
  };

  const SHAPE_COLOR_DEFAULTS = {
    rect:          { fill: '#eef2ff', stroke: '#4f46e5', textColor: '#1e293b' },
    rounded:       { fill: '#ecfdf5', stroke: '#10b981', textColor: '#1e293b' },
    oval:          { fill: '#f0f9ff', stroke: '#0284c7', textColor: '#1e293b' },
    diamond:       { fill: '#fffbeb', stroke: '#d97706', textColor: '#1e293b' },
    input:         { fill: '#fdf2f8', stroke: '#db2777', textColor: '#1e293b' },
    output:        { fill: '#f0fdf4', stroke: '#16a34a', textColor: '#1e293b' },
    for:           { fill: '#ecfeff', stroke: '#0891b2', textColor: '#1e293b' },
    while_block:   { fill: '#eff6ff', stroke: '#2563eb', textColor: '#1e293b' },
    dowhile_block: { fill: '#fef3c7', stroke: '#b45309', textColor: '#1e293b' },
    connector:     { fill: '#f5f3ff', stroke: '#7c3aed', textColor: '#5b21b6' },
    vartable:      { fill: '#ffffff', stroke: '#475569', textColor: '#0f172a' },
    prompt:        { fill: 'transparent', stroke: 'transparent', textColor: '#0f172a' },
    parallelogram: { fill: '#fdf2f8', stroke: '#db2777', textColor: '#1e293b' },
    circle:        { fill: '#f5f3ff', stroke: '#7c3aed', textColor: '#1e293b' },
    triangle:      { fill: '#fef2f2', stroke: '#dc2626', textColor: '#1e293b' },
    hexagon:       { fill: '#ecfeff', stroke: '#0891b2', textColor: '#1e293b' },
    cylinder:      { fill: '#f1f5f9', stroke: '#475569', textColor: '#1e293b' },
    note:          { fill: '#fefce8', stroke: '#ca8a04', textColor: '#713f12' },
    junction:      { fill: '#4f46e5', stroke: '#4f46e5', textColor: '#1e293b' },
  };

  const ALL_BLOCKS = [
    { id: 'oval', it: 'Inizio / Fine', en: 'Start / End' },
    { id: 'rect', it: 'Processo', en: 'Process' },
    { id: 'io', it: "Input / Output (' / °)", en: "Input / Output (' / °)" },
    { id: 'diamond', it: 'Rombo (If / While)', en: 'Diamond (If / Loop)' },
    { id: 'for', it: 'Ciclo FOR', en: 'FOR Loop' },
    { id: 'connector', it: 'Connettore', en: 'Connector' },
    { id: 'vartable', it: 'Tab. Variabili', en: 'Var Table' },
    { id: 'prompt', it: 'Testo libero', en: 'Free text' },
    { id: 'note', it: 'Nota', en: 'Note' },
  ];

  const ALL_QUICK_ITEMS = [
    { id: 'rect', it: 'Processo (P)', en: 'Process (P)' },
    { id: 'input', it: "Input ' (I)", en: "Input ' (I)" },
    { id: 'output', it: 'Output ° (O)', en: 'Output ° (O)' },
    { id: 'diamond', it: 'Rombo If / Ciclo (R)', en: 'Diamond If / Loop (R)' },
    { id: 'for', it: 'Ciclo FOR (F)', en: 'FOR Loop (F)' },
    { id: 'connector', it: 'Connettore (C)', en: 'Connector (C)' },
    { id: 'end', it: 'Fine (X)', en: 'End (X)' },
  ];

  const I18N = {
    it: {
      homeBtn: 'Home',
      newBtn: 'Nuovo',
      openBtn: 'Apri',
      saveBtn: 'Salva',
      importCodeBtn: 'Da codice',
      snapBtn: 'Griglia',
      layoutBtn: 'Riordina',
      runBtn: 'Esegui',
      arrowsLbl: 'Punte:',
      arrowsAuto: 'Automatiche',
      arrowsAll: 'Tutte',
      arrowsNone: 'Nessuna',
      codegenBtn: 'Codice',
      exportBtn: 'Esporta',
      notesBtn: 'Note',
      settingsTitle: 'Impostazioni',
      searchPlaceholder: 'Cerca un\'impostazione...',
      shapesHeading: 'Blocchi',
      shapesHint: 'Clicca o trascina sul foglio',
      otherShapes: 'Altre figure',
      inspectorTitle: 'Proprietà',
      tracciaHeading: 'Descrizione / Traccia',
      tracciaPlaceholder: 'Scrivi qui la descrizione o la traccia dell\'algoritmo...',
      notesBinderTitle: 'Raccoglitore di Note',
      notesHideLabel: 'Nascondi note sul foglio',
      notesShowLabel: 'Mostra note sul foglio',
      notesAddBtn: '+ Nuova nota',
      notesEmpty: 'Nessuna nota presente nel flowchart. Clicca "+ Nuova nota" per aggiungerne una.',
      shareTitle: 'Condividi Flowchart (Link & QR Code)',
      catAppearance: 'Aspetto',
      catInterface: 'Spazio di lavoro',
      catEditor: 'Editor e Disegno',
      catVarTable: 'Tabella Variabili',
      catSaveShare: 'File e Condivisione',
      resetBtn: 'Ripristina predefiniti',
      clearHistoryBtn: 'Svuota cronologia',
      pickFolderBtn: 'Scegli cartella...',
      shareOpenBtn: 'Genera Link e QR Code',
      copyLinkBtn: 'Copia link',
    },
    en: {
      homeBtn: 'Home',
      newBtn: 'New',
      openBtn: 'Open',
      saveBtn: 'Save',
      importCodeBtn: 'From code',
      snapBtn: 'Grid',
      layoutBtn: 'Auto-layout',
      runBtn: 'Run',
      arrowsLbl: 'Arrows:',
      arrowsAuto: 'Automatic',
      arrowsAll: 'All',
      arrowsNone: 'None',
      codegenBtn: 'Code',
      exportBtn: 'Export',
      notesBtn: 'Notes',
      settingsTitle: 'Settings',
      searchPlaceholder: 'Search settings...',
      shapesHeading: 'Blocks',
      shapesHint: 'Click or drag onto canvas',
      otherShapes: 'Other shapes',
      inspectorTitle: 'Properties',
      tracciaHeading: 'Description / Prompt',
      tracciaPlaceholder: 'Write the algorithm description or prompt here...',
      notesBinderTitle: 'Notes Binder',
      notesHideLabel: 'Hide notes on canvas',
      notesShowLabel: 'Show notes on canvas',
      notesAddBtn: '+ New note',
      notesEmpty: 'No notes in this flowchart yet. Click "+ New note" to add one.',
      shareTitle: 'Share Flowchart (Link & QR Code)',
      catAppearance: 'Appearance',
      catInterface: 'Workspace',
      catEditor: 'Editor & Drawing',
      catVarTable: 'Variable Table',
      catSaveShare: 'Files & Sharing',
      resetBtn: 'Reset defaults',
      clearHistoryBtn: 'Clear history',
      pickFolderBtn: 'Choose folder...',
      shareOpenBtn: 'Generate Link & QR Code',
      copyLinkBtn: 'Copy link',
    },
  };

  let settings = loadSettings();
  let defaultDirHandle = null;
  let audioCtx = null;
  let hooks = {
    onApply: null,
    getDoc: null,
    loadDoc: null,
    getNodes: null,
    addNote: null,
    focusNode: null,
    deleteNode: null,
    clearHistory: null,
    getHistoryInfo: null,
    commitHistory: null,
    autosave: null,
    showToast: null,
  };

  function deepMerge(base, patch) {
    const out = JSON.parse(JSON.stringify(base));
    if (!patch || typeof patch !== 'object') return out;
    for (const [k, v] of Object.entries(patch)) {
      if (v && typeof v === 'object' && !Array.isArray(v) && out[k] && typeof out[k] === 'object') {
        out[k] = { ...out[k], ...v };
      } else if (v !== undefined) {
        out[k] = v;
      }
    }
    return out;
  }

  function loadSettings() {
    try {
      const raw = localStorage.getItem(SETTINGS_KEY);
      if (raw) {
        const merged = deepMerge(DEFAULT_SETTINGS, JSON.parse(raw));
        // Migrate old quickMenuItems to the clean set if none of the new keys are present
        if (Array.isArray(merged.quickMenuItems)) {
          const validIds = new Set(ALL_QUICK_ITEMS.map((q) => q.id));
          const cleaned = merged.quickMenuItems.filter((id) => validIds.has(id));
          if (cleaned.length < 4) merged.quickMenuItems = [...DEFAULT_SETTINGS.quickMenuItems];
        }
        return merged;
      }
    } catch (_) {}
    return deepMerge(DEFAULT_SETTINGS, null);
  }

  function saveSettings() {
    try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch (_) {}
  }

  function t(key, fallback = '') {
    const dict = I18N[settings.language] || I18N.it;
    return dict[key] || fallback || key;
  }

  function resolveTheme() {
    if (settings.theme === 'system') {
      return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    }
    return settings.theme === 'dark' ? 'dark' : 'light';
  }

  // --- Compact .flowdraw Format (omits default props -> ~55% smaller, 100% readable JSON) ---
  function serializeCompactDoc(doc) {
    const nodes = (doc.nodes || []).map((n) => {
      const def = SHAPE_COLOR_DEFAULTS[n.type] || SHAPE_COLOR_DEFAULTS.rect;
      const out = { id: n.id, type: n.type, x: Math.round(n.x), y: Math.round(n.y), w: Math.round(n.width), h: Math.round(n.height) };
      if (n.text) out.text = n.text;
      if (n.fill && n.fill !== def.fill) out.fill = n.fill;
      if (n.stroke && n.stroke !== def.stroke) out.stroke = n.stroke;
      if (n.textColor && n.textColor !== def.textColor) out.textColor = n.textColor;
      if (n.strokeWidth && n.strokeWidth !== 2) out.sw = n.strokeWidth;
      if (n.customFontSize && n.fontSize) { out.fs = n.fontSize; out.cfs = 1; }
      else if (n.type === 'connector' && n.fontSize && n.fontSize !== 16) out.fs = n.fontSize;
      if (n.type === 'diamond') {
        if (n.truePort && n.truePort !== 'right') out.tp = n.truePort;
        if (n.falsePort && n.falsePort !== 'left') out.fp = n.falsePort;
      }
      if (n.rows) out.rows = n.rows;
      if (n.columns && n.columns.length > 4) out.columns = n.columns;
      return out;
    });

    const edges = (doc.edges || []).map((e) => {
      const out = { id: e.id, from: e.from, fp: e.fromPort, to: e.to, tp: e.toPort };
      if (e.label) out.label = e.label;
      if (e.branch) out.branch = e.branch;
      if (e.isReturn) out.ret = 1;
      if (e.dashed) out.dashed = 1;
      if (e.style && e.style !== 'orthogonal') out.style = e.style;
      if (e.arrow && e.arrow !== 'inherit') out.arrow = e.arrow;
      if (e.stroke && e.stroke !== '#475569') out.stroke = e.stroke;
      if (e.strokeWidth && e.strokeWidth !== 2) out.sw = e.strokeWidth;
      if (Array.isArray(e.waypoints) && e.waypoints.length > 0) {
        out.wp = e.waypoints.map((p) => [Math.round(p.x), Math.round(p.y)]);
      }
      return out;
    });

    const payload = {
      format: 'flowdraw',
      version: 3,
      docId: doc.docId,
      title: doc.title || 'Nuovo Flowchart',
      updatedAt: doc.updatedAt || new Date().toISOString(),
      nodes,
      edges,
    };
    if (doc.problemText) payload.problemText = doc.problemText;
    if (doc.arrowMode && doc.arrowMode !== 'auto') payload.arrowMode = doc.arrowMode;
    if (doc.codeMode === 'auto' || doc.codeMode === 'practice') payload.codeMode = doc.codeMode;
    if (doc.codeDrafts && Object.keys(doc.codeDrafts).length > 0) payload.codeDrafts = doc.codeDrafts;
    return payload;
  }

  function inflateDocument(raw) {
    if (!raw || !Array.isArray(raw.nodes) || !Array.isArray(raw.edges)) {
      throw new Error('Formato file non valido');
    }
    const nodes = raw.nodes.map((n) => {
      const def = SHAPE_COLOR_DEFAULTS[n.type] || SHAPE_COLOR_DEFAULTS.rect;
      const out = {
        id: n.id,
        type: n.type,
        x: Number(n.x) || 0,
        y: Number(n.y) || 0,
        width: Number(n.width ?? n.w) || 160,
        height: Number(n.height ?? n.h) || 72,
        text: n.text || '',
        fill: n.fill || def.fill,
        stroke: n.stroke || def.stroke,
        strokeWidth: Number(n.strokeWidth ?? n.sw) || 2,
        textColor: n.textColor || def.textColor,
        fontSize: Number(n.fontSize ?? n.fs) || (n.type === 'connector' ? 16 : 14),
      };
      if (n.customFontSize || n.cfs) out.customFontSize = true;
      if (n.type === 'diamond') {
        out.truePort = n.truePort || n.tp || 'right';
        out.falsePort = n.falsePort || n.fp || 'left';
      }
      if (n.rows) out.rows = n.rows;
      if (n.columns) out.columns = n.columns;
      return out;
    });

    const edges = raw.edges.map((e) => {
      const out = {
        id: e.id,
        from: e.from,
        fromPort: e.fromPort || e.fp || 'bottom',
        to: e.to,
        toPort: e.toPort || e.tp || 'top',
        label: e.label || '',
        branch: e.branch || null,
        stroke: e.stroke || '#475569',
        strokeWidth: Number(e.strokeWidth ?? e.sw) || 2,
        style: e.style || 'orthogonal',
        dashed: Boolean(e.dashed),
        arrow: e.arrow || 'inherit',
        isReturn: Boolean(e.isReturn || e.ret),
      };
      if (Array.isArray(e.waypoints)) out.waypoints = e.waypoints;
      else if (Array.isArray(e.wp)) out.waypoints = e.wp.map(([x, y]) => ({ x, y }));
      return out;
    });

    return {
      format: 'flowdraw',
      version: raw.version || 3,
      docId: raw.docId,
      title: typeof raw.title === 'string' && raw.title.trim() ? raw.title.trim() : 'Flowchart aperto',
      problemText: typeof raw.problemText === 'string' ? raw.problemText : '',
      arrowMode: raw.arrowMode || 'auto',
      codeMode: raw.codeMode === 'auto' || raw.codeMode === 'practice' ? raw.codeMode : null,
      codeDrafts: raw.codeDrafts && typeof raw.codeDrafts === 'object' ? { ...raw.codeDrafts } : {},
      updatedAt: raw.updatedAt,
      nodes,
      edges,
    };
  }

  // --- Sound & Haptic Feedback ---
  function feedback(kind = 'click') {
    if (settings.hapticFeedback && navigator.vibrate) {
      try { navigator.vibrate(kind === 'error' ? [35, 25, 35] : kind === 'save' ? 25 : 12); } catch (_) {}
    }
    if (!settings.soundFeedback) return;
    try {
      if (!audioCtx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        audioCtx = new AC();
      }
      if (audioCtx.state === 'suspended') audioCtx.resume();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      const now = audioCtx.currentTime;
      const freq = kind === 'error' ? 220 : kind === 'save' ? 660 : kind === 'connect' ? 520 : 420;
      osc.type = kind === 'error' ? 'sawtooth' : 'sine';
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.05, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + (kind === 'save' ? 0.14 : 0.07));
      osc.start(now);
      osc.stop(now + (kind === 'save' ? 0.15 : 0.08));
    } catch (_) {}
  }

  // --- Pure-JS URI-Safe LZW Compression ---
  const LZ = (() => {
    const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
    const REV = {};
    for (let i = 0; i < ALPHABET.length; i++) REV[ALPHABET[i]] = i;

    function compressToURI(input) {
      if (input == null) return '';
      const bytes = new TextEncoder().encode(input);
      if (bytes.length === 0) return '';
      const dict = new Map();
      for (let i = 0; i < 256; i++) dict.set(String.fromCharCode(i), i);
      let nextCode = 256, bitWidth = 9, maxCode = 512, out = '', bitBuf = 0, bitCount = 0;

      const writeBits = (val, width) => {
        bitBuf = (bitBuf << width) | val;
        bitCount += width;
        while (bitCount >= 6) {
          bitCount -= 6;
          out += ALPHABET[(bitBuf >> bitCount) & 63];
          bitBuf &= (1 << bitCount) - 1;
        }
      };

      let w = String.fromCharCode(bytes[0]);
      for (let i = 1; i < bytes.length; i++) {
        const c = String.fromCharCode(bytes[i]);
        const wc = w + c;
        if (dict.has(wc)) w = wc;
        else {
          writeBits(dict.get(w), bitWidth);
          if (nextCode < 4096) {
            dict.set(wc, nextCode++);
            if (nextCode > maxCode && bitWidth < 12) { bitWidth++; maxCode <<= 1; }
          }
          w = c;
        }
      }
      writeBits(dict.get(w), bitWidth);
      if (bitCount > 0) out += ALPHABET[(bitBuf << (6 - bitCount)) & 63];
      return out;
    }

    function decompressFromURI(encoded) {
      if (!encoded) return '';
      let bitPos = 0;
      const totalBits = encoded.length * 6;
      const readBits = (width) => {
        if (bitPos + width > totalBits) return -1;
        let val = 0;
        for (let i = 0; i < width; i++) {
          const v = REV[encoded[Math.floor(bitPos / 6)]];
          if (v === undefined) return -1;
          val = (val << 1) | ((v >> (5 - (bitPos % 6))) & 1);
          bitPos++;
        }
        return val;
      };

      const dict = [];
      for (let i = 0; i < 256; i++) dict[i] = [i];
      let nextCode = 256, bitWidth = 9, maxCode = 512;
      const first = readBits(bitWidth);
      if (first < 0 || first >= 256) return null;
      let prev = dict[first];
      const outBytes = [...prev];

      while (bitPos + bitWidth <= totalBits) {
        if (nextCode >= maxCode && bitWidth < 12) {
          bitWidth++; maxCode <<= 1;
          if (bitPos + bitWidth > totalBits) break;
        }
        const code = readBits(bitWidth);
        if (code < 0) break;
        const entry = code < dict.length ? dict[code] : (code === nextCode ? [...prev, prev[0]] : null);
        if (!entry) return null;
        for (let j = 0; j < entry.length; j++) outBytes.push(entry[j]);
        if (nextCode < 4096) dict[nextCode++] = [...prev, entry[0]];
        prev = entry;
      }
      return new TextDecoder().decode(new Uint8Array(outBytes));
    }

    return { compressToURI, decompressFromURI };
  })();

  // --- Offline QR Code SVG Generator (ISO/IEC 18004 Version 1..22, ECC-L) ---
  const QR = (() => {
    const EXP = new Uint8Array(512);
    const LOG = new Uint8Array(256);
    let x = 1;
    for (let i = 0; i < 255; i++) { EXP[i] = x; LOG[x] = i; x = (x << 1) ^ (x & 128 ? 0x11d : 0); }
    for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255];
    const gfMul = (a, b) => (a === 0 || b === 0 ? 0 : EXP[LOG[a] + LOG[b]]);

    function rsCompute(data, ecLen) {
      let poly = [1];
      for (let i = 0; i < ecLen; i++) {
        const next = new Array(poly.length + 1).fill(0);
        for (let j = 0; j < poly.length; j++) { next[j] ^= poly[j]; next[j + 1] ^= gfMul(poly[j], EXP[i]); }
        poly = next;
      }
      const res = new Uint8Array(ecLen);
      for (const b of data) {
        const factor = b ^ res[0];
        for (let i = 0; i < ecLen - 1; i++) res[i] = res[i + 1];
        res[ecLen - 1] = 0;
        for (let i = 0; i < ecLen; i++) res[i] ^= gfMul(poly[i + 1], factor);
      }
      return res;
    }

    const VERSIONS = [
      [1, 21, 19, 7, 1, []], [2, 25, 34, 10, 1, [6, 18]], [3, 29, 55, 15, 1, [6, 22]],
      [4, 33, 80, 20, 1, [6, 26]], [5, 37, 108, 26, 1, [6, 30]], [6, 41, 136, 18, 2, [6, 34]],
      [7, 45, 156, 20, 2, [6, 22, 38]], [8, 49, 194, 24, 2, [6, 24, 42]], [9, 53, 232, 30, 2, [6, 26, 46]],
      [10, 57, 274, 18, 4, [6, 28, 50]], [11, 61, 324, 20, 4, [6, 30, 54]], [12, 65, 370, 24, 4, [6, 32, 58]],
      [13, 69, 428, 26, 4, [6, 34, 62]], [14, 73, 461, 30, 4, [6, 26, 46, 66]], [15, 77, 523, 22, 6, [6, 26, 48, 70]],
      [16, 81, 589, 24, 6, [6, 26, 50, 74]], [17, 85, 647, 28, 6, [6, 30, 54, 78]], [18, 89, 721, 30, 6, [6, 30, 56, 82]],
      [19, 93, 795, 28, 7, [6, 30, 58, 86]], [20, 97, 861, 28, 8, [6, 34, 62, 90]],
      [21, 101, 932, 28, 8, [6, 28, 50, 72, 94]], [22, 105, 1006, 28, 9, [6, 26, 50, 74, 98]],
      [23, 109, 1094, 30, 9, [6, 30, 54, 78, 102]], [24, 113, 1174, 30, 10, [6, 28, 54, 80, 106]],
      [25, 117, 1276, 26, 12, [6, 32, 58, 84, 110]], [26, 121, 1370, 28, 12, [6, 30, 58, 86, 114]],
    ];

    function encodeToSvg(text) {
      const bytes = Array.from(new TextEncoder().encode(text));
      const spec = VERSIONS.find((v) => bytes.length + (v[0] >= 10 ? 3 : 2) <= v[2]);
      if (!spec) return null;
      const [ver, size, totalData, ecPerBlock, blocks, aligns] = spec;
      const bits = [];
      const pushBits = (val, len) => { for (let i = len - 1; i >= 0; i--) bits.push((val >> i) & 1); };
      pushBits(0b0100, 4);
      pushBits(bytes.length, ver >= 10 ? 16 : 8);
      for (const b of bytes) pushBits(b, 8);
      pushBits(0, Math.min(4, totalData * 8 - bits.length));
      while (bits.length % 8 !== 0) bits.push(0);
      const dataBytes = [];
      for (let i = 0; i < bits.length; i += 8) {
        let b = 0; for (let j = 0; j < 8; j++) b = (b << 1) | bits[i + j]; dataBytes.push(b);
      }
      const pads = [0xec, 0x11]; let pi = 0;
      while (dataBytes.length < totalData) dataBytes.push(pads[pi++ % 2]);

      const baseLen = Math.floor(totalData / blocks), extra = totalData % blocks;
      const dataBlocks = [], ecBlocks = [];
      let offset = 0;
      for (let b = 0; b < blocks; b++) {
        const len = baseLen + (b >= blocks - extra ? 1 : 0);
        const slice = dataBytes.slice(offset, offset + len); offset += len;
        dataBlocks.push(slice);
        ecBlocks.push(Array.from(rsCompute(slice, ecPerBlock)));
      }
      const codewords = [];
      const maxDataLen = baseLen + (extra > 0 ? 1 : 0);
      for (let i = 0; i < maxDataLen; i++) for (let b = 0; b < blocks; b++) if (i < dataBlocks[b].length) codewords.push(dataBlocks[b][i]);
      for (let i = 0; i < ecPerBlock; i++) for (let b = 0; b < blocks; b++) codewords.push(ecBlocks[b][i]);

      const mat = Array.from({ length: size }, () => new Int8Array(size));
      const res = Array.from({ length: size }, () => new Uint8Array(size));
      const setMod = (r, c, dark, reserved = true) => {
        if (r < 0 || c < 0 || r >= size || c >= size) return;
        mat[r][c] = dark ? 1 : -1;
        if (reserved) res[r][c] = 1;
      };
      const drawFinder = (tr, tc) => {
        for (let r = -1; r <= 7; r++) for (let c = -1; c <= 7; c++) {
          const dark = (r >= 0 && r <= 6 && c >= 0 && c <= 6) &&
            (r === 0 || r === 6 || c === 0 || c === 6 || (r >= 2 && r <= 4 && c >= 2 && c <= 4));
          setMod(tr + r, tc + c, dark);
        }
      };
      drawFinder(0, 0); drawFinder(0, size - 7); drawFinder(size - 7, 0);
      for (let i = 8; i < size - 8; i++) { setMod(6, i, i % 2 === 0); setMod(i, 6, i % 2 === 0); }
      for (const r of aligns) for (const c of aligns) {
        if ((r <= 8 && c <= 8) || (r <= 8 && c >= size - 8) || (r >= size - 8 && c <= 8)) continue;
        for (let dr = -2; dr <= 2; dr++) for (let dc = -2; dc <= 2; dc++) {
          setMod(r + dr, c + dc, Math.abs(dr) === 2 || Math.abs(dc) === 2 || (dr === 0 && dc === 0));
        }
      }
      for (let i = 0; i <= 8; i++) if (i !== 6) { res[8][i] = 1; res[i][8] = 1; }
      for (let i = size - 8; i < size; i++) { res[8][i] = 1; res[i][8] = 1; }
      setMod(size - 8, 8, true);

      if (ver >= 7) {
        let vInfo = ver << 12;
        for (let i = 5; i >= 0; i--) if (vInfo & (1 << (i + 12))) vInfo ^= 0x1f25 << i;
        const vBits = (ver << 12) | vInfo;
        for (let i = 0; i < 18; i++) {
          const bit = Boolean((vBits >> i) & 1), a = Math.floor(i / 3), b = size - 11 + (i % 3);
          setMod(a, b, bit); setMod(b, a, bit);
        }
      }

      let bitIdx = 0, up = true;
      const totalBits = codewords.length * 8;
      for (let col = size - 1; col >= 1; col -= 2) {
        if (col === 6) col--;
        for (let step = 0; step < size; step++) {
          const r = up ? size - 1 - step : step;
          for (let dc = 0; dc < 2; dc++) {
            const c = col - dc;
            if (res[r][c]) continue;
            let dark = bitIdx < totalBits ? Boolean((codewords[bitIdx >> 3] >> (7 - (bitIdx & 7))) & 1) : false;
            if (bitIdx < totalBits) bitIdx++;
            if ((r + c) % 2 === 0) dark = !dark;
            mat[r][c] = dark ? 1 : -1;
          }
        }
        up = !up;
      }

      const fmt = 0x77c4;
      const fmtPos1 = [[8,0],[8,1],[8,2],[8,3],[8,4],[8,5],[8,7],[8,8],[7,8],[5,8],[4,8],[3,8],[2,8],[1,8],[0,8]];
      const fmtPos2 = [[size-1,8],[size-2,8],[size-3,8],[size-4,8],[size-5,8],[size-6,8],[size-7,8],[8,size-8],[8,size-7],[8,size-6],[8,size-5],[8,size-4],[8,size-3],[8,size-2],[8,size-1]];
      for (let i = 0; i < 15; i++) {
        const dark = Boolean((fmt >> (14 - i)) & 1);
        setMod(fmtPos1[i][0], fmtPos1[i][1], dark);
        setMod(fmtPos2[i][0], fmtPos2[i][1], dark);
      }

      const quiet = 2, vb = size + quiet * 2;
      const parts = [];
      for (let r = 0; r < size; r++) for (let c = 0; c < size; c++) if (mat[r][c] === 1) parts.push(`M${c + quiet},${r + quiet}h1v1h-1z`);
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${vb} ${vb}" width="230" height="230" shape-rendering="crispEdges"><rect width="${vb}" height="${vb}" fill="#ffffff"/><path d="${parts.join('')}" fill="#0f172a"/></svg>`;
    }

    return { encodeToSvg };
  })();

  // --- Link Encoding / Decoding (#flow2=<LZ> + legacy #flow=<base64>) ---
  const PORT_SHORT = { top: 't', right: 'r', bottom: 'b', left: 'l' };
  const PORT_LONG = { t: 'top', r: 'right', b: 'bottom', l: 'left' };

  function encodeDocToShareUrl(doc) {
    const idToIdx = new Map();
    const nodes = (doc.nodes || []).map((n, idx) => {
      idToIdx.set(n.id, idx);
      const def = SHAPE_COLOR_DEFAULTS[n.type] || SHAPE_COLOR_DEFAULTS.rect;
      const item = [n.type, Math.round(n.x), Math.round(n.y), Math.round(n.width), Math.round(n.height), n.text || ''];
      const extra = {};
      if (n.rows) extra.r = n.rows;
      if (n.columns && n.columns.length > 4) extra.c = n.columns;
      if (n.truePort && n.truePort !== 'right') extra.tp = PORT_SHORT[n.truePort] || n.truePort;
      if (n.falsePort && n.falsePort !== 'left') extra.fp = PORT_SHORT[n.falsePort] || n.falsePort;
      if (n.fill && n.fill !== def.fill) extra.fi = n.fill;
      if (n.stroke && n.stroke !== def.stroke) extra.st = n.stroke;
      if (n.textColor && n.textColor !== def.textColor) extra.tc = n.textColor;
      if (n.fontSize && n.fontSize !== 14) extra.fs = n.fontSize;
      if (Object.keys(extra).length > 0) item.push(extra);
      return item;
    });
    const edges = (doc.edges || []).map((e) => {
      const f = idToIdx.get(e.from), tIdx = idToIdx.get(e.to);
      if (f === undefined || tIdx === undefined) return null;
      const item = [f, PORT_SHORT[e.fromPort] || 'b', tIdx, PORT_SHORT[e.toPort] || 't'];
      const extra = {};
      if (e.label) extra.l = e.label;
      if (e.branch) extra.b = e.branch;
      if (e.isReturn) extra.r = 1;
      if (e.dashed) extra.d = 1;
      if (e.style && e.style !== 'orthogonal') extra.s = e.style;
      if (e.arrow && e.arrow !== 'inherit') extra.a = e.arrow;
      if (e.stroke && e.stroke !== '#475569') extra.c = e.stroke;
      if (Object.keys(extra).length > 0) item.push(extra);
      return item;
    }).filter(Boolean);

    const compact = { t: doc.title || 'Flowchart', n: nodes, e: edges };
    if (doc.problemText) compact.p = doc.problemText;
    if (doc.arrowMode && doc.arrowMode !== 'auto') compact.am = doc.arrowMode;
    let baseUrl = window.location.href.split('#')[0];
    const isLocalHost = /^(flowdraw:|file:|https?:\/\/(localhost|127\.0\.0\.1|flowdraw\.localhost))/i.test(baseUrl);
    if (isLocalHost) {
      const repo = (settings.updateRepo || 'pappalardocarlo51-oss/FlowDraw').split('/');
      const owner = repo[0] || 'pappalardocarlo51-oss';
      const name = repo[1] || 'FlowDraw';
      baseUrl = `https://${owner}.github.io/${name}/`;
    }
    return `${baseUrl}#flow2=${LZ.compressToURI(JSON.stringify(compact))}`;
  }

  function decodeShareString(raw) {
    const str = String(raw || '').trim();
    const hashIdx = str.indexOf('#');
    const h = hashIdx >= 0 ? str.slice(hashIdx) : (str.startsWith('flow2=') || str.startsWith('flow=') ? `#${str}` : '');
    if (h.startsWith('#flow2=')) {
      try {
        const compact = JSON.parse(LZ.decompressFromURI(h.slice(7)));
        if (!compact || !Array.isArray(compact.n)) return null;
        return inflateDocument({
          title: compact.t || 'Flowchart condiviso',
          problemText: compact.p || '',
          arrowMode: compact.am || 'auto',
          nodes: compact.n.map(([type, x, y, w, h2, text, ex = {}], idx) => ({
            id: `sh_n_${idx}`, type, x, y, w, h: h2, text: text || '',
            fill: ex.fi, stroke: ex.st, textColor: ex.tc, fs: ex.fs, rows: ex.r, columns: ex.c,
            tp: PORT_LONG[ex.tp] || ex.tp, fp: PORT_LONG[ex.fp] || ex.fp,
          })),
          edges: (compact.e || []).map(([f, fp, to, tp, ex = {}], idx) => ({
            id: `sh_e_${idx}`, from: `sh_n_${f}`, fp: PORT_LONG[fp] || fp, to: `sh_n_${to}`, tp: PORT_LONG[tp] || tp,
            label: ex.l, branch: ex.b, ret: ex.r, dashed: ex.d, style: ex.s, arrow: ex.a, stroke: ex.c,
          })),
        });
      } catch (_) { return null; }
    }
    return null;
  }

  function tryDecodeShareHash() {
    const h = window.location.hash || '';
    if (h.startsWith('#flow2=')) return decodeShareString(h);
    if (!h.startsWith('#flow=')) return null;
    try {
      let b64 = h.slice(6).replace(/-/g, '+').replace(/_/g, '/');
      while (b64.length % 4) b64 += '=';
      const bin = atob(b64);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      const compact = JSON.parse(new TextDecoder().decode(bytes));
      if (!compact || !Array.isArray(compact.n)) return null;
      return inflateDocument({
        title: compact.t || 'Flowchart condiviso',
        problemText: compact.p || '',
        nodes: compact.n.map((n) => ({ id: n.i, type: n.y, x: n.x, y: n.Y, w: n.w, h: n.h, text: n.s, rows: n.r, tp: n.tp, fp: n.fp })),
        edges: (compact.e || []).map((e, idx) => ({ id: `shared_e_${idx}`, from: e.f, fp: e.F, to: e.t, tp: e.T, label: e.l, branch: e.b, ret: e.r })),
      });
    } catch (_) { return null; }
  }

  // --- Apply Settings to DOM ---
  function applyVisualSettings() {
    const root = document.documentElement;
    root.setAttribute('data-theme', resolveTheme());
    root.setAttribute('data-diagram-style', settings.diagramStyle);
    root.setAttribute('data-colorblind', settings.colorblind);
    root.setAttribute('data-grid-style', settings.gridStyle || 'dots');
    root.setAttribute('data-reduced-motion', settings.reducedMotion ? 'true' : 'false');

    const fontMap = {
      Inter: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
      System: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
      Mono: "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace",
      Serif: "Georgia, 'Times New Roman', serif",
      Rounded: "'Segoe UI', 'Trebuchet MS', Arial, sans-serif",
    };
    root.style.setProperty('--diagram-font', fontMap[settings.fontFamily] || fontMap.Inter);
    root.style.setProperty('--diagram-font-size', `${settings.fontSize || 14}px`);

    // Grid pattern switching (native SVG pattern!)
    const gridBg = document.getElementById('grid-bg');
    if (gridBg) {
      if (settings.gridStyle === 'squares') gridBg.setAttribute('fill', 'url(#square-grid)');
      else if (settings.gridStyle === 'none') gridBg.setAttribute('fill', 'none');
      else gridBg.setAttribute('fill', 'url(#dot-grid)');
    }

    const disabledSet = new Set(settings.disabledBlocks || []);
    document.querySelectorAll('#shape-palette .shape-item').forEach((el) => {
      const key = el.dataset.shape === 'input' ? 'io' : el.dataset.shape;
      el.classList.toggle('hidden', disabledSet.has(key));
    });

    const qmSet = new Set(settings.quickMenuItems || []);
    document.querySelectorAll('#port-quick-menu button[data-action]').forEach((btn) => {
      btn.classList.toggle('hidden', !qmSet.has(btn.dataset.action));
    });

    const tracciaWrap = document.getElementById('traccia-compartment');
    if (tracciaWrap) {
      tracciaWrap.classList.remove('mode-top', 'mode-side', 'mode-floating', 'hidden');
      if (settings.tracciaMode === 'hidden') tracciaWrap.classList.add('hidden');
      else tracciaWrap.classList.add(`mode-${settings.tracciaMode}`);
    }

    document.getElementById('btn-notes-topbar')?.classList.toggle('hidden', settings.notesControlPos !== 'topbar');
    document.getElementById('btn-notes-floating')?.classList.toggle('hidden', settings.notesControlPos !== 'floating');
    document.getElementById('minimap-box')?.classList.toggle('hidden', !settings.showMinimap);

    applyLanguage();
    window.FlowCollab?.setDesktopTheme?.(resolveTheme());
    if (typeof hooks.onApply === 'function') hooks.onApply(settings);
  }

  function applyLanguage() {
    document.documentElement.lang = settings.language || 'it';
    const mapText = [
      ['#btn-go-home span', 'homeBtn'],
      ['#btn-new span', 'newBtn'],
      ['#btn-open span', 'openBtn'],
      ['#btn-save span', 'saveBtn'],
      ['#btn-import-code span', 'importCodeBtn'],
      ['#btn-snap span', 'snapBtn'],
      ['#btn-auto-layout span', 'layoutBtn'],
      ['#btn-simulate span', 'runBtn'],
      ['label[for="select-arrow-mode"]', 'arrowsLbl'],
      ['#select-arrow-mode option[value="auto"]', 'arrowsAuto'],
      ['#select-arrow-mode option[value="all"]', 'arrowsAll'],
      ['#select-arrow-mode option[value="none"]', 'arrowsNone'],
      ['#btn-codegen span', 'codegenBtn'],
      ['#btn-export-menu span', 'exportBtn'],
      ['#btn-notes-topbar span', 'notesBtn'],
      ['#settings-modal-title', 'settingsTitle'],
      ['#traccia-title-text', 'tracciaHeading'],
      ['#notes-binder-title', 'notesBinderTitle'],
      ['#btn-add-note-binder', 'notesAddBtn'],
      ['#share-modal-title', 'shareTitle'],
      ['#btn-copy-share-link', 'copyLinkBtn'],
    ];
    for (const [sel, key] of mapText) {
      const el = document.querySelector(sel);
      if (el) el.textContent = t(key);
    }
    const searchInput = document.getElementById('settings-search');
    if (searchInput) searchInput.placeholder = t('searchPlaceholder');
    const tracciaTa = document.getElementById('traccia-textarea');
    if (tracciaTa) tracciaTa.placeholder = t('tracciaPlaceholder');

    const leftH = document.querySelector('.sidebar-left .sidebar-header h2');
    if (leftH) leftH.textContent = t('shapesHeading');
    const leftHint = document.querySelector('.sidebar-left .sidebar-header .hint');
    if (leftHint) leftHint.textContent = t('shapesHint');
    const otherSum = document.querySelector('.other-shapes-details summary');
    if (otherSum) otherSum.textContent = t('otherShapes');
  }

  // --- Master-Detail Settings Modal with Animated Sliding Tab Indicator ---
  let activeCategory = 'appearance';

  function updateNavIndicator() {
    const navEl = document.getElementById('settings-nav');
    if (!navEl) return;
    let ind = navEl.querySelector('.settings-nav-indicator');
    const activeBtn = navEl.querySelector('.settings-nav-item.active');
    if (!activeBtn) {
      if (ind) ind.style.opacity = '0';
      return;
    }
    if (!ind) {
      ind = document.createElement('div');
      ind.className = 'settings-nav-indicator';
      navEl.prepend(ind);
    }
    ind.style.opacity = '1';
    ind.style.transform = `translateY(${activeBtn.offsetTop - 10}px)`;
    ind.style.height = `${activeBtn.offsetHeight}px`;
  }

  function renderSettingsModal(animatePane = false) {
    const navEl = document.getElementById('settings-nav');
    const paneEl = document.getElementById('settings-pane');
    const searchEl = document.getElementById('settings-search');
    if (!navEl || !paneEl) return;

    const query = (searchEl ? searchEl.value : '').trim().toLowerCase();
    const categories = [
      { id: 'appearance', label: t('catAppearance') },
      { id: 'interface', label: t('catInterface') },
      { id: 'saveshare', label: t('catSaveShare') },
      { id: 'guide', label: settings.language === 'en' ? 'Shortcuts' : 'Scorciatoie' },
    ];
    if (!categories.some((c) => c.id === activeCategory)) activeCategory = 'appearance';

    if (navEl.querySelectorAll('.settings-nav-item').length !== categories.length) {
      navEl.innerHTML = '<div class="settings-nav-indicator"></div>';
      categories.forEach((cat) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'settings-nav-item';
        btn.dataset.cat = cat.id;
        btn.addEventListener('click', () => {
          activeCategory = cat.id;
          if (searchEl) searchEl.value = '';
          renderSettingsModal(true);
        });
        navEl.appendChild(btn);
      });
    }

    navEl.querySelectorAll('.settings-nav-item').forEach((btn, idx) => {
      btn.textContent = categories[idx].label;
      btn.classList.toggle('active', !query && activeCategory === categories[idx].id);
    });
    requestAnimationFrame(updateNavIndicator);

    paneEl.innerHTML = '';
    if (animatePane) {
      paneEl.classList.remove('pane-anim');
      void paneEl.offsetWidth;
      paneEl.classList.add('pane-anim');
    }

    const isIt = settings.language !== 'en';
    const sections = [
      {
        cat: 'appearance',
        items: [
          {
            title: isIt ? 'Tema' : 'Theme',
            desc: isIt ? 'Chiaro, scuro o sincronizzato col sistema' : 'Light, dark, or system default',
            control: makeSelect([['light', isIt ? 'Chiaro' : 'Light'], ['dark', isIt ? 'Scuro' : 'Dark'], ['system', isIt ? 'Sistema' : 'System']], settings.theme, (v) => {
              settings.theme = v; saveSettings(); applyVisualSettings(); feedback('click');
            }),
          },
          {
            title: isIt ? 'Sfondo foglio' : 'Canvas grid',
            desc: isIt ? 'Puntini, quadretti o foglio bianco' : 'Dots, squares, or blank canvas',
            control: makeSelect([
              ['dots', isIt ? 'Puntini' : 'Dots'],
              ['squares', isIt ? 'Quadretti' : 'Squares'],
              ['none', isIt ? 'Bianco' : 'Blank'],
            ], settings.gridStyle, (v) => {
              settings.gridStyle = v; saveSettings(); applyVisualSettings();
            }),
          },
          {
            title: isIt ? 'Stile del diagramma' : 'Diagram style',
            desc: isIt ? 'Aspetto visivo dei blocchi e dei collegamenti' : 'Visual theme for shapes and connectors',
            control: makeSelect([
              ['classic', isIt ? 'Classico' : 'Classic'],
              ['modern', isIt ? 'Moderno' : 'Modern'],
              ['minimal', isIt ? 'Minimale' : 'Minimal'],
              ['blueprint', 'Blueprint'],
              ['pastel', isIt ? 'Pastello' : 'Pastel'],
              ['neon', 'Neon'],
            ], settings.diagramStyle, (v) => {
              settings.diagramStyle = v; saveSettings(); applyVisualSettings(); feedback('click');
            }),
          },
          {
            title: isIt ? 'Font del diagramma' : 'Diagram font',
            desc: isIt ? 'Carattere usato dentro le figure' : 'Font inside flowchart blocks',
            control: makeSelect([
              ['Inter', 'Inter'],
              ['System', isIt ? 'Sistema' : 'System UI'],
              ['Mono', 'Monospace'],
              ['Serif', 'Serif'],
              ['Rounded', 'Morbido'],
            ], settings.fontFamily, (v) => {
              settings.fontFamily = v; saveSettings(); applyVisualSettings();
            }),
          },
          {
            title: isIt ? 'Dimensione testo predefinita' : 'Default text size',
            desc: `${settings.fontSize} px`,
            control: makeRange(11, 22, 1, settings.fontSize, (v) => {
              settings.fontSize = Number(v); saveSettings(); applyVisualSettings(); renderSettingsModal(false);
            }),
          },
          {
            title: isIt ? 'Daltonismo e contrasto' : 'Color & contrast',
            desc: '',
            control: makeSelect([
              ['none', isIt ? 'Normale' : 'Default'],
              ['deuteranopia', isIt ? 'Verde-rosso' : 'Green-red'],
              ['protanopia', isIt ? 'Rosso-verde' : 'Red-green'],
              ['tritanopia', isIt ? 'Blu-giallo' : 'Blue-yellow'],
              ['high-contrast', isIt ? 'Alto contrasto' : 'High contrast'],
            ], settings.colorblind, (v) => {
              settings.colorblind = v; saveSettings(); applyVisualSettings();
            }),
          },
          {
            title: isIt ? 'Riduci animazioni' : 'Reduce motion',
            desc: '',
            control: makeToggle(settings.reducedMotion, (v) => {
              settings.reducedMotion = v; saveSettings(); applyVisualSettings();
            }),
          },
        ],
      },
      {
        cat: 'interface',
        items: [
          {
            title: isIt ? 'Lingua' : 'Language',
            desc: '',
            control: makeSelect([['it', 'Italiano'], ['en', 'English']], settings.language, (v) => {
              settings.language = v; saveSettings(); applyVisualSettings(); renderSettingsModal(false);
            }),
          },
          {
            title: isIt ? 'Linguaggio codice predefinito' : 'Default code language',
            desc: '',
            control: makeSelect([
              ['c', 'C'],
              ['python', 'Python'],
              ['pseudocode', isIt ? 'Pseudocodice' : 'Pseudocode'],
              ['javascript', 'JavaScript'],
            ], settings.defaultCodeLang, (v) => {
              settings.defaultCodeLang = v; saveSettings(); applyVisualSettings();
            }),
          },
          {
            title: isIt ? 'Stile funzione main in C' : 'C main() signature style',
            desc: isIt ? 'Scegli int main() semplice (senza void) o int main(void)' : 'Choose beginner int main() or standard int main(void)',
            control: makeSelect([
              ['simple', 'int main()  (semplice, senza void)'],
              ['void', 'int main(void)  (standard ANSI)'],
            ], settings.cMainStyle || 'simple', (v) => {
              settings.cMainStyle = v;
              saveSettings();
              applyVisualSettings();
            }),
          },
          {
            title: isIt ? 'Punte delle frecce' : 'Arrowheads style',
            desc: isIt ? 'Dove mostrare le punte sui collegamenti del diagramma' : 'Where to show arrowheads on flowchart edges',
            control: makeSelect([
              ['auto', isIt ? 'Automatiche (solo bivi e cicli)' : 'Automatic (branches & loops)'],
              ['all', isIt ? 'Su tutte le frecce' : 'On all edges'],
              ['none', isIt ? 'Nessuna punta' : 'No arrowheads'],
            ], settings.defaultArrowMode || 'auto', (v) => {
              settings.defaultArrowMode = v;
              saveSettings();
              const sel = document.getElementById('select-arrow-mode');
              if (sel) { sel.value = v; sel.dispatchEvent(new Event('change', { bubbles: true })); }
              applyVisualSettings();
            }),
          },
          {
            title: isIt ? 'Questionario iniziale' : 'Setup questionnaire',
            desc: isIt ? 'Ripeti la configurazione guidata per adattare l\'app a ciò che studi' : 'Re-run the guided setup wizard anytime',
            control: makeButton(isIt ? 'Ripeti questionario' : 'Re-run wizard', () => {
              closeSettingsModal();
              openOnboarding();
            }),
          },
          {
            title: isIt ? 'Prefisso variabili in Output' : 'Variable prefix in Output',
            desc: isIt ? 'Carattere per richiamare una variabile nel testo' : 'Character to mention a variable in text',
            control: makeSelect([
              ['@', '@  (es. @max)'],
              ['$', '$  (es. $max)'],
              ['/', '/  (es. /max)'],
              ['#', '#  (es. #max)'],
              ['none', 'Normale (es. "Somma:", somma)'],
            ], settings.varTriggerChar || '@', (v) => {
              settings.varTriggerChar = v; saveSettings(); applyVisualSettings();
            }),
          },
          {
            title: isIt ? 'Nomi sui cursori' : 'Cursor name labels',
            desc: '',
            control: makeSelect([
              ['smart', isIt ? 'Automatico su pausa' : 'Hover pause'],
              ['always', isIt ? 'Sempre visibili' : 'Always visible'],
              ['click', isIt ? 'Solo su clic' : 'Click only'],
            ], window.FlowCollab?.getCursorMode?.() || 'smart', (v) => {
              window.FlowCollab?.setCursorMode?.(v);
            }),
          },
          {
            title: isIt ? 'Mostra minimappa' : 'Show minimap',
            desc: '',
            control: makeToggle(settings.showMinimap, (v) => {
              settings.showMinimap = v; saveSettings(); applyVisualSettings();
            }),
          },
          {
            title: isIt ? 'Mostra barra traccia' : 'Show description bar',
            desc: '',
            control: makeToggle(settings.tracciaMode !== 'hidden', (v) => {
              settings.tracciaMode = v ? 'top' : 'hidden'; saveSettings(); applyVisualSettings();
            }),
          },
          {
            title: isIt ? 'Mostra note sul foglio' : 'Show notes on canvas',
            desc: '',
            control: makeToggle(!settings.hideNotes, (v) => {
              settings.hideNotes = !v; saveSettings(); applyVisualSettings();
            }),
          },
          {
            title: isIt ? 'Suoni interfaccia' : 'Sound feedback',
            desc: '',
            control: makeToggle(settings.soundFeedback, (v) => {
              settings.soundFeedback = v; saveSettings(); if (v) feedback('save');
            }),
          },
          {
            title: isIt ? 'Scheletro C (Scrivi tu)' : 'C starter skeleton',
            desc: '',
            fullWidth: true,
            control: (() => {
              const ta = document.createElement('textarea');
              ta.className = 'settings-textarea';
              ta.rows = 5;
              ta.spellcheck = false;
              ta.value = settings.codeSkeletonC ?? DEFAULT_SETTINGS.codeSkeletonC;
              ta.addEventListener('input', () => { settings.codeSkeletonC = ta.value; saveSettings(); });
              if (window.attachDevCppEditor) window.attachDevCppEditor(ta, () => 'c');
              return ta;
            })(),
          },
          {
            title: isIt ? 'Scheletro Python (Scrivi tu)' : 'Python starter skeleton',
            desc: '',
            fullWidth: true,
            control: (() => {
              const ta = document.createElement('textarea');
              ta.className = 'settings-textarea';
              ta.rows = 3;
              ta.spellcheck = false;
              ta.value = settings.codeSkeletonPython ?? '';
              ta.addEventListener('input', () => { settings.codeSkeletonPython = ta.value; saveSettings(); });
              if (window.attachDevCppEditor) window.attachDevCppEditor(ta, () => 'python');
              return ta;
            })(),
          },
          {
            title: isIt ? 'Note del progetto' : 'Project notes',
            desc: '',
            control: makeButton(isIt ? 'Apri' : 'Open', () => {
              closeSettingsModal(); openNotesBinder();
            }),
          },
        ],
      },
      {
        cat: 'saveshare',
        items: [
          {
            title: isIt ? 'Salvataggio automatico' : 'Auto-save',
            desc: '',
            control: makeToggle(settings.autosaveEnabled, (v) => { settings.autosaveEnabled = v; saveSettings(); }),
          },
          {
            title: isIt ? 'Separatore decimale' : 'Decimal separator',
            desc: '',
            control: makeSelect([
              ['.', isIt ? 'Punto' : 'Dot'],
              [',', isIt ? 'Virgola' : 'Comma'],
            ], settings.decimalSeparator, (v) => { settings.decimalSeparator = v; saveSettings(); applyVisualSettings(); }),
          },
          {
            title: isIt ? 'Includi traccia in PNG/SVG' : 'Include description in export',
            desc: '',
            control: makeToggle(settings.tracciaExport, (v) => {
              settings.tracciaExport = v; saveSettings();
            }),
          },
          {
            title: isIt ? 'Link e QR Code' : 'Link & QR Code',
            desc: '',
            control: makeButton(isIt ? 'Apri' : 'Open', () => { closeSettingsModal(); openShareModal(); }, true),
          },
          {
            title: isIt ? `Aggiornamenti (v${APP_VERSION})` : `Updates (v${APP_VERSION})`,
            desc: isIt ? 'Controlla se è disponibile una nuova versione' : 'Check if a new version is available',
            control: makeButton(isIt ? 'Controlla' : 'Check', () => checkForUpdates(false)),
          },
          ...(window.__isDevOwner ? [{
            title: 'Pubblica nuova versione',
            desc: 'Compila e carica la nuova Release su GitHub (solo sul tuo PC)',
            control: (() => {
              const btn = makeButton('Pubblica', async () => {
                const parts = APP_VERSION.split('.').map((n) => parseInt(n, 10) || 0);
                const suggested = `${parts[0]}.${parts[1] + 1}.0`;
                const ver = await window.FlowDialog.prompt({
                  title: 'Pubblica nuova versione',
                  message: 'Inserisci il numero della nuova versione (es. 1.1.0):',
                  defaultValue: suggested,
                  placeholder: '1.1.0',
                  confirmText: 'Avanti',
                });
                if (!ver || !/^\d+\.\d+\.\d+$/.test(ver.trim())) return;
                const notes = (await window.FlowDialog.prompt({
                  title: `Note Release v${ver.trim()}`,
                  message: 'Descrivi brevemente le novità (opzionale):',
                  defaultValue: `Aggiornamento FlowDraw v${ver.trim()}`,
                  confirmText: 'Pubblica',
                })) || `Aggiornamento FlowDraw v${ver.trim()}`;
                btn.disabled = true;
                btn.textContent = 'Pubblicazione...';
                window.__onPublishDone = (ok, msg) => {
                  btn.disabled = false;
                  btn.textContent = 'Pubblica';
                  if (hooks.showToast) hooks.showToast(msg || (ok ? 'Pubblicato!' : 'Errore pubblicazione'));
                };
                try {
                  window.ipc?.postMessage(JSON.stringify({ cmd: 'publish_release', version: ver.trim(), notes }));
                } catch (_) {
                  window.__onPublishDone(false, 'Errore avvio pubblicazione');
                }
              }, true);
              return btn;
            })(),
          }] : []),
          {
            title: isIt ? 'Ripristina impostazioni' : 'Reset settings',
            desc: '',
            control: (() => {
              let armed = false;
              let timer = null;
              const btn = makeButton(t('resetBtn'), () => {
                if (!armed) {
                  armed = true;
                  btn.textContent = isIt ? 'Sicuro? Clicca di nuovo' : 'Sure? Click again';
                  btn.style.color = '#ef4444';
                  clearTimeout(timer);
                  timer = setTimeout(() => { armed = false; btn.textContent = t('resetBtn'); btn.style.color = ''; }, 4000);
                  return;
                }
                clearTimeout(timer);
                settings = deepMerge(DEFAULT_SETTINGS, null);
                settings.onboardingDone = true;
                defaultDirHandle = null;
                saveSettings(); applyVisualSettings(); renderSettingsModal(true);
                if (hooks.showToast) hooks.showToast(isIt ? 'Impostazioni ripristinate' : 'Settings reset');
              });
              return btn;
            })(),
          },
        ],
      },
      {
        cat: 'guide',
        items: [
          {
            title: isIt ? 'Scorciatoie e gesti rapidi' : 'Shortcuts & gestures',
            desc: isIt ? 'Comandi utili mentre disegni o collabori dal vivo' : 'Quick actions while drawing or collaborating',
            fullWidth: true,
            control: (() => {
              const box = document.createElement('div');
              box.className = 'shortcuts-list';
              const rows = isIt ? [
                ['Scrivi testo dentro un blocco', 'Doppio clic'],
                ['Inverti Input / Output sul blocco selezionato', 'T'],
                ['Aggiungi e collega un blocco', 'Clic sul pallino'],
                ['Collega due blocchi', 'Trascina dal pallino'],
                ['Ciclo While / Do-While', 'Freccia dal rombo verso l\'alto'],
                ['Sposta il foglio', 'Spazio + Trascina'],
                ['Esegui / Simula passo-passo', 'F5 / F10'],
                ['Ricerca rapida comandi', 'Ctrl + K'],
                ['Mostra tutti i nomi dei cursori', 'Tieni Alt'],
                ['Indica un punto ai partecipanti', 'Alt + Clic'],
              ] : [
                ['Edit block text', 'Double-click'],
                ['Toggle Input / Output', 'T'],
                ['Add connected block', 'Click port dot'],
                ['Connect two blocks', 'Drag from port'],
                ['Pan canvas', 'Space + Drag'],
                ['Run / Step simulation', 'F5 / F10'],
                ['Command palette', 'Ctrl + K'],
                ['Peek all cursor names', 'Hold Alt'],
                ['Ping location to peers', 'Alt + Click'],
              ];
              box.innerHTML = rows.map(([a, k]) => `<div class="shortcut-row"><span>${a}</span><kbd>${k}</kbd></div>`).join('');
              return box;
            })(),
          },
        ],
      },
    ];

    let renderedCount = 0;
    for (const sec of sections) {
      if (!query && sec.cat !== activeCategory) continue;
      for (const item of sec.items) {
        if (query && !`${item.title} ${item.desc}`.toLowerCase().includes(query)) continue;
        renderedCount++;
        const row = document.createElement('div');
        row.className = `settings-row${item.fullWidth ? ' full-width' : ''}`;
        const meta = document.createElement('div');
        meta.className = 'settings-row-meta';
        meta.innerHTML = `<div class="settings-row-title"></div><div class="settings-row-desc"></div>`;
        meta.querySelector('.settings-row-title').textContent = item.title;
        meta.querySelector('.settings-row-desc').textContent = item.desc;
        const ctrl = document.createElement('div');
        ctrl.className = 'settings-row-control';
        ctrl.appendChild(item.control);
        row.appendChild(meta);
        row.appendChild(ctrl);
        paneEl.appendChild(row);
      }
    }

    if (renderedCount === 0) {
      const empty = document.createElement('p');
      empty.className = 'small-muted';
      empty.textContent = isIt ? 'Nessuna impostazione trovata.' : 'No matching settings.';
      paneEl.appendChild(empty);
    }
  }

  function makeSelect(options, value, onChange) {
    const sel = document.createElement('select');
    sel.className = 'settings-select';
    for (const [val, label] of options) {
      const opt = document.createElement('option');
      opt.value = val; opt.textContent = label;
      if (val === value) opt.selected = true;
      sel.appendChild(opt);
    }
    sel.addEventListener('change', () => onChange(sel.value));
    return sel;
  }

  function makeToggle(checked, onChange) {
    const lbl = document.createElement('label');
    lbl.className = 'settings-switch';
    const inp = document.createElement('input');
    inp.type = 'checkbox'; inp.checked = !!checked;
    const slider = document.createElement('span');
    slider.className = 'settings-slider';
    inp.addEventListener('change', () => onChange(inp.checked));
    lbl.appendChild(inp); lbl.appendChild(slider);
    return lbl;
  }

  function makeRange(min, max, step, value, onChange) {
    const inp = document.createElement('input');
    inp.type = 'range'; inp.min = String(min); inp.max = String(max); inp.step = String(step); inp.value = String(value);
    inp.className = 'settings-range';
    inp.addEventListener('change', () => onChange(inp.value));
    return inp;
  }

  function makeTextInput(value, onChange) {
    const inp = document.createElement('input');
    inp.type = 'text'; inp.className = 'settings-text-input'; inp.value = value || '';
    inp.addEventListener('change', () => onChange(inp.value));
    return inp;
  }

  function makeButton(label, onClick, primary = false) {
    const btn = document.createElement('button');
    btn.type = 'button'; btn.className = `tool-btn${primary ? ' primary' : ''}`; btn.textContent = label;
    btn.addEventListener('click', onClick);
    return btn;
  }

  function makeCheckboxGrid(items, onToggle) {
    const grid = document.createElement('div');
    grid.className = 'settings-check-grid';
    for (const it of items) {
      const lbl = document.createElement('label');
      lbl.className = 'settings-check-item';
      const cb = document.createElement('input');
      cb.type = 'checkbox'; cb.checked = !!it.checked;
      cb.addEventListener('change', () => onToggle(it.id, cb.checked));
      const span = document.createElement('span'); span.textContent = it.label;
      lbl.appendChild(cb); lbl.appendChild(span);
      grid.appendChild(lbl);
    }
    return grid;
  }

  function makeColorGroup(items) {
    const wrap = document.createElement('div');
    wrap.className = 'settings-color-group';
    for (const it of items) {
      const box = document.createElement('label');
      box.className = 'settings-color-chip';
      const inp = document.createElement('input');
      inp.type = 'color'; inp.value = it.value || '#ffffff';
      inp.addEventListener('input', () => it.onChange(inp.value));
      const sp = document.createElement('span'); sp.textContent = it.label;
      box.appendChild(inp); box.appendChild(sp);
      wrap.appendChild(box);
    }
    return wrap;
  }

  function openSettingsModal() {
    const modal = document.getElementById('settings-modal');
    const searchEl = document.getElementById('settings-search');
    if (!modal) return;
    if (searchEl) searchEl.value = '';
    modal.classList.remove('hidden');
    renderSettingsModal(true);
  }

  function closeSettingsModal() {
    document.getElementById('settings-modal')?.classList.add('hidden');
  }

  function openNotesBinder() {
    const modal = document.getElementById('notes-binder-modal');
    if (!modal) return;
    renderNotesBinder();
    modal.classList.remove('hidden');
  }

  function renderNotesBinder() {
    const listEl = document.getElementById('notes-binder-list');
    const toggleBtn = document.getElementById('btn-toggle-hide-notes');
    if (!listEl) return;
    if (toggleBtn) toggleBtn.textContent = settings.hideNotes ? t('notesShowLabel') : t('notesHideLabel');

    const notes = (hooks.getNodes ? hooks.getNodes() : []).filter((n) => n.type === 'note');
    listEl.innerHTML = '';
    if (notes.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'small-muted'; empty.textContent = t('notesEmpty');
      listEl.appendChild(empty);
      return;
    }

    notes.forEach((n, idx) => {
      const card = document.createElement('div');
      card.className = 'note-binder-item';
      const hdr = document.createElement('div');
      hdr.className = 'note-binder-item-hdr';
      const title = document.createElement('span'); title.textContent = `Nota #${idx + 1}`;
      const acts = document.createElement('div'); acts.className = 'note-binder-actions';

      const btnGo = makeButton(settings.language === 'en' ? 'Locate' : 'Vai alla nota', () => {
        if (settings.hideNotes) { settings.hideNotes = false; saveSettings(); applyVisualSettings(); }
        document.getElementById('notes-binder-modal')?.classList.add('hidden');
        if (hooks.focusNode) hooks.focusNode(n.id);
      });
      const btnDel = makeButton(settings.language === 'en' ? 'Delete' : 'Elimina', () => {
        if (hooks.deleteNode) hooks.deleteNode(n.id);
        renderNotesBinder();
      });
      btnDel.style.color = '#dc2626';
      acts.appendChild(btnGo); acts.appendChild(btnDel);
      hdr.appendChild(title); hdr.appendChild(acts);

      const ta = document.createElement('textarea');
      ta.className = 'note-binder-textarea'; ta.rows = 2; ta.value = n.text || '';
      ta.placeholder = settings.language === 'en' ? 'Write note text...' : 'Scrivi il testo della nota...';
      ta.addEventListener('input', () => { n.text = ta.value; if (hooks.onApply) hooks.onApply(settings); if (hooks.autosave) hooks.autosave(); });
      ta.addEventListener('change', () => { if (hooks.commitHistory) hooks.commitHistory(); });

      card.appendChild(hdr); card.appendChild(ta);
      listEl.appendChild(card);
    });
  }

  function openShareModal() {
    const modal = document.getElementById('share-modal');
    const urlInput = document.getElementById('share-link-input');
    const qrBox = document.getElementById('share-qr-box');
    const qrNote = document.getElementById('share-qr-note');
    if (!modal || !hooks.getDoc) return;

    const url = encodeDocToShareUrl(hooks.getDoc());
    if (urlInput) urlInput.value = url;
    if (qrBox) {
      const svgStr = QR.encodeToSvg(url);
      if (svgStr) {
        qrBox.innerHTML = svgStr;
        if (qrNote) qrNote.textContent = settings.language === 'en'
          ? 'Scan or copy the link.'
          : 'Scansiona o copia il link.';
      } else {
        qrBox.innerHTML = `<div class="qr-too-large">${settings.language === 'en' ? 'Too large for a QR code. Copy the link above.' : 'Troppo grande per un QR. Copia il link sopra.'}</div>`;
        if (qrNote) qrNote.textContent = '';
      }
    }
    modal.classList.remove('hidden');
  }

  function init(appHooks) {
    hooks = { ...hooks, ...appHooks };
    document.getElementById('btn-settings')?.addEventListener('click', openSettingsModal);
    document.getElementById('btn-close-settings')?.addEventListener('click', closeSettingsModal);
    document.getElementById('settings-modal')?.addEventListener('click', (e) => { if (e.target.id === 'settings-modal') closeSettingsModal(); });
    document.getElementById('settings-search')?.addEventListener('input', () => renderSettingsModal(false));

    document.getElementById('btn-notes-topbar')?.addEventListener('click', openNotesBinder);
    document.getElementById('btn-notes-floating')?.addEventListener('click', openNotesBinder);
    document.getElementById('btn-close-notes-binder')?.addEventListener('click', () => document.getElementById('notes-binder-modal')?.classList.add('hidden'));
    document.getElementById('notes-binder-modal')?.addEventListener('click', (e) => { if (e.target.id === 'notes-binder-modal') e.target.classList.add('hidden'); });
    document.getElementById('btn-toggle-hide-notes')?.addEventListener('click', () => {
      settings.hideNotes = !settings.hideNotes; saveSettings(); applyVisualSettings(); renderNotesBinder();
    });
    document.getElementById('btn-add-note-binder')?.addEventListener('click', () => { if (hooks.addNote) hooks.addNote(); renderNotesBinder(); });

    document.getElementById('btn-close-share')?.addEventListener('click', () => document.getElementById('share-modal')?.classList.add('hidden'));
    document.getElementById('share-modal')?.addEventListener('click', (e) => { if (e.target.id === 'share-modal') e.target.classList.add('hidden'); });
    document.getElementById('btn-copy-share-link')?.addEventListener('click', async () => {
      const inp = document.getElementById('share-link-input');
      if (!inp) return;
      try { await navigator.clipboard.writeText(inp.value); } catch (_) { inp.select(); document.execCommand('copy'); }
      feedback('save');
      if (hooks.showToast) hooks.showToast(settings.language === 'en' ? 'Link copied!' : 'Link copiato negli appunti!');
    });

    document.getElementById('btn-import-share-link')?.addEventListener('click', () => {
      const inp = document.getElementById('share-import-input');
      if (!inp || !inp.value.trim()) return;
      const doc = decodeShareString(inp.value.trim());
      if (!doc) {
        if (hooks.showToast) hooks.showToast('Link non valido: incolla un link FlowDraw (#flow2=...)');
        return;
      }
      if (hooks.loadDoc) hooks.loadDoc(doc);
      inp.value = '';
      document.getElementById('share-modal')?.classList.add('hidden');
      if (hooks.showToast) hooks.showToast('Flowchart caricato dal link!');
    });

    if (!settings.onboardingDone) {
      setTimeout(() => openOnboarding(), 450);
    }

    document.getElementById('btn-toggle-traccia')?.addEventListener('click', () => {
      document.getElementById('traccia-compartment')?.classList.toggle('collapsed');
    });

    if (window.matchMedia) {
      window.matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', () => {
        if (settings.theme === 'system') applyVisualSettings();
      });
    }

    applyVisualSettings();
    if (settings.updateRepo) {
      setTimeout(() => checkForUpdates(true), 3200);
    }
  }

  function compareSemver(remoteTag, localVer) {
    const parse = (v) => String(v || '').replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0);
    const a = parse(remoteTag);
    const b = parse(localVer);
    for (let i = 0; i < Math.max(a.length, b.length, 3); i++) {
      if ((a[i] || 0) !== (b[i] || 0)) return (a[i] || 0) - (b[i] || 0);
    }
    return 0;
  }

  function showUpdateBanner(versionTag, downloadUrl) {
    document.getElementById('flowdraw-update-banner')?.remove();
    const banner = document.createElement('div');
    banner.id = 'flowdraw-update-banner';
    banner.className = 'update-banner';
    banner.innerHTML = `
      <span>Nuova versione <strong>${String(versionTag).replace(/</g, '&lt;')}</strong> disponibile</span>
      <button type="button" class="tool-btn primary" id="btn-download-update">Aggiorna</button>
      <button type="button" class="tool-btn" id="btn-dismiss-update">Più tardi</button>
    `;
    const btnUpd = banner.querySelector('#btn-download-update');
    btnUpd?.addEventListener('click', () => {
      if (window.ipc && typeof window.ipc.postMessage === 'function' && /\.exe(\?|$)/i.test(downloadUrl)) {
        btnUpd.disabled = true;
        btnUpd.textContent = 'Aggiornamento...';
        window.__onUpdateError = (msg) => {
          btnUpd.disabled = false;
          btnUpd.textContent = 'Aggiorna';
          if (hooks.showToast) hooks.showToast(msg || 'Aggiornamento non riuscito');
        };
        try {
          window.ipc.postMessage(JSON.stringify({ cmd: 'apply_update', url: downloadUrl }));
        } catch (_) {
          window.__onUpdateError('Errore avvio aggiornamento');
        }
        return;
      }
      const a = document.createElement('a');
      a.href = downloadUrl;
      a.target = '_blank';
      a.rel = 'noopener';
      document.body.appendChild(a);
      a.click();
      a.remove();
      banner.remove();
      if (hooks.showToast) hooks.showToast('Download aggiornamento avviato');
    });
    banner.querySelector('#btn-dismiss-update')?.addEventListener('click', () => banner.remove());
    document.body.appendChild(banner);
  }

  async function checkForUpdates(silent = false) {
    const repo = (settings.updateRepo || '').trim();
    if (!repo || !repo.includes('/')) {
      if (!silent && hooks.showToast) hooks.showToast('Inserisci prima il repository GitHub (es. utente/flowdraw)');
      return;
    }
    try {
      const res = await fetch(`https://api.github.com/repos/${repo}/releases/latest`, {
        headers: { Accept: 'application/vnd.github+json' },
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      const tag = data.tag_name || data.name || '';
      if (!tag) throw new Error('Nessuna release');
      if (compareSemver(tag, APP_VERSION) > 0) {
        const exeAsset = Array.isArray(data.assets)
          ? data.assets.find((a) => /\.exe$/i.test(a.name || ''))
          : null;
        const url = exeAsset?.browser_download_url || data.html_url || `https://github.com/${repo}/releases/latest`;
        showUpdateBanner(tag, url);
      } else if (!silent && hooks.showToast) {
        hooks.showToast(`FlowDraw v${APP_VERSION} è già aggiornato`);
      }
    } catch (_) {
      if (!silent && hooks.showToast) hooks.showToast('Impossibile controllare gli aggiornamenti');
    }
  }

  // --- First-Run Student Onboarding Wizard with Live Animated Previews ---
  let onboardingStep = 0;

  function buildArrowPreviewSvg(arrowMode, isDark) {
    const bg = isDark ? '#141417' : '#f8fafc';
    const stroke = isDark ? '#94a3b8' : '#475569';
    const nodeFill = isDark ? '#1e293b' : '#ffffff';
    const textCol = isDark ? '#f1f5f9' : '#0f172a';
    const showStraight = arrowMode === 'all';
    const showBranch = arrowMode !== 'none';
    const mStraight = showStraight ? 'marker-end="url(#ob-arr)"' : '';
    const mBranch = showBranch ? 'marker-end="url(#ob-arr-blue)"' : '';
    return `
      <svg class="onboarding-svg-preview" viewBox="0 0 280 190" style="background:${bg}">
        <defs>
          <marker id="ob-arr" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto">
            <path d="M0 1.5 L10 5 L0 8.5 z" fill="${stroke}"/>
          </marker>
          <marker id="ob-arr-blue" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto">
            <path d="M0 1.5 L10 5 L0 8.5 z" fill="#3b82f6"/>
          </marker>
        </defs>
        <line x1="140" y1="36" x2="140" y2="60" stroke="${stroke}" stroke-width="2" ${mStraight}/>
        <line x1="140" y1="36" x2="140" y2="60" stroke="#3b82f6" stroke-width="2" class="ob-flow-anim"/>
        <path d="M 185 84 L 230 84 L 230 144 L 185 144" fill="none" stroke="#3b82f6" stroke-width="2" ${mBranch}/>
        <path d="M 185 84 L 230 84 L 230 144 L 185 144" fill="none" stroke="#60a5fa" stroke-width="2" class="ob-flow-anim"/>
        <path d="M 95 144 L 46 144 L 46 84 L 92 84" fill="none" stroke="#3b82f6" stroke-width="2" ${mBranch}/>
        <path d="M 95 144 L 46 144 L 46 84 L 92 84" fill="none" stroke="#60a5fa" stroke-width="2" class="ob-flow-anim"/>
        <rect x="98" y="10" width="84" height="26" rx="13" fill="${isDark ? '#0c4a6e' : '#f0f9ff'}" stroke="#0284c7" stroke-width="2"/>
        <text x="140" y="27" text-anchor="middle" font-size="11" font-weight="700" fill="${textCol}">Inizio</text>
        <polygon points="140,62 185,84 140,106 95,84" fill="${isDark ? '#451a03' : '#fffbeb'}" stroke="#d97706" stroke-width="2"/>
        <text x="140" y="88" text-anchor="middle" font-size="10.5" font-weight="700" fill="${textCol}">i &lt; 5</text>
        <text x="205" y="77" font-size="10" font-weight="700" fill="#16a34a">V</text>
        <rect x="95" y="130" width="90" height="28" rx="4" fill="${nodeFill}" stroke="#4f46e5" stroke-width="2"/>
        <text x="140" y="148" text-anchor="middle" font-size="10.5" font-weight="600" fill="${textCol}">i = i + 1</text>
      </svg>`;
  }

  function buildCanvasPreviewSvg(gridStyle, themeMode) {
    const isDark = themeMode === 'dark' || (themeMode === 'system' && window.matchMedia?.('(prefers-color-scheme: dark)').matches);
    const bg = isDark ? '#0f1014' : '#ffffff';
    const gridCol = isDark ? '#27272a' : '#cbd5e1';
    const nodeFill = isDark ? '#18181b' : '#eef2ff';
    const textCol = isDark ? '#f4f4f5' : '#1e293b';
    const pat = gridStyle === 'dots'
      ? `<pattern id="ob-g" width="16" height="16" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1.2" fill="${gridCol}"/></pattern>`
      : gridStyle === 'squares'
        ? `<pattern id="ob-g" width="16" height="16" patternUnits="userSpaceOnUse"><path d="M 16 0 L 0 0 0 16" fill="none" stroke="${gridCol}" stroke-width="0.9"/></pattern>`
        : '';
    return `
      <svg class="onboarding-svg-preview" viewBox="0 0 280 190" style="background:${bg}">
        <defs>${pat}</defs>
        ${pat ? '<rect width="280" height="190" fill="url(#ob-g)"/>' : ''}
        <line x1="140" y1="54" x2="140" y2="82" stroke="#3b82f6" stroke-width="2" class="ob-flow-anim"/>
        <line x1="140" y1="114" x2="140" y2="142" stroke="#3b82f6" stroke-width="2" class="ob-flow-anim"/>
        <rect x="94" y="26" width="92" height="28" rx="14" fill="${isDark ? '#0c4a6e' : '#f0f9ff'}" stroke="#0284c7" stroke-width="2"/>
        <text x="140" y="44" text-anchor="middle" font-size="11" font-weight="700" fill="${textCol}">Inizio</text>
        <rect x="82" y="82" width="116" height="32" rx="5" fill="${nodeFill}" stroke="#4f46e5" stroke-width="2"/>
        <text x="140" y="102" text-anchor="middle" font-size="11" font-weight="600" fill="${textCol}">somma = a + b</text>
        <rect x="94" y="142" width="92" height="28" rx="14" fill="${isDark ? '#0c4a6e' : '#f0f9ff'}" stroke="#0284c7" stroke-width="2"/>
        <text x="140" y="160" text-anchor="middle" font-size="11" font-weight="700" fill="${textCol}">Fine</text>
      </svg>`;
  }

  function renderOnboardingStep() {
    const body = document.getElementById('onboarding-body');
    const pill = document.getElementById('onboarding-step-pill');
    const title = document.getElementById('onboarding-title');
    const subtitle = document.getElementById('onboarding-subtitle');
    const btnPrev = document.getElementById('btn-onboarding-prev');
    const btnNext = document.getElementById('btn-onboarding-next');
    const dots = document.getElementById('onboarding-dots');
    if (!body) return;

    const total = 4;
    if (pill) pill.textContent = `Passo ${onboardingStep + 1} di ${total}`;
    if (btnPrev) btnPrev.style.visibility = onboardingStep === 0 ? 'hidden' : 'visible';
    if (btnNext) btnNext.textContent = onboardingStep === total - 1 ? 'Inizia a usare FlowDraw ✓' : 'Avanti →';
    if (dots) {
      dots.innerHTML = Array.from({ length: total }, (_, i) => `<span class="onboarding-dot${i === onboardingStep ? ' active' : ''}"></span>`).join('');
    }

    if (onboardingStep === 0) {
      if (title) title.textContent = 'Cosa stai studiando?';
      if (subtitle) subtitle.textContent = 'Adatteremo il codice generato e gli aiuti al tuo livello scolastico.';
      const lang = settings.defaultCodeLang || 'c';
      const cStyle = settings.cMainStyle || 'simple';
      const sampleCode = lang === 'python'
        ? `a = int(input())\nb = int(input())\nsomma = a + b\nprint("Risultato:", somma)`
        : lang === 'pseudocode'
          ? `INIZIO\n  LEGGI a, b\n  somma ← a + b\n  SCRIVI somma\nFINE`
          : `#include <stdio.h>\n\n${cStyle === 'void' ? 'int main(void)' : 'int main()'} {\n    int a, b, somma;\n    scanf("%d %d", &a, &b);\n    somma = a + b;\n    printf("%d\\n", somma);\n    return 0;\n}`;

      body.innerHTML = `
        <div class="onboarding-choices">
          <div class="onboarding-choice-label">Linguaggio principale</div>
          <div class="onboarding-opt-row">
            <button type="button" class="onboarding-opt${lang === 'c' ? ' active' : ''}" data-ob-lang="c"><strong>C</strong><span>Scuola / Dev-C++</span></button>
            <button type="button" class="onboarding-opt${lang === 'python' ? ' active' : ''}" data-ob-lang="python"><strong>Python</strong><span>Semplice e moderno</span></button>
            <button type="button" class="onboarding-opt${lang === 'pseudocode' ? ' active' : ''}" data-ob-lang="pseudocode"><strong>Pseudo</strong><span>Solo logica</span></button>
          </div>
          ${lang === 'c' ? `
          <div class="onboarding-choice-label">Come scrivi il main in C?</div>
          <div class="onboarding-opt-group">
            <button type="button" class="onboarding-opt${cStyle === 'simple' ? ' active' : ''}" data-ob-cstyle="simple">
              <strong>int main() — Semplice (Consigliato)</strong>
              <span>Senza "void", identico a come si usa a scuola su Dev-C++.</span>
            </button>
            <button type="button" class="onboarding-opt${cStyle === 'void' ? ' active' : ''}" data-ob-cstyle="void">
              <strong>int main(void) — Standard ANSI</strong>
              <span>Per chi ha già studiato funzioni e parametri in C.</span>
            </button>
          </div>` : ''}
        </div>
        <div class="onboarding-preview-box">
          <div class="onboarding-preview-caption">Anteprima codice generato</div>
          <pre class="onboarding-code-preview"></pre>
        </div>`;
      body.querySelector('.onboarding-code-preview').textContent = sampleCode;

      body.querySelectorAll('[data-ob-lang]').forEach((b) => {
        b.addEventListener('click', () => {
          settings.defaultCodeLang = b.dataset.obLang;
          saveSettings();
          applyVisualSettings();
          renderOnboardingStep();
        });
      });
      body.querySelectorAll('[data-ob-cstyle]').forEach((b) => {
        b.addEventListener('click', () => {
          settings.cMainStyle = b.dataset.obCstyle;
          settings.codeSkeletonC = b.dataset.obCstyle === 'void'
            ? '#include <stdio.h>\n\nint main(void) {\n    \n    return 0;\n}'
            : '#include <stdio.h>\n\nint main() {\n    \n    return 0;\n}';
          saveSettings();
          applyVisualSettings();
          renderOnboardingStep();
        });
      });
    } else if (onboardingStep === 1) {
      if (title) title.textContent = 'Come scrivi le variabili in Output?';
      if (subtitle) subtitle.textContent = 'Scegli se richiamarle con un simbolo (es. @max) oppure scriverle in modo classico.';
      const vt = settings.varTriggerChar || '@';
      const ioPreview = vt === 'none'
        ? `"Somma:", somma, "Media:", media`
        : `Somma: ${vt}somma  Media: ${vt}media`;
      body.innerHTML = `
        <div class="onboarding-choices">
          <div class="onboarding-opt-group">
            <button type="button" class="onboarding-opt${vt === '@' ? ' active' : ''}" data-ob-vartrig="@">
              <strong>Con chiocciola @ (Consigliato)</strong>
              <span>Es. Risultato: @max — rapido con autocompletamento.</span>
            </button>
            <button type="button" class="onboarding-opt${vt === 'none' ? ' active' : ''}" data-ob-vartrig="none">
              <strong>Normale (Classico)</strong>
              <span>Es. "Somma:", somma, "Media:", media — senza simboli speciali.</span>
            </button>
          </div>
          <div class="onboarding-choice-label">Altri simboli disponibili</div>
          <div class="onboarding-opt-row">
            <button type="button" class="onboarding-opt${vt === '$' ? ' active' : ''}" data-ob-vartrig="$"><strong>$</strong><span>es. $max</span></button>
            <button type="button" class="onboarding-opt${vt === '/' ? ' active' : ''}" data-ob-vartrig="/"><strong>/</strong><span>es. /max</span></button>
            <button type="button" class="onboarding-opt${vt === '#' ? ' active' : ''}" data-ob-vartrig="#"><strong>#</strong><span>es. #max</span></button>
          </div>
        </div>
        <div class="onboarding-preview-box">
          <div class="onboarding-preview-caption">Anteprima blocco Output</div>
          <pre class="onboarding-code-preview"></pre>
        </div>`;
      body.querySelector('.onboarding-code-preview').textContent = ioPreview;

      body.querySelectorAll('[data-ob-vartrig]').forEach((b) => {
        b.addEventListener('click', () => {
          settings.varTriggerChar = b.dataset.obVartrig;
          saveSettings();
          applyVisualSettings();
          renderOnboardingStep();
        });
      });
    } else if (onboardingStep === 2) {
      if (title) title.textContent = 'Come preferisci le frecce?';
      if (subtitle) subtitle.textContent = 'Guarda l\'anteprima animata a destra per vedere subito cosa cambia.';
      const am = settings.defaultArrowMode || 'auto';
      body.innerHTML = `
        <div class="onboarding-choices">
          <div class="onboarding-opt-group">
            <button type="button" class="onboarding-opt${am === 'auto' ? ' active' : ''}" data-ob-arrow="auto">
              <strong>Automatiche (Consigliato)</strong>
              <span>Punte solo nei bivi e nei ritorni dei cicli, pulito come sul quaderno.</span>
            </button>
            <button type="button" class="onboarding-opt${am === 'all' ? ' active' : ''}" data-ob-arrow="all">
              <strong>Tutte le frecce</strong>
              <span>Mostra la punta su ogni singolo collegamento tra blocchi.</span>
            </button>
            <button type="button" class="onboarding-opt${am === 'none' ? ' active' : ''}" data-ob-arrow="none">
              <strong>Nessuna punta</strong>
              <span>Solo linee pulite senza punte.</span>
            </button>
          </div>
        </div>
        <div class="onboarding-preview-box">
          <div class="onboarding-preview-caption">Anteprima dal vivo</div>
          ${buildArrowPreviewSvg(am, resolveTheme() === 'dark')}
        </div>`;

      body.querySelectorAll('[data-ob-arrow]').forEach((b) => {
        b.addEventListener('click', () => {
          settings.defaultArrowMode = b.dataset.obArrow;
          saveSettings();
          const sel = document.getElementById('select-arrow-mode');
          if (sel) { sel.value = b.dataset.obArrow; sel.dispatchEvent(new Event('change', { bubbles: true })); }
          renderOnboardingStep();
        });
      });
    } else {
      if (title) title.textContent = 'Scegli il tuo foglio e tema';
      if (subtitle) subtitle.textContent = 'Potrai cambiare tutto in qualsiasi momento dalle Impostazioni.';
      const gs = settings.gridStyle || 'dots';
      const th = settings.theme || 'light';
      body.innerHTML = `
        <div class="onboarding-choices">
          <div class="onboarding-choice-label">Sfondo del foglio</div>
          <div class="onboarding-opt-row">
            <button type="button" class="onboarding-opt${gs === 'dots' ? ' active' : ''}" data-ob-grid="dots"><strong>Puntini</strong></button>
            <button type="button" class="onboarding-opt${gs === 'squares' ? ' active' : ''}" data-ob-grid="squares"><strong>Quadretti</strong></button>
            <button type="button" class="onboarding-opt${gs === 'none' ? ' active' : ''}" data-ob-grid="none"><strong>Bianco</strong></button>
          </div>
          <div class="onboarding-choice-label">Tema dell'app</div>
          <div class="onboarding-opt-row">
            <button type="button" class="onboarding-opt${th === 'light' ? ' active' : ''}" data-ob-theme="light"><strong>Chiaro</strong></button>
            <button type="button" class="onboarding-opt${th === 'dark' ? ' active' : ''}" data-ob-theme="dark"><strong>Scuro</strong></button>
            <button type="button" class="onboarding-opt${th === 'system' ? ' active' : ''}" data-ob-theme="system"><strong>Sistema</strong></button>
          </div>
        </div>
        <div class="onboarding-preview-box">
          <div class="onboarding-preview-caption">Anteprima dal vivo</div>
          ${buildCanvasPreviewSvg(gs, th)}
        </div>`;

      body.querySelectorAll('[data-ob-grid]').forEach((b) => {
        b.addEventListener('click', () => {
          settings.gridStyle = b.dataset.obGrid;
          if (b.dataset.obGrid !== 'none') settings.lastGridStyle = b.dataset.obGrid;
          saveSettings();
          applyVisualSettings();
          renderOnboardingStep();
        });
      });
      body.querySelectorAll('[data-ob-theme]').forEach((b) => {
        b.addEventListener('click', () => {
          settings.theme = b.dataset.obTheme;
          saveSettings();
          applyVisualSettings();
          renderOnboardingStep();
        });
      });
    }
  }

  function closeOnboarding() {
    settings.onboardingDone = true;
    saveSettings();
    document.getElementById('onboarding-modal')?.classList.add('hidden');
  }

  function openOnboarding() {
    const modal = document.getElementById('onboarding-modal');
    if (!modal) return;
    onboardingStep = 0;
    renderOnboardingStep();
    modal.classList.remove('hidden');

    const btnPrev = document.getElementById('btn-onboarding-prev');
    const btnNext = document.getElementById('btn-onboarding-next');
    const btnSkip = document.getElementById('btn-onboarding-skip');
    if (btnPrev && !btnPrev.dataset.bound) {
      btnPrev.dataset.bound = '1';
      btnPrev.addEventListener('click', () => {
        if (onboardingStep > 0) { onboardingStep--; renderOnboardingStep(); }
      });
    }
    if (btnNext && !btnNext.dataset.bound) {
      btnNext.dataset.bound = '1';
      btnNext.addEventListener('click', () => {
        if (onboardingStep < 3) { onboardingStep++; renderOnboardingStep(); }
        else { closeOnboarding(); if (hooks.showToast) hooks.showToast('Preferenze salvate! Puoi rifare il questionario dalle Impostazioni.'); }
      });
    }
    if (btnSkip && !btnSkip.dataset.bound) {
      btnSkip.dataset.bound = '1';
      btnSkip.addEventListener('click', closeOnboarding);
    }
  }

  // =========================================================================
  // CUSTOM FLOWDRAW DIALOGS (Replaces all native browser prompt/confirm/alert)
  // =========================================================================
  function createDialogOverlay() {
    const overlay = document.createElement('div');
    overlay.className = 'modal-backdrop flow-dialog-overlay';
    overlay.style.zIndex = '500';
    return overlay;
  }

  function flowPrompt({ title = 'Inserisci valore', message = '', placeholder = '', defaultValue = '', confirmText = 'Conferma', cancelText = 'Annulla' } = {}) {
    return new Promise((resolve) => {
      const overlay = createDialogOverlay();
      const card = document.createElement('div');
      card.className = 'modal-card flow-dialog-card';
      card.innerHTML = `
        <div class="modal-header">
          <h3 class="flow-dialog-title"></h3>
          <button type="button" class="modal-close" aria-label="Chiudi">&times;</button>
        </div>
        <form class="flow-dialog-form">
          <p class="flow-dialog-msg"></p>
          <input type="text" class="flow-dialog-input" autocomplete="off" />
          <div class="flow-dialog-actions">
            <button type="button" class="tool-btn flow-dialog-cancel"></button>
            <button type="submit" class="tool-btn primary flow-dialog-ok"></button>
          </div>
        </form>`;
      card.querySelector('.flow-dialog-title').textContent = title;
      const msgEl = card.querySelector('.flow-dialog-msg');
      if (message) msgEl.textContent = message;
      else msgEl.style.display = 'none';
      const inp = card.querySelector('.flow-dialog-input');
      inp.placeholder = placeholder;
      inp.value = defaultValue;
      card.querySelector('.flow-dialog-cancel').textContent = cancelText;
      card.querySelector('.flow-dialog-ok').textContent = confirmText;

      const finish = (val) => {
        document.removeEventListener('keydown', onKey);
        overlay.remove();
        resolve(val);
      };
      const onKey = (e) => { if (e.key === 'Escape') { e.preventDefault(); finish(null); } };
      document.addEventListener('keydown', onKey);
      overlay.addEventListener('click', (e) => { if (e.target === overlay) finish(null); });
      card.querySelector('.modal-close').addEventListener('click', () => finish(null));
      card.querySelector('.flow-dialog-cancel').addEventListener('click', () => finish(null));
      card.querySelector('.flow-dialog-form').addEventListener('submit', (e) => {
        e.preventDefault();
        finish(inp.value);
      });

      overlay.appendChild(card);
      document.body.appendChild(overlay);
      setTimeout(() => { inp.focus(); inp.select(); }, 0);
    });
  }

  function flowChoose({ title = 'Scegli opzione', message = '', options = [], cancelText = 'Annulla' } = {}) {
    return new Promise((resolve) => {
      const overlay = createDialogOverlay();
      const card = document.createElement('div');
      card.className = 'modal-card flow-dialog-card';
      card.innerHTML = `
        <div class="modal-header">
          <h3 class="flow-dialog-title"></h3>
          <button type="button" class="modal-close" aria-label="Chiudi">&times;</button>
        </div>
        <div class="flow-dialog-body">
          <p class="flow-dialog-msg"></p>
          <div class="flow-dialog-choices"></div>
          <div class="flow-dialog-actions">
            <button type="button" class="tool-btn flow-dialog-cancel"></button>
          </div>
        </div>`;
      card.querySelector('.flow-dialog-title').textContent = title;
      const msgEl = card.querySelector('.flow-dialog-msg');
      if (message) msgEl.textContent = message;
      else msgEl.style.display = 'none';
      card.querySelector('.flow-dialog-cancel').textContent = cancelText;

      const finish = (val) => {
        document.removeEventListener('keydown', onKey);
        overlay.remove();
        resolve(val);
      };
      const onKey = (e) => { if (e.key === 'Escape') { e.preventDefault(); finish(null); } };
      document.addEventListener('keydown', onKey);
      overlay.addEventListener('click', (e) => { if (e.target === overlay) finish(null); });
      card.querySelector('.modal-close').addEventListener('click', () => finish(null));
      card.querySelector('.flow-dialog-cancel').addEventListener('click', () => finish(null));

      const list = card.querySelector('.flow-dialog-choices');
      options.forEach((opt) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = `flow-dialog-choice${opt.active ? ' active' : ''}${opt.danger ? ' danger' : ''}`;
        b.textContent = opt.label;
        b.addEventListener('click', () => finish(opt.value));
        list.appendChild(b);
      });

      overlay.appendChild(card);
      document.body.appendChild(overlay);
    });
  }

  window.FlowDialog = { prompt: flowPrompt, choose: flowChoose };

  window.FlowSettings = {
    init,
    get: () => settings,
    set: (key, val) => { settings[key] = val; saveSettings(); applyVisualSettings(); },
    resolveTheme,
    t,
    feedback,
    openSettingsModal,
    openNotesBinder,
    openShareModal,
    openOnboarding,
    applyVisualSettings,
    checkForUpdates,
    APP_VERSION,
    serializeCompactDoc,
    inflateDocument,
    encodeDocToShareUrl,
    decodeShareString,
    tryDecodeShareHash,
    QR,
    LZ,
    getDefaultDirHandle: () => defaultDirHandle,
  };
})();
