(() => {
  'use strict';

  const A = window.FlowApp;
  const { dom, clamp, guardReadOnly, screenToWorld, saveToFile } = A;

  let cmdActiveIdx = 0;
  let cmdFiltered = [];

  function getCommandEntries() {
    const rect = dom.svg.getBoundingClientRect();
    const center = screenToWorld(rect.left + rect.width / 2, rect.top + rect.height / 2);
    const blocked = (f) => !!window.FlowSettings?.isSchoolBlocked?.(f);
    const toolOn = (k) => (window.FlowSettings?.isToolEnabled ? window.FlowSettings.isToolEnabled(k) : true);
    const isRO = !!window.FlowCollab?.isReadOnly?.();
    const spawn = (type, label) => ({
      title: `Inserisci: ${label}`,
      group: 'Blocchi',
      run: () => {
        if (guardReadOnly()) return;
        A.showEditorView?.();
        const pos = A.findSmartSpawnPosition(type, center.x, center.y);
        const n = A.addNode(type, pos.x, pos.y);
        if (n && type !== 'vartable' && type !== 'connector') A.openInlineEditor(n.id);
      },
    });
    const list = [
      { title: 'Vai alla Home', group: 'Navigazione', run: () => A.showHomeView?.('projects') },
      ...(!blocked('templates') ? [{ title: 'Apri Modelli pronti', group: 'Navigazione', run: () => A.showHomeView?.('templates') }] : []),
      ...(!blocked('simulator') ? [{ title: 'Esegui flowchart', group: 'Esecuzione', kbd: 'F5', run: () => { A.showEditorView?.(); A.openSimulator?.(false); } }] : []),
      ...(toolOn('codePane') && !blocked('codepane') ? [{ title: 'Mostra o nascondi Codice', group: 'Codice', run: () => { A.showEditorView?.(); A.setCodePaneOpen?.(dom.codePane?.classList.contains('hidden')); } }] : []),
      ...(toolOn('importCode') && !blocked('import') && !isRO ? [{ title: 'Importa da codice', group: 'Codice', run: () => A.openImportCodeModal?.() }] : []),
      ...(toolOn('autoLayout') && !isRO ? [{ title: 'Riordina blocchi', group: 'Layout', kbd: 'Ctrl+Shift+L', run: () => A.autoLayoutFlowchart() }] : []),
      { title: 'Cambia sfondo foglio', group: 'Vista', run: () => A.cycleGridStyle() },
      ...(toolOn('inspectorAndPalette') ? [{ title: 'Mostra o nascondi Proprietà blocco', group: 'Vista', run: () => document.getElementById('inspector')?.classList.toggle('hidden') }] : []),
      { title: 'Configurazione guidata', group: 'Sistema', run: () => window.FlowSettings?.openOnboarding() },
      { title: 'Modalità Scuola / Docente', group: 'Sistema', run: () => window.FlowSettings?.openSchoolSettings?.() },
      { title: 'Cambia tema Chiaro / Scuro', group: 'Aspetto', run: () => { if (window.FlowSettings) window.FlowSettings.set('theme', window.FlowSettings.resolveTheme() === 'dark' ? 'light' : 'dark'); } },
      { title: 'Esporta immagine PNG', group: 'Esporta', run: () => dom.btnExportPng?.click() },
      ...(toolOn('advancedExport') ? [{ title: 'Esporta immagine SVG', group: 'Esporta', run: () => dom.btnExportSvg?.click() }] : []),
      ...(toolOn('advancedExport') ? [{ title: 'Esporta testo diagramma', group: 'Esporta', run: () => A.openMermaidExport() }] : []),
      ...(toolOn('advancedExport') && !blocked('share') ? [{ title: 'Condividi Link e QR', group: 'Esporta', run: () => window.FlowSettings?.openShareModal() }] : []),
      { title: 'Stampa o PDF', group: 'Esporta', run: () => dom.btnPrintDiagram?.click() },
      ...(toolOn('inspectorAndPalette') ? [{ title: 'Mostra o nascondi Mappa', group: 'Vista', run: () => dom.btnToggleMinimap?.click() }] : []),
      { title: 'Adatta alla vista', group: 'Vista', kbd: 'Ctrl+0', run: () => A.zoomToFit() },
      ...(toolOn('connectorAndNote') ? [{ title: 'Apri Note', group: 'Note', run: () => window.FlowSettings?.openNotesBinder() }] : []),
      { title: 'Apri Impostazioni', group: 'Sistema', run: () => window.FlowSettings?.openSettingsModal() },
      { title: 'Salva file', group: 'File', kbd: 'Ctrl+S', run: saveToFile },
      { title: 'Nuovo flowchart vuoto', group: 'File', run: () => A.createBlankProject?.(false) },
    ];
    if (!isRO) {
      list.push(
        spawn('oval', 'Inizio / Fine'),
        spawn('rect', 'Processo'),
        spawn('input', "Input '"),
        spawn('output', 'Output °'),
        spawn('diamond', 'Condizione')
      );
      if (toolOn('advancedBlocks')) {
        list.push(spawn('for', 'Ciclo For'), spawn('vartable', 'Tabella Variabili'));
      }
      if (toolOn('functions')) {
        list.push(spawn('call', 'Funzione'));
      }
      if (toolOn('connectorAndNote')) {
        list.push(spawn('connector', 'Connettore'), spawn('note', 'Nota'));
      }
    }
    return list;
  }

  function renderCommandPalette() {
    if (!dom.cmdPaletteList || !dom.cmdPaletteInput) return;
    const q = dom.cmdPaletteInput.value.trim().toLowerCase();
    const all = getCommandEntries();
    const icons = {
      Navigazione: '🏠', Esecuzione: '▶', Codice: '💻', Layout: '✨',
      Vista: '👁', Aspetto: '🎨', Esporta: '📤', Note: '📝',
      Sistema: '⚙', File: '📁', Blocchi: '＋',
    };
    cmdFiltered = q
      ? all.filter((c) => `${c.title} ${c.group}`.toLowerCase().includes(q))
      : all.filter((c) => c.group !== 'Blocchi');
    cmdActiveIdx = clamp(cmdActiveIdx, 0, Math.max(0, cmdFiltered.length - 1));

    dom.cmdPaletteList.innerHTML = '';
    if (cmdFiltered.length === 0) {
      dom.cmdPaletteList.innerHTML = '<div class="cmd-empty">Nessun comando trovato.</div>';
      return;
    }

    const groups = new Map();
    cmdFiltered.forEach((item, idx) => {
      if (!groups.has(item.group)) groups.set(item.group, []);
      groups.get(item.group).push({ item, idx });
    });

    for (const [grpName, entries] of groups.entries()) {
      const hdr = document.createElement('div');
      hdr.className = 'cmd-section-hdr';
      hdr.textContent = grpName;
      dom.cmdPaletteList.appendChild(hdr);

      for (const { item, idx } of entries) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `cmd-item${idx === cmdActiveIdx ? ' active' : ''}`;
        btn.dataset.cmdIdx = String(idx);
        btn.innerHTML = `<span class="cmd-item-main"><span class="cmd-icon-badge">${icons[item.group] || '•'}</span><span></span></span>${item.kbd ? `<kbd>${item.kbd}</kbd>` : ''}`;
        btn.querySelector('.cmd-item-main > span:last-child').textContent = item.title;
        btn.addEventListener('mouseenter', () => {
          cmdActiveIdx = idx;
          dom.cmdPaletteList.querySelectorAll('.cmd-item').forEach((el) => el.classList.toggle('active', Number(el.dataset.cmdIdx) === idx));
        });
        btn.addEventListener('click', () => { closeCommandPalette(); item.run(); });
        dom.cmdPaletteList.appendChild(btn);
      }
    }
  }

  function openCommandPalette() {
    if (!dom.cmdPaletteModal || !dom.cmdPaletteInput) return;
    A.closeContextMenu?.(); A.closePortQuickMenu?.();
    dom.cmdPaletteInput.value = '';
    cmdActiveIdx = 0;
    renderCommandPalette();
    dom.cmdPaletteModal.classList.remove('hidden');
    setTimeout(() => dom.cmdPaletteInput.focus(), 0);
  }

  function closeCommandPalette() { dom.cmdPaletteModal?.classList.add('hidden'); }

  dom.btnCmdPalette?.addEventListener('click', openCommandPalette);
  dom.cmdPaletteModal?.addEventListener('click', (e) => { if (e.target === dom.cmdPaletteModal) closeCommandPalette(); });
  dom.cmdPaletteInput?.addEventListener('input', () => { cmdActiveIdx = 0; renderCommandPalette(); });
  dom.cmdPaletteInput?.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); if (cmdFiltered.length > 0) { cmdActiveIdx = (cmdActiveIdx + 1) % cmdFiltered.length; renderCommandPalette(); } }
    else if (e.key === 'ArrowUp') { e.preventDefault(); if (cmdFiltered.length > 0) { cmdActiveIdx = (cmdActiveIdx - 1 + cmdFiltered.length) % cmdFiltered.length; renderCommandPalette(); } }
    else if (e.key === 'Enter') { e.preventDefault(); if (cmdFiltered[cmdActiveIdx]) { const act = cmdFiltered[cmdActiveIdx]; closeCommandPalette(); act.run(); } }
    else if (e.key === 'Escape') { e.preventDefault(); closeCommandPalette(); }
  });

  Object.assign(A, { openCommandPalette, closeCommandPalette, renderCommandPalette, getCommandEntries });
})();
