(() => {
  'use strict';

  const PROFILE_KEY = 'flowdraw_collab_profile_v1';
  const ROOM_META_KEY = 'flowdraw_room_meta_v1';
  const PALETTE = [
    '#6366f1', '#ec4899', '#10b981', '#f59e0b', '#06b6d4', '#8b5cf6',
    '#f97316', '#14b8a6', '#ef4444', '#3b82f6', '#84cc16', '#d946ef',
  ];
  const CLOUD_BROKERS = [
    'wss://broker.emqx.io:8084/mqtt',
    'wss://test.mosquitto.org:8081',
  ];

  let hooks = null;
  let profile = loadProfile();
  let transport = null;
  let active = false;
  let roomId = null;
  let editorKey = null;
  let verifyHash = null;
  let role = 'editor';       // 'editor' | 'viewer'
  let selfId = null;
  let selfColor = PALETTE[0];
  let rev = 0;
  let applyingRemote = false;
  let followingPeerId = null;
  let altPeekActive = false;
  let receivedInitialDoc = false;
  let needDocRetryTimer = null;
  let lamportClock = 0;
  let lastSyncedDoc = null;
  let offlineOpQueue = [];
  const seenNonces = new Map(); // nonce -> ts (anti-replay window)
  let lanServerState = { running: false, ip: '', port: 0, url: '' };
  let reconnectTimer = null;
  let reconnectAttempts = 0;

  const peers = new Map();
  let rafId = null;
  let lastCursorSentAt = 0;
  let lastSentWorldX = null;
  let lastSentWorldY = null;
  let docSyncTimer = null;

  // Local pointer speed tracker for anti-accidental-hover dwell
  let localMouseX = 0;
  let localMouseY = 0;
  let localMouseT = 0;
  let localMouseSpeed = 0;

  // DOM refs
  let cursorsLayer = null;
  let remoteSelLayer = null;
  let presenceBar = null;
  let btnCollab = null;
  let collabPopover = null;
  let readonlyPill = null;

  function loadProfile() {
    try {
      const p = JSON.parse(localStorage.getItem(PROFILE_KEY) || '{}');
      return {
        name: typeof p.name === 'string' && p.name.trim() ? p.name.trim().slice(0, 24) : '',
        cursorMode: ['smart', 'always', 'click'].includes(p.cursorMode) ? p.cursorMode : 'smart',
      };
    } catch (_) {
      return { name: '', cursorMode: 'smart' };
    }
  }

  function saveProfile() {
    try { localStorage.setItem(PROFILE_KEY, JSON.stringify(profile)); } catch (_) {}
  }

  function getRoomMetaMap() {
    try { return JSON.parse(localStorage.getItem(ROOM_META_KEY) || '{}'); } catch (_) { return {}; }
  }

  function saveDocCollabMeta(docId) {
    if (!docId || !active) return;
    const map = getRoomMetaMap();
    const list = [{ name: getDisplayName(), color: selfColor, role }];
    for (const p of peers.values()) {
      list.push({ name: p.name, color: p.color, role: p.role });
    }
    map[docId] = {
      roomId,
      readOnly: role === 'viewer',
      collaborators: list.slice(0, 8),
      updatedAt: Date.now(),
    };
    try { localStorage.setItem(ROOM_META_KEY, JSON.stringify(map)); } catch (_) {}
  }

  function getDocCollabMeta(docId) {
    return getRoomMetaMap()[docId] || null;
  }

  function getDisplayName() {
    if (profile.name) return profile.name;
    const fallback = `Utente ${Math.floor(10 + Math.random() * 89)}`;
    profile.name = fallback;
    saveProfile();
    return fallback;
  }

  function randomId(len = 6, upper = false) {
    const chars = upper ? 'ABCDEFGHJKMNPQRSTUVWXYZ23456789' : 'abcdefghjkmnpqrstuvwxyz23456789';
    const arr = new Uint8Array(len);
    crypto.getRandomValues(arr);
    let out = '';
    for (let i = 0; i < len; i++) out += chars[arr[i] % chars.length];
    return out;
  }

  async function sha256Hex(str) {
    const buf = new TextEncoder().encode(str);
    const hash = await crypto.subtle.digest('SHA-256', buf);
    return Array.from(new Uint8Array(hash)).map((b) => b.toString(16).padStart(2, '0')).join('');
  }

  function escapeHtml(s) {
    return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function initialOf(name) {
    const t = String(name || '?').trim();
    return (t[0] || '?').toUpperCase();
  }

  function isNativeDesktop() {
    return Boolean(window.ipc && typeof window.ipc.postMessage === 'function') || location.protocol === 'flowdraw:';
  }

  // =========================================================================
  // Zero-Dependency Free Real-Time Transport (MQTT v3.1.1 over WSS)
  // =========================================================================
  function createLiveTransport(topic, onMessage, onOpen, onClose) {
    let ws = null;
    let keepaliveTimer = null;
    let closedByUser = false;
    let brokerIdx = 0;
    let rxBuf = new Uint8Array(0);
    const te = new TextEncoder();
    const td = new TextDecoder();

    function encodeVarLen(n) {
      const out = [];
      do {
        let d = n % 128;
        n = Math.floor(n / 128);
        if (n > 0) d |= 0x80;
        out.push(d);
      } while (n > 0);
      return out;
    }

    function encodeStr(s) {
      const b = te.encode(s);
      return [b.length >> 8, b.length & 0xff, ...b];
    }

    function pkt(header, body) {
      const vl = encodeVarLen(body.length);
      const out = new Uint8Array(1 + vl.length + body.length);
      out[0] = header;
      out.set(vl, 1);
      out.set(body, 1 + vl.length);
      return out;
    }

    function connectNext() {
      if (closedByUser) return;
      const url = CLOUD_BROKERS[brokerIdx % CLOUD_BROKERS.length];
      try {
        ws = new WebSocket(url, 'mqtt');
        ws.binaryType = 'arraybuffer';
      } catch (_) {
        brokerIdx++;
        if (brokerIdx < CLOUD_BROKERS.length) connectNext();
        else onClose('Connessione non riuscita');
        return;
      }

      const timeout = setTimeout(() => {
        if (ws && ws.readyState !== WebSocket.OPEN) {
          try { ws.close(); } catch (_) {}
        }
      }, 5000);

      ws.onopen = () => {
        clearTimeout(timeout);
        const clientId = `fd_${randomId(10)}`;
        const body = [...encodeStr('MQTT'), 4, 2, 0, 30, ...encodeStr(clientId)];
        ws.send(pkt(0x10, body));
      };

      ws.onmessage = (ev) => {
        const incoming = new Uint8Array(ev.data);
        const merged = new Uint8Array(rxBuf.length + incoming.length);
        merged.set(rxBuf, 0);
        merged.set(incoming, rxBuf.length);
        rxBuf = merged;

        let off = 0;
        while (off + 2 <= rxBuf.length) {
          const firstByte = rxBuf[off];
          const type = firstByte >> 4;
          let mul = 1;
          let rem = 0;
          let idx = off + 1;
          let complete = false;
          while (idx < rxBuf.length) {
            const digit = rxBuf[idx++];
            rem += (digit & 127) * mul;
            mul *= 128;
            if ((digit & 128) === 0) { complete = true; break; }
          }
          if (!complete || idx + rem > rxBuf.length) break;
          const payloadStart = idx;
          const payloadEnd = idx + rem;
          off = payloadEnd;

          if (type === 2) {
            const subBody = [0, 1, ...encodeStr(topic), 0];
            ws.send(pkt(0x82, subBody));
            keepaliveTimer = setInterval(() => {
              if (ws && ws.readyState === WebSocket.OPEN) ws.send(new Uint8Array([0xc0, 0x00]));
            }, 22000);
            onOpen();
          } else if (type === 3) {
            const qos = (firstByte >> 1) & 3;
            const tLen = (rxBuf[payloadStart] << 8) | rxBuf[payloadStart + 1];
            let pOff = payloadStart + 2 + tLen;
            if (qos > 0) pOff += 2;
            const msgStr = td.decode(rxBuf.subarray(pOff, payloadEnd));
            try { onMessage(JSON.parse(msgStr)); } catch (_) {}
          }
        }
        rxBuf = rxBuf.subarray(off);
      };

      ws.onerror = () => {};
      ws.onclose = () => {
        clearTimeout(timeout);
        if (keepaliveTimer) { clearInterval(keepaliveTimer); keepaliveTimer = null; }
        if (closedByUser) return;
        brokerIdx++;
        if (brokerIdx < CLOUD_BROKERS.length) connectNext();
        else onClose('Connessione interrotta');
      };
    }

    connectNext();

    return {
      kind: 'cloud',
      send(obj) {
        if (!ws || ws.readyState !== WebSocket.OPEN) return;
        const data = te.encode(JSON.stringify(obj));
        ws.send(pkt(0x30, [...encodeStr(topic), ...data]));
      },
      close() {
        closedByUser = true;
        if (keepaliveTimer) { clearInterval(keepaliveTimer); keepaliveTimer = null; }
        if (ws) { try { ws.close(); } catch (_) {} }
      },
    };
  }

  // Optional direct WS transport if running against a dedicated self-hosted server
  async function tryDetectLocalWs() {
    if (location.protocol !== 'http:' && location.protocol !== 'https:') return null;
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 350);
    try {
      const res = await fetch(`${location.origin}/api/health`, { signal: ctrl.signal, cache: 'no-store' });
      clearTimeout(timer);
      if (!res.ok) return null;
      const d = await res.json();
      return d && d.ok ? location.origin.replace(/^https:\/\//i, 'wss://').replace(/^http:\/\//i, 'ws://') : null;
    } catch (_) {
      clearTimeout(timer);
      return null;
    }
  }

  function createDirectWsTransport(wsBase, rId, key, name, onMessage, onOpen, onClose) {
    const qs = new URLSearchParams({ room: rId, name });
    if (key) qs.set('key', key);
    const ws = new WebSocket(`${wsBase}/ws?${qs.toString()}`);
    let closedByUser = false;
    ws.onopen = () => onOpen();
    ws.onmessage = (ev) => { try { onMessage(JSON.parse(ev.data)); } catch (_) {} };
    ws.onerror = () => {};
    ws.onclose = () => { if (!closedByUser) onClose('Connessione interrotta'); };
    return {
      kind: 'direct',
      send(obj) { if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(obj)); },
      close() { closedByUser = true; try { ws.close(); } catch (_) {} },
    };
  }

  // =========================================================================
  // Cryptographic HMAC-SHA256 Signing & Anti-Replay Verification (Zero plaintext key!)
  // =========================================================================
  const REPLAY_WINDOW_MS = 120_000;

  async function importHmacKey(secretStr) {
    if (!crypto?.subtle) return null;
    const raw = new TextEncoder().encode(String(secretStr || ''));
    return crypto.subtle.importKey('raw', raw, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
  }

  function bytesToHex(buf) {
    return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('');
  }

  function constantTimeEqual(a, b) {
    if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
    let diff = 0;
    for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
    return diff === 0;
  }

  function canonicalSignInput(msg) {
    const clean = { t: msg.t, id: msg.id || '', clock: msg.clock || 0, ts: msg.ts, nonce: msg.nonce };
    if (msg.ops !== undefined) clean.ops = msg.ops;
    if (msg.doc !== undefined) clean.doc = msg.doc;
    return JSON.stringify(clean);
  }

  async function signCollabMessage(msg, secretKey) {
    const out = { ...msg, ts: Date.now(), nonce: randomId(12) };
    delete out.k; // NEVER transmit editorKey in plaintext!
    if (secretKey && crypto?.subtle) {
      const macKey = await importHmacKey(secretKey);
      const sigBuf = await crypto.subtle.sign('HMAC', macKey, new TextEncoder().encode(canonicalSignInput(out)));
      out.sig = bytesToHex(sigBuf);
      out.vh = (await sha256Hex(secretKey)).slice(0, 16);
    }
    return out;
  }

  function pruneSeenNonces(now) {
    for (const [n, ts] of seenNonces.entries()) {
      if (now - ts > REPLAY_WINDOW_MS * 2) seenNonces.delete(n);
    }
  }

  async function verifyCollabMessage(msg, expectedSecretKey, expectedVerifyHash, nonceStore = seenNonces) {
    if (!msg || typeof msg !== 'object') return false;
    if (msg.k !== undefined) return false; // Reject legacy plaintext-key messages
    if (!msg.sig || !msg.nonce || typeof msg.ts !== 'number') return false;
    const now = Date.now();
    if (Math.abs(now - msg.ts) > REPLAY_WINDOW_MS) return false;
    pruneSeenNonces(now);
    if (nonceStore.has(msg.nonce)) return false;

    if (expectedSecretKey && crypto?.subtle) {
      const macKey = await importHmacKey(expectedSecretKey);
      const sigBuf = await crypto.subtle.sign('HMAC', macKey, new TextEncoder().encode(canonicalSignInput(msg)));
      const expectedHex = bytesToHex(sigBuf);
      if (!constantTimeEqual(expectedHex, String(msg.sig))) return false;
      nonceStore.set(msg.nonce, now);
      return true;
    }
    if (expectedVerifyHash) {
      if (!constantTimeEqual(String(msg.vh || ''), String(expectedVerifyHash))) return false;
      nonceStore.set(msg.nonce, now);
      return true;
    }
    nonceStore.set(msg.nonce, now);
    return true;
  }

  // =========================================================================
  // Granular Op-Sync Diff Engine (Lamport Clock + Offline Queue)
  // =========================================================================
  function computeDocOps(prevDoc, nextDoc, clock) {
    const ops = [];
    if (!prevDoc || !nextDoc) return ops;
    const pNodes = Array.isArray(prevDoc.nodes) ? prevDoc.nodes : [];
    const nNodes = Array.isArray(nextDoc.nodes) ? nextDoc.nodes : [];
    const pEdges = Array.isArray(prevDoc.edges) ? prevDoc.edges : [];
    const nEdges = Array.isArray(nextDoc.edges) ? nextDoc.edges : [];

    if (prevDoc.title !== nextDoc.title || prevDoc.problemText !== nextDoc.problemText || prevDoc.arrowMode !== nextDoc.arrowMode) {
      ops.push({
        op: 'meta:update',
        clock,
        patch: { title: nextDoc.title, problemText: nextDoc.problemText || '', arrowMode: nextDoc.arrowMode || 'auto' },
      });
    }

    const pNodeMap = new Map(pNodes.map((n) => [n.id, n]));
    const nNodeMap = new Map(nNodes.map((n) => [n.id, n]));
    for (const [id, n] of nNodeMap.entries()) {
      const prev = pNodeMap.get(id);
      if (!prev) {
        ops.push({ op: 'node:add', id, node: n, clock });
      } else if (JSON.stringify(prev) !== JSON.stringify(n)) {
        ops.push({ op: n.type === 'vartable' ? 'vartable:update' : 'node:update', id, node: n, clock });
      }
    }
    for (const id of pNodeMap.keys()) {
      if (!nNodeMap.has(id)) ops.push({ op: 'node:delete', id, clock });
    }

    const pEdgeMap = new Map(pEdges.map((e) => [e.id, e]));
    const nEdgeMap = new Map(nEdges.map((e) => [e.id, e]));
    for (const [id, e] of nEdgeMap.entries()) {
      const prev = pEdgeMap.get(id);
      if (!prev) {
        ops.push({ op: 'edge:add', id, edge: e, clock });
      } else if (JSON.stringify(prev) !== JSON.stringify(e)) {
        ops.push({ op: 'edge:update', id, edge: e, clock });
      }
    }
    for (const id of pEdgeMap.keys()) {
      if (!nEdgeMap.has(id)) ops.push({ op: 'edge:delete', id, clock });
    }
    return ops;
  }

  // =========================================================================
  // Invite Code Parsing & Room Lifecycle
  // =========================================================================
  function parseInviteString(raw) {
    const s = String(raw || '').trim();
    if (!s) return null;

    // LAN invite: FD:LAN:<ip>:<port>:<room>:<editorKey>
    const lanM = s.match(/^FD:LAN:([^:]+):(\d+):([A-Za-z0-9_-]+)(?::([A-Za-z0-9_-]+))?$/i);
    if (lanM) {
      return {
        lanWsBase: `ws://${lanM[1]}:${lanM[2]}`,
        roomId: lanM[3],
        editorKey: lanM[4] || null,
        verifyHash: null,
        isCreator: false,
      };
    }

    // Short desktop code: FD:E:<room>:<editorKey> or FD:V:<room>:<verifyHash>
    const m = s.match(/^FD:(E|V):([A-Za-z0-9_-]+):([A-Za-z0-9_-]+)$/i);
    if (m) {
      const mode = m[1].toUpperCase();
      return {
        roomId: m[2],
        editorKey: mode === 'E' ? m[3] : null,
        verifyHash: mode === 'V' ? m[3] : null,
        isCreator: false,
      };
    }

    // URL with #room=...
    const hashIdx = s.indexOf('#room=');
    if (hashIdx >= 0) {
      const p = new URLSearchParams(s.slice(hashIdx + 1));
      const r = p.get('room');
      if (r) {
        return {
          roomId: r,
          editorKey: p.get('k') || null,
          verifyHash: p.get('h') || null,
          isCreator: false,
        };
      }
    }

    // Bare room code -> join as read-only viewer
    if (/^[A-Za-z0-9_-]{4,32}$/.test(s)) {
      return { roomId: s, editorKey: null, verifyHash: null, isCreator: false };
    }
    return null;
  }

  async function joinRoom(opts = {}) {
    if (window.FlowSettings?.isSchoolBlocked?.('collab')) {
      hooks?.showToast?.('Collaborazione disattivata dalla Modalità Scuola');
      return;
    }
    leaveRoom(true);

    roomId = (opts.roomId || randomId(6, true)).replace(/[^a-zA-Z0-9_-]/g, '');
    editorKey = opts.editorKey || null;
    verifyHash = opts.verifyHash || null;
    const isCreator = !!opts.isCreator;

    if (isCreator && !editorKey) editorKey = randomId(14);
    if (editorKey && !verifyHash) verifyHash = (await sha256Hex(editorKey)).slice(0, 16);

    active = true;
    peers.clear();
    followingPeerId = null;

    const wsBase = opts.lanWsBase || (await tryDetectLocalWs());
    if (wsBase) {
      role = editorKey || isCreator ? 'editor' : 'viewer';
      transport = createDirectWsTransport(
        wsBase,
        roomId,
        editorKey || '',
        getDisplayName(),
        handleDirectMessage,
        () => {
          reconnectAttempts = 0;
          flushOfflineQueue();
          updatePresenceUI();
        },
        (msg) => {
          if (active) {
            hooks?.showToast?.(msg);
            scheduleReconnect(opts);
          }
        }
      );
    } else {
      selfId = `c_${randomId(8)}`;
      selfColor = PALETTE[Math.floor(Math.random() * PALETTE.length)];
      role = editorKey ? 'editor' : 'viewer';
      applyReadOnlyState();

      transport = createLiveTransport(
        `flowdraw/v1/${roomId}`,
        handleCloudMessage,
        () => {
          reconnectAttempts = 0;
          receivedInitialDoc = isCreator;
          const sendHello = () => {
            if (!active || !transport) return;
            transport.send({
              t: 'hello',
              id: selfId,
              name: getDisplayName(),
              color: selfColor,
              role,
              needDoc: !isCreator && !receivedInitialDoc,
            });
          };
          sendHello();
          flushOfflineQueue();
          if (!isCreator) {
            let tries = 0;
            clearInterval(needDocRetryTimer);
            needDocRetryTimer = setInterval(() => {
              if (!active || receivedInitialDoc || ++tries > 3) {
                clearInterval(needDocRetryTimer);
                needDocRetryTimer = null;
                return;
              }
              sendHello();
            }, 1800);
          }
          if (isCreator && hooks?.getCompactDoc) setTimeout(() => broadcastDocNow(), 250);
          updatePresenceUI();
          hooks?.showToast?.(role === 'viewer' ? 'Solo lettura' : 'Sessione attiva');
        },
        (msg) => {
          if (active) {
            hooks?.showToast?.(msg);
            scheduleReconnect(opts);
          }
        }
      );
    }

    updateUrlHash();
    applyReadOnlyState();
    updatePresenceUI();
  }

  function scheduleReconnect(lastOpts) {
    if (!active || reconnectAttempts >= 5) return;
    clearTimeout(reconnectTimer);
    const delay = Math.min(8000, 800 * Math.pow(2, reconnectAttempts++));
    reconnectTimer = setTimeout(() => {
      if (active) joinRoom({ ...lastOpts, roomId, editorKey, verifyHash });
    }, delay);
  }

  async function flushOfflineQueue() {
    if (!active || !transport || !offlineOpQueue.length || role !== 'editor') return;
    const queued = offlineOpQueue.splice(0, offlineOpQueue.length);
    const payload = await signCollabMessage({ t: 'ops', id: selfId, clock: ++lamportClock, ops: queued }, editorKey);
    transport.send(payload);
  }

  function leaveRoom(silent = false) {
    clearTimeout(reconnectTimer);
    reconnectTimer = null;
    reconnectAttempts = 0;
    lastSyncedDoc = null;
    offlineOpQueue = [];
    if (transport) {
      if (transport.kind === 'cloud' && selfId) {
        try { transport.send({ t: 'leave', id: selfId }); } catch (_) {}
      }
      transport.close();
      transport = null;
    }
    active = false;
    roomId = null;
    editorKey = null;
    verifyHash = null;
    role = 'editor';
    selfId = null;
    followingPeerId = null;
    receivedInitialDoc = false;
    clearInterval(needDocRetryTimer);
    needDocRetryTimer = null;

    for (const p of peers.values()) destroyPeerCursor(p);
    peers.clear();
    if (remoteSelLayer) remoteSelLayer.innerHTML = '';
    if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
    applyReadOnlyState();
    updatePresenceUI();
    if (!isNativeDesktop() && location.hash.startsWith('#room=') && history.replaceState) {
      history.replaceState(null, '', location.pathname + location.search);
    }
    if (!silent) hooks?.showToast('Disconnesso');
  }

  function updateUrlHash() {
    if (isNativeDesktop() || !active || !roomId || !history.replaceState) return;
    const p = new URLSearchParams();
    p.set('room', roomId);
    if (role === 'editor' && editorKey) p.set('k', editorKey);
    if (verifyHash) p.set('h', verifyHash);
    history.replaceState(null, '', `${location.pathname}${location.search}#${p.toString()}`);
  }

  function getInviteText(targetRole = 'editor') {
    if (!active || !roomId) return '';
    if (isNativeDesktop()) {
      return targetRole === 'editor' && editorKey
        ? `FD:E:${roomId}:${editorKey}`
        : `FD:V:${roomId}:${verifyHash || roomId}`;
    }
    const p = new URLSearchParams();
    p.set('room', roomId);
    if (targetRole === 'editor' && editorKey) p.set('k', editorKey);
    if (verifyHash) p.set('h', verifyHash);
    return `${location.origin}${location.pathname}#${p.toString()}`;
  }

  function applyReadOnlyState() {
    const ro = active && role === 'viewer';
    document.documentElement.setAttribute('data-readonly', ro ? 'true' : 'false');
    if (readonlyPill) readonlyPill.classList.toggle('hidden', !ro);
    const titleEl = document.getElementById('doc-title');
    if (titleEl) titleEl.readOnly = ro;
    const tracciaEl = document.getElementById('traccia-textarea');
    if (tracciaEl) tracciaEl.readOnly = ro;
  }

  // =========================================================================
  // Incoming Message Handlers (shared peer events deduplicated)
  // =========================================================================
  function handleSharedPeerMsg(msg) {
    switch (msg.t) {
      case 'leave': {
        const leaving = peers.get(msg.id);
        removePeer(msg.id);
        if (leaving && leaving.role === 'editor' && role === 'viewer') {
          const hasEditor = Array.from(peers.values()).some((p) => p.role === 'editor');
          if (!hasEditor) hooks?.showToast("L'editor ha lasciato la sessione");
        }
        return true;
      }
      case 'rename': {
        const p = peers.get(msg.id);
        if (p && msg.name) {
          p.name = msg.name;
          updatePeerCursorContent(p);
          updatePresenceUI();
          renderRemoteSelections();
        }
        return true;
      }
      case 'cur':
        if (!peers.has(msg.id) && msg.name) {
          upsertPeer({ id: msg.id, name: msg.name, color: msg.color || pickUnusedColor(), role: msg.role || 'viewer' }, false);
          updatePresenceUI();
        }
        onRemoteCursor(msg.id, msg.x, msg.y);
        return true;
      case 'sel': {
        const p = peers.get(msg.id);
        if (p) {
          const prevEdit = p.edit;
          p.sel = Array.isArray(msg.ids) ? msg.ids : [];
          p.edit = msg.edit || null;
          if (p.edit && p.edit !== prevEdit) triggerPeek(p, 2000);
          renderRemoteSelections();
          if (followingPeerId === p.id && p.sel[0]) hooks?.panToNodeId?.(p.sel[0]);
        }
        return true;
      }
      case 'ping':
        spawnPingRipple(msg.x, msg.y, msg.color || '#6366f1', msg.name || 'Utente');
        return true;
      default:
        return false;
    }
  }

  function handleDirectMessage(msg) {
    if (!msg || !msg.t || handleSharedPeerMsg(msg)) return;
    switch (msg.t) {
      case 'welcome':
        selfId = msg.id;
        role = msg.role === 'editor' ? 'editor' : 'viewer';
        if (msg.editorKey) editorKey = msg.editorKey;
        selfColor = msg.color || PALETTE[0];
        rev = msg.rev || 0;
        applyReadOnlyState();
        updateUrlHash();
        peers.clear();
        if (Array.isArray(msg.peers)) msg.peers.forEach((p) => upsertPeer(p, false));
        if (msg.doc && hooks?.applyRemoteDoc) {
          receivedInitialDoc = true;
          applyingRemote = true;
          try { hooks.applyRemoteDoc(msg.doc); } finally { applyingRemote = false; }
        } else if (role === 'editor' && hooks?.getCompactDoc) {
          broadcastDocNow();
        }
        updatePresenceUI();
        renderRemoteSelections();
        saveDocCollabMeta(hooks?.getCurrentDocId?.());
        hooks?.showToast(role === 'viewer' ? 'Solo lettura' : 'Sessione attiva');
        break;
      case 'join':
        if (msg.peer) {
          const p = upsertPeer(msg.peer, true);
          updatePresenceUI();
          saveDocCollabMeta(hooks?.getCurrentDocId?.());
          if (p) hooks?.showToast(`${p.name} si è unito`);
        }
        break;
      case 'doc':
        if (msg.doc && hooks?.applyRemoteDoc) {
          receivedInitialDoc = true;
          rev = Math.max(rev, msg.rev || rev + 1);
          applyingRemote = true;
          try { hooks.applyRemoteDoc(msg.doc); } finally { applyingRemote = false; }
          renderRemoteSelections();
        }
        break;
      case 'err':
        hooks?.showToast('Solo lettura');
        break;
    }
  }

  async function handleCloudMessage(msg) {
    if (!msg || !msg.t || msg.id === selfId || handleSharedPeerMsg(msg)) return;
    switch (msg.t) {
      case 'hello': {
        const p = upsertPeer({
          id: msg.id,
          name: msg.name || 'Utente',
          color: msg.color || pickUnusedColor(),
          role: msg.role === 'editor' ? 'editor' : 'viewer',
        }, true);
        updatePresenceUI();
        saveDocCollabMeta(hooks?.getCurrentDocId?.());
        transport?.send({ t: 'here', id: selfId, name: getDisplayName(), color: selfColor, role });
        if (msg.needDoc && role === 'editor' && hooks?.getCompactDoc) broadcastDocNow();
        if (p) hooks?.showToast(`${p.name} si è unito`);
        break;
      }
      case 'here':
        upsertPeer({
          id: msg.id,
          name: msg.name || 'Utente',
          color: msg.color || pickUnusedColor(),
          role: msg.role === 'editor' ? 'editor' : 'viewer',
        }, false);
        updatePresenceUI();
        break;
      case 'doc': {
        if (verifyHash || editorKey) {
          const okSig = await verifyCollabMessage(msg, editorKey, verifyHash);
          if (!okSig) return;
        }
        if (msg.doc && hooks?.applyRemoteDoc) {
          receivedInitialDoc = true;
          lamportClock = Math.max(lamportClock, Number(msg.clock) || 0) + 1;
          applyingRemote = true;
          try {
            hooks.applyRemoteDoc(msg.doc);
            lastSyncedDoc = hooks?.getCompactDoc ? JSON.parse(JSON.stringify(hooks.getCompactDoc())) : null;
          } finally { applyingRemote = false; }
          renderRemoteSelections();
        }
        break;
      }
      case 'ops': {
        if (verifyHash || editorKey) {
          const okSig = await verifyCollabMessage(msg, editorKey, verifyHash);
          if (!okSig) return;
        }
        if (Array.isArray(msg.ops) && hooks?.applyRemoteOp) {
          receivedInitialDoc = true;
          lamportClock = Math.max(lamportClock, Number(msg.clock) || 0) + 1;
          applyingRemote = true;
          try {
            for (const op of msg.ops) hooks.applyRemoteOp(op);
            lastSyncedDoc = hooks?.getCompactDoc ? JSON.parse(JSON.stringify(hooks.getCompactDoc())) : null;
          } finally { applyingRemote = false; }
          renderRemoteSelections();
        }
        break;
      }
    }
  }

  function pickUnusedColor() {
    const used = new Set([selfColor, ...Array.from(peers.values()).map((p) => p.color)]);
    return PALETTE.find((c) => !used.has(c)) || PALETTE[peers.size % PALETTE.length];
  }

  // =========================================================================
  // Multi-Color Cursors & Hover-Intent Opening Animation
  // =========================================================================
  function upsertPeer(data, peekOnJoin) {
    if (!data || data.id == null || data.id === selfId) return null;
    let p = peers.get(data.id);
    if (!p) {
      p = {
        id: data.id,
        name: String(data.name || 'Utente').slice(0, 26),
        color: data.color || pickUnusedColor(),
        role: data.role === 'editor' ? 'editor' : 'viewer',
        targetX: 0, targetY: 0, curX: 0, curY: 0,
        hasPos: false, lastMoveAt: 0,
        sel: Array.isArray(data.sel) ? data.sel : [],
        edit: data.edit || null,
        el: null, pillOpen: false, pinned: false,
        dwellTimer: null, closeTimer: null, peekTimer: null,
      };
      peers.set(data.id, p);
      createPeerCursorElement(p);
      if (peekOnJoin) triggerPeek(p, 2200);
    } else {
      if (data.name) p.name = data.name;
      if (data.color) p.color = data.color;
      if (data.role) p.role = data.role;
      updatePeerCursorContent(p);
    }
    return p;
  }

  function removePeer(id) {
    const p = peers.get(id);
    if (!p) return;
    if (followingPeerId === id) followingPeerId = null;
    destroyPeerCursor(p);
    peers.delete(id);
    renderRemoteSelections();
    updatePresenceUI();
  }

  function destroyPeerCursor(p) {
    clearTimeout(p.dwellTimer);
    clearTimeout(p.closeTimer);
    clearTimeout(p.peekTimer);
    if (p.el && p.el.parentNode) p.el.parentNode.removeChild(p.el);
    p.el = null;
  }

  function createPeerCursorElement(p) {
    if (!cursorsLayer) return;
    const el = document.createElement('div');
    el.className = 'remote-cursor hidden';
    el.dataset.peerId = String(p.id);
    el.style.setProperty('--cursor-color', p.color);
    el.innerHTML = `
      <div class="remote-cursor-hit">
        <svg class="remote-cursor-arrow" width="20" height="22" viewBox="0 0 20 22" fill="none">
          <path d="M2.2 1.8L17.4 10.6L10.3 12.2L6.7 19.2L2.2 1.8Z" fill="${p.color}" stroke="#ffffff" stroke-width="1.8" stroke-linejoin="round"/>
        </svg>
        <div class="remote-cursor-badge">
          <span class="remote-cursor-dot">${escapeHtml(initialOf(p.name))}</span>
          <span class="remote-cursor-name-wrap">
            <span class="remote-cursor-name">${escapeHtml(p.name)}</span>
            ${p.role === 'viewer' ? '<span class="remote-cursor-role">👁️</span>' : ''}
          </span>
        </div>
      </div>
    `;

    const hit = el.querySelector('.remote-cursor-hit');
    hit.addEventListener('pointerenter', () => {
      clearTimeout(p.closeTimer);
      if (profile.cursorMode !== 'smart') return;
      clearTimeout(p.dwellTimer);
      const schedule = () => {
        p.dwellTimer = setTimeout(() => {
          if (localMouseSpeed > 0.45) { schedule(); return; }
          p.pillOpen = true;
          syncPeerPillClass(p);
        }, 220);
      };
      schedule();
    });

    hit.addEventListener('pointerleave', () => {
      clearTimeout(p.dwellTimer);
      if (profile.cursorMode !== 'smart' || p.pinned) return;
      clearTimeout(p.closeTimer);
      p.closeTimer = setTimeout(() => {
        p.pillOpen = false;
        syncPeerPillClass(p);
      }, 150);
    });

    hit.addEventListener('click', (e) => {
      e.stopPropagation();
      p.pinned = !p.pinned;
      p.pillOpen = p.pinned;
      syncPeerPillClass(p);
    });

    hit.addEventListener('dblclick', (e) => {
      e.stopPropagation();
      toggleFollowPeer(p.id);
    });

    cursorsLayer.appendChild(el);
    p.el = el;
    syncPeerPillClass(p);
  }

  function updatePeerCursorContent(p) {
    if (!p.el) return;
    p.el.style.setProperty('--cursor-color', p.color);
    const dot = p.el.querySelector('.remote-cursor-dot');
    const nameEl = p.el.querySelector('.remote-cursor-name');
    if (dot) dot.textContent = initialOf(p.name);
    if (nameEl) nameEl.textContent = p.name;
  }

  function triggerPeek(p, durationMs = 2200) {
    if (!p || !p.el || profile.cursorMode === 'always') return;
    clearTimeout(p.peekTimer);
    p.el.classList.add('pill-peek');
    p.peekTimer = setTimeout(() => p.el?.classList.remove('pill-peek'), durationMs);
  }

  function syncPeerPillClass(p) {
    if (!p.el) return;
    const open = profile.cursorMode === 'always' || altPeekActive || p.pillOpen || p.pinned;
    p.el.classList.toggle('pill-open', open);
    p.el.classList.toggle('pill-pinned', p.pinned);
  }

  function syncAllPeerPills() {
    for (const p of peers.values()) syncPeerPillClass(p);
  }

  function onRemoteCursor(id, x, y) {
    if (!Number.isFinite(x) || !Number.isFinite(y)) return;
    const p = peers.get(id);
    if (!p) return;
    p.targetX = x;
    p.targetY = y;
    p.lastMoveAt = performance.now();
    if (!p.hasPos) {
      p.curX = x;
      p.curY = y;
      p.hasPos = true;
      p.el?.classList.remove('hidden');
    }
    p.el?.classList.remove('cursor-idle');
    if (followingPeerId === p.id) hooks?.panToWorldPoint?.(x, y);
    wakeAnimation();
  }

  function wakeAnimation() {
    if (rafId !== null) return;
    rafId = requestAnimationFrame(stepCursorAnimation);
  }

  function stepCursorAnimation() {
    rafId = null;
    if (!hooks?.worldToScreen) return;
    let needsMore = false;
    const now = performance.now();
    for (const p of peers.values()) {
      if (!p.hasPos || !p.el) continue;
      const dx = p.targetX - p.curX;
      const dy = p.targetY - p.curY;
      if (Math.abs(dx) > 0.3 || Math.abs(dy) > 0.3) {
        p.curX += dx * 0.28;
        p.curY += dy * 0.28;
        needsMore = true;
      } else {
        p.curX = p.targetX;
        p.curY = p.targetY;
      }
      const sc = hooks.worldToScreen(p.curX, p.curY);
      p.el.style.transform = `translate3d(${sc.x.toFixed(1)}px, ${sc.y.toFixed(1)}px, 0)`;
      if (now - p.lastMoveAt > 18000) p.el.classList.add('cursor-idle');
    }
    if (needsMore) rafId = requestAnimationFrame(stepCursorAnimation);
  }

  function repositionOverlays() {
    if (!active || !hooks?.worldToScreen) return;
    for (const p of peers.values()) {
      if (!p.hasPos || !p.el) continue;
      const sc = hooks.worldToScreen(p.curX, p.curY);
      p.el.style.transform = `translate3d(${sc.x.toFixed(1)}px, ${sc.y.toFixed(1)}px, 0)`;
    }
    renderRemoteSelections();
  }

  // =========================================================================
  // Remote Selection Rings & Laser Pings
  // =========================================================================
  function renderRemoteSelections() {
    if (!remoteSelLayer || !hooks?.getNodeRectScreen) return;
    if (!active || peers.size === 0) {
      remoteSelLayer.innerHTML = '';
      return;
    }
    const frag = document.createDocumentFragment();
    for (const p of peers.values()) {
      for (const nid of (Array.isArray(p.sel) ? p.sel : [])) {
        const rect = hooks.getNodeRectScreen(nid);
        if (!rect) continue;
        const box = document.createElement('div');
        box.className = `remote-sel-ring${p.edit === nid ? ' editing' : ''}`;
        box.style.setProperty('--cursor-color', p.color);
        box.style.transform = `translate3d(${(rect.x - 4).toFixed(1)}px, ${(rect.y - 4).toFixed(1)}px, 0)`;
        box.style.width = `${(rect.w + 8).toFixed(1)}px`;
        box.style.height = `${(rect.h + 8).toFixed(1)}px`;
        if (p.edit === nid) {
          box.innerHTML = `<span class="remote-sel-tag">${escapeHtml(p.name)}</span>`;
        }
        frag.appendChild(box);
      }
    }
    remoteSelLayer.innerHTML = '';
    remoteSelLayer.appendChild(frag);
  }

  function spawnPingRipple(worldX, worldY, color, label) {
    if (!cursorsLayer || !hooks?.worldToScreen) return;
    const sc = hooks.worldToScreen(worldX, worldY);
    const el = document.createElement('div');
    el.className = 'canvas-ping-ripple';
    el.style.setProperty('--cursor-color', color);
    el.style.left = `${sc.x.toFixed(1)}px`;
    el.style.top = `${sc.y.toFixed(1)}px`;
    el.innerHTML = `<span class="ping-ring"></span><span class="ping-ring delay"></span><span class="ping-label">${escapeHtml(label)}</span>`;
    cursorsLayer.appendChild(el);
    setTimeout(() => el.remove(), 1150);
  }

  function sendPing(worldX, worldY) {
    if (!active || !transport) return;
    spawnPingRipple(worldX, worldY, selfColor, getDisplayName());
    transport.send({
      t: 'ping', id: selfId, name: getDisplayName(), color: selfColor,
      x: Math.round(worldX * 10) / 10, y: Math.round(worldY * 10) / 10,
    });
  }

  // =========================================================================
  // Outgoing Events (Throttled)
  // =========================================================================
  function notifyPointerMove(worldX, worldY) {
    if (!active || !transport) return;
    const now = performance.now();
    if (now - lastCursorSentAt < 33) return;
    if (lastSentWorldX !== null && Math.hypot(worldX - lastSentWorldX, worldY - lastSentWorldY) < 2.2) return;
    lastCursorSentAt = now;
    lastSentWorldX = worldX;
    lastSentWorldY = worldY;
    const payload = { t: 'cur', x: Math.round(worldX * 10) / 10, y: Math.round(worldY * 10) / 10 };
    if (transport.kind === 'cloud') {
      payload.id = selfId;
      payload.name = getDisplayName();
      payload.color = selfColor;
      payload.role = role;
    }
    transport.send(payload);
  }

  function notifySelection(ids, editingNodeId = null) {
    if (!active || !transport) return;
    transport.send({ t: 'sel', id: selfId, ids: Array.isArray(ids) ? ids.slice(0, 12) : [], edit: editingNodeId || null });
  }

  function notifyDocChanged() {
    if (!active || applyingRemote || role !== 'editor') return;
    clearTimeout(docSyncTimer);
    docSyncTimer = setTimeout(broadcastOpsOrDoc, 75);
  }

  async function broadcastOpsOrDoc() {
    if (!active || applyingRemote || role !== 'editor' || !hooks?.getCompactDoc) return;
    const curFull = window.FlowApp?.serializeDocument ? window.FlowApp.serializeDocument() : hooks.getCompactDoc();
    if (lastSyncedDoc && typeof hooks.applyRemoteOp === 'function') {
      const ops = computeDocOps(lastSyncedDoc, curFull, ++lamportClock);
      lastSyncedDoc = JSON.parse(JSON.stringify(curFull));
      if (ops.length === 0) return;
      if (!transport) {
        offlineOpQueue.push(...ops);
        return;
      }
      const signed = await signCollabMessage({ t: 'ops', id: selfId, clock: lamportClock, ops }, editorKey);
      transport.send(signed);
      return;
    }
    await broadcastDocNow();
  }

  async function broadcastDocNow() {
    if (!active || !transport || applyingRemote || role !== 'editor' || !hooks?.getCompactDoc) return;
    const compact = hooks.getCompactDoc();
    lastSyncedDoc = window.FlowApp?.serializeDocument
      ? JSON.parse(JSON.stringify(window.FlowApp.serializeDocument()))
      : JSON.parse(JSON.stringify(compact));
    const baseMsg = { t: 'doc', id: selfId, clock: ++lamportClock, doc: compact };
    const signed = await signCollabMessage(baseMsg, editorKey);
    transport.send(signed);
  }

  function toggleFollowPeer(peerId) {
    if (followingPeerId === peerId) {
      followingPeerId = null;
      hooks?.showToast('Hai smesso di seguire');
    } else {
      const p = peers.get(peerId);
      if (!p) return;
      followingPeerId = peerId;
      if (p.hasPos) hooks?.panToWorldPoint?.(p.curX, p.curY);
      else if (p.sel && p.sel[0]) hooks?.panToNodeId?.(p.sel[0]);
      hooks?.showToast(`Stai seguendo ${p.name}`);
    }
    updatePresenceUI();
  }

  function cancelFollow() {
    if (followingPeerId !== null) {
      followingPeerId = null;
      updatePresenceUI();
    }
  }

  // =========================================================================
  // Clean, Jargon-Free "Condividi" Popover & Presence Avatars
  // =========================================================================
  function updatePresenceUI() {
    if (btnCollab) {
      btnCollab.classList.toggle('collab-live-on', active);
      const lbl = btnCollab.querySelector('.collab-label');
      if (lbl) lbl.textContent = active ? `${peers.size + 1} online` : 'Collabora';
    }

    if (presenceBar) {
      presenceBar.innerHTML = '';
      if (active) {
        const list = [{ id: selfId, name: getDisplayName(), color: selfColor, role, isSelf: true }, ...peers.values()];
        list.slice(0, 4).forEach((u) => {
          const av = document.createElement('button');
          av.type = 'button';
          av.className = `presence-avatar${followingPeerId === u.id ? ' following' : ''}`;
          av.style.background = u.color;
          av.textContent = initialOf(u.name);
          av.title = u.isSelf ? u.name : `${u.name} · Segui`;
          av.addEventListener('click', () => {
            if (u.isSelf) toggleCollabPopover();
            else toggleFollowPeer(u.id);
          });
          presenceBar.appendChild(av);
        });
        if (list.length > 4) {
          const more = document.createElement('span');
          more.className = 'presence-more';
          more.textContent = `+${list.length - 4}`;
          presenceBar.appendChild(more);
        }
      }
    }

    renderCollabPopover();
  }

  function toggleCollabPopover(force) {
    if (!collabPopover) return;
    if (force !== false && window.FlowSettings?.isSchoolBlocked?.('collab')) {
      collabPopover.classList.add('hidden');
      hooks?.showToast?.('Collaborazione disattivata dalla Modalità Scuola');
      return;
    }
    const open = force !== undefined ? force : collabPopover.classList.contains('hidden');
    collabPopover.classList.toggle('hidden', !open);
    if (open) renderCollabPopover();
  }

  let invitePerm = 'editor'; // 'editor' | 'viewer'

  function renderCollabPopover() {
    if (!collabPopover || collabPopover.classList.contains('hidden')) return;
    if (role !== 'editor') invitePerm = 'viewer';

    const lockIcon = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>';
    const globeIcon = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>';
    const linkIcon = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>';

    const allUsers = active
      ? [{ id: selfId, name: getDisplayName(), color: selfColor, role, isSelf: true }, ...peers.values()]
      : [{ id: 'self', name: getDisplayName(), color: selfColor, role: 'editor', isSelf: true }];

    const peerRows = active
      ? allUsers.map((u) => `
          <div class="collab-peer-row">
            <span class="collab-peer-dot" style="background:${u.color}">${escapeHtml(initialOf(u.name))}</span>
            <span class="collab-peer-name">${escapeHtml(u.name)}${u.isSelf ? ' <em>Tu</em>' : ''}</span>
            <span class="collab-role-tag ${u.role}">${u.role === 'editor' ? 'Modifica' : 'Visualizza'}</span>
            ${u.isSelf ? '' : `<button type="button" class="collab-mini-btn btn-follow-peer" data-peer-id="${escapeHtml(u.id)}">${followingPeerId === u.id ? 'Smetti' : 'Segui'}</button>`}
          </div>
        `).join('')
      : '';

    collabPopover.innerHTML = `
      <div class="collab-pop-head">
        <strong>Condividi progetto</strong>
        <button type="button" class="modal-close" id="collab-pop-close" aria-label="Chiudi">&times;</button>
      </div>

      <div class="collab-section">
        <label for="collab-name-input">Persone che hanno accesso</label>
        <div class="collab-people-row">
          <span class="collab-peer-dot" style="background:${selfColor}">${escapeHtml(initialOf(getDisplayName()))}</span>
          <input id="collab-name-input" type="text" maxlength="24" value="${escapeHtml(getDisplayName())}" placeholder="Il tuo nome..." />
        </div>
        ${active && peers.size > 0 ? `<div class="collab-peer-list">${peerRows}</div>` : ''}
      </div>

      <div class="collab-section">
        <label>Livello di accesso</label>
        <div class="collab-access-row">
          <span class="collab-access-icon">${active ? globeIcon : lockIcon}</span>
          <select id="collab-access-mode" class="collab-access-select" aria-label="Chi può accedere">
            <option value="private"${!active ? ' selected' : ''}>Solo tu puoi accedere</option>
            <option value="anyone"${active ? ' selected' : ''}>Chiunque abbia il codice</option>
          </select>
          ${active ? `
            <select id="collab-perm-select" class="collab-perm-select" aria-label="Permesso" ${role !== 'editor' ? 'disabled' : ''}>
              ${role === 'editor' ? `<option value="editor"${invitePerm === 'editor' ? ' selected' : ''}>Modifica</option>` : ''}
              <option value="viewer"${invitePerm === 'viewer' ? ' selected' : ''}>Visualizza</option>
            </select>
          ` : ''}
        </div>
      </div>

      ${active ? `
        <button type="button" class="tool-btn primary collab-copy-main" id="btn-copy-active-invite">
          ${linkIcon}
          <span>${invitePerm === 'editor' ? 'Copia link di modifica' : 'Copia link di lettura'}</span>
        </button>
      ` : `
        <div class="collab-section collab-join-box">
          <label for="collab-join-input">Hai un codice invito?</label>
          <div class="collab-join-row">
            <input id="collab-join-input" type="text" placeholder="Incolla codice invito..." />
            <button type="button" class="tool-btn" id="btn-join-invite">Entra</button>
          </div>
        </div>
      `}
      ${isNativeDesktop() ? `
        <div class="collab-section collab-lan-box">
          <button type="button" class="tool-btn" id="btn-host-lan" style="width:100%">
            ${lanServerState.running ? `⏹ Ferma server LAN (${lanServerState.ip}:${lanServerState.port})` : '📡 Ospita in rete locale LAN'}
          </button>
          ${lanServerState.running ? `
            <div class="small-muted" style="margin-top:6px;word-break:break-all">
              Indirizzo laboratorio: <strong>${escapeHtml(lanServerState.url)}</strong>
            </div>
            <div id="collab-lan-qr" style="margin-top:6px;display:flex;justify-content:center"></div>
          ` : ''}
        </div>
      ` : ''}
    `;

    if (lanServerState.running && window.FlowSettings?.renderQrSvg) {
      const qrBox = collabPopover.querySelector('#collab-lan-qr');
      if (qrBox) qrBox.innerHTML = window.FlowSettings.renderQrSvg(lanServerState.url, 128);
    }

    collabPopover.querySelector('#btn-host-lan')?.addEventListener('click', () => {
      if (lanServerState.running) postDesktopIpc({ cmd: 'stop_lan_server' });
      else postDesktopIpc({ cmd: 'start_lan_server' });
    });

    collabPopover.querySelector('#collab-pop-close')?.addEventListener('click', () => toggleCollabPopover(false));

    const nameInput = collabPopover.querySelector('#collab-name-input');
    nameInput?.addEventListener('change', () => {
      const val = nameInput.value.trim().slice(0, 24);
      if (!val) return;
      profile.name = val;
      saveProfile();
      if (active && transport) transport.send({ t: 'rename', id: selfId, name: val });
      updatePresenceUI();
    });

    collabPopover.querySelector('#collab-access-mode')?.addEventListener('change', (e) => {
      const mode = e.target.value;
      if (mode === 'anyone' && !active) {
        joinRoom({ isCreator: true });
      } else if (mode === 'private' && active) {
        leaveRoom(false);
      }
    });

    collabPopover.querySelector('#collab-perm-select')?.addEventListener('change', (e) => {
      invitePerm = e.target.value === 'viewer' ? 'viewer' : 'editor';
      renderCollabPopover();
    });

    const joinInp = collabPopover.querySelector('#collab-join-input');
    const doJoin = () => {
      const parsed = parseInviteString(joinInp?.value);
      if (!parsed) {
        hooks?.showToast('Codice non valido');
        return;
      }
      joinRoom(parsed);
    };
    collabPopover.querySelector('#btn-join-invite')?.addEventListener('click', doJoin);
    joinInp?.addEventListener('keydown', (e) => { if (e.key === 'Enter') doJoin(); });

    collabPopover.querySelector('#btn-copy-active-invite')?.addEventListener('click', async () => {
      const targetRole = role === 'editor' ? invitePerm : 'viewer';
      try { await navigator.clipboard.writeText(getInviteText(targetRole)); } catch (_) {}
      hooks?.showToast(targetRole === 'editor' ? 'Invito Modifica copiato' : 'Invito Visualizza copiato');
    });

    collabPopover.querySelectorAll('.btn-follow-peer').forEach((btn) => {
      btn.addEventListener('click', () => {
        const raw = btn.dataset.peerId;
        toggleFollowPeer(/^\d+$/.test(raw) ? Number(raw) : raw);
      });
    });
  }

  function tryJoinFromHash() {
    const parsed = parseInviteString(location.href);
    if (!parsed) return false;
    joinRoom(parsed);
    return true;
  }

  function setCursorMode(mode) {
    if (!['smart', 'always', 'click'].includes(mode)) return;
    profile.cursorMode = mode;
    saveProfile();
    syncAllPeerPills();
  }

  function postDesktopIpc(payload) {
    if (window.ipc && typeof window.ipc.postMessage === 'function') {
      try { window.ipc.postMessage(JSON.stringify(payload)); } catch (_) {}
    }
  }

  function saveProjectToNativeDisk(doc) {
    if (!doc || !doc.docId) return;
    postDesktopIpc({ cmd: 'save_project', id: doc.docId, doc });
  }

  function deleteNativeProject(docId) {
    if (!docId) return;
    postDesktopIpc({ cmd: 'delete_project', id: docId });
  }

  function setDesktopWindowTitle(title) {
    document.title = title ? `${title} — FlowDraw` : 'FlowDraw';
    postDesktopIpc({ cmd: 'set_title', title: document.title });
  }

  function setDesktopTheme(theme) {
    postDesktopIpc({ cmd: 'set_theme', theme });
  }

  function init(appHooks) {
    hooks = appHooks;
    cursorsLayer = document.getElementById('cursors-layer');
    remoteSelLayer = document.getElementById('remote-selections-layer');
    presenceBar = document.getElementById('presence-avatars');
    btnCollab = document.getElementById('btn-collab');
    collabPopover = document.getElementById('collab-popover');
    readonlyPill = document.getElementById('readonly-pill');

    btnCollab?.addEventListener('click', (e) => {
      e.stopPropagation();
      toggleCollabPopover();
    });

    document.addEventListener('click', (e) => {
      if (collabPopover && !collabPopover.classList.contains('hidden')) {
        if (!collabPopover.contains(e.target) && !btnCollab?.contains(e.target) && !e.target.closest?.('.cselect-menu')) {
          toggleCollabPopover(false);
        }
      }
    });

    document.addEventListener('pointermove', (e) => {
      if (!active) return;
      const now = performance.now();
      const dt = now - localMouseT;
      if (dt > 4) {
        localMouseSpeed = Math.hypot(e.clientX - localMouseX, e.clientY - localMouseY) / dt;
        localMouseX = e.clientX;
        localMouseY = e.clientY;
        localMouseT = now;
      }
    }, { passive: true });

    window.addEventListener('keydown', (e) => {
      if (e.key === 'Alt' && active && !altPeekActive) {
        altPeekActive = true;
        syncAllPeerPills();
      }
    });
    window.addEventListener('keyup', (e) => {
      if (e.key === 'Alt' && altPeekActive) {
        altPeekActive = false;
        syncAllPeerPills();
      }
    });
    window.addEventListener('blur', () => {
      if (altPeekActive) { altPeekActive = false; syncAllPeerPills(); }
    });

    // Native Desktop Frameless Window Controls, Drag Region & Edge Resize
    if (isNativeDesktop()) {
      document.documentElement.setAttribute('data-desktop', 'true');
      document.querySelectorAll('.win-btn-min').forEach((b) => b.addEventListener('click', () => postDesktopIpc({ cmd: 'win_min' })));
      document.querySelectorAll('.win-btn-max').forEach((b) => b.addEventListener('click', () => postDesktopIpc({ cmd: 'win_max' })));
      document.querySelectorAll('.win-btn-close').forEach((b) => b.addEventListener('click', () => postDesktopIpc({ cmd: 'win_close' })));

      const interactiveSel = 'button, input, select, textarea, a, .collab-popover, .dropdown-menu';
      document.querySelectorAll('.topbar, .home-topbar, .rail-brand').forEach((bar) => {
        bar.addEventListener('mousedown', (e) => {
          if (e.button !== 0 || e.target.closest(interactiveSel)) return;
          if (e.detail >= 2) {
            postDesktopIpc({ cmd: 'win_max' });
          } else {
            postDesktopIpc({ cmd: 'win_drag' });
          }
        });
      });

      let isWindowMaximized = false;
      window.__onWindowMaximized = (max) => {
        isWindowMaximized = !!max;
        document.documentElement.setAttribute('data-maximized', isWindowMaximized ? 'true' : 'false');
        if (isWindowMaximized) {
          document.documentElement.style.cursor = '';
        }
      };

      const getEdgeDir = (x, y) => {
        if (isWindowMaximized) return '';
        const m = 5;
        const w = window.innerWidth;
        const h = window.innerHeight;
        const top = y <= m;
        const bottom = y >= h - m;
        const left = x <= m;
        const right = x >= w - m;
        if (top && left) return 'nw';
        if (top && right) return 'ne';
        if (bottom && left) return 'sw';
        if (bottom && right) return 'se';
        if (top) return 'n';
        if (bottom) return 's';
        if (left) return 'w';
        if (right) return 'e';
        return '';
      };

      const cursorMap = { n: 'ns-resize', s: 'ns-resize', e: 'ew-resize', w: 'ew-resize', ne: 'nesw-resize', sw: 'nesw-resize', nw: 'nwse-resize', se: 'nwse-resize' };
      let lastResizeCursor = '';
      document.addEventListener('mousemove', (e) => {
        const d = getEdgeDir(e.clientX, e.clientY);
        const next = d ? cursorMap[d] : '';
        if (next !== lastResizeCursor) {
          lastResizeCursor = next;
          document.documentElement.style.cursor = next;
        }
      }, { passive: true });

      document.addEventListener('mousedown', (e) => {
        if (e.button !== 0) return;
        const d = getEdgeDir(e.clientX, e.clientY);
        if (d) {
          e.preventDefault();
          postDesktopIpc({ cmd: 'win_resize', dir: d });
        }
      });
    }

    window.__onLanServerStatus = (st) => {
      lanServerState = {
        running: !!(st && st.running),
        ip: (st && st.ip) || '',
        port: Number(st && st.port) || 0,
        url: (st && st.url) || '',
      };
      if (lanServerState.running) {
        hooks?.showToast?.(`Server LAN attivo su ${lanServerState.ip}:${lanServerState.port}`);
        if (!active) {
          joinRoom({ isCreator: true, lanWsBase: `ws://127.0.0.1:${lanServerState.port}` });
        }
      } else {
        hooks?.showToast?.('Server LAN fermato');
      }
      renderCollabPopover();
    };

    updatePresenceUI();
  }

  window.FlowCollab = {
    init,
    tryJoinFromHash,
    joinRoom,
    leaveRoom,
    parseInviteString,
    signCollabMessage,
    verifyCollabMessage,
    computeDocOps,
    isActive: () => active,
    isReadOnly: () => active && role === 'viewer',
    getRole: () => role,
    getInviteText,
    getDocCollabMeta,
    getCursorMode: () => profile.cursorMode,
    setCursorMode,
    notifyPointerMove,
    notifySelection,
    notifyDocChanged,
    sendPing,
    repositionOverlays,
    cancelFollow,
    saveProjectToNativeDisk,
    saveProjectToRustDisk: saveProjectToNativeDisk,
    deleteNativeProject,
    openPopover: () => toggleCollabPopover(true),
    setDesktopWindowTitle,
    setDesktopTheme,
  };
})();
