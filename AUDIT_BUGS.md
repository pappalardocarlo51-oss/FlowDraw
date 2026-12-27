# FlowDraw — Audit Completo Bug, UX, UI, Semplicità e Performance

> Report consolidato da 5 agenti revisori indipendenti (Modello: **Gemini Helium Low**):
> 1. **Esperienza Primo Utilizzo (UX)**
> 2. **Visivo & Layout CSS (UI / Dark Mode)**
> 3. **Codice & Performance (CPU / RAM / Rust)**
> 4. **Bug, Sicurezza & Edge-Case (QA)**
> 5. **Semplicità & Copywriting (Ottica utente medio)**
>
> *Stato: Solo analisi — nessuna modifica applicata al codice finché non dai il via.*

---

## Riepilogo Priorità

| Gravità | Totale | Focus principale |
| :--- | :---: | :--- |
| **Critico** | 12 | Bypass modalità Solo lettura, full DOM teardown durante drag, persistenza Desktop asimmetrica, Dark Mode rotta su Tabella Variabili & frecce, animazione `popIn` mancante, z-index sovrapposti, inviti Desktop poco chiari, impostazioni sovraccariche |
| **Medio** | 16 | Icone topbar indistinguibili sotto 1480px, duplicazione pulsanti tra Home/Sidebar/Topbar, doppia funzione "Condividi", edge-case disconnessione Editor in live, stampa in WebView2, scrollbars dark |
| **Basso** | 12 | Micro-copy verbosi/gergali, CSS morto residuo, border-radius misti, duplicazioni interne di codice |

---

## CRITICO (Da sistemare subito)

### Bug Funzionali & Sicurezza (Solo Lettura / Desktop)
1. **Viewer Lock aggirabile sulla Tabella Variabili** — `app.js:L1591-1710`, `styles.css:L3554-3562`
   - In modalità *Solo lettura*, i pulsanti `+ Riga`, `+ Col`, `×`, il tasto `Tab` sull'ultima cella e tutti gli `<input>` delle celle non controllano `guardReadOnly()` e non sono disabilitati da CSS. Un utente in sola lettura può modificare la tabella e innescare salvataggi locali.
2. **Viewer Lock aggirabile su Titolo, Traccia e Incolla (`Ctrl+V`)** — `app.js:L2267-2297`, `app.js:L3728-3733`, `app.js:L6136-6142`
   - `docTitleInput`, `tracciaTextarea` e `pasteSelection()` (`Ctrl+V` o menu contestuale) non chiamano `guardReadOnly()` e restano modificabili anche in sola lettura.
3. **Persistenza Desktop asimmetrica e parser IPC fragile in Rust** — `flowdraw-rs/src/main.rs:L139-163`, `L218-227`
   - `save_project` scrive i file `.flowdraw` in `%LOCALAPPDATA%\FlowDraw\projects\`, ma **non esiste alcun comando per ricaricarli** (l'app legge solo `localStorage`).
   - Il parsing manuale con `body.find("\"doc\":")` + `strip_suffix('}')` corrompe il JSON se l'ordine delle chiavi cambia o se ci sono spazi/escape Unicode.

### Performance (CPU / RAM)
4. **Full teardown del DOM SVG a ogni pixel di drag/resize** — `app.js:L1169-1182`, `L2939`, `L3059`, `L3088`, `L3100-3122`
   - `pointermove` chiama `render()` **senza `requestAnimationFrame`**, svuotando e ricreando interamente `nodesLayer`, `edgesLayer` e `overlayLayer` ad ogni movimento del mouse, oltre a richiamare `renderInspector()`, validazione e codegen. Su diagrammi medi/grandi aumenta inutilmente CPU e frame drop.
5. **Cronologia Undo/Redo con `JSON.stringify` integrale** — `app.js:L318-336`, `L382-391`
   - Ogni modifica salva una copia JSON intera del documento (fino a 60–200 copie in RAM) + `localStorage.setItem` sincrono ad ogni passo.

### UI, Contrasto & Dark Mode
6. **Dark Mode — Tabella Variabili bianca accecante e controlli chiari hardcoded** — `styles.css:L98-102`, `L418-512`, `L947-955`, `L1335-1360`, `L2046-2050`, `index.html:L403-405`
   - In tema scuro restano hardcoded chiari: `.vartable-card` (`#ffffff`), `.vartable-header` (`#f1f5f9`), `.vartable-table th` (`#f8fafc`), `.doc-title-input:focus` (`#ffffff`), `.field input[type="color"]`, `.sim-badge.*`, `#arrowhead-default` (`#475569` scuro su sfondo scuro) e `.qr-too-large` (`color: #334155` quasi invisibile su modal scuro).
