(() => {
  'use strict';

  const A = window.FlowApp;
  const {
    GRID_SIZE, SHAPE_DEFAULTS, state, runtime, dom, uid, snap, clamp,
    createSvgEl, showToast, screenToWorld, guardReadOnly, getNode, getEdge,
    setSingleSelection, clearSelection, syncPrimarySelection, pushHistory,
    undo, redo, serializeDocument, sanitizeFilename, autosave, saveToFile,
    loadDocumentObject, syncCurrentDocToProjects,
  } = A;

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
        : (type === 'end' ? 'FINE' : (actualType === 'connector' ? A.getNextConnectorNumber() : '')),
      fill: def.fill,
      stroke: def.stroke,
      strokeWidth: 2,
      textColor: def.textColor,
      fontSize: actualType === 'connector' ? 16 : defaultFs,
    };
    if (actualType === 'diamond') { node.truePort = 'right'; node.falsePort = 'left'; }
    if (actualType === 'vartable') {
      node.rows = [
        { nome: '', tipo: 'INT', vc: 'V', iol: 'I' },
        { nome: '', tipo: 'INT', vc: 'V', iol: 'L' },
      ];
      A.updateVarTableHeight(node);
    }
    if (node.text) A.autoResizeNodeForText(node);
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
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const n of nodes) {
      minX = Math.min(minX, n.x);
      maxX = Math.max(maxX, n.x + n.width);
      minY = Math.min(minY, n.y);
      maxY = Math.max(maxY, n.y + n.height);
    }
    if (edges.some((e) => e.isReturn && e.toPort === 'left')) minX -= 32;
    if (edges.some((e) => e.isReturn && e.fromPort === 'bottom')) maxY += 28;
    return { minX, maxX, minY, maxY, width: maxX - minX, height: maxY - minY };
  }

  function translateFragment(frag, dx, dy) {
    const rdx = Math.round(dx), rdy = Math.round(dy);
    if (rdx === 0 && rdy === 0) return;
    for (const n of frag.nodes) { n.x += rdx; n.y += rdy; }
    for (const e of frag.edges) {
      if (Array.isArray(e.waypoints)) e.waypoints = e.waypoints.map((w) => ({ x: w.x + rdx, y: w.y + rdy }));
    }
    frag.bounds = {
      minX: frag.bounds.minX + rdx, maxX: frag.bounds.maxX + rdx,
      minY: frag.bounds.minY + rdy, maxY: frag.bounds.maxY + rdy,
      width: frag.bounds.width, height: frag.bounds.height,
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
    A.render();
    showToast(targetMode === 'input' ? 'Input' : 'Output');
  }

  dom.fieldIoSwitch?.querySelectorAll('.io-seg-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const node = getNode(state.selectedNodeId);
      if (node) setNodeIoMode(node, btn.dataset.ioMode);
    });
  });

  // --- Inline @Variable Mention Autocomplete ---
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
        for (const p of String(n.text || '').split(/[,;]+/)) {
          const name = p.trim().replace(/^['°]\s*/, '').replace(/\[.*\]$/, '');
          if (/^[A-Za-z_][A-Za-z0-9_]*$/.test(name) && !reserved.has(name.toLowerCase()) && !map.has(name)) map.set(name, '');
        }
      } else if (n.type === 'rect' || n.type === 'for') {
        for (const m of String(n.text || '').matchAll(/\b([A-Za-z_][A-Za-z0-9_]*)\s*(?:=|←)/g)) {
          if (!reserved.has(m[1].toLowerCase()) && !map.has(m[1])) map.set(m[1], '');
        }
      }
    }
    return Array.from(map.entries()).map(([name, type]) => ({ name, type }));
  }

  let mentionMenuEl = null;
  let mentionState = null;

  function closeVarMentionMenu() {
    if (mentionMenuEl) { mentionMenuEl.remove(); mentionMenuEl = null; }
    mentionState = null;
  }

  function applyVarMentionChoice(item) {
    if (!mentionState || !item) return;
    const { ta, startIdx } = mentionState;
    const trig = A.getVarTriggerChar();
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
    const trig = A.getVarTriggerChar();
    mentionMenuEl.innerHTML = '';
    items.forEach((it, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `var-mention-item${idx === activeIdx ? ' active' : ''}`;
      btn.innerHTML = `<span class="var-mention-item-name"><span class="var-mention-item-trig"></span><span class="var-mention-item-txt"></span></span>${it.type ? `<span class="var-mention-item-type">${it.type}</span>` : ''}`;
      btn.querySelector('.var-mention-item-trig').textContent = trig;
      btn.querySelector('.var-mention-item-txt').textContent = it.name;
      btn.addEventListener('mousedown', (e) => { e.preventDefault(); e.stopPropagation(); applyVarMentionChoice(it); });
      mentionMenuEl.appendChild(btn);
    });
    const r = ta.getBoundingClientRect();
    const mw = mentionMenuEl.offsetWidth || 180;
    const mh = Math.min(210, mentionMenuEl.offsetHeight || 140);
    mentionMenuEl.style.left = `${clamp(r.left, 8, window.innerWidth - mw - 8)}px`;
    mentionMenuEl.style.top = `${(r.bottom + 5 + mh) <= window.innerHeight - 8 ? (r.bottom + 5) : Math.max(8, r.top - mh - 5)}px`;
  }

  function attachVarMentionAutocomplete(ta, isEnabledFn) {
    if (!ta) return;
    const updateMention = () => {
      if (!isEnabledFn()) { closeVarMentionMenu(); return; }
      const trig = A.getVarTriggerChar();
      if (!trig) { closeVarMentionMenu(); return; }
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
    ta.addEventListener('blur', () => setTimeout(() => { if (mentionState && mentionState.ta === ta) closeVarMentionMenu(); }, 120));
    ta.addEventListener('keydown', (e) => {
      if (!mentionState || mentionState.ta !== ta) return;
      if (e.key === 'ArrowDown') { e.preventDefault(); e.stopPropagation(); mentionState.activeIdx = (mentionState.activeIdx + 1) % mentionState.items.length; renderVarMentionMenu(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); e.stopPropagation(); mentionState.activeIdx = (mentionState.activeIdx - 1 + mentionState.items.length) % mentionState.items.length; renderVarMentionMenu(); }
      else if (e.key === 'Enter' || e.key === 'Tab') { e.preventDefault(); e.stopPropagation(); applyVarMentionChoice(mentionState.items[mentionState.activeIdx]); }
      else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeVarMentionMenu(); }
    }, true);
  }

  attachVarMentionAutocomplete(dom.inlineEditor, () => {
    if (!runtime.editingTarget || runtime.editingTarget.kind !== 'node') return false;
    const n = getNode(runtime.editingTarget.id);
    return Boolean(n && n.type === 'output');
  });
  attachVarMentionAutocomplete(dom.propText, () => {
    const n = getNode(state.selectedNodeId);
    return Boolean(n && n.type === 'output');
  });

  function buildFragment(action, centerX, topY) {
    const cx = snap(centerX), ty = snap(topY);
    const actual = action === 'end' ? 'oval' : action;
    const def = SHAPE_DEFAULTS[actual] || SHAPE_DEFAULTS.rect;
    const node = createNodeData(action, cx, ty + def.h / 2);
    const bounds = computeFragmentBounds([node], []);
    return {
      nodes: [node], edges: [], entryNode: node, entryPort: 'top',
      exitNode: node, exitPort: actual === 'for' ? 'right' : 'bottom',
      focusNode: node, bounds, totalHeight: bounds.height,
    };
  }

  function alignDeltaUp(delta) {
    if (delta <= 0) return 0;
    return state.snapToGrid ? Math.ceil(delta / GRID_SIZE) * GRID_SIZE : Math.ceil(delta);
  }

  function resolveFragmentPortCollisions(frag, port, anchorNode, anchorPt, excludeIds = new Set()) {
    const gap = 48, sidePad = 40;
    if (port === 'right') {
      let minAllowedX = Math.max(anchorPt.x + gap, anchorNode.x + anchorNode.width + gap);
      for (const other of state.nodes) {
        if (excludeIds.has(other.id) || other.type === 'junction') continue;
        if (!(other.y < frag.bounds.maxY + 24 && (other.y + other.height) > frag.bounds.minY - 24)) continue;
        if (other.x + other.width / 2 <= anchorNode.x + anchorNode.width / 2 + 20) {
          minAllowedX = Math.max(minAllowedX, other.x + other.width + sidePad);
        }
      }
      if (frag.bounds.minX < minAllowedX) translateFragment(frag, alignDeltaUp(minAllowedX - frag.bounds.minX), 0);
      return;
    }
    if (port === 'left') {
      let maxAllowedX = Math.min(anchorPt.x - gap, anchorNode.x - gap);
      for (const other of state.nodes) {
        if (excludeIds.has(other.id) || other.type === 'junction') continue;
        if (!(other.y < frag.bounds.maxY + 24 && (other.y + other.height) > frag.bounds.minY - 24)) continue;
        if (other.x + other.width / 2 >= anchorNode.x + anchorNode.width / 2 - 20) {
          maxAllowedX = Math.min(maxAllowedX, other.x - sidePad);
        }
      }
      if (frag.bounds.maxX > maxAllowedX) translateFragment(frag, -alignDeltaUp(frag.bounds.maxX - maxAllowedX), 0);
      return;
    }
    if (port === 'top') {
      if (frag.bounds.maxY > anchorPt.y - gap) translateFragment(frag, 0, -alignDeltaUp(frag.bounds.maxY - (anchorPt.y - gap)));
      return;
    }
    if (port === 'bottom') {
      if (frag.bounds.minY < anchorPt.y + gap) translateFragment(frag, 0, alignDeltaUp((anchorPt.y + gap) - frag.bounds.minY));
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
    for (const e of state.edges) {
      if (visited.has(e.from) || visited.has(e.to)) e.waypoints = null;
    }
  }

  function insertFragmentIntoEdge(action, targetEdge) {
    if (guardReadOnly()) return null;
    const fromNode = getNode(targetEdge.from);
    const toNode = getNode(targetEdge.to);
    if (!fromNode || !toNode) return null;

    const p1 = A.getPortCoords(fromNode, targetEdge.fromPort);
    const p2 = A.getPortCoords(toNode, targetEdge.toPort);
    const fromCx = fromNode.x + fromNode.width / 2;

    let insertX, insertTopY;
    if (targetEdge.isReturn) {
      insertX = targetEdge.fromPort === 'right' ? p1.x + 120 : (targetEdge.fromPort === 'left' ? p1.x - 120 : fromCx);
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

    if (targetEdge.fromPort === 'right' || targetEdge.fromPort === 'left') {
      resolveFragmentPortCollisions(frag, targetEdge.fromPort, fromNode, p1, new Set([...newIds, targetEdge.to]));
    }

    const requiredBottom = frag.bounds.maxY + 48;
    if (!targetEdge.isReturn) {
      if (toNode.y < requiredBottom) shiftDownstream(toNode.id, alignDeltaUp(requiredBottom - toNode.y), newIds);
    } else {
      const excludeUp = new Set(newIds);
      excludeUp.add(targetEdge.to);
      for (const n of state.nodes) { if (n.y < p1.y - 10) excludeUp.add(n.id); }
      const blockers = state.nodes.filter((n) => !excludeUp.has(n.id) && n.x < frag.bounds.maxX + 32 && (n.x + n.width) > frag.bounds.minX - 32 && n.y >= p1.y - 10 && n.y < requiredBottom);
      if (blockers.length > 0) {
        const shiftDelta = alignDeltaUp(requiredBottom - Math.min(...blockers.map((n) => n.y)));
        blockers.forEach((b) => shiftDownstream(b.id, shiftDelta, excludeUp));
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
      ...preservedStyle, label: targetEdge.label || '', branch: targetEdge.branch || null,
    });
    const eOut = createEdgeData(frag.exitNode.id, frag.exitPort, targetEdge.to, targetEdge.toPort, {
      ...preservedStyle, label: frag.exitBranch || '', branch: frag.exitBranch || null, isReturn: !!targetEdge.isReturn,
    });

    const idx = state.edges.findIndex((e) => e.id === targetEdge.id);
    if (idx >= 0) state.edges.splice(idx, 1, eIn, eOut);
    else state.edges.push(eIn, eOut);

    setSingleSelection(frag.focusNode.id);
    pushHistory();
    A.render();
    return frag;
  }

  function addNode(type, worldX, worldY, initialText = null) {
    if (guardReadOnly()) return null;
    const node = createNodeData(type, worldX, worldY, initialText);
    state.nodes.push(node);
    setSingleSelection(node.id);
    pushHistory();
    A.render();
    return node;
  }

  function deleteSelected() {
    if (guardReadOnly()) return;
    closeInlineEditor(false);
    if (state.selectedNodeIds.size > 0) {
      const ids = new Set(state.selectedNodeIds);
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
            A.render();
            return;
          }
        }
      }
      state.nodes = state.nodes.filter((n) => !ids.has(n.id));
      state.edges = state.edges.filter((e) => !ids.has(e.from) && !ids.has(e.to));
      ids.forEach((id) => state.breakpoints.delete(id));
      clearSelection();
      pushHistory();
      A.render();
    } else if (state.selectedEdgeId) {
      const id = state.selectedEdgeId;
      state.edges = state.edges.filter((e) => e.id !== id);
      state.selectedEdgeId = null;
      pushHistory();
      A.render();
    }
  }

  function copySelection() {
    if (state.selectedNodeIds.size === 0) return;
    const ids = new Set(state.selectedNodeIds);
    const nodesCopy = state.nodes.filter((n) => ids.has(n.id)).map((n) => JSON.parse(JSON.stringify(n)));
    const edgesCopy = state.edges.filter((e) => ids.has(e.from) && ids.has(e.to)).map((e) => JSON.parse(JSON.stringify(e)));
    runtime.clipboard = { nodes: nodesCopy, edges: edgesCopy };
    showToast(`Copiati ${nodesCopy.length} elementi`);
  }

  function pasteSelection() {
    if (guardReadOnly()) return;
    if (!runtime.clipboard || runtime.clipboard.nodes.length === 0) return;
    closeInlineEditor(true);
    const idMap = new Map();
    const newNodes = [];
    for (const orig of runtime.clipboard.nodes) {
      const clone = JSON.parse(JSON.stringify(orig));
      const newId = uid(clone.type === 'junction' ? 'junc' : 'node');
      idMap.set(orig.id, newId);
      clone.id = newId;
      clone.x = snap(clone.x + 30);
      clone.y = snap(clone.y + 30);
      newNodes.push(clone);
    }
    const newEdges = [];
    for (const origE of runtime.clipboard.edges) {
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
    runtime.clipboard.nodes.forEach((n) => { n.x += 30; n.y += 30; });
    state.selectedNodeIds.clear();
    newNodes.forEach((n) => state.selectedNodeIds.add(n.id));
    state.selectedEdgeId = null;
    syncPrimarySelection();
    pushHistory();
    A.render();
    showToast(`Incollati ${newNodes.length} elementi`);
  }

  function duplicateSelectedNode() {
    if (state.selectedNodeIds.size > 1) { copySelection(); pasteSelection(); return; }
    const node = getNode(state.selectedNodeId);
    if (!node) return;
    const copy = JSON.parse(JSON.stringify(node));
    copy.id = uid('node');
    copy.x = snap(node.x + 24);
    copy.y = snap(node.y + 24);
    state.nodes.push(copy);
    setSingleSelection(copy.id);
    pushHistory();
    A.render();
  }

  // --- Inline Text Editing ---
  function openInlineEditor(nodeId) {
    if (guardReadOnly()) return;
    if (runtime.editingTarget) closeInlineEditor(true);
    const node = getNode(nodeId);
    if (!node || node.type === 'junction' || node.type === 'vartable') return;
    runtime.editingTarget = { kind: 'node', id: nodeId };
    window.FlowCollab?.notifySelection([nodeId], nodeId);

    const screenX = node.x * state.zoom + state.panX;
    const screenY = node.y * state.zoom + state.panY;
    const screenW = Math.max(90, node.width * state.zoom);
    const screenH = Math.max(44, node.height * state.zoom);
    const fs = Math.max(11, (node.fontSize || 14) * state.zoom);
    const lines = Math.max(1, (node.text || '').split('\n').length);
    const padTop = Math.max(6, Math.round((screenH - lines * fs * 1.3) / 2));

    dom.inlineEditor.style.left = `${screenX}px`;
    dom.inlineEditor.style.top = `${screenY}px`;
    dom.inlineEditor.style.width = `${screenW}px`;
    dom.inlineEditor.style.height = `${screenH}px`;
    dom.inlineEditor.style.fontSize = `${fs}px`;
    dom.inlineEditor.style.paddingTop = `${padTop}px`;
    dom.inlineEditor.style.color = node.textColor || '#1e293b';
    dom.inlineEditor.classList.add('node-overlay-mode');
    dom.nodesLayer.querySelectorAll('.node-group.node-editing').forEach((g) => g.classList.remove('node-editing'));
    dom.nodesLayer.querySelector(`.node-group[data-node-id="${nodeId}"]`)?.classList.add('node-editing');
    const trig = A.getVarTriggerChar();
    const placeholders = {
      for: 'init; condizione; passo',
      diamond: 'condizione…',
      input: 'Nome variabile',
      output: trig ? `Risultato: ${trig}max` : '"Somma:", somma',
      rect: 'istruzione…',
      call: 'funzione(arg1, arg2)',
      oval: 'INIZIO / FINE',
      note: 'Scrivi una nota…',
    };
    dom.inlineEditor.placeholder = placeholders[node.type] || 'Scrivi...';
    dom.inlineEditor.value = node.text || '';
    dom.inlineEditor.classList.remove('hidden');
    dom.inlineEditor.focus();
    dom.inlineEditor.select();
  }

  function openEdgeLabelEditor(edgeId) {
    if (guardReadOnly()) return;
    if (runtime.editingTarget) closeInlineEditor(true);
    const edge = getEdge(edgeId);
    if (!edge) return;
    const geom = A.computeEdgePath(edge);
    if (!geom) return;
    const lpos = A.getEdgeLabelPosition(edge, geom);
    runtime.editingTarget = { kind: 'edge', id: edgeId };

    dom.inlineEditor.style.left = `${lpos.x * state.zoom + state.panX - 55}px`;
    dom.inlineEditor.style.top = `${lpos.y * state.zoom + state.panY - 17}px`;
    dom.inlineEditor.style.width = '110px';
    dom.inlineEditor.style.height = '34px';
    dom.inlineEditor.style.fontSize = '13px';
    dom.inlineEditor.style.paddingTop = '6px';
    dom.inlineEditor.style.color = '';
    dom.inlineEditor.classList.remove('node-overlay-mode');
    dom.inlineEditor.value = edge.label || '';
    dom.inlineEditor.classList.remove('hidden');
    dom.inlineEditor.focus();
    dom.inlineEditor.select();
  }

  function closeInlineEditor(commit = true) {
    if (!runtime.editingTarget) return;
    const target = runtime.editingTarget;
    runtime.editingTarget = null;
    dom.inlineEditor.classList.add('hidden');
    dom.inlineEditor.classList.remove('node-overlay-mode');
    dom.inlineEditor.style.color = '';
    dom.inlineEditor.style.paddingTop = '';
    dom.nodesLayer.querySelectorAll('.node-group.node-editing').forEach((g) => g.classList.remove('node-editing'));

    if (commit) {
      if (target.kind === 'node') {
        const node = getNode(target.id);
        if (node && node.text !== dom.inlineEditor.value) {
          node.text = dom.inlineEditor.value;
          A.autoResizeNodeForText(node);
          pushHistory();
        }
      } else if (target.kind === 'edge') {
        const edge = getEdge(target.id);
        const val = dom.inlineEditor.value.replace(/\n/g, ' ').trim();
        if (edge && (edge.label || '') !== val) {
          edge.label = val;
          A.syncEdgeBranchFromLabel(edge);
          pushHistory();
        }
      }
    }
    window.FlowCollab?.notifySelection(Array.from(state.selectedNodeIds), null);
    A.render();
  }

  dom.inlineEditor?.addEventListener('input', () => {
    if (runtime.editingTarget && runtime.editingTarget.kind === 'node') {
      const node = getNode(runtime.editingTarget.id);
      if (node) {
        node.text = dom.inlineEditor.value;
        A.autoResizeNodeForText(node);
        dom.inlineEditor.style.left = `${node.x * state.zoom + state.panX}px`;
        dom.inlineEditor.style.top = `${node.y * state.zoom + state.panY}px`;
        dom.inlineEditor.style.width = `${Math.max(90, node.width * state.zoom)}px`;
        dom.inlineEditor.style.height = `${Math.max(44, node.height * state.zoom)}px`;
      }
    }
  });
  dom.inlineEditor?.addEventListener('blur', () => closeInlineEditor(true));
  dom.inlineEditor?.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { e.preventDefault(); closeInlineEditor(true); }
    else if (
      e.key === 'Enter' &&
      (e.ctrlKey || e.metaKey || (runtime.editingTarget && runtime.editingTarget.kind === 'edge') ||
        (!e.shiftKey && runtime.editingTarget && runtime.editingTarget.kind === 'node' && getNode(runtime.editingTarget.id)?.type === 'oval'))
    ) {
      e.preventDefault();
      closeInlineEditor(true);
    }
    e.stopPropagation();
  });

  function findSmartSpawnPosition(shapeType, prefX, prefY) {
    const def = SHAPE_DEFAULTS[shapeType] || SHAPE_DEFAULTS.rect;
    const w = def.w, h = def.h;
    const nonJunc = state.nodes.filter((n) => n.type !== 'junction');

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

    const overlapsAny = (cx, cy) => {
      const x1 = cx - w / 2 - 14, y1 = cy - h / 2 - 14, x2 = cx + w / 2 + 14, y2 = cy + h / 2 + 14;
      return nonJunc.some((n) => x1 < n.x + n.width && x2 > n.x && y1 < n.y + n.height && y2 > n.y);
    };
    if (!overlapsAny(prefX, prefY)) return { x: prefX, y: prefY };
    for (let step = 1; step <= 12; step++) {
      for (const [ox, oy] of [[0, step * 90], [step * 200, 0], [-step * 200, 0], [step * 180, step * 80], [-step * 180, step * 80]]) {
        if (!overlapsAny(prefX + ox, prefY + oy)) return { x: prefX + ox, y: prefY + oy };
      }
    }
    const fallback = (state.nodes.length % 6) * 28;
    return { x: prefX + fallback, y: prefY + fallback };
  }

  // --- Palette Drag & Click ---
  document.querySelectorAll('.shape-item').forEach((item) => {
    item.addEventListener('click', () => {
      const rect = dom.svg.getBoundingClientRect();
      const center = screenToWorld(rect.left + rect.width / 2, rect.top + rect.height / 2);
      const shapeType = item.dataset.shape;
      const pos = findSmartSpawnPosition(shapeType, center.x, center.y);
      const node = addNode(shapeType, pos.x, pos.y);
      if (node && shapeType !== 'vartable' && shapeType !== 'connector') openInlineEditor(node.id);
    });
    item.addEventListener('dragstart', (e) => {
      runtime.draggingPayload = item.dataset.shape;
      e.dataTransfer.setData('text/plain', runtime.draggingPayload);
      e.dataTransfer.effectAllowed = 'copy';
    });
    item.addEventListener('dragend', () => {
      runtime.draggingPayload = null;
      dom.edgesLayer.querySelectorAll('.edge-path.edge-drop-highlight').forEach((el) => el.classList.remove('edge-drop-highlight'));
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
    dom.btnSnap?.classList.toggle('active', state.snapToGrid);
    showToast({ dots: 'Griglia a puntini', squares: 'Foglio a quadretti', none: 'Foglio bianco' }[next]);
  }

  document.getElementById('sidebar-btn-import')?.addEventListener('click', () => A.openImportCodeModal?.());
  document.getElementById('btn-cycle-grid-style')?.addEventListener('click', cycleGridStyle);
  document.getElementById('btn-open-onboarding-menu')?.addEventListener('click', () => window.FlowSettings?.openOnboarding());
  document.getElementById('btn-toggle-inspector')?.addEventListener('click', () => document.getElementById('inspector')?.classList.toggle('hidden'));
  document.getElementById('btn-close-inspector')?.addEventListener('click', () => document.getElementById('inspector')?.classList.add('hidden'));

  dom.canvasWrapper?.addEventListener('dragover', (e) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
    dom.edgesLayer.querySelectorAll('.edge-path.edge-drop-highlight').forEach((el) => el.classList.remove('edge-drop-highlight'));
    if (runtime.draggingPayload === 'vartable' || runtime.draggingPayload === 'prompt') return;
    const hitEdge = A.findEdgeAtPoint(screenToWorld(e.clientX, e.clientY), null, 20);
    if (hitEdge) dom.edgesLayer.querySelector(`.edge-group[data-edge-id="${hitEdge.edge.id}"] .edge-path`)?.classList.add('edge-drop-highlight');
  });

  dom.canvasWrapper?.addEventListener('dragleave', () => {
    dom.edgesLayer.querySelectorAll('.edge-path.edge-drop-highlight').forEach((el) => el.classList.remove('edge-drop-highlight'));
  });

  dom.canvasWrapper?.addEventListener('drop', (e) => {
    e.preventDefault();
    dom.edgesLayer.querySelectorAll('.edge-path.edge-drop-highlight').forEach((el) => el.classList.remove('edge-drop-highlight'));
    const payload = e.dataTransfer.getData('text/plain') || runtime.draggingPayload;
    runtime.draggingPayload = null;
    if (!payload || !SHAPE_DEFAULTS[payload]) return;
    const pt = screenToWorld(e.clientX, e.clientY);
    if (payload !== 'vartable' && payload !== 'prompt') {
      const hitEdge = A.findEdgeAtPoint(pt, null, 20);
      if (hitEdge) {
        const frag = insertFragmentIntoEdge(payload, hitEdge.edge);
        if (frag && frag.focusNode && payload !== 'connector') openInlineEditor(frag.focusNode.id);
        return;
      }
    }
    const node = addNode(payload, pt.x, pt.y);
    if (node && payload !== 'vartable' && payload !== 'connector') openInlineEditor(node.id);
  });

  // --- Port Quick Menu ---
  function openPortQuickMenu(nodeId, port, clientX, clientY) {
    runtime.quickMenuContext = { nodeId, port };
    dom.portQuickMenu.classList.remove('hidden');
    const rect = dom.canvasWrapper.getBoundingClientRect();
    const menuW = dom.portQuickMenu.offsetWidth || 182;
    const menuH = dom.portQuickMenu.offsetHeight || 345;
    dom.portQuickMenu.style.left = `${clamp(clientX - rect.left + 10, 8, rect.width - menuW - 8)}px`;
    dom.portQuickMenu.style.top = `${clamp(clientY - rect.top - 10, 8, rect.height - menuH - 8)}px`;
  }

  function closePortQuickMenu() {
    runtime.quickMenuContext = null;
    dom.portQuickMenu?.classList.add('hidden');
  }

  function executePortQuickAction(action) {
    if (!runtime.quickMenuContext) return;
    const { nodeId, port } = runtime.quickMenuContext;
    closePortQuickMenu();
    const sourceNode = getNode(nodeId);
    if (!sourceNode) return;

    const existingEdge = state.edges.find((e) => e.from === nodeId && e.fromPort === port);
    if (existingEdge) {
      const frag = insertFragmentIntoEdge(action, existingEdge);
      if (frag && frag.focusNode && action !== 'connector' && action !== 'end') openInlineEditor(frag.focusNode.id);
      return;
    }

    const p1 = A.getPortCoords(sourceNode, port);
    let targetX = sourceNode.x + sourceNode.width / 2;
    let targetTopY = sourceNode.y + sourceNode.height + 52;
    if (port === 'right') {
      targetX = p1.x + 140;
      targetTopY = (sourceNode.type === 'diamond' || sourceNode.type === 'for') ? (p1.y + 40) : (p1.y - 34);
    } else if (port === 'left') {
      targetX = p1.x - 140;
      targetTopY = (sourceNode.type === 'diamond' || sourceNode.type === 'for') ? (p1.y + 40) : (p1.y - 34);
    } else if (port === 'top') {
      targetX = p1.x;
      targetTopY = p1.y - 140;
    }

    const frag = buildFragment(action, targetX, targetTopY);
    resolveFragmentPortCollisions(frag, port, sourceNode, p1, new Set([sourceNode.id]));
    state.nodes.push(...frag.nodes);
    state.edges.push(...frag.edges);

    let autoBranch = null, autoLabel = '';
    if (sourceNode.type === 'diamond') {
      const truePort = sourceNode.truePort || 'right';
      const falsePort = sourceNode.falsePort || 'left';
      if (port === truePort) { autoBranch = 'V'; autoLabel = 'V'; }
      else if (port === falsePort) { autoBranch = 'F'; autoLabel = 'F'; }
    }
    state.edges.push(createEdgeData(sourceNode.id, port, frag.entryNode.id, frag.entryPort, { branch: autoBranch, label: autoLabel }));

    const isLoopHeaderBlock = sourceNode.type === 'for' || sourceNode.type === 'while_block' || sourceNode.type === 'dowhile_block';
    if (isLoopHeaderBlock && port === 'bottom' && action !== 'end' && action !== 'connector') {
      state.edges.push(createEdgeData(frag.exitNode.id, frag.exitPort, sourceNode.id, 'left', {
        isReturn: true, branch: frag.exitBranch || null, label: frag.exitBranch || '',
      }));
    }

    setSingleSelection(frag.focusNode.id);
    pushHistory();
    A.render();
    if (frag.focusNode && action !== 'connector' && action !== 'end') {
      const focusId = frag.focusNode.id;
      setTimeout(() => openInlineEditor(focusId), 0);
    }
  }

  dom.portQuickMenu?.querySelectorAll('button[data-action]').forEach((btn) => {
    btn.addEventListener('pointerdown', (e) => e.stopPropagation());
    btn.addEventListener('click', (e) => { e.stopPropagation(); executePortQuickAction(btn.dataset.action); });
  });

  // Single global contextmenu suppression outside text inputs
  document.addEventListener('contextmenu', (e) => {
    const tag = e.target && e.target.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || e.target?.isContentEditable) return;
    e.preventDefault();
  });

  document.addEventListener('pointerdown', (e) => {
    if (!runtime.quickMenuContext) return;
    if (e.target.closest && (e.target.closest('#port-quick-menu') || e.target.classList.contains('port'))) return;
    closePortQuickMenu();
  });

  // --- Canvas Pointer Interactions ---
  function startPan(e) {
    window.FlowCollab?.cancelFollow();
    dom.svg.classList.add('panning');
    runtime.interaction = {
      mode: 'pan', startX: e.clientX, startY: e.clientY, origPanX: state.panX, origPanY: state.panY,
    };
    dom.svg.setPointerCapture(e.pointerId);
  }

  dom.svg?.addEventListener('pointermove', (e) => {
    if (window.FlowCollab && window.FlowCollab.isActive()) {
      const pt = screenToWorld(e.clientX, e.clientY);
      window.FlowCollab.notifyPointerMove(pt.x, pt.y);
    }
  }, { passive: true });

  dom.svg?.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 && e.button !== 1) return;
    closeInlineEditor(true);
    closePortQuickMenu();
    closeContextMenu();
    dom.exportMenu?.classList.remove('open');

    if (e.altKey && e.button === 0 && window.FlowCollab && window.FlowCollab.isActive()) {
      e.preventDefault();
      const pt = screenToWorld(e.clientX, e.clientY);
      window.FlowCollab.sendPing(pt.x, pt.y);
      return;
    }

    const target = e.target;
    if (e.button === 1 || runtime.spacePressed) { startPan(e); return; }

    if (window.FlowCollab && window.FlowCollab.isReadOnly()) {
      const ng = target.closest ? target.closest('.node-group') : null;
      if (ng) { setSingleSelection(ng.dataset.nodeId); A.updateSelectionUI(); }
      else startPan(e);
      return;
    }

    const ioPill = target.closest ? target.closest('.io-quick-pill') : null;
    if (ioPill) {
      e.stopPropagation();
      const n = getNode(ioPill.dataset.nodeId);
      if (n) setNodeIoMode(n, n.type === 'output' ? 'input' : 'output');
      return;
    }

    if (target.classList.contains('edge-endpoint-handle')) {
      const edgeId = target.dataset.edgeId, end = target.dataset.end;
      const edge = getEdge(edgeId);
      if (!edge) return;
      const anchorNode = getNode(end === 'start' ? edge.to : edge.from);
      if (!anchorNode) return;
      const anchorPt = A.getPortCoords(anchorNode, end === 'start' ? edge.toPort : edge.fromPort);
      const pt = screenToWorld(e.clientX, e.clientY);
      const tempPath = createSvgEl('path', {
        class: 'temp-edge', d: `M ${anchorPt.x} ${anchorPt.y} L ${pt.x} ${pt.y}`, 'marker-end': 'url(#arrowhead-selected)',
      });
      dom.overlayLayer.innerHTML = '';
      dom.overlayLayer.appendChild(tempPath);
      dom.svg.classList.add('connecting');
      runtime.interaction = { mode: 'reconnect-edge', edgeId, end, anchorPt, tempPath };
      return;
    }

    if (target.classList.contains('edge-waypoint-handle')) {
      const edge = getEdge(target.dataset.edgeId);
      if (!edge) return;
      if (!Array.isArray(edge.waypoints) || edge.waypoints.length === 0) {
        const geom = A.computeEdgePath(edge);
        if (!geom || geom.points.length <= 2) return;
        edge.waypoints = geom.points.slice(1, -1).map((p) => ({ x: p.x, y: p.y }));
      }
      runtime.interaction = { mode: 'drag-waypoint', edgeId: edge.id, wpIdx: Number(target.dataset.wpIdx), moved: false };
      return;
    }

    if (target.classList.contains('edge-segment-handle')) {
      const edge = getEdge(target.dataset.edgeId);
      if (!edge) return;
      if (!Array.isArray(edge.waypoints) || edge.waypoints.length === 0) {
        const geom = A.computeEdgePath(edge);
        if (!geom || geom.points.length <= 2) return;
        edge.waypoints = geom.points.slice(1, -1).map((p) => ({ x: p.x, y: p.y }));
      }
      const segIdx = Number(target.dataset.segIdx);
      runtime.interaction = { mode: 'drag-segment', edgeId: edge.id, wpA: segIdx - 1, wpB: segIdx, segDir: target.dataset.segDir, moved: false };
      return;
    }

    if (target.classList.contains('port')) {
      const fromId = target.dataset.nodeId, fromPort = target.dataset.port;
      const fromNode = getNode(fromId);
      if (!fromNode) return;
      runtime.interaction = {
        mode: 'port-pending', fromId, fromPort,
        startPt: A.getPortCoords(fromNode, fromPort),
        startClientX: e.clientX, startClientY: e.clientY, tempPath: null,
      };
      return;
    }

    if (target.classList.contains('resize-handle')) {
      const node = getNode(target.dataset.nodeId);
      if (!node) return;
      runtime.interaction = {
        mode: 'resize', nodeId: node.id, handle: target.dataset.handle,
        startMouse: screenToWorld(e.clientX, e.clientY),
        orig: { x: node.x, y: node.y, w: node.width, h: node.height },
      };
      dom.svg.setPointerCapture(e.pointerId);
      return;
    }

    const nodeGroup = target.closest('.node-group');
    if (nodeGroup) {
      const nodeId = nodeGroup.dataset.nodeId;
      const node = getNode(nodeId);
      if (!node) return;
      state.selectedEdgeId = null;
      const wasAlreadyMultiSelected = !e.shiftKey && state.selectedNodeIds.size > 1 && state.selectedNodeIds.has(nodeId);
      if (e.shiftKey) {
        if (state.selectedNodeIds.has(nodeId)) state.selectedNodeIds.delete(nodeId);
        else state.selectedNodeIds.add(nodeId);
        syncPrimarySelection();
      } else if (!state.selectedNodeIds.has(nodeId)) {
        setSingleSelection(nodeId);
      }
      A.updateSelectionUI();

      const dragItems = [];
      for (const id of state.selectedNodeIds) {
        const n = getNode(id);
        if (n) dragItems.push({ id: n.id, origX: n.x, origY: n.y });
      }
      const dragSet = new Set(dragItems.map((d) => d.id));
      const internalEdges = state.edges
        .filter((ed) => dragSet.has(ed.from) && dragSet.has(ed.to) && Array.isArray(ed.waypoints) && ed.waypoints.length > 0)
        .map((ed) => ({ id: ed.id, origWps: ed.waypoints.map((w) => ({ x: w.x, y: w.y })) }));

      runtime.interaction = {
        mode: 'drag-node', nodeId, wasAlreadyMultiSelected, dragItems, dragSet, internalEdges,
        startMouse: screenToWorld(e.clientX, e.clientY), moved: false,
      };
      return;
    }

    const edgeGroup = target.closest('.edge-group');
    if (edgeGroup) {
      clearSelection();
      state.selectedEdgeId = edgeGroup.dataset.edgeId;
      A.updateSelectionUI();
      return;
    }

    if (!e.shiftKey) { clearSelection(); A.updateSelectionUI(); }
    const startPt = screenToWorld(e.clientX, e.clientY);
    const marqueeEl = createSvgEl('rect', { class: 'selection-marquee', x: startPt.x, y: startPt.y, width: 0, height: 0 });
    dom.overlayLayer.innerHTML = '';
    dom.overlayLayer.appendChild(marqueeEl);
    runtime.interaction = {
      mode: 'marquee', startPt, marqueeEl, additive: e.shiftKey, baseSelection: new Set(state.selectedNodeIds),
    };
  });

  window.addEventListener('pointermove', (e) => {
    const inter = runtime.interaction;
    if (!inter) return;

    const panSens = (window.FlowSettings && window.FlowSettings.get().panSensitivity) || 1;
    if (inter.mode === 'pan') {
      state.panX = inter.origPanX + (e.clientX - inter.startX) * panSens;
      state.panY = inter.origPanY + (e.clientY - inter.startY) * panSens;
      A.updateViewportTransform();
      return;
    }

    const pt = screenToWorld(e.clientX, e.clientY);

    if (inter.mode === 'marquee') {
      const x1 = Math.min(inter.startPt.x, pt.x), y1 = Math.min(inter.startPt.y, pt.y);
      const x2 = Math.max(inter.startPt.x, pt.x), y2 = Math.max(inter.startPt.y, pt.y);
      inter.marqueeEl.setAttribute('x', String(x1));
      inter.marqueeEl.setAttribute('y', String(y1));
      inter.marqueeEl.setAttribute('width', String(x2 - x1));
      inter.marqueeEl.setAttribute('height', String(y2 - y1));
      state.selectedNodeIds = new Set(inter.additive ? inter.baseSelection : []);
      for (const n of state.nodes) {
        if (n.x + n.width >= x1 && n.x <= x2 && n.y + n.height >= y1 && n.y <= y2) state.selectedNodeIds.add(n.id);
      }
      syncPrimarySelection();
      dom.nodesLayer.querySelectorAll('.node-group').forEach((g) => g.classList.toggle('selected', state.selectedNodeIds.has(g.dataset.nodeId)));
      return;
    }

    if (inter.mode === 'drag-node') {
      const primary = getNode(inter.nodeId);
      if (!primary) return;
      let dx = pt.x - inter.startMouse.x;
      let dy = pt.y - inter.startMouse.y;
      if (!inter.moved && (Math.abs(dx) > 3 || Math.abs(dy) > 3)) inter.moved = true;
      if (!inter.moved) return;

      runtime.alignGuides = [];
      const primaryOrig = inter.dragItems.find((d) => d.id === primary.id);
      if (primaryOrig && primary.type !== 'junction') {
        const rawCx = primaryOrig.origX + primary.width / 2 + dx;
        const targetX = Math.round(snap(rawCx) - primary.width / 2);
        const targetY = snap(primaryOrig.origY + dy);
        const cx = targetX + primary.width / 2, cy = targetY + primary.height / 2;
        const threshold = 12;
        let bestSnapX = null, bestSnapY = null;
        for (const other of state.nodes) {
          if (inter.dragSet.has(other.id) || other.type === 'junction') continue;
          const ocx = other.x + other.width / 2, ocy = other.y + other.height / 2;
          if (Math.abs(cx - ocx) <= threshold && (!bestSnapX || Math.abs(cx - ocx) < bestSnapX.dist)) {
            bestSnapX = { dist: Math.abs(cx - ocx), delta: ocx - cx, guidePos: ocx, min: Math.min(targetY, other.y), max: Math.max(targetY + primary.height, other.y + other.height) };
          }
          if (Math.abs(targetX - other.x) <= threshold && (!bestSnapX || Math.abs(targetX - other.x) < bestSnapX.dist)) {
            bestSnapX = { dist: Math.abs(targetX - other.x), delta: other.x - targetX, guidePos: other.x, min: Math.min(targetY, other.y), max: Math.max(targetY + primary.height, other.y + other.height) };
          }
          if (Math.abs(cy - ocy) <= threshold && (!bestSnapY || Math.abs(cy - ocy) < bestSnapY.dist)) {
            bestSnapY = { dist: Math.abs(cy - ocy), delta: ocy - cy, guidePos: ocy, min: Math.min(targetX, other.x), max: Math.max(targetX + primary.width, other.x + other.width) };
          }
          if (Math.abs(targetY - other.y) <= threshold && (!bestSnapY || Math.abs(targetY - other.y) < bestSnapY.dist)) {
            bestSnapY = { dist: Math.abs(targetY - other.y), delta: other.y - targetY, guidePos: other.y, min: Math.min(targetX, other.x), max: Math.max(targetX + primary.width, other.x + other.width) };
          }
        }
        if (bestSnapX) { dx = (targetX + bestSnapX.delta) - primaryOrig.origX; runtime.alignGuides.push({ type: 'v', pos: bestSnapX.guidePos, min: bestSnapX.min, max: bestSnapX.max }); }
        else dx = targetX - primaryOrig.origX;
        if (bestSnapY) { dy = (targetY + bestSnapY.delta) - primaryOrig.origY; runtime.alignGuides.push({ type: 'h', pos: bestSnapY.guidePos, min: bestSnapY.min, max: bestSnapY.max }); }
        else dy = targetY - primaryOrig.origY;
      }

      if (primaryOrig && primary.type === 'junction') {
        dx = (snap(primaryOrig.origX + primary.width / 2 + dx) - primary.width / 2) - primaryOrig.origX;
        dy = (snap(primaryOrig.origY + primary.height / 2 + dy) - primary.height / 2) - primaryOrig.origY;
      }

      for (const item of inter.dragItems) {
        const n = getNode(item.id);
        if (n) { n.x = Math.round(item.origX + dx); n.y = Math.round(item.origY + dy); }
      }
      const internalEdgeIds = new Set(inter.internalEdges.map((ie) => ie.id));
      for (const ie of inter.internalEdges) {
        const ed = getEdge(ie.id);
        if (ed) ed.waypoints = ie.origWps.map((w) => ({ x: Math.round(w.x + dx), y: Math.round(w.y + dy) }));
      }
      for (const ed of state.edges) {
        if (!internalEdgeIds.has(ed.id) && Array.isArray(ed.waypoints) && ed.waypoints.length > 0 && (inter.dragSet.has(ed.from) || inter.dragSet.has(ed.to))) {
          ed.waypoints = null;
        }
      }
      A.scheduleDragRender(true);
      return;
    }

    if (inter.mode === 'resize') {
      const node = getNode(inter.nodeId);
      if (!node) return;
      const dx = pt.x - inter.startMouse.x, dy = pt.y - inter.startMouse.y;
      const { x, y, w, h } = inter.orig;
      if (inter.handle.includes('e')) node.width = Math.max(60, snap(w + dx));
      if (inter.handle.includes('s')) node.height = Math.max(44, snap(h + dy));
      if (inter.handle.includes('w')) { const newX = Math.min(x + w - 60, snap(x + dx)); node.width = x + w - newX; node.x = newX; }
      if (inter.handle.includes('n')) { const newY = Math.min(y + h - 44, snap(y + dy)); node.height = y + h - newY; node.y = newY; }
      A.scheduleDragRender(true);
      return;
    }

    if (inter.mode === 'drag-waypoint') {
      const edge = getEdge(inter.edgeId);
      const wp = edge && Array.isArray(edge.waypoints) ? edge.waypoints[inter.wpIdx] : null;
      if (!wp) return;
      wp.x = snap(pt.x); wp.y = snap(pt.y);
      inter.moved = true;
      A.scheduleDragRender(false);
      return;
    }

    if (inter.mode === 'drag-segment') {
      const edge = getEdge(inter.edgeId);
      if (!edge || !Array.isArray(edge.waypoints)) return;
      const a = edge.waypoints[inter.wpA], b = edge.waypoints[inter.wpB];
      if (!a || !b) return;
      if (inter.segDir === 'h') { const y = snap(pt.y); a.y = y; b.y = y; }
      else { const x = snap(pt.x); a.x = x; b.x = x; }
      inter.moved = true;
      A.scheduleDragRender(false);
      return;
    }

    if (inter.mode === 'port-pending') {
      if (Math.hypot(e.clientX - inter.startClientX, e.clientY - inter.startClientY) > 5) {
        const tempPath = createSvgEl('path', {
          class: 'temp-edge', d: `M ${inter.startPt.x} ${inter.startPt.y} L ${pt.x} ${pt.y}`, 'marker-end': 'url(#arrowhead-selected)',
        });
        dom.overlayLayer.innerHTML = '';
        dom.overlayLayer.appendChild(tempPath);
        dom.svg.classList.add('connecting');
        inter.mode = 'connect';
        inter.tempPath = tempPath;
      }
      return;
    }

    if (inter.mode === 'connect' || inter.mode === 'reconnect-edge') {
      const startPt = inter.mode === 'connect' ? inter.startPt : inter.anchorPt;
      inter.tempPath.setAttribute('d', `M ${startPt.x} ${startPt.y} L ${pt.x} ${pt.y}`);
      dom.edgesLayer.querySelectorAll('.edge-path.edge-drop-highlight').forEach((el) => el.classList.remove('edge-drop-highlight'));
      const hitEdge = A.findEdgeAtPoint(pt, inter.edgeId || null, 16);
      if (hitEdge) dom.edgesLayer.querySelector(`.edge-group[data-edge-id="${hitEdge.edge.id}"] .edge-path`)?.classList.add('edge-drop-highlight');
    }
  });

  window.addEventListener('pointerup', (e) => {
    const inter = runtime.interaction;
    if (!inter) return;

    if (inter.mode === 'port-pending') {
      openPortQuickMenu(inter.fromId, inter.fromPort, e.clientX, e.clientY);
    } else if (inter.mode === 'marquee') {
      dom.overlayLayer.innerHTML = '';
      runtime.interaction = null;
      A.updateSelectionUI();
      return;
    } else if (inter.mode === 'pan') {
      dom.svg.classList.remove('panning');
    } else if (inter.mode === 'drag-node') {
      const moved = inter.moved;
      const collapseToId = (!moved && inter.wasAlreadyMultiSelected) ? inter.nodeId : null;
      runtime.alignGuides = [];
      runtime.interaction = null;
      if (moved) { pushHistory(); A.render(); }
      else if (collapseToId) { setSingleSelection(collapseToId); A.updateSelectionUI(); }
      return;
    } else if (inter.mode === 'resize') {
      pushHistory();
    } else if (inter.mode === 'drag-waypoint' || inter.mode === 'drag-segment') {
      if (inter.moved) pushHistory();
      A.render();
    } else if (inter.mode === 'connect' || inter.mode === 'reconnect-edge') {
      dom.svg.classList.remove('connecting');
      dom.overlayLayer.innerHTML = '';
      dom.edgesLayer.querySelectorAll('.edge-path.edge-drop-highlight').forEach((el) => el.classList.remove('edge-drop-highlight'));

      const pt = screenToWorld(e.clientX, e.clientY);
      const excludeNodeId = inter.mode === 'connect'
        ? inter.fromId
        : (inter.end === 'start' ? getEdge(inter.edgeId)?.to : getEdge(inter.edgeId)?.from);

      let targetNode = null;
      for (let i = state.nodes.length - 1; i >= 0; i--) {
        const n = state.nodes[i];
        if (n.id === excludeNodeId || n.type === 'vartable' || n.type === 'prompt') continue;
        if (pt.x >= n.x - 14 && pt.x <= n.x + n.width + 14 && pt.y >= n.y - 14 && pt.y <= n.y + n.height + 14) {
          targetNode = n; break;
        }
      }
      if (!targetNode && (inter.mode === 'connect' || inter.end === 'end')) {
        const hitEdge = A.findEdgeAtPoint(pt, inter.edgeId || null, 16);
        if (hitEdge) targetNode = A.splitEdgeWithJunction(hitEdge.edge, hitEdge.projX, hitEdge.projY);
      }

      if (targetNode) {
        const targetPort = targetNode.type === 'junction' ? 'top' : A.getClosestPort(targetNode, pt.x, pt.y);
        if (inter.mode === 'connect') {
          const fromNode = getNode(inter.fromId);
          let autoBranch = null, autoLabel = '';
          if (fromNode && fromNode.type === 'diamond') {
            if (inter.fromPort === (fromNode.truePort || 'right')) { autoBranch = 'V'; autoLabel = 'V'; }
            else if (inter.fromPort === (fromNode.falsePort || 'left')) { autoBranch = 'F'; autoLabel = 'F'; }
          }

          const isIf1Way = fromNode && fromNode.type === 'diamond' && (inter.fromPort === 'left' || inter.fromPort === 'right') && targetNode.type !== 'junction' && targetPort === 'bottom' && (targetNode.y + targetNode.height / 2) >= (fromNode.y + fromNode.height / 2 - 10);
          const isIf1WayRev = fromNode && fromNode.type !== 'junction' && inter.fromPort === 'bottom' && targetNode.type === 'diamond' && (targetPort === 'left' || targetPort === 'right') && (fromNode.y + fromNode.height / 2) >= (targetNode.y + targetNode.height / 2 - 10) && !state.edges.some((ed) => ed.from === targetNode.id && ed.fromPort === targetPort);
          const isIf2Way = fromNode && fromNode.type !== 'junction' && targetNode.type !== 'junction' && inter.fromPort === 'bottom' && targetPort === 'bottom';

          if (isIf1Way || isIf1WayRev) {
            const diam = isIf1Way ? fromNode : targetNode;
            const diamPort = isIf1Way ? inter.fromPort : targetPort;
            const proc = isIf1Way ? targetNode : fromNode;
            const br = diamPort === (diam.truePort || 'right') ? 'V' : (diamPort === (diam.falsePort || 'left') ? 'F' : null);
            const jx = snap(diam.x + diam.width / 2), jy = snap(proc.y + proc.height + 40);
            const junc = createNodeData('junction', jx, jy, '');
            state.nodes.push(junc);
            state.edges.push(
              createEdgeData(diam.id, diamPort, junc.id, diamPort === 'left' ? 'left' : 'right', { branch: br, label: br || '' }),
              createEdgeData(proc.id, 'bottom', junc.id, (proc.x + proc.width / 2) >= jx ? 'right' : 'left')
            );
            setSingleSelection(junc.id);
            pushHistory(); A.render();
            window.FlowSettings?.feedback?.('connect');
            showToast('Punto di incontro creato');
          } else if (isIf2Way) {
            const cx1 = fromNode.x + fromNode.width / 2, cx2 = targetNode.x + targetNode.width / 2;
            const jx = snap((cx1 + cx2) / 2), jy = snap(Math.max(fromNode.y + fromNode.height, targetNode.y + targetNode.height) + 40);
            const junc = createNodeData('junction', jx, jy, '');
            state.nodes.push(junc);
            state.edges.push(
              createEdgeData(fromNode.id, 'bottom', junc.id, cx1 <= jx ? 'left' : 'right'),
              createEdgeData(targetNode.id, 'bottom', junc.id, cx2 >= jx ? 'right' : 'left')
            );
            setSingleSelection(junc.id);
            pushHistory(); A.render();
            window.FlowSettings?.feedback?.('connect');
            showToast('Punto di incontro creato');
          } else {
            const isLoopBack = (targetNode.type === 'for' || targetNode.type === 'while_block' || targetNode.type === 'dowhile_block') && targetPort === 'left';
            const newEdge = createEdgeData(inter.fromId, inter.fromPort, targetNode.id, targetPort, { label: autoLabel, branch: autoBranch, isReturn: isLoopBack });
            state.edges.push(newEdge);
            clearSelection();
            state.selectedEdgeId = newEdge.id;
            pushHistory(); A.render();
          }
        } else {
          const edge = getEdge(inter.edgeId);
          if (edge) {
            if (inter.end === 'start') { edge.from = targetNode.id; edge.fromPort = targetPort; A.syncEdgeBranchFromLabel(edge); }
            else { edge.to = targetNode.id; edge.toPort = targetPort; }
            const dstType = getNode(edge.to)?.type;
            edge.isReturn = (dstType === 'for' || dstType === 'while_block' || dstType === 'dowhile_block') && edge.toPort === 'left';
            edge.waypoints = null;
            pushHistory(); A.render();
          }
        }
      } else {
        A.renderSelectionOverlay();
      }
    }

    try { dom.svg.releasePointerCapture(e.pointerId); } catch (_) {}
    runtime.interaction = null;
  });

  function cancelActiveInteraction() {
    if (!runtime.interaction) return;
    dom.svg.classList.remove('panning', 'connecting');
    dom.edgesLayer.querySelectorAll('.edge-path.edge-drop-highlight').forEach((el) => el.classList.remove('edge-drop-highlight'));
    runtime.alignGuides = [];
    runtime.interaction = null;
    dom.overlayLayer.innerHTML = '';
    A.renderSelectionOverlay();
  }

  window.addEventListener('pointercancel', cancelActiveInteraction);
  window.addEventListener('blur', () => {
    runtime.spacePressed = false;
    dom.svg?.classList.remove('space-pan');
    cancelActiveInteraction();
  });

  dom.svg?.addEventListener('dblclick', (e) => {
    const hitEl = document.elementFromPoint(e.clientX, e.clientY) || e.target;
    if (window.FlowCollab?.isReadOnly?.()) return;
    const nodeGroup = hitEl.closest ? hitEl.closest('.node-group') : null;
    if (nodeGroup) {
      setSingleSelection(nodeGroup.dataset.nodeId);
      A.updateSelectionUI();
      openInlineEditor(nodeGroup.dataset.nodeId);
      return;
    }
    const edgeGroup = hitEl.closest ? hitEl.closest('.edge-group') : null;
    if (edgeGroup) {
      clearSelection();
      state.selectedEdgeId = edgeGroup.dataset.edgeId;
      A.updateSelectionUI();
      openEdgeLabelEditor(edgeGroup.dataset.edgeId);
    }
  });

  dom.svg?.addEventListener('wheel', (e) => {
    e.preventDefault();
    closeInlineEditor(true);
    const rect = dom.svg.getBoundingClientRect();
    const mouseX = e.clientX - rect.left, mouseY = e.clientY - rect.top;
    const zoomSens = (window.FlowSettings && window.FlowSettings.get().zoomSensitivity) || 1;
    const step = 0.1 * zoomSens;
    const factor = e.deltaY < 0 ? (1 + step) : (1 / (1 + step));
    const newZoom = clamp(state.zoom * factor, 0.25, 3);
    const ratio = newZoom / state.zoom;
    state.panX = mouseX - (mouseX - state.panX) * ratio;
    state.panY = mouseY - (mouseY - state.panY) * ratio;
    state.zoom = newZoom;
    A.updateViewportTransform();
  }, { passive: false });

  // --- Zoom Controls ---
  function zoomBy(factor) {
    closeInlineEditor(true);
    const rect = dom.svg.getBoundingClientRect();
    const cx = rect.width / 2, cy = rect.height / 2;
    const newZoom = clamp(state.zoom * factor, 0.25, 3);
    const ratio = newZoom / state.zoom;
    state.panX = cx - (cx - state.panX) * ratio;
    state.panY = cy - (cy - state.panY) * ratio;
    state.zoom = newZoom;
    A.updateViewportTransform();
  }

  function zoomToFit() {
    closeInlineEditor(true);
    const rect = dom.svg.getBoundingClientRect();
    const bounds = A.computeContentBounds();
    if (!bounds) { state.panX = 0; state.panY = 0; state.zoom = 1; A.updateViewportTransform(); return; }
    const { minX, minY, maxX, maxY } = bounds;
    const pad = 60;
    const scale = clamp(Math.min(rect.width / Math.max(100, maxX - minX + pad * 2), rect.height / Math.max(100, maxY - minY + pad * 2)), 0.3, 1.5);
    state.zoom = scale;
    state.panX = rect.width / 2 - ((minX + maxX) / 2) * scale;
    state.panY = rect.height / 2 - ((minY + maxY) / 2) * scale;
    A.updateViewportTransform();
  }

  function focusAndSelectNode(nodeId) {
    const target = getNode(nodeId);
    if (!target) return;
    setSingleSelection(target.id);
    const rect = dom.svg.getBoundingClientRect();
    state.panX = rect.width / 2 - (target.x + target.width / 2) * state.zoom;
    state.panY = rect.height / 2 - (target.y + target.height / 2) * state.zoom;
    A.render();
  }

  dom.btnZoomIn?.addEventListener('click', () => zoomBy(1.15));
  dom.btnZoomOut?.addEventListener('click', () => zoomBy(0.85));
  dom.btnZoomFit?.addEventListener('click', zoomToFit);

  // --- Inspector Listeners ---
  dom.propType?.addEventListener('change', () => {
    const node = getNode(state.selectedNodeId);
    if (!node || node.type === 'vartable' || node.type === 'junction') return;
    const oldDef = SHAPE_DEFAULTS[node.type] || SHAPE_DEFAULTS.rect;
    const newType = dom.propType.value;
    const newDef = SHAPE_DEFAULTS[newType] || SHAPE_DEFAULTS.rect;
    const origCx = node.x + node.width / 2;
    node.type = newType;
    if (node.fill === oldDef.fill) node.fill = newDef.fill;
    if (node.stroke === oldDef.stroke) node.stroke = newDef.stroke;
    if (node.textColor === oldDef.textColor) node.textColor = newDef.textColor;
    if (newType === 'diamond') { node.truePort = node.truePort || 'right'; node.falsePort = node.falsePort || 'left'; }
    if (newType === 'connector') { node.width = newDef.w; node.height = newDef.h; if (!node.text) node.text = A.getNextConnectorNumber(); }
    else { node.width = Math.max(node.width, newDef.w); node.height = Math.max(node.height, newDef.h); }
    node.x = Math.round(origCx - node.width / 2);
    A.autoResizeNodeForText(node);
    pushHistory(); A.render();
    showToast('Tipo blocco cambiato');
  });

  dom.btnSwapVf?.addEventListener('click', () => {
    const node = getNode(state.selectedNodeId);
    if (!node || node.type !== 'diamond') return;
    const oldTrue = node.truePort || 'right', oldFalse = node.falsePort || 'left';
    node.truePort = oldFalse; node.falsePort = oldTrue;
    for (const edge of state.edges) {
      if (edge.from !== node.id) continue;
      const lbl = (edge.label || '').trim().toUpperCase();
      if (edge.branch === 'V' || lbl === 'V') { edge.branch = 'F'; edge.label = 'F'; }
      else if (edge.branch === 'F' || lbl === 'F') { edge.branch = 'V'; edge.label = 'V'; }
    }
    pushHistory(); A.render();
    showToast('Uscite V / F scambiate');
  });

  dom.propText?.addEventListener('input', () => { const n = getNode(state.selectedNodeId); if (n) { n.text = dom.propText.value; A.autoResizeNodeForText(n); A.render(); } });
  dom.propText?.addEventListener('change', () => pushHistory());
  dom.propFill?.addEventListener('input', () => { const n = getNode(state.selectedNodeId); if (n) { n.fill = dom.propFill.value; A.renderNodes(); } });
  dom.propFill?.addEventListener('change', () => pushHistory());
  dom.propStroke?.addEventListener('input', () => { const n = getNode(state.selectedNodeId); if (n) { n.stroke = dom.propStroke.value; A.renderNodes(); } });
  dom.propStroke?.addEventListener('change', () => pushHistory());
  dom.propTextColor?.addEventListener('input', () => { const n = getNode(state.selectedNodeId); if (n) { n.textColor = dom.propTextColor.value; A.renderNodes(); } });
  dom.propTextColor?.addEventListener('change', () => pushHistory());
  dom.propFontSize?.addEventListener('change', () => { const n = getNode(state.selectedNodeId); if (n) { n.fontSize = clamp(Number(dom.propFontSize.value) || 14, 10, 36); n.customFontSize = true; A.autoResizeNodeForText(n); pushHistory(); A.render(); } });
  dom.propStrokeWidth?.addEventListener('change', () => { const n = getNode(state.selectedNodeId); if (n) { n.strokeWidth = clamp(Number(dom.propStrokeWidth.value) || 2, 1, 8); pushHistory(); A.render(); } });
  dom.propWidth?.addEventListener('change', () => { const n = getNode(state.selectedNodeId); if (n) { n.width = clamp(Number(dom.propWidth.value) || 160, 50, 800); pushHistory(); A.render(); } });
  dom.propHeight?.addEventListener('change', () => { const n = getNode(state.selectedNodeId); if (n) { n.height = clamp(Number(dom.propHeight.value) || 80, 40, 600); pushHistory(); A.render(); } });

  document.querySelectorAll('#color-swatches .swatch').forEach((btn) => {
    btn.addEventListener('click', () => { const n = getNode(state.selectedNodeId); if (n) { n.fill = btn.dataset.fill; n.stroke = btn.dataset.stroke; pushHistory(); A.render(); } });
  });
  dom.btnDuplicateNode?.addEventListener('click', duplicateSelectedNode);
  dom.btnDeleteNode?.addEventListener('click', deleteSelected);
  dom.btnMultiDuplicate?.addEventListener('click', duplicateSelectedNode);
  dom.btnMultiDelete?.addEventListener('click', deleteSelected);

  document.querySelectorAll('#inspector-multi button[data-align]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const nodes = Array.from(state.selectedNodeIds).map(getNode).filter((n) => n && n.type !== 'junction');
      if (nodes.length < 2) return;
      const mode = btn.dataset.align;
      if (mode === 'left') { const minX = Math.min(...nodes.map((n) => n.x)); nodes.forEach((n) => { n.x = snap(minX); }); }
      else if (mode === 'right') { const maxR = Math.max(...nodes.map((n) => n.x + n.width)); nodes.forEach((n) => { n.x = snap(maxR - n.width); }); }
      else if (mode === 'center-x') { const avg = nodes.reduce((s, n) => s + n.x + n.width / 2, 0) / nodes.length; nodes.forEach((n) => { n.x = snap(avg - n.width / 2); }); }
      else if (mode === 'top') { const minY = Math.min(...nodes.map((n) => n.y)); nodes.forEach((n) => { n.y = snap(minY); }); }
      else if (mode === 'center-y') { const avg = nodes.reduce((s, n) => s + n.y + n.height / 2, 0) / nodes.length; nodes.forEach((n) => { n.y = snap(avg - n.height / 2); }); }
      else if (mode === 'dist-v' && nodes.length >= 3) {
        nodes.sort((a, b) => a.y - b.y);
        const gap = Math.max(20, (nodes[nodes.length - 1].y + nodes[nodes.length - 1].height - nodes[0].y - nodes.reduce((s, n) => s + n.height, 0)) / (nodes.length - 1));
        let curY = nodes[0].y;
        nodes.forEach((n) => { n.y = snap(curY); curY += n.height + gap; });
      }
      const movedSet = new Set(nodes.map((n) => n.id));
      state.edges.forEach((e) => { if (movedSet.has(e.from) || movedSet.has(e.to)) e.waypoints = null; });
      pushHistory(); A.render();
    });
  });

  document.querySelectorAll('#multi-color-swatches .swatch').forEach((btn) => {
    btn.addEventListener('click', () => {
      let changed = false;
      for (const id of state.selectedNodeIds) {
        const n = getNode(id);
        if (!n || n.type === 'junction' || n.type === 'vartable' || n.type === 'prompt') continue;
        n.fill = btn.dataset.fill; n.stroke = btn.dataset.stroke; changed = true;
      }
      if (changed) { pushHistory(); A.render(); }
    });
  });

  function reverseSelectedEdge() {
    const edge = getEdge(state.selectedEdgeId);
    if (!edge) return;
    [edge.from, edge.to] = [edge.to, edge.from];
    [edge.fromPort, edge.toPort] = [edge.toPort, edge.fromPort];
    edge.isReturn = false;
    A.syncEdgeBranchFromLabel(edge);
    if (Array.isArray(edge.waypoints)) edge.waypoints.reverse();
    pushHistory(); A.render();
    showToast('Verso della freccia invertito');
  }

  dom.edgeLabelInput?.addEventListener('input', () => { const e = getEdge(state.selectedEdgeId); if (e) { e.label = dom.edgeLabelInput.value; A.syncEdgeBranchFromLabel(e); A.renderEdges(); } });
  dom.edgeLabelInput?.addEventListener('change', () => pushHistory());
  dom.edgeStyleSelect?.addEventListener('change', () => { const e = getEdge(state.selectedEdgeId); if (e) { e.style = dom.edgeStyleSelect.value; e.waypoints = null; pushHistory(); A.render(); } });
  dom.edgeArrowSelect?.addEventListener('change', () => { const e = getEdge(state.selectedEdgeId); if (e) { e.arrow = dom.edgeArrowSelect.value; pushHistory(); A.renderEdges(); } });
  dom.btnReverseEdge?.addEventListener('click', reverseSelectedEdge);
  dom.btnResetEdgeRoute?.addEventListener('click', () => { const e = getEdge(state.selectedEdgeId); if (e) { e.waypoints = null; pushHistory(); A.render(); showToast('Percorso automatico ripristinato'); } });
  dom.selectArrowMode?.addEventListener('change', () => { state.arrowMode = dom.selectArrowMode.value; pushHistory(); A.renderEdges(); });
  dom.edgeColorInput?.addEventListener('input', () => { const e = getEdge(state.selectedEdgeId); if (e) { e.stroke = dom.edgeColorInput.value; A.renderEdges(); } });
  dom.edgeColorInput?.addEventListener('change', () => pushHistory());
  dom.edgeDashedSelect?.addEventListener('change', () => { const e = getEdge(state.selectedEdgeId); if (e) { e.dashed = dom.edgeDashedSelect.value === 'dashed'; pushHistory(); A.renderEdges(); } });
  dom.btnDeleteEdge?.addEventListener('click', deleteSelected);

  // --- Topbar Actions & File I/O ---
  dom.docTitleInput?.addEventListener('input', () => {
    if (guardReadOnly()) { dom.docTitleInput.value = state.title; return; }
    state.title = dom.docTitleInput.value.trim() || 'Nuovo Flowchart';
    window.FlowCollab?.setDesktopWindowTitle?.(state.title);
    autosave();
  });
  dom.docTitleInput?.addEventListener('change', () => { if (!guardReadOnly()) pushHistory(); });
  dom.btnUndo?.addEventListener('click', undo);
  dom.btnRedo?.addEventListener('click', redo);
  dom.btnAutoLayout?.addEventListener('click', () => A.autoLayoutFlowchart());

  dom.btnSnap?.addEventListener('click', () => {
    const cfg = window.FlowSettings ? window.FlowSettings.get() : null;
    const turnOn = !(cfg ? cfg.gridStyle !== 'none' : state.snapToGrid);
    state.snapToGrid = turnOn;
    dom.btnSnap.classList.toggle('active', turnOn);
    if (window.FlowSettings) {
      if (turnOn) window.FlowSettings.set('gridStyle', (cfg && cfg.lastGridStyle && cfg.lastGridStyle !== 'none') ? cfg.lastGridStyle : 'dots');
      else { if (cfg && cfg.gridStyle !== 'none') window.FlowSettings.set('lastGridStyle', cfg.gridStyle); window.FlowSettings.set('gridStyle', 'none'); }
    }
    showToast(turnOn ? 'Griglia attiva' : 'Griglia nascosta');
  });

  dom.btnNew?.addEventListener('click', () => {
    closeInlineEditor(true);
    if (state.nodes.length > 0) syncCurrentDocToProjects(serializeDocument());
    A.createBlankProject?.(false);
  });
  dom.btnSave?.addEventListener('click', saveToFile);
  dom.btnOpen?.addEventListener('click', () => { dom.fileInput.value = ''; dom.fileInput.click(); });
  dom.fileInput?.addEventListener('change', (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try { loadDocumentObject(JSON.parse(String(reader.result)), true); showToast(`Aperto: ${file.name}`); }
      catch (_) { showToast('Impossibile aprire il file: usa un file .flowdraw o .json valido.'); }
    };
    reader.readAsText(file);
  });

  // --- Export Menus & Actions ---
  const btnMoreMenu = document.getElementById('btn-more-menu');
  const moreMenu = document.getElementById('more-menu');
  dom.btnExportMenu?.addEventListener('click', (e) => { e.stopPropagation(); moreMenu?.classList.remove('open'); dom.exportMenu?.classList.toggle('open'); });
  btnMoreMenu?.addEventListener('click', (e) => { e.stopPropagation(); dom.exportMenu?.classList.remove('open'); moreMenu?.classList.toggle('open'); });
  document.addEventListener('click', () => { dom.exportMenu?.classList.remove('open'); moreMenu?.classList.remove('open'); });

  dom.btnExportSvg?.addEventListener('click', () => {
    closeInlineEditor(true);
    const res = A.buildStandaloneSvgString();
    if (!res) { showToast('Aggiungi almeno una figura prima di esportare'); return; }
    const url = URL.createObjectURL(new Blob([res.svgString], { type: 'image/svg+xml;charset=utf-8' }));
    const a = document.createElement('a'); a.href = url; a.download = `${sanitizeFilename(state.title)}.svg`;
    document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
    showToast('SVG esportato');
  });

  dom.btnExportPng?.addEventListener('click', () => {
    closeInlineEditor(true);
    const res = A.buildStandaloneSvgString();
    if (!res) { showToast('Aggiungi almeno una figura prima di esportare'); return; }
    const scale = 2, img = new Image();
    const url = URL.createObjectURL(new Blob([res.svgString], { type: 'image/svg+xml;charset=utf-8' }));
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = res.width * scale; canvas.height = res.height * scale;
      const ctx = canvas.getContext('2d');
      ctx.scale(scale, scale); ctx.drawImage(img, 0, 0);
      URL.revokeObjectURL(url);
      canvas.toBlob((pngBlob) => {
        if (!pngBlob) return;
        const pngUrl = URL.createObjectURL(pngBlob);
        const a = document.createElement('a'); a.href = pngUrl; a.download = `${sanitizeFilename(state.title)}.png`;
        document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(pngUrl);
        showToast('PNG esportato');
      }, 'image/png');
    };
    img.onerror = () => { URL.revokeObjectURL(url); showToast('Errore durante esportazione PNG'); };
    img.src = url;
  });

  let lastMermaidCode = '';
  function openMermaidExport() {
    closeInlineEditor(true);
    if (state.nodes.length === 0) { showToast('Aggiungi almeno una figura prima di esportare'); return; }
    lastMermaidCode = window.FlowCodegen.exportMermaid(serializeDocument());
    if (dom.mermaidOutput) dom.mermaidOutput.textContent = lastMermaidCode;
    dom.mermaidModal?.classList.remove('hidden');
  }
  dom.btnExportMermaid?.addEventListener('click', openMermaidExport);
  dom.btnCloseMermaid?.addEventListener('click', () => dom.mermaidModal?.classList.add('hidden'));
  dom.mermaidModal?.addEventListener('click', (e) => { if (e.target === dom.mermaidModal) dom.mermaidModal.classList.add('hidden'); });
  dom.btnCopyMermaid?.addEventListener('click', async () => {
    if (!lastMermaidCode) return;
    try { await navigator.clipboard.writeText(lastMermaidCode); } catch (_) {}
    showToast('Codice Mermaid copiato negli appunti');
  });
  dom.btnDownloadMermaid?.addEventListener('click', () => {
    if (!lastMermaidCode) return;
    const url = URL.createObjectURL(new Blob([lastMermaidCode], { type: 'text/plain;charset=utf-8' }));
    const a = document.createElement('a'); a.href = url; a.download = `${sanitizeFilename(state.title)}.mmd`;
    document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
    showToast('File .mmd scaricato');
  });
  dom.btnShareQuick?.addEventListener('click', () => window.FlowSettings?.openShareModal());

  function printDiagramOrReport() {
    closeInlineEditor(true);
    const res = A.buildStandaloneSvgString();
    if (!res) { showToast('Aggiungi almeno un blocco'); return; }
    const esc = (s) => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const sc = window.FlowSettings?.getSchoolConfig?.();
    const studentName = sc?.studentName || '';
    const className = sc?.name || '';
    const dateStr = new Date().toLocaleDateString('it-IT', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
    const cfg = window.FlowSettings ? window.FlowSettings.get() : {};
    const codeLang = (cfg.defaultCodeLang === 'python') ? 'python' : 'c';
    const genCode = (state.codeMode === 'practice' && state.codeDrafts?.[codeLang])
      ? state.codeDrafts[codeLang]
      : (window.FlowCodegen?.generate ? (window.FlowCodegen.generate(serializeDocument(), codeLang, { decimalSeparator: cfg.decimalSeparator || '.', cMainStyle: cfg.cMainStyle || 'simple' }).code || '') : '');
    const simLog = A.getLastSimLog ? A.getLastSimLog() : [];
    const html = `<!DOCTYPE html><html lang="it"><head><title>${esc(state.title)}</title><style>
      body{margin:0;padding:24px;font-family:Inter,Arial,sans-serif;color:#0f172a;line-height:1.45;}
      .rep-head{display:flex;justify-content:space-between;align-items:flex-end;border-bottom:2px solid #cbd5e1;padding-bottom:10px;margin-bottom:16px;}
      .rep-head h1{margin:0;font-size:20px;}
      .rep-meta{font-size:12px;color:#475569;text-align:right;}
      .rep-sec{margin:16px 0;}
      .rep-sec h2{font-size:13px;text-transform:uppercase;letter-spacing:.04em;color:#475569;margin:0 0 8px;}
      .rep-box{padding:10px 12px;border:1px solid #cbd5e1;border-radius:6px;background:#f8fafc;white-space:pre-wrap;font-size:13px;}
      .rep-svg{text-align:center;border:1px solid #e2e8f0;border-radius:8px;padding:12px;}
      .rep-svg svg{max-width:100%;height:auto;}
      pre{background:#f1f5f9;border:1px solid #cbd5e1;border-radius:6px;padding:10px 12px;font-size:11.5px;overflow-x:auto;white-space:pre-wrap;}
      @media print{body{padding:0;}.rep-sec{break-inside:avoid;}}
    </style></head><body>
      <div class="rep-head">
        <div><h1>${esc(state.title)}</h1></div>
        <div class="rep-meta">${studentName ? `<strong>Studente:</strong> ${esc(studentName)}<br>` : ''}${className ? `<strong>Classe:</strong> ${esc(className)}<br>` : ''}<strong>Data:</strong> ${esc(dateStr)}</div>
      </div>
      ${state.problemText ? `<div class="rep-sec"><h2>Traccia</h2><div class="rep-box">${esc(state.problemText)}</div></div>` : ''}
      <div class="rep-sec"><h2>Diagramma di Flusso</h2><div class="rep-svg">${res.svgString}</div></div>
      ${genCode ? `<div class="rep-sec"><h2>Codice (${codeLang.toUpperCase()})</h2><pre>${esc(genCode)}</pre></div>` : ''}
      ${simLog.length ? `<div class="rep-sec"><h2>Ultimo Log di Esecuzione</h2><pre>${esc(simLog.map((l) => l.text).join('\n'))}</pre></div>` : ''}
    </body></html>`;
    let frame = document.getElementById('flowdraw-print-frame');
    if (frame) frame.remove();
    frame = document.createElement('iframe');
    frame.id = 'flowdraw-print-frame';
    frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden;';
    document.body.appendChild(frame);
    const doc = frame.contentDocument || frame.contentWindow?.document;
    if (!doc) { showToast('Impossibile stampare'); return; }
    doc.open(); doc.write(html); doc.close();
    setTimeout(() => { try { frame.contentWindow.focus(); frame.contentWindow.print(); } catch (_) { showToast('Impossibile stampare'); } }, 120);
  }
  dom.btnPrintDiagram?.addEventListener('click', printDiagramOrReport);

  // --- Minimap Drag ---
  let minimapDragging = false;
  function panFromMinimapEvent(e) {
    const mt = A.getMinimapTransform();
    if (!mt || !dom.minimapSvg) return;
    const mRect = dom.minimapSvg.getBoundingClientRect();
    const mx = ((e.clientX - mRect.left) / mRect.width) * 180;
    const my = ((e.clientY - mRect.top) / mRect.height) * 120;
    const worldX = (mx - mt.offX) / mt.scale, worldY = (my - mt.offY) / mt.scale;
    const cRect = dom.svg.getBoundingClientRect();
    state.panX = cRect.width / 2 - worldX * state.zoom;
    state.panY = cRect.height / 2 - worldY * state.zoom;
    A.updateViewportTransform();
  }
  dom.minimapSvg?.addEventListener('pointerdown', (e) => { e.stopPropagation(); minimapDragging = true; dom.minimapSvg.setPointerCapture(e.pointerId); panFromMinimapEvent(e); });
  dom.minimapSvg?.addEventListener('pointermove', (e) => { if (minimapDragging) panFromMinimapEvent(e); });
  dom.minimapSvg?.addEventListener('pointerup', (e) => { minimapDragging = false; try { dom.minimapSvg.releasePointerCapture(e.pointerId); } catch (_) {} });
  dom.btnToggleMinimap?.addEventListener('click', () => {
    if (window.FlowSettings) {
      const next = !window.FlowSettings.get().showMinimap;
      window.FlowSettings.set('showMinimap', next);
      if (next) A.renderMinimap();
    } else if (dom.minimapBox) {
      dom.minimapBox.classList.toggle('hidden');
      A.renderMinimap();
    }
  });

  // --- Live Validation Status Badge ---
  let validationTimer = null;
  let lastValidationIssue = null;
  function scheduleValidationCheck() {
    clearTimeout(validationTimer);
    validationTimer = setTimeout(runValidationCheck, 220);
  }
  function runValidationCheck() {
    if (!dom.statusCounts || !dom.statusValidText || !dom.statusValidationPill) return;
    const nCnt = state.nodes.filter((n) => n.type !== 'junction').length;
    const eCnt = state.edges.length;
    dom.statusCounts.textContent = `${nCnt} ${nCnt === 1 ? 'blocco' : 'blocchi'} · ${eCnt} ${eCnt === 1 ? 'freccia' : 'frecce'}`;
    if (nCnt === 0) {
      lastValidationIssue = null;
      dom.statusValidText.textContent = 'Vuoto';
      dom.statusValidationPill.className = 'status-pill';
      dom.statusValidationPill.title = 'Aggiungi blocchi per iniziare';
      return;
    }
    const res = window.FlowCodegen ? window.FlowCodegen.compileToIR(serializeDocument()) : { ok: true };
    if (res.ok) {
      lastValidationIssue = null;
      dom.statusValidText.textContent = '✓ Pronto';
      dom.statusValidationPill.className = 'status-pill valid';
      dom.statusValidationPill.title = 'Flowchart valido! Clicca per avviare il Simulatore.';
    } else {
      lastValidationIssue = res;
      dom.statusValidText.textContent = '⚠ Da completare';
      dom.statusValidationPill.className = 'status-pill warn';
      dom.statusValidationPill.title = res.error;
    }
  }
  dom.statusValidationPill?.addEventListener('click', () => {
    if (state.nodes.length === 0) { A.showHomeView?.(window.FlowSettings?.isSchoolBlocked?.('templates') ? 'projects' : 'templates'); return; }
    if (lastValidationIssue) {
      state.errorNodeId = lastValidationIssue.nodeId || null;
      if (lastValidationIssue.nodeId && getNode(lastValidationIssue.nodeId)) focusAndSelectNode(lastValidationIssue.nodeId);
      else A.renderNodes();
      showToast(lastValidationIssue.error);
    } else {
      A.openSimulator?.(false);
    }
  });

  // --- Right-Click Context Menu ---
  function closeContextMenu() { dom.contextMenu?.classList.add('hidden'); }
  function openContextMenu(clientX, clientY, items) {
    if (!dom.contextMenu) return;
    dom.contextMenu.innerHTML = '';
    for (const it of items) {
      if (it.divider) { const hr = document.createElement('div'); hr.className = 'ctx-divider'; dom.contextMenu.appendChild(hr); continue; }
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `ctx-item${it.danger ? ' danger' : ''}`;
      btn.innerHTML = `<span>${it.label}</span>${it.kbd ? `<kbd>${it.kbd}</kbd>` : ''}`;
      btn.addEventListener('click', (ev) => { ev.stopPropagation(); closeContextMenu(); it.action(); });
      dom.contextMenu.appendChild(btn);
    }
    dom.contextMenu.classList.remove('hidden');
    const rect = dom.canvasWrapper.getBoundingClientRect();
    dom.contextMenu.style.left = `${clamp(clientX - rect.left, 8, rect.width - (dom.contextMenu.offsetWidth || 210) - 8)}px`;
    dom.contextMenu.style.top = `${clamp(clientY - rect.top, 8, rect.height - (dom.contextMenu.offsetHeight || 220) - 8)}px`;
  }

  dom.svg?.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    closeInlineEditor(true); closePortQuickMenu(); dom.exportMenu?.classList.remove('open');
    const hitEl = document.elementFromPoint(e.clientX, e.clientY) || e.target;
    if (window.FlowCollab?.isReadOnly?.()) return;
    const nodeGroup = hitEl.closest ? hitEl.closest('.node-group') : null;
    if (nodeGroup) {
      const nodeId = nodeGroup.dataset.nodeId;
      const node = getNode(nodeId);
      if (!node) return;
      if (!state.selectedNodeIds.has(nodeId)) { setSingleSelection(nodeId); A.updateSelectionUI(); }
      const items = [];
      if (node.type !== 'junction' && node.type !== 'vartable') items.push({ label: 'Modifica testo', kbd: 'Invio', action: () => openInlineEditor(nodeId) });
      if (node.type === 'input' || node.type === 'output' || node.type === 'parallelogram') {
        const nextMode = node.type === 'output' ? 'input' : 'output';
        items.push({ label: nextMode === 'input' ? "Cambia in Input '" : 'Cambia in Output °', kbd: 'T', action: () => setNodeIoMode(node, nextMode) });
      }
      if (node.type === 'diamond') items.push({ label: 'Inverti Vero / Falso', action: () => dom.btnSwapVf.click() });
      if (!['junction', 'vartable', 'note', 'prompt'].includes(node.type)) {
        const hasBp = state.breakpoints.has(nodeId);
        items.push({
          label: hasBp ? 'Rimuovi breakpoint' : 'Imposta breakpoint',
          kbd: 'F9',
          action: () => {
            if (hasBp) state.breakpoints.delete(nodeId); else state.breakpoints.add(nodeId);
            A.renderNodes();
            showToast(hasBp ? 'Breakpoint rimosso' : 'Breakpoint impostato');
          },
        });
      }
      items.push({ label: 'Copia', kbd: 'Ctrl+C', action: copySelection });
      items.push({ label: 'Duplica', kbd: 'Ctrl+D', action: duplicateSelectedNode });
      items.push({
        label: 'Porta in primo piano',
        action: () => {
          const idx = state.nodes.findIndex((n) => n.id === nodeId);
          if (idx >= 0) { const [item] = state.nodes.splice(idx, 1); state.nodes.push(item); pushHistory(); A.render(); }
        },
      });
      items.push({ divider: true }, { label: 'Elimina', kbd: 'Canc', danger: true, action: deleteSelected });
      openContextMenu(e.clientX, e.clientY, items);
      return;
    }

    const edgeGroup = hitEl.closest ? hitEl.closest('.edge-group') : null;
    if (edgeGroup) {
      clearSelection(); state.selectedEdgeId = edgeGroup.dataset.edgeId; A.updateSelectionUI();
      openContextMenu(e.clientX, e.clientY, [
        { label: 'Modifica etichetta', action: () => openEdgeLabelEditor(edgeGroup.dataset.edgeId) },
        { label: 'Inverti verso', kbd: 'R', action: reverseSelectedEdge },
        { label: 'Ripristina percorso automatico', action: () => dom.btnResetEdgeRoute.click() },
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
    if (runtime.clipboard && runtime.clipboard.nodes.length > 0) items.push({ label: 'Incolla', kbd: 'Ctrl+V', action: pasteSelection });
    items.push(
      ...(window.FlowSettings?.isToolEnabled?.('autoLayout') !== false
        ? [{ label: 'Riordina automaticamente', kbd: 'Ctrl+Shift+L', action: () => A.autoLayoutFlowchart() }]
        : []),
      { label: 'Seleziona tutto', kbd: 'Ctrl+A', action: () => { state.selectedEdgeId = null; state.selectedNodeIds.clear(); state.nodes.forEach((n) => { if (n.type !== 'junction') state.selectedNodeIds.add(n.id); }); syncPrimarySelection(); A.updateSelectionUI(); } },
      { label: 'Adatta alla finestra', kbd: 'Ctrl+0', action: zoomToFit }
    );
    openContextMenu(e.clientX, e.clientY, items);
  });

  document.addEventListener('pointerdown', (e) => {
    if (dom.contextMenu && !dom.contextMenu.classList.contains('hidden')) {
      if (!e.target.closest || !e.target.closest('#context-menu')) closeContextMenu();
    }
  });

  // --- Modals & Keyboard Shortcuts ---
  function getAllModals() {
    return [dom.importCodeModal, dom.mermaidModal, dom.cmdPaletteModal, document.getElementById('settings-modal'), document.getElementById('notes-binder-modal'), document.getElementById('share-modal')].filter(Boolean);
  }
  function isAnyModalOpen() { return getAllModals().some((m) => !m.classList.contains('hidden')); }
  function closeAllModals() { getAllModals().forEach((m) => m.classList.add('hidden')); }

  document.addEventListener('keydown', (e) => {
    const activeTag = document.activeElement ? document.activeElement.tagName : '';
    const isTyping = activeTag === 'INPUT' || activeTag === 'TEXTAREA' || activeTag === 'SELECT';

    if ((e.ctrlKey || e.metaKey) && (e.key.toLowerCase() === 'k' || e.key === '/')) {
      e.preventDefault();
      if (dom.cmdPaletteModal && !dom.cmdPaletteModal.classList.contains('hidden')) A.closeCommandPalette?.();
      else { closeAllModals(); A.openCommandPalette?.(); }
      return;
    }
    if (isAnyModalOpen()) { if (e.key === 'Escape') { e.preventDefault(); closeAllModals(); } return; }
    if (A.isHomeVisible?.()) return;

    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); saveToFile(); return; }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'o') { e.preventDefault(); dom.fileInput.value = ''; dom.fileInput.click(); return; }
    if (e.key === 'F5') { e.preventDefault(); A.openSimulator?.(true); return; }
    if (e.key === 'F9' && state.selectedNodeId) {
      e.preventDefault();
      const nid = state.selectedNodeId;
      if (state.breakpoints.has(nid)) state.breakpoints.delete(nid); else state.breakpoints.add(nid);
      A.renderNodes();
      return;
    }
    if (e.key === 'F10') {
      e.preventDefault();
      const simPanel = document.getElementById('sim-panel');
      if (simPanel && !simPanel.classList.contains('hidden')) A.simStepAction?.();
      else { A.openSimulator?.(false); A.simStepAction?.(); }
      return;
    }
    if (isTyping) return;

    if (runtime.quickMenuContext) {
      if (e.key === 'Escape') { e.preventDefault(); closePortQuickMenu(); return; }
      const act = { p: 'rect', i: 'input', o: 'output', r: 'diamond', f: 'for', c: 'connector', x: 'end' }[e.key.toLowerCase()];
      const allowed = window.FlowSettings ? new Set(window.FlowSettings.get().quickMenuItems || []) : null;
      if (act && (!allowed || allowed.has(act))) { e.preventDefault(); executePortQuickAction(act); return; }
    }

    if (e.key === 'Escape') { closeContextMenu(); if (state.selectedNodeIds.size > 0 || state.selectedEdgeId) { e.preventDefault(); clearSelection(); A.updateSelectionUI(); } return; }
    if (e.code === 'Space') { e.preventDefault(); runtime.spacePressed = true; dom.svg.classList.add('space-pan'); return; }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'a') { e.preventDefault(); state.selectedEdgeId = null; state.selectedNodeIds.clear(); state.nodes.forEach((n) => { if (n.type !== 'junction') state.selectedNodeIds.add(n.id); }); syncPrimarySelection(); A.updateSelectionUI(); return; }
    if (((e.ctrlKey || e.metaKey) && e.key === '0') || (e.shiftKey && e.key === '!')) { e.preventDefault(); zoomToFit(); return; }
    if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'l') { e.preventDefault(); if (!guardReadOnly()) A.autoLayoutFlowchart(); return; }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'c') { e.preventDefault(); copySelection(); return; }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'v') { e.preventDefault(); pasteSelection(); return; }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); if (e.shiftKey) redo(); else undo(); return; }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') { e.preventDefault(); redo(); return; }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'd') { e.preventDefault(); if (!guardReadOnly()) duplicateSelectedNode(); return; }

    if (e.key.toLowerCase() === 't' && !e.ctrlKey && !e.metaKey && state.selectedNodeId) {
      const sel = getNode(state.selectedNodeId);
      if (sel && (sel.type === 'input' || sel.type === 'output' || sel.type === 'parallelogram')) { e.preventDefault(); setNodeIoMode(sel, sel.type === 'output' ? 'input' : 'output'); return; }
    }

    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key) && state.selectedNodeIds.size > 0) {
      e.preventDefault();
      if (guardReadOnly()) return;
      const step = e.shiftKey ? 2 : (state.snapToGrid ? GRID_SIZE : 8);
      const dx = e.key === 'ArrowLeft' ? -step : (e.key === 'ArrowRight' ? step : 0);
      const dy = e.key === 'ArrowUp' ? -step : (e.key === 'ArrowDown' ? step : 0);
      const movedSet = new Set(state.selectedNodeIds);
      for (const id of movedSet) { const n = getNode(id); if (n) { n.x += dx; n.y += dy; } }
      for (const ed of state.edges) {
        if (movedSet.has(ed.from) && movedSet.has(ed.to) && Array.isArray(ed.waypoints)) ed.waypoints = ed.waypoints.map((w) => ({ x: w.x + dx, y: w.y + dy }));
        else if (movedSet.has(ed.from) || movedSet.has(ed.to)) ed.waypoints = null;
      }
      pushHistory(); A.render();
      return;
    }

    if (e.key === 'Delete' || e.key === 'Backspace') { if (state.selectedNodeIds.size > 0 || state.selectedEdgeId) { e.preventDefault(); deleteSelected(); } return; }
    if (e.key.toLowerCase() === 'r' && state.selectedEdgeId && !e.ctrlKey && !e.metaKey) { e.preventDefault(); if (!guardReadOnly()) reverseSelectedEdge(); return; }
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && state.selectedNodeId) {
      e.preventDefault();
      const sel = getNode(state.selectedNodeId);
      if (sel && sel.type !== 'vartable' && sel.type !== 'prompt') {
        runtime.quickMenuContext = { nodeId: sel.id, port: (sel.type === 'for' || sel.type === 'while_block' || sel.type === 'dowhile_block') ? 'right' : 'bottom' };
        executePortQuickAction('rect');
      }
      return;
    }
    if (e.key === 'Enter' && state.selectedNodeId) { e.preventDefault(); openInlineEditor(state.selectedNodeId); }
  });

  document.addEventListener('keyup', (e) => {
    if (e.code === 'Space') { runtime.spacePressed = false; dom.svg?.classList.remove('space-pan'); }
  });

  if (dom.tracciaTextarea) {
    dom.tracciaTextarea.addEventListener('input', () => {
      if (guardReadOnly()) { dom.tracciaTextarea.value = state.problemText; return; }
      state.problemText = dom.tracciaTextarea.value;
      autosave();
    });
    dom.tracciaTextarea.addEventListener('change', () => { if (!guardReadOnly()) pushHistory(); });
  }

  Object.assign(A, {
    createNodeData,
    createEdgeData,
    setNodeIoMode,
    addNode,
    deleteSelected,
    copySelection,
    pasteSelection,
    duplicateSelectedNode,
    openInlineEditor,
    openEdgeLabelEditor,
    closeInlineEditor,
    findSmartSpawnPosition,
    cycleGridStyle,
    closePortQuickMenu,
    closeContextMenu,
    zoomBy,
    zoomToFit,
    focusAndSelectNode,
    openMermaidExport,
    printDiagramOrReport,
    scheduleValidationCheck,
    runValidationCheck,
  });
})();
