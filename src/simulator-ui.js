(() => {
  'use strict';

  const A = window.FlowApp;
  const { state, dom, showToast, guardReadOnly, getNode, pushHistory, serializeDocument } = A;

  const simPanel = document.getElementById('sim-panel');
  const simStatusBadge = document.getElementById('sim-status-badge');
  const simStepsLabel = document.getElementById('sim-steps-label');
  const simBtnPlay = document.getElementById('sim-btn-play');
  const simBtnPause = document.getElementById('sim-btn-pause');
  const simBtnStepBack = document.getElementById('sim-btn-step-back');
  const simBtnStep = document.getElementById('sim-btn-step');
  const simBtnContinueBp = document.getElementById('sim-btn-continue-bp');
  const simBtnReset = document.getElementById('sim-btn-reset');
  const simSpeed = document.getElementById('sim-speed');
  const simErrorBar = document.getElementById('sim-error-bar');
  const simInputBar = document.getElementById('sim-input-bar');
  const simInputLabel = document.getElementById('sim-input-label');
  const simInputField = document.getElementById('sim-input-field');
  const simConsole = document.getElementById('sim-console');
  const simWatch = document.getElementById('sim-watch');
  const simTraceWrap = document.getElementById('sim-trace-wrap');
  const simTabVars = document.getElementById('sim-tab-vars');
  const simTabTrace = document.getElementById('sim-tab-trace');
  const simTraceActions = document.getElementById('sim-trace-actions');
  const btnTraceCsv = document.getElementById('btn-trace-csv');
  const btnTracePng = document.getElementById('btn-trace-png');
  const btnCloseSim = document.getElementById('btn-close-sim');

  let simSession = null;
  let simTimer = null;
  let simAutoRunning = false;
  let simFlashTimer = null;
  let lastSimLog = [];
  let activeSimTab = 'vars'; // 'vars' | 'trace'

  function getSimDelayMs() {
    return Math.round(1220 - (Number(simSpeed?.value || 6)) * 116);
  }

  function clearSimTimer() {
    if (simTimer) { clearTimeout(simTimer); simTimer = null; }
  }

  function panToNodeIfOffscreen(nodeId) {
    const n = getNode(nodeId);
    if (!n) return;
    const rect = dom.svg.getBoundingClientRect();
    const sx1 = n.x * state.zoom + state.panX, sy1 = n.y * state.zoom + state.panY;
    const sx2 = (n.x + n.width) * state.zoom + state.panX, sy2 = (n.y + n.height) * state.zoom + state.panY;
    const margin = 70;
    const simOverlapBottom = (simPanel && !simPanel.classList.contains('hidden')) ? 260 : 80;
    if (sx1 < margin || sx2 > rect.width - margin || sy1 < margin || sy2 > rect.height - simOverlapBottom) {
      state.panX = rect.width / 2 - (n.x + n.width / 2) * state.zoom;
      state.panY = (rect.height - simOverlapBottom) / 2 - (n.y + n.height / 2) * state.zoom;
      A.updateViewportTransform();
    }
  }

  function renderSimUI(st) {
    if (!simPanel) return;
    lastSimLog = Array.isArray(st.consoleLog) ? st.consoleLog.slice() : [];
    const badgeMap = {
      ready: ['Pronto', 'ready'],
      running: ['In esecuzione', 'running'],
      'waiting-input': ['Attesa Input', 'waiting'],
      finished: ['Terminato', 'finished'],
      error: ['Errore', 'error'],
    };
    const [lbl, cls] = badgeMap[st.status] || ['Pronto', 'ready'];
    if (simStatusBadge) { simStatusBadge.textContent = lbl; simStatusBadge.className = `sim-badge ${cls}`; }
    if (simStepsLabel) simStepsLabel.textContent = `${st.stepsExecuted} ${st.stepsExecuted === 1 ? 'passo' : 'passi'}`;

    const doneOrErr = st.status === 'finished' || st.status === 'error';
    if (simBtnPlay) simBtnPlay.disabled = simAutoRunning || doneOrErr || st.status === 'waiting-input';
    if (simBtnPause) simBtnPause.disabled = !simAutoRunning;
    if (simBtnStep) simBtnStep.disabled = simAutoRunning || doneOrErr || st.status === 'waiting-input';
    const bpEnabled = window.FlowSettings?.isToolEnabled ? window.FlowSettings.isToolEnabled('breakpoints') : true;
    const stepBackEnabled = window.FlowSettings?.isToolEnabled ? window.FlowSettings.isToolEnabled('stepBack') : true;
    const traceEnabled = window.FlowSettings?.isToolEnabled ? window.FlowSettings.isToolEnabled('traceTable') : true;
    if (simBtnStepBack) {
      simBtnStepBack.classList.toggle('hidden', !stepBackEnabled);
      simBtnStepBack.disabled = !stepBackEnabled || simAutoRunning || !st.canStepBack;
    }
    if (simBtnContinueBp) {
      simBtnContinueBp.classList.toggle('hidden', !bpEnabled);
      simBtnContinueBp.disabled = !bpEnabled || simAutoRunning || doneOrErr || st.status === 'waiting-input';
    }
    if (simTabTrace) simTabTrace.classList.toggle('hidden', !traceEnabled);
    if (!traceEnabled && activeSimTab === 'trace') setSimSubTab('vars');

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
        if (simInputLabel) simInputLabel.textContent = `Inserisci ${st.pendingInput.target}:`;
        if (simInputField && document.activeElement !== simInputField) {
          simInputField.value = '';
          setTimeout(() => simInputField.focus(), 0);
        }
      } else {
        simInputBar.classList.add('hidden');
      }
    }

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
          if (item.isConst) { const cTag = document.createElement('span'); cTag.className = 'watch-type'; cTag.textContent = ' cost.'; tdN.appendChild(cTag); }
          const tdT = document.createElement('td');
          tdT.className = 'watch-type';
          tdT.textContent = item.isArray ? `${item.type}[]` : item.type;
          const tdV = document.createElement('td');
          tdV.className = 'watch-val';
          if (item.isArray && item.initialized && typeof item.value === 'string' && item.value.trim().startsWith('[')) {
            const rawStr = item.value.trim();
            if (rawStr.startsWith('[[')) {
              const grid = document.createElement('div');
              grid.className = 'watch-mat-grid';
              const rowMatches = rawStr.slice(1, -1).match(/\[[^\]]*\]/g) || [];
              const acc = st.activeArrayAccess && st.activeArrayAccess.name === item.name ? st.activeArrayAccess : null;
              rowMatches.slice(0, 8).forEach((rStr, rIdx) => {
                const rowEl = document.createElement('div');
                rowEl.className = 'watch-mat-row';
                rStr.slice(1, -1).split(',').map((s) => s.trim()).filter((s) => s !== '').slice(0, 8).forEach((val, cIdx) => {
                  const cell = document.createElement('span');
                  const isHit = acc && acc.indices.length >= 2 && acc.indices[0] === rIdx && acc.indices[1] === cIdx;
                  cell.className = `watch-mat-cell${isHit ? ` active-${acc.mode}` : ''}`;
                  cell.textContent = val;
                  cell.title = `${item.name}[${rIdx}][${cIdx}]`;
                  rowEl.appendChild(cell);
                });
                grid.appendChild(rowEl);
              });
              tdV.appendChild(grid);
            } else {
              const strip = document.createElement('div');
              strip.className = 'watch-arr-strip';
              const cells = rawStr.slice(1, -1).split(',').map((s) => s.trim()).filter((s) => s !== '');
              const acc = st.activeArrayAccess && st.activeArrayAccess.name === item.name ? st.activeArrayAccess : null;
              cells.slice(0, 16).forEach((val, idx) => {
                const cell = document.createElement('span');
                const isHit = acc && acc.indices.length >= 1 && acc.indices[0] === idx;
                cell.className = `watch-arr-cell${isHit ? ` active-${acc.mode}` : ''}`;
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
          tr.appendChild(tdN); tr.appendChild(tdT); tr.appendChild(tdV);
          tb.appendChild(tr);
        }
        tbl.appendChild(tb);
        simWatch.appendChild(tbl);
      }
    }

    if (simTraceWrap) {
      simTraceWrap.innerHTML = '';
      const rows = st.traceRows || [];
      if (rows.length === 0) {
        const empty = document.createElement('div');
        empty.className = 'sim-log-sys';
        empty.textContent = 'Nessun passo registrato.';
        simTraceWrap.appendChild(empty);
      } else {
        const varNames = (st.watch || []).map((w) => w.name);
        const tbl = document.createElement('table');
        tbl.className = 'sim-trace-table';
        const thead = document.createElement('thead');
        const htr = document.createElement('tr');
        ['#', 'Blocco', 'Cond.', ...varNames].forEach((h) => {
          const th = document.createElement('th');
          th.textContent = h;
          htr.appendChild(th);
        });
        thead.appendChild(htr);
        tbl.appendChild(thead);
        const tb = document.createElement('tbody');
        for (const r of rows) {
          const tr = document.createElement('tr');
          const tdS = document.createElement('td'); tdS.textContent = String(r.step); tr.appendChild(tdS);
          const tdB = document.createElement('td'); tdB.textContent = r.blockText || '—'; tr.appendChild(tdB);
          const tdC = document.createElement('td'); tdC.textContent = r.condResult || '—'; tr.appendChild(tdC);
          const chSet = new Set(r.changedVars || []);
          for (const vn of varNames) {
            const td = document.createElement('td');
            td.textContent = r.vars[vn] ?? '—';
            if (chSet.has(vn)) td.className = 'trace-cell-changed';
            tr.appendChild(td);
          }
          tb.appendChild(tr);
        }
        tbl.appendChild(tb);
        simTraceWrap.appendChild(tbl);
        simTraceWrap.scrollTop = simTraceWrap.scrollHeight;
      }
    }

    state.simActiveNodeId = st.status === 'finished' ? st.lastNodeId : (st.currentNodeId || st.lastNodeId);
    if (st.lastBranchResult) {
      state.simFlashNodeId = st.lastBranchResult.nodeId;
      state.simFlashType = st.lastBranchResult.result ? 'true' : 'false';
      clearTimeout(simFlashTimer);
      simFlashTimer = setTimeout(() => { state.simFlashNodeId = null; state.simFlashType = null; A.renderNodes(); }, 450);
    }
    A.renderNodes();
    A.syncCodeLineHighlights?.();
    if (state.simActiveNodeId) panToNodeIfOffscreen(state.simActiveNodeId);
  }

  function inferVariableSpec(varName) {
    const escaped = varName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const reIdx = new RegExp(`\\b${escaped}\\s*\\[`, 'i');
    const reAssignStr = new RegExp(`\\b${escaped}\\s*(?:=|←)\\s*["']`, 'i');
    const reAssignBool = new RegExp(`\\b${escaped}\\s*(?:=|←)\\s*(?:true|false|vero|falso)\\b`, 'i');
    const reAssignFloat = new RegExp(`\\b${escaped}\\s*(?:=|←)\\s*[^;\\n]*(?:\\d+\\.\\d+|\\/)`, 'i');
    const reIdent = new RegExp(`\\b${escaped}\\b`, 'i');
    let isArray = false, tipo = 'int', inInput = false, inOutput = false;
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
    if (tipo === 'int' && /^(media|avg|perc|percent|prezzo|totale_euro|area|raggio|pi|peso|altezza|temp)/i.test(varName)) tipo = 'float';
    return { nome: isArray ? `${varName}[10]` : varName, tipo, vc: 'V', iol: inInput && inOutput ? 'I/O' : (inInput ? 'I' : (inOutput ? 'O' : 'L')) };
  }

  function appendSmartErrorFixes(container, res, onAfterFix) {
    if (!container || !res || !res.error) return;
    if (window.FlowSettings?.isSchoolBlocked?.('autofix')) {
      if (res.nodeId && getNode(res.nodeId)) {
        const b = document.createElement('button');
        b.type = 'button'; b.className = 'error-fix-btn secondary'; b.textContent = 'Vai al blocco';
        b.addEventListener('click', () => A.focusAndSelectNode(res.nodeId));
        container.appendChild(b);
      }
      return;
    }
    const err = String(res.error);
    const wrap = document.createElement('span');
    wrap.className = 'error-fix-actions';
    const addBtn = (label, fn, secondary = false) => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = `error-fix-btn${secondary ? ' secondary' : ''}`; b.textContent = label;
      b.addEventListener('click', () => { if (!secondary && guardReadOnly()) return; fn(); });
      wrap.appendChild(b);
    };
    const flowNodes = () => state.nodes.filter((n) => !['vartable', 'note', 'prompt', 'junction'].includes(n.type));
    const connectIfMissing = (fromId, toId) => {
      if (!fromId || !toId || fromId === toId || state.edges.some((e) => e.from === fromId && e.to === toId)) return;
      state.edges.push(A.createEdgeData(fromId, 'bottom', toId, 'top'));
    };

    const undeclMatch = err.match(/Variabile\s+"([^"]+)"\s+non dichiarata/i);
    if (undeclMatch) {
      const varName = undeclMatch[1], spec = inferVariableSpec(varName);
      addBtn(`+ Dichiara "${spec.nome}" (${spec.tipo})`, () => {
        let vt = state.nodes.find((n) => n.type === 'vartable') || A.addNode('vartable', 120, 140);
        if (vt) {
          if (!Array.isArray(vt.rows)) vt.rows = [];
          const hasVar = vt.rows.some((r) => String(r.nome || r.name || '').trim().replace(/\[.*\]$/, '').toLowerCase() === varName.toLowerCase());
          if (!hasVar) {
            const emptyRow = vt.rows.find((r) => !String(r.nome || r.name || '').trim());
            if (emptyRow) Object.assign(emptyRow, spec);
            else vt.rows.push(spec);
          }
          pushHistory(); A.render();
          showToast(`Variabile "${spec.nome}" (${spec.tipo}) aggiunta`);
          if (onAfterFix) onAfterFix();
        }
      });
    } else if (/manca.*FINE|nessun.*FINE|blocco\s+FINE/i.test(err)) {
      addBtn('+ Aggiungi e collega FINE', () => {
        const nodes = flowNodes();
        const lowest = nodes.reduce((best, n) => (!best || (n.y + n.height) > (best.y + best.height) ? n : best), null);
        const fineNode = A.addNode('oval', lowest ? lowest.x + lowest.width / 2 : 460, lowest ? lowest.y + lowest.height + 90 : 460, 'FINE');
        if (fineNode) {
          nodes.filter((n) => n.id !== fineNode.id && !state.edges.some((e) => e.from === n.id)).forEach((leaf) => connectIfMissing(leaf.id, fineNode.id));
          pushHistory(); A.render(); A.zoomToFit(); if (onAfterFix) onAfterFix();
        }
      });
    } else if (/manca.*INIZIO|nessun.*INIZIO|blocco\s+INIZIO/i.test(err)) {
      addBtn('+ Aggiungi e collega INIZIO', () => {
        const nodes = flowNodes();
        const highest = nodes.reduce((best, n) => (!best || n.y < best.y ? n : best), null);
        const startNode = A.addNode('oval', highest ? highest.x + highest.width / 2 : 460, highest ? Math.max(60, highest.y - 90) : 100, 'INIZIO');
        if (startNode) {
          if (highest && highest.id !== startNode.id) connectIfMissing(startNode.id, highest.id);
          pushHistory(); A.render(); A.zoomToFit(); if (onAfterFix) onAfterFix();
        }
      });
    } else if (/Tabella Variabili/i.test(err)) {
      addBtn('+ Crea Tabella Variabili', () => { A.addNode('vartable', 120, 140); if (onAfterFix) onAfterFix(); });
    } else if (/usa\s*==|assegnamento.*condizione/i.test(err) && res.nodeId && getNode(res.nodeId)) {
      addBtn('Correggi in ==', () => {
        const nd = getNode(res.nodeId);
        if (nd) { nd.text = String(nd.text || '').replace(/(?<![=!<>])=(?!=)/g, '=='); pushHistory(); A.render(); showToast('Condizione corretta con =='); if (onAfterFix) onAfterFix(); }
      });
    } else if (/Input.*Output|parallelogramma/i.test(err) && res.nodeId && getNode(res.nodeId)) {
      addBtn("Imposta Input '", () => { const nd = getNode(res.nodeId); if (nd) { A.setNodeIoMode(nd, 'input'); if (onAfterFix) onAfterFix(); } });
      addBtn('Imposta Output °', () => { const nd = getNode(res.nodeId); if (nd) { A.setNodeIoMode(nd, 'output'); if (onAfterFix) onAfterFix(); } }, true);
    } else if (/vuoto/i.test(err) && res.nodeId && getNode(res.nodeId)) {
      addBtn('Scrivi testo', () => { A.focusAndSelectNode(res.nodeId); A.openInlineEditor(res.nodeId); });
    } else if (/non è collegato|nessuna freccia in uscita|non raggiunge FINE/i.test(err) && res.nodeId && getNode(res.nodeId)) {
      const nd = getNode(res.nodeId);
      if (nd.type === 'oval' && /^inizio$/i.test(String(nd.text || '').trim())) {
        addBtn('Collega al primo blocco', () => {
          const next = flowNodes().filter((n) => n.id !== nd.id && n.y >= nd.y).sort((a, b) => a.y - b.y)[0];
          if (next) { connectIfMissing(nd.id, next.id); pushHistory(); A.render(); if (onAfterFix) onAfterFix(); }
          else A.focusAndSelectNode(nd.id);
        });
      } else {
        addBtn('Collega a FINE', () => {
          let fineNode = state.nodes.find((n) => n.type === 'oval' && /^fine$/i.test(String(n.text || '').trim()));
          if (!fineNode) fineNode = A.addNode('oval', nd.x + nd.width / 2, nd.y + nd.height + 90, 'FINE');
          if (fineNode) { connectIfMissing(nd.id, fineNode.id); pushHistory(); A.render(); if (onAfterFix) onAfterFix(); }
        });
      }
    }

    if (res.nodeId && getNode(res.nodeId)) addBtn('Vai al blocco', () => A.focusAndSelectNode(res.nodeId), true);
    if (wrap.childNodes.length > 0) container.appendChild(wrap);
  }

  function initSimSession() {
    clearSimTimer();
    simAutoRunning = false;
    A.closeInlineEditor?.(true);
    const decSep = (window.FlowSettings && window.FlowSettings.get().decimalSeparator) || '.';
    const res = window.FlowSimulator.createSession(serializeDocument(), { decimalSeparator: decSep });
    if (!res.ok) {
      simSession = null;
      state.errorNodeId = res.nodeId || null;
      state.simActiveNodeId = null;
      if (simErrorBar) {
        simErrorBar.innerHTML = '';
        const sp = document.createElement('span'); sp.textContent = res.error;
        simErrorBar.appendChild(sp);
        appendSmartErrorFixes(simErrorBar, res, () => initSimSession());
        simErrorBar.classList.remove('hidden');
      }
      if (simStatusBadge) { simStatusBadge.textContent = 'Errore'; simStatusBadge.className = 'sim-badge error'; }
      if (simBtnPlay) simBtnPlay.disabled = true;
      if (simBtnPause) simBtnPause.disabled = true;
      if (simBtnStep) simBtnStep.disabled = true;
      simInputBar?.classList.add('hidden');
      if (simConsole) {
        simConsole.innerHTML = '';
        const errDiv = document.createElement('div'); errDiv.className = 'sim-log-err'; errDiv.textContent = res.error;
        simConsole.appendChild(errDiv);
      }
      if (simWatch) simWatch.innerHTML = '';
      A.renderNodes();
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
        const bpEnabled = window.FlowSettings?.isToolEnabled ? window.FlowSettings.isToolEnabled('breakpoints') : true;
        if (bpEnabled && st.currentNodeId && state.breakpoints.has(st.currentNodeId)) {
          simAutoRunning = false;
          renderSimUI(st);
          showToast('Pausa al breakpoint');
          return;
        }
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
    if (st.status === 'running') simScheduleNext();
    else if (st.status === 'finished' || st.status === 'error') { simAutoRunning = false; renderSimUI(st); }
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
    renderSimUI(simSession.step());
  }

  function simStepBackAction() {
    if (!simSession || !simSession.canStepBack?.()) return;
    simAutoRunning = false;
    clearSimTimer();
    renderSimUI(simSession.stepBack());
  }

  function simContinueToBreakpoint() {
    if (!simSession || simSession.getState().status === 'finished' || simSession.getState().status === 'error') {
      if (!initSimSession()) return;
    }
    simAutoRunning = false;
    clearSimTimer();
    let st = simSession.step();
    let guard = 0;
    while (st.status === 'running' && guard++ < 4000) {
      if (st.currentNodeId && state.breakpoints.has(st.currentNodeId)) {
        showToast('Fermato al breakpoint');
        break;
      }
      st = simSession.step();
    }
    renderSimUI(st);
    return st;
  }

  function setSimSubTab(tab) {
    activeSimTab = tab === 'trace' ? 'trace' : 'vars';
    simTabVars?.classList.toggle('active', activeSimTab === 'vars');
    simTabTrace?.classList.toggle('active', activeSimTab === 'trace');
    simWatch?.classList.toggle('hidden', activeSimTab !== 'vars');
    simTraceWrap?.classList.toggle('hidden', activeSimTab !== 'trace');
    simTraceActions?.classList.toggle('hidden', activeSimTab !== 'trace');
  }

  function exportTraceTablePNG() {
    if (!simSession) return;
    const st = simSession.getState();
    const rows = st.traceRows || [];
    if (!rows.length) { showToast('Nessun passo nella tabella di traccia'); return; }
    const varNames = (st.watch || []).map((w) => w.name);
    const cols = ['#', 'Blocco', 'Cond.', ...varNames];
    const colW = 110, rowH = 26, pad = 12;
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(420, cols.length * colW + pad * 2);
    canvas.height = (rows.length + 1) * rowH + pad * 2;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.font = 'bold 12px Inter, Segoe UI, sans-serif';
    ctx.fillStyle = '#f1f5f9';
    ctx.fillRect(pad, pad, cols.length * colW, rowH);
    ctx.fillStyle = '#0f172a';
    cols.forEach((c, i) => ctx.fillText(c.slice(0, 14), pad + i * colW + 6, pad + 17));
    ctx.font = '12px Consolas, monospace';
    rows.forEach((r, ri) => {
      const y = pad + (ri + 1) * rowH;
      const chSet = new Set(r.changedVars || []);
      const vals = [String(r.step), r.blockText || '—', r.condResult || '—', ...varNames.map((vn) => r.vars[vn] ?? '—')];
      vals.forEach((v, ci) => {
        if (ci >= 3 && chSet.has(varNames[ci - 3])) {
          ctx.fillStyle = '#fef3c7';
          ctx.fillRect(pad + ci * colW, y, colW, rowH);
        }
        ctx.fillStyle = '#1e293b';
        ctx.fillText(String(v).slice(0, 14), pad + ci * colW + 6, y + 17);
      });
    });
    const url = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    a.download = `${A.sanitizeFilename(state.title)}_traccia.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    showToast('Tabella di traccia esportata in PNG');
  }

  function openSimulator(autoStart = false) {
    if (!simPanel) return;
    if (window.FlowSettings?.isSchoolBlocked?.('simulator')) { showToast('Simulatore disattivato dalla classe'); return; }
    const cfg = window.FlowSettings?.get?.() || {};
    const bpEnabled = window.FlowSettings?.isToolEnabled ? window.FlowSettings.isToolEnabled('breakpoints') : true;
    const traceEnabled = window.FlowSettings?.isToolEnabled ? window.FlowSettings.isToolEnabled('traceTable') : true;
    const stepBackEnabled = window.FlowSettings?.isToolEnabled ? window.FlowSettings.isToolEnabled('stepBack') : true;
    if (simSpeed && cfg.simDefaultSpeed !== undefined) {
      const spd = Math.max(1, Math.min(10, Number(cfg.simDefaultSpeed) || 6));
      simSpeed.value = String(spd);
    }
    if (simBtnContinueBp) simBtnContinueBp.classList.toggle('hidden', !bpEnabled);
    if (simBtnStepBack) simBtnStepBack.classList.toggle('hidden', !stepBackEnabled);
    if (simTabTrace) simTabTrace.classList.toggle('hidden', !traceEnabled);
    setSimSubTab((cfg.simDefaultView === 'trace' && traceEnabled) ? 'trace' : 'vars');
    simPanel.classList.remove('hidden');
    dom.canvasWrapper?.classList.add('sim-open');
    if (initSimSession() && autoStart) simPlayAction();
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
      dom.canvasWrapper?.classList.remove('sim-open');
    }
    A.renderNodes();
  }

  dom.btnSimulate?.addEventListener('click', () => openSimulator(false));
  btnCloseSim?.addEventListener('click', () => stopSimulator(true));
  document.getElementById('btn-expand-sim')?.addEventListener('click', (e) => {
    if (!simPanel) return;
    const expanded = simPanel.classList.toggle('sim-expanded');
    e.currentTarget.textContent = expanded ? '⤡' : '⤢';
    e.currentTarget.title = expanded ? 'Riduci simulatore' : 'Ingrandisci simulatore';
  });
  simBtnPlay?.addEventListener('click', simPlayAction);
  simBtnPause?.addEventListener('click', simPauseAction);
  simBtnStepBack?.addEventListener('click', simStepBackAction);
  simBtnStep?.addEventListener('click', simStepAction);
  simBtnContinueBp?.addEventListener('click', simContinueToBreakpoint);
  simBtnReset?.addEventListener('click', () => initSimSession());
  simTabVars?.addEventListener('click', () => setSimSubTab('vars'));
  simTabTrace?.addEventListener('click', () => setSimSubTab('trace'));
  btnTraceCsv?.addEventListener('click', () => {
    if (!simSession) return;
    const csv = simSession.exportTraceCSV();
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `${A.sanitizeFilename(state.title)}_traccia.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast('Tabella di traccia esportata in CSV');
  });
  btnTracePng?.addEventListener('click', exportTraceTablePNG);
  simInputBar?.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!simSession || !simInputField) return;
    const st = simSession.submitInput(simInputField.value);
    renderSimUI(st);
    if (!st.inputError && simAutoRunning && st.status === 'running') simScheduleNext();
  });

  Object.assign(A, {
    openSimulator,
    stopSimulator,
    initSimSession,
    simPlayAction,
    simPauseAction,
    simStepAction,
    simStepBackAction,
    simContinueToBreakpoint,
    setSimSubTab,
    getActiveSimTab: () => activeSimTab,
    getSimSession: () => simSession,
    appendSmartErrorFixes,
    inferVariableSpec,
    getLastSimLog: () => lastSimLog.slice(),
  });
})();
