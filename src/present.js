(() => {
  'use strict';

  const A = window.FlowApp;
  const { state, dom, clamp, createSvgEl, showToast, screenToWorld, worldToScreen, getNode, serializeDocument } = A;

  const btnPresent = document.getElementById('btn-present');
  const presentHud = document.getElementById('present-hud');
  const presentDocTitle = document.getElementById('present-doc-title');
  const presentStepCounter = document.getElementById('present-step-counter');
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
    try { const s = localStorage.getItem(PRESENT_SPEED_KEY); return PRESENT_SPEEDS[s] ? s : 'normal'; }
    catch (_) { return 'normal'; }
  })();

  let presentActive = false;
  let presentMode = 'structural';
  let presentSim = null;
  let presentSteps = [];
  let presentIdx = -1;
  let presentAutoTimer = null;
  let presentCamRaf = null;
  let presentEdgeRaf = null;
  let presentSavedView = null;

  const NODE_TYPE_LABELS = {
    oval: 'Inizio / Fine', rect: 'Processo', call: 'Sottoprogramma', input: 'Input',
    output: 'Output', parallelogram: 'Input / Output', diamond: 'Condizione',
    for: 'Ciclo For', while_block: 'Ciclo While', dowhile_block: 'Do-While',
    connector: 'Connettore', note: 'Nota',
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

    const order = [], seen = new Set();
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
      for (const nxt of resolveRealTargets(id)) if (!seen.has(nxt)) queue.push(nxt);
    }
    for (const n of flowNodes) if (!seen.has(n.id)) order.push(n.id);
    return order;
  }

  const STD_FUNC_EXPLANATIONS = {
    srand: 'Imposta il "seme" iniziale del generatore di numeri casuali',
    time: 'Legge l\'orario attuale del computer (secondi dal 1970)',
    clock: 'Misura il tempo trascorso dall\'avvio del programma',
    rand: 'Estrae un numero intero casuale',
    random: 'Genera un numero decimale casuale tra 0 e 1',
    randint: 'Estrae un numero intero casuale nell\'intervallo indicato',
    sqrt: 'Calcola la radice quadrata del numero',
    pow: 'Eleva il primo numero alla potenza del secondo',
    abs: 'Calcola il valore assoluto',
    fabs: 'Calcola il valore assoluto di un numero decimale',
    sin: 'Calcola il seno dell\'angolo (in radianti)',
    cos: 'Calcola il coseno dell\'angolo (in radianti)',
    tan: 'Calcola la tangente dell\'angolo (in radianti)',
    log: 'Calcola il logaritmo naturale',
    log10: 'Calcola il logaritmo in base 10',
    floor: 'Arrotonda per difetto all\'intero inferiore',
    ceil: 'Arrotonda per eccesso all\'intero superiore',
    round: 'Arrotonda all\'intero più vicino',
    max: 'Sceglie il valore massimo',
    min: 'Sceglie il valore minimo',
    strlen: 'Conta i caratteri della stringa',
    len: 'Restituisce la lunghezza',
    strcmp: 'Confronta due stringhe (0 se uguali)',
    toupper: 'Converte in MAIUSCOLO',
    tolower: 'Converte in minuscolo',
    atoi: 'Converte una stringa in intero',
    atof: 'Converte una stringa in decimale',
  };

  function explainStdFunctionsInExpr(expr, changedVar = null) {
    const raw = String(expr || '').trim();
    if (!raw) return '';
    if (/\bsrand\s*\(\s*time\s*\(/i.test(raw)) return 'Inizializza il generatore casuale con l\'orario attuale.';
    const randRange = raw.match(/\brand\s*\(\s*\)\s*%\s*(\d+)\s*\)?\s*\+\s*(\d+)/i);
    if (randRange) {
      const hi = Number(randRange[2]) + Number(randRange[1]) - 1;
      return `Estrae un numero casuale tra ${randRange[2]} e ${hi}${changedVar ? ` → ${changedVar.name} = ${changedVar.value}` : ''}.`;
    }
    const found = [], seen = new Set();
    const re = /\b([A-Za-z_][A-Za-z0-9_]*)\s*\(/g;
    let m;
    while ((m = re.exec(raw)) !== null) {
      const fn = m[1].toLowerCase();
      if (STD_FUNC_EXPLANATIONS[fn] && !seen.has(fn)) { seen.add(fn); found.push(`${m[1]}(): ${STD_FUNC_EXPLANATIONS[fn]}`); }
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
    const badge = isStart ? 'Inizio' : (isEnd ? 'Fine' : (NODE_TYPE_LABELS[node.type] || 'Blocco'));
    let desc = '';
    if (simSnapshot && simSnapshot.lastLog) desc = simSnapshot.lastLog;
    else if (isStart) desc = 'Avvio dell\'algoritmo.';
    else if (isEnd) desc = 'Termine dell\'esecuzione.';
    else if (node.type === 'input' || node.type === 'parallelogram') desc = txt ? `Acquisisce in ingresso: ${txt}` : 'Acquisisce un dato in ingresso.';
    else if (node.type === 'output') desc = txt ? `Mostra in uscita: ${txt}` : 'Mostra il risultato in uscita.';
    else if (node.type === 'diamond') desc = txt ? `Valuta la condizione: ${txt}` : 'Valuta una condizione Vero / Falso.';
    else if (node.type === 'for') desc = txt ? `Ripete il ciclo: ${txt}` : 'Esegue un ciclo controllato.';
    else desc = explainStdFunctionsInExpr(txt) || (txt ? `Esegue l'operazione: ${txt}` : 'Esegue un passaggio elaborativo.');
    return { badge, expr: txt, desc };
  }

  function computeCameraTargetForNode(node) {
    const rect = dom.svg.getBoundingClientRect();
    const codeOffset = (presentCodeDrawer && !presentCodeDrawer.classList.contains('hidden')) ? (presentCodeDrawer.offsetWidth / 2) : 0;
    const availW = Math.max(320, rect.width - codeOffset * 2);
    const targetZoom = clamp(Math.min((availW * 0.42) / Math.max(node.width, 160), (rect.height * 0.34) / Math.max(node.height, 90)), 0.92, 1.42);
    const centerX = (rect.width - codeOffset * 2) / 2;
    const centerY = rect.height * 0.4;
    return {
      targetZoom,
      targetPanX: centerX - (node.x + node.width / 2) * targetZoom,
      targetPanY: centerY - (node.y + node.height / 2) * targetZoom,
      centerX,
      centerY,
    };
  }

  function glideCameraToNode(nodeId) {
    const node = getNode(nodeId);
    if (!node) return;
    if (presentCamRaf) cancelAnimationFrame(presentCamRaf);
    const { targetZoom, targetPanX, targetPanY } = computeCameraTargetForNode(node);
    const startZoom = state.zoom, startPanX = state.panX, startPanY = state.panY;
    const t0 = performance.now();
    const dur = (PRESENT_SPEEDS[presentSpeed] || PRESENT_SPEEDS.normal).cam;
    const tick = (now) => {
      const p = Math.min(1, (now - t0) / dur);
      const ease = 1 - Math.pow(1 - p, 3);
      state.zoom = startZoom + (targetZoom - startZoom) * ease;
      state.panX = startPanX + (targetPanX - startPanX) * ease;
      state.panY = startPanY + (targetPanY - startPanY) * ease;
      A.updateViewportTransformFast();
      if (p < 1 && presentActive) presentCamRaf = requestAnimationFrame(tick);
      else { presentCamRaf = null; A.updateViewportTransform(); }
    };
    presentCamRaf = requestAnimationFrame(tick);
  }

  function findConnectingEdgeIds(fromId, toId) {
    if (!fromId || !toId) return [];
    const direct = state.edges.find((e) => e.from === fromId && e.to === toId);
    if (direct) return [direct.id];
    const q = [[fromId, []]], seen = new Set([fromId]);
    while (q.length > 0) {
      const [cur, path] = q.shift();
      if (path.length >= 4) continue;
      for (const e of state.edges) {
        if (e.from !== cur) continue;
        const nextPath = [...path, e.id];
        if (e.to === toId) return nextPath;
        const dst = getNode(e.to);
        if (dst && dst.type === 'junction' && !seen.has(dst.id)) { seen.add(dst.id); q.push([dst.id, nextPath]); }
      }
    }
    return [];
  }

  function clearPresentFlowOverlay() {
    dom.overlayLayer?.querySelectorAll('.present-flow-halo, .present-flow-trail, .present-flow-orb-halo, .present-flow-orb').forEach((el) => el.remove());
  }

  function animateFlowEdge(fromId, toId, onArrive) {
    if (presentEdgeRaf) cancelAnimationFrame(presentEdgeRaf);
    clearPresentFlowOverlay();
    const edgeIds = findConnectingEdgeIds(fromId, toId);
    if (edgeIds.length === 0) { glideCameraToNode(toId); if (typeof onArrive === 'function') onArrive(true); return; }

    const paths = [];
    for (const eid of edgeIds) {
      const srcPath = dom.edgesLayer.querySelector(`.edge-group[data-edge-id="${eid}"] .edge-path`);
      const d = srcPath?.getAttribute('d');
      if (!d) continue;
      const halo = createSvgEl('path', { class: 'present-flow-halo', d });
      const trail = createSvgEl('path', { class: 'present-flow-trail', d });
      dom.overlayLayer.appendChild(halo);
      dom.overlayLayer.appendChild(trail);
      const len = trail.getTotalLength ? trail.getTotalLength() : 0;
      if (len > 0) {
        halo.style.strokeDasharray = `${len}`; halo.style.strokeDashoffset = `${len}`;
        trail.style.strokeDasharray = `${len}`; trail.style.strokeDashoffset = `${len}`;
        paths.push({ halo, trail, len });
      }
    }
    if (paths.length === 0) { glideCameraToNode(toId); if (typeof onArrive === 'function') onArrive(true); return; }

    const totalLen = paths.reduce((acc, p) => acc + p.len, 0);
    const orbHalo = createSvgEl('circle', { class: 'present-flow-orb-halo', r: 12.5, cx: 0, cy: 0 });
    const orb = createSvgEl('circle', { class: 'present-flow-orb', r: 6, cx: 0, cy: 0 });
    dom.overlayLayer.appendChild(orbHalo);
    dom.overlayLayer.appendChild(orb);

    if (presentCamRaf) { cancelAnimationFrame(presentCamRaf); presentCamRaf = null; }
    const dstNode = getNode(toId);
    const camTarget = dstNode ? computeCameraTargetForNode(dstNode) : null;
    const startZoom = state.zoom, startPanX = state.panX, startPanY = state.panY;
    const t0 = performance.now();
    const dur = (PRESENT_SPEEDS[presentSpeed] || PRESENT_SPEEDS.normal).edge;
    let arrived = false;

    const stepAnim = (now) => {
      const p = Math.min(1, (now - t0) / dur);
      const ease = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
      let rem = ease * totalLen, orbPt = null;
      for (const seg of paths) {
        const drawn = Math.max(0, Math.min(seg.len, rem));
        const off = `${seg.len - drawn}`;
        seg.halo.style.strokeDashoffset = off; seg.trail.style.strokeDashoffset = off;
        if (rem >= 0 && rem <= seg.len && seg.trail.getPointAtLength) orbPt = seg.trail.getPointAtLength(drawn);
        rem -= seg.len;
      }
      if (!orbPt) {
        const last = paths[paths.length - 1];
        if (last.trail.getPointAtLength) orbPt = last.trail.getPointAtLength(last.len);
      }
      if (orbPt) {
        orbHalo.setAttribute('cx', orbPt.x); orbHalo.setAttribute('cy', orbPt.y);
        orb.setAttribute('cx', orbPt.x); orb.setAttribute('cy', orbPt.y);
        if (camTarget) {
          const curZoom = startZoom + (camTarget.targetZoom - startZoom) * ease;
          const trackWeight = Math.sin(p * Math.PI) * 0.55;
          state.zoom = curZoom;
          state.panX = (startPanX + (camTarget.targetPanX - startPanX) * ease) * (1 - trackWeight) + (camTarget.centerX - orbPt.x * curZoom) * trackWeight;
          state.panY = (startPanY + (camTarget.targetPanY - startPanY) * ease) * (1 - trackWeight) + (camTarget.centerY - orbPt.y * curZoom) * trackWeight;
          A.updateViewportTransformFast();
        }
      }
      if (!arrived && p >= 0.88) { arrived = true; if (typeof onArrive === 'function') onArrive(true); }
      if (p < 1 && presentActive) presentEdgeRaf = requestAnimationFrame(stepAnim);
      else {
        orbHalo.remove(); orb.remove(); presentEdgeRaf = null;
        if (camTarget) { state.zoom = camTarget.targetZoom; state.panX = camTarget.targetPanX; state.panY = camTarget.targetPanY; A.updateViewportTransform(); }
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
          if (!nid) continue;
          if (!presentCodeLineMap.has(nid)) presentCodeLineMap.set(nid, []);
          presentCodeLineMap.get(nid).push(Number(ln) + 1);
        }
      }
      res.code.split('\n').forEach((txt, idx) => {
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
      dom.nodesLayer.querySelectorAll('.node-group').forEach((g) => {
        const nid = g.dataset.nodeId;
        g.classList.toggle('node-present-active', nid === step.nodeId);
        g.classList.toggle('node-present-visited', nid !== step.nodeId && visitedIds.has(nid));
      });
      if (presentStepCounter) presentStepCounter.textContent = `Passo ${presentIdx + 1}${presentMode === 'structural' ? ` / ${presentSteps.length}` : ''}`;

      const info = describeNodeStep(getNode(step.nodeId), step);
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
            if (isArr && v.type !== 'CHAR') {
              const is2D = v.rawValue.length > 0 && Array.isArray(v.rawValue[0]);
              const box = document.createElement('div');
              box.className = `present-var-array-wrap${v.changed ? ' changed' : ''}`;
              const hdr = document.createElement('div');
              hdr.className = 'present-var-array-head';
              hdr.innerHTML = `<span class="present-var-name"></span><span class="present-var-len"></span>`;
              hdr.querySelector('.present-var-name').textContent = v.name;
              hdr.querySelector('.present-var-len').textContent = is2D ? `[${v.rawValue.length}×${v.rawValue[0].length}]` : `[${v.rawValue.length}]`;
              box.appendChild(hdr);
              if (is2D) {
                const tbl = document.createElement('table'); tbl.className = 'present-var-matrix-tbl';
                const cols = v.rawValue[0].length;
                const thead = document.createElement('tr');
                thead.innerHTML = `<th></th>${Array.from({ length: cols }, (_, c) => `<th>[${c}]</th>`).join('')}`;
                tbl.appendChild(thead);
                const prevMat = Array.isArray(prevV?.rawValue) ? prevV.rawValue : [];
                v.rawValue.forEach((rowArr, r) => {
                  const tr = document.createElement('tr');
                  const th = document.createElement('th'); th.textContent = `[${r}]`; tr.appendChild(th);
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
              const grid = document.createElement('div'); grid.className = 'present-var-array-grid';
              const prevArr = Array.isArray(prevV?.rawValue) ? prevV.rawValue : [];
              const maxShow = 8;
              const renderCells = (limit) => {
                grid.innerHTML = '';
                v.rawValue.slice(0, limit).forEach((cellVal, idx) => {
                  const cell = document.createElement('div');
                  cell.className = `present-var-cell${(v.changed && prevArr[idx] !== undefined && String(prevArr[idx]) !== String(cellVal)) ? ' changed' : ''}`;
                  const idxEl = document.createElement('span'); idxEl.className = 'present-var-idx'; idxEl.textContent = `[${idx}]`;
                  const valEl = document.createElement('span'); valEl.className = 'present-var-cell-val'; valEl.textContent = (cellVal === '' || cellVal === undefined || cellVal === null) ? '—' : String(cellVal);
                  cell.appendChild(idxEl); cell.appendChild(valEl); grid.appendChild(cell);
                });
              };
              renderCells(Math.min(v.rawValue.length, maxShow));
              box.appendChild(grid);
              if (v.rawValue.length > maxShow) {
                let expanded = false;
                const moreBtn = document.createElement('button');
                moreBtn.type = 'button'; moreBtn.className = 'present-var-more-btn'; moreBtn.textContent = `Mostra tutti (${v.rawValue.length})`;
                moreBtn.addEventListener('click', () => { expanded = !expanded; renderCells(expanded ? v.rawValue.length : maxShow); moreBtn.textContent = expanded ? 'Mostra meno' : `Mostra tutti (${v.rawValue.length})`; });
                box.appendChild(moreBtn);
              }
              presentVarsList.appendChild(box);
              continue;
            }
            const row = document.createElement('div');
            row.className = `present-var-row${v.changed ? ' changed' : ''}`;
            const nameEl = document.createElement('span'); nameEl.className = 'present-var-name'; nameEl.textContent = v.name;
            const valEl = document.createElement('span'); valEl.className = 'present-var-val';
            const displayVal = (v.value === '' || v.value === undefined || v.value === null) ? (v.type === 'STRING' || v.type === 'CHAR' ? '""' : '—') : String(v.value);
            const prevVal = prevV ? String(prevV.value) : undefined;
            if (v.changed && prevVal !== undefined && prevVal !== String(v.value)) {
              const oldEl = document.createElement('span'); oldEl.className = 'present-var-old'; oldEl.textContent = prevVal === '' ? '""' : prevVal;
              const arrEl = document.createElement('span'); arrEl.className = 'present-var-arrow'; arrEl.textContent = '→';
              valEl.appendChild(oldEl); valEl.appendChild(arrEl); valEl.appendChild(document.createTextNode(displayVal));
            } else if (displayVal === '—' || displayVal === '""') {
              const emptyEl = document.createElement('span'); emptyEl.className = 'present-var-empty'; emptyEl.textContent = displayVal; valEl.appendChild(emptyEl);
            } else {
              valEl.textContent = displayVal;
            }
            row.appendChild(nameEl); row.appendChild(valEl); presentVarsList.appendChild(row);
          }
        }
      }

      if (presentBtnPrev) presentBtnPrev.disabled = presentIdx <= 0;
      const isFinished = presentMode === 'structural' ? presentIdx >= presentSteps.length - 1 : Boolean(step.finished && presentIdx === presentSteps.length - 1);
      if (presentBtnNext) presentBtnNext.disabled = waitingInput || isFinished;
      renderPresentCodePanel(step.nodeId);
      if (!skipCamera) glideCameraToNode(step.nodeId);
    };

    if (animateTransition && prevStep && prevStep.nodeId !== step.nodeId) {
      commitArrival(true);
      animateFlowEdge(prevStep.nodeId, step.nodeId, null);
    } else {
      clearPresentFlowOverlay();
      commitArrival(false);
    }
  }

  function snapshotSimVars(st) {
    return (Array.isArray(st?.watch) ? st.watch : []).map((w) => ({
      name: w.name, type: w.type || 'INT', isArray: Boolean(w.isArray),
      value: String(w.value), rawValue: w.rawValue, changed: Boolean(w.changed), initialized: Boolean(w.initialized),
    }));
  }

  function formatConditionHuman(cond, vars) {
    if (!cond) return '';
    const valMap = new Map((vars || []).map((v) => [v.name, v.value]));
    return `Se ${String(cond).trim()
      .replace(/\b([A-Za-z_][A-Za-z0-9_]*)\b/g, (m) => (valMap.has(m) ? `${m} (${valMap.get(m)})` : m))
      .replace(/\s*>=\s*|\s*≥\s*/g, ' è maggiore o uguale a ')
      .replace(/\s*<=\s*|\s*≤\s*/g, ' è minore o uguale a ')
      .replace(/\s*!=\s*|\s*≠\s*|\s*<>\s*/g, ' è diverso da ')
      .replace(/\s*==\s*/g, ' è uguale a ')
      .replace(/\s*>\s*/g, ' è maggiore di ')
      .replace(/\s*<\s*/g, ' è minore di ')
      .replace(/\s*&&\s*|\bAND\b/gi, ' e ')
      .replace(/\s*\|\|\s*|\bOR\b/gi, ' oppure ')}`;
  }

  function presentAdvance() {
    if (!presentActive) return;
    if (presentIdx < presentSteps.length - 1) { presentIdx++; renderPresentStep(true); return; }
    if (presentMode !== 'sim' || !presentSim) { stopPresentAuto(); return; }
    const prev = presentSteps[presentIdx];
    const st = presentSim.step();
    const logs = Array.isArray(st.consoleLog) ? st.consoleLog : [];
    const newOutLogs = logs.slice(prev?.logLen || 0).filter((l) => l.kind === 'out').map((l) => l.text);
    const vars = snapshotSimVars(st);
    const changedVar = vars.find((v) => v.changed);
    const nodeId = st.lastNodeId || st.currentNodeId || prev?.nodeId;
    const curNodeObj = getNode(nodeId);
    const fnExplanation = curNodeObj ? explainStdFunctionsInExpr(curNodeObj.text, changedVar) : '';

    let lastLog = '';
    if (newOutLogs.length > 0) lastLog = `Stampa: ${newOutLogs[newOutLogs.length - 1]}`;
    else if (st.lastBranchResult) lastLog = `${formatConditionHuman(st.lastBranchResult.cond, vars)} → ${st.lastBranchResult.result ? 'Vero' : 'Falso'}`;
    else if (fnExplanation) lastLog = fnExplanation;
    else if (changedVar) lastLog = `Aggiorna ${changedVar.name} = ${changedVar.value}`;

    const inputName = st.pendingInput?.target || st.pendingInput?.rawTarget || 'valore';
    const inputPromptText = st.pendingInput?.prompt || `Inserisci ${inputName}:`;
    if (st.status === 'waiting-input') lastLog = st.pendingInput?.prompt ? `${st.pendingInput.prompt} (in attesa di ${inputName})` : `In attesa di input per ${inputName}...`;
    if (st.status === 'finished') lastLog = 'Esecuzione completata con successo.';
    if (st.status === 'error') lastLog = st.errorMsg || 'Errore durante l\'esecuzione.';

    presentSteps.push({
      nodeId, vars, outputs: logs.filter((l) => l.kind === 'out').map((l) => l.text),
      logLen: logs.length, lastLog, waitingInput: st.status === 'waiting-input',
      inputPrompt: inputPromptText, finished: st.status === 'finished' || st.status === 'error',
    });
    presentIdx = presentSteps.length - 1;
    renderPresentStep(true);
    if (st.status === 'waiting-input' || st.status === 'finished' || st.status === 'error') stopPresentAuto();
  }

  function presentPrev() { if (presentActive && presentIdx > 0) { stopPresentAuto(); presentIdx--; renderPresentStep(true); } }
  function stopPresentAuto() { if (presentAutoTimer) { clearInterval(presentAutoTimer); presentAutoTimer = null; } if (presentBtnPlay) presentBtnPlay.textContent = '▶ Riproduci'; }
  function togglePresentAuto() {
    if (presentAutoTimer) { stopPresentAuto(); return; }
    if (presentBtnPlay) presentBtnPlay.textContent = '⏸ Pausa';
    presentAdvance();
    presentAutoTimer = setInterval(() => { if (!presentActive) { stopPresentAuto(); return; } presentAdvance(); }, (PRESENT_SPEEDS[presentSpeed] || PRESENT_SPEEDS.normal).auto);
  }
  function syncPresentSpeedUI() { if (presentBtnSpeed) presentBtnSpeed.textContent = PRESENT_SPEED_LABELS[presentSpeed] || '1x'; }

  presentBtnSpeed?.addEventListener('click', () => {
    presentSpeed = PRESENT_SPEED_ORDER[(PRESENT_SPEED_ORDER.indexOf(presentSpeed) + 1) % PRESENT_SPEED_ORDER.length];
    try { localStorage.setItem(PRESENT_SPEED_KEY, presentSpeed); } catch (_) {}
    syncPresentSpeedUI();
    if (presentAutoTimer) { stopPresentAuto(); togglePresentAuto(); }
  });

  function openPresentationMode() {
    if (window.FlowSettings?.isSchoolBlocked?.('present')) { showToast('Presentazione disattivata dalla classe'); return; }
    const flowNodes = state.nodes.filter((n) => n.type !== 'junction' && n.type !== 'vartable' && n.type !== 'prompt');
    if (flowNodes.length === 0) { showToast('Aggiungi almeno un blocco per presentare'); return; }
    A.closeInlineEditor?.(true); A.closePortQuickMenu?.(); A.closeContextMenu?.(); A.stopSimulator?.(true);

    presentSavedView = { zoom: state.zoom, panX: state.panX, panY: state.panY };
    presentActive = true;
    presentSteps = [];
    presentIdx = 0;

    document.body.classList.add('present-mode');
    if (dom.nodesLayer) dom.nodesLayer.inert = true;
    presentHud?.classList.remove('hidden');
    if (presentDocTitle) presentDocTitle.textContent = state.title || 'FlowDraw';
    syncPresentSpeedUI();

    const decSep = (window.FlowSettings && window.FlowSettings.get().decimalSeparator) || '.';
    const simRes = window.FlowSimulator?.createSession ? window.FlowSimulator.createSession(serializeDocument(), { decimalSeparator: decSep }) : null;
    presentHud?.querySelector('.present-warn-pill')?.remove();

    if (simRes && simRes.ok) {
      presentMode = 'sim';
      presentSim = simRes;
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
      presentVarsDrawer?.classList.toggle('hidden', declaredVars.length === 0);
      presentBtnVars?.classList.toggle('active', declaredVars.length > 0);
      if (simRes && simRes.error) {
        const pill = document.createElement('span');
        pill.className = 'present-warn-pill'; pill.textContent = `Solo anteprima: ${simRes.error}`; pill.title = simRes.error;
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
    presentActive = false; presentSim = null;
    setPresentLaser(false);
    presentCodeDrawer?.classList.add('hidden');
    presentBtnCode?.classList.remove('active');
    if (presentCodeLines) presentCodeLines.innerHTML = '';
    document.body.classList.remove('present-mode');
    if (dom.nodesLayer) dom.nodesLayer.inert = false;
    presentHud?.classList.add('hidden');
    clearPresentFlowOverlay();
    dom.nodesLayer.querySelectorAll('.node-group').forEach((g) => g.classList.remove('node-present-active', 'node-present-visited'));
    if (presentSavedView) {
      state.zoom = presentSavedView.zoom; state.panX = presentSavedView.panX; state.panY = presentSavedView.panY;
      A.updateViewportTransform();
    }
  }

  function avoidCodeVarsOverlap() {
    if (!presentVarsDrawer || !presentCodeDrawer) return;
    if (presentVarsDrawer.classList.contains('hidden') || presentCodeDrawer.classList.contains('hidden')) return;
    const vRect = presentVarsDrawer.getBoundingClientRect(), cRect = presentCodeDrawer.getBoundingClientRect();
    const overlaps = !(vRect.right <= cRect.left + 4 || vRect.left >= cRect.right - 4 || vRect.bottom <= cRect.top + 4 || vRect.top >= cRect.bottom - 4);
    if (overlaps) {
      const w = presentVarsDrawer.offsetWidth || 240;
      presentVarsDrawer.style.left = `${clamp(cRect.left - w - 14, 12, window.innerWidth - w - 12)}px`;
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
      presentCodeDrawer.classList.remove('hidden'); presentBtnCode?.classList.add('active');
      requestAnimationFrame(() => { avoidCodeVarsOverlap(); if (presentSteps[presentIdx]) renderPresentCodePanel(presentSteps[presentIdx].nodeId); });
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
      if (presentSteps[presentIdx]) { renderPresentCodePanel(presentSteps[presentIdx].nodeId); glideCameraToNode(presentSteps[presentIdx].nodeId); }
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

  // =========================================================================
  // World-Coordinate Anchored Whiteboard Ink (locks onto SVG blocks on zoom/pan)
  // =========================================================================
  let inkStrokes = []; // [{ pts: [{ wx, wy }], color, worldSize, eraser }]
  let inkActiveStroke = null;
  let inkColor = '#ef4444';
  let inkSize = 5;
  let inkEraserMode = false;

  function worldPointToCanvasPx(wx, wy) {
    const sc = worldToScreen(wx, wy);
    const svgRect = dom.svg ? dom.svg.getBoundingClientRect() : { left: 0, top: 0 };
    const inkRect = presentInkCanvas ? presentInkCanvas.getBoundingClientRect() : svgRect;
    return {
      x: sc.x + (svgRect.left - inkRect.left),
      y: sc.y + (svgRect.top - inkRect.top),
    };
  }

  function redrawInkCanvas() {
    if (!presentInkCanvas || (presentInkCanvas.classList.contains('hidden') && inkStrokes.length === 0)) return;
    const ctx = presentInkCanvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, presentInkCanvas.width, presentInkCanvas.height);

    for (const st of inkStrokes) {
      if (st.pts.length === 0) continue;
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      const screenWidth = Math.max(1.2, (st.worldSize || st.size || 5) * state.zoom);
      if (st.eraser) {
        ctx.globalCompositeOperation = 'destination-out';
        ctx.strokeStyle = 'rgba(0,0,0,1)';
        ctx.lineWidth = Math.max(16, screenWidth * 3.5);
      } else {
        ctx.globalCompositeOperation = 'source-over';
        ctx.strokeStyle = st.color;
        ctx.lineWidth = screenWidth;
      }
      ctx.beginPath();
      const p0 = worldPointToCanvasPx(st.pts[0].wx, st.pts[0].wy);
      if (st.pts.length === 1) {
        ctx.arc(p0.x, p0.y, ctx.lineWidth / 2, 0, Math.PI * 2);
        ctx.fillStyle = ctx.strokeStyle;
        ctx.fill();
      } else {
        ctx.moveTo(p0.x, p0.y);
        for (let i = 1; i < st.pts.length; i++) {
          const pi = worldPointToCanvasPx(st.pts[i].wx, st.pts[i].wy);
          ctx.lineTo(pi.x, pi.y);
        }
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  function setPresentLaser(on) {
    presentLaserActive = Boolean(on);
    presentBtnLaser?.classList.toggle('active', presentLaserActive);
    // Keep canvas visible when strokes exist even if drawing tool is toggled off, just disable pointer-events
    const hasStrokes = inkStrokes.length > 0;
    presentInkCanvas?.classList.toggle('hidden', !presentLaserActive && !hasStrokes);
    if (presentInkCanvas) presentInkCanvas.style.pointerEvents = presentLaserActive ? 'auto' : 'none';
    presentInkToolbar?.classList.toggle('hidden', !presentLaserActive);
    if ((presentLaserActive || hasStrokes) && presentInkCanvas) {
      const rect = presentInkCanvas.getBoundingClientRect();
      const targetW = Math.round(rect.width || window.innerWidth);
      const targetH = Math.round(rect.height || window.innerHeight);
      if (presentInkCanvas.width !== targetW || presentInkCanvas.height !== targetH) {
        presentInkCanvas.width = targetW;
        presentInkCanvas.height = targetH;
      }
      redrawInkCanvas();
    }
    if (!presentLaserActive) {
      inkActiveStroke = null;
      if (!presentActive) {
        inkStrokes = [];
        presentInkCanvas?.classList.add('hidden');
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
  presentInkEraser?.addEventListener('click', () => { inkEraserMode = !inkEraserMode; presentInkEraser.classList.toggle('active', inkEraserMode); });
  presentInkUndo?.addEventListener('click', () => { if (inkStrokes.length > 0) { inkStrokes.pop(); redrawInkCanvas(); } });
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
    inkStrokes = []; inkActiveStroke = null; redrawInkCanvas();
  });

  presentBtnLaser?.addEventListener('click', () => setPresentLaser(!presentLaserActive));
  presentInkCanvas?.addEventListener('pointerdown', (e) => {
    if (!presentLaserActive || e.button !== 0) return;
    presentInkCanvas.setPointerCapture(e.pointerId);
    const wpt = screenToWorld(e.clientX, e.clientY);
    inkActiveStroke = { pts: [{ wx: wpt.x, wy: wpt.y }], color: inkColor, worldSize: inkSize / state.zoom, eraser: inkEraserMode };
    inkStrokes.push(inkActiveStroke);
    redrawInkCanvas();
  });
  presentInkCanvas?.addEventListener('pointermove', (e) => {
    if (!inkActiveStroke) return;
    const wpt = screenToWorld(e.clientX, e.clientY);
    inkActiveStroke.pts.push({ wx: wpt.x, wy: wpt.y });
    redrawInkCanvas();
  });
  const endInkStroke = (e) => {
    if (inkActiveStroke) inkActiveStroke = null;
    try { presentInkCanvas?.releasePointerCapture(e.pointerId); } catch (_) {}
  };
  presentInkCanvas?.addEventListener('pointerup', endInkStroke);
  presentInkCanvas?.addEventListener('pointercancel', endInkStroke);

  presentBtnFit?.addEventListener('click', () => { stopPresentAuto(); A.zoomToFit(); });
  presentInputForm?.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!presentActive || !presentSim || !presentInputField) return;
    const prev = presentSteps[presentIdx];
    const st = presentSim.submitInput(presentInputField.value);
    if (st.inputError) { showToast(st.inputError); return; }
    presentSteps[presentIdx] = { ...prev, vars: snapshotSimVars(st), waitingInput: false, lastLog: `Input ricevuto: ${presentInputField.value}` };
    presentAdvance();
  });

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
      presentVarsDrawer.style.left = `${clamp(e.clientX - dragVars.dx, 8, window.innerWidth - (presentVarsDrawer.offsetWidth || 240) - 8)}px`;
      presentVarsDrawer.style.top = `${clamp(e.clientY - dragVars.dy, 8, window.innerHeight - (presentVarsDrawer.offsetHeight || 160) - 8)}px`;
      presentVarsDrawer.style.right = 'auto';
    });
    const endVarDrag = (e) => { if (dragVars) { dragVars = null; try { presentVarsHead.releasePointerCapture(e.pointerId); } catch (_) {} } };
    presentVarsHead.addEventListener('pointerup', endVarDrag);
    presentVarsHead.addEventListener('pointercancel', endVarDrag);
  }

  window.addEventListener('mousedown', (e) => { if (e.button === 3 || e.button === 4) e.preventDefault(); });
  window.addEventListener('mouseup', (e) => {
    if (e.button !== 3 && e.button !== 4) return;
    e.preventDefault();
    if (presentActive) { stopPresentAuto(); if (e.button === 3) presentPrev(); else presentAdvance(); return; }
    if (e.button === 3 && !A.isHomeVisible?.()) A.showHomeView?.('projects');
    else if (e.button === 4 && A.isHomeVisible?.() && (state.nodes.length > 0 || state.title !== 'Nuovo Flowchart')) A.showEditorView?.();
  });
  window.addEventListener('auxclick', (e) => { if (e.button === 3 || e.button === 4) e.preventDefault(); });

  window.addEventListener('keydown', (e) => {
    if (!presentActive) return;
    if (document.activeElement === presentInputField) { if (e.key === 'Escape') { e.preventDefault(); closePresentationMode(); } return; }
    if (e.key === 'Escape') { e.preventDefault(); closePresentationMode(); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); stopPresentAuto(); presentAdvance(); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); presentPrev(); }
    else if (e.key === ' ') { e.preventDefault(); togglePresentAuto(); }
    else if (e.key === 'r' || e.key === 'R') { e.preventDefault(); presentBtnRestart?.click(); }
    else if (e.key === 'l' || e.key === 'L') { e.preventDefault(); presentBtnLaser?.click(); }
    else if ((e.key === 'c' || e.key === 'C') && !window.FlowSettings?.isSchoolBlocked?.('codegen')) { e.preventDefault(); presentBtnCode?.click(); }
    else if (e.key === 'v' || e.key === 'V') { e.preventDefault(); presentBtnVars?.click(); }
  });

  Object.assign(A, {
    openPresentationMode,
    closePresentationMode,
    avoidCodeVarsOverlap,
    redrawInkCanvas,
    getInkStrokes: () => inkStrokes,
    worldPointToCanvasPx,
  });
})();