7. **Animazione `popIn` inesistente (rotta)** — `styles.css:L1086`, `L3172`, `L3550`
   - `.toast`, `.collab-popover` e `.ping-label` usano `animation: popIn ...`, ma in `styles.css` è definito solo `@keyframes popInCard` (`L2393`): le animazioni di apertura non partono proprio.
8. **Conflitti di `z-index` tra pannelli, menu e cursori** — `styles.css:L54`, `L328`, `L821`, `L844`, `L1915`, `L2012`, `L2230`, `L3388`, `L3523`
   - `.context-menu` (`45`) collide con `.topbar` (`45`); `.sim-panel` (`35`) copre `.inline-editor` (`30`) e `.canvas-ping-ripple` (`30`); `.cursors-layer`, `.bottom-left-bar` e `.minimap-box` condividono tutti `z-index: 15`.

### UX & Semplicità (Ottica utente medio)
9. **Invito Desktop (`FD:E:...`) poco intuitivo per chi lo riceve** — `collab.js:L432-444`, `L1007-1031`
   - Copia una stringa opaca tipo `FD:E:ROOM:KEY` con toast `"Invito Editor copiato"`: chi la riceve non capisce dove incollarla (il campo `Unisciti con un invito` è nascosto dentro il popover `Condividi` nell'editor e assente in Home).
10. **Errori di `Esegui` (Simulatore) senza guida rapida** — `app.js:L5290-5319`, `simulator.js:L556-585`
    - Se un utente medio prova a premere `Esegui` su 2 blocchi senza `FINE` o senza `Tabella Variabili`, riceve un errore tecnico grezzo senza un bottone diretto tipo *"Aggiungi FINE"* o *"Crea Tabella Variabili"*.
11. **Duplicazione massiva delle stesse azioni ovunque** — `index.html:L18-108`, `L152-170`, `L356-365`, `L384-393`
    - **Da codice** appare **5 volte** (rail Home, tile Home, topbar, sidebar sinistra, empty state); **Modelli** **4 volte**; **Apri** **3 volte**; **Sfondo foglio** duplica `Griglia` in topbar e Impostazioni. Crea rumore visivo inutile.
12. **Impostazioni troppo tecniche / piene di manopole nicchia** — `settings.js:L914-925`, `L1024-1091`, `L1148-1154`, `L1429-1430`
    - Slider inutili per un utente medio: `Sensibilità Zoom`, `Sensibilità spostamento foglio`, `Limite cronologia Undo/Redo` + `Svuota cronologia`, 2 griglie di checkbox per nascondere singoli blocchi/menu, scelta formato `.flowdraw` vs `.json`, gergo clinico (`Deuteranopia`, `Protanopia`, `Tritanopia`) e testo tecnico `(${url.length} caratteri, compresso LZ)` nel modale QR.

---

## MEDIO (Migliorano molto qualità e usabilità)

### UI & Layout
13. **Icone topbar indistinguibili sotto `1480px`** — `styles.css:L1140-1158`, `index.html:L153`, `L168`, `L225`
    - Sotto `1480px` spariscono le etichette di 10 pulsanti e **3 bottoni diversi** (`Nuovo`, `Da codice`, `Note`) hanno praticamente la stessa icona "foglio con angolo piegato".
14. **Canvas stretto con `#code-pane` + `#inspector` + `#sim-panel` tra `1321px` e `1366px`** — `styles.css:L537-548`, `L2006`, `L2904-2919`
    - `.sidebar-right` si nasconde solo a `<= 1320px`; nella fascia `1321–1366px` il canvas scende sotto ~520px, nascondendo minimappa/status e stringendo il simulatore.
15. **Bordi chiari `#f1f5f9` hardcoded e scrollbar in Dark Mode** — `styles.css:L261`, `L347`, `L385`, `L986`, `L2418-2421`
    - Linee separatore chiare su fondo scuro; scrollbar stile WebKit (`::-webkit-scrollbar`) mancante per WebView2/Chromium in Dark Mode.
16. **Temi diagramma `blueprint` / `neon` non coordinati con Light Mode** — `styles.css:L1375-1407`
    - Etichette frecce, punte e griglia restano con colori light su sfondo blu/nero.

### UX & Copywriting
17. **Due funzioni diverse chiamate "Condividi"** — `index.html:L207-210`, `L238`, `L825`, `settings.js:L119`
    - `Condividi` in topbar apre la collaborazione live, mentre `Esporta → Link / QR Code` apre un modale chiamato anch'esso *"Condividi Flowchart (Link & QR Code)"*.
18. **Etichette e gergo residuo da semplificare** — `index.html:L52`, `L70`, `L444`, `L476`, `L492`, `L692-694`, `L714`, `collab.js:L1011-1022`
    - `"Impostaz."` troncato nella rail Home; `"Home"` vs `"Homepage"`; `"Simulatore & Debugger"` → `"Esegui"`; `"Variabili (Watch)"` → `"Variabili"`; `"Auto-rotta"` → `"Automatico"`; `"Usa impostazione globale / Forza punta / Nascondi punta"` → `"Auto / Mostra / Nascondi"`.
19. **Impostazioni frammentate per Note, Traccia e Tabella Variabili** — `settings.js:L976-1004`, `L1094-1137`, `L1156-1172`
    - 5 opzioni separate per Note/Traccia (bastano 2 toggle); intera tab `Tabella Variabili` che starebbe meglio nell'Inspector del blocco; `Cartella predefinita` con fallback `prompt("Prefisso...")` fuorviante.
20. **Scopribilità azioni base per principianti** — `index.html:L272-279`, `L384-393`, `app.js:L1799-1823`, `L6000-6008`
    - Dopo aver cliccato `Inizia`, nessuna evidenza visiva sul pallino di connessione inferiore.
    - La `Tabella Variabili` selezionata svuota quasi tutto l'Inspector senza indicare di scrivere direttamente nelle celle.
    - `Input / Output` unificato: i simboli `'` e `°` non sono immediati per chi non li conosce già.

### Collaborazione, WebView2 & Performance
21. **Disconnessione Editor o stanza vuota in Live Cloud** — `collab.js:L374-381`, `L545`, `L558-560`, `L644-652`
    - Se l'Editor chiude l'app, i Viewer non ricevono alcun avviso e restano bloccati; se un Viewer entra prima dell'Editor, manca un retry/stato `"In attesa..."`.
22. **Stampa (`window.open`) e download blob in WebView2** — `app.js:L4439-4441`, `flowdraw-rs/src/main.rs:L198-235`
    - `window.open()` + `document.write()` per la stampa può essere bloccato in WebView2; manca un `with_download_started_handler` dedicato per gestire salvataggi puliti.
23. **Scansioni O(N×E) e allocazioni inutili in drag/render/MQTT** — `app.js:L1488-1489`, `L2962-3058`, `collab.js:L190-195`, `styles.css:L590-606`
    - `renderNodes()` filtra `state.edges` 2 volte per ogni `junction`; `marquee`/`drag-node` riallocano `Set` ad ogni `pointermove`; MQTT ricopia l'intero `Uint8Array` a ogni pacchetto; `filter: drop-shadow` su SVG forza rasterizzazioni pesanti.
24. **Check esplicito WebView2 Runtime / icona precalcolata** — `flowdraw-rs/src/main.rs:L48-110`, `Cargo.toml:L13`
    - `build_app_icon()` ricalcola 4096 pixel float ad ogni avvio invece di un array statico; nessun messaggio amichevole se su un PC molto vecchio manca WebView2.
25. **Toasts e alert troppo lunghi** — `app.js:L3872`, `L3893`, `L4436`, `settings.js:L118`, `L1432`
    - Accorciare tutti i messaggi a 2–5 parole dirette (`"File non valido"`, `"Memoria piena"`, `"Nessuna nota"`).

---

## BASSO (Rifinitura & Pulizia)

26. **CSS morto e typo ID in `styles.css`** — `styles.css:L1307-1310`, `L1521` vs `L1946`, `L3559`
    - `.sidebar-tips` morto; `.floating-notes-btn` dichiarato due volte; `[data-readonly="true"] #sidebar-btn-import-code` ha ID errato (quello vero è `#sidebar-btn-import`, quindi in sola lettura resta cliccabile!).
27. **Click singolo su blocco dalla palette apre subito la textarea** — `app.js:L2492-2494`
    - Impedisce di cliccare rapidamente 2–3 volte per posare più blocchi di fila.
28. **Incoerenza `border-radius` e padding tra componenti** — `styles.css:L111`, `L332`, `L854`, `L927`, `L989`, `L1034`, `L2234`, `L3165`
    - Mix di `6px`, `7px`, `8px`, `9px`, `13px`, `14px` → uniformare su 2–3 token CSS (`--radius-sm/md/lg`).
29. **Tooltip prolissi e descrizioni ridondanti nelle Impostazioni** — `index.html:L147`, `L152`, `L452-455`, `L540`, `settings.js:L863`, `L959`, `L970`, `L1184`, `L1189`
    - Rimuovere sottotitoli che ripetono il titolo (es. `Lingua` / `"Lingua dell'interfaccia"`) e accorciare i tooltip.
30. **Sigle allineamento criptiche (`Centra X`, `Centra Y`, `Distr. V`)** — `index.html:L549-554`
    - Meglio icone chiare con tooltip semplice.
31. **Listener `pointermove` sempre attivo in `collab.js`** — `collab.js:L1141`
    - Calcola la velocità del mouse anche quando nessuna sessione live è attiva.
32. **Duplicazioni interne di codice** — `app.js:L9-29` vs `settings.js:L45-65` (`SHAPE_DEFAULTS` duplicato); `collab.js:L455-606` (`handleDirectMessage` / `handleCloudMessage`); `collab.js:L1190` (`saveProjectToRustDisk` nome legacy); `app.js:L1612` (`prompt()` sincrono su aggiunta colonna tabella).
33. **LZW/QR concatenazioni stringhe** — `settings.js:L382-465`, `L602`
    - Usare array + `.join('')` invece di `+=` in loop per ridurre GC.
34. **Menu contestuale e gestione frecce poco scopribili** — `index.html:L438`, `L673-720`
    - Nessun indizio discreto su come eliminare o etichettare una freccia se non selezionandola.
35. **Broker MQTT pubblici hardcoded** — `collab.js:L10-13`
    - Dipendenza da broker pubblici condivisi senza opzione silenziosa di fallback/custom in caso di blocco rete scolastica/aziendale.
36. **Parsing/caricamento iniziale monolitico** — `app.js` (6299 righe), `styles.css` (3615 righe)
    - Tutto caricato al boot; in futuro si possono caricare on-demand i moduli pesanti (QR, Mermaid, Codegen).
