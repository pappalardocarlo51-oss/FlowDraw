(() => {
  'use strict';

  const A = window.FlowApp;
  const {
    SVG_NS, GRID_SIZE, state, runtime, dom, clamp, createSvgEl, guardReadOnly,
    getNode, getEdge, syncPrimarySelection, pushHistory, autosave,
  } = A;

  // --- Dynamic Arrow Markers (Pool + Unused Marker Garbage Collection) ---
  const dynamicArrowMarkers = new Map();

  function getArrowMarkerId(color) {
    const normColor = (color || '#475569').trim().toLowerCase();
    const clean = normColor.replace(/[^a-z0-9]/g, '');
    const id = `arrow_${clean}`;
    if (!dynamicArrowMarkers.has(id)) {
      let existing = dom.svgDefs?.querySelector(`#${id}`);
      if (!existing && dom.svgDefs) {
        existing = createSvgEl('marker', {
          id,
          viewBox: '0 0 10 10',
          refX: '8.5',
          refY: '5',
          markerWidth: '7',
          markerHeight: '7',
          orient: 'auto-start-reverse',
        });
        existing.appendChild(createSvgEl('path', {
          d: 'M 0 1.5 L 10 5 L 0 8.5 z',
          fill: normColor,
        }));
        dom.svgDefs.appendChild(existing);
      }
      if (existing) dynamicArrowMarkers.set(id, existing);
    }
    return id;
  }

  function pruneUnusedArrowMarkers() {
    if (!dom.edgesLayer) return;
    const activeIds = new Set();
    dom.edgesLayer.querySelectorAll('.edge-path').forEach((p) => {
      const m = (p.getAttribute('marker-end') || '').match(/^url\(#([^)]+)\)$/);
      if (m) activeIds.add(m[1]);
    });
    for (const [id, el] of Array.from(dynamicArrowMarkers.entries())) {
      if (!activeIds.has(id)) {
        el.remove();
        dynamicArrowMarkers.delete(id);
      }
    }
  }

  function wrapLines(text, maxChars) {
    if (!text) return [];
    const paragraphs = text.split('\n');
    const lines = [];
    for (const para of paragraphs) {
      if (!para.trim()) { lines.push(''); continue; }
      const words = para.split(/\s+/);
      let current = '';
      for (const word of words) {
        if (!current) current = word;
        else if ((current + ' ' + word).length <= maxChars) current += ' ' + word;
        else { lines.push(current); current = word; }
      }
      if (current) lines.push(current);
    }
    return lines;
  }

  function buildShapeElements(node) {
    const { type, width: w, height: h, fill, stroke, strokeWidth } = node;
    const sw = strokeWidth || 2;
    const baseAttrs = { fill, stroke, 'stroke-width': sw, class: 'node-shape' };

    switch (type) {
      case 'rect':
        return [createSvgEl('rect', { ...baseAttrs, x: 0, y: 0, width: w, height: h, rx: 4 })];
      case 'call': {
        const outer = createSvgEl('rect', { ...baseAttrs, x: 0, y: 0, width: w, height: h, rx: 4 });
        const lBar = createSvgEl('line', { x1: 12, y1: 0, x2: 12, y2: h, stroke, 'stroke-width': sw, 'pointer-events': 'none' });
        const rBar = createSvgEl('line', { x1: w - 12, y1: 0, x2: w - 12, y2: h, stroke, 'stroke-width': sw, 'pointer-events': 'none' });
        return [outer, lBar, rBar];
      }
      case 'rounded':
        return [createSvgEl('rect', { ...baseAttrs, x: 0, y: 0, width: w, height: h, rx: Math.min(w, h) * 0.42 })];
      case 'oval':
      case 'circle':
      case 'connector':
        return [createSvgEl('ellipse', { ...baseAttrs, cx: w / 2, cy: h / 2, rx: w / 2, ry: h / 2 })];
      case 'diamond':
        return [createSvgEl('polygon', { ...baseAttrs, points: `${w / 2},0 ${w},${h / 2} ${w / 2},${h} 0,${h / 2}` })];
      case 'for': {
        const tip = Math.min(28, w * 0.2);
        return [createSvgEl('polygon', { ...baseAttrs, points: `0,0 ${w - tip},0 ${w},${h / 2} ${w - tip},${h} 0,${h}` })];
      }
      case 'while_block':
      case 'dowhile_block': {
        const poly = createSvgEl('polygon', { ...baseAttrs, points: `${w / 2},0 ${w},${h / 2} ${w / 2},${h} 0,${h / 2}` });
        const tag = createSvgEl('text', {
          x: w / 2,
          y: Math.min(26, h * 0.27),
          'text-anchor': 'middle',
          'font-family': 'Inter, Arial, sans-serif',
          'font-size': type === 'while_block' ? 9.5 : 9,
          'font-weight': 700,
          fill: stroke || (type === 'while_block' ? '#2563eb' : '#b45309'),
          'pointer-events': 'none',
        });
        tag.textContent = type === 'while_block' ? 'WHILE' : 'DO-WHILE';
        return [poly, tag];
      }
      case 'input':
      case 'output':
      case 'parallelogram': {
        const skew = Math.min(26, w * 0.2);
        const poly = createSvgEl('polygon', { ...baseAttrs, points: `${skew},0 ${w},0 ${w - skew},${h} 0,${h}` });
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
        return [createSvgEl('rect', { x: 0, y: 0, width: w, height: h, rx: 4, fill: 'transparent', stroke: 'transparent', 'stroke-width': 1.5, class: 'node-shape prompt-hover-box' })];
      case 'triangle':
        return [createSvgEl('polygon', { ...baseAttrs, points: `${w / 2},0 ${w},${h} 0,${h}` })];
      case 'hexagon': {
        const inset = Math.min(26, w * 0.22);
        return [createSvgEl('polygon', { ...baseAttrs, points: `${inset},0 ${w - inset},0 ${w},${h / 2} ${w - inset},${h} ${inset},${h} 0,${h / 2}` })];
      }
      case 'cylinder': {
        const ry = Math.min(14, h * 0.16);
        const body = createSvgEl('path', { ...baseAttrs, d: `M 0,${ry} A ${w / 2},${ry} 0 0,1 ${w},${ry} L ${w},${h - ry} A ${w / 2},${ry} 0 0,1 0,${h - ry} Z` });
        const top = createSvgEl('ellipse', { cx: w / 2, cy: ry, rx: w / 2, ry, fill, stroke, 'stroke-width': sw, class: 'node-shape' });
        return [body, top];
      }
      case 'note':
        return [createSvgEl('rect', { ...baseAttrs, x: 0, y: 0, width: w, height: h, rx: 4, 'stroke-dasharray': '6 4' })];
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
      case 'call':          return '8px 18px';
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
    node.height = Math.max(76, Math.round(52 + rows.length * 22.5));
  }

  function getVarTriggerChar() {
    const v = window.FlowSettings && window.FlowSettings.get().varTriggerChar;
    if (v === 'none') return '';
    return v || '@';
  }

  // --- Viewport & Minimap ---
  let minimapTimer = null;
  function scheduleMinimapRender() {
    if (minimapTimer) return;
    minimapTimer = setTimeout(() => {
      minimapTimer = null;
      renderMinimap();
    }, 120);
  }

  function updateViewportTransformFast() {
    if (dom.viewport) {
      dom.viewport.setAttribute('transform', `translate(${state.panX}, ${state.panY}) scale(${state.zoom})`);
    }
    A.redrawInkCanvas?.();
  }

  function updateViewportTransform() {
    updateViewportTransformFast();
    const gridStep = GRID_SIZE * state.zoom;
    for (const pat of [dom.dotGrid, dom.squareGrid]) {
      if (!pat) continue;
      pat.setAttribute('width', String(gridStep));
      pat.setAttribute('height', String(gridStep));
      pat.setAttribute('x', String(state.panX % gridStep));
      pat.setAttribute('y', String(state.panY % gridStep));
    }
    if (dom.zoomLabel) dom.zoomLabel.textContent = `${Math.round(state.zoom * 100)}%`;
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
      const geom = A.computeEdgePath(edge);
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
        const lpos = A.getEdgeLabelPosition(edge, geom);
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
    if (dom.emptyStateEl) {
      dom.emptyStateEl.classList.toggle('hidden', state.nodes.length > 0);
    }
    scheduleMinimapRender();
    A.scheduleValidationCheck?.();
    A.scheduleLiveCodeUpdate?.();
    window.FlowCollab?.repositionOverlays();
  }

  function updateSelectionUI() {
    syncPrimarySelection();
    const nodeMap = new Map(state.nodes.map((n) => [n.id, n]));
    const edgeMap = new Map(state.edges.map((e) => [e.id, e]));
    dom.nodesLayer.querySelectorAll('.node-group').forEach((g) => {
      g.classList.toggle('selected', state.selectedNodeIds.has(g.dataset.nodeId));
    });
    dom.edgesLayer.querySelectorAll('.edge-group').forEach((g) => {
      const edgeId = g.dataset.edgeId;
      const edge = edgeMap.get(edgeId);
      const isSelected = edgeId === state.selectedEdgeId;
      g.classList.toggle('selected', isSelected);
      if (edge) {
        const fromNode = nodeMap.get(edge.from);
        const toNode = nodeMap.get(edge.to);
        const p1 = fromNode ? A.getPortCoords(fromNode, edge.fromPort) : { x: 0, y: 0 };
        const p2 = toNode ? A.getPortCoords(toNode, edge.toPort) : { x: 0, y: 0 };
        const color = isSelected ? '#4f46e5' : (edge.stroke || '#475569');
        const showArrow = A.shouldShowArrow(edge, p1, p2);
        const path = g.querySelector('.edge-path');
        if (path) {
          path.setAttribute('stroke', color);
          path.setAttribute('stroke-width', String(isSelected ? 2.8 : (edge.strokeWidth || 2)));
          if (showArrow) path.setAttribute('marker-end', `url(#${getArrowMarkerId(color)})`);
          else path.removeAttribute('marker-end');
        }
      }
    });
    pruneUnusedArrowMarkers();
    renderSelectionOverlay();
    renderInspector();
    A.syncCodeLineHighlights?.();
  }

  function renderSelectionOverlay() {
    const inter = runtime.interaction;
    if (inter && (inter.mode === 'connect' || inter.mode === 'reconnect-edge' || inter.mode === 'marquee')) return;
    dom.overlayLayer.innerHTML = '';

    if (runtime.alignGuides.length > 0) {
      for (const guide of runtime.alignGuides) {
        if (guide.type === 'v') {
          dom.overlayLayer.appendChild(createSvgEl('line', {
            class: 'align-guide',
            x1: guide.pos, y1: guide.min - 40, x2: guide.pos, y2: guide.max + 40,
          }));
        } else {
          dom.overlayLayer.appendChild(createSvgEl('line', {
            class: 'align-guide',
            x1: guide.min - 40, y1: guide.pos, x2: guide.max + 40, y2: guide.pos,
          }));
        }
      }
    }

    if (state.selectedNodeIds.size > 1) {
      for (const id of state.selectedNodeIds) {
        const n = getNode(id);
        if (!n || n.type === 'junction') continue;
        dom.overlayLayer.appendChild(createSvgEl('rect', {
          x: n.x - 3, y: n.y - 3, width: n.width + 6, height: n.height + 6,
          fill: 'none', stroke: '#4f46e5', 'stroke-width': 1.5, 'stroke-dasharray': '4 3', 'pointer-events': 'none',
        }));
      }
      return;
    }

    const node = getNode(state.selectedNodeId);
    if (node && node.type !== 'junction') {
      const g = createSvgEl('g', { transform: `translate(${node.x}, ${node.y})` });
      g.appendChild(createSvgEl('rect', {
        x: -3, y: -3, width: node.width + 6, height: node.height + 6,
        fill: 'none', stroke: '#4f46e5', 'stroke-width': 1.5, 'stroke-dasharray': '4 3', 'pointer-events': 'none',
      }));

      const handles = node.type === 'vartable'
        ? [{ id: 'w', x: -5, y: node.height / 2 - 4 }, { id: 'e', x: node.width - 3, y: node.height / 2 - 4 }]
        : [
            { id: 'nw', x: -5, y: -5 },
            { id: 'ne', x: node.width - 3, y: -5 },
            { id: 'sw', x: -5, y: node.height - 3 },
            { id: 'se', x: node.width - 3, y: node.height - 3 },
          ];
      for (const h of handles) {
        g.appendChild(createSvgEl('rect', {
          class: 'resize-handle', 'data-handle': h.id, 'data-node-id': node.id,
          x: h.x, y: h.y, width: 8, height: 8, rx: 2,
        }));
      }
      if (node.type === 'input' || node.type === 'output' || node.type === 'parallelogram') {
        const pillG = createSvgEl('g', {
          class: 'io-quick-pill', 'data-node-id': node.id,
          transform: `translate(${Math.max(0, node.width - 112)}, -30)`,
        });
        pillG.appendChild(createSvgEl('rect', {
          x: 0, y: 0, width: 112, height: 22, rx: 11,
          fill: node.type === 'output' ? '#16a34a' : '#db2777', class: 'io-pill-bg',
        }));
        const pt = createSvgEl('text', {
          x: 56, y: 11.5, 'text-anchor': 'middle', 'dominant-baseline': 'central',
          'font-family': 'Inter, Arial, sans-serif', 'font-size': 10.5, 'font-weight': 700,
          fill: '#ffffff', 'pointer-events': 'none',
        });
        pt.textContent = node.type === 'output' ? "Output ° ⇄ '" : "Input ' ⇄ °";
        pillG.appendChild(pt);
        g.appendChild(pillG);
      }
      dom.overlayLayer.appendChild(g);
      return;
    }

    const edge = getEdge(state.selectedEdgeId);
    if (edge) {
      const geom = A.computeEdgePath(edge);
      if (!geom || !geom.points || geom.points.length < 2) return;
      const pts = geom.points;
      const style = edge.style || 'orthogonal';
      if (style === 'orthogonal' || (Array.isArray(edge.waypoints) && edge.waypoints.length > 0)) {
        for (let i = 1; i < pts.length - 2; i++) {
          const a = pts[i], b = pts[i + 1];
          if (Math.hypot(b.x - a.x, b.y - a.y) < 20) continue;
          const isHoriz = Math.abs(b.y - a.y) < 1;
          const isVert = Math.abs(b.x - a.x) < 1;
          if (!isHoriz && !isVert) continue;
          dom.overlayLayer.appendChild(createSvgEl('rect', {
            class: `edge-segment-handle ${isHoriz ? 'seg-h' : 'seg-v'}`,
            'data-edge-id': edge.id, 'data-seg-idx': i, 'data-seg-dir': isHoriz ? 'h' : 'v',
            x: (a.x + b.x) / 2 - 5, y: (a.y + b.y) / 2 - 5, width: 10, height: 10, rx: 2,
          }));
        }
        for (let i = 1; i < pts.length - 1; i++) {
          dom.overlayLayer.appendChild(createSvgEl('circle', {
            class: 'edge-waypoint-handle', 'data-edge-id': edge.id, 'data-wp-idx': i - 1,
            cx: pts[i].x, cy: pts[i].y, r: 4.5,
          }));
        }
      }
      dom.overlayLayer.appendChild(createSvgEl('circle', {
        class: 'edge-endpoint-handle', 'data-edge-id': edge.id, 'data-end': 'start',
        cx: pts[0].x, cy: pts[0].y, r: 6,
      }));
      dom.overlayLayer.appendChild(createSvgEl('circle', {
        class: 'edge-endpoint-handle', 'data-edge-id': edge.id, 'data-end': 'end',
        cx: pts[pts.length - 1].x, cy: pts[pts.length - 1].y, r: 6,
      }));
    }
  }

  // =========================================================================
  // Incremental DOM Reconciliation for Edges (zero innerHTML = '' rebuild)
  // =========================================================================
  function renderEdges() {
    if (!dom.edgesLayer) return;
    const nodeMap = new Map(state.nodes.map((n) => [n.id, n]));
    const existingById = new Map();
    for (const child of Array.from(dom.edgesLayer.children)) {
      const eid = child.dataset?.edgeId;
      if (eid) existingById.set(eid, child);
      else child.remove();
    }

    const seenIds = new Set();
    for (const edge of state.edges) {
      const geom = A.computeEdgePath(edge);
      if (!geom) continue;
      A.edgeGeomCache.set(edge, geom);
      seenIds.add(edge.id);

      const fromNode = nodeMap.get(edge.from);
      const toNode = nodeMap.get(edge.to);
      const p1 = A.getPortCoords(fromNode, edge.fromPort);
      const p2 = A.getPortCoords(toNode, edge.toPort);
      const isSelected = edge.id === state.selectedEdgeId;
      const color = isSelected ? '#4f46e5' : (edge.stroke || '#475569');
      const showArrow = A.shouldShowArrow(edge, p1, p2);

      let g = existingById.get(edge.id);
      let hit, path;
      if (!g) {
        g = createSvgEl('g', { class: 'edge-group', 'data-edge-id': edge.id });
        hit = createSvgEl('path', { class: 'edge-hit' });
        path = createSvgEl('path', { class: 'edge-path' });
        g.appendChild(hit);
        g.appendChild(path);
        dom.edgesLayer.appendChild(g);
      } else {
        hit = g.querySelector('.edge-hit');
        path = g.querySelector('.edge-path');
      }

      g.classList.toggle('selected', isSelected);
      hit.setAttribute('d', geom.d);
      path.setAttribute('d', geom.d);
      path.setAttribute('stroke', color);
      path.setAttribute('stroke-width', String(isSelected ? 2.8 : (edge.strokeWidth || 2)));
      if (showArrow) path.setAttribute('marker-end', `url(#${getArrowMarkerId(color)})`);
      else path.removeAttribute('marker-end');
      if (edge.dashed) path.setAttribute('stroke-dasharray', '7 5');
      else path.removeAttribute('stroke-dasharray');

      const labelText = (edge.label || '').trim();
      let bg = g.querySelector('.edge-label-bg');
      let txt = g.querySelector('.edge-label-text');
      if (labelText !== '') {
        const lpos = A.getEdgeLabelPosition(edge, geom);
        const isVF = (labelText === 'V' || labelText === 'F') && fromNode?.type === 'diamond';
        const boxW = isVF ? 22 : Math.max(32, labelText.length * 7.6 + 16);
        const boxH = 22;
        if (!bg) { bg = createSvgEl('rect', { class: 'edge-label-bg' }); g.appendChild(bg); }
        if (!txt) { txt = createSvgEl('text', { class: 'edge-label-text' }); g.appendChild(txt); }
        bg.setAttribute('x', String(lpos.x - boxW / 2));
        bg.setAttribute('y', String(lpos.y - boxH / 2));
        bg.setAttribute('width', String(boxW));
        bg.setAttribute('height', String(boxH));
        txt.setAttribute('x', String(lpos.x));
        txt.setAttribute('y', String(lpos.y));
        if (isVF) {
          txt.setAttribute('font-weight', '700');
          txt.setAttribute('fill', labelText === 'V' ? '#16a34a' : '#dc2626');
        } else {
          txt.removeAttribute('font-weight');
          txt.removeAttribute('fill');
        }
        txt.textContent = labelText;
      } else {
        if (bg) bg.remove();
        if (txt) txt.remove();
      }
    }

    for (const [eid, el] of existingById.entries()) {
      if (!seenIds.has(eid)) el.remove();
    }
    pruneUnusedArrowMarkers();
  }

  // =========================================================================
  // Incremental DOM Reconciliation for Nodes (preserves vartable focus/inputs)
  // =========================================================================
  function buildVarTableContent(g, node, isReadOnly, vtCfg, isDarkTheme) {
    const vtBg = (isDarkTheme && vtCfg.bgColor === '#ffffff') ? '#1e293b' : (vtCfg.bgColor || '#ffffff');
    const vtHeaderBg = (isDarkTheme && vtCfg.headerBg === '#f1f5f9') ? '#0f172a' : (vtCfg.headerBg || '#f1f5f9');
    const vtBorder = (isDarkTheme && vtCfg.borderColor === '#475569') ? '#64748b' : (vtCfg.borderColor || '#475569');
    const vtText = (isDarkTheme && vtCfg.textColor === '#0f172a') ? '#f1f5f9' : (vtCfg.textColor || '#0f172a');

    g.innerHTML = '';
    const fo = createSvgEl('foreignObject', {
      class: 'vartable-fo', x: 0, y: 0, width: node.width, height: node.height,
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
        const newInput = dom.nodesLayer.querySelector(`.node-group[data-node-id="${node.id}"] tr:last-child input`);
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
          A.scheduleValidationCheck?.();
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
            const nextInp = dom.nodesLayer.querySelector(`.node-group[data-node-id="${node.id}"] tr:last-child input`);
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

    const exactH = Math.max(76, Math.ceil(card.offsetHeight || 0) + 2);
    if (exactH > 76 && Math.abs(exactH - node.height) >= 1) {
      node.height = exactH;
      fo.setAttribute('height', String(exactH));
    }
  }

  function buildStandardNodeContent(g, node, isDarkUi, cfgFontSize, varTrig) {
    g.innerHTML = '';
    buildShapeElements(node).forEach((el) => g.appendChild(el));

    const fo = createSvgEl('foreignObject', {
      class: 'node-text-fo', x: 0, y: 0, width: node.width, height: node.height,
    });
    const div = document.createElement('div');
    div.setAttribute('xmlns', 'http://www.w3.org/1999/xhtml');
    div.className = `node-text-box${node.type === 'prompt' ? ' prompt-text' : ''}`;
    const promptDarkText = (node.type === 'prompt' && isDarkUi && (!node.textColor || node.textColor === '#0f172a')) ? '#f1f5f9' : null;
    div.style.color = promptDarkText || node.textColor || '#1e293b';
    div.style.fontSize = `${node.customFontSize ? node.fontSize : (node.type === 'connector' ? (node.fontSize || 16) : (node.fontSize && node.fontSize !== 14 ? node.fontSize : cfgFontSize))}px`;
    if (node.type === 'connector') div.style.fontWeight = '700';
    div.style.padding = getTextPadding(node);

    const rawNodeText = node.text || '';
    if (varTrig && (node.type === 'output' || node.type === 'input') && rawNodeText.includes(varTrig)) {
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

    if (node.type !== 'prompt' && node.type !== 'vartable') {
      for (const name of ['top', 'right', 'bottom', 'left']) {
        const pt = A.getPortLocalCoords(node, name);
        g.appendChild(createSvgEl('circle', {
          class: 'port', 'data-port': name, 'data-node-id': node.id,
          cx: pt.x, cy: pt.y, r: 5.5,
        }));
      }
    }

    // Breakpoint indicator dot (directly clickable on flow blocks)
    const bpEnabled = window.FlowSettings?.isToolEnabled
      ? window.FlowSettings.isToolEnabled('breakpoints')
      : (window.FlowSettings ? window.FlowSettings.get().simBreakpointsEnabled !== false : true);
    const canHaveBp = bpEnabled && !['vartable', 'note', 'prompt', 'junction'].includes(node.type);
    if (canHaveBp) {
      const hasBp = state.breakpoints.has(node.id);
      const bpDot = createSvgEl('circle', {
        class: `node-breakpoint-dot${hasBp ? ' active' : ''}`,
        'data-bp-node-id': node.id,
        cx: -10, cy: 10, r: 5.5,
      });
      bpDot.addEventListener('pointerdown', (ev) => {
        ev.stopPropagation();
        ev.preventDefault();
        if (state.breakpoints.has(node.id)) state.breakpoints.delete(node.id);
        else state.breakpoints.add(node.id);
        renderNodes();
      });
      g.appendChild(bpDot);
    }
  }

  function renderNodes() {
    if (!dom.nodesLayer) return;
    const hideNotes = !!(window.FlowSettings && window.FlowSettings.get().hideNotes);
    const isReadOnly = !!(window.FlowCollab && window.FlowCollab.isReadOnly());
    const isDarkTheme = !!(window.FlowSettings && window.FlowSettings.resolveTheme() === 'dark');
    const cfgFontSize = (window.FlowSettings && window.FlowSettings.get().fontSize) || 14;
    const varTrig = getVarTriggerChar();
    const vtCfg = (window.FlowSettings && window.FlowSettings.get().varTable) || {
      title: 'Tabella Variabili', font: 'inherit', buttonMode: 'both',
      headerBg: '#f1f5f9', borderColor: '#475569', bgColor: '#ffffff', textColor: '#0f172a',
    };

    const inCounts = new Map();
    const outCounts = new Map();
    for (const e of state.edges) {
      inCounts.set(e.to, (inCounts.get(e.to) || 0) + 1);
      outCounts.set(e.from, (outCounts.get(e.from) || 0) + 1);
    }

    const existingById = new Map();
    for (const child of Array.from(dom.nodesLayer.children)) {
      const nid = child.dataset?.nodeId;
      if (nid) existingById.set(nid, child);
      else child.remove();
    }

    const visibleNodes = state.nodes.filter((n) => !(hideNotes && n.type === 'note'));
    const seenIds = new Set();

    for (const node of visibleNodes) {
      seenIds.add(node.id);
      const isSelected = state.selectedNodeIds.has(node.id);
      let g = existingById.get(node.id);
      if (!g) {
        g = createSvgEl('g', { class: 'node-group', 'data-node-id': node.id });
        dom.nodesLayer.appendChild(g);
      }

      g.setAttribute('transform', `translate(${node.x}, ${node.y})`);

      if (node.type === 'junction') {
        const inCount = inCounts.get(node.id) || 0;
        const outCount = outCounts.get(node.id) || 0;
        const hasStem = inCount >= 2 && outCount === 0;
        const sig = `junc|${node.width}|${node.height}|${hasStem ? 1 : 0}`;
        g.setAttribute('class', `node-group junction-node${isSelected ? ' selected' : ''}`);
        if (g.dataset.renderSig !== sig) {
          g.dataset.renderSig = sig;
          g.innerHTML = '';
          if (hasStem) {
            g.appendChild(createSvgEl('line', {
              class: 'edge-path',
              x1: node.width / 2, y1: node.height / 2,
              x2: node.width / 2, y2: node.height / 2 + 28,
              stroke: '#475569', 'stroke-width': 2,
            }));
          }
          g.appendChild(createSvgEl('circle', { class: 'junction-hit', cx: node.width / 2, cy: node.height / 2, r: 11 }));
          g.appendChild(createSvgEl('circle', { class: 'junction-dot', cx: node.width / 2, cy: node.height / 2, r: 4.5 }));
          g.appendChild(createSvgEl('circle', {
            class: 'port', 'data-port': 'bottom', 'data-node-id': node.id,
            cx: node.width / 2, cy: hasStem ? (node.height / 2 + 28) : (node.height / 2), r: 5,
          }));
        }
        continue;
      }

      if (node.type === 'vartable') {
        if (!Array.isArray(node.rows)) node.rows = [{ nome: '', tipo: 'INT', vc: 'V', iol: 'I' }];
        if (!Array.isArray(node.columns) || node.columns.length === 0) {
          node.columns = [
            { key: 'nome', label: 'NOME' },
            { key: 'tipo', label: 'TIPO' },
            { key: 'vc', label: 'V/C' },
            { key: 'iol', label: 'I/O/L' },
          ];
        }
        updateVarTableHeight(node);
        g.setAttribute('class', `node-group vartable-node${isSelected ? ' selected' : ''}${node.id === state.errorNodeId ? ' node-error' : ''}`);

        const structSig = `vt|${node.rows.length}|${node.columns.map((c) => c.key + ':' + c.label).join(',')}|${isReadOnly ? 1 : 0}|${isDarkTheme ? 1 : 0}|${vtCfg.title}|${vtCfg.font}|${vtCfg.buttonMode}|${vtCfg.headerBg}|${vtCfg.borderColor}|${vtCfg.bgColor}|${vtCfg.textColor}`;
        if (g.dataset.renderSig !== structSig) {
          g.dataset.renderSig = structSig;
          buildVarTableContent(g, node, isReadOnly, vtCfg, isDarkTheme);
        } else {
          // Preserve DOM & focused <input> elements during drag/resize! Only sync dimensions and non-focused values.
          const fo = g.querySelector('foreignObject');
          if (fo) {
            fo.setAttribute('width', String(node.width));
            fo.setAttribute('height', String(node.height));
          }
          g.querySelectorAll('input[data-row][data-col]').forEach((inp) => {
            if (document.activeElement === inp) return;
            const r = Number(inp.getAttribute('data-row'));
            const c = inp.getAttribute('data-col');
            const val = (node.rows[r] && node.rows[r][c]) || '';
            if (inp.value !== val) inp.value = val;
          });
        }
        continue;
      }

      const isSimActive = node.id === state.simActiveNodeId;
      const simFlashCls = (node.id === state.simFlashNodeId && state.simFlashType) ? ` node-sim-${state.simFlashType}` : '';
      const isEditing = runtime.editingTarget && runtime.editingTarget.kind === 'node' && runtime.editingTarget.id === node.id;
      const hasBp = state.breakpoints.has(node.id);
      const bpEnabled = window.FlowSettings?.isToolEnabled
        ? window.FlowSettings.isToolEnabled('breakpoints')
        : (window.FlowSettings ? window.FlowSettings.get().simBreakpointsEnabled !== false : true);
      const isPresActive = g.classList.contains('node-present-active');
      const isPresVisited = g.classList.contains('node-present-visited');
      g.setAttribute('class', `node-group${node.type === 'prompt' ? ' prompt-node' : ''}${isSelected ? ' selected' : ''}${node.id === state.errorNodeId ? ' node-error' : ''}${isSimActive ? ' node-sim-active' : ''}${simFlashCls}${isEditing ? ' node-editing' : ''}${isPresActive ? ' node-present-active' : ''}${isPresVisited ? ' node-present-visited' : ''}`);

      const sig = `${node.type}|${node.width}|${node.height}|${node.text || ''}|${node.fill}|${node.stroke}|${node.strokeWidth}|${node.textColor}|${node.fontSize}|${node.customFontSize ? 1 : 0}|${cfgFontSize}|${isDarkTheme ? 1 : 0}|${varTrig}|${bpEnabled ? 1 : 0}|${hasBp ? 1 : 0}`;
      if (g.dataset.renderSig !== sig) {
        g.dataset.renderSig = sig;
        buildStandardNodeContent(g, node, isDarkTheme, cfgFontSize, varTrig);
      }
    }

    // Remove deleted / hidden nodes
    for (const [nid, el] of existingById.entries()) {
      if (!seenIds.has(nid)) el.remove();
    }

    // Reconcile z-order only when node order changed (e.g. "Porta in primo piano")
    for (let i = 0; i < visibleNodes.length; i++) {
      const targetEl = existingById.get(visibleNodes[i].id) || dom.nodesLayer.querySelector(`.node-group[data-node-id="${visibleNodes[i].id}"]`);
      if (targetEl && dom.nodesLayer.children[i] !== targetEl) {
        dom.nodesLayer.insertBefore(targetEl, dom.nodesLayer.children[i] || null);
      }
    }
  }

  function renderInspector() {
    const node = getNode(state.selectedNodeId);
    const edge = getEdge(state.selectedEdgeId);

    dom.inspectorEmpty?.classList.add('hidden');
    dom.inspectorMulti?.classList.add('hidden');
    dom.inspectorNode?.classList.add('hidden');
    dom.inspectorEdge?.classList.add('hidden');

    if (state.selectedNodeIds.size > 1) {
      if (dom.inspectorTitle) dom.inspectorTitle.textContent = 'Selezione Multipla';
      if (dom.multiCount) dom.multiCount.textContent = `${state.selectedNodeIds.size} elementi selezionati`;
      dom.inspectorMulti?.classList.remove('hidden');
      return;
    }

    if (node) {
      if (node.type === 'junction') {
        if (dom.inspectorTitle) dom.inspectorTitle.textContent = 'Punto di unione';
        dom.inspectorEmpty?.classList.remove('hidden');
        return;
      }
      const isVarTable = node.type === 'vartable';
      const isPrompt = node.type === 'prompt';
      const isIO = node.type === 'input' || node.type === 'output' || node.type === 'parallelogram';
      if (dom.inspectorTitle) dom.inspectorTitle.textContent = isVarTable ? 'Tabella Variabili' : (isPrompt ? 'Testo libero' : 'Proprietà Blocco');
      dom.inspectorNode?.classList.remove('hidden');

      if (dom.fieldIoSwitch) {
        dom.fieldIoSwitch.classList.toggle('hidden', !isIO);
        dom.fieldIoSwitch.querySelectorAll('.io-seg-btn').forEach((b) => {
          b.classList.toggle('active', b.dataset.ioMode === node.type);
        });
      }
      dom.fieldNodeType?.classList.toggle('hidden', isVarTable);
      dom.fieldPropText?.classList.toggle('hidden', isVarTable);
      dom.fieldDiamondSwap?.classList.toggle('hidden', node.type !== 'diamond');
      dom.fieldNodeColors?.classList.toggle('hidden', isVarTable);
      dom.fieldPropFill?.classList.toggle('hidden', isVarTable || isPrompt);
      dom.fieldPropStroke?.classList.toggle('hidden', isVarTable || isPrompt);
      dom.fieldColorSwatches?.classList.toggle('hidden', isVarTable || isPrompt);
      dom.fieldNodeTypography?.classList.toggle('hidden', isVarTable);
      dom.fieldPropStrokeWidth?.classList.toggle('hidden', isVarTable || isPrompt);
      dom.fieldPropHeight?.classList.toggle('hidden', isVarTable);

      if (!isVarTable) {
        if (dom.propType) dom.propType.value = node.type;
        if (dom.propText && document.activeElement !== dom.propText) dom.propText.value = node.text || '';
      }
      if (dom.propFill) dom.propFill.value = (node.fill && node.fill !== 'transparent') ? node.fill : '#ffffff';
      if (dom.propStroke) dom.propStroke.value = (node.stroke && node.stroke !== 'transparent') ? node.stroke : '#475569';
      if (dom.propTextColor) dom.propTextColor.value = node.textColor || '#1e293b';
      if (dom.propFontSize) dom.propFontSize.value = node.fontSize || 14;
      if (dom.propStrokeWidth) dom.propStrokeWidth.value = node.strokeWidth || 2;
      if (dom.propWidth) dom.propWidth.value = Math.round(node.width);
      if (dom.propHeight) dom.propHeight.value = Math.round(node.height);
    } else if (edge) {
      if (dom.inspectorTitle) dom.inspectorTitle.textContent = 'Proprietà Freccia';
      dom.inspectorEdge?.classList.remove('hidden');
      if (dom.edgeLabelInput && document.activeElement !== dom.edgeLabelInput) dom.edgeLabelInput.value = edge.label || '';
      if (dom.edgeStyleSelect) dom.edgeStyleSelect.value = edge.style || 'orthogonal';
      if (dom.edgeArrowSelect) dom.edgeArrowSelect.value = edge.arrow || 'inherit';
      if (dom.edgeColorInput) dom.edgeColorInput.value = edge.stroke || '#475569';
      if (dom.edgeDashedSelect) dom.edgeDashedSelect.value = edge.dashed ? 'dashed' : 'solid';
    } else {
      if (dom.inspectorTitle) dom.inspectorTitle.textContent = 'Proprietà';
      dom.inspectorEmpty?.classList.remove('hidden');
    }
  }

  let minimapTransform = null;
  function renderMinimap() {
    if (!dom.minimapSvg || !dom.minimapBox || dom.minimapBox.classList.contains('hidden')) return;
    const w = 180, h = 120;
    dom.minimapSvg.innerHTML = '';

    const bounds = computeContentBounds();
    const rect = dom.svg.getBoundingClientRect();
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

    for (const e of state.edges) {
      const f = getNode(e.from), t = getNode(e.to);
      if (!f || !t) continue;
      dom.minimapSvg.appendChild(createSvgEl('line', {
        x1: (f.x + f.width / 2) * scale + offX, y1: (f.y + f.height / 2) * scale + offY,
        x2: (t.x + t.width / 2) * scale + offX, y2: (t.y + t.height / 2) * scale + offY,
        stroke: '#94a3b8', 'stroke-width': 1, 'stroke-opacity': 0.65,
      }));
    }

    for (const n of state.nodes) {
      if (n.type === 'junction') continue;
      const isActive = n.id === state.simActiveNodeId;
      const isSel = state.selectedNodeIds.has(n.id);
      dom.minimapSvg.appendChild(createSvgEl('rect', {
        x: n.x * scale + offX, y: n.y * scale + offY,
        width: Math.max(3, n.width * scale), height: Math.max(2.5, n.height * scale),
        rx: n.type === 'oval' || n.type === 'connector' ? 3 : 1,
        fill: isActive ? '#10b981' : (isSel ? '#4f46e5' : (n.stroke && n.stroke !== 'transparent' ? n.stroke : '#64748b')),
        'fill-opacity': 0.85,
      }));
    }

    dom.minimapSvg.appendChild(createSvgEl('rect', {
      x: visMinX * scale + offX, y: visMinY * scale + offY,
      width: Math.max(8, visW * scale), height: Math.max(6, visH * scale),
      fill: 'rgba(79, 70, 229, 0.12)', stroke: '#4f46e5', 'stroke-width': 1.5, rx: 2,
    }));
  }

  function getMinimapTransform() {
    return minimapTransform;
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

    const includeTraccia = cfg.tracciaExport !== false && (state.problemText || '').trim().length > 0;
    let tracciaLines = [];
    let tracciaBannerH = 0;
    if (includeTraccia) {
      const maxCharsBanner = Math.max(36, Math.floor((baseWidth - pad * 2 - 28) / 7.5));
      tracciaLines = wrapLines(state.problemText.trim(), maxCharsBanner);
      tracciaBannerH = 38 + tracciaLines.length * 19 + 16;
    }

    const width = baseWidth;
    const height = Math.ceil(maxY - minY + pad * 2 + tracciaBannerH);
    const vbX = minX - pad;
    const vbY = minY - pad - tracciaBannerH;

    const outSvg = createSvgEl('svg', { xmlns: SVG_NS, width, height, viewBox: `${vbX} ${vbY} ${width} ${height}` });
    const defs = createSvgEl('defs');
    outSvg.appendChild(defs);
    outSvg.appendChild(createSvgEl('rect', { x: vbX, y: vbY, width, height, fill: canvasBg }));

    if (includeTraccia) {
      const boxX = vbX + 20, boxY = vbY + 14, boxW = width - 40, boxH = tracciaBannerH - 22;
      const darkStyle = styleMode === 'blueprint' || styleMode === 'neon' || (isDark && styleMode !== 'minimal');
      const bannerBg = styleMode === 'blueprint' ? '#133159' : styleMode === 'neon' ? '#18181b' : darkStyle ? '#1e293b' : '#f8fafc';
      const bannerStroke = styleMode === 'blueprint' ? '#7dd3fc' : styleMode === 'neon' ? '#22d3ee' : darkStyle ? '#334155' : '#cbd5e1';
      outSvg.appendChild(createSvgEl('rect', { x: boxX, y: boxY, width: boxW, height: boxH, rx: 8, fill: bannerBg, stroke: bannerStroke, 'stroke-width': 1.5 }));
      const hdr = createSvgEl('text', { x: boxX + 14, y: boxY + 18, 'font-family': exportFont, 'font-size': 11, 'font-weight': 700, fill: darkStyle ? '#e2e8f0' : '#334155' });
      hdr.textContent = cfg.language === 'en' ? 'PROBLEM STATEMENT' : 'TRACCIA DEL PROBLEMA';
      outSvg.appendChild(hdr);
      tracciaLines.forEach((line, idx) => {
        const lt = createSvgEl('text', { x: boxX + 14, y: boxY + 38 + idx * 19, 'font-family': exportFont, 'font-size': 13, fill: darkStyle ? '#cbd5e1' : '#0f172a' });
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
        const m = createSvgEl('marker', { id, viewBox: '0 0 10 10', refX: '8.5', refY: '5', markerWidth: '7', markerHeight: '7', orient: 'auto-start-reverse' });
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

    for (const edge of state.edges) {
      const geom = A.computeEdgePath(edge);
      if (!geom) continue;
      const fromNode = getNode(edge.from), toNode = getNode(edge.to);
      const p1 = A.getPortCoords(fromNode, edge.fromPort), p2 = A.getPortCoords(toNode, edge.toPort);
      const color = effectiveEdgeColor(edge);
      const attrs = { d: geom.d, fill: 'none', stroke: color, 'stroke-width': edge.strokeWidth || 2 };
      if (A.shouldShowArrow(edge, p1, p2)) attrs['marker-end'] = `url(#${ensureMarker(color)})`;
      if (edge.dashed) attrs['stroke-dasharray'] = '7 5';
      outSvg.appendChild(createSvgEl('path', attrs));

      if (edge.label && edge.label.trim()) {
        const label = edge.label.trim();
        const lpos = A.getEdgeLabelPosition(edge, geom);
        const isVF = (label === 'V' || label === 'F') && fromNode && fromNode.type === 'diamond';
        const boxW = isVF ? 22 : Math.max(32, label.length * 7.6 + 16);
        const darkLbl = (isDark || styleMode === 'blueprint' || styleMode === 'neon') && styleMode !== 'minimal';
        outSvg.appendChild(createSvgEl('rect', { x: lpos.x - boxW / 2, y: lpos.y - 11, width: boxW, height: 22, rx: 4, fill: darkLbl ? '#1e293b' : '#ffffff', stroke: darkLbl ? '#475569' : '#e2e8f0' }));
        const txt = createSvgEl('text', {
          x: lpos.x, y: lpos.y, 'text-anchor': 'middle', 'dominant-baseline': 'central',
          'font-family': exportFont, 'font-size': 12, 'font-weight': isVF ? 700 : 500,
          fill: isVF ? (label === 'V' ? '#16a34a' : '#dc2626') : (darkLbl ? '#f1f5f9' : '#334155'),
        });
        txt.textContent = label;
        outSvg.appendChild(txt);
      }
    }

    const hideNotesExp = !!cfg.hideNotes;
    const vtCfg = cfg.varTable || { title: 'Tabella Variabili', font: 'inherit', headerBg: '#f1f5f9', borderColor: '#475569', bgColor: '#ffffff', textColor: '#0f172a' };
    const vtFont = (vtCfg.font && vtCfg.font !== 'inherit') ? vtCfg.font : exportFont;

    for (const node of state.nodes) {
      if (node.type === 'junction') {
        const inCount = state.edges.filter((e) => e.to === node.id).length;
        const outCount = state.edges.filter((e) => e.from === node.id).length;
        if (inCount >= 2 && outCount === 0) {
          outSvg.appendChild(createSvgEl('line', {
            x1: node.x + node.width / 2, y1: node.y + node.height / 2,
            x2: node.x + node.width / 2, y2: node.y + node.height / 2 + 28,
            stroke: effectiveEdgeColor({}), 'stroke-width': 2,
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
          : [{ key: 'nome', label: 'NOME' }, { key: 'tipo', label: 'TIPO' }, { key: 'vc', label: 'V/C' }, { key: 'iol', label: 'I/O/L' }];
        const w = node.width, headerH = 28, colH = 24, rowH = 28;
        const h = Math.max(node.height, headerH + colH + rows.length * rowH + 4);
        const colWidths = cols.length === 4 ? [w * 0.36, w * 0.26, w * 0.16, w * 0.22] : cols.map(() => w / cols.length);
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
        const titleT = createSvgEl('text', { x: 10, y: headerH / 2 + 1, 'dominant-baseline': 'central', 'font-family': vtFont, 'font-size': 11, 'font-weight': 700, fill: vtText });
        titleT.textContent = vtCfg.title || 'Tabella Variabili';
        g.appendChild(titleT);
        g.appendChild(createSvgEl('rect', { x: 1, y: headerH, width: w - 2, height: colH, fill: vtHdrBg, 'fill-opacity': '0.75' }));
        g.appendChild(createSvgEl('line', { x1: 0, y1: headerH, x2: w, y2: headerH, stroke: vtBorder, 'stroke-width': 1 }));
        g.appendChild(createSvgEl('line', { x1: 0, y1: headerH + colH, x2: w, y2: headerH + colH, stroke: vtBorder, 'stroke-width': 1 }));

        cols.forEach((colObj, ci) => {
          const t = createSvgEl('text', { x: colXs[ci] + colWidths[ci] / 2, y: headerH + colH / 2, 'text-anchor': 'middle', 'dominant-baseline': 'central', 'font-family': vtFont, 'font-size': 10, 'font-weight': 700, fill: vtText });
          t.textContent = colObj.label;
          g.appendChild(t);
          if (ci > 0) g.appendChild(createSvgEl('line', { x1: colXs[ci], y1: headerH, x2: colXs[ci], y2: h, stroke: vtGrid, 'stroke-width': 1 }));
        });

        rows.forEach((row, rIdx) => {
          const ry = headerH + colH + rIdx * rowH;
          if (rIdx > 0) g.appendChild(createSvgEl('line', { x1: 0, y1: ry, x2: w, y2: ry, stroke: vtGrid, 'stroke-width': 1 }));
          cols.forEach((colObj, ci) => {
            const clipId = `vt_${node.id.replace(/[^a-zA-Z0-9]/g, '')}_${rIdx}_${ci}`;
            const cp = createSvgEl('clipPath', { id: clipId });
            cp.appendChild(createSvgEl('rect', { x: colXs[ci] + 3, y: ry, width: Math.max(4, colWidths[ci] - 6), height: rowH }));
            defs.appendChild(cp);
            const t = createSvgEl('text', { x: colXs[ci] + colWidths[ci] / 2, y: ry + rowH / 2, 'text-anchor': 'middle', 'dominant-baseline': 'central', 'font-family': vtFont, 'font-size': 11.5, fill: vtText, 'clip-path': `url(#${clipId})` });
            t.textContent = row[colObj.key] || '';
            g.appendChild(t);
          });
        });

        outSvg.appendChild(g);
        continue;
      }

      const styledNode = { ...node };
      if (styleMode === 'minimal') { styledNode.fill = '#ffffff'; styledNode.stroke = '#0f172a'; styledNode.textColor = '#0f172a'; }
      else if (styleMode === 'blueprint') { styledNode.fill = '#1e4073'; styledNode.stroke = '#7dd3fc'; styledNode.textColor = '#e0f2fe'; }
      else if (styleMode === 'neon') { styledNode.fill = '#18181b'; styledNode.stroke = '#22d3ee'; styledNode.textColor = '#ecfeff'; }
      else if (node.type === 'prompt' && isDark && (!node.textColor || node.textColor === '#0f172a')) styledNode.textColor = '#f1f5f9';

      if (node.type !== 'prompt') {
        buildShapeElements(styledNode).forEach((el) => {
          if (styleMode === 'pastel' && el.classList && el.classList.contains('node-shape')) el.setAttribute('fill-opacity', '0.72');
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
          x: isPrompt ? 8 : node.width / 2, y: startY + idx * lineHeight,
          'text-anchor': isPrompt ? 'start' : 'middle', 'dominant-baseline': 'central',
          'font-family': exportFont, 'font-size': fontSize,
          'font-weight': node.type === 'connector' ? 700 : 400, fill: styledNode.textColor || '#1e293b',
        });
        t.textContent = line;
        g.appendChild(t);
      });
      outSvg.appendChild(g);
    }

    const serializer = new XMLSerializer();
    return { svgString: serializer.serializeToString(outSvg), width, height };
  }

  Object.assign(A, {
    getArrowMarkerId,
    pruneUnusedArrowMarkers,
    wrapLines,
    buildShapeElements,
    getTextPadding,
    autoResizeNodeForText,
    getNextConnectorNumber,
    updateVarTableHeight,
    getVarTriggerChar,
    scheduleMinimapRender,
    updateViewportTransformFast,
    updateViewportTransform,
    computeContentBounds,
    scheduleDragRender,
    render,
    updateSelectionUI,
    renderSelectionOverlay,
    renderEdges,
    renderNodes,
    renderInspector,
    renderMinimap,
    getMinimapTransform,
    buildStandaloneSvgString,
  });
})();
