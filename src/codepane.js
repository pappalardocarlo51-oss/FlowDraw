(() => {
  'use strict';

  const A = window.FlowApp;
  const { state, dom, clamp, showToast, guardReadOnly, getNode, serializeDocument, sanitizeFilename, autosave, loadDocumentObject } = A;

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
      ? /\b(ALGORITMO|COSTANTI|VARIABILI|INIZIO|FINE|LEGGI|SCRIVI|SE|ALLORA|ALTRIMENTI|PER|MENTRE|RIPETI|FINCHÉ|ESEGUI|AND|OR|NOT|VERO|FALSO|FUNZIONE|RITORNA)\b/g
      : /\b(int|float|double|char|bool|void|return|if|else|elif|for|while|do|break|continue|const|let|def|import|in|range|True|False|true|false|and|or|not|printf|scanf|fgets|print|input|console|Math|math)\b/g;
    s = s.replace(kwRegex, '<span class="tok-kw">$1</span>');
    return s.replace(/__STR_(\d+)__/g, (_, i) => strings[Number(i)]);
  }

  function scheduleLiveCodeUpdate() {
    if (!dom.codePane || dom.codePane.classList.contains('hidden')) return;
    clearTimeout(liveCodeTimer);
    liveCodeTimer = setTimeout(updateLiveCodePane, 120);
  }

  function syncCodeLineHighlights() {
    if (!dom.codePaneLines || !dom.codePane || dom.codePane.classList.contains('hidden')) return;
    let firstActiveEl = null;
    dom.codePaneLines.querySelectorAll('.code-line').forEach((row) => {
      const nid = row.dataset.nodeId;
      const isSim = Boolean(nid && nid === state.simActiveNodeId);
      const isSel = Boolean(nid && state.selectedNodeIds.has(nid));
      row.classList.toggle('code-line-sim', isSim);
      row.classList.toggle('code-line-selected', !isSim && isSel);
      if (isSim && !firstActiveEl) firstActiveEl = row;
    });
    if (firstActiveEl) firstActiveEl.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }

  function updateLiveCodePane() {
    if (!dom.codePane || dom.codePane.classList.contains('hidden') || !dom.codePaneLines || state.codeMode !== 'auto') return;
    const doc = serializeDocument();
    const decSep = (window.FlowSettings && window.FlowSettings.get().decimalSeparator) || '.';
    const cMainStyle = (window.FlowSettings && window.FlowSettings.get().cMainStyle) || 'simple';
    const res = window.FlowCodegen.generate(doc, activeCodeLang, { decimalSeparator: decSep, cMainStyle });

    if (!res.ok) {
      lastGeneratedCode = '';
      if (dom.codePaneError) {
        dom.codePaneError.innerHTML = '';
        const msgSpan = document.createElement('span');
        msgSpan.textContent = res.error;
        dom.codePaneError.appendChild(msgSpan);
        A.appendSmartErrorFixes?.(dom.codePaneError, res, () => {
          updateLiveCodePane();
          A.scheduleValidationCheck?.();
        });
        dom.codePaneError.classList.remove('hidden');
      }
      dom.codePaneLines.innerHTML = '';
      if (dom.btnCopyCode) dom.btnCopyCode.disabled = true;
      if (dom.btnDownloadCode) dom.btnDownloadCode.disabled = true;
      return;
    }

    lastGeneratedCode = res.code;
    dom.codePaneError?.classList.add('hidden');
    if (dom.btnCopyCode) dom.btnCopyCode.disabled = false;
    if (dom.btnDownloadCode) dom.btnDownloadCode.disabled = false;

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
        row.addEventListener('mouseenter', () => dom.nodesLayer.querySelector(`.node-group[data-node-id="${nid}"]`)?.classList.add('node-code-hover'));
        row.addEventListener('mouseleave', () => dom.nodesLayer.querySelector(`.node-group[data-node-id="${nid}"]`)?.classList.remove('node-code-hover'));
        row.addEventListener('click', () => A.focusAndSelectNode(nid));
      }
      frag.appendChild(row);
    });
    dom.codePaneLines.innerHTML = '';
    dom.codePaneLines.appendChild(frag);
    syncCodeLineHighlights();
  }

  dom.nodesLayer?.addEventListener('pointerover', (e) => {
    if (!dom.codePane || dom.codePane.classList.contains('hidden')) return;
    const ng = e.target.closest ? e.target.closest('.node-group') : null;
    if (!ng) return;
    const nid = ng.dataset.nodeId;
    dom.codePaneLines?.querySelectorAll('.code-line-hover').forEach((el) => el.classList.remove('code-line-hover'));
    dom.codePaneLines?.querySelectorAll(`.code-line[data-node-id="${nid}"]`).forEach((el) => el.classList.add('code-line-hover'));
  });
  dom.nodesLayer?.addEventListener('pointerout', (e) => {
    if (!dom.codePane || dom.codePane.classList.contains('hidden')) return;
    const ng = e.target.closest ? e.target.closest('.node-group') : null;
    if (!ng) return;
    dom.codePaneLines?.querySelectorAll('.code-line-hover').forEach((el) => el.classList.remove('code-line-hover'));
  });

  // --- Practice Editor ("Scrivi tu") ---
  const codeModeSwitch = document.getElementById('code-mode-switch');
  const codePaneSubbar = document.getElementById('code-pane-subbar');
  const codePracticeActions = document.getElementById('code-practice-actions');
  const codeModeChooser = document.getElementById('code-mode-chooser');
  const codeAutoView = document.getElementById('code-auto-view');
  const codePracticeView = document.getElementById('code-practice-view');
  const codePracticeGutter = document.getElementById('code-practice-gutter');
  const codePracticeEditor = document.getElementById('code-practice-editor');
  const codePracticeHighlight = document.getElementById('code-practice-highlight');
  const codeCheckOutput = document.getElementById('code-check-output');
  const btnCheckCode = document.getElementById('btn-check-code');
  const btnRunPracticeCode = document.getElementById('btn-run-practice-code');
  const btnResetSkeleton = document.getElementById('btn-reset-skeleton');
  const practiceConsoleEl = document.getElementById('code-practice-console');
  const practiceConsoleLog = document.getElementById('practice-console-log');
  const practiceConsoleForm = document.getElementById('practice-console-input-form');
  const practiceConsoleLabel = document.getElementById('practice-console-input-label');
  const practiceConsoleInput = document.getElementById('practice-console-input');
  let practiceSimSession = null;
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
    for (let i = 1; i <= count; i++) parts.push(`<div class="gutter-ln${practiceErrorLines.has(i) ? ' err' : ''}">${i}</div>`);
    codePracticeGutter.innerHTML = parts.join('');
    codePracticeGutter.scrollTop = codePracticeEditor.scrollTop;
  }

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
      : new Set(['printf', 'scanf', 'fgets', 'main', 'puts', 'gets', 'getchar', 'putchar', 'sqrt', 'cbrt', 'pow', 'abs', 'fabs', 'sin', 'cos', 'tan', 'log', 'log10', 'exp', 'floor', 'ceil', 'round', 'rand', 'srand', 'time', 'clock', 'strlen', 'strcmp', 'strcpy', 'strcat', 'atoi', 'atof', 'toupper', 'tolower', 'isalpha', 'isdigit']);

    const tokenRe = isPy
      ? /(#[^\n]*|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\b\d+(?:\.\d+)?\b|\b[A-Za-z_][A-Za-z0-9_]*\b)/g
      : /(\/\/[^\n]*|\/\*[\s\S]*?\*\/|^\s*#[A-Za-z_]+[^\n]*|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\b\d+(?:\.\d+)?\b|\b[A-Za-z_][A-Za-z0-9_]*\b)/gm;

    let out = '', last = 0, m;
    while ((m = tokenRe.exec(code)) !== null) {
      if (m.index > last) out += esc(code.slice(last, m.index));
      const tok = m[0];
      if ((!isPy && (tok.startsWith('//') || tok.startsWith('/*'))) || (isPy && tok.startsWith('#'))) out += `<span class="tok-com">${esc(tok)}</span>`;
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
    return out + '\n';
  }

  function updatePracticeHighlight() {
    if (!codePracticeHighlight || !codePracticeEditor) return;
    const lang = activeCodeLang === 'python' ? 'python' : 'c';
    codePracticeHighlight.innerHTML = highlightPracticeCode(codePracticeEditor.value, lang);
    codePracticeHighlight.scrollTop = codePracticeEditor.scrollTop;
    codePracticeHighlight.scrollLeft = codePracticeEditor.scrollLeft;
  }

  function loadPracticeDraftForLang() {
    if (!codePracticeEditor) return;
    const lang = activeCodeLang === 'python' ? 'python' : 'c';
    if (!state.codeDrafts || typeof state.codeDrafts !== 'object') state.codeDrafts = {};
    if (typeof state.codeDrafts[lang] !== 'string') state.codeDrafts[lang] = getDefaultSkeleton(lang);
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
    if (!dom.codePane || dom.codePane.classList.contains('hidden')) return;
    const noAuto = !!window.FlowSettings?.isSchoolBlocked?.('codegen');
    const noPractice = !!window.FlowSettings?.isSchoolBlocked?.('practice');
    if (noAuto && noPractice) { dom.codePane.classList.add('hidden'); return; }
    if (noAuto && state.codeMode !== 'practice') state.codeMode = 'practice';
    else if (noPractice && state.codeMode !== 'auto') state.codeMode = 'auto';
    else if (!state.codeMode) {
      const defMode = window.FlowSettings?.get?.().defaultCodeMode;
      if (defMode === 'auto' && !noAuto) state.codeMode = 'auto';
      else if (defMode === 'practice' && !noPractice) state.codeMode = 'practice';
    }
    const mode = state.codeMode;

    if (!mode) {
      codeModeSwitch?.classList.add('hidden');
      codePaneSubbar?.classList.add('hidden');
      codeModeChooser?.classList.remove('hidden');
      codeAutoView?.classList.add('hidden');
      codePracticeView?.classList.add('hidden');
      if (dom.btnCopyCode) dom.btnCopyCode.disabled = true;
      if (dom.btnDownloadCode) dom.btnDownloadCode.disabled = true;
      return;
    }

    codeModeChooser?.classList.add('hidden');
    codeModeSwitch?.classList.remove('hidden');
    codePaneSubbar?.classList.remove('hidden');
    codeModeSwitch?.querySelectorAll('.code-mode-btn').forEach((b) => b.classList.toggle('active', b.dataset.mode === mode));

    const isPractice = mode === 'practice';
    codeAutoView?.classList.toggle('hidden', isPractice);
    codePracticeView?.classList.toggle('hidden', !isPractice);
    codePracticeActions?.classList.toggle('hidden', !isPractice);
    dom.codePaneTabs?.querySelectorAll('.auto-only-tab').forEach((t) => t.classList.toggle('hidden', isPractice));

    if (isPractice) {
      if (activeCodeLang !== 'c' && activeCodeLang !== 'python') activeCodeLang = 'c';
      dom.codePaneTabs?.querySelectorAll('.code-tab').forEach((t) => t.classList.toggle('active', t.dataset.lang === activeCodeLang));
      if (dom.btnCopyCode) dom.btnCopyCode.disabled = false;
      if (dom.btnDownloadCode) dom.btnDownloadCode.disabled = false;
      loadPracticeDraftForLang();
    } else {
      updateLiveCodePane();
    }
  }

  function selectCodeMode(mode) { state.codeMode = mode; autosave(); renderCodePaneMode(); }
  document.getElementById('btn-choose-code-auto')?.addEventListener('click', () => selectCodeMode('auto'));
  document.getElementById('btn-choose-code-practice')?.addEventListener('click', () => selectCodeMode('practice'));
  codeModeSwitch?.querySelectorAll('.code-mode-btn').forEach((btn) => btn.addEventListener('click', () => selectCodeMode(btn.dataset.mode)));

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
      const val = ta.value, s = ta.selectionStart, end = ta.selectionEnd;
      const isPy = (typeof getLang === 'function' ? getLang() : 'c') === 'python';

      if (e.key === 'Tab') {
        e.preventDefault();
        if (e.shiftKey || (s !== end && val.slice(s, end).includes('\n'))) {
          const lineStart = val.lastIndexOf('\n', s - 1) + 1;
          const lines = val.slice(lineStart, end).split('\n');
          let firstDelta = 0, totalDelta = 0;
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
          applyEdit(val.slice(0, lineStart) + updated.join('\n') + val.slice(end), Math.max(lineStart, s + firstDelta), Math.max(Math.max(lineStart, s + firstDelta), end + totalDelta));
          return;
        }
        applyEdit(`${val.slice(0, s)}${INDENT}${val.slice(end)}`, s + INDENT.length);
        return;
      }

      if (e.key === 'Enter') {
        e.preventDefault();
        const lineStart = val.lastIndexOf('\n', s - 1) + 1;
        const lineBefore = val.slice(lineStart, s);
        const indent = (lineBefore.match(/^[ \t]*/) || [''])[0];
        const beforeTrim = lineBefore.trim();
        const afterChar = val[end] || '';
        if (!isPy && beforeTrim.endsWith('{') && afterChar === '}') {
          applyEdit(`${val.slice(0, s)}\n${indent}${INDENT}\n${indent}${val.slice(end)}`, s + 1 + indent.length + INDENT.length);
          return;
        }
        let nextIndent = indent;
        if (isPy) {
          if (beforeTrim.endsWith(':')) nextIndent = indent + INDENT;
          else if (/^(return(\s+.*)?|break|continue|pass)$/.test(beforeTrim) && indent.endsWith(INDENT)) nextIndent = indent.slice(0, -INDENT.length);
        } else {
          if (beforeTrim.endsWith('{') || /^(if|else\s+if|for|while|switch)\s*\(.*\)$/.test(beforeTrim) || /^(else|do)$/.test(beforeTrim) || /^(case\b.*|default)\s*:$/.test(beforeTrim)) nextIndent = indent + INDENT;
        }
        applyEdit(`${val.slice(0, s)}\n${nextIndent}${val.slice(end)}`, s + 1 + nextIndent.length);
        return;
      }

      if (!isPy && e.key === '}' && s === end) {
        const lineStart = val.lastIndexOf('\n', s - 1) + 1;
        const lineBefore = val.slice(lineStart, s);
        if (/^[ ]{4,}$/.test(lineBefore)) {
          e.preventDefault();
          const dedented = lineBefore.slice(0, -4);
          applyEdit(val[s] === '}' ? `${val.slice(0, lineStart)}${dedented}${val.slice(s)}` : `${val.slice(0, lineStart)}${dedented}}${val.slice(s)}`, lineStart + dedented.length + 1);
          return;
        }
      }

      if (s === end && CLOSERS.has(e.key) && val[s] === e.key) { e.preventDefault(); ta.selectionStart = ta.selectionEnd = s + 1; return; }
      if (Object.prototype.hasOwnProperty.call(PAIRS, e.key)) {
        const close = PAIRS[e.key];
        if (s !== end) { e.preventDefault(); applyEdit(`${val.slice(0, s)}${e.key}${val.slice(s, end)}${close}${val.slice(end)}`, s + 1, end + 1); return; }
        const prev = val[s - 1] || '', next = val[s] || '';
        const isQuote = e.key === '"' || e.key === "'";
        if ((!next || /[\s)\]},;:]/.test(next)) && (!isQuote || !/[A-Za-z0-9_\\]/.test(prev))) {
          e.preventDefault(); applyEdit(`${val.slice(0, s)}${e.key}${close}${val.slice(end)}`, s + 1); return;
        }
      }
      if (e.key === 'Backspace' && s === end && s > 0) {
        const prev = val[s - 1], next = val[s] || '';
        if (PAIRS[prev] === next) { e.preventDefault(); applyEdit(`${val.slice(0, s - 1)}${val.slice(s + 1)}`, s - 1); return; }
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

  function applyCodeFontSize(px) {
    const size = clamp(Number(px) || 13, 11, 22);
    document.documentElement.style.setProperty('--code-font-size', `${size}px`);
    return size;
  }
  applyCodeFontSize(window.FlowSettings ? window.FlowSettings.get().codeFontSize : 13);
  document.querySelectorAll('[data-code-zoom]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const cur = Number(window.FlowSettings ? window.FlowSettings.get().codeFontSize : 13) || 13;
      const next = applyCodeFontSize(cur + (Number(btn.dataset.codeZoom) || 0));
      window.FlowSettings?.set('codeFontSize', next);
    });
  });

  function attachCodePaneResizer(handleEl, paneEl, storageKey, minW = 260, maxW = 780) {
    if (!handleEl || !paneEl) return;
    try { const saved = Number(localStorage.getItem(storageKey)); if (saved >= minW && saved <= maxW) paneEl.style.width = `${saved}px`; } catch (_) {}
    let resizing = null;
    handleEl.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      e.preventDefault(); e.stopPropagation();
      resizing = { startX: e.clientX, startW: paneEl.getBoundingClientRect().width };
      handleEl.classList.add('dragging'); handleEl.setPointerCapture(e.pointerId);
      document.body.style.cursor = 'col-resize'; document.body.style.userSelect = 'none';
    });
    handleEl.addEventListener('pointermove', (e) => {
      if (!resizing) return;
      const nextW = Math.round(clamp(resizing.startW + (resizing.startX - e.clientX), minW, Math.min(maxW, window.innerWidth - 220)));
      paneEl.style.width = `${nextW}px`;
      A.avoidCodeVarsOverlap?.();
    });
    const endResize = (e) => {
      if (!resizing) return;
      const finalW = Math.round(paneEl.getBoundingClientRect().width);
      resizing = null; handleEl.classList.remove('dragging');
      document.body.style.cursor = ''; document.body.style.userSelect = '';
      try { handleEl.releasePointerCapture(e.pointerId); } catch (_) {}
      try { localStorage.setItem(storageKey, String(finalW)); } catch (_) {}
    };
    handleEl.addEventListener('pointerup', endResize);
    handleEl.addEventListener('pointercancel', endResize);
  }
  attachCodePaneResizer(document.getElementById('code-pane-resize-handle'), dom.codePane, 'flowdraw_code_pane_w_v1');
  attachCodePaneResizer(document.getElementById('present-code-resize-handle'), document.getElementById('present-code-drawer'), 'flowdraw_present_code_w_v1');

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
    if (codePracticeHighlight) { codePracticeHighlight.scrollTop = codePracticeEditor.scrollTop; codePracticeHighlight.scrollLeft = codePracticeEditor.scrollLeft; }
  });
  attachDevCppEditor(codePracticeEditor, () => (activeCodeLang === 'python' ? 'python' : 'c'));
  attachDevCppEditor(dom.importCodeInput, () => (dom.importCodeLang?.value === 'python' ? 'python' : 'c'));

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
    const showStyleWarnings = window.FlowSettings ? window.FlowSettings.get().checkerShowStyleWarnings !== false : true;
    const res = window.FlowChecker.check(codePracticeEditor.value, lang, serializeDocument(), { decimalSeparator: decSep });
    const visibleDiags = showStyleWarnings
      ? res.diagnostics
      : res.diagnostics.filter((d) => d.category !== 'style');
    practiceErrorLines = new Set(visibleDiags.filter((d) => d.severity === 'error').map((d) => d.line));
    updatePracticeGutter();
    codeCheckOutput.innerHTML = '';
    codeCheckOutput.classList.remove('hidden');

    if (res.ok && visibleDiags.length === 0) {
      const passedTxt = res.testsTotal ? ` (${res.testsPassed}/${res.testsTotal} test)` : '';
      codeCheckOutput.innerHTML = `<div class="check-ok">✓ Corretto${passedTxt}</div>`;
      return;
    }
    if (res.ok) {
      const okBar = document.createElement('div');
      okBar.className = 'check-ok';
      okBar.textContent = res.testsTotal ? `✓ Corretto (${res.testsPassed}/${res.testsTotal} test)` : '✓ Corretto';
      codeCheckOutput.appendChild(okBar);
    }
    visibleDiags.forEach((d) => {
      const row = document.createElement('button');
      row.type = 'button';
      row.className = `check-row ${d.severity}`;
      row.innerHTML = `<span class="check-ln">Riga ${d.line}:</span><span class="check-msg"></span>`;
      row.querySelector('.check-msg').textContent = d.message;
      row.addEventListener('click', () => {
        jumpToPracticeLine(d.line);
        if (d.nodeId && getNode(d.nodeId)) A.focusAndSelectNode(d.nodeId);
      });
      codeCheckOutput.appendChild(row);
    });
  });

  // --- Interactive "Esegui" Runner for Practice Code (C / Python) ---
  function renderPracticeConsoleState(st) {
    if (!practiceConsoleEl || !practiceConsoleLog) return;
    practiceConsoleEl.classList.remove('hidden');
    practiceConsoleLog.innerHTML = '';
    for (const entry of st.consoleLog || []) {
      const line = document.createElement('div');
      line.className = `practice-log-line ${entry.kind}`;
      line.textContent = entry.text;
      practiceConsoleLog.appendChild(line);
    }
    practiceConsoleLog.scrollTop = practiceConsoleLog.scrollHeight;
    if (st.status === 'waiting-input' && st.pendingInput) {
      if (practiceConsoleLabel) practiceConsoleLabel.textContent = `${st.pendingInput.prompt || st.pendingInput.target}:`;
      practiceConsoleForm?.classList.remove('hidden');
      if (practiceConsoleInput) { practiceConsoleInput.value = ''; practiceConsoleInput.focus(); }
    } else {
      practiceConsoleForm?.classList.add('hidden');
    }
  }

  function advancePracticeSim() {
    if (!practiceSimSession) return;
    let st = practiceSimSession.getState();
    let guard = 0;
    while (st.status !== 'waiting-input' && st.status !== 'finished' && st.status !== 'error' && guard++ < 4000) {
      st = practiceSimSession.step();
    }
    renderPracticeConsoleState(st);
  }

  function runPracticeCode(customInputs = null) {
    if (!codePracticeEditor || !window.FlowCodegen || !window.FlowSimulator) return null;
    const lang = activeCodeLang === 'python' ? 'python' : 'c';
    const src = codePracticeEditor.value || '';
    const imp = window.FlowCodegen.importFromCode(src, lang, 'Esecuzione');
    if (!imp.ok) {
      renderPracticeConsoleState({ status: 'error', consoleLog: [{ kind: 'err', text: imp.error || 'Errore di sintassi' }] });
      return { ok: false, error: imp.error };
    }
    const decSep = (window.FlowSettings && window.FlowSettings.get().decimalSeparator) || '.';
    const sess = window.FlowSimulator.createSession(imp.doc, { decimalSeparator: decSep });
    if (!sess.ok) {
      renderPracticeConsoleState({ status: 'error', consoleLog: [{ kind: 'err', text: sess.error || 'Errore avvio' }] });
      return { ok: false, error: sess.error };
    }
    practiceSimSession = sess;
    if (Array.isArray(customInputs)) {
      let idx = 0;
      let st = sess.getState();
      let guard = 0;
      while (st.status !== 'finished' && st.status !== 'error' && guard++ < 4000) {
        if (st.status === 'waiting-input') {
          if (idx >= customInputs.length) break;
          st = sess.submitInput(String(customInputs[idx++]));
        } else {
          st = sess.step();
        }
      }
      renderPracticeConsoleState(st);
      return { ok: st.status === 'finished', state: st };
    }
    advancePracticeSim();
    return { ok: true, state: sess.getState() };
  }

  btnRunPracticeCode?.addEventListener('click', () => {
    if (window.FlowSettings?.isSchoolBlocked?.('practiceRun')) {
      showToast('Esecuzione codice disattivata dalla classe');
      return;
    }
    runPracticeCode();
  });
  document.getElementById('btn-close-practice-console')?.addEventListener('click', () => {
    practiceSimSession = null;
    practiceConsoleEl?.classList.add('hidden');
  });
  practiceConsoleForm?.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!practiceSimSession || !practiceConsoleInput) return;
    const st = practiceSimSession.submitInput(practiceConsoleInput.value);
    if (st.inputError) {
      showToast(st.inputError);
      return;
    }
    advancePracticeSim();
  });

  function setCodePaneOpen(open) {
    if (!dom.codePane) return;
    if (open && window.FlowSettings?.isSchoolBlocked?.('codepane')) {
      dom.codePane.classList.add('hidden');
      showToast('Pannello codice disattivato dalla classe');
      return;
    }
    dom.codePane.classList.toggle('hidden', !open);
    dom.btnCodegen?.classList.toggle('active', open);
    if (open) renderCodePaneMode();
  }

  dom.btnCodegen?.addEventListener('click', () => setCodePaneOpen(dom.codePane?.classList.contains('hidden')));
  dom.btnCloseCodePane?.addEventListener('click', () => setCodePaneOpen(false));
  dom.codePaneTabs?.querySelectorAll('.code-tab').forEach((tab) => {
    tab.addEventListener('click', () => {
      activeCodeLang = tab.dataset.lang;
      dom.codePaneTabs.querySelectorAll('.code-tab').forEach((t) => t.classList.toggle('active', t === tab));
      if (state.codeMode === 'practice') loadPracticeDraftForLang();
      else updateLiveCodePane();
    });
  });

  function getActiveCodeText() {
    if (state.codeMode === 'practice' && codePracticeEditor) return codePracticeEditor.value;
    return lastGeneratedCode;
  }

  dom.btnCopyCode?.addEventListener('click', async () => {
    const txt = getActiveCodeText();
    if (!txt) return;
    try { await navigator.clipboard.writeText(txt); } catch (_) {}
    showToast('Copiato');
  });

  window.__onFileSaved = (fullPath, folderPath) => {
    const shortPath = fullPath.length > 52 ? `...${fullPath.slice(-49)}` : fullPath;
    showToast(`Salvato in: ${shortPath}`, {
      label: 'Apri cartella',
      onClick: () => window.ipc?.postMessage?.(JSON.stringify({ cmd: 'open_folder', path: folderPath })),
    });
  };

  dom.btnDownloadCode?.addEventListener('click', () => {
    const txt = getActiveCodeText();
    if (!txt) return;
    const ext = { c: 'c', python: 'py', pseudocode: 'txt', javascript: 'js' }[activeCodeLang] || 'txt';
    const fname = `${sanitizeFilename(state.title)}.${ext}`;
    if (window.ipc && typeof window.ipc.postMessage === 'function') {
      window.ipc.postMessage(JSON.stringify({ cmd: 'save_project_file', project: state.title || 'Progetto', subfolder: 'codice', filename: fname, content: txt }));
      return;
    }
    const url = URL.createObjectURL(new Blob([txt], { type: 'text/plain;charset=utf-8' }));
    const a = document.createElement('a'); a.href = url; a.download = fname;
    document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
    showToast(`Scaricato nella cartella Download: ${fname}`);
  });

  // --- Import Code Modal ---
  const SAMPLE_C_CODE = `#include <stdio.h>\n\nint main(void) {\n    int n, i, somma = 0, x;\n    scanf("%d", &n);\n    for (i = 0; i < n; i++) {\n        scanf("%d", &x);\n        if (x > 0) {\n            somma = somma + x;\n        }\n    }\n    printf("Somma positivi: %d\\n", somma);\n    return 0;\n}`;
  const SAMPLE_PY_CODE = `n = int(input())\nsomma = 0\nfor i in range(n):\n    x = int(input())\n    if x % 2 == 0:\n        somma = somma + x\nprint("Somma pari:", somma)`;

  function openImportCodeModal() {
    if (!dom.importCodeModal) return;
    if (window.FlowSettings?.isSchoolBlocked?.('import')) { showToast('Importazione codice disattivata dalla Modalità Scuola'); return; }
    if (guardReadOnly()) return;
    A.showEditorView?.();
    dom.importCodeError?.classList.add('hidden');
    dom.importCodeModal.classList.remove('hidden');
    setTimeout(() => dom.importCodeInput?.focus(), 0);
  }

  dom.btnImportCode?.addEventListener('click', openImportCodeModal);
  dom.btnCloseImportCode?.addEventListener('click', () => dom.importCodeModal?.classList.add('hidden'));
  dom.importCodeModal?.addEventListener('click', (e) => { if (e.target === dom.importCodeModal) dom.importCodeModal.classList.add('hidden'); });
  document.getElementById('btn-sample-c')?.addEventListener('click', () => { if (dom.importCodeInput) dom.importCodeInput.value = SAMPLE_C_CODE; if (dom.importCodeLang) dom.importCodeLang.value = 'c'; });
  document.getElementById('btn-sample-py')?.addEventListener('click', () => { if (dom.importCodeInput) dom.importCodeInput.value = SAMPLE_PY_CODE; if (dom.importCodeLang) dom.importCodeLang.value = 'python'; });

  dom.btnRunImportCode?.addEventListener('click', () => {
    if (window.FlowSettings?.isSchoolBlocked?.('import') || guardReadOnly()) return;
    const res = window.FlowCodegen.importFromCode(dom.importCodeInput?.value || '', dom.importCodeLang?.value || 'auto', 'Flowchart da codice');
    if (!res.ok) {
      if (dom.importCodeError) { dom.importCodeError.textContent = res.error; dom.importCodeError.classList.remove('hidden'); }
      return;
    }
    dom.importCodeModal?.classList.add('hidden');
    A.stopSimulator?.(true);
    loadDocumentObject(res.doc, true);
    state.codeMode = 'auto';
    state.nodes.forEach((n) => A.autoResizeNodeForText(n));
    activeCodeLang = res.lang === 'python' ? 'python' : (res.lang === 'javascript' ? 'javascript' : 'c');
    dom.codePaneTabs?.querySelectorAll('.code-tab').forEach((t) => t.classList.toggle('active', t.dataset.lang === activeCodeLang));
    setCodePaneOpen(true);
    A.autoLayoutFlowchart();
    requestAnimationFrame(() => A.zoomToFit());
    showToast(`Codice ${res.lang.toUpperCase()} convertito in flowchart!`);
  });

  function setActiveCodeLang(lang) {
    activeCodeLang = lang;
    dom.codePaneTabs?.querySelectorAll('.code-tab').forEach((t) => t.classList.toggle('active', t.dataset.lang === activeCodeLang));
  }

  Object.assign(A, {
    scheduleLiveCodeUpdate,
    syncCodeLineHighlights,
    updateLiveCodePane,
    renderCodePaneMode,
    setCodePaneOpen,
    openImportCodeModal,
    setActiveCodeLang,
    getActiveCodeLang: () => activeCodeLang,
    getActiveCodeText,
    runPracticeCode,
  });
})();
