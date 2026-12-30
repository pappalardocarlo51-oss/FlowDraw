(() => {
  'use strict';

  const SETTINGS_KEY = 'flowdraw_settings_v1';
  const APP_VERSION = '1.9.0';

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
      !!cfg.disablePresent, !!cfg.trackFocusLoss, cfg.pinHash || '', cfg.focusLosses || 0,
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

  function encodeSchoolCode(cfg) {
    const flags = packSchoolFlags(cfg);
    const cleanName = String(cfg.name || 'Classe').trim().replace(/\s+/g, ' ').slice(0, 24);
    const nameToken = cleanName.replace(/[^A-Za-z0-9À-ÿ ]/g, '').trim().replace(/\s+/g, '_') || 'Classe';
    const pinHex = cfg.pinHash && cfg.pinHash.startsWith('h') ? parseInt(cfg.pinHash.slice(1), 16) : 0;
    const crc16 = computeSchoolCrc16(flags, pinHex, nameToken);
    if (!pinHex) {
      // 6 chars = 30 bits: 14-bit flags + 16-bit CRC-16/CCITT
      const packed = (BigInt(flags & 0x3FFF) << 16n) | BigInt(crc16);
      const raw = encodeBase32Fixed(packed, 6);
      return `${nameToken}-${raw.slice(0, 3)}-${raw.slice(3)}`;
    }
    // 10 chars = 50 bits: 14-bit flags + 20-bit salted PIN + 16-bit CRC-16/CCITT
    const packed = (BigInt(flags & 0x3FFF) << 36n) | (BigInt(pinHex & 0xFFFFF) << 16n) | BigInt(crc16);
    const raw = encodeBase32Fixed(packed, 10);
    return `${nameToken}-${raw.slice(0, 5)}-${raw.slice(5)}`;
  }

  function decodeSchoolCode(code) {
    const clean = String(code || '').trim();
    if (!clean) return null;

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
          return normalizeSchoolConfig({
            active: true,
            name: nameToken.replace(/_/g, ' '),
            ...unpackSchoolFlags(flags),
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

  async function publishCloudSchoolCode(offlineCode) {
    for (let attempt = 0; attempt < 3; attempt++) {
      const id = randomShortCloudId();
      try {
        const res = await fetch(`${FIREBASE_RTDB_URL}/flowdraw_classes/${id}.json`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ code: offlineCode, ts: Date.now() }),
        });
        if (res.ok) return id;
      } catch (_) {
        return null;
      }
    }
    return null;
  }

  async function fetchCloudSchoolCode(shortId) {
    const id = String(shortId || '').trim().toUpperCase().replace(/[\s-]+/g, '');
    if (!/^[2-9A-HJ-NP-Z]{5}$/.test(id)) return null;
    try {
      const res = await fetch(`${FIREBASE_RTDB_URL}/flowdraw_classes/${id}.json`, { cache: 'no-store' });
      if (!res.ok) return null;
      const data = await res.json();
      const codeStr = data && typeof data.code === 'string' ? data.code : null;
      return codeStr ? decodeSchoolCode(codeStr) : null;
    } catch (_) {
      return null;
    }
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
    return false;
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
      if (impSel.selectedOptions[0]?.hidden) impSel.value = 'auto';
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
      const payload = {
        name: studentName.slice(0, 60),
        joinedAt: Date.now(),
        focusLosses: Math.max(0, Number(focusLosses) || 0),
      };
      if (exitReq) payload.exitReq = exitReq;
      const res = await fetch(`${FIREBASE_RTDB_URL}/flowdraw_classes/${classCode}/students/${studentId}.json`, {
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
      const res = await fetch(`${FIREBASE_RTDB_URL}/flowdraw_classes/${classCode}/students/${studentId}.json`, {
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
      const res = await fetch(`${FIREBASE_RTDB_URL}/flowdraw_classes/${classCode}/students/${studentId}/exitReq.json`, { cache: 'no-store' });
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
      const res = await fetch(`${FIREBASE_RTDB_URL}/flowdraw_classes/${classCode}/students.json`, { cache: 'no-store' });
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
            const h = hashPinSimple(entered);
            if (h !== schoolConfig.pinHash) {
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
            verifiedPinHash = h;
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
      pin: '',
    };

    const presetRow = document.createElement('div');
    presetRow.className = 'school-presets';
    const presets = [
      { label: isIt ? 'Solo Flowchart' : 'Flowchart only', apply: () => { draft.allowedLangs = ['pseudocode']; draft.disableCodegen = true; draft.disablePractice = true; draft.disableImportCode = true; draft.disableCollab = false; draft.disableTemplates = false; draft.disableAutoFix = false; draft.disableSimulator = false; draft.disableShare = false; draft.disablePresent = false; draft.trackFocusLoss = false; } },
      { label: isIt ? 'Verifica Blindata' : 'Locked Exam', apply: () => { draft.allowedLangs = ['c']; draft.disableCodegen = true; draft.disablePractice = true; draft.disableImportCode = true; draft.disableCollab = true; draft.disableTemplates = true; draft.disableAutoFix = true; draft.disableSimulator = false; draft.disableShare = true; draft.disablePresent = true; draft.trackFocusLoss = true; } },
      { label: isIt ? 'Scrivi Codice Tu' : 'Write Code Only', apply: () => { draft.allowedLangs = ['c', 'python']; draft.disableCodegen = true; draft.disablePractice = false; draft.disableImportCode = true; draft.disableCollab = true; draft.disableTemplates = true; draft.disableAutoFix = true; draft.disableSimulator = false; draft.disableShare = true; draft.disablePresent = false; draft.trackFocusLoss = false; } },
      { label: isIt ? 'Solo C' : 'C Only', apply: () => { draft.allowedLangs = ['c']; draft.disableCodegen = false; draft.disablePractice = false; draft.disableImportCode = false; draft.disableCollab = false; draft.disableTemplates = false; draft.disableAutoFix = false; draft.disableSimulator = false; draft.disableShare = false; draft.disablePresent = false; draft.trackFocusLoss = false; } },
      { label: isIt ? 'Solo Python' : 'Python Only', apply: () => { draft.allowedLangs = ['python']; draft.disableCodegen = false; draft.disablePractice = false; draft.disableImportCode = false; draft.disableCollab = false; draft.disableTemplates = false; draft.disableAutoFix = false; draft.disableSimulator = false; draft.disableShare = false; draft.disablePresent = false; draft.trackFocusLoss = false; } },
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
      pinHash: draft.pin ? hashPinSimple(draft.pin) : '',
    }, false);

    const actionsRow = document.createElement('div');
    actionsRow.className = 'school-actions-row';

    const createClassBtn = makeButton(isIt ? 'Crea classe' : 'Create class', async () => {
      const cfg = buildFinalCfg();
      const offlineCode = encodeSchoolCode(cfg);
      createClassBtn.disabled = true;
      createClassBtn.textContent = isIt ? 'Creazione classe…' : 'Creating class…';
      const cloudId = await publishCloudSchoolCode(offlineCode);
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
    teacherCard.appendChild(actionsRow);
    wrap.appendChild(teacherCard);

    return wrap;
  }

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
              <strong>int main() — Semplice</strong>
              <span>Senza void, identico a come si usa a scuola su Dev-C++.</span>
            </button>
            <button type="button" class="onboarding-opt${cStyle === 'void' ? ' active' : ''}" data-ob-cstyle="void">
              <strong>int main(void) — Completo</strong>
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
      if (subtitle) subtitle.textContent = 'Scegli se richiamarle con un simbolo come @max oppure scriverle in modo classico.';
      const vt = settings.varTriggerChar || '@';
      const ioPreview = vt === 'none'
        ? `"Somma:", somma, "Media:", media`
        : `Somma: ${vt}somma  Media: ${vt}media`;
      body.innerHTML = `
        <div class="onboarding-choices">
          <div class="onboarding-opt-group">
            <button type="button" class="onboarding-opt${vt === '@' ? ' active' : ''}" data-ob-vartrig="@">
              <strong>Con chiocciola @</strong>
              <span>Scrivi Risultato: @max con autocompletamento automatico.</span>
            </button>
            <button type="button" class="onboarding-opt${vt === 'none' ? ' active' : ''}" data-ob-vartrig="none">
              <strong>Classico</strong>
              <span>Scrivi "Somma:", somma senza simboli speciali.</span>
            </button>
          </div>
          <div class="onboarding-choice-label">Altri simboli disponibili</div>
          <div class="onboarding-opt-row">
            <button type="button" class="onboarding-opt${vt === '$' ? ' active' : ''}" data-ob-vartrig="$"><strong>$</strong><span>$max</span></button>
            <button type="button" class="onboarding-opt${vt === '/' ? ' active' : ''}" data-ob-vartrig="/"><strong>/</strong><span>/max</span></button>
            <button type="button" class="onboarding-opt${vt === '#' ? ' active' : ''}" data-ob-vartrig="#"><strong>#</strong><span>#max</span></button>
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
              <strong>Automatiche</strong>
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
