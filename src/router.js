(() => {
  'use strict';

  const A = window.FlowApp;
  const { state, uid, snap, clamp, getNode, showToast } = A;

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

  function offsetPoint(pt, port, amount) {
    switch (port) {
      case 'top':    return { x: pt.x, y: pt.y - amount };
      case 'right':  return { x: pt.x + amount, y: pt.y };
      case 'bottom': return { x: pt.x, y: pt.y + amount };
      case 'left':   return { x: pt.x - amount, y: pt.y };
      default:       return pt;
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
      [p1, s1, { x: s1.x, y: e1.y }, e1, p2],
      [p1, s1, { x: e1.x, y: s1.y }, e1, p2],
      [p1, s1, { x: midX, y: s1.y }, { x: midX, y: e1.y }, e1, p2],
      [p1, s1, { x: s1.x, y: midY }, { x: e1.x, y: midY }, e1, p2],
    ];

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
      if (stub1 > 0 && !matchesPortDir(pts[0], pts[1], fromPort)) dirPenalty += 500000;
      if (stub2 > 0 && !matchesPortDir(pts[pts.length - 1], pts[pts.length - 2], toPort)) dirPenalty += 500000;

      let hits = 0;
      let length = 0;
      for (let i = 0; i < pts.length - 1; i++) {
        const a = pts[i];
        const b = pts[i + 1];
        length += Math.hypot(b.x - a.x, b.y - a.y);
        for (const o of obstacles) {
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
          if (segmentIntersectsRect(a, b, o)) hits++;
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
    if (idx >= 0) state.edges.splice(idx, 1, edge1, edge2);
    else state.edges.push(edge1, edge2);
    return junction;
  }

  function autoLayoutFlowchart() {
    A.closeInlineEditor?.(true);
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

    const dagEdges = [];
    for (const e of state.edges) {
      if (!flowIds.has(e.from) || !flowIds.has(e.to) || e.from === e.to) continue;
      if (e.isReturn) continue;
      const toNode = getNode(e.to);
      if (toNode && (toNode.type === 'for' || toNode.type === 'while_block' || toNode.type === 'dowhile_block') && e.toPort === 'left') continue;
      dagEdges.push(e);
    }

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
        if (onStack.has(e.to)) continue;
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

    while (queue.length > 0) {
      const u = queue.shift();
      const uLayer = layer.get(u) || 0;
      const uNode = getNode(u);
      const pCols = parentCols.get(u);
      if (pCols && pCols.length > 0) {
        colPref.set(u, pCols.reduce((a, b) => a + b, 0) / pCols.length);
      }
      const uCol = colPref.get(u) || 0;

      for (const e of adj.get(u) || []) {
        const v = e.to;
        layer.set(v, Math.max(layer.get(v) || 0, uLayer + 1));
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

    let maxLayer = 0;
    for (const lv of layer.values()) maxLayer = Math.max(maxLayer, lv);
    for (const n of flowNodes) {
      if (!layer.has(n.id)) {
        layer.set(n.id, ++maxLayer);
        colPref.set(n.id, 0);
      }
    }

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
      const desired = rowNodes.map((n) => ({
        node: n,
        cx: baseCenterX + (colPref.get(n.id) || 0) * colSpacing,
      }));
      for (let i = 1; i < desired.length; i++) {
        const prev = desired[i - 1];
        const cur = desired[i];
        const minGap = prev.node.width / 2 + cur.node.width / 2 + 56;
        if (cur.cx - prev.cx < minGap) cur.cx = prev.cx + minGap;
      }
      for (const item of desired) {
        const n = item.node;
        const yOff = Math.round((maxH - n.height) / 2);
        n.x = n.type === 'junction' ? Math.round(item.cx - n.width / 2) : Math.round(snap(item.cx) - n.width / 2);
        n.y = n.type === 'junction' ? Math.round(curY + yOff) : snap(curY + yOff);
      }
      curY += maxH + (rowNodes.every((n) => n.type === 'junction') ? 44 : 52);
    }

    const minFlowX = Math.min(...flowNodes.map((n) => n.x));
    const maxFlowX = Math.max(...flowNodes.map((n) => n.x + n.width));
    let vtY = 40;
    for (const vt of varTables) {
      vt.x = snap(minFlowX - vt.width - 72);
      vt.y = snap(vtY);
      vtY += vt.height + 28;
    }
    let noteY = 40;
    for (const nt of auxNotes) {
      nt.x = snap(maxFlowX + 72);
      nt.y = snap(noteY);
      noteY += nt.height + 24;
    }

    state.edges.forEach((e) => { e.waypoints = null; });
    A.pushHistory();
    A.render?.();
    A.zoomToFit?.();
    if (window.FlowSettings) window.FlowSettings.feedback('save');
    showToast('Flowchart riordinato automaticamente');
  }

  Object.assign(A, {
    getPortLocalCoords,
    getPortCoords,
    getClosestPort,
    offsetPoint,
    getEdgeLabelPosition,
    syncEdgeBranchFromLabel,
    hasBacktrack,
    matchesPortDir,
    simplifyPolyline,
    segmentIntersectsRect,
    polylineMidpoint,
    routeOrthogonal,
    shouldShowArrow,
    computeEdgePath,
    edgeGeomCache,
    pointToSegmentDist,
    findEdgeAtPoint,
    splitEdgeWithJunction,
    autoLayoutFlowchart,
  });
})();
