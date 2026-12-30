(() => {
  'use strict';

  const SETTINGS_KEY = 'flowdraw_settings_v1';
  const APP_VERSION = '2.0.0';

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
    firebaseApiKey: '',        // Optional Firebase Web API Key for Anonymous Auth + RTDB Rules
    updateRepo: 'pappalardocarlo51-oss/FlowDraw',
    defaultFolderLabel: '',
    decimalSeparator: '.',     // '.' | ','
    uiLevel: 'student',        // 'beginner' | 'student' | 'advanced' | 'teacher'
    visibleTools: {
      functions: false,
      extraShapes: false,
      connectorAndNote: true,
      advancedBlocks: true,
      importCode: true,
      codePane: true,
      presentMode: false,
      collab: true,
      autoLayout: true,
      advancedExport: false,
      breakpoints: true,
      traceTable: true,
      stepBack: true,
      inspectorAndPalette: true,
    },
    userRole: 'student_advanced', // 'student_basic' | 'student_advanced' | 'teacher'
    showSubprogramTabs: true,
    defaultCodeMode: 'ask',    // 'ask' | 'auto' | 'practice'
    checkerShowStyleWarnings: true,
    simBreakpointsEnabled: true,
    simDefaultView: 'vars',    // 'vars' | 'trace'
    simDefaultSpeed: 6,        // 1..10 (3=slow, 6=normal, 9=fast)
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
    junction:      { fill: '#2563eb', stroke: '#2563eb', textColor: '#1e293b' },
  };

  const I18N = {
    it: {
      homeBtn: 'Home',
      newBtn: 'Nuovo flowchart',
      openBtn: 'Apri file',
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
      searchPlaceholder: 'Cerca un\'impostazione…',
      shapesHeading: 'Blocchi',
      shapesHint: 'Clicca o trascina sul foglio',
      otherShapes: 'Altre figure',
      inspectorTitle: 'Proprietà',
      tracciaHeading: 'Traccia',
      tracciaPlaceholder: 'Scrivi qui la traccia dell\'esercizio…',
      notesBinderTitle: 'Note',
      notesHideLabel: 'Nascondi note sul foglio',
      notesShowLabel: 'Mostra note sul foglio',
      notesAddBtn: '+ Nuova nota',
      notesEmpty: 'Nessuna nota presente nel flowchart.',
      shareTitle: 'Condividi',
      catAppearance: 'Aspetto',
      catInterface: 'Spazio di lavoro',
      catEditor: 'Editor e Disegno',
      catVarTable: 'Tabella Variabili',
      catSaveShare: 'File e Condivisione',
      resetBtn: 'Ripristina predefiniti',
      clearHistoryBtn: 'Svuota cronologia',
      pickFolderBtn: 'Scegli cartella…',
      shareOpenBtn: 'Genera Link e QR',
      copyLinkBtn: 'Copia link',
    },
    en: {
      homeBtn: 'Home',
      newBtn: 'New flowchart',
      openBtn: 'Open file',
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
      searchPlaceholder: 'Search settings…',
      shapesHeading: 'Blocks',
      shapesHint: 'Click or drag onto canvas',
      otherShapes: 'Other shapes',
      inspectorTitle: 'Properties',
      tracciaHeading: 'Prompt',
      tracciaPlaceholder: 'Write the exercise prompt here…',
      notesBinderTitle: 'Notes',
      notesHideLabel: 'Hide notes on canvas',
      notesShowLabel: 'Show notes on canvas',
      notesAddBtn: '+ New note',
      notesEmpty: 'No notes in this flowchart yet.',
      shareTitle: 'Share',
      catAppearance: 'Appearance',
      catInterface: 'Workspace',
      catEditor: 'Editor & Drawing',
      catVarTable: 'Variable Table',
      catSaveShare: 'Files & Sharing',
      resetBtn: 'Reset defaults',
      clearHistoryBtn: 'Clear history',
      pickFolderBtn: 'Choose folder…',
      shareOpenBtn: 'Generate Link & QR',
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
      if (window.__savedSettingsFile && typeof window.__savedSettingsFile === 'object') {
        return deepMerge(DEFAULT_SETTINGS, window.__savedSettingsFile);
      }
      const raw = localStorage.getItem(SETTINGS_KEY);
      if (raw) {
        return deepMerge(DEFAULT_SETTINGS, JSON.parse(raw));
      }
    } catch (_) {}
    return deepMerge(DEFAULT_SETTINGS, null);
  }

  function saveSettings() {
    try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch (_) {}
    try {
      if (window.ipc?.postMessage) {
        window.ipc.postMessage(JSON.stringify({ cmd: 'save_settings', settings }));
      }
    } catch (_) {}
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
  const SCHOOL_STORAGE_KEY = 'flowdraw_school_v2';
  const TEACHER_CLASS_KEY = 'flowdraw_teacher_class_v1';
  const ALL_CODE_LANGS = ['c', 'python', 'pseudocode', 'javascript'];
  const SCHOOL_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'; // 32 unambiguous chars (no 0, 1, I, O)
  let pinFailCount = 0;
  let pinLockUntil = 0;
  let focusLossLastTs = 0;
  let schoolRoleTab = 'student'; // 'student' | 'teacher'
  let teacherPollTimer = null;
  let studentExitPollTimer = null;

  function loadTeacherClass() {
    try {
      const s = localStorage.getItem(TEACHER_CLASS_KEY);
      return s ? JSON.parse(s) : null;
    } catch (_) { return null; }
  }
  let teacherClass = loadTeacherClass();
  function saveTeacherClass(tc) {
    teacherClass = tc || null;
    try {
      if (teacherClass) localStorage.setItem(TEACHER_CLASS_KEY, JSON.stringify(teacherClass));
      else localStorage.removeItem(TEACHER_CLASS_KEY);
    } catch (_) {}
  }

  function hashPinSimple(pin) {
    const s = String(pin || '').trim();
    if (!s) return '';
    // Salted multi-round FNV/Murmur mix (20-bit compact hash for short offline codes)
    let h = 0x811C9DC5 ^ 0x5F3759DF;
    for (let r = 0; r < 64; r++) {
      h ^= (r * 0x9E3779B9) >>> 0;
      for (let i = 0; i < s.length; i++) {
        h ^= s.charCodeAt(i);
        h = Math.imul(h, 0x01000193) >>> 0;
      }
      h = Math.imul(h ^ (h >>> 15), 0x85EBCA6B) >>> 0;
    }
    const v20 = ((h >>> 0) & 0xFFFFF) || 1;
    return 'h' + v20.toString(16).padStart(5, '0');
  }

  function crc16Ccitt(bytes) {
    // Standard CRC-16/CCITT-FALSE (poly 0x1021, init 0xFFFF): 100% single, double & burst error detection
    let crc = 0xFFFF;
    for (let i = 0; i < bytes.length; i++) {
      crc ^= (bytes[i] & 0xFF) << 8;
      for (let b = 0; b < 8; b++) {
        crc = (crc & 0x8000) ? (((crc << 1) ^ 0x1021) & 0xFFFF) : ((crc << 1) & 0xFFFF);
      }
    }
    return crc & 0xFFFF;
  }

  function computeSchoolCrc16(flags14, pin20, nameToken) {
    const nameBytes = new TextEncoder().encode(String(nameToken || '').trim().toUpperCase());
    const buf = new Uint8Array(6 + nameBytes.length);
    buf[0] = (flags14 >>> 8) & 0xFF;
    buf[1] = flags14 & 0xFF;
    buf[2] = (pin20 >>> 16) & 0xFF;
    buf[3] = (pin20 >>> 8) & 0xFF;
    buf[4] = pin20 & 0xFF;
    buf[5] = 0xFD;
    buf.set(nameBytes, 6);
    return crc16Ccitt(buf);
  }

  function signSchoolConfig(cfg) {
    const raw = JSON.stringify([
      cfg.name, cfg.allowedLangs, !!cfg.disableCodegen, !!cfg.disablePractice,
      !!cfg.disableImportCode, !!cfg.disableCollab, !!cfg.disableTemplates,
      !!cfg.disableAutoFix, !!cfg.disableSimulator, !!cfg.disableShare,
      !!cfg.disablePresent, !!cfg.trackFocusLoss,
      !!cfg.disableFunctions, !!cfg.disableExtraShapes, !!cfg.disableBreakpoints,
      !!cfg.disableTraceTable, !!cfg.disablePracticeRun, !!cfg.disableAutoLayout,
      cfg.pinHash || '', cfg.focusLosses || 0,
    ]);
    return 's' + crc16Ccitt(new TextEncoder().encode('FD_LOCK:' + raw)).toString(16).padStart(4, '0');
  }

  function encodeBase32Fixed(numBig, chars) {
    let n = BigInt(numBig);
    let out = '';
    for (let i = 0; i < chars; i++) {
      out = SCHOOL_ALPHABET[Number(n & 31n)] + out;
      n >>= 5n;
    }
    return out;
  }

  function decodeBase32Fixed(str) {
    let n = 0n;
    for (let i = 0; i < str.length; i++) {
      const idx = SCHOOL_ALPHABET.indexOf(str[i]);
      if (idx < 0) return null;
      n = (n << 5n) | BigInt(idx);
    }
    return n;
  }

  function normalizeSchoolConfig(raw, fromFile = false) {
    if (!raw || typeof raw !== 'object') return null;
    const allowed = Array.isArray(raw.allowedLangs)
      ? raw.allowedLangs.filter((l) => ALL_CODE_LANGS.includes(l))
      : ALL_CODE_LANGS.slice();
    const cfg = {
      active: raw.active !== false,
      name: String(raw.name || 'Classe').slice(0, 48),
      allowedLangs: allowed.length ? allowed : ['pseudocode'],
      disableCodegen: !!raw.disableCodegen,
      disablePractice: !!raw.disablePractice,
      disableImportCode: !!raw.disableImportCode,
      disableCollab: !!raw.disableCollab,
      disableTemplates: !!raw.disableTemplates,
      disableAutoFix: !!raw.disableAutoFix,
      disableSimulator: !!raw.disableSimulator,
      disableShare: !!raw.disableShare,
      disablePresent: !!raw.disablePresent,
      trackFocusLoss: !!raw.trackFocusLoss,
      disableFunctions: !!raw.disableFunctions,
      disableExtraShapes: !!raw.disableExtraShapes,
      disableBreakpoints: !!raw.disableBreakpoints,
      disableTraceTable: !!raw.disableTraceTable,
      disablePracticeRun: !!raw.disablePracticeRun,
      disableAutoLayout: !!raw.disableAutoLayout,
      focusLosses: Math.max(0, Number(raw.focusLosses) || 0),
      studentName: raw.studentName ? String(raw.studentName).trim().slice(0, 60) : '',
      studentId: raw.studentId ? String(raw.studentId).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 32) : '',
      classCode: raw.classCode ? String(raw.classCode).trim().toUpperCase().slice(0, 12) : '',
      pinHash: raw.pinHash ? String(raw.pinHash) : (raw.pin ? hashPinSimple(raw.pin) : ''),
      fromFile: !!fromFile,
    };
    cfg.sig = signSchoolConfig(cfg);
    return cfg;
  }

  function loadSchoolConfig() {
    if (window.__schoolConfigFile && typeof window.__schoolConfigFile === 'object') {
      return normalizeSchoolConfig(window.__schoolConfigFile, true);
    }
    if (window.__schoolLockFile && typeof window.__schoolLockFile === 'object') {
      return normalizeSchoolConfig(window.__schoolLockFile, false);
    }
    try {
      const saved = localStorage.getItem(SCHOOL_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        const norm = normalizeSchoolConfig(parsed, false);
        if (norm && (!parsed.sig || parsed.sig === norm.sig)) return norm;
      }
    } catch (_) {}
    return null;
  }

  let schoolConfig = loadSchoolConfig();

  function saveSchoolConfig(cfg, verifiedPinHash = '') {
    schoolConfig = cfg ? normalizeSchoolConfig(cfg, false) : null;
    try {
      if (schoolConfig) localStorage.setItem(SCHOOL_STORAGE_KEY, JSON.stringify(schoolConfig));
      else localStorage.removeItem(SCHOOL_STORAGE_KEY);
    } catch (_) {}
    try {
      if (window.ipc?.postMessage) {
        if (schoolConfig) {
          window.ipc.postMessage(JSON.stringify({ cmd: 'set_school_lock', config: schoolConfig }));
        } else {
          window.ipc.postMessage(JSON.stringify({ cmd: 'clear_school_lock', pinHash: verifiedPinHash }));
        }
      }
    } catch (_) {}
    applySchoolPolicy();
    applyVisualSettings();
  }

  function packSchoolFlags(cfg) {
    let flags = 0;
    const allowed = Array.isArray(cfg.allowedLangs) && cfg.allowedLangs.length ? cfg.allowedLangs : ALL_CODE_LANGS;
    ALL_CODE_LANGS.forEach((l, i) => { if (allowed.includes(l)) flags |= (1 << i); });
    if (cfg.disableCodegen) flags |= (1 << 4);
    if (cfg.disablePractice) flags |= (1 << 5);
    if (cfg.disableImportCode) flags |= (1 << 6);
    if (cfg.disableCollab) flags |= (1 << 7);
    if (cfg.disableTemplates) flags |= (1 << 8);
    if (cfg.disableAutoFix) flags |= (1 << 9);
    if (cfg.disableSimulator) flags |= (1 << 10);
    if (cfg.disableShare) flags |= (1 << 11);
    if (cfg.disablePresent) flags |= (1 << 12);
    if (cfg.trackFocusLoss) flags |= (1 << 13);
    return flags;
  }

  function unpackSchoolFlags(flags) {
    const allowedLangs = ALL_CODE_LANGS.filter((_, i) => (flags & (1 << i)) !== 0);
    return {
      allowedLangs: allowedLangs.length ? allowedLangs : ['pseudocode'],
      disableCodegen: !!(flags & (1 << 4)),
      disablePractice: !!(flags & (1 << 5)),
      disableImportCode: !!(flags & (1 << 6)),
      disableCollab: !!(flags & (1 << 7)),
      disableTemplates: !!(flags & (1 << 8)),
      disableAutoFix: !!(flags & (1 << 9)),
      disableSimulator: !!(flags & (1 << 10)),
      disableShare: !!(flags & (1 << 11)),
      disablePresent: !!(flags & (1 << 12)),
      trackFocusLoss: !!(flags & (1 << 13)),
    };
  }

  function packSchoolExtraFlags(cfg) {
    let ex = 0;
    if (cfg.disableFunctions) ex |= (1 << 0);
    if (cfg.disableExtraShapes) ex |= (1 << 1);
    if (cfg.disableBreakpoints) ex |= (1 << 2);
    if (cfg.disableTraceTable) ex |= (1 << 3);
    if (cfg.disablePracticeRun) ex |= (1 << 4);
    if (cfg.disableAutoLayout) ex |= (1 << 5);
    return ex;
  }

  function unpackSchoolExtraFlags(ex) {
    return {
      disableFunctions: !!(ex & (1 << 0)),
      disableExtraShapes: !!(ex & (1 << 1)),
      disableBreakpoints: !!(ex & (1 << 2)),
      disableTraceTable: !!(ex & (1 << 3)),
      disablePracticeRun: !!(ex & (1 << 4)),
      disableAutoLayout: !!(ex & (1 << 5)),
    };
  }

  function encodeSchoolCode(cfg) {
    const flags = packSchoolFlags(cfg);
    const extraFlags = packSchoolExtraFlags(cfg);
    const cleanName = String(cfg.name || 'Classe').trim().replace(/\s+/g, ' ').slice(0, 24);
    const nameToken = cleanName.replace(/[^A-Za-z0-9À-ÿ ]/g, '').trim().replace(/\s+/g, '_') || 'Classe';
    const pinHex = cfg.pinHash && cfg.pinHash.startsWith('h') ? parseInt(cfg.pinHash.slice(1), 16) : 0;
    const crc16 = computeSchoolCrc16(flags, pinHex, nameToken);
    let baseCode = '';
    if (!pinHex) {
      // 6 chars = 30 bits: 14-bit flags + 16-bit CRC-16/CCITT
      const packed = (BigInt(flags & 0x3FFF) << 16n) | BigInt(crc16);
      const raw = encodeBase32Fixed(packed, 6);
      baseCode = `${nameToken}-${raw.slice(0, 3)}-${raw.slice(3)}`;
    } else {
      // 10 chars = 50 bits: 14-bit flags + 20-bit salted PIN + 16-bit CRC-16/CCITT
      const packed = (BigInt(flags & 0x3FFF) << 36n) | (BigInt(pinHex & 0xFFFFF) << 16n) | BigInt(crc16);
      const raw = encodeBase32Fixed(packed, 10);
      baseCode = `${nameToken}-${raw.slice(0, 5)}-${raw.slice(5)}`;
    }
    if (!extraFlags) return baseCode;
    // Append backward-compatible 2-char extension (-E<2 base32 chars>: 6-bit extraFlags + 4-bit checksum)
    const chk = ((extraFlags ^ (flags & 0x3F) ^ 0xA) & 0xF);
    const extPacked = BigInt(((extraFlags & 0x3F) << 4) | chk);
    return `${baseCode}-E${encodeBase32Fixed(extPacked, 2)}`;
  }

  function decodeSchoolCode(code) {
    let clean = String(code || '').trim();
    if (!clean) return null;

    // Optional School Mode 2.1 extension suffix: -E<2 base32 chars>
    let extRaw = null;
    const extMatch = clean.match(/-E([2-9A-HJ-NP-Za-hj-np-z]{2})$/);
    if (extMatch) {
      extRaw = extMatch[1].toUpperCase();
      clean = clean.slice(0, -extMatch[0].length);
    }

    // 1. Custom-name CRC-16/CCITT short code: <Nome>-XXX-XXX (6) or <Nome>-XXXXX-XXXXX (10)
    const mNamed = clean.match(/^(.+?)-([2-9A-HJ-NP-Za-hj-np-z]{3}|[2-9A-HJ-NP-Za-hj-np-z]{5})-([2-9A-HJ-NP-Za-hj-np-z]{3}|[2-9A-HJ-NP-Za-hj-np-z]{5})$/);
    if (mNamed && mNamed[2].length === mNamed[3].length) {
      const nameToken = mNamed[1].trim().replace(/\s+/g, '_');
      const norm = (mNamed[2] + mNamed[3]).toUpperCase();
      const packed = decodeBase32Fixed(norm);
      if (packed !== null) {
        let flags = 0;
        let pin20 = 0;
        let crc = 0;
        if (norm.length === 6) {
          flags = Number((packed >> 16n) & 0x3FFFn);
          crc = Number(packed & 0xFFFFn);
        } else if (norm.length === 10) {
          flags = Number((packed >> 36n) & 0x3FFFn);
          pin20 = Number((packed >> 16n) & 0xFFFFFn);
          crc = Number(packed & 0xFFFFn);
        }
        if (crc === computeSchoolCrc16(flags, pin20, nameToken)) {
          let extraObj = {};
          if (extRaw) {
            const extVal = decodeBase32Fixed(extRaw);
            if (extVal === null) return null;
            const exFlags = Number((extVal >> 4n) & 0x3Fn);
            const exChk = Number(extVal & 0xFn);
            const expectedChk = ((exFlags ^ (flags & 0x3F) ^ 0xA) & 0xF);
            if (exChk !== expectedChk) return null;
            extraObj = unpackSchoolExtraFlags(exFlags);
          }
          return normalizeSchoolConfig({
            active: true,
            name: nameToken.replace(/_/g, ' '),
            ...unpackSchoolFlags(flags),
            ...extraObj,
            pinHash: pin20 ? ('h' + pin20.toString(16).padStart(5, '0')) : '',
          }, false);
        }
      }
      return null;
    }

    // 2. Legacy FD-SCHOOL-... Base64 code (backward compatible)
    if (!clean.startsWith('FD-SCHOOL-')) return null;
    try {
      let b64 = clean.slice('FD-SCHOOL-'.length).replace(/-/g, '+').replace(/_/g, '/');
      while (b64.length % 4) b64 += '=';
      const bin = atob(b64);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      const p = JSON.parse(new TextDecoder().decode(bytes));
      if (!p || typeof p !== 'object') return null;
      return normalizeSchoolConfig({
        active: true,
        name: p.n || 'Classe',
        allowedLangs: Array.isArray(p.l) ? p.l : ALL_CODE_LANGS,
        disableCodegen: !!p.c,
        disablePractice: !!p.pr,
        disableImportCode: !!p.i,
        disableCollab: !!p.o,
        disableTemplates: !!p.t,
        disableAutoFix: !!p.af,
        disableSimulator: !!p.sm,
        disableShare: !!p.sh,
        disablePresent: !!p.ps,
        trackFocusLoss: !!p.fl,
        pinHash: p.p || '',
      }, false);
    } catch (_) {
      return null;
    }
  }

  const FIREBASE_RTDB_URL = 'https://listagiochi-f97fb-default-rtdb.europe-west1.firebasedatabase.app';

  function randomShortCloudId() {
    let id = '';
    const buf = new Uint8Array(5);
    if (window.crypto?.getRandomValues) window.crypto.getRandomValues(buf);
    else for (let i = 0; i < 5; i++) buf[i] = Math.floor(Math.random() * 256);
    for (let i = 0; i < 5; i++) id += SCHOOL_ALPHABET[buf[i] & 31];
    return id;
  }

  // =========================================================================
  // Cryptographic PIN Hashing (PBKDF2-SHA256) & Pure-JS ZIP Archive Builder
  // =========================================================================
  function bytesToHexStr(bytes) {
    return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  }

  function hexToBytes(hex) {
    const clean = String(hex || '').trim();
    const out = new Uint8Array(Math.floor(clean.length / 2));
    for (let i = 0; i < out.length; i++) out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16) || 0;
    return out;
  }

  async function hashPinPBKDF2(pin, saltHex = '') {
    const cleanPin = String(pin || '').trim();
    if (!cleanPin) return '';
    const salt = saltHex
      ? hexToBytes(saltHex)
      : (() => {
        const b = new Uint8Array(16);
        if (window.crypto?.getRandomValues) window.crypto.getRandomValues(b);
        else for (let i = 0; i < 16; i++) b[i] = Math.floor(Math.random() * 256);
        return b;
      })();
    if (window.crypto?.subtle) {
      const keyMat = await window.crypto.subtle.importKey(
        'raw', new TextEncoder().encode(cleanPin), 'PBKDF2', false, ['deriveBits']
      );
      const bits = await window.crypto.subtle.deriveBits(
        { name: 'PBKDF2', salt, iterations: 100000, hash: 'SHA-256' }, keyMat, 256
      );
      return `pbkdf2$100000$${bytesToHexStr(salt)}$${bytesToHexStr(new Uint8Array(bits))}`;
    }
    return hashPinSimple(cleanPin);
  }

  async function verifyPinPBKDF2(pin, storedHash) {
    if (!storedHash) return true;
    const cleanPin = String(pin || '').trim();
    if (storedHash.startsWith('pbkdf2$')) {
      const parts = storedHash.split('$');
      if (parts.length !== 4) return false;
      const iters = Math.max(1000, Number(parts[1]) || 100000);
      const salt = hexToBytes(parts[2]);
      const expectedHex = parts[3];
      if (!window.crypto?.subtle) return false;
      const keyMat = await window.crypto.subtle.importKey(
        'raw', new TextEncoder().encode(cleanPin), 'PBKDF2', false, ['deriveBits']
      );
      const bits = await window.crypto.subtle.deriveBits(
        { name: 'PBKDF2', salt, iterations: iters, hash: 'SHA-256' }, keyMat, 256
      );
      const actualHex = bytesToHexStr(new Uint8Array(bits));
      if (actualHex.length !== expectedHex.length) return false;
      let diff = 0;
      for (let i = 0; i < actualHex.length; i++) diff |= actualHex.charCodeAt(i) ^ expectedHex.charCodeAt(i);
      return diff === 0;
    }
    // Backward compatibility with legacy 20-bit offline code PIN hashes (`h...`)
    return hashPinSimple(cleanPin) === storedHash;
  }

  // Pure-JS PKZIP (Store-only, IEEE CRC-32) for exporting all exam submissions in 1 .zip
  const CRC32_TABLE = (() => {
    const tbl = new Uint32Array(256);
    for (let i = 0; i < 256; i++) {
      let c = i;
      for (let k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
      tbl[i] = c >>> 0;
    }
    return tbl;
  })();

  function crc32Bytes(data) {
    let crc = 0xFFFFFFFF;
    for (let i = 0; i < data.length; i++) crc = CRC32_TABLE[(crc ^ data[i]) & 0xFF] ^ (crc >>> 8);
    return (crc ^ 0xFFFFFFFF) >>> 0;
  }

  function buildZipArchive(files) {
    const te = new TextEncoder();
    const localParts = [];
    const centralParts = [];
    let offset = 0;

    for (const f of files || []) {
      const nameBytes = te.encode(String(f.name || 'file.txt'));
      const dataBytes = f.data instanceof Uint8Array ? f.data : te.encode(String(f.content ?? ''));
      const crc = crc32Bytes(dataBytes);

      const lfh = new Uint8Array(30 + nameBytes.length);
      const lv = new DataView(lfh.buffer);
      lv.setUint32(0, 0x04034B50, true);
      lv.setUint16(4, 20, true);
      lv.setUint16(6, 0x0800, true); // UTF-8 filename flag
      lv.setUint16(8, 0, true);      // Store (no compression)
      lv.setUint32(14, crc, true);
      lv.setUint32(18, dataBytes.length, true);
      lv.setUint32(22, dataBytes.length, true);
      lv.setUint16(26, nameBytes.length, true);
      lfh.set(nameBytes, 30);
      localParts.push(lfh, dataBytes);

      const cdh = new Uint8Array(46 + nameBytes.length);
      const cv = new DataView(cdh.buffer);
      cv.setUint32(0, 0x02014B50, true);
      cv.setUint16(4, 20, true);
      cv.setUint16(6, 20, true);
      cv.setUint16(8, 0x0800, true);
      cv.setUint16(10, 0, true);
      cv.setUint32(16, crc, true);
      cv.setUint32(20, dataBytes.length, true);
      cv.setUint32(24, dataBytes.length, true);
      cv.setUint16(28, nameBytes.length, true);
      cv.setUint32(42, offset, true);
      cdh.set(nameBytes, 46);
      centralParts.push(cdh);

      offset += lfh.length + dataBytes.length;
    }

    const cdSize = centralParts.reduce((a, b) => a + b.length, 0);
    const eocd = new Uint8Array(22);
    const ev = new DataView(eocd.buffer);
    ev.setUint32(0, 0x06054B50, true);
    ev.setUint16(8, (files || []).length, true);
    ev.setUint16(10, (files || []).length, true);
    ev.setUint32(12, cdSize, true);
    ev.setUint32(16, offset, true);

    const totalLen = offset + cdSize + eocd.length;
    const zip = new Uint8Array(totalLen);
    let pos = 0;
    for (const p of localParts) { zip.set(p, pos); pos += p.length; }
    for (const p of centralParts) { zip.set(p, pos); pos += p.length; }
    zip.set(eocd, pos);
    return zip;
  }

  // =========================================================================
  // Firebase Anonymous Auth (aligns 100% with firebase.rules.json)
  // =========================================================================
  let fbAuthCache = null; // { idToken, uid, expiresAt }

  async function ensureFirebaseAuth() {
    const apiKey = String(settings.firebaseApiKey || '').trim();
    if (!apiKey) return null;
    const now = Date.now();
    if (fbAuthCache && fbAuthCache.idToken && fbAuthCache.expiresAt > now + 60000) {
      return fbAuthCache;
    }
    try {
      const saved = sessionStorage.getItem('flowdraw_fb_auth_v1');
      if (saved) {
        const p = JSON.parse(saved);
        if (p && p.apiKey === apiKey && p.idToken && p.expiresAt > now + 60000) {
          fbAuthCache = p;
          return fbAuthCache;
        }
      }
    } catch (_) {}
    try {
      const res = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=${encodeURIComponent(apiKey)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ returnSecureToken: true }),
      });
      if (!res.ok) return null;
      const data = await res.json();
      if (!data || !data.idToken || !data.localId) return null;
      fbAuthCache = {
        apiKey,
        idToken: data.idToken,
        uid: data.localId,
        expiresAt: now + Math.max(300, Number(data.expiresIn) || 3600) * 1000,
      };
      try { sessionStorage.setItem('flowdraw_fb_auth_v1', JSON.stringify(fbAuthCache)); } catch (_) {}
      return fbAuthCache;
    } catch (_) {
      return null;
    }
  }

  function fbUrl(relPath, auth) {
    const base = `${FIREBASE_RTDB_URL}${relPath}`;
    return (auth && auth.idToken) ? `${base}?auth=${encodeURIComponent(auth.idToken)}` : base;
  }

  async function publishCloudSchoolCode(offlineCode, extras = {}) {
    const auth = await ensureFirebaseAuth();
    for (let attempt = 0; attempt < 3; attempt++) {
      const id = randomShortCloudId();
      try {
        const body = {
          code: offlineCode,
          ts: Date.now(),
          ...(auth?.uid ? { teacherUid: auth.uid } : {}),
          ...(extras.pinHash ? { pinHash: extras.pinHash } : {}),
          ...(extras.examPrompt ? { examPrompt: extras.examPrompt } : {}),
          ...(extras.skeletonDoc ? { skeletonDoc: extras.skeletonDoc } : {}),
          ...(Array.isArray(extras.testCases) && extras.testCases.length ? { testCases: extras.testCases } : {}),
        };
        const res = await fetch(fbUrl(`/flowdraw_classes/${id}.json`, auth), {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        });
        if (res.ok) return id;
      } catch (_) {
        return null;
      }
    }
    return null;
  }

  async function fetchCloudSchoolRecord(shortId) {
    const id = String(shortId || '').trim().toUpperCase().replace(/[\s-]+/g, '');
    if (!/^[2-9A-HJ-NP-Z]{5}$/.test(id)) return null;
    try {
      const auth = await ensureFirebaseAuth();
      const res = await fetch(fbUrl(`/flowdraw_classes/${id}.json`, auth), { cache: 'no-store' });
      if (!res.ok) return null;
      return await res.json();
    } catch (_) {
      return null;
    }
  }

  async function fetchCloudSchoolCode(shortId) {
    const data = await fetchCloudSchoolRecord(shortId);
    const codeStr = data && typeof data.code === 'string' ? data.code : null;
    if (!codeStr) return null;
    const cfg = decodeSchoolCode(codeStr);
    if (!cfg) return null;
    if (data.pinHash) cfg.pinHash = data.pinHash;
    if (data.examPrompt) cfg.examPrompt = data.examPrompt;
    if (data.skeletonDoc) cfg.skeletonDoc = data.skeletonDoc;
    if (Array.isArray(data.testCases)) cfg.testCases = data.testCases;
    return cfg;
  }

  async function submitExamToCloud(overridePayload = null) {
    if (!schoolConfig || !schoolConfig.active) return { ok: false, error: 'Modalità Classe non attiva' };
    const doc = overridePayload?.doc || (hooks.getDoc ? hooks.getDoc() : null);
    if (!doc) return { ok: false, error: 'Nessun documento aperto' };
    let testSummary = { passed: 0, total: 0 };
    if (window.FlowChecker && doc.codeDrafts) {
      const lang = doc.codeDrafts.c ? 'c' : (doc.codeDrafts.python ? 'python' : null);
      if (lang) {
        const chk = window.FlowChecker.check(doc.codeDrafts[lang], lang, doc, { testCases: schoolConfig.testCases || doc.testCases });
        testSummary = { passed: chk.testsPassed || 0, total: chk.testsTotal || 0, ok: !!chk.ok };
      }
    }
    const submission = {
      studentId: schoolConfig.studentId || 'local',
      studentName: schoolConfig.studentName || 'Studente',
      classCode: schoolConfig.classCode || '',
      submittedAt: new Date().toISOString(),
      focusLosses: schoolConfig.focusLosses || 0,
      doc,
      codeDrafts: doc.codeDrafts || {},
      testSummary,
    };
    if (!schoolConfig.classCode) return { ok: true, localOnly: true, submission };
    try {
      const auth = await ensureFirebaseAuth();
      if (auth?.uid) submission.uid = auth.uid;
      const res = await fetch(fbUrl(`/flowdraw_classes/${schoolConfig.classCode}/submissions/${submission.studentId}.json`, auth), {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(submission),
      });
      return { ok: res.ok, submission };
    } catch (err) {
      return { ok: false, error: err?.message || 'Errore di rete', submission };
    }
  }

  async function fetchClassSubmissions(classCode) {
    const id = String(classCode || '').trim().toUpperCase().replace(/[\s-]+/g, '');
    if (!id) return [];
    try {
      const auth = await ensureFirebaseAuth();
      const res = await fetch(fbUrl(`/flowdraw_classes/${id}/submissions.json`, auth), { cache: 'no-store' });
      if (!res.ok) return [];
      const data = await res.json();
      if (!data || typeof data !== 'object') return [];
      return Object.values(data).filter(Boolean);
    } catch (_) {
      return [];
    }
  }

  async function restoreTeacherSession(classCode, pin) {
    const id = String(classCode || '').trim().toUpperCase().replace(/[\s-]+/g, '');
    const rec = await fetchCloudSchoolRecord(id);
    if (!rec || !rec.code) return { ok: false, error: 'Classe non trovata' };
    const decoded = decodeSchoolCode(rec.code);
    const storedHash = rec.pinHash || decoded?.pinHash || '';
    if (storedHash) {
      const valid = await verifyPinPBKDF2(pin, storedHash);
      if (!valid) return { ok: false, error: 'PIN errato' };
    }
    const restored = { code: id, name: decoded?.name || 'Classe', offlineCode: rec.code, createdAt: rec.ts || Date.now() };
    saveTeacherClass(restored);
    return { ok: true, teacherClass: restored };
  }

  function isSchoolBlocked(feature) {
    if (!schoolConfig || !schoolConfig.active) return false;
    if (feature === 'codegen') return !!schoolConfig.disableCodegen;
    if (feature === 'practice') return !!schoolConfig.disablePractice;
    if (feature === 'codepane') return !!(schoolConfig.disableCodegen && schoolConfig.disablePractice);
    if (feature === 'import') return !!schoolConfig.disableImportCode;
    if (feature === 'collab') return !!schoolConfig.disableCollab;
    if (feature === 'templates') return !!schoolConfig.disableTemplates;
    if (feature === 'autofix') return !!schoolConfig.disableAutoFix;
    if (feature === 'simulator') return !!schoolConfig.disableSimulator;
    if (feature === 'share') return !!schoolConfig.disableShare;
    if (feature === 'present') return !!schoolConfig.disablePresent;
    if (feature === 'functions') return !!schoolConfig.disableFunctions;
    if (feature === 'extraShapes') return !!schoolConfig.disableExtraShapes;
    if (feature === 'breakpoints') return !!schoolConfig.disableBreakpoints;
    if (feature === 'traceTable') return !!schoolConfig.disableTraceTable;
    if (feature === 'practiceRun') return !!schoolConfig.disablePracticeRun;
    if (feature === 'autoLayout') return !!schoolConfig.disableAutoLayout;
    return false;
  }

  function isToolBlockedBySchool(toolKey) {
    if (!schoolConfig || !schoolConfig.active) return false;
    switch (toolKey) {
      case 'functions': return !!schoolConfig.disableFunctions;
      case 'extraShapes': return !!schoolConfig.disableExtraShapes;
      case 'importCode': return !!schoolConfig.disableImportCode;
      case 'codePane': return !!(schoolConfig.disableCodegen && schoolConfig.disablePractice);
      case 'presentMode': return !!schoolConfig.disablePresent;
      case 'collab': return !!schoolConfig.disableCollab;
      case 'autoLayout': return !!schoolConfig.disableAutoLayout;
      case 'breakpoints': return !!schoolConfig.disableBreakpoints;
      case 'traceTable': return !!schoolConfig.disableTraceTable;
      case 'practiceRun': return !!schoolConfig.disablePracticeRun;
      default: return false;
    }
  }

  function isToolEnabled(toolKey) {
    if (isToolBlockedBySchool(toolKey)) return false;
    if (toolKey === 'practiceRun') return true;
    const vt = settings.visibleTools || DEFAULT_SETTINGS.visibleTools;
    return vt[toolKey] !== false;
  }

  function applySchoolPolicy() {
    const active = !!(schoolConfig && schoolConfig.active);
    const bothCodeBlocked = active && !!schoolConfig.disableCodegen && !!schoolConfig.disablePractice;
    document.body.classList.toggle('school-mode-active', active);
    document.body.classList.toggle('school-no-codegen', bothCodeBlocked);
    document.body.classList.toggle('school-no-autogen', active && !!schoolConfig.disableCodegen);
    document.body.classList.toggle('school-no-practice', active && !!schoolConfig.disablePractice);
    document.body.classList.toggle('school-no-import', active && !!schoolConfig.disableImportCode);
    document.body.classList.toggle('school-no-collab', active && !!schoolConfig.disableCollab);
    document.body.classList.toggle('school-no-templates', active && !!schoolConfig.disableTemplates);
    document.body.classList.toggle('school-no-simulator', active && !!schoolConfig.disableSimulator);
    document.body.classList.toggle('school-no-share', active && !!schoolConfig.disableShare);
    document.body.classList.toggle('school-no-present', active && !!schoolConfig.disablePresent);
    document.body.classList.toggle('school-no-functions', active && !!schoolConfig.disableFunctions);
    document.body.classList.toggle('school-no-extra-shapes', active && !!schoolConfig.disableExtraShapes);
    document.body.classList.toggle('school-no-breakpoints', active && !!schoolConfig.disableBreakpoints);
    document.body.classList.toggle('school-no-trace-table', active && !!schoolConfig.disableTraceTable);
    document.body.classList.toggle('school-no-practice-run', active && !!schoolConfig.disablePracticeRun);
    document.body.classList.toggle('school-no-auto-layout', active && !!schoolConfig.disableAutoLayout);

    if (bothCodeBlocked) {
      document.getElementById('code-pane')?.classList.add('hidden');
      document.getElementById('present-code-drawer')?.classList.add('hidden');
    } else if (active && schoolConfig.disableCodegen) {
      document.getElementById('present-code-drawer')?.classList.add('hidden');
    }
    if (active && schoolConfig.disableImportCode) {
      document.getElementById('import-code-modal')?.classList.add('hidden');
    }
    if (active && schoolConfig.disableSimulator) {
      document.getElementById('sim-panel')?.classList.add('hidden');
    }
    if (active && schoolConfig.disableShare) {
      document.getElementById('share-modal')?.classList.add('hidden');
    }

    const allowed = active && schoolConfig.allowedLangs?.length ? schoolConfig.allowedLangs : ALL_CODE_LANGS;

    const codeTabs = Array.from(document.querySelectorAll('#code-pane-tabs .code-tab'));
    let activeCodeTabVisible = false;
    let firstVisibleCodeTab = null;
    codeTabs.forEach((btn) => {
      const lang = btn.dataset.lang;
      const ok = !active || allowed.includes(lang);
      btn.style.display = ok ? '' : 'none';
      if (ok && !firstVisibleCodeTab) firstVisibleCodeTab = btn;
      if (ok && btn.classList.contains('active')) activeCodeTabVisible = true;
    });
    if (active && !activeCodeTabVisible && firstVisibleCodeTab) {
      firstVisibleCodeTab.click();
    }

    const presTabs = Array.from(document.querySelectorAll('#present-code-tabs .present-code-tab'));
    let activePresVisible = false;
    let firstVisiblePres = null;
    presTabs.forEach((btn) => {
      const ok = !active || allowed.includes(btn.dataset.lang);
      btn.style.display = ok ? '' : 'none';
      if (ok && !firstVisiblePres) firstVisiblePres = btn;
      if (ok && btn.classList.contains('active')) activePresVisible = true;
    });
    if (active && !activePresVisible && firstVisiblePres) {
      firstVisiblePres.click();
    }

    const impSel = document.getElementById('import-code-lang');
    if (impSel) {
      Array.from(impSel.options).forEach((opt) => {
        if (opt.value === 'auto') { opt.hidden = false; return; }
        opt.hidden = active && !allowed.includes(opt.value);
      });
      if (impSel.selectedOptions?.[0]?.hidden) impSel.value = 'auto';
    }

    if (active && !allowed.includes(settings.defaultCodeLang)) {
      settings.defaultCodeLang = allowed[0];
    }

    let badge = document.getElementById('school-mode-badge');
    if (active) {
      if (!badge) {
        const rightBar = document.querySelector('.topbar-right');
        if (rightBar) {
          badge = document.createElement('button');
          badge.type = 'button';
          badge.id = 'school-mode-badge';
          badge.className = 'school-mode-badge';
          badge.title = 'Modalità Scuola attiva';
          badge.addEventListener('click', () => {
            activeCategory = 'school';
            openSettingsModal();
          });
          rightBar.insertBefore(badge, rightBar.firstChild);
        }
      }
      if (badge) {
        const lossTxt = (schoolConfig.trackFocusLoss && schoolConfig.focusLosses > 0) ? ` · Uscite: ${schoolConfig.focusLosses}` : '';
        badge.textContent = `Scuola: ${schoolConfig.name}${lossTxt}`;
        badge.classList.remove('hidden');
      }
    } else if (badge) {
      badge.classList.add('hidden');
    }
  }

  async function registerStudentInCloud(classCode, studentId, studentName, focusLosses = 0, exitReq = '') {
    if (!classCode || !/^[2-9A-HJ-NP-Z]{5}$/.test(classCode) || !studentId || !studentName) return false;
    try {
      const auth = await ensureFirebaseAuth();
      const payload = {
        name: studentName.slice(0, 60),
        joinedAt: Date.now(),
        focusLosses: Math.max(0, Number(focusLosses) || 0),
        exitReq: exitReq || 'none',
        ...(auth?.uid ? { uid: auth.uid } : {}),
      };
      const res = await fetch(fbUrl(`/flowdraw_classes/${classCode}/students/${studentId}.json`, auth), {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      return res.ok;
    } catch (_) {
      return false;
    }
  }

  async function setStudentExitStatus(classCode, studentId, status) {
    if (!classCode || !studentId) return false;
    try {
      const auth = await ensureFirebaseAuth();
      const res = await fetch(fbUrl(`/flowdraw_classes/${classCode}/students/${studentId}.json`, auth), {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ exitReq: status }),
      });
      return res.ok;
    } catch (_) {
      return false;
    }
  }

  async function fetchStudentExitStatus(classCode, studentId) {
    if (!classCode || !studentId) return '';
    try {
      const auth = await ensureFirebaseAuth();
      const res = await fetch(fbUrl(`/flowdraw_classes/${classCode}/students/${studentId}/exitReq.json`, auth), { cache: 'no-store' });
      if (!res.ok) return '';
      const val = await res.json();
      return typeof val === 'string' ? val : '';
    } catch (_) {
      return '';
    }
  }

  async function fetchClassStudents(classCode) {
    if (!classCode || !/^[2-9A-HJ-NP-Z]{5}$/.test(classCode)) return [];
    try {
      const auth = await ensureFirebaseAuth();
      const res = await fetch(fbUrl(`/flowdraw_classes/${classCode}/students.json`, auth), { cache: 'no-store' });
      if (!res.ok) return [];
      const data = await res.json();
      if (!data || typeof data !== 'object') return [];
      return Object.entries(data)
        .map(([id, v]) => ({
          id,
          name: String(v?.name || 'Studente'),
          joinedAt: Number(v?.joinedAt) || 0,
          focusLosses: Number(v?.focusLosses) || 0,
          exitReq: String(v?.exitReq || ''),
        }))
        .sort((a, b) => a.name.localeCompare(b.name));
    } catch (_) {
      return [];
    }
  }

  function recordSchoolFocusLoss() {
    if (!schoolConfig || !schoolConfig.active || !schoolConfig.trackFocusLoss) return;
    const now = Date.now();
    if (now - focusLossLastTs < 1200) return;
    focusLossLastTs = now;
    schoolConfig.focusLosses = (schoolConfig.focusLosses || 0) + 1;
    saveSchoolConfig(schoolConfig);
    if (schoolConfig.classCode && schoolConfig.studentId && schoolConfig.studentName) {
      registerStudentInCloud(schoolConfig.classCode, schoolConfig.studentId, schoolConfig.studentName, schoolConfig.focusLosses);
    }
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) recordSchoolFocusLoss();
  });
  window.addEventListener('blur', () => {
    recordSchoolFocusLoss();
  });

  // Block DevTools / Inspect shortcuts while a locked School Mode is active
  window.addEventListener('keydown', (e) => {
    if (!schoolConfig || !schoolConfig.active) return;
    const k = e.key.toLowerCase();
    if (e.key === 'F12' || ((e.ctrlKey || e.metaKey) && e.shiftKey && (k === 'i' || k === 'j' || k === 'c')) || ((e.ctrlKey || e.metaKey) && k === 'u')) {
      e.preventDefault();
      e.stopPropagation();
    }
  }, true);

  function buildSchoolSettingsUI(isIt) {
    const wrap = document.createElement('div');
    wrap.className = 'school-panel';

    // WHEN A CLASS PROFILE IS ACTIVE (STUDENT VIEW):
    // Hide the Teacher creator AND the Student code input so students cannot overwrite or bypass the lock!
    if (schoolConfig && schoolConfig.active) {
      const status = document.createElement('div');
      status.className = 'school-status-banner';
      const info = document.createElement('div');
      info.className = 'school-status-info';
      const langNames = { c: 'C', python: 'Python', pseudocode: 'Pseudocodice', javascript: 'JavaScript' };
      const restrictions = [];
      if (schoolConfig.disableCodegen) restrictions.push(isIt ? 'No Genera Codice' : 'No Auto-Code');
      if (schoolConfig.disablePractice) restrictions.push(isIt ? 'No Scrivi tu' : 'No Practice');
      if (schoolConfig.disableImportCode) restrictions.push(isIt ? 'No Importa Codice' : 'No Code Import');
      if (schoolConfig.disableAutoFix) restrictions.push(isIt ? 'No Auto-Fix' : 'No Auto-Fix');
      if (schoolConfig.disableSimulator) restrictions.push(isIt ? 'No Simulatore' : 'No Simulator');
      if (schoolConfig.disableCollab) restrictions.push(isIt ? 'No Collaborazione' : 'No Collab');
      if (schoolConfig.disableTemplates) restrictions.push(isIt ? 'No Modelli' : 'No Templates');
      if (schoolConfig.disableShare) restrictions.push(isIt ? 'No Condivisione' : 'No Sharing');
      if (schoolConfig.disablePresent) restrictions.push(isIt ? 'No Presentazione' : 'No Present');
      if (schoolConfig.disableFunctions) restrictions.push(isIt ? 'No Funzioni' : 'No Functions');
      if (schoolConfig.disableExtraShapes) restrictions.push(isIt ? 'No Altre figure' : 'No Extra shapes');
      if (schoolConfig.disableBreakpoints) restrictions.push(isIt ? 'No Breakpoint' : 'No Breakpoints');
      if (schoolConfig.disableTraceTable) restrictions.push(isIt ? 'No Tabella Traccia' : 'No Trace Table');
      if (schoolConfig.disablePracticeRun) restrictions.push(isIt ? 'No Esegui in Scrivi tu' : 'No Practice Run');
      if (schoolConfig.disableAutoLayout) restrictions.push(isIt ? 'No Riordina' : 'No Auto-Layout');
      const lossLine = schoolConfig.trackFocusLoss
        ? `<div class="school-status-sub">${isIt ? 'Cambi finestra registrati:' : 'Window switches:'} <strong>${schoolConfig.focusLosses || 0}</strong></div>`
        : '';
      if (schoolConfig.studentName) {
        info.innerHTML = `<strong>${isIt ? 'Classe:' : 'Class:'} ${schoolConfig.name.replace(/</g, '&lt;')}</strong>`
          + `<div class="school-status-sub">${isIt ? 'Studente:' : 'Student:'} <strong>${schoolConfig.studentName.replace(/</g, '&lt;')}</strong></div>`
          + `<div class="school-status-sub">${isIt ? 'Linguaggi:' : 'Languages:'} ${schoolConfig.allowedLangs.map((l) => langNames[l] || l).join(', ')}</div>`
          + (restrictions.length ? `<div class="school-status-sub">${restrictions.join(' · ')}</div>` : '')
          + lossLine;
      } else {
        info.innerHTML = `<strong>${isIt ? 'Classe:' : 'Class:'} ${schoolConfig.name.replace(/</g, '&lt;')}</strong>`
          + `<div class="school-status-sub">${isIt ? 'Linguaggi:' : 'Languages:'} ${schoolConfig.allowedLangs.map((l) => langNames[l] || l).join(', ')}</div>`
          + (restrictions.length ? `<div class="school-status-sub">${restrictions.join(' · ')}</div>` : '')
          + lossLine;
      }

      const exitActions = document.createElement('div');
      exitActions.className = 'school-actions-row';

      // Student "Consegna verifica" button
      const submitExamBtn = makeButton(isIt ? '📤 Consegna verifica' : '📤 Submit exam', async () => {
        submitExamBtn.disabled = true;
        const res = await submitExamToCloud();
        submitExamBtn.disabled = false;
        if (res.ok) {
          feedback('save');
          if (hooks.showToast) hooks.showToast(isIt ? 'Verifica consegnata al docente!' : 'Exam submitted to teacher!');
        } else {
          if (hooks.showToast) hooks.showToast(res.error || 'Errore consegna');
        }
      }, true);
      exitActions.appendChild(submitExamBtn);

      if (schoolConfig.classCode && schoolConfig.studentId) {
        const reqBtn = makeButton(
          schoolConfig.exitPending
            ? (isIt ? 'In attesa del docente…' : 'Waiting for teacher…')
            : (isIt ? 'Chiedi di uscire' : 'Request to leave'),
          async () => {
            if (schoolConfig.exitPending) return;
            const choice = await window.FlowDialog.choose({
              title: isIt ? 'Conferma richiesta di uscita' : 'Confirm exit request',
              message: isIt
                ? `Vuoi davvero inviare al docente la richiesta di uscire dalla classe "${schoolConfig.name}"?`
                : `Send a request to the teacher to leave "${schoolConfig.name}"?`,
              options: [
                { value: 'yes', label: isIt ? 'Sì, invia richiesta al docente' : 'Yes, send request to teacher', active: true },
              ],
              cancelText: isIt ? 'Annulla' : 'Cancel',
            });
            if (choice !== 'yes') return;
            const ok = await registerStudentInCloud(
              schoolConfig.classCode,
              schoolConfig.studentId,
              schoolConfig.studentName || 'Studente',
              schoolConfig.focusLosses || 0,
              'pending'
            );
            if (!ok) {
              if (hooks.showToast) hooks.showToast(isIt ? 'Errore di rete: usa il PIN docente' : 'Network error: use teacher PIN');
              return;
            }
            schoolConfig.exitPending = true;
            renderSettingsModal(false);
            if (hooks.showToast) hooks.showToast(isIt ? 'Richiesta inviata al docente!' : 'Request sent to teacher!');

            clearInterval(studentExitPollTimer);
            studentExitPollTimer = setInterval(async () => {
              if (!schoolConfig || !schoolConfig.active || !schoolConfig.classCode) {
                clearInterval(studentExitPollTimer);
                return;
              }
              const st = await fetchStudentExitStatus(schoolConfig.classCode, schoolConfig.studentId);
              if (st === 'approved') {
                clearInterval(studentExitPollTimer);
                const approvedPin = schoolConfig.pinHash || '';
                window.__schoolConfigFile = null;
                window.__schoolLockFile = null;
                saveSchoolConfig(null, approvedPin);
                renderSettingsModal(false);
                if (hooks.showToast) hooks.showToast(isIt ? 'Il docente ha approvato l\'uscita!' : 'Teacher approved exit!');
              } else if (st === 'denied') {
                clearInterval(studentExitPollTimer);
                schoolConfig.exitPending = false;
                renderSettingsModal(false);
                if (hooks.showToast) hooks.showToast(isIt ? 'Richiesta rifiutata dal docente' : 'Request denied by teacher');
              }
            }, 3000);
          },
          true
        );
        if (schoolConfig.exitPending) reqBtn.disabled = true;
        exitActions.appendChild(reqBtn);
      }

      const exitBtn = makeButton(
        schoolConfig.classCode ? (isIt ? 'Sblocca con PIN' : 'Unlock with PIN') : (isIt ? 'Esci dalla classe' : 'Leave class'),
        async () => {
          let verifiedPinHash = '';
          if (schoolConfig.pinHash) {
            const now = Date.now();
            if (now < pinLockUntil) {
              const sec = Math.ceil((pinLockUntil - now) / 1000);
              if (hooks.showToast) hooks.showToast(isIt ? `Troppi tentativi: riprova tra ${sec}s` : `Too many attempts: retry in ${sec}s`);
              return;
            }
            const entered = await window.FlowDialog.prompt({
              title: isIt ? 'PIN Docente richiesto' : 'Teacher PIN required',
              message: isIt ? 'Inserisci il PIN del professore per uscire dalla classe:' : 'Enter teacher PIN to leave class:',
              placeholder: '••••',
              inputType: 'password',
              confirmText: isIt ? 'Sblocca' : 'Unlock',
            });
            if (entered === null) return;
            const validPin = await verifyPinPBKDF2(entered, schoolConfig.pinHash);
            if (!validPin) {
              pinFailCount++;
              if (pinFailCount >= 5) {
                pinLockUntil = Date.now() + 15000;
                pinFailCount = 0;
                if (hooks.showToast) hooks.showToast(isIt ? 'PIN errato — bloccato per 15 secondi' : 'Wrong PIN — locked for 15s');
              } else {
                if (hooks.showToast) hooks.showToast(isIt ? 'PIN errato' : 'Wrong PIN');
              }
              return;
            }
            pinFailCount = 0;
            verifiedPinHash = schoolConfig.pinHash;
          }
          clearInterval(studentExitPollTimer);
          window.__schoolConfigFile = null;
          window.__schoolLockFile = null;
          saveSchoolConfig(null, verifiedPinHash);
          renderSettingsModal(false);
          if (hooks.showToast) hooks.showToast(isIt ? 'Modalità Scuola disattivata' : 'School Mode disabled');
        }
      );
      exitActions.appendChild(exitBtn);
      status.appendChild(info);
      status.appendChild(exitActions);
      wrap.appendChild(status);
      return wrap;
    }

    // TEACHER DASHBOARD (if teacher has an active created class)
    if (teacherClass && teacherClass.code) {
      const dash = document.createElement('div');
      dash.className = 'school-card';
      dash.innerHTML = `<div class="school-card-title">${isIt ? 'La tua classe:' : 'Your class:'} ${String(teacherClass.name || 'Classe').replace(/</g, '&lt;')}</div>`;

      const bigBox = document.createElement('div');
      bigBox.className = 'classroom-big-code-box';
      const codeSpan = document.createElement('span');
      codeSpan.id = 'classroom-teacher-code';
      codeSpan.className = 'classroom-big-code';
      codeSpan.textContent = teacherClass.code;
      const copyBtn = makeButton(isIt ? 'Copia codice' : 'Copy code', async () => {
        try { await navigator.clipboard.writeText(teacherClass.code); } catch (_) {}
        feedback('save');
        if (hooks.showToast) hooks.showToast(isIt ? `Codice ${teacherClass.code} copiato!` : `Code ${teacherClass.code} copied!`);
      }, true);
      bigBox.appendChild(codeSpan);
      bigBox.appendChild(copyBtn);
      dash.appendChild(bigBox);

      const studentsHead = document.createElement('div');
      studentsHead.className = 'school-code-row';
      studentsHead.style.justifyContent = 'space-between';
      studentsHead.style.alignItems = 'center';
      const stTitle = document.createElement('div');
      stTitle.className = 'school-sub-label';
      stTitle.id = 'classroom-students-count';
      stTitle.textContent = isIt ? 'Studenti nella classe' : 'Students in class';
      const refreshBtn = makeButton(isIt ? 'Aggiorna' : 'Refresh', () => loadStudentsUI());
      studentsHead.appendChild(stTitle);
      studentsHead.appendChild(refreshBtn);
      dash.appendChild(studentsHead);

      const stList = document.createElement('div');
      stList.className = 'classroom-students-list';
      stList.id = 'classroom-students-list';
      stList.innerHTML = `<div class="school-status-sub">${isIt ? 'Caricamento studenti…' : 'Loading students…'}</div>`;
      dash.appendChild(stList);

      const loadStudentsUI = async () => {
        if (!teacherClass?.code) return;
        const students = await fetchClassStudents(teacherClass.code);
        stTitle.textContent = isIt ? `Studenti nella classe (${students.length})` : `Students in class (${students.length})`;
        stList.innerHTML = '';
        if (students.length === 0) {
          stList.innerHTML = `<div class="school-status-sub">${isIt ? 'Nessuno studente ancora entrato. Scrivi il codice alla lavagna!' : 'No students joined yet.'}</div>`;
          return;
        }
        students.forEach((st) => {
          const row = document.createElement('div');
          row.className = `classroom-student-row${st.exitReq === 'pending' ? ' exit-pending' : ''}`;
          const nameEl = document.createElement('span');
          nameEl.textContent = st.name;
          const right = document.createElement('div');
          right.className = 'classroom-student-actions';
          if (st.exitReq === 'pending') {
            const reqTag = document.createElement('span');
            reqTag.className = 'classroom-req-pill';
            reqTag.textContent = isIt ? 'Chiede di uscire' : 'Wants to leave';
            const okBtn = document.createElement('button');
            okBtn.type = 'button';
            okBtn.className = 'classroom-mini-btn approve';
            okBtn.textContent = isIt ? 'Approva' : 'Approve';
            okBtn.addEventListener('click', async () => {
              await setStudentExitStatus(teacherClass.code, st.id, 'approved');
              if (hooks.showToast) hooks.showToast(`${st.name}: uscita approvata`);
              loadStudentsUI();
            });
            const noBtn = document.createElement('button');
            noBtn.type = 'button';
            noBtn.className = 'classroom-mini-btn deny';
            noBtn.textContent = isIt ? 'Rifiuta' : 'Deny';
            noBtn.addEventListener('click', async () => {
              await setStudentExitStatus(teacherClass.code, st.id, 'denied');
              if (hooks.showToast) hooks.showToast(`${st.name}: richiesta rifiutata`);
              loadStudentsUI();
            });
            right.appendChild(reqTag);
            right.appendChild(okBtn);
            right.appendChild(noBtn);
          } else {
            const pill = document.createElement('span');
            if (st.focusLosses > 0) {
              pill.className = 'classroom-loss-pill';
              pill.textContent = isIt ? `Uscite: ${st.focusLosses}` : `Left: ${st.focusLosses}`;
            } else {
              pill.className = 'classroom-ok-pill';
              pill.textContent = st.exitReq === 'approved' ? (isIt ? 'Uscito' : 'Left') : 'Online';
            }
            right.appendChild(pill);
          }
          row.appendChild(nameEl);
          row.appendChild(right);
          stList.appendChild(row);
        });
      };
      loadStudentsUI();
      clearInterval(teacherPollTimer);
      teacherPollTimer = setInterval(() => {
        const modal = document.getElementById('settings-modal');
        if (!modal || modal.classList.contains('hidden') || !teacherClass?.code) {
          clearInterval(teacherPollTimer);
          return;
        }
        loadStudentsUI();
      }, 5000);

      const closeRow = document.createElement('div');
      closeRow.className = 'school-actions-row';
      const exportZipBtn = makeButton(isIt ? '📦 Scarica consegne (.zip)' : '📦 Export submissions (.zip)', async () => {
        const subs = await fetchClassSubmissions(teacherClass.code);
        if (!subs.length) {
          if (hooks.showToast) hooks.showToast(isIt ? 'Nessuna consegna ancora ricevuta' : 'No submissions yet');
          return;
        }
        const zipFiles = [];
        for (const sub of subs) {
          const safe = String(sub.studentName || sub.studentId || 'studente').replace(/[^a-zA-Z0-9_-]+/g, '_');
          zipFiles.push({ name: `${safe}/diagramma.flowdraw`, content: JSON.stringify(sub.doc || {}, null, 2) });
          if (sub.codeDrafts?.c) zipFiles.push({ name: `${safe}/codice.c`, content: sub.codeDrafts.c });
          if (sub.codeDrafts?.python) zipFiles.push({ name: `${safe}/codice.py`, content: sub.codeDrafts.python });
          zipFiles.push({
            name: `${safe}/report.json`,
            content: JSON.stringify({ student: sub.studentName, submittedAt: sub.submittedAt, focusLosses: sub.focusLosses, testSummary: sub.testSummary }, null, 2),
          });
        }
        const zipBytes = buildZipArchive(zipFiles);
        const url = URL.createObjectURL(new Blob([zipBytes], { type: 'application/zip' }));
        const a = document.createElement('a');
        a.href = url;
        a.download = `consegne_${teacherClass.code}.zip`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
        if (hooks.showToast) hooks.showToast(isIt ? `Esportate ${subs.length} consegne in ZIP` : `Exported ${subs.length} submissions`);
      }, true);
      closeRow.appendChild(exportZipBtn);

      const closeBtn = makeButton(isIt ? 'Chiudi classe' : 'Close class', async () => {
        const choice = await window.FlowDialog.choose({
          title: isIt ? 'Chiudere la classe?' : 'Close class?',
          message: isIt
            ? `Vuoi davvero chiudere la classe "${teacherClass.name}" (${teacherClass.code})?`
            : `Are you sure you want to close class "${teacherClass.name}" (${teacherClass.code})?`,
          options: [
            { value: 'yes', label: isIt ? 'Sì, chiudi classe' : 'Yes, close class', danger: true },
          ],
          cancelText: isIt ? 'Annulla' : 'Cancel',
        });
        if (choice !== 'yes') return;
        clearInterval(teacherPollTimer);
        saveTeacherClass(null);
        renderSettingsModal(false);
        if (hooks.showToast) hooks.showToast(isIt ? 'Classe chiusa' : 'Class closed');
      });
      closeRow.appendChild(closeBtn);
      dash.appendChild(closeRow);
      wrap.appendChild(dash);
      return wrap;
    }

    // NOT IN A CLASS: Clean 2-role switch (Student vs Teacher) like Google Classroom
    const roleSwitch = document.createElement('div');
    roleSwitch.className = 'classroom-role-switch';
    const btnRoleStudent = document.createElement('button');
    btnRoleStudent.type = 'button';
    btnRoleStudent.id = 'btn-role-student';
    btnRoleStudent.className = `classroom-role-btn${schoolRoleTab === 'student' ? ' active' : ''}`;
    btnRoleStudent.textContent = isIt ? 'Sono uno Studente' : 'I am a Student';
    btnRoleStudent.addEventListener('click', () => { schoolRoleTab = 'student'; renderSettingsModal(false); });

    const btnRoleTeacher = document.createElement('button');
    btnRoleTeacher.type = 'button';
    btnRoleTeacher.id = 'btn-role-teacher';
    btnRoleTeacher.className = `classroom-role-btn${schoolRoleTab === 'teacher' ? ' active' : ''}`;
    btnRoleTeacher.textContent = isIt ? 'Sono un Docente' : 'I am a Teacher';
    btnRoleTeacher.addEventListener('click', () => { schoolRoleTab = 'teacher'; renderSettingsModal(false); });

    roleSwitch.appendChild(btnRoleStudent);
    roleSwitch.appendChild(btnRoleTeacher);
    wrap.appendChild(roleSwitch);

    if (schoolRoleTab === 'student') {
      const studentCard = document.createElement('div');
      studentCard.className = 'school-card';
      studentCard.innerHTML = `<div class="school-card-title">${isIt ? 'Entra nella tua classe' : 'Join your class'}</div>`;
      const nameRow = document.createElement('div');
      nameRow.className = 'school-meta-row';
      const stNameInp = document.createElement('input');
      stNameInp.type = 'text';
      stNameInp.id = 'school-student-name-input';
      stNameInp.className = 'school-input';
      stNameInp.placeholder = isIt ? 'Nome e Cognome' : 'First and Last name';

      const codeInput = document.createElement('input');
      codeInput.type = 'text';
      codeInput.id = 'school-class-code-input';
      codeInput.className = 'school-input';
      codeInput.placeholder = isIt ? 'Codice Classe (5 lettere)' : 'Class Code (5 letters)';

      const applyCodeBtn = makeButton(isIt ? 'Entra nella classe' : 'Join class', async () => {
        const studentName = stNameInp.value.trim();
        const raw = codeInput.value.trim();
        if (!studentName) {
          if (hooks.showToast) hooks.showToast(isIt ? 'Scrivi Nome e Cognome' : 'Enter your name');
          stNameInp.focus();
          return;
        }
        if (!raw) {
          if (hooks.showToast) hooks.showToast(isIt ? 'Inserisci il codice della classe' : 'Enter class code');
          codeInput.focus();
          return;
        }
        applyCodeBtn.disabled = true;
        applyCodeBtn.textContent = isIt ? 'Accesso…' : 'Joining…';
        let parsed = decodeSchoolCode(raw);
        let cloudCode = '';
        if (!parsed) {
          const cleanId = raw.toUpperCase().replace(/[\s-]+/g, '');
          parsed = await fetchCloudSchoolCode(cleanId);
          if (parsed) cloudCode = cleanId;
        }
        applyCodeBtn.disabled = false;
        applyCodeBtn.textContent = isIt ? 'Entra nella classe' : 'Join class';
        if (!parsed) {
          if (hooks.showToast) hooks.showToast(isIt ? 'Codice non valido — controlla bene le lettere' : 'Invalid code — check characters');
          return;
        }
        const studentId = 'st_' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
        parsed.studentName = studentName;
        parsed.studentId = studentId;
        parsed.classCode = cloudCode;
        if (cloudCode) {
          registerStudentInCloud(cloudCode, studentId, studentName, 0);
        }
        if (parsed.skeletonDoc && hooks.loadDoc) {
          const skel = { ...parsed.skeletonDoc };
          if (parsed.examPrompt) skel.problemText = parsed.examPrompt;
          if (Array.isArray(parsed.testCases)) skel.testCases = parsed.testCases;
          try { hooks.loadDoc(skel); } catch (_) {}
        }
        saveSchoolConfig(parsed);
        renderSettingsModal(false);
        if (hooks.showToast) hooks.showToast(isIt ? `Benvenuto in "${parsed.name}", ${studentName}!` : `Welcome to "${parsed.name}", ${studentName}!`);
      }, true);

      nameRow.appendChild(stNameInp);
      nameRow.appendChild(codeInput);
      studentCard.appendChild(nameRow);
      studentCard.appendChild(applyCodeBtn);
      wrap.appendChild(studentCard);
      return wrap;
    }

    const teacherCard = document.createElement('div');
    teacherCard.className = 'school-card';
    teacherCard.innerHTML = `<div class="school-card-title">${isIt ? 'Crea una nuova classe' : 'Create a new class'}</div>`;

    const draft = {
      name: '',
      allowedLangs: ALL_CODE_LANGS.slice(),
      disableCodegen: false,
      disablePractice: false,
      disableImportCode: false,
      disableCollab: false,
      disableTemplates: false,
      disableAutoFix: false,
      disableSimulator: false,
      disableShare: false,
      disablePresent: false,
      trackFocusLoss: false,
      disableFunctions: false,
      disableExtraShapes: false,
      disableBreakpoints: false,
      disableTraceTable: false,
      disablePracticeRun: false,
      disableAutoLayout: false,
      pin: '',
    };

    const presetRow = document.createElement('div');
    presetRow.className = 'school-presets';
    const resetDraftFlags = () => {
      Object.assign(draft, {
        disableCodegen: false, disablePractice: false, disableImportCode: false,
        disableCollab: false, disableTemplates: false, disableAutoFix: false,
        disableSimulator: false, disableShare: false, disablePresent: false,
        trackFocusLoss: false, disableFunctions: false, disableExtraShapes: false,
        disableBreakpoints: false, disableTraceTable: false, disablePracticeRun: false,
        disableAutoLayout: false,
      });
    };
    const presets = [
      { label: isIt ? 'Primi Passi (Medie / Base)' : 'Beginner (Basics)', apply: () => { resetDraftFlags(); draft.allowedLangs = ['pseudocode']; draft.disableCodegen = true; draft.disableImportCode = true; draft.disableFunctions = true; draft.disableExtraShapes = true; draft.disableBreakpoints = true; draft.disableTraceTable = true; } },
      { label: isIt ? 'Solo Flowchart' : 'Flowchart only', apply: () => { resetDraftFlags(); draft.allowedLangs = ['pseudocode']; draft.disableCodegen = true; draft.disablePractice = true; draft.disableImportCode = true; } },
      { label: isIt ? 'Scrivi Codice Tu' : 'Write Code Only', apply: () => { resetDraftFlags(); draft.allowedLangs = ['c', 'python']; draft.disableCodegen = true; draft.disableImportCode = true; draft.disableCollab = true; draft.disableTemplates = true; draft.disableAutoFix = true; draft.disableShare = true; } },
      { label: isIt ? 'Verifica Blindata' : 'Locked Exam', apply: () => { resetDraftFlags(); draft.allowedLangs = ['c']; draft.disableCodegen = true; draft.disablePractice = true; draft.disableImportCode = true; draft.disableCollab = true; draft.disableTemplates = true; draft.disableAutoFix = true; draft.disableShare = true; draft.disablePresent = true; draft.trackFocusLoss = true; } },
      { label: isIt ? 'Classe Completa (4ª–5ª / Lab)' : 'Full Class (Lab)', apply: () => { resetDraftFlags(); draft.allowedLangs = ['c', 'python', 'pseudocode', 'javascript']; } },
    ];

    const nameInp = document.createElement('input');
    nameInp.type = 'text';
    nameInp.id = 'school-teacher-name-input';
    nameInp.className = 'school-input';
    nameInp.placeholder = isIt ? 'Nome della tua classe, es. 3A Info' : 'Your class name';
    nameInp.value = draft.name;
    nameInp.addEventListener('input', () => { draft.name = nameInp.value.trim(); });

    const pinInp = document.createElement('input');
    pinInp.type = 'password';
    pinInp.id = 'school-teacher-pin-input';
    pinInp.className = 'school-input';
    pinInp.placeholder = isIt ? 'PIN Docente per bloccare uscita' : 'Teacher PIN to lock exit';
    pinInp.addEventListener('input', () => { draft.pin = pinInp.value.trim(); });

    const langChecks = {};
    const langsBox = document.createElement('div');
    langsBox.className = 'school-checks-grid';
    [
      ['c', 'C'],
      ['python', 'Python'],
      ['pseudocode', isIt ? 'Pseudocodice' : 'Pseudocode'],
      ['javascript', 'JavaScript'],
    ].forEach(([key, label]) => {
      const lbl = document.createElement('label');
      lbl.className = 'school-check';
      const cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.checked = draft.allowedLangs.includes(key);
      cb.addEventListener('change', () => {
        if (cb.checked) { if (!draft.allowedLangs.includes(key)) draft.allowedLangs.push(key); }
        else { draft.allowedLangs = draft.allowedLangs.filter((l) => l !== key); }
      });
      langChecks[key] = cb;
      lbl.appendChild(cb);
      lbl.appendChild(document.createTextNode(label));
      langsBox.appendChild(lbl);
    });

    const lockChecks = {};
    const locksBox = document.createElement('div');
    locksBox.className = 'school-groups-wrap';
    const lockGroups = [
      {
        title: isIt ? 'Codice e aiuti' : 'Code & helpers',
        items: [
          ['disableCodegen', isIt ? 'Blocca codice automatico' : 'Block auto-generated code', isIt ? 'Impedisce di generare codice dal flowchart' : 'Prevents automatic code generation'],
          ['disablePractice', isIt ? 'Blocca editor "Scrivi tu"' : 'Block manual code editor', isIt ? 'Nasconde lo spazio per scrivere codice a mano' : 'Hides the manual coding area'],
          ['disableImportCode', isIt ? 'Blocca "Da codice"' : 'Block "From code"', isIt ? 'Impedisce di creare flowchart incollando codice' : 'Prevents converting pasted code to flowchart'],
          ['disableAutoFix', isIt ? 'Blocca correzione automatica' : 'Block 1-click auto-fix', isIt ? 'Disattiva i pulsanti che correggono gli errori da soli' : 'Disables 1-click automatic error fixes'],
        ],
      },
      {
        title: isIt ? 'Esecuzione e modelli' : 'Run & examples',
        items: [
          ['disableSimulator', isIt ? 'Blocca Esegui' : 'Block Run simulator', isIt ? 'Impedisce di eseguire il flowchart passo-passo' : 'Prevents step-by-step execution'],
          ['disableTemplates', isIt ? 'Blocca esempi pronti' : 'Block ready templates', isIt ? 'Nasconde i modelli già svolti nella Home' : 'Hides built-in example flowcharts'],
          ['disablePresent', isIt ? 'Blocca presentazione' : 'Block presentation', isIt ? 'Disattiva la modalità presentazione a schermo intero' : 'Disables presentation mode'],
        ],
      },
      {
        title: isIt ? 'Controllo verifica' : 'Exam supervision',
        items: [
          ['disableCollab', isIt ? 'Blocca lavoro in gruppo' : 'Block live collaboration', isIt ? 'Disattiva la modifica condivisa online' : 'Disables live multi-user rooms'],
          ['disableShare', isIt ? 'Blocca condivisione link' : 'Block link sharing', isIt ? 'Impedisce di condividere link o QR del compito' : 'Disables link & QR sharing'],
          ['trackFocusLoss', isIt ? 'Segnala se esce dall\'app' : 'Track window switches', isIt ? 'Conta quante volte lo studente cambia finestra' : 'Counts how many times student leaves the window'],
        ],
      },
      {
        title: isIt ? 'Livello didattico interfaccia' : 'Interface teaching level',
        items: [
          ['disableFunctions', isIt ? 'Nascondi Funzioni (+ Funzione)' : 'Hide Functions (+ Function)', isIt ? 'Nasconde barra sottoprogrammi e blocco Funzione' : 'Hides subprogram tabs and Function block'],
          ['disableExtraShapes', isIt ? 'Nascondi Altre figure' : 'Hide Extra shapes', isIt ? 'Nasconde figure decorative non eseguibili' : 'Hides non-executable decorative shapes'],
          ['disableBreakpoints', isIt ? 'Nascondi Breakpoint' : 'Hide Breakpoints', isIt ? 'Nasconde i pallini breakpoint e il tasto Breakpoint' : 'Hides breakpoint dots and Breakpoint button'],
          ['disableTraceTable', isIt ? 'Nascondi Tabella di Traccia' : 'Hide Trace Table', isIt ? 'Nasconde la Tabella di Traccia automatica nel simulatore' : 'Hides automatic Trace Table in simulator'],
          ['disablePracticeRun', isIt ? 'Blocca ▶ Esegui in "Scrivi tu"' : 'Block ▶ Run in "Write code"', isIt ? 'Lascia attivo solo il pulsante Controlla' : 'Keeps only the Check button enabled'],
          ['disableAutoLayout', isIt ? 'Nascondi Riordina' : 'Hide Auto-Layout', isIt ? 'Nasconde il pulsante di riordino automatico' : 'Hides automatic layout button'],
        ],
      },
    ];
    lockGroups.forEach((grp) => {
      const sec = document.createElement('div');
      sec.className = 'school-group-sec';
      const h = document.createElement('div');
      h.className = 'school-group-title';
      h.textContent = grp.title;
      sec.appendChild(h);
      const grid = document.createElement('div');
      grid.className = 'school-checks-grid';
      grp.items.forEach(([key, label, hint]) => {
        const lbl = document.createElement('label');
        lbl.className = 'school-check school-check-rich';
        const cb = document.createElement('input');
        cb.type = 'checkbox';
        cb.checked = !!draft[key];
        cb.addEventListener('change', () => { draft[key] = cb.checked; });
        lockChecks[key] = cb;
        const txt = document.createElement('span');
        txt.className = 'school-check-text';
        txt.innerHTML = `<strong>${label}</strong><small>${hint}</small>`;
        lbl.appendChild(cb);
        lbl.appendChild(txt);
        grid.appendChild(lbl);
      });
      sec.appendChild(grid);
      locksBox.appendChild(sec);
    });

    const syncDraftUI = () => {
      ALL_CODE_LANGS.forEach((k) => { if (langChecks[k]) langChecks[k].checked = draft.allowedLangs.includes(k); });
      Object.keys(lockChecks).forEach((k) => { lockChecks[k].checked = !!draft[k]; });
    };

    presets.forEach((pr) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'school-preset-btn';
      b.textContent = pr.label;
      b.addEventListener('click', () => { pr.apply(); syncDraftUI(); });
      presetRow.appendChild(b);
    });

    const metaRow = document.createElement('div');
    metaRow.className = 'school-meta-row';
    metaRow.appendChild(nameInp);
    metaRow.appendChild(pinInp);

    const buildFinalCfg = () => normalizeSchoolConfig({
      active: true,
      name: draft.name || 'Classe',
      allowedLangs: draft.allowedLangs.length ? draft.allowedLangs : ['pseudocode'],
      disableCodegen: draft.disableCodegen,
      disablePractice: draft.disablePractice,
      disableImportCode: draft.disableImportCode,
      disableCollab: draft.disableCollab,
      disableTemplates: draft.disableTemplates,
      disableAutoFix: draft.disableAutoFix,
      disableSimulator: draft.disableSimulator,
      disableShare: draft.disableShare,
      disablePresent: draft.disablePresent,
      trackFocusLoss: draft.trackFocusLoss,
      disableFunctions: draft.disableFunctions,
      disableExtraShapes: draft.disableExtraShapes,
      disableBreakpoints: draft.disableBreakpoints,
      disableTraceTable: draft.disableTraceTable,
      disablePracticeRun: draft.disablePracticeRun,
      disableAutoLayout: draft.disableAutoLayout,
      pinHash: draft.pin ? hashPinSimple(draft.pin) : '',
    }, false);

    const examExtraWrap = document.createElement('div');
    examExtraWrap.className = 'school-group-sec';
    const examPromptInp = document.createElement('textarea');
    examPromptInp.className = 'school-input';
    examPromptInp.rows = 2;
    examPromptInp.placeholder = isIt ? 'Traccia verifica (opzionale)...' : 'Exam prompt (optional)...';
    const examTestsInp = document.createElement('textarea');
    examTestsInp.className = 'school-input';
    examTestsInp.rows = 2;
    examTestsInp.placeholder = isIt ? 'Test automatici (1 per riga, es: 5 -> 120)' : 'Auto tests (1 per line, e.g. 5 -> 120)';
    const attachSkelLbl = document.createElement('label');
    attachSkelLbl.className = 'school-check';
    const attachSkelCb = document.createElement('input');
    attachSkelCb.type = 'checkbox';
    attachSkelLbl.appendChild(attachSkelCb);
    attachSkelLbl.appendChild(document.createTextNode(isIt ? 'Allega diagramma corrente come scheletro' : 'Attach current diagram as skeleton'));
    examExtraWrap.appendChild(examPromptInp);
    examExtraWrap.appendChild(examTestsInp);
    examExtraWrap.appendChild(attachSkelLbl);

    const restoreBtn = makeButton(isIt ? 'Ripristina sessione docente' : 'Restore teacher session', async () => {
      const c = await window.FlowDialog.prompt({ title: isIt ? 'Codice Classe' : 'Class Code', placeholder: 'XXXXX', confirmText: isIt ? 'Avanti' : 'Next' });
      if (!c) return;
      const p = await window.FlowDialog.prompt({ title: isIt ? 'PIN Docente' : 'Teacher PIN', inputType: 'password', placeholder: '••••', confirmText: isIt ? 'Ripristina' : 'Restore' });
      if (p === null) return;
      const r = await restoreTeacherSession(c, p);
      if (!r.ok) { hooks.showToast?.(r.error || 'Errore ripristino'); return; }
      renderSettingsModal(false);
      hooks.showToast?.(isIt ? `Sessione "${r.teacherClass.name}" ripristinata!` : 'Session restored!');
    });

    const actionsRow = document.createElement('div');
    actionsRow.className = 'school-actions-row';
    actionsRow.appendChild(restoreBtn);

    const createClassBtn = makeButton(isIt ? 'Crea classe' : 'Create class', async () => {
      const cfg = buildFinalCfg();
      const offlineCode = encodeSchoolCode(cfg);
      const pbkdf2PinHash = draft.pin ? await hashPinPBKDF2(draft.pin) : '';
      const attachSkeleton = !!attachSkelCb?.checked;
      const curDoc = attachSkeleton && hooks.getDoc ? hooks.getDoc() : null;
      const parsedCases = (examTestsInp?.value || '').split('\n').map((ln) => ln.trim()).filter(Boolean).map((ln) => {
        const [inpPart, expPart] = ln.split('->').map((s) => s.trim());
        return { inputs: (inpPart || '').split(/\s+/).filter(Boolean), expected: expPart ? [expPart] : null };
      });
      createClassBtn.disabled = true;
      createClassBtn.textContent = isIt ? 'Creazione classe…' : 'Creating class…';
      const cloudId = await publishCloudSchoolCode(offlineCode, {
        pinHash: pbkdf2PinHash,
        examPrompt: examPromptInp?.value.trim() || '',
        skeletonDoc: curDoc,
        testCases: parsedCases,
      });
      createClassBtn.disabled = false;
      createClassBtn.textContent = isIt ? 'Crea classe' : 'Create class';
      const finalCode = cloudId || offlineCode;
      saveTeacherClass({ code: finalCode, name: cfg.name, offlineCode, createdAt: Date.now() });
      try { await navigator.clipboard.writeText(finalCode); } catch (_) {}
      feedback('save');
      renderSettingsModal(false);
      if (hooks.showToast) {
        hooks.showToast(cloudId
          ? (isIt ? `Classe "${cfg.name}" creata! Codice: ${cloudId}` : `Class "${cfg.name}" created! Code: ${cloudId}`)
          : (isIt ? `Classe creata (offline): ${finalCode}` : `Class created (offline): ${finalCode}`));
      }
    }, true);

    actionsRow.appendChild(createClassBtn);

    const lblLangs = document.createElement('div');
    lblLangs.className = 'school-sub-label';
    lblLangs.textContent = isIt ? 'Linguaggi consentiti:' : 'Allowed languages:';
    const lblLocks = document.createElement('div');
    lblLocks.className = 'school-sub-label';
    lblLocks.textContent = isIt ? 'Cosa bloccare agli studenti:' : 'What to restrict for students:';

    teacherCard.appendChild(presetRow);
    teacherCard.appendChild(metaRow);
    teacherCard.appendChild(lblLangs);
    teacherCard.appendChild(langsBox);
    teacherCard.appendChild(lblLocks);
    teacherCard.appendChild(locksBox);
    teacherCard.appendChild(examExtraWrap);
    teacherCard.appendChild(actionsRow);
    wrap.appendChild(teacherCard);

    return wrap;
  }

  const UI_LEVEL_PRESETS = {
    beginner: {
      visibleTools: {
        functions: false, extraShapes: false, connectorAndNote: false, advancedBlocks: true,
        importCode: false, codePane: false, presentMode: false, collab: false,
        autoLayout: true, advancedExport: false, breakpoints: false, traceTable: false,
        stepBack: true, inspectorAndPalette: false,
      },
      showMinimap: false,
      simDefaultSpeed: 3,
      simDefaultView: 'vars',
      defaultCodeLang: 'pseudocode',
      defaultCodeMode: 'ask',
    },
    student: {
      visibleTools: {
        functions: false, extraShapes: false, connectorAndNote: true, advancedBlocks: true,
        importCode: true, codePane: true, presentMode: false, collab: true,
        autoLayout: true, advancedExport: false, breakpoints: true, traceTable: true,
        stepBack: true, inspectorAndPalette: true,
      },
      showMinimap: true,
      simDefaultSpeed: 6,
      simDefaultView: 'vars',
    },
    advanced: {
      visibleTools: {
        functions: true, extraShapes: true, connectorAndNote: true, advancedBlocks: true,
        importCode: true, codePane: true, presentMode: true, collab: true,
        autoLayout: true, advancedExport: true, breakpoints: true, traceTable: true,
        stepBack: true, inspectorAndPalette: true,
      },
      showMinimap: true,
      simDefaultSpeed: 8,
      simDefaultView: 'trace',
    },
    teacher: {
      visibleTools: {
        functions: true, extraShapes: true, connectorAndNote: true, advancedBlocks: true,
        importCode: true, codePane: true, presentMode: true, collab: true,
        autoLayout: true, advancedExport: true, breakpoints: true, traceTable: true,
        stepBack: true, inspectorAndPalette: true,
      },
      showMinimap: true,
      simDefaultSpeed: 6,
    },
  };

  function applyUiLevelPreset(level) {
    const valid = UI_LEVEL_PRESETS[level] ? level : 'student';
    const preset = UI_LEVEL_PRESETS[valid];
    settings.uiLevel = valid;
    settings.visibleTools = { ...DEFAULT_SETTINGS.visibleTools, ...preset.visibleTools };
    settings.showMinimap = preset.showMinimap;
    settings.simDefaultSpeed = preset.simDefaultSpeed;
    if (preset.simDefaultView) settings.simDefaultView = preset.simDefaultView;
    if (preset.defaultCodeLang) settings.defaultCodeLang = preset.defaultCodeLang;
    if (preset.defaultCodeMode) settings.defaultCodeMode = preset.defaultCodeMode;
    // Sync legacy aliases
    settings.userRole = valid === 'beginner' ? 'student_basic' : (valid === 'teacher' ? 'teacher' : 'student_advanced');
    settings.showSubprogramTabs = settings.visibleTools.functions;
    settings.simBreakpointsEnabled = settings.visibleTools.breakpoints;
    const disabled = new Set(Array.isArray(settings.disabledBlocks) ? settings.disabledBlocks : []);
    if (settings.visibleTools.functions) disabled.delete('call');
    else disabled.add('call');
    settings.disabledBlocks = Array.from(disabled);
    saveSettings();
    applyVisualSettings();
  }

  function applyRolePreset(role) {
    if (role === 'student_basic') return applyUiLevelPreset('beginner');
    if (role === 'teacher') return applyUiLevelPreset('teacher');
    return applyUiLevelPreset('advanced');
  }

  function applyVisualSettings() {
    const root = document.documentElement;
    root.setAttribute('data-theme', resolveTheme());
    root.setAttribute('data-diagram-style', settings.diagramStyle);
    root.setAttribute('data-colorblind', settings.colorblind);
    root.setAttribute('data-grid-style', settings.gridStyle || 'dots');
    root.setAttribute('data-reduced-motion', settings.reducedMotion ? 'true' : 'false');
    window.FlowI18n?.applyToDom?.(settings.language || 'it');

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
    const fnOn = isToolEnabled('functions');
    const extraOn = isToolEnabled('extraShapes');
    const connNoteOn = isToolEnabled('connectorAndNote');
    const advBlocksOn = isToolEnabled('advancedBlocks');
    const importOn = isToolEnabled('importCode');
    const codePaneOn = isToolEnabled('codePane');
    const presentOn = isToolEnabled('presentMode');
    const collabOn = isToolEnabled('collab');
    const autoLayoutOn = isToolEnabled('autoLayout');
    const advExportOn = isToolEnabled('advancedExport');
    const bpOn = isToolEnabled('breakpoints');
    const traceOn = isToolEnabled('traceTable');
    const stepBackOn = isToolEnabled('stepBack');
    const inspPalOn = isToolEnabled('inspectorAndPalette');
    const practiceRunOn = isToolEnabled('practiceRun');

    document.querySelectorAll('#shape-palette .shape-item').forEach((el) => {
      const sh = el.dataset.shape;
      const key = sh === 'input' ? 'io' : sh;
      let hide = disabledSet.has(key);
      if (sh === 'call' && !fnOn) hide = true;
      if ((sh === 'connector' || sh === 'note') && !connNoteOn) hide = true;
      if ((sh === 'for' || sh === 'vartable') && !advBlocksOn) hide = true;
      el.classList.toggle('hidden', hide);
    });
    document.querySelector('details.other-shapes-details')?.classList.toggle('hidden', !extraOn);
    const propTypeCallOpt = document.querySelector('#prop-type option[value="call"]');
    if (propTypeCallOpt) propTypeCallOpt.hidden = !fnOn;

    const qmSet = new Set(settings.quickMenuItems || []);
    document.querySelectorAll('#port-quick-menu button[data-action]').forEach((btn) => {
      const act = btn.dataset.action;
      let hide = !qmSet.has(act);
      if (act === 'connector' && !connNoteOn) hide = true;
      if (act === 'for' && !advBlocksOn) hide = true;
      btn.classList.toggle('hidden', hide);
    });

    const tracciaWrap = document.getElementById('traccia-compartment');
    if (tracciaWrap) {
      tracciaWrap.classList.remove('mode-top', 'mode-side', 'mode-floating', 'hidden');
      if (settings.tracciaMode === 'hidden') tracciaWrap.classList.add('hidden');
      else tracciaWrap.classList.add(`mode-${settings.tracciaMode}`);
    }

    document.getElementById('btn-notes-topbar')?.classList.toggle('hidden', !connNoteOn || settings.notesControlPos !== 'topbar');
    document.getElementById('btn-notes-floating')?.classList.toggle('hidden', !connNoteOn || settings.notesControlPos !== 'floating');
    document.getElementById('minimap-box')?.classList.toggle('hidden', !settings.showMinimap);
    document.getElementById('subprogram-tabs-bar')?.classList.toggle('hidden', !fnOn);
    document.getElementById('btn-import-code')?.classList.toggle('hidden', !importOn);
    document.getElementById('quick-tile-code')?.classList.toggle('hidden', !importOn);
    document.getElementById('btn-quick-import-code')?.classList.toggle('hidden', !importOn);
    document.getElementById('btn-codegen')?.classList.toggle('hidden', !codePaneOn);
    document.getElementById('resume-btn-code')?.classList.toggle('hidden', !codePaneOn);
    if (!codePaneOn) document.getElementById('code-pane')?.classList.add('hidden');
    document.getElementById('btn-present')?.classList.toggle('hidden', !presentOn);
    document.querySelector('.collab-anchor')?.classList.toggle('hidden', !collabOn);
    document.getElementById('quick-tile-join')?.classList.toggle('hidden', !collabOn);
    document.getElementById('btn-auto-layout')?.classList.toggle('hidden', !autoLayoutOn);
    document.getElementById('btn-export-svg')?.classList.toggle('hidden', !advExportOn);
    document.getElementById('btn-export-mermaid')?.classList.toggle('hidden', !advExportOn);
    document.getElementById('btn-share-quick')?.classList.toggle('hidden', !advExportOn || isSchoolBlocked('share'));
    document.getElementById('sim-btn-continue-bp')?.classList.toggle('hidden', !bpOn);
    document.getElementById('sim-tab-trace')?.classList.toggle('hidden', !traceOn);
    if (!traceOn) {
      document.getElementById('sim-trace-actions')?.classList.add('hidden');
      document.getElementById('sim-trace-wrap')?.classList.add('hidden');
    }
    document.getElementById('sim-btn-step-back')?.classList.toggle('hidden', !stepBackOn);
    document.getElementById('btn-toggle-inspector')?.classList.toggle('hidden', !inspPalOn);
    document.getElementById('btn-cmd-palette')?.classList.toggle('hidden', !inspPalOn);
    document.getElementById('btn-toggle-minimap')?.classList.toggle('hidden', !inspPalOn);
    document.getElementById('btn-run-practice-code')?.classList.toggle('hidden', !practiceRunOn);

    // Quick Classroom button in topbar for Teacher level (when not in student school mode)
    const isTeacherUi = settings.uiLevel === 'teacher' && !(schoolConfig && schoolConfig.active);
    let teacherTopBtn = document.getElementById('btn-teacher-class-quick');
    if (isTeacherUi) {
      if (!teacherTopBtn) {
        const rightBar = document.querySelector('.topbar-right');
        if (rightBar) {
          teacherTopBtn = document.createElement('button');
          teacherTopBtn.type = 'button';
          teacherTopBtn.id = 'btn-teacher-class-quick';
          teacherTopBtn.className = 'tool-btn';
          teacherTopBtn.textContent = settings.language === 'en' ? 'Classroom' : 'Classe';
          teacherTopBtn.addEventListener('click', () => { activeCategory = 'school'; openSettingsModal(); });
          rightBar.insertBefore(teacherTopBtn, rightBar.firstChild);
        }
      }
      if (teacherTopBtn) {
        teacherTopBtn.textContent = settings.language === 'en' ? 'Classroom' : 'Classe';
        teacherTopBtn.classList.remove('hidden');
      }
    } else if (teacherTopBtn) {
      teacherTopBtn.classList.add('hidden');
    }

    const simSpeedEl = document.getElementById('sim-speed');
    if (simSpeedEl && settings.simDefaultSpeed !== undefined) {
      const spd = Math.max(1, Math.min(10, Number(settings.simDefaultSpeed) || 6));
      simSpeedEl.value = String(spd);
    }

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
    applySchoolPolicy();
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
      { id: 'tools', label: settings.language === 'en' ? 'Interface & Buttons' : 'Interfaccia e Pulsanti' },
      { id: 'interface', label: t('catInterface') },
      { id: 'saveshare', label: t('catSaveShare') },
      { id: 'school', label: settings.language === 'en' ? 'Classroom' : 'Classe' },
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
        cat: 'tools',
        items: [
          {
            title: isIt ? 'Livello interfaccia' : 'Interface level',
            desc: isIt ? 'Applica subito un preset di pulsanti e strumenti (personalizzabile qui sotto)' : 'Apply a preset of visible buttons and tools (customizable below)',
            control: makeSelect([
              ['beginner', isIt ? 'Primi passi (Ragazzi)' : 'Beginner'],
              ['student', isIt ? 'Studente (Superiori)' : 'Student'],
              ['advanced', isIt ? 'Avanzato / Adulto' : 'Advanced'],
              ['teacher', isIt ? 'Professore / Docente' : 'Teacher'],
            ], settings.uiLevel || 'student', (v) => {
              applyUiLevelPreset(v);
              renderSettingsModal(false);
            }),
          },
          {
            title: isIt ? 'Personalizza pulsanti e strumenti' : 'Customize buttons & tools',
            desc: isIt ? 'Attiva o nascondi i singoli strumenti. Le regole della Classe hanno sempre la priorità.' : 'Toggle individual tools. Classroom policies always take precedence.',
            fullWidth: true,
            control: (() => {
              const wrap = document.createElement('div');
              wrap.className = 'tools-groups-wrap';
              const vt = settings.visibleTools || DEFAULT_SETTINGS.visibleTools;
              const makeToolRow = (key, label, desc, isCustom = false, customGet = null, customSet = null) => {
                const blocked = !isCustom && isToolBlockedBySchool(key);
                const row = document.createElement('div');
                row.className = `tools-toggle-row${blocked ? ' is-locked' : ''}`;
                const meta = document.createElement('div');
                meta.className = 'tools-toggle-meta';
                meta.innerHTML = `<div class="tools-toggle-title"></div><div class="tools-toggle-desc"></div>`;
                meta.querySelector('.tools-toggle-title').textContent = label;
                meta.querySelector('.tools-toggle-desc').textContent = desc;
                const right = document.createElement('div');
                right.className = 'tools-toggle-right';
                if (blocked) {
                  const badge = document.createElement('span');
                  badge.className = 'school-managed-badge';
                  badge.textContent = isIt ? 'Gestito dalla classe' : 'Managed by class';
                  right.appendChild(badge);
                }
                const checked = isCustom ? customGet() : (!blocked && vt[key] !== false);
                const sw = makeToggle(checked, (v) => {
                  if (blocked) return;
                  if (isCustom) {
                    customSet(v);
                  } else {
                    if (!settings.visibleTools) settings.visibleTools = { ...DEFAULT_SETTINGS.visibleTools };
                    settings.visibleTools[key] = v;
                    if (key === 'functions') settings.showSubprogramTabs = v;
                    if (key === 'breakpoints') settings.simBreakpointsEnabled = v;
                    saveSettings();
                    applyVisualSettings();
                  }
                });
                if (blocked) {
                  const inp = sw.querySelector('input');
                  if (inp) inp.disabled = true;
                }
                right.appendChild(sw);
                row.appendChild(meta);
                row.appendChild(right);
                return row;
              };

              const groups = [
                {
                  title: isIt ? 'Blocchi e Foglio' : 'Blocks & Canvas',
                  rows: [
                    ['functions', isIt ? 'Funzioni (+ Funzione)' : 'Functions (+ Function)', isIt ? 'Barra sottoprogrammi e blocco Funzione' : 'Subprograms bar and Function block'],
                    ['extraShapes', isIt ? 'Altre figure decorative' : 'Extra decorative shapes', isIt ? 'Esagono, cerchio, triangolo, cilindro, testo libero' : 'Hexagon, circle, triangle, cylinder, free text'],
                    ['connectorAndNote', isIt ? 'Connettori e Note' : 'Connectors & Notes', isIt ? 'Blocchi Connettore, Nota e pulsante Note' : 'Connector, Note blocks and Notes button'],
                    ['advancedBlocks', isIt ? 'Ciclo For e Tabella Variabili' : 'For Loop & Variables Table', isIt ? 'Disattiva per iniziare solo con sequenza e If' : 'Turn off to start with sequence and If only'],
                    ['autoLayout', isIt ? 'Riordina automatico' : 'Auto-layout', isIt ? 'Pulsante Riordina nella barra e nel menu destro' : 'Auto-layout button in toolbar and context menu'],
                    ['inspectorAndPalette', isIt ? 'Proprietà, Comandi e Mappa' : 'Inspector, Commands & Map', isIt ? 'Voci avanzate nel menu Altro e pulsante Mappa' : 'Advanced More-menu items and Map button'],
                  ],
                  extras: [
                    makeToolRow('_minimap', isIt ? 'Minimappa visibile' : 'Show minimap', isIt ? 'Riquadro navigazione in basso a destra' : 'Navigation box in bottom-right corner', true, () => settings.showMinimap !== false, (v) => { settings.showMinimap = v; saveSettings(); applyVisualSettings(); }),
                    makeToolRow('_traccia', isIt ? 'Barra Traccia' : 'Prompt bar', isIt ? 'Riquadro in alto per il testo dell\'esercizio' : 'Top bar for the exercise prompt', true, () => settings.tracciaMode !== 'hidden', (v) => { settings.tracciaMode = v ? 'top' : 'hidden'; saveSettings(); applyVisualSettings(); }),
                  ],
                },
                {
                  title: isIt ? 'Debug e Simulatore' : 'Debug & Simulator',
                  rows: [
                    ['breakpoints', isIt ? 'Breakpoint cliccabili' : 'Clickable breakpoints', isIt ? 'Pallino rosso sui blocchi e tasto Breakpoint' : 'Red dot on blocks and Breakpoint button'],
                    ['traceTable', isIt ? 'Tabella di Traccia' : 'Trace Table', isIt ? 'Scheda cronologia passi ed export CSV/PNG' : 'Step history tab and CSV/PNG export'],
                    ['stepBack', isIt ? 'Passo indietro' : 'Step back', isIt ? 'Pulsante Indietro nel simulatore' : 'Step-back button in simulator'],
                  ],
                },
                {
                  title: isIt ? 'Codice e Condivisione' : 'Code & Sharing',
                  rows: [
                    ['codePane', isIt ? 'Pannello Codice' : 'Code Pane', isIt ? 'Generazione codice e modalità Scrivi tu' : 'Code generation and Write code mode'],
                    ['importCode', isIt ? 'Da codice (importa)' : 'From code (import)', isIt ? 'Converti codice C/Python/JS in flowchart' : 'Convert C/Python/JS code to flowchart'],
                    ['presentMode', isIt ? 'Presentazione' : 'Presentation mode', isIt ? 'Modalità lavagna e presentazione passo-passo' : 'Whiteboard and step-by-step presentation'],
                    ['collab', isIt ? 'Collaborazione dal vivo' : 'Live collaboration', isIt ? 'Stanze condivise in tempo reale' : 'Real-time shared rooms'],
                    ['advancedExport', isIt ? 'Esportazioni avanzate' : 'Advanced exports', isIt ? 'SVG, testo diagramma (Mermaid) e Link/QR' : 'SVG, Mermaid text, and Link/QR'],
                  ],
                },
              ];

              for (const grp of groups) {
                const sec = document.createElement('div');
                sec.className = 'tools-group-sec';
                const h = document.createElement('div');
                h.className = 'tools-group-title';
                h.textContent = grp.title;
                sec.appendChild(h);
                for (const [k, lbl, dsc] of grp.rows) sec.appendChild(makeToolRow(k, lbl, dsc));
                if (grp.extras) grp.extras.forEach((el) => sec.appendChild(el));
                wrap.appendChild(sec);
              }
              return wrap;
            })(),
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
            control: makeSelect(
              [
                ['c', 'C'],
                ['python', 'Python'],
                ['pseudocode', isIt ? 'Pseudocodice' : 'Pseudocode'],
                ['javascript', 'JavaScript'],
              ].filter(([k]) => !schoolConfig?.active || !schoolConfig.allowedLangs?.length || schoolConfig.allowedLangs.includes(k)),
              settings.defaultCodeLang,
              (v) => {
                settings.defaultCodeLang = v; saveSettings(); applyVisualSettings();
              }
            ),
          },
          {
            title: isIt ? 'Punte delle frecce' : 'Arrowheads style',
            desc: isIt ? 'Dove mostrare le punte sui collegamenti del diagramma' : 'Where to show arrowheads on flowchart edges',
            control: makeSelect([
              ['auto', isIt ? 'Solo bivi e cicli' : 'Branches & loops only'],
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
            title: isIt ? 'Mostra minimappa' : 'Show minimap',
            desc: '',
            control: makeToggle(settings.showMinimap, (v) => {
              settings.showMinimap = v; saveSettings(); applyVisualSettings();
            }),
          },
          {
            title: isIt ? 'Profilo utente' : 'User profile',
            desc: isIt ? 'Applica un preset rapido per il tuo livello (personalizzabile sotto)' : 'Apply a quick preset for your role (customizable below)',
            control: makeSelect([
              ['student_basic', isIt ? 'Studente (Primi passi)' : 'Student (Getting started)'],
              ['student_advanced', isIt ? 'Studente (Avanzato)' : 'Student (Advanced)'],
              ['teacher', isIt ? 'Professore / Docente' : 'Teacher / Instructor'],
            ], settings.userRole || 'student_advanced', (v) => {
              applyRolePreset(v);
              renderSettingsModal(false);
            }),
          },
          {
            title: isIt ? 'Barra sottoprogrammi / funzioni' : 'Subprograms / functions bar',
            desc: isIt ? 'Mostra le schede main e + Funzione sopra il foglio' : 'Show main and + Function tabs above the canvas',
            control: makeToggle(settings.showSubprogramTabs !== false, (v) => {
              settings.showSubprogramTabs = v; saveSettings(); applyVisualSettings();
            }),
          },
          {
            title: isIt ? 'Modalità predefinita pannello Codice' : 'Default Code pane mode',
            desc: isIt ? 'Scelta iniziale all\'apertura del pannello Codice su nuovi progetti' : 'Initial behavior when opening the Code pane on new projects',
            control: makeSelect([
              ['ask', isIt ? 'Chiedi ogni volta' : 'Ask per project'],
              ['auto', isIt ? 'Genera automaticamente' : 'Generate automatically'],
              ['practice', isIt ? 'Esercitati ("Scrivi tu")' : 'Practice ("Write code")'],
            ], settings.defaultCodeMode || 'ask', (v) => {
              settings.defaultCodeMode = v; saveSettings();
            }),
          },
          {
            title: isIt ? 'Consigli di stile in "Scrivi tu"' : 'Style tips in "Write code"',
            desc: isIt ? 'Se disattivo, mostra solo gli errori sintattici, funzionali o runtime' : 'When off, hides style warnings and shows only real errors',
            control: makeToggle(settings.checkerShowStyleWarnings !== false, (v) => {
              settings.checkerShowStyleWarnings = v; saveSettings();
            }),
          },
          {
            title: isIt ? 'Breakpoint cliccabili sui blocchi' : 'Clickable block breakpoints',
            desc: isIt ? 'Mostra il pallino rosso sui blocchi e il pulsante Breakpoint nel simulatore' : 'Show red breakpoint dots on blocks and Breakpoint button in simulator',
            control: makeToggle(settings.simBreakpointsEnabled !== false, (v) => {
              settings.simBreakpointsEnabled = v; saveSettings(); applyVisualSettings();
            }),
          },
          {
            title: isIt ? 'Vista predefinita Simulatore' : 'Default Simulator view',
            desc: isIt ? 'Scheda aperta automaticamente all\'avvio del simulatore' : 'Tab opened automatically when starting the simulator',
            control: makeSelect([
              ['vars', isIt ? 'Variabili live' : 'Live Variables'],
              ['trace', isIt ? 'Tabella di Traccia' : 'Trace Table'],
            ], settings.simDefaultView || 'vars', (v) => {
              settings.simDefaultView = v; saveSettings();
            }),
          },
          {
            title: isIt ? 'Velocità predefinita Simulatore' : 'Default Simulator speed',
            desc: isIt ? `Livello ${settings.simDefaultSpeed ?? 6}/10 (3 = Didattica, 6 = Normale, 9 = Veloce)` : `Level ${settings.simDefaultSpeed ?? 6}/10 (3 = Didactic, 6 = Normal, 9 = Fast)`,
            control: makeRange(1, 10, 1, settings.simDefaultSpeed ?? 6, (v) => {
              settings.simDefaultSpeed = Math.max(1, Math.min(10, Number(v) || 6));
              saveSettings(); applyVisualSettings(); renderSettingsModal(false);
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
            title: isIt ? 'Questionario iniziale' : 'Setup questionnaire',
            desc: isIt ? 'Ripeti la configurazione guidata per adattare l\'app a ciò che studi' : 'Re-run the guided setup wizard anytime',
            control: makeButton(isIt ? 'Ripeti questionario' : 'Re-run wizard', () => {
              closeSettingsModal();
              openOnboarding();
            }),
          },
          {
            title: isIt ? 'Opzioni avanzate' : 'Advanced options',
            desc: isIt ? 'Stile main() in C, prefisso variabili, cursori e scheletri codice' : 'C main() style, variable prefix, cursors & starter skeletons',
            fullWidth: true,
            control: (() => {
              const det = document.createElement('details');
              det.className = 'settings-advanced-details';
              const sum = document.createElement('summary');
              sum.textContent = isIt ? 'Mostra opzioni avanzate' : 'Show advanced options';
              det.appendChild(sum);
              const body = document.createElement('div');
              body.className = 'settings-advanced-body';

              const addAdvRow = (label, ctrlEl, isFull = false) => {
                const r = document.createElement('div');
                r.className = `settings-adv-row${isFull ? ' full' : ''}`;
                const l = document.createElement('span');
                l.className = 'settings-adv-label';
                l.textContent = label;
                r.appendChild(l);
                r.appendChild(ctrlEl);
                body.appendChild(r);
              };

              addAdvRow(
                isIt ? 'Stile funzione main in C' : 'C main() signature',
                makeSelect([
                  ['simple', 'int main()'],
                  ['void', 'int main(void)'],
                ], settings.cMainStyle || 'simple', (v) => {
                  settings.cMainStyle = v; saveSettings(); applyVisualSettings();
                })
              );

              addAdvRow(
                isIt ? 'Prefisso variabili in Output' : 'Variable prefix in Output',
                makeSelect([
                  ['@', '@max'],
                  ['$', '$max'],
                  ['/', '/max'],
                  ['#', '#max'],
                  ['none', isIt ? 'Senza simbolo' : 'No symbol'],
                ], settings.varTriggerChar || '@', (v) => {
                  settings.varTriggerChar = v; saveSettings(); applyVisualSettings();
                })
              );

              addAdvRow(
                isIt ? 'Nomi sui cursori' : 'Cursor name labels',
                makeSelect([
                  ['smart', isIt ? 'Automatico su pausa' : 'Hover pause'],
                  ['always', isIt ? 'Sempre visibili' : 'Always visible'],
                  ['click', isIt ? 'Solo su clic' : 'Click only'],
                ], window.FlowCollab?.getCursorMode?.() || 'smart', (v) => {
                  window.FlowCollab?.setCursorMode?.(v);
                })
              );

              // Exposed previously-orphan DEFAULT_SETTINGS options
              const fbKeyInp = document.createElement('input');
              fbKeyInp.type = 'password';
              fbKeyInp.className = 'school-input';
              fbKeyInp.placeholder = 'AIza... (opzionale per Firebase Auth)';
              fbKeyInp.value = settings.firebaseApiKey || '';
              fbKeyInp.addEventListener('change', () => {
                settings.firebaseApiKey = fbKeyInp.value.trim();
                fbAuthCache = null;
                saveSettings();
              });
              addAdvRow(isIt ? 'Firebase Web API Key (Classe blindata)' : 'Firebase Web API Key (Locked Class)', fbKeyInp);

              addAdvRow(
                isIt ? 'Formato salvataggio predefinito' : 'Default save format',
                makeSelect([
                  ['flowdraw', '.flowdraw (compatto)'],
                  ['json', '.json (leggibile)'],
                ], settings.saveFormat || 'flowdraw', (v) => {
                  settings.saveFormat = v; saveSettings();
                })
              );

              addAdvRow(
                isIt ? 'Sensibilità zoom' : 'Zoom sensitivity',
                makeRange(0.5, 2.0, 0.1, settings.zoomSensitivity ?? 1.0, (v) => {
                  settings.zoomSensitivity = Number(v); saveSettings();
                }, (v) => `${Number(v).toFixed(1)}x`)
              );

              addAdvRow(
                isIt ? 'Sensibilità trascinamento' : 'Pan sensitivity',
                makeRange(0.5, 2.0, 0.1, settings.panSensitivity ?? 1.0, (v) => {
                  settings.panSensitivity = Number(v); saveSettings();
                }, (v) => `${Number(v).toFixed(1)}x`)
              );

              addAdvRow(
                isIt ? 'Limite cronologia Annulla' : 'Undo history limit',
                makeRange(20, 200, 10, settings.historyLimit ?? 60, (v) => {
                  settings.historyLimit = Number(v); saveSettings();
                }, (v) => `${v}`)
              );

              const vtTitleInp = document.createElement('input');
              vtTitleInp.type = 'text';
              vtTitleInp.className = 'school-input';
              vtTitleInp.value = (settings.varTable && settings.varTable.title) || 'Tabella Variabili';
              vtTitleInp.addEventListener('change', () => {
                settings.varTable = { ...(settings.varTable || DEFAULT_SETTINGS.varTable), title: vtTitleInp.value.trim() || 'Tabella Variabili' };
                saveSettings(); applyVisualSettings();
              });
              addAdvRow(isIt ? 'Titolo Tabella Variabili' : 'Variables Table title', vtTitleInp);

              addAdvRow(
                isIt ? 'Pulsanti Tabella Variabili' : 'Variables Table buttons',
                makeSelect([
                  ['both', isIt ? 'Righe e Colonne' : 'Rows & Columns'],
                  ['rows', isIt ? 'Solo Righe' : 'Rows only'],
                  ['cols', isIt ? 'Solo Colonne' : 'Columns only'],
                  ['none', isIt ? 'Nessuno' : 'None'],
                ], (settings.varTable && settings.varTable.buttonMode) || 'both', (v) => {
                  settings.varTable = { ...(settings.varTable || DEFAULT_SETTINGS.varTable), buttonMode: v };
                  saveSettings(); applyVisualSettings();
                })
              );

              const disInp = document.createElement('input');
              disInp.type = 'text';
              disInp.className = 'school-input';
              disInp.placeholder = 'es: hexagon, triangle, cylinder';
              disInp.value = Array.isArray(settings.disabledBlocks) ? settings.disabledBlocks.join(', ') : '';
              disInp.addEventListener('change', () => {
                settings.disabledBlocks = disInp.value.split(',').map((s) => s.trim()).filter(Boolean);
                saveSettings(); applyVisualSettings();
              });
              addAdvRow(isIt ? 'Blocchi nascosti nella palette' : 'Hidden palette blocks', disInp);

              const qmInp = document.createElement('input');
              qmInp.type = 'text';
              qmInp.className = 'school-input';
              qmInp.value = Array.isArray(settings.quickMenuItems) ? settings.quickMenuItems.join(', ') : DEFAULT_SETTINGS.quickMenuItems.join(', ');
              qmInp.addEventListener('change', () => {
                const list = qmInp.value.split(',').map((s) => s.trim()).filter(Boolean);
                settings.quickMenuItems = list.length ? list : DEFAULT_SETTINGS.quickMenuItems.slice();
                saveSettings(); applyVisualSettings();
              });
              addAdvRow(isIt ? 'Voci menu rapido porte' : 'Port quick-menu items', qmInp);

              const taC = document.createElement('textarea');
              taC.className = 'settings-textarea';
              taC.rows = 4;
              taC.spellcheck = false;
              taC.value = settings.codeSkeletonC ?? DEFAULT_SETTINGS.codeSkeletonC;
              taC.addEventListener('input', () => { settings.codeSkeletonC = taC.value; saveSettings(); });
              if (window.attachDevCppEditor) window.attachDevCppEditor(taC, () => 'c');
              addAdvRow(isIt ? 'Codice iniziale C' : 'C starter code', taC, true);

              const taPy = document.createElement('textarea');
              taPy.className = 'settings-textarea';
              taPy.rows = 3;
              taPy.spellcheck = false;
              taPy.value = settings.codeSkeletonPython ?? '';
              taPy.addEventListener('input', () => { settings.codeSkeletonPython = taPy.value; saveSettings(); });
              if (window.attachDevCppEditor) window.attachDevCppEditor(taPy, () => 'python');
              addAdvRow(isIt ? 'Codice iniziale Python' : 'Python starter code', taPy, true);

              det.appendChild(body);
              return det;
            })(),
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
            title: isIt ? 'Aggiornamenti' : 'Updates',
            desc: isIt ? `Versione attuale ${APP_VERSION}` : `Current version ${APP_VERSION}`,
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
        cat: 'school',
        items: [
          {
            title: isIt ? 'Modalità Scuola / Docente' : 'School / Teacher Mode',
            desc: isIt ? 'Applica un Codice Classe del professore oppure crea un profilo personalizzato per il laboratorio' : 'Apply a teacher Class Code or configure a custom lab profile',
            fullWidth: true,
            control: buildSchoolSettingsUI(isIt),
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

  function makeButton(label, onClick, primary = false) {
    const btn = document.createElement('button');
    btn.type = 'button'; btn.className = `tool-btn${primary ? ' primary' : ''}`; btn.textContent = label;
    btn.addEventListener('click', onClick);
    return btn;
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
        if (hooks.showToast) hooks.showToast('Link non valido');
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

  // --- First-Run Student Onboarding Wizard (6 Steps with Live Animated Previews) ---
  let onboardingStep = 0;
  const ONBOARDING_TOTAL_STEPS = 6;
  let onboardingKeyHandler = null;

  function obT(key, fallback = '') {
    if (window.FlowI18n && typeof window.FlowI18n.t === 'function') {
      return window.FlowI18n.t(key, settings.language || 'it');
    }
    return fallback || key;
  }

  function obEscapeHtml(str) {
    return String(str || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  function buildRolePreviewSvg(level, isDark) {
    const lvl = UI_LEVEL_PRESETS[level] ? level : 'student';
    const vt = UI_LEVEL_PRESETS[lvl].visibleTools;
    const isTeacher = lvl === 'teacher';
    const enabledCount = Object.values(vt).filter(Boolean).length;
    const totalCount = Object.keys(vt).length;
    const bg = isDark ? '#0f1014' : '#f8fafc';
    const panel = isDark ? '#18181b' : '#ffffff';
    const border = isDark ? '#27272a' : '#e2e8f0';
    const muted = isDark ? '#71717a' : '#94a3b8';
    const textCol = isDark ? '#f4f4f5' : '#0f172a';
    const isIt = settings.language !== 'en';

    const statusText = lvl === 'beginner'
      ? (isIt ? `Interfaccia pulita: ${enabledCount} strumenti essenziali` : `Clean UI: ${enabledCount} essential tools`)
      : lvl === 'student'
        ? (isIt ? `Scuola Superiore: ${enabledCount}/${totalCount} strumenti` : `High School: ${enabledCount}/${totalCount} tools`)
        : isTeacher
          ? (isIt ? 'Workspace completo + gestione Classe' : 'Full workspace + Classroom tools')
          : (isIt ? 'Workspace completo: tutti gli strumenti attivi' : 'Full workspace: all tools enabled');

    return `
      <svg class="onboarding-svg-preview ob-role-svg" viewBox="0 0 300 198" style="background:${bg}">
        <!-- Mini Topbar -->
        <rect x="0" y="0" width="300" height="26" fill="${panel}" stroke="${border}" stroke-width="1"/>
        <circle cx="12" cy="13" r="3.5" fill="#3b82f6"/>
        <text x="21" y="16.5" font-size="9.5" font-weight="700" fill="${textCol}">FlowDraw</text>
        <g class="ob-ui-part" opacity="${vt.presentMode ? '1' : '0.18'}">
          <rect x="128" y="6" width="38" height="14" rx="4" fill="${isDark ? '#1e293b' : '#f1f5f9'}" stroke="${border}" stroke-width="1"/>
          <text x="147" y="15.5" text-anchor="middle" font-size="7" font-weight="600" fill="${textCol}">${isIt ? 'Presenta' : 'Present'}</text>
        </g>
        <rect x="171" y="6" width="34" height="14" rx="4" fill="${isDark ? '#1e293b' : '#eff6ff'}" stroke="#3b82f6" stroke-width="1"/>
        <text x="188" y="15.5" text-anchor="middle" font-size="7.5" font-weight="700" fill="#3b82f6">${isIt ? 'Esegui' : 'Run'}</text>
        <g class="ob-ui-part" opacity="${vt.codePane ? '1' : '0.18'}">
          <rect x="210" y="6" width="35" height="14" rx="4" fill="${isDark ? '#1e293b' : '#f1f5f9'}" stroke="${border}" stroke-width="1"/>
          <text x="227.5" y="15.5" text-anchor="middle" font-size="7.5" font-weight="600" fill="${textCol}">${isIt ? 'Codice' : 'Code'}</text>
        </g>
        <g class="ob-ui-part${isTeacher ? ' ob-highlight-pop' : ''}" opacity="${isTeacher ? '1' : '0.22'}">
          <rect x="250" y="5" width="43" height="16" rx="5" fill="${isTeacher ? '#4f46e5' : (isDark ? '#27272a' : '#e2e8f0')}"/>
          <text x="271.5" y="15.5" text-anchor="middle" font-size="7.5" font-weight="700" fill="${isTeacher ? '#ffffff' : muted}">${isIt ? 'Classe' : 'Class'}</text>
        </g>

        <!-- Mini Left Palette -->
        <rect x="0" y="26" width="70" height="172" fill="${panel}" stroke="${border}" stroke-width="1"/>
        <rect x="8" y="36" width="54" height="18" rx="9" fill="${isDark ? '#0c4a6e' : '#f0f9ff'}" stroke="#0284c7" stroke-width="1.3"/>
        <text x="35" y="48" text-anchor="middle" font-size="7.5" font-weight="600" fill="${textCol}">${isIt ? 'Inizio' : 'Start'}</text>
        <rect x="8" y="60" width="54" height="18" rx="3" fill="${isDark ? '#1e1b4b' : '#eef2ff'}" stroke="#4f46e5" stroke-width="1.3"/>
        <text x="35" y="72" text-anchor="middle" font-size="7.5" font-weight="600" fill="${textCol}">${isIt ? 'Processo' : 'Process'}</text>
        <polygon points="14,84 62,84 56,102 8,102" fill="${isDark ? '#500724' : '#fdf2f8'}" stroke="#db2777" stroke-width="1.3"/>
        <text x="35" y="96" text-anchor="middle" font-size="7.5" font-weight="600" fill="${textCol}">I / O</text>
        <polygon points="35,107 61,118 35,129 9,118" fill="${isDark ? '#451a03' : '#fffbeb'}" stroke="#d97706" stroke-width="1.3"/>
        <text x="35" y="120.5" text-anchor="middle" font-size="7" font-weight="700" fill="${textCol}">If</text>
        <g class="ob-ui-part${vt.functions ? ' ob-highlight-pop' : ''}" opacity="${vt.functions ? '1' : '0.16'}">
          <rect x="8" y="136" width="54" height="20" rx="3" fill="${isDark ? '#042f2e' : '#f0fdfa'}" stroke="#0d9488" stroke-width="1.5"/>
          <line x1="14" y1="136" x2="14" y2="156" stroke="#0d9488" stroke-width="1.2"/>
          <line x1="56" y1="136" x2="56" y2="156" stroke="#0d9488" stroke-width="1.2"/>
          <text x="35" y="149" text-anchor="middle" font-size="7.2" font-weight="700" fill="#0d9488">${isIt ? 'Funzione' : 'Function'}</text>
        </g>

        <!-- Subprogram Tabs Bar -->
        <g class="ob-ui-part${vt.functions ? ' ob-highlight-pop' : ''}" opacity="${vt.functions ? '1' : '0.14'}">
          <rect x="78" y="33" width="214" height="20" rx="6" fill="${panel}" stroke="${vt.functions ? '#0d9488' : border}" stroke-width="1.2"/>
          <rect x="82" y="36" width="38" height="14" rx="4" fill="${isDark ? '#1e293b' : '#eff6ff'}"/>
          <text x="101" y="45.5" text-anchor="middle" font-size="7.5" font-weight="700" fill="#3b82f6">main</text>
          <rect x="124" y="36" width="58" height="14" rx="4" fill="${isDark ? '#042f2e' : '#f0fdfa'}" stroke="#0d9488" stroke-width="0.9"/>
          <text x="153" y="45.5" text-anchor="middle" font-size="7.2" font-weight="700" fill="#0d9488">${isIt ? '+ Funzione' : '+ Function'}</text>
        </g>

        <!-- Mini Canvas Flowchart -->
        <line x1="185" y1="84" x2="185" y2="104" stroke="#3b82f6" stroke-width="1.8" class="ob-flow-anim"/>
        <line x1="185" y1="130" x2="185" y2="150" stroke="#3b82f6" stroke-width="1.8" class="ob-flow-anim"/>
        <rect x="148" y="64" width="74" height="20" rx="10" fill="${isDark ? '#0c4a6e' : '#f0f9ff'}" stroke="#0284c7" stroke-width="1.6"/>
        <text x="185" y="77" text-anchor="middle" font-size="8.5" font-weight="700" fill="${textCol}">${isIt ? 'Inizio' : 'Start'}</text>

        <rect x="132" y="104" width="106" height="26" rx="4" fill="${panel}" stroke="#4f46e5" stroke-width="1.8"/>
        <text x="185" y="120" text-anchor="middle" font-size="8.5" font-weight="600" fill="${textCol}">${vt.functions ? 'ris = media(v, n)' : 'somma = a + b'}</text>
        ${vt.breakpoints ? '<circle cx="124" cy="112" r="4.5" fill="#ef4444" class="ob-bp-pulse"/>' : ''}

        <rect x="148" y="150" width="74" height="20" rx="10" fill="${isDark ? '#0c4a6e' : '#f0f9ff'}" stroke="#0284c7" stroke-width="1.6"/>
        <text x="185" y="163" text-anchor="middle" font-size="8.5" font-weight="700" fill="${textCol}">${isIt ? 'Fine' : 'End'}</text>

        <!-- Role status chip -->
        <rect x="78" y="176" width="214" height="16" rx="4" fill="${isDark ? '#1e293b' : '#eef2ff'}"/>
        <text x="185" y="187" text-anchor="middle" font-size="7.8" font-weight="700" fill="#4f46e5">${statusText}</text>
      </svg>`;
  }

  function highlightMiniCode(code, lang) {
    const esc = obEscapeHtml;
    const isPy = lang === 'python';
    const isPseudo = lang === 'pseudocode';
    const kwSet = isPseudo
      ? new Set(['ALGORITMO', 'INIZIO', 'FINE', 'LEGGI', 'SCRIVI', 'REALE', 'INTERO'])
      : isPy
        ? new Set(['def', 'return', 'if', 'else', 'for', 'in', 'range', 'while'])
        : lang === 'javascript'
          ? new Set(['let', 'const', 'function', 'return', 'if', 'else', 'for'])
          : new Set(['return', 'if', 'else', 'for', 'while']);
    const typeSet = isPseudo
      ? new Set([])
      : isPy
        ? new Set(['int', 'float'])
        : lang === 'javascript'
          ? new Set(['Number', 'console'])
          : new Set(['int', 'float', 'double', 'void']);
    const fnSet = isPy
      ? new Set(['print', 'input'])
      : lang === 'javascript'
        ? new Set(['log', 'prompt'])
        : new Set(['printf', 'scanf', 'main']);

    const tokenRe = isPy
      ? /(#[^\n]*|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\b\d+(?:[.,]\d+)?\b|\b[A-Za-zÀ-ÿ_][A-Za-zÀ-ÿ0-9_]*\b)/g
      : /(\/\/[^\n]*|^\s*#[A-Za-z_]+[^\n]*|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\b\d+(?:[.,]\d+)?\b|\b[A-Za-zÀ-ÿ_][A-Za-zÀ-ÿ0-9_]*\b)/gm;

    let out = '', last = 0, m;
    while ((m = tokenRe.exec(code)) !== null) {
      if (m.index > last) out += esc(code.slice(last, m.index));
      const tok = m[0];
      if ((!isPy && tok.startsWith('//')) || (isPy && tok.startsWith('#'))) out += `<span class="tok-com">${esc(tok)}</span>`;
      else if (!isPy && /^\s*#/.test(tok)) out += `<span class="tok-pre">${esc(tok)}</span>`;
      else if (tok.startsWith('"') || tok.startsWith("'")) out += `<span class="tok-str">${esc(tok)}</span>`;
      else if (/^\d/.test(tok)) out += `<span class="tok-num">${esc(tok)}</span>`;
      else if (kwSet.has(tok)) out += `<span class="tok-kw">${esc(tok)}</span>`;
      else if (typeSet.has(tok)) out += `<span class="tok-type">${esc(tok)}</span>`;
      else if (fnSet.has(tok)) out += `<span class="tok-fn">${esc(tok)}</span>`;
      else out += esc(tok);
      last = tokenRe.lastIndex;
    }
    if (last < code.length) out += esc(code.slice(last));
    return out;
  }

  function buildLangCodePreviewHtml(lang, cMainStyle, decSep) {
    const numExample = decSep === ',' ? '7,5' : '7.5';
    const twoDec = '2.0';
    let code = '';
    if (lang === 'python') {
      code = `# Output esempio: Media = ${numExample}\na = int(input())\nb = int(input())\nsomma = a + b\nmedia = somma / ${twoDec}\nprint("Media:", media)`;
    } else if (lang === 'javascript') {
      code = `// Output esempio: Media = ${numExample}\nlet a = Number(prompt("a:"));\nlet b = Number(prompt("b:"));\nlet somma = a + b;\nlet media = somma / ${twoDec};\nconsole.log("Media:", media);`;
    } else if (lang === 'pseudocode') {
      code = `// Output esempio: Media = ${numExample}\nINIZIO\n  LEGGI a, b\n  somma ← a + b\n  media ← somma / 2\n  SCRIVI "Media:", media\nFINE`;
    } else {
      const mainSig = cMainStyle === 'void' ? 'int main(void)' : 'int main()';
      code = `#include <stdio.h>\n// Output esempio: Media = ${numExample}\n${mainSig} {\n    int a, b, somma;\n    float media;\n    scanf("%d %d", &a, &b);\n    somma = a + b;\n    media = somma / 2.0f;\n    printf("Media: %.1f\\n", media);\n    return 0;\n}`;
    }
    return `<pre class="onboarding-code-preview ob-syntax-code">${highlightMiniCode(code, lang)}</pre>
      <div class="ob-decimal-chip"><span>${settings.language === 'en' ? 'Formatted output:' : 'Output formattato:'}</span><strong>Media: ${numExample}</strong></div>`;
  }

  function buildCodeAndVarPreviewHtml(codePaneOn, codeMode, showStyle, varTrig, fnOn, isDark, isIt) {
    const bg = isDark ? '#141417' : '#ffffff';
    const textCol = isDark ? '#f1f5f9' : '#1e293b';
    const ioHtml = varTrig === 'none'
      ? `<span>"Risultato:", somma</span>`
      : `<span>Risultato: </span><span class="ob-var-pill">${obEscapeHtml(varTrig)}somma</span>`;

    let paneBody = '';
    if (!codePaneOn) {
      paneBody = `<div class="ob-mini-ask-card"><strong>${isIt ? 'Solo Flowchart' : 'Flowchart only'}</strong><small>${isIt ? 'Pannello Codice nascosto per concentrarsi sulla logica' : 'Code pane hidden to focus on logic'}</small></div>`;
    } else if (codeMode === 'ask') {
      paneBody = `
        <div class="ob-mini-ask-grid">
          <div class="ob-mini-ask-card"><strong>${isIt ? 'Genera codice' : 'Generate code'}</strong><small>${isIt ? 'Sincronizzato' : 'Synced'}</small></div>
          <div class="ob-mini-ask-card"><strong>${isIt ? 'Scrivi tu' : 'Write code'}</strong><small>${isIt ? 'Con correttore' : 'With checker'}</small></div>
        </div>`;
    } else if (codeMode === 'practice') {
      paneBody = `
        <div class="ob-mini-practice-code">${highlightMiniCode('while (i < n) { somma = somma + i; i++; }', 'c')}</div>
        <div class="ob-mini-check-ok">✓ ${isIt ? 'Corretto (5/5 test)' : 'Correct (5/5 tests)'}</div>
        ${showStyle ? `<div class="ob-mini-check-warn">⚠ ${isIt ? 'Stile: nel diagramma hai usato un ciclo FOR' : 'Style: flowchart uses a FOR loop'}</div>` : ''}`;
    } else {
      paneBody = `
        <div class="ob-mini-practice-code">${highlightMiniCode('printf("Risultato: %d\\n", somma);\nreturn 0;', 'c')}</div>`;
    }

    return `
      <div class="ob-split-preview">
        <div class="ob-io-svg-card" style="background:${bg}">
          <svg viewBox="0 0 260 66" class="ob-io-mini-svg">
            ${fnOn ? `
              <rect x="6" y="14" width="76" height="38" rx="4" fill="${isDark ? '#2e1065' : '#f5f3ff'}" stroke="#7c3aed" stroke-width="2" class="ob-highlight-pop"/>
              <line x1="14" y1="14" x2="14" y2="52" stroke="#7c3aed" stroke-width="1.6"/>
              <line x1="74" y1="14" x2="74" y2="52" stroke="#7c3aed" stroke-width="1.6"/>
              <text x="44" y="36" text-anchor="middle" font-size="9" font-weight="700" fill="${isDark ? '#ddd6fe' : '#5b21b6'}">${isIt ? 'Funzione' : 'Function'}</text>
              <line x1="82" y1="33" x2="97" y2="33" stroke="#7c3aed" stroke-width="1.8"/>
              <polygon points="107,10 254,10 242,56 95,56" fill="${isDark ? '#052e16' : '#f0fdf4'}" stroke="#16a34a" stroke-width="2"/>
              <foreignObject x="104" y="15" width="140" height="36">
                <div xmlns="http://www.w3.org/1999/xhtml" class="ob-io-fo-text" style="color:${textCol};font-size:10.5px">${ioHtml}</div>
              </foreignObject>
            ` : `
              <polygon points="34,8 238,8 224,58 20,58" fill="${isDark ? '#052e16' : '#f0fdf4'}" stroke="#16a34a" stroke-width="2.2"/>
              <text x="228" y="22" text-anchor="end" font-size="16" font-weight="700" fill="#16a34a">°</text>
              <foreignObject x="32" y="14" width="190" height="38">
                <div xmlns="http://www.w3.org/1999/xhtml" class="ob-io-fo-text" style="color:${textCol}">${ioHtml}</div>
              </foreignObject>
            `}
          </svg>
        </div>
        <div class="ob-mini-codepane">
          <div class="ob-mini-codepane-head">
            <span>${isIt ? 'Pannello Codice' : 'Code Pane'}</span>
            <span class="ob-mini-mode-tag">${!codePaneOn ? (isIt ? 'Nascosto' : 'Hidden') : codeMode === 'auto' ? (isIt ? 'Automatico' : 'Auto') : codeMode === 'practice' ? (isIt ? 'Scrivi tu' : 'Practice') : (isIt ? 'Chiedi' : 'Ask')}</span>
          </div>
          ${paneBody}
        </div>
      </div>`;
  }

  function buildSimPreviewHtml(bpEnabled, simView, simSpeed, isDark, isIt) {
    const spd = Number(simSpeed) || 6;
    const durSec = spd <= 4 ? 6.4 : (spd >= 8 ? 1.8 : 3.6);
    const bg = isDark ? '#141417' : '#f8fafc';
    const nodeFill = isDark ? '#1e293b' : '#ffffff';
    const textCol = isDark ? '#f1f5f9' : '#0f172a';
    const stroke = isDark ? '#94a3b8' : '#475569';

    const svgHtml = `
      <div class="ob-sim-stage" style="--ob-sim-dur:${durSec}s">
        ${bpEnabled ? `<div class="ob-sim-bp-badge">${obT('onboarding.s4_bp_badge', '⏸ Pausa sul breakpoint')}</div>` : ''}
        <svg class="onboarding-svg-preview ob-sim-svg" viewBox="0 0 280 124" style="background:${bg}">
          <defs>
            <marker id="ob-sim-arr" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
              <path d="M0 1.5 L10 5 L0 8.5 z" fill="#3b82f6"/>
            </marker>
          </defs>
          <!-- Loop edges -->
          <line x1="140" y1="34" x2="140" y2="62" stroke="${stroke}" stroke-width="1.8" marker-end="url(#ob-sim-arr)"/>
          <path d="M 196 80 L 246 80 L 246 21 L 204 21" fill="none" stroke="#3b82f6" stroke-width="1.8" marker-end="url(#ob-sim-arr)"/>
          <path d="M 196 80 L 246 80 L 246 21 L 204 21" fill="none" stroke="#60a5fa" stroke-width="2" class="ob-flow-anim ob-sim-flow"/>

          <!-- FOR block -->
          <polygon points="78,8 190,8 202,21 190,34 78,34" fill="${isDark ? '#083344' : '#ecfeff'}" stroke="#0891b2" stroke-width="2" class="ob-sim-node-for"/>
          <text x="136" y="24.5" text-anchor="middle" font-size="9.5" font-weight="700" fill="${textCol}">for (i=0; i&lt;3; i++)</text>

          <!-- Body block -->
          <rect x="84" y="64" width="112" height="32" rx="4" fill="${nodeFill}" stroke="#4f46e5" stroke-width="2" class="ob-sim-node-body${bpEnabled ? ' has-bp' : ''}"/>
          <text x="140" y="83.5" text-anchor="middle" font-size="10" font-weight="600" fill="${textCol}">somma = somma + i</text>

          ${bpEnabled ? '<circle cx="76" cy="72" r="5" fill="#ef4444" class="ob-bp-pulse"/>' : ''}
          <!-- Moving execution token -->
          <circle cx="140" cy="21" r="4.5" fill="#10b981" class="ob-sim-cursor${bpEnabled ? ' bp-pause' : ''}"/>
        </svg>
      </div>`;

    const tableHtml = simView === 'trace'
      ? `
        <div class="ob-sim-table-wrap">
          <div class="ob-sim-table-head">${isIt ? 'Tabella di Traccia' : 'Trace Table'}</div>
          <table class="ob-sim-table">
            <thead><tr><th>#</th><th>${isIt ? 'Blocco' : 'Block'}</th><th>i</th><th>somma</th></tr></thead>
            <tbody>
              <tr><td>1</td><td>for</td><td class="ob-cell-chg">0</td><td>0</td></tr>
              <tr><td>2</td><td>for</td><td class="ob-cell-chg">1</td><td class="ob-cell-chg">1</td></tr>
              <tr><td>3</td><td>somma+=i</td><td>2</td><td class="ob-cell-chg">3</td></tr>
            </tbody>
          </table>
        </div>`
      : `
        <div class="ob-sim-table-wrap">
          <div class="ob-sim-table-head">${isIt ? 'Variabili live' : 'Live Variables'}</div>
          <table class="ob-sim-table">
            <thead><tr><th>${isIt ? 'Variabile' : 'Variable'}</th><th>${isIt ? 'Tipo' : 'Type'}</th><th>${isIt ? 'Valore' : 'Value'}</th></tr></thead>
            <tbody>
              <tr><td>i</td><td>INT</td><td>2</td></tr>
              <tr class="ob-row-chg"><td>somma</td><td>INT</td><td class="ob-cell-chg">3</td></tr>
            </tbody>
          </table>
        </div>`;

    return `${svgHtml}${tableHtml}`;
  }

  function buildArrowPreviewSvg(arrowMode, isDark, diagramStyle = 'classic') {
    const style = diagramStyle || 'classic';
    let bg = isDark ? '#141417' : '#f8fafc';
    let stroke = isDark ? '#94a3b8' : '#475569';
    let branchCol = '#3b82f6';
    let flowCol = '#60a5fa';
    let ovalFill = isDark ? '#0c4a6e' : '#f0f9ff';
    let ovalStroke = '#0284c7';
    let diaFill = isDark ? '#451a03' : '#fffbeb';
    let diaStroke = '#d97706';
    let rectFill = isDark ? '#1e293b' : '#eef2ff';
    let rectStroke = '#4f46e5';
    let textCol = isDark ? '#f1f5f9' : '#0f172a';
    let shapeExtra = '';

    if (style === 'modern') {
      shapeExtra = 'filter="drop-shadow(0 3px 5px rgba(15,23,42,0.18))"';
    } else if (style === 'minimal') {
      bg = '#ffffff';
      stroke = '#0f172a';
      branchCol = '#0f172a';
      flowCol = '#64748b';
      ovalFill = diaFill = rectFill = '#ffffff';
      ovalStroke = diaStroke = rectStroke = '#0f172a';
      textCol = '#0f172a';
    } else if (style === 'blueprint') {
      bg = '#0c2340';
      stroke = '#7dd3fc';
      branchCol = '#38bdf8';
      flowCol = '#bae6fd';
      ovalFill = diaFill = rectFill = '#1e4073';
      ovalStroke = diaStroke = rectStroke = '#7dd3fc';
      textCol = '#e0f2fe';
    } else if (style === 'pastel') {
      shapeExtra = 'fill-opacity="0.72"';
    } else if (style === 'neon') {
      bg = '#09090b';
      stroke = '#a855f7';
      branchCol = '#a855f7';
      flowCol = '#22d3ee';
      ovalFill = diaFill = rectFill = '#18181b';
      ovalStroke = diaStroke = rectStroke = '#22d3ee';
      textCol = '#ecfeff';
      shapeExtra = 'filter="drop-shadow(0 0 4px rgba(34,211,238,0.65))"';
    }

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
            <path d="M0 1.5 L10 5 L0 8.5 z" fill="${branchCol}"/>
          </marker>
        </defs>
        <line x1="140" y1="36" x2="140" y2="60" stroke="${stroke}" stroke-width="2" ${mStraight}/>
        <line x1="140" y1="36" x2="140" y2="60" stroke="${flowCol}" stroke-width="2" class="ob-flow-anim"/>
        <path d="M 185 84 L 230 84 L 230 144 L 185 144" fill="none" stroke="${branchCol}" stroke-width="2" ${mBranch}/>
        <path d="M 185 84 L 230 84 L 230 144 L 185 144" fill="none" stroke="${flowCol}" stroke-width="2" class="ob-flow-anim"/>
        <path d="M 95 144 L 46 144 L 46 84 L 92 84" fill="none" stroke="${branchCol}" stroke-width="2" ${mBranch}/>
        <path d="M 95 144 L 46 144 L 46 84 L 92 84" fill="none" stroke="${flowCol}" stroke-width="2" class="ob-flow-anim"/>
        <rect x="98" y="10" width="84" height="26" rx="13" fill="${ovalFill}" stroke="${ovalStroke}" stroke-width="2" ${shapeExtra}/>
        <text x="140" y="27" text-anchor="middle" font-size="11" font-weight="700" fill="${textCol}">Inizio</text>
        <polygon points="140,62 185,84 140,106 95,84" fill="${diaFill}" stroke="${diaStroke}" stroke-width="2" ${shapeExtra}/>
        <text x="140" y="88" text-anchor="middle" font-size="10.5" font-weight="700" fill="${textCol}">i &lt; 5</text>
        <text x="205" y="77" font-size="10" font-weight="700" fill="${style === 'minimal' ? '#0f172a' : '#16a34a'}">V</text>
        <rect x="95" y="130" width="90" height="28" rx="4" fill="${rectFill}" stroke="${rectStroke}" stroke-width="2" ${shapeExtra}/>
        <text x="140" y="148" text-anchor="middle" font-size="10.5" font-weight="600" fill="${textCol}">i = i + 1</text>
      </svg>`;
  }

  function buildCanvasPreviewSvg(gridStyle, themeMode, colorblind = 'none', showMinimap = true) {
    const isDark = themeMode === 'dark' || (themeMode === 'system' && window.matchMedia?.('(prefers-color-scheme: dark)').matches);
    const bg = isDark ? '#0f1014' : '#ffffff';
    const gridCol = isDark ? '#27272a' : '#cbd5e1';
    const nodeFill = isDark ? '#18181b' : '#eef2ff';
    const textCol = isDark ? '#f4f4f5' : '#1e293b';
    const isHC = colorblind === 'high-contrast';
    const hcStroke = isDark ? '#ffffff' : '#000000';
    const sw = isHC ? 3 : 2;
    const filterMap = {
      deuteranopia: 'saturate(0.85) contrast(1.1)',
      protanopia: 'hue-rotate(15deg) contrast(1.12)',
      tritanopia: 'hue-rotate(-25deg) contrast(1.12)',
    };
    const svgFilter = filterMap[colorblind] ? `filter:${filterMap[colorblind]};` : '';
    const pat = gridStyle === 'dots'
      ? `<pattern id="ob-g" width="16" height="16" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1.2" fill="${gridCol}"/></pattern>`
      : gridStyle === 'squares'
        ? `<pattern id="ob-g" width="16" height="16" patternUnits="userSpaceOnUse"><path d="M 16 0 L 0 0 0 16" fill="none" stroke="${gridCol}" stroke-width="0.9"/></pattern>`
        : '';
    return `
      <svg class="onboarding-svg-preview" viewBox="0 0 280 190" style="background:${bg};${svgFilter}">
        <defs>${pat}</defs>
        ${pat ? '<rect width="280" height="190" fill="url(#ob-g)"/>' : ''}
        <line x1="140" y1="54" x2="140" y2="82" stroke="${isHC ? hcStroke : '#3b82f6'}" stroke-width="${sw}" class="ob-flow-anim"/>
        <line x1="140" y1="114" x2="140" y2="142" stroke="${isHC ? hcStroke : '#3b82f6'}" stroke-width="${sw}" class="ob-flow-anim"/>
        <rect x="94" y="26" width="92" height="28" rx="14" fill="${isDark ? '#0c4a6e' : '#f0f9ff'}" stroke="${isHC ? hcStroke : '#0284c7'}" stroke-width="${sw}"/>
        <text x="140" y="44" text-anchor="middle" font-size="11" font-weight="700" fill="${textCol}">Inizio</text>
        <rect x="82" y="82" width="116" height="32" rx="5" fill="${nodeFill}" stroke="${isHC ? hcStroke : '#4f46e5'}" stroke-width="${sw}"/>
        <text x="140" y="102" text-anchor="middle" font-size="11" font-weight="600" fill="${textCol}">somma = a + b</text>
        <rect x="94" y="142" width="92" height="28" rx="14" fill="${isDark ? '#0c4a6e' : '#f0f9ff'}" stroke="${isHC ? hcStroke : '#0284c7'}" stroke-width="${sw}"/>
        <text x="140" y="160" text-anchor="middle" font-size="11" font-weight="700" fill="${textCol}">Fine</text>
        <g class="ob-minimap-preview${showMinimap ? ' visible' : ''}">
          <rect x="212" y="134" width="58" height="46" rx="5" fill="${isDark ? '#18181b' : '#ffffff'}" stroke="${isDark ? '#3f3f46' : '#cbd5e1'}" stroke-width="1.2"/>
          <rect x="234" y="141" width="14" height="5" rx="2" fill="#0284c7"/>
          <rect x="231" y="151" width="20" height="6" rx="1" fill="#4f46e5"/>
          <rect x="234" y="163" width="14" height="5" rx="2" fill="#0284c7"/>
          <rect x="224" y="139" width="34" height="34" rx="2" fill="rgba(79,70,229,0.12)" stroke="#4f46e5" stroke-width="1"/>
        </g>
      </svg>`;
  }

  function renderOnboardingStep() {
    const body = document.getElementById('onboarding-body');
    const pill = document.getElementById('onboarding-step-pill');
    const title = document.getElementById('onboarding-title');
    const subtitle = document.getElementById('onboarding-subtitle');
    const btnPrev = document.getElementById('btn-onboarding-prev');
    const btnNext = document.getElementById('btn-onboarding-next');
    const btnSkip = document.getElementById('btn-onboarding-skip');
    const dots = document.getElementById('onboarding-dots');
    if (!body) return;

    const total = ONBOARDING_TOTAL_STEPS;
    const isIt = settings.language !== 'en';
    const isDark = resolveTheme() === 'dark';

    if (pill) {
      pill.textContent = obT('onboarding.step_of', 'Passo {cur} di {total}')
        .replace('{cur}', String(onboardingStep + 1))
        .replace('{total}', String(total));
    }
    if (btnPrev) {
      btnPrev.textContent = obT('onboarding.prev', '← Indietro');
      btnPrev.style.visibility = onboardingStep === 0 ? 'hidden' : 'visible';
    }
    if (btnSkip) btnSkip.textContent = obT('onboarding.skip', 'Salta');
    if (btnNext) {
      btnNext.textContent = onboardingStep === total - 1
        ? obT('onboarding.finish', 'Inizia a usare FlowDraw ✓')
        : obT('onboarding.next', 'Avanti →');
    }
    if (dots) {
      dots.innerHTML = Array.from({ length: total }, (_, i) => (
        `<button type="button" class="onboarding-dot${i === onboardingStep ? ' active' : ''}" data-ob-step="${i}" aria-label="${obT('onboarding.step_of', 'Passo {cur} di {total}').replace('{cur}', String(i + 1)).replace('{total}', String(total))}"></button>`
      )).join('');
      dots.querySelectorAll('[data-ob-step]').forEach((d) => {
        d.addEventListener('click', () => {
          onboardingStep = Number(d.dataset.obStep) || 0;
          renderOnboardingStep();
        });
      });
    }

    if (onboardingStep === 0) {
      // STEP 1: UI Level Profile (4 cards)
      if (title) title.textContent = obT('onboarding.s1_title', 'Chi sei e che interfaccia vuoi?');
      if (subtitle) subtitle.textContent = obT('onboarding.s1_sub', 'Scegli il tuo livello: adatteremo subito pulsanti e strumenti.');
      const lvl = settings.uiLevel || 'student';
      body.innerHTML = `
        <div class="onboarding-choices">
          <div class="onboarding-opt-group">
            <button type="button" class="onboarding-opt ob-opt-compact${lvl === 'beginner' ? ' active' : ''}" data-ob-level="beginner">
              <strong>${obT('onboarding.s1_lvl_beginner', 'Primi passi (interfaccia semplice)')}</strong>
              <span>${obT('onboarding.s1_lvl_beginner_desc', 'Solo blocchi base, velocità didattica, niente pannelli avanzati.')}</span>
            </button>
            <button type="button" class="onboarding-opt ob-opt-compact${lvl === 'student' ? ' active' : ''}" data-ob-level="student">
              <strong>${obT('onboarding.s1_lvl_student', 'Studente (superiori)')}</strong>
              <span>${obT('onboarding.s1_lvl_student_desc', 'Codice, Simulatore, Breakpoint e Tabella di Traccia attivi.')}</span>
            </button>
            <button type="button" class="onboarding-opt ob-opt-compact${lvl === 'advanced' ? ' active' : ''}" data-ob-level="advanced">
              <strong>${obT('onboarding.s1_lvl_advanced', 'Avanzato / Adulto (tutto attivo)')}</strong>
              <span>${obT('onboarding.s1_lvl_advanced_desc', 'Funzioni, Presentazione, esportazioni SVG/Mermaid e tutti gli strumenti.')}</span>
            </button>
            <button type="button" class="onboarding-opt ob-opt-compact${lvl === 'teacher' ? ' active' : ''}" data-ob-level="teacher">
              <strong>${obT('onboarding.s1_lvl_teacher', 'Professore / Docente')}</strong>
              <span>${obT('onboarding.s1_lvl_teacher_desc', 'Workspace completo + accesso rapido alla gestione Classe e verifiche.')}</span>
            </button>
          </div>
        </div>
        <div class="onboarding-preview-box">
          <div class="onboarding-preview-caption">${obT('onboarding.s1_preview_cap', 'Anteprima interfaccia attiva')}</div>
          ${buildRolePreviewSvg(lvl, isDark)}
        </div>`;

      body.querySelectorAll('[data-ob-level]').forEach((b) => {
        b.addEventListener('click', () => {
          applyUiLevelPreset(b.dataset.obLevel);
          renderOnboardingStep();
        });
      });
    } else if (onboardingStep === 1) {
      // STEP 2: Language, C main style & Decimal separator
      if (title) title.textContent = obT('onboarding.s2_title', 'Linguaggio e formato numeri');
      if (subtitle) subtitle.textContent = obT('onboarding.s2_sub', '');
      const allowedLangs = (schoolConfig?.active && schoolConfig.allowedLangs?.length) ? schoolConfig.allowedLangs : ALL_CODE_LANGS;
      const lang = allowedLangs.includes(settings.defaultCodeLang) ? settings.defaultCodeLang : (allowedLangs[0] || 'c');
      const cStyle = settings.cMainStyle || 'simple';
      const decSep = settings.decimalSeparator || '.';
      const langItems = [
        ['pseudocode', isIt ? 'Pseudocodice' : 'Pseudocode', isIt ? 'Solo logica' : 'Logic only'],
        ['c', 'C', isIt ? 'Dev-C++ / Scuola' : 'School / C99'],
        ['python', 'Python', isIt ? 'Moderno' : 'Modern'],
        ['javascript', 'JavaScript', 'Web / JS'],
      ].filter(([k]) => allowedLangs.includes(k));

      body.innerHTML = `
        <div class="onboarding-choices">
          <div class="onboarding-choice-label">${obT('onboarding.s2_lang_lbl', 'Linguaggio principale')}</div>
          <div class="onboarding-opt-row cols-2">
            ${langItems.map(([k, lbl, sub]) => `<button type="button" class="onboarding-opt${lang === k ? ' active' : ''}" data-ob-lang="${k}"><strong>${lbl}</strong><span>${sub}</span></button>`).join('')}
          </div>
          ${lang === 'c' ? `
          <div class="onboarding-choice-label">${obT('onboarding.s2_cstyle_lbl', 'Stile main in C')}</div>
          <div class="onboarding-opt-row cols-2">
            <button type="button" class="onboarding-opt${cStyle === 'simple' ? ' active' : ''}" data-ob-cstyle="simple"><strong>int main()</strong><span>${isIt ? 'Scuola / Dev-C++' : 'School / Dev-C++'}</span></button>
            <button type="button" class="onboarding-opt${cStyle === 'void' ? ' active' : ''}" data-ob-cstyle="void"><strong>int main(void)</strong><span>Standard ANSI</span></button>
          </div>` : ''}
          <div class="onboarding-choice-label">${obT('onboarding.s2_dec_lbl', 'Separatore decimale')}</div>
          <div class="onboarding-opt-row cols-2">
            <button type="button" class="onboarding-opt${decSep === '.' ? ' active' : ''}" data-ob-dec="."><strong>${obT('onboarding.s2_dec_dot', 'Punto (7.5)')}</strong></button>
            <button type="button" class="onboarding-opt${decSep === ',' ? ' active' : ''}" data-ob-dec=","><strong>${obT('onboarding.s2_dec_comma', 'Virgola (7,5)')}</strong></button>
          </div>
        </div>
        <div class="onboarding-preview-box">
          <div class="onboarding-preview-caption">${obT('onboarding.s2_preview_cap', 'Anteprima codice')}</div>
          ${buildLangCodePreviewHtml(lang, cStyle, decSep)}
        </div>`;

      body.querySelectorAll('[data-ob-lang]').forEach((b) => {
        b.addEventListener('click', () => {
          settings.defaultCodeLang = b.dataset.obLang;
          saveSettings(); applyVisualSettings(); renderOnboardingStep();
        });
      });
      body.querySelectorAll('[data-ob-cstyle]').forEach((b) => {
        b.addEventListener('click', () => {
          settings.cMainStyle = b.dataset.obCstyle;
          settings.codeSkeletonC = b.dataset.obCstyle === 'void'
            ? '#include <stdio.h>\n\nint main(void) {\n    \n    return 0;\n}'
            : '#include <stdio.h>\n\nint main() {\n    \n    return 0;\n}';
          saveSettings(); applyVisualSettings(); renderOnboardingStep();
        });
      });
      body.querySelectorAll('[data-ob-dec]').forEach((b) => {
        b.addEventListener('click', () => {
          settings.decimalSeparator = b.dataset.obDec;
          saveSettings(); applyVisualSettings(); renderOnboardingStep();
        });
      });
    } else if (onboardingStep === 2) {
      // STEP 3: Advanced Blocks (+ Funzione), Code Pane, Checker & Variables
      if (title) title.textContent = obT('onboarding.s3_title', 'Blocchi avanzati, Codice e Variabili');
      if (subtitle) subtitle.textContent = obT('onboarding.s3_sub', '');
      const vtools = settings.visibleTools || DEFAULT_SETTINGS.visibleTools;
      const fnOn = vtools.functions !== false;
      const codePaneOn = vtools.codePane !== false;
      const cm = !codePaneOn ? 'hidden' : (settings.defaultCodeMode || 'ask');
      const showStyle = settings.checkerShowStyleWarnings !== false;
      const vt = settings.varTriggerChar || '@';

      body.innerHTML = `
        <div class="onboarding-choices">
          <div class="onboarding-choice-label">${obT('onboarding.s3_fn_lbl', 'Funzioni / Sottoprogrammi (+ Funzione)')}</div>
          <div class="onboarding-opt-row cols-2">
            <button type="button" class="onboarding-opt ob-opt-compact${fnOn ? ' active' : ''}" data-ob-fn="1"><strong>${isIt ? 'Sì, mostra' : 'Yes, show'}</strong></button>
            <button type="button" class="onboarding-opt ob-opt-compact${!fnOn ? ' active' : ''}" data-ob-fn="0"><strong>${isIt ? 'No, nascondi' : 'No, hide'}</strong></button>
          </div>
          <div class="onboarding-choice-label">${obT('onboarding.s3_codemode_lbl', 'Pannello Codice')}</div>
          <div class="onboarding-opt-row cols-2">
            <button type="button" class="onboarding-opt ob-opt-compact${cm === 'hidden' ? ' active' : ''}" data-ob-codemode="hidden"><strong>${isIt ? 'Nascosto (solo flowchart)' : 'Hidden (flowchart only)'}</strong></button>
            <button type="button" class="onboarding-opt ob-opt-compact${cm === 'auto' ? ' active' : ''}" data-ob-codemode="auto"><strong>${obT('onboarding.s3_codemode_auto', 'Genera automaticamente')}</strong></button>
            <button type="button" class="onboarding-opt ob-opt-compact${cm === 'practice' ? ' active' : ''}" data-ob-codemode="practice"><strong>${obT('onboarding.s3_codemode_practice', 'Scrivi tu')}</strong></button>
            <button type="button" class="onboarding-opt ob-opt-compact${cm === 'ask' ? ' active' : ''}" data-ob-codemode="ask"><strong>${obT('onboarding.s3_codemode_ask', 'Chiedi ogni volta')}</strong></button>
          </div>
          ${codePaneOn ? `
          <div class="onboarding-choice-label">${obT('onboarding.s3_checker_lbl', 'Correttore "Scrivi tu"')}</div>
          <div class="onboarding-opt-row cols-2">
            <button type="button" class="onboarding-opt ob-opt-compact${showStyle ? ' active' : ''}" data-ob-chkstyle="1"><strong>${obT('onboarding.s3_checker_style', 'Errori + stile')}</strong></button>
            <button type="button" class="onboarding-opt ob-opt-compact${!showStyle ? ' active' : ''}" data-ob-chkstyle="0"><strong>${obT('onboarding.s3_checker_errors', 'Solo errori')}</strong></button>
          </div>` : ''}
          <div class="onboarding-choice-label">${obT('onboarding.s3_vartrig_lbl', 'Prefisso variabili in Output')}</div>
          <div class="onboarding-opt-row">
            <button type="button" class="onboarding-opt ob-opt-compact${vt === '@' ? ' active' : ''}" data-ob-vartrig="@"><strong>@max</strong></button>
            <button type="button" class="onboarding-opt ob-opt-compact${vt === 'none' ? ' active' : ''}" data-ob-vartrig="none"><strong>${isIt ? 'Classico' : 'Classic'}</strong></button>
            <button type="button" class="onboarding-opt ob-opt-compact${vt === '$' ? ' active' : ''}" data-ob-vartrig="$"><strong>$max</strong></button>
          </div>
        </div>
        <div class="onboarding-preview-box">
          <div class="onboarding-preview-caption">${obT('onboarding.s3_preview_cap', 'Anteprima Output e Codice')}</div>
          ${buildCodeAndVarPreviewHtml(codePaneOn, settings.defaultCodeMode || 'ask', showStyle, vt, fnOn, isDark, isIt)}
        </div>`;

      body.querySelectorAll('[data-ob-fn]').forEach((b) => {
        b.addEventListener('click', () => {
          const on = b.dataset.obFn === '1';
          if (!settings.visibleTools) settings.visibleTools = { ...DEFAULT_SETTINGS.visibleTools };
          settings.visibleTools.functions = on;
          settings.showSubprogramTabs = on;
          saveSettings(); applyVisualSettings(); renderOnboardingStep();
        });
      });
      body.querySelectorAll('[data-ob-codemode]').forEach((b) => {
        b.addEventListener('click', () => {
          const v = b.dataset.obCodemode;
          if (!settings.visibleTools) settings.visibleTools = { ...DEFAULT_SETTINGS.visibleTools };
          if (v === 'hidden') {
            settings.visibleTools.codePane = false;
          } else {
            settings.visibleTools.codePane = true;
            settings.defaultCodeMode = v;
          }
          saveSettings(); applyVisualSettings(); renderOnboardingStep();
        });
      });
      body.querySelectorAll('[data-ob-chkstyle]').forEach((b) => {
        b.addEventListener('click', () => {
          settings.checkerShowStyleWarnings = b.dataset.obChkstyle === '1';
          saveSettings(); renderOnboardingStep();
        });
      });
      body.querySelectorAll('[data-ob-vartrig]').forEach((b) => {
        b.addEventListener('click', () => {
          settings.varTriggerChar = b.dataset.obVartrig;
          saveSettings(); applyVisualSettings(); renderOnboardingStep();
        });
      });
    } else if (onboardingStep === 3) {
      // STEP 4: Simulator, Breakpoints & Trace Table
      if (title) title.textContent = obT('onboarding.s4_title', 'Simulatore, Breakpoint e Tabella di Traccia');
      if (subtitle) subtitle.textContent = obT('onboarding.s4_sub', '');
      const vtools = settings.visibleTools || DEFAULT_SETTINGS.visibleTools;
      const bpOn = vtools.breakpoints !== false;
      const traceOn = vtools.traceTable !== false;
      const sv = !traceOn ? 'vars_only' : (settings.simDefaultView || 'vars');
      const spd = Number(settings.simDefaultSpeed) || 6;
      const spdTier = spd <= 4 ? 3 : (spd >= 8 ? 9 : 6);

      body.innerHTML = `
        <div class="onboarding-choices">
          <div class="onboarding-choice-label">${obT('onboarding.s4_bp_lbl', 'Breakpoint sui blocchi')}</div>
          <div class="onboarding-opt-row cols-2">
            <button type="button" class="onboarding-opt${bpOn ? ' active' : ''}" data-ob-bp="1"><strong>${obT('onboarding.s4_bp_on', 'Attivi')}</strong></button>
            <button type="button" class="onboarding-opt${!bpOn ? ' active' : ''}" data-ob-bp="0"><strong>${obT('onboarding.s4_bp_off', 'Nascosti')}</strong></button>
          </div>
          <div class="onboarding-choice-label">${obT('onboarding.s4_view_lbl', 'Vista durante l\'esecuzione')}</div>
          <div class="onboarding-opt-row">
            <button type="button" class="onboarding-opt ob-opt-compact${sv === 'vars' ? ' active' : ''}" data-ob-simview="vars"><strong>${obT('onboarding.s4_view_vars', 'Variabili live')}</strong></button>
            <button type="button" class="onboarding-opt ob-opt-compact${sv === 'trace' ? ' active' : ''}" data-ob-simview="trace"><strong>${obT('onboarding.s4_view_trace', 'Tabella di Traccia')}</strong></button>
            <button type="button" class="onboarding-opt ob-opt-compact${sv === 'vars_only' ? ' active' : ''}" data-ob-simview="vars_only"><strong>${isIt ? 'Solo Variabili' : 'Vars only'}</strong><span>${isIt ? 'Traccia nascosta' : 'No trace tab'}</span></button>
          </div>
          <div class="onboarding-choice-label">${obT('onboarding.s4_speed_lbl', 'Velocità esecuzione')}</div>
          <div class="onboarding-opt-row">
            <button type="button" class="onboarding-opt${spdTier === 3 ? ' active' : ''}" data-ob-simspeed="3"><strong>${obT('onboarding.s4_speed_slow', 'Didattica')}</strong><span>3/10</span></button>
            <button type="button" class="onboarding-opt${spdTier === 6 ? ' active' : ''}" data-ob-simspeed="6"><strong>${obT('onboarding.s4_speed_norm', 'Normale')}</strong><span>6/10</span></button>
            <button type="button" class="onboarding-opt${spdTier === 9 ? ' active' : ''}" data-ob-simspeed="9"><strong>${obT('onboarding.s4_speed_fast', 'Veloce')}</strong><span>9/10</span></button>
          </div>
        </div>
        <div class="onboarding-preview-box ob-sim-preview-box">
          <div class="onboarding-preview-caption">${obT('onboarding.s4_preview_cap', 'Simulazione dal vivo')}</div>
          ${buildSimPreviewHtml(bpOn, sv === 'trace' ? 'trace' : 'vars', spdTier, isDark, isIt)}
        </div>`;

      body.querySelectorAll('[data-ob-bp]').forEach((b) => {
        b.addEventListener('click', () => {
          const on = b.dataset.obBp === '1';
          if (!settings.visibleTools) settings.visibleTools = { ...DEFAULT_SETTINGS.visibleTools };
          settings.visibleTools.breakpoints = on;
          settings.simBreakpointsEnabled = on;
          saveSettings(); applyVisualSettings(); renderOnboardingStep();
        });
      });
      body.querySelectorAll('[data-ob-simview]').forEach((b) => {
        b.addEventListener('click', () => {
          const v = b.dataset.obSimview;
          if (!settings.visibleTools) settings.visibleTools = { ...DEFAULT_SETTINGS.visibleTools };
          if (v === 'vars_only') {
            settings.visibleTools.traceTable = false;
            settings.simDefaultView = 'vars';
          } else {
            settings.visibleTools.traceTable = true;
            settings.simDefaultView = v;
          }
          saveSettings(); applyVisualSettings(); renderOnboardingStep();
        });
      });
      body.querySelectorAll('[data-ob-simspeed]').forEach((b) => {
        b.addEventListener('click', () => {
          settings.simDefaultSpeed = Number(b.dataset.obSimspeed) || 6;
          saveSettings(); applyVisualSettings(); renderOnboardingStep();
        });
      });
    } else if (onboardingStep === 4) {
      // STEP 5: Flowchart Style & Arrows
      if (title) title.textContent = obT('onboarding.s5_title', 'Stile del Flowchart e Frecce');
      if (subtitle) subtitle.textContent = obT('onboarding.s5_sub', '');
      const am = settings.defaultArrowMode || 'auto';
      const ds = settings.diagramStyle || 'classic';
      const stylesList = [
        ['classic', isIt ? 'Classico' : 'Classic'],
        ['modern', isIt ? 'Moderno' : 'Modern'],
        ['minimal', isIt ? 'Minimale' : 'Minimal'],
        ['blueprint', 'Blueprint'],
        ['pastel', isIt ? 'Pastello' : 'Pastel'],
        ['neon', 'Neon'],
      ];
      body.innerHTML = `
        <div class="onboarding-choices">
          <div class="onboarding-choice-label">${obT('onboarding.s5_arrow_lbl', 'Punte delle frecce')}</div>
          <div class="onboarding-opt-row">
            <button type="button" class="onboarding-opt${am === 'auto' ? ' active' : ''}" data-ob-arrow="auto"><strong>${isIt ? 'Auto' : 'Auto'}</strong><span>${isIt ? 'Bivi e cicli' : 'Branches'}</span></button>
            <button type="button" class="onboarding-opt${am === 'all' ? ' active' : ''}" data-ob-arrow="all"><strong>${isIt ? 'Tutte' : 'All'}</strong><span>${isIt ? 'Ogni linea' : 'Every edge'}</span></button>
            <button type="button" class="onboarding-opt${am === 'none' ? ' active' : ''}" data-ob-arrow="none"><strong>${isIt ? 'Nessuna' : 'None'}</strong><span>${isIt ? 'Linee pulite' : 'Clean lines'}</span></button>
          </div>
          <div class="onboarding-choice-label">${obT('onboarding.s5_style_lbl', 'Stile grafico del diagramma')}</div>
          <div class="onboarding-opt-row">
            ${stylesList.map(([k, lbl]) => `<button type="button" class="onboarding-opt${ds === k ? ' active' : ''}" data-ob-dstyle="${k}"><strong>${lbl}</strong></button>`).join('')}
          </div>
        </div>
        <div class="onboarding-preview-box">
          <div class="onboarding-preview-caption">${obT('onboarding.preview_live', 'Anteprima dal vivo')}</div>
          ${buildArrowPreviewSvg(am, isDark, ds)}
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
      body.querySelectorAll('[data-ob-dstyle]').forEach((b) => {
        b.addEventListener('click', () => {
          settings.diagramStyle = b.dataset.obDstyle;
          saveSettings(); applyVisualSettings(); renderOnboardingStep();
        });
      });
    } else {
      // STEP 6: Canvas, Theme, Readability & Minimap
      if (title) title.textContent = obT('onboarding.s6_title', 'Foglio, Tema e Leggibilità');
      if (subtitle) subtitle.textContent = obT('onboarding.s6_sub', '');
      const gs = settings.gridStyle || 'dots';
      const th = settings.theme || 'light';
      const cb = settings.colorblind || 'none';
      const mm = settings.showMinimap !== false;
      const cbOpts = [
        ['none', isIt ? 'Normale' : 'Default'],
        ['high-contrast', isIt ? 'Alto contrasto' : 'High contrast'],
        ['deuteranopia', 'Deuteranopia'],
        ['protanopia', 'Protanopia'],
        ['tritanopia', 'Tritanopia'],
      ];

      body.innerHTML = `
        <div class="onboarding-choices">
          <div class="onboarding-choice-label">${obT('onboarding.s6_grid_lbl', 'Sfondo del foglio')}</div>
          <div class="onboarding-opt-row">
            <button type="button" class="onboarding-opt${gs === 'dots' ? ' active' : ''}" data-ob-grid="dots"><strong>${isIt ? 'Puntini' : 'Dots'}</strong></button>
            <button type="button" class="onboarding-opt${gs === 'squares' ? ' active' : ''}" data-ob-grid="squares"><strong>${isIt ? 'Quadretti' : 'Squares'}</strong></button>
            <button type="button" class="onboarding-opt${gs === 'none' ? ' active' : ''}" data-ob-grid="none"><strong>${isIt ? 'Bianco' : 'Blank'}</strong></button>
          </div>
          <div class="onboarding-choice-label">${obT('onboarding.s6_theme_lbl', 'Tema dell\'app')}</div>
          <div class="onboarding-opt-row">
            <button type="button" class="onboarding-opt${th === 'light' ? ' active' : ''}" data-ob-theme="light"><strong>${isIt ? 'Chiaro' : 'Light'}</strong></button>
            <button type="button" class="onboarding-opt${th === 'dark' ? ' active' : ''}" data-ob-theme="dark"><strong>${isIt ? 'Scuro' : 'Dark'}</strong></button>
            <button type="button" class="onboarding-opt${th === 'system' ? ' active' : ''}" data-ob-theme="system"><strong>${isIt ? 'Sistema' : 'System'}</strong></button>
          </div>
          <div class="onboarding-choice-label">${obT('onboarding.s6_cb_lbl', 'Contrasto e daltonismo')}</div>
          <div class="onboarding-opt-row ob-cb-grid">
            ${cbOpts.map(([k, lbl]) => `<button type="button" class="onboarding-opt ob-opt-compact${cb === k ? ' active' : ''}" data-ob-cb="${k}"><strong>${lbl}</strong></button>`).join('')}
          </div>
          <div class="onboarding-choice-label">${obT('onboarding.s6_minimap_lbl', 'Minimappa di navigazione')}</div>
          <div class="onboarding-opt-row cols-2">
            <button type="button" class="onboarding-opt ob-opt-compact${mm ? ' active' : ''}" data-ob-minimap="1"><strong>${obT('onboarding.s6_minimap_show', 'Visibile')}</strong></button>
            <button type="button" class="onboarding-opt ob-opt-compact${!mm ? ' active' : ''}" data-ob-minimap="0"><strong>${obT('onboarding.s6_minimap_hide', 'Nascosta')}</strong></button>
          </div>
        </div>
        <div class="onboarding-preview-box">
          <div class="onboarding-preview-caption">${obT('onboarding.preview_live', 'Anteprima dal vivo')}</div>
          ${buildCanvasPreviewSvg(gs, th, cb, mm)}
          ${settings.uiLevel === 'teacher' ? `<button type="button" class="tool-btn ob-teacher-cta" id="btn-ob-open-class-final">${obT('onboarding.s1_open_class', 'Apri gestione Classe →')}</button>` : ''}
        </div>`;

      body.querySelector('#btn-ob-open-class-final')?.addEventListener('click', () => {
        closeOnboarding();
        activeCategory = 'school';
        openSettingsModal();
      });

      body.querySelectorAll('[data-ob-grid]').forEach((b) => {
        b.addEventListener('click', () => {
          settings.gridStyle = b.dataset.obGrid;
          if (b.dataset.obGrid !== 'none') settings.lastGridStyle = b.dataset.obGrid;
          saveSettings(); applyVisualSettings(); renderOnboardingStep();
        });
      });
      body.querySelectorAll('[data-ob-theme]').forEach((b) => {
        b.addEventListener('click', () => {
          settings.theme = b.dataset.obTheme;
          saveSettings(); applyVisualSettings(); renderOnboardingStep();
        });
      });
      body.querySelectorAll('[data-ob-cb]').forEach((b) => {
        b.addEventListener('click', () => {
          settings.colorblind = b.dataset.obCb;
          saveSettings(); applyVisualSettings(); renderOnboardingStep();
        });
      });
      body.querySelectorAll('[data-ob-minimap]').forEach((b) => {
        b.addEventListener('click', () => {
          settings.showMinimap = b.dataset.obMinimap === '1';
          saveSettings(); applyVisualSettings(); renderOnboardingStep();
        });
      });
    }
  }

  function closeOnboarding() {
    settings.onboardingDone = true;
    saveSettings();
    document.getElementById('onboarding-modal')?.classList.add('hidden');
    if (onboardingKeyHandler) {
      document.removeEventListener('keydown', onboardingKeyHandler);
      onboardingKeyHandler = null;
    }
  }

  function openOnboarding() {
    const modal = document.getElementById('onboarding-modal');
    if (!modal) return;
    onboardingStep = 0;
    renderOnboardingStep();
    modal.classList.remove('hidden');

    if (onboardingKeyHandler) {
      document.removeEventListener('keydown', onboardingKeyHandler);
    }
    onboardingKeyHandler = (e) => {
      if (modal.classList.contains('hidden')) return;
      const tag = (e.target && e.target.tagName) ? e.target.tagName.toUpperCase() : '';
      const isEditable = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (e.target && e.target.isContentEditable);
      if (e.key === 'Escape') {
        e.preventDefault();
        closeOnboarding();
      } else if (!isEditable && e.key === 'ArrowRight') {
        e.preventDefault();
        if (onboardingStep < ONBOARDING_TOTAL_STEPS - 1) {
          onboardingStep++;
          renderOnboardingStep();
        }
      } else if (!isEditable && e.key === 'ArrowLeft') {
        e.preventDefault();
        if (onboardingStep > 0) {
          onboardingStep--;
          renderOnboardingStep();
        }
      }
    };
    document.addEventListener('keydown', onboardingKeyHandler);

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
        if (onboardingStep < ONBOARDING_TOTAL_STEPS - 1) {
          onboardingStep++;
          renderOnboardingStep();
        } else {
          closeOnboarding();
          if (hooks.showToast) hooks.showToast(obT('onboarding.saved_toast', 'Preferenze salvate! Puoi rifare il questionario dalle Impostazioni.'));
        }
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

  function flowPrompt({ title = 'Inserisci valore', message = '', placeholder = '', defaultValue = '', inputType = 'text', confirmText = 'Conferma', cancelText = 'Annulla' } = {}) {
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
      inp.type = inputType === 'password' ? 'password' : 'text';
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
    openSchoolSettings: () => { activeCategory = 'school'; openSettingsModal(); },
    getSchoolConfig: () => schoolConfig,
    isSchoolBlocked,
    applySchoolPolicy,
    encodeSchoolCode,
    decodeSchoolCode,
    hashPinPBKDF2,
    verifyPinPBKDF2,
    buildZipArchive,
    submitExamToCloud,
    restoreTeacherSession,
    ensureFirebaseAuth,
    fbUrl,
    renderQrSvg: (text, size = 160) => (QR && QR.toSvg ? QR.toSvg(text, size) : ''),
    openNotesBinder,
    openShareModal,
    openOnboarding,
    applyUiLevelPreset,
    applyRolePreset,
    isToolEnabled,
    isToolBlockedBySchool,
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
