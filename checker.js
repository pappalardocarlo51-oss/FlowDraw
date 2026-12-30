(() => {
  'use strict';

  const C_KEYWORDS = new Set([
    'int', 'float', 'double', 'char', 'bool', 'void', 'long', 'short', 'unsigned', 'signed', 'const',
    'if', 'else', 'for', 'while', 'do', 'switch', 'case', 'default', 'break', 'continue', 'return',
    'true', 'false', 'sizeof', 'main', 'scanf', 'printf', 'puts', 'gets', 'fgets', 'stdin',
    'sqrt', 'pow', 'abs', 'fabs', 'sin', 'cos', 'tan', 'log', 'exp', 'floor', 'ceil', 'round', 'setlocale', 'LC_NUMERIC',
  ]);

  const PY_KEYWORDS = new Set([
    'if', 'elif', 'else', 'for', 'while', 'in', 'range', 'break', 'continue', 'pass', 'return', 'def',
    'and', 'or', 'not', 'True', 'False', 'None', 'import', 'from', 'as', 'int', 'float', 'str', 'bool',
    'input', 'print', 'len', 'abs', 'round', 'min', 'max', 'sum', 'math', 'sqrt', 'pow', 'fabs', 'sin',
    'cos', 'tan', 'log', 'exp', 'floor', 'ceil', 'replace', 'strip', 'lower', 'upper', 'format', '_fmt',
  ]);

  function stripStringsAndComments(line, lang) {
    let s = line;
    if (lang === 'c') {
      s = s.replace(/\/\/.*$/, '');
    } else {
      // Remove Python # comment outside strings
      let inQ = null;
      for (let i = 0; i < s.length; i++) {
        const ch = s[i];
        if (inQ) {
          if (ch === '\\') { i++; continue; }
          if (ch === inQ) inQ = null;
        } else if (ch === '"' || ch === "'") {
          inQ = ch;
        } else if (ch === '#') {
          s = s.slice(0, i);
          break;
        }
      }
    }
    return s.replace(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'/g, '""');
  }

  function extractIdentifiers(expr, kwSet) {
    const clean = String(expr || '').replace(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'/g, '');
    const out = [];
    for (const m of clean.matchAll(/\b([A-Za-z_][A-Za-z0-9_]*)\b/g)) {
      const id = m[1];
      if (!kwSet.has(id)) out.push(id);
    }
    return out;
  }

  function hasSingleAssignInCond(cond) {
    const clean = String(cond || '').replace(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'/g, '');
    return /(^|[^=!<>])=([^=]|$)/.test(clean);
  }

  // =========================================================================
  // Layer A: Fast Syntax & Delimiter Diagnostics (Exact 1-indexed lines)
  // =========================================================================
  function checkBalancedDelimiters(lines, lang, diags) {
    const stack = [];
    const pairs = { '(': ')', '{': '}', '[': ']' };
    const closing = { ')': '(', '}': '{', ']': '[' };
    let inBlockComment = false;

    for (let i = 0; i < lines.length; i++) {
      const lineNo = i + 1;
      const line = lines[i];
      let inStr = null;

      for (let j = 0; j < line.length; j++) {
        const ch = line[j];
        const next = line[j + 1];

        if (lang === 'c' && inBlockComment) {
          if (ch === '*' && next === '/') { inBlockComment = false; j++; }
          continue;
        }
        if (inStr) {
          if (ch === '\\') { j++; continue; }
          if (ch === inStr) inStr = null;
          continue;
        }
        if (lang === 'c' && ch === '/' && next === '/') break;
        if (lang === 'c' && ch === '/' && next === '*') { inBlockComment = true; j++; continue; }
        if (lang === 'python' && ch === '#') break;
        if (ch === '"' || ch === "'") { inStr = ch; continue; }

        if (pairs[ch]) {
          stack.push({ ch, lineNo });
        } else if (closing[ch]) {
          if (stack.length === 0 || stack[stack.length - 1].ch !== closing[ch]) {
            const matchIdx = stack.map((s) => s.ch).lastIndexOf(closing[ch]);
            if (matchIdx !== -1) {
              const unclosed = stack[stack.length - 1];
              diags.push({ line: unclosed.lineNo, severity: 'error', message: `Parentesi '${unclosed.ch}' non chiusa` });
              return;
            }
            diags.push({ line: lineNo, severity: 'error', message: `Parentesi '${ch}' non bilanciata` });
            return;
          }
          stack.pop();
        }
      }

      if (inStr) {
        diags.push({ line: lineNo, severity: 'error', message: `Stringa non chiusa (${inStr})` });
      }
    }

    if (inBlockComment) {
      diags.push({ line: lines.length, severity: 'error', message: 'Commento /* non chiuso' });
    }
    if (stack.length > 0) {
      const top = stack[stack.length - 1];
      diags.push({ line: top.lineNo, severity: 'error', message: `'${top.ch}' aperta qui ma mai chiusa` });
    }
  }

  function checkCSyntaxAndSemantics(lines, diags) {
    const declared = new Map();   // lower -> { name, type, isArray, isConst, line, used, init }
    const loopLines = [];         // [{ kind, line, cond, step, bodyStart, bodyEnd }]
    const stmtLines = [];         // [{ kind, line, text }]
    let hasMain = false;
    let inBlockComment = false;

    for (let i = 0; i < lines.length; i++) {
      const lineNo = i + 1;
      let raw = lines[i];
      if (inBlockComment) {
        const endIdx = raw.indexOf('*/');
        if (endIdx < 0) continue;
        raw = raw.slice(endIdx + 2);
        inBlockComment = false;
      }
      if (raw.includes('/*') && !raw.includes('*/')) {
        raw = raw.slice(0, raw.indexOf('/*'));
        inBlockComment = true;
      }
      raw = raw.replace(/\/\*.*?\*\//g, '');
      const clean = stripStringsAndComments(raw, 'c').trim();
      if (!clean) continue;

      if (clean.startsWith('#include')) continue;
      const defM = clean.match(/^#define\s+([A-Za-z_][A-Za-z0-9_]*)\s+(.+)$/);
      if (defM) {
        const val = defM[2].trim();
        declared.set(defM[1].toLowerCase(), {
          name: defM[1], type: val.includes('.') ? 'FLOAT' : 'INT',
          isArray: false, isConst: true, line: lineNo, used: false, init: true,
        });
        continue;
      }

      if (/\bmain\s*\(/.test(clean)) {
        hasMain = true;
        continue;
      }

      // Missing semicolon check on C statements
      const needsSemi =
        !/^[\{\}]$/.test(clean) &&
        !clean.endsWith(';') &&
        !clean.endsWith('{') &&
        !clean.endsWith('}') &&
        !clean.endsWith(':') &&
        !/^(if|else\s+if|else|for|while|do|switch)\b/.test(clean) &&
        !/^\}\s*else\b/.test(clean);
      if (needsSemi) {
        // Allow do { ... } while (cond) missing semicolon!
        if (/^\}?\s*while\s*\(.+\)$/.test(clean)) {
          diags.push({ line: lineNo, severity: 'error', message: "Manca ';' dopo while (...)" });
        } else {
          diags.push({ line: lineNo, severity: 'error', message: "Manca ';' a fine istruzione" });
        }
      }

      // Check } while (cond); missing semicolon
      if (/^\}\s*while\s*\((.+)\)\s*$/.test(clean)) {
        diags.push({ line: lineNo, severity: 'error', message: "Manca ';' dopo '} while (...)'" });
      }

      // C variable declarations: int a, b = 0, vet[10];
      const declM = clean.match(/^(?:const\s+)?(int|float|double|char|bool)\s+(.+?);?$/);
      if (declM && !clean.includes('(')) {
        const tp = declM[1] === 'double' ? 'FLOAT' : declM[1].toUpperCase();
        const parts = declM[2].split(',');
        for (const p of parts) {
          const m = p.trim().match(/^([A-Za-z_][A-Za-z0-9_]*)(?:\s*\[([^\]]*)\])?(?:\s*=\s*(.+))?$/);
          if (!m) continue;
          const vName = m[1];
          const isArr = m[2] !== undefined;
          const hasInit = m[3] !== undefined;
          if (hasInit) {
            for (const id of extractIdentifiers(m[3], C_KEYWORDS)) {
              const sym = declared.get(id.toLowerCase());
              if (!sym) diags.push({ line: lineNo, severity: 'error', message: `Variabile '${id}' non dichiarata` });
              else {
                sym.used = true;
                if (!sym.init && !sym.isArray) diags.push({ line: lineNo, severity: 'error', message: `Variabile '${id}' usata prima di essere inizializzata` });
              }
            }
          }
          declared.set(vName.toLowerCase(), {
            name: vName, type: isArr && tp === 'CHAR' && clean.includes('[256]') ? 'STRING' : tp,
            isArray: isArr && !(tp === 'CHAR' && clean.includes('[256]')),
            isConst: clean.startsWith('const '),
            line: lineNo, used: false, init: hasInit || isArr,
          });
        }
        continue;
      }

      // Check '=' in if / while / do-while conditions
      const condM = clean.match(/^(?:\}\s*)?(?:else\s+)?(if|while)\s*\((.+)\)/);
      if (condM) {
        const kind = clean.startsWith('}') ? 'dowhile' : condM[1];
        const cond = condM[2];
        if (hasSingleAssignInCond(cond)) {
          diags.push({ line: lineNo, severity: 'error', message: "Usato '=' invece di '==' nella condizione" });
        }
        for (const id of extractIdentifiers(cond, C_KEYWORDS)) {
          const sym = declared.get(id.toLowerCase());
          if (!sym) diags.push({ line: lineNo, severity: 'error', message: `Variabile '${id}' non dichiarata` });
          else {
            sym.used = true;
            if (!sym.init && !sym.isArray) diags.push({ line: lineNo, severity: 'error', message: `Variabile '${id}' usata prima di essere inizializzata` });
          }
        }
        stmtLines.push({ kind, line: lineNo, text: cond });
        if (kind === 'while') loopLines.push({ kind: 'while', line: lineNo, cond, step: '' });
        if (kind === 'dowhile') loopLines.push({ kind: 'dowhile', line: lineNo, cond, step: '' });
        continue;
      }

      // FOR loop
      const forM = clean.match(/^for\s*\(([^;]*);([^;]*);([^)]*)\)/);
      if (forM) {
        const [, initS, condS, stepS] = forM;
        // Support inline C99 `for (int i = 0; ...)`
        const inlineDecl = initS.trim().match(/^(int|float|double|char)\s+([A-Za-z_][A-Za-z0-9_]*)\s*=/);
        if (inlineDecl) {
          declared.set(inlineDecl[2].toLowerCase(), {
            name: inlineDecl[2], type: inlineDecl[1] === 'double' ? 'FLOAT' : inlineDecl[1].toUpperCase(),
            isArray: false, isConst: false, line: lineNo, used: true, init: true,
          });
        } else {
          const initAssign = initS.trim().match(/^([A-Za-z_][A-Za-z0-9_]*)\s*=/);
          if (initAssign) {
            const sym = declared.get(initAssign[1].toLowerCase());
            if (!sym) diags.push({ line: lineNo, severity: 'error', message: `Variabile '${initAssign[1]}' non dichiarata` });
            else { sym.init = true; sym.used = true; }
          }
        }
        if (hasSingleAssignInCond(condS)) {
          diags.push({ line: lineNo, severity: 'error', message: "Usato '=' invece di '==' nella condizione del for" });
        }
        for (const id of extractIdentifiers(condS, C_KEYWORDS)) {
          const sym = declared.get(id.toLowerCase());
          if (!sym) diags.push({ line: lineNo, severity: 'error', message: `Variabile '${id}' non dichiarata` });
          else sym.used = true;
        }
        // Static infinite FOR direction check (e.g. i=0; i<N; i-- or i=N; i>0; i++)
        checkForDirectionInfiniteLoop(initS, condS, stepS, lineNo, diags);
        stmtLines.push({ kind: 'for', line: lineNo, text: `${initS};${condS};${stepS}` });
        loopLines.push({ kind: 'for', line: lineNo, cond: condS, step: stepS });
        continue;
      }

      // scanf(...)
      const scanfM = raw.match(/\bscanf\s*\(\s*"([^"]*)"\s*,\s*(.+?)\)\s*;?/);
      if (scanfM) {
        const fmt = scanfM[1];
        const specs = fmt.match(/%[0-9.]*[dfcs]/g) || [];
        const args = scanfM[2].split(',').map((a) => a.trim());
        args.forEach((arg, idx) => {
          const hasAmp = arg.startsWith('&');
          const cleanArg = arg.replace(/^&/, '').trim();
          const base = cleanArg.split('[')[0].trim();
          const sym = declared.get(base.toLowerCase());
          if (!sym) {
            diags.push({ line: lineNo, severity: 'error', message: `Variabile '${base}' non dichiarata` });
          } else {
            sym.init = true;
            sym.used = true;
            if (!hasAmp && sym.type !== 'STRING') {
              diags.push({ line: lineNo, severity: 'error', message: `Manca '&' davanti a '${cleanArg}' in scanf` });
            }
            const sp = specs[idx] || '';
            if (sp.endsWith('d') && sym.type === 'FLOAT') {
              diags.push({ line: lineNo, severity: 'error', message: `Usato '%d' in scanf per variabile float '${sym.name}' (usa '%f')` });
            } else if (sp.endsWith('f') && sym.type === 'INT') {
              diags.push({ line: lineNo, severity: 'error', message: `Usato '%f' in scanf per variabile int '${sym.name}' (usa '%d')` });
            }
          }
          // Check array index vars inside vet[i]
          const idxM = cleanArg.match(/\[([^\]]+)\]/);
          if (idxM) {
            for (const id of extractIdentifiers(idxM[1], C_KEYWORDS)) {
              const sIdx = declared.get(id.toLowerCase());
              if (!sIdx) diags.push({ line: lineNo, severity: 'error', message: `Indice '${id}' non dichiarato` });
              else sIdx.used = true;
            }
          }
        });
        stmtLines.push({ kind: 'input', line: lineNo, text: scanfM[2] });
        continue;
      }

      // printf(...)
      const printfM = raw.match(/\bprintf\s*\((.+)\)\s*;?/);
      if (printfM) {
        const inner = printfM[1];
        const firstComma = findFirstTopLevelComma(inner);
        if (firstComma >= 0) {
          const fmt = inner.slice(0, firstComma).trim();
          const specs = fmt.match(/%[0-9.]*[dfcs]/g) || [];
          const argStr = inner.slice(firstComma + 1);
          const args = splitArgs(argStr);
          args.forEach((arg, idx) => {
            for (const id of extractIdentifiers(arg, C_KEYWORDS)) {
              const sym = declared.get(id.toLowerCase());
              if (!sym) diags.push({ line: lineNo, severity: 'error', message: `Variabile '${id}' non dichiarata` });
              else {
                sym.used = true;
                if (!sym.init && !sym.isArray) diags.push({ line: lineNo, severity: 'error', message: `Variabile '${id}' usata prima di essere inizializzata` });
                const sp = specs[idx] || '';
                if (arg.trim() === sym.name) {
                  if (sp.endsWith('d') && sym.type === 'FLOAT') {
                    diags.push({ line: lineNo, severity: 'warning', message: `Usato '%d' in printf per variabile float '${sym.name}' (usa '%f')` });
                  } else if (sp.endsWith('f') && sym.type === 'INT') {
                    diags.push({ line: lineNo, severity: 'warning', message: `Usato '%f' in printf per variabile int '${sym.name}' (usa '%d')` });
                  }
                }
              }
            }
          });
        }
        stmtLines.push({ kind: 'output', line: lineNo, text: printfM[1] });
        continue;
      }

      // Assignments & increments
      if (clean.startsWith('return')) continue;
      if (/\/\s*0(?![0-9.])/.test(clean) || /%\s*0(?![0-9.])/.test(clean)) {
        diags.push({ line: lineNo, severity: 'error', message: 'Divisione per zero' });
      }

      const incM = clean.match(/^([A-Za-z_][A-Za-z0-9_]*)\s*(\+\+|--)\s*;?$/);
      if (incM) {
        const sym = declared.get(incM[1].toLowerCase());
        if (!sym) diags.push({ line: lineNo, severity: 'error', message: `Variabile '${incM[1]}' non dichiarata` });
        else {
          if (!sym.init) diags.push({ line: lineNo, severity: 'error', message: `Variabile '${incM[1]}' incrementata prima di essere inizializzata` });
          sym.used = true;
        }
        stmtLines.push({ kind: 'stmt', line: lineNo, text: clean });
        continue;
      }

      const asgnM = clean.match(/^([A-Za-z_][A-Za-z0-9_]*(?:\s*\[[^\]]+\])?)\s*([+\-*/%]?=)\s*(.+?);?$/);
      if (asgnM) {
        const lhsBase = asgnM[1].split('[')[0].trim();
        const op = asgnM[2];
        const rhs = asgnM[3];
        const lhsSym = declared.get(lhsBase.toLowerCase());

        // Check RHS first (catches `somma = somma + x` when somma wasn't initialized!)
        for (const id of extractIdentifiers(rhs, C_KEYWORDS)) {
          const s = declared.get(id.toLowerCase());
          if (!s) diags.push({ line: lineNo, severity: 'error', message: `Variabile '${id}' non dichiarata` });
          else {
            s.used = true;
            if (!s.init && !s.isArray) diags.push({ line: lineNo, severity: 'error', message: `Variabile '${id}' usata prima di essere inizializzata` });
          }
        }
        if (op !== '=' && lhsSym && !lhsSym.init && !lhsSym.isArray) {
          diags.push({ line: lineNo, severity: 'error', message: `Variabile '${lhsBase}' usata prima di essere inizializzata` });
        }

        // Check integer division truncation into float
        if (lhsSym && lhsSym.type === 'FLOAT' && rhs.includes('/') && !/\(\s*(float|double)\s*\)/.test(rhs) && !/\d+\.\d+/.test(rhs)) {
          const rhsIds = extractIdentifiers(rhs, C_KEYWORDS);
          if (rhsIds.length > 0 && rhsIds.every((id) => declared.get(id.toLowerCase())?.type === 'INT')) {
            diags.push({ line: lineNo, severity: 'warning', message: `Divisione tra interi assegnata a float '${lhsSym.name}' (usa (float))` });
          }
        }

        if (!lhsSym) diags.push({ line: lineNo, severity: 'error', message: `Variabile '${lhsBase}' non dichiarata` });
        else { lhsSym.init = true; lhsSym.used = true; }
        stmtLines.push({ kind: 'stmt', line: lineNo, text: clean });
      }
    }

    if (!hasMain && lines.some((l) => l.trim().length > 0)) {
      diags.push({ line: 1, severity: 'error', message: 'Manca la funzione int main()' });
    }

    // Static infinite while/do-while check: does the loop body ever modify any condition variable?
    checkCStaticInfiniteLoops(lines, diags);

    // Unused variable warnings
    for (const sym of declared.values()) {
      if (!sym.used && !sym.isConst) {
        diags.push({ line: sym.line, severity: 'warning', message: `Variabile '${sym.name}' dichiarata ma mai usata` });
      }
    }

    return { declared, stmtLines, loopLines };
  }

  function checkForDirectionInfiniteLoop(initS, condS, stepS, lineNo, diags) {
    const condM = condS.trim().match(/^([A-Za-z_][A-Za-z0-9_]*)\s*(<=|<|>=|>)\s*(.+)$/);
    if (!condM) return;
    const v = condM[1];
    const op = condM[2];
    const st = stepS.replace(/\s+/g, '');
    if (!st) {
      diags.push({ line: lineNo, severity: 'error', message: `Possibile loop infinito: passo mancante nel ciclo for` });
      return;
    }
    const modsVar = new RegExp(`\\b${v}\\b`).test(stepS);
    if (!modsVar) {
      diags.push({ line: lineNo, severity: 'error', message: `Loop infinito: il passo del for non aggiorna '${v}'` });
      return;
    }
    const isDec = st === `${v}--` || st === `--${v}` || st.startsWith(`${v}-=`) || new RegExp(`^${v}=${v}-`).test(st);
    const isInc = st === `${v}++` || st === `++${v}` || st.startsWith(`${v}+=`) || new RegExp(`^${v}=${v}\\+`).test(st);
    if ((op === '<' || op === '<=') && isDec) {
      diags.push({ line: lineNo, severity: 'error', message: `Loop infinito nel for: '${v}' diminuisce invece di crescere verso '${condS.trim()}'` });
    } else if ((op === '>' || op === '>=') && isInc) {
      diags.push({ line: lineNo, severity: 'error', message: `Loop infinito nel for: '${v}' cresce invece di diminuire verso '${condS.trim()}'` });
    }
  }

  function checkCStaticInfiniteLoops(lines, diags) {
    for (let i = 0; i < lines.length; i++) {
      const clean = stripStringsAndComments(lines[i], 'c').trim();
      const whlM = clean.match(/^while\s*\((.+)\)/);
      if (!whlM || clean.endsWith(';')) continue;
      const cond = whlM[1].trim();
      // Collect body lines via brace depth
      let depth = (clean.match(/\{/g) || []).length - (clean.match(/\}/g) || []).length;
      let j = i + 1;
      const bodyLines = [];
      if (depth === 0 && j < lines.length) {
        const nxt = stripStringsAndComments(lines[j], 'c').trim();
        if (nxt.startsWith('{')) { depth += 1; j++; }
        else { bodyLines.push(nxt); }
      }
      while (depth > 0 && j < lines.length) {
        const bl = stripStringsAndComments(lines[j], 'c').trim();
        depth += (bl.match(/\{/g) || []).length - (bl.match(/\}/g) || []).length;
        bodyLines.push(bl);
        j++;
      }
      const bodyText = bodyLines.join('\n');
      if (/\bbreak\b|\breturn\b/.test(bodyText)) continue;

      if (/^(1|true)$/i.test(cond)) {
        diags.push({ line: i + 1, severity: 'error', message: 'Loop infinito: condizione sempre vera senza break' });
        continue;
      }
      const condVars = extractIdentifiers(cond, C_KEYWORDS);
      if (condVars.length > 0) {
        const touched = condVars.some((v) =>
          new RegExp(`\\b${v}\\s*(?:\\[[^\\]]+\\])?\\s*(?:[+\\-*/%]?=|\\+\\+|--)`)
            .test(bodyText) ||
          new RegExp(`(?:\\+\\+|--)\\s*${v}\\b`).test(bodyText) ||
          new RegExp(`&\\s*${v}\\b`).test(bodyText)
        );
        if (!touched) {
          diags.push({ line: i + 1, severity: 'error', message: `Loop infinito: '${condVars.join("', '")}' non viene mai modificata nel ciclo` });
        }
      }
    }
  }

  function checkPythonSyntaxAndSemantics(lines, diags) {
    const declared = new Map();
    const stmtLines = [];
    const loopLines = [];

    for (let i = 0; i < lines.length; i++) {
      const lineNo = i + 1;
      const raw = lines[i];
      const clean = stripStringsAndComments(raw, 'python').trim();
      if (!clean || clean.startsWith('import ') || clean.startsWith('from ')) continue;

      if (/^(if|elif|else|for|while)\b/.test(clean) && !clean.endsWith(':')) {
        diags.push({ line: lineNo, severity: 'error', message: "Manca ':' a fine riga" });
      }

      const condM = clean.match(/^(if|elif|while)\s+(.+?):?$/);
      if (condM) {
        const kind = condM[1] === 'elif' ? 'if' : condM[1];
        const cond = condM[2];
        if (hasSingleAssignInCond(cond)) {
          diags.push({ line: lineNo, severity: 'error', message: "Usato '=' invece di '==' nella condizione" });
        }
        for (const id of extractIdentifiers(cond, PY_KEYWORDS)) {
          if (!declared.has(id.toLowerCase())) {
            diags.push({ line: lineNo, severity: 'error', message: `Variabile '${id}' usata prima di essere inizializzata` });
          } else {
            declared.get(id.toLowerCase()).used = true;
          }
        }
        stmtLines.push({ kind, line: lineNo, text: cond });
        if (kind === 'while') loopLines.push({ kind: 'while', line: lineNo, cond });
        continue;
      }

      const forM = clean.match(/^for\s+([A-Za-z_][A-Za-z0-9_]*)\s+in\s+(.+?):?$/);
      if (forM) {
        declared.set(forM[1].toLowerCase(), { name: forM[1], type: 'INT', isArray: false, line: lineNo, used: true, init: true });
        for (const id of extractIdentifiers(forM[2], PY_KEYWORDS)) {
          if (!declared.has(id.toLowerCase())) {
            diags.push({ line: lineNo, severity: 'error', message: `Variabile '${id}' usata prima di essere inizializzata` });
          } else declared.get(id.toLowerCase()).used = true;
        }
        stmtLines.push({ kind: 'for', line: lineNo, text: forM[2] });
        loopLines.push({ kind: 'for', line: lineNo, cond: forM[2] });
        continue;
      }

      if (clean.startsWith('print(')) {
        for (const id of extractIdentifiers(clean, PY_KEYWORDS)) {
          if (!declared.has(id.toLowerCase())) {
            diags.push({ line: lineNo, severity: 'error', message: `Variabile '${id}' usata prima di essere inizializzata` });
          } else declared.get(id.toLowerCase()).used = true;
        }
        stmtLines.push({ kind: 'output', line: lineNo, text: clean });
        continue;
      }

      if (/\/\s*0(?![0-9.])/.test(clean) || /%\s*0(?![0-9.])/.test(clean)) {
        diags.push({ line: lineNo, severity: 'error', message: 'Divisione per zero' });
      }

      const asgnM = clean.match(/^([A-Za-z_][A-Za-z0-9_]*(?:\s*\[[^\]]+\])?)\s*([+\-*/%]?=)\s*(.+)$/);
      if (asgnM) {
        const lhsBase = asgnM[1].split('[')[0].trim();
        const op = asgnM[2];
        const rhs = asgnM[3];
        const isInput = /\binput\s*\(/.test(rhs);
        const isArr = /^\[.*\]\s*\*/.test(rhs);

        if (!isInput) {
          for (const id of extractIdentifiers(rhs, PY_KEYWORDS)) {
            if (!declared.has(id.toLowerCase())) {
              diags.push({ line: lineNo, severity: 'error', message: `Variabile '${id}' usata prima di essere inizializzata` });
            } else declared.get(id.toLowerCase()).used = true;
          }
        }
        if (op !== '=' && !declared.has(lhsBase.toLowerCase())) {
          diags.push({ line: lineNo, severity: 'error', message: `Variabile '${lhsBase}' usata prima di essere inizializzata` });
        }
        if (!declared.has(lhsBase.toLowerCase())) {
          const tp = /\bfloat\s*\(/.test(rhs) || /\d+\.\d+/.test(rhs) ? 'FLOAT' : 'INT';
          declared.set(lhsBase.toLowerCase(), { name: lhsBase, type: tp, isArray: isArr, line: lineNo, used: false, init: true });
        }
        stmtLines.push({ kind: isInput ? 'input' : 'stmt', line: lineNo, text: clean });
      }
    }

    // Static infinite while check in Python
    for (let i = 0; i < lines.length; i++) {
      const indent = (lines[i].match(/^(\s*)/) || ['', ''])[1].length;
      const clean = stripStringsAndComments(lines[i], 'python').trim();
      const whlM = clean.match(/^while\s+(.+):$/);
      if (!whlM) continue;
      const cond = whlM[1].trim();
      const bodyLines = [];
      for (let j = i + 1; j < lines.length; j++) {
        const t = lines[j].trim();
        if (!t || t.startsWith('#')) continue;
        const ind = (lines[j].match(/^(\s*)/) || ['', ''])[1].length;
        if (ind <= indent) break;
        bodyLines.push(stripStringsAndComments(t, 'python').trim());
      }
      const bodyText = bodyLines.join('\n');
      if (/\bbreak\b|\breturn\b/.test(bodyText)) continue;
      if (cond === 'True') {
        diags.push({ line: i + 1, severity: 'error', message: 'Loop infinito: while True senza break' });
        continue;
      }
      const condVars = extractIdentifiers(cond, PY_KEYWORDS);
      if (condVars.length > 0 && !condVars.some((v) => new RegExp(`\\b${v}\\s*[+\\-*/%]?=`).test(bodyText))) {
        diags.push({ line: i + 1, severity: 'error', message: `Loop infinito: '${condVars.join("', '")}' non viene mai modificata nel ciclo` });
      }
    }

    return { declared, stmtLines, loopLines };
  }

  // =========================================================================
  // Layer C: Strict Flowchart Conformance + Runtime Test Verification
  // =========================================================================
  function findFirstTopLevelComma(str) {
    let inQ = null, depth = 0;
    for (let i = 0; i < str.length; i++) {
      const ch = str[i];
      if (inQ) { if (ch === '\\') { i++; continue; } if (ch === inQ) inQ = null; continue; }
      if (ch === '"' || ch === "'") { inQ = ch; continue; }
      if (ch === '(' || ch === '[') depth++;
      else if (ch === ')' || ch === ']') depth--;
      else if (ch === ',' && depth === 0) return i;
    }
    return -1;
  }

  function splitArgs(str) {
    const out = [];
    let cur = '', inQ = null, depth = 0;
    for (let i = 0; i < str.length; i++) {
      const ch = str[i];
      if (inQ) { cur += ch; if (ch === '\\' && i + 1 < str.length) { cur += str[++i]; continue; } if (ch === inQ) inQ = null; continue; }
      if (ch === '"' || ch === "'") { inQ = ch; cur += ch; continue; }
      if (ch === '(' || ch === '[') depth++;
      else if (ch === ')' || ch === ']') depth--;
      if (ch === ',' && depth === 0) { out.push(cur.trim()); cur = ''; continue; }
      cur += ch;
    }
    if (cur.trim()) out.push(cur.trim());
    return out;
  }

  function kindLabel(k) {
    const map = { input: 'Input', output: 'Output', if: 'If', for: 'For', while: 'While', dowhile: 'Do-While', stmt: 'Assegnazione' };
    return map[k] || k;
  }

  function flattenControlSkeleton(stmts) {
    // Keeps control structures + I/O in exact order for professor-grade conformance check
    const out = [];
    for (const s of stmts || []) {
      if (s.kind === 'stmt') continue; // pure assignments verified via runtime outputs & variable checks
      out.push({
        kind: s.kind,
        nodeId: s.nodeId || null,
        hasElse: s.kind === 'if' ? (s.elseBody && s.elseBody.length > 0) : false,
        thenBody: s.kind === 'if' ? flattenControlSkeleton(s.thenBody) : null,
        elseBody: s.kind === 'if' ? flattenControlSkeleton(s.elseBody) : null,
        body: (s.kind === 'for' || s.kind === 'while' || s.kind === 'dowhile') ? flattenControlSkeleton(s.body) : null,
        itemCount: s.kind === 'output'
          ? (s.items || []).filter((it) => !/^["'].*["']$/.test(String(it.expr || '').trim())).length
          : (s.kind === 'input' ? (s.targets || []).length : 0),
      });
    }
    return out;
  }

  function compareStructure(expected, actual, stmtLines, cursorRef, diags) {
    const maxLen = Math.max(expected.length, actual.length);
    for (let i = 0; i < maxLen; i++) {
      const exp = expected[i];
      const act = actual[i];
      const approxLine = (stmtLines[cursorRef.idx] && stmtLines[cursorRef.idx].line) || 1;
      if (act) cursorRef.idx++;

      if (!exp && act) {
        diags.push({ line: approxLine, severity: 'error', message: `Struttura extra non presente nel flowchart (${kindLabel(act.kind)})` });
        return;
      }
      if (exp && !act) {
        diags.push({ line: approxLine, severity: 'error', message: `Manca un blocco ${kindLabel(exp.kind)} previsto dal flowchart`, nodeId: exp.nodeId });
        return;
      }
      if (exp.kind !== act.kind) {
        diags.push({
          line: approxLine,
          severity: 'error',
          message: `Non conforme al flowchart: qui serve ${kindLabel(exp.kind)}, trovato ${kindLabel(act.kind)}`,
          nodeId: exp.nodeId,
        });
        return;
      }
      if (exp.kind === 'if') {
        if (exp.hasElse !== act.hasElse) {
          diags.push({
            line: approxLine,
            severity: 'error',
            message: exp.hasElse ? "Manca il ramo 'else' previsto dal flowchart" : "Ramo 'else' non presente nel flowchart",
            nodeId: exp.nodeId,
          });
        }
        compareStructure(exp.thenBody, act.thenBody, stmtLines, cursorRef, diags);
        if (exp.hasElse && act.hasElse) compareStructure(exp.elseBody, act.elseBody, stmtLines, cursorRef, diags);
      } else if (exp.kind === 'for' || exp.kind === 'while' || exp.kind === 'dowhile') {
        compareStructure(exp.body, act.body, stmtLines, cursorRef, diags);
      }
    }
  }

  /**
   * Extract numeric/boolean/computed tokens from console output lines so decorative
   * printf/print strings ("Somma: 60" vs "Totale = 60") compare as IDENTICAL!
   */
  function extractComparableValues(consoleLog) {
    const outs = consoleLog.filter((l) => l.kind === 'out').map((l) => String(l.text || ''));
    const nums = [];
    for (const line of outs) {
      const matches = line.match(/-?\d+(?:[.,]\d+)?/g);
      if (matches) {
        for (const m of matches) nums.push(Number(m.replace(',', '.')));
      } else {
        // Pure text-only output (e.g. "Numero primo" / "Non primo"): keep normalized word
        nums.push(line.trim().toLowerCase());
      }
    }
    return nums;
  }

  function valuesMatch(a, b) {
    if (a.length !== b.length) return false;
    for (let i = 0; i < a.length; i++) {
      if (typeof a[i] === 'number' && typeof b[i] === 'number') {
        if (Math.abs(a[i] - b[i]) > 1e-3) return false;
      } else if (String(a[i]) !== String(b[i])) {
        return false;
      }
    }
    return true;
  }

  function runVmTest(doc, inputs, opts) {
    const sess = window.FlowSimulator.createSession(doc, opts);
    if (!sess.ok) return { ok: false, error: sess.error };
    let idx = 0;
    let steps = 0;
    let st = sess.getState();
    const MAX_STEPS = 4000;
    while (st.status !== 'finished' && st.status !== 'error' && steps++ < MAX_STEPS) {
      if (st.status === 'waiting-input') {
        const val = idx < inputs.length ? String(inputs[idx++]) : '2';
        st = sess.submitInput(val);
        if (st.inputError) return { ok: false, error: st.inputError };
      } else {
        st = sess.step();
      }
    }
    if (steps >= MAX_STEPS && st.status !== 'finished') {
      return { ok: false, infiniteLoop: true, error: 'Loop infinito rilevato durante l\'esecuzione' };
    }
    if (st.status === 'error') {
      return { ok: false, error: st.errorMsg || 'Errore di esecuzione' };
    }
    return { ok: true, outputs: extractComparableValues(st.consoleLog), usedInputs: inputs.slice(0, idx) };
  }

  function check(userCode, lang, doc, opts = {}) {
    const source = String(userCode || '');
    const lines = source.split(/\r?\n/);
    const diags = [];

    if (!source.trim()) {
      return { ok: false, diagnostics: [{ line: 1, severity: 'error', message: 'Scrivi il codice prima di controllare' }] };
    }

    // 1. Delimiters & Syntax + Static Semantics
    checkBalancedDelimiters(lines, lang, diags);
    const scan = lang === 'python'
      ? checkPythonSyntaxAndSemantics(lines, diags)
      : checkCSyntaxAndSemantics(lines, diags);

    const hasSyntaxError = diags.some((d) => d.severity === 'error');

    // 2. Compile Flowchart IR for strict conformance & runtime equivalence
    const flowCompiled = window.FlowCodegen ? window.FlowCodegen.compileToIR(doc) : { ok: false };
    if (!flowCompiled.ok) {
      if (diags.length === 0) {
        diags.push({ line: 1, severity: 'warning', message: 'Completa prima il flowchart per verificare la conformità' });
      }
      return { ok: !hasSyntaxError, diagnostics: dedupeAndSort(diags) };
    }

    const flowIR = flowCompiled.ir;

    // 2a. Variable Table conformance (same names & types)
    for (const sym of flowIR.symList) {
      const userSym = scan.declared.get(sym.name.toLowerCase());
      if (!userSym) {
        diags.push({
          line: 1,
          severity: 'error',
          message: `Variabile '${sym.name}' (${sym.type}) presente nel flowchart ma mancante nel codice`,
          nodeId: sym.tableId || null,
        });
      } else if (lang === 'c' && userSym.type !== sym.type && !(sym.type === 'BOOL' && userSym.type === 'INT')) {
        diags.push({
          line: userSym.line,
          severity: 'error',
          message: `Variabile '${sym.name}' dichiarata come ${userSym.type} invece di ${sym.type} come nel flowchart`,
          nodeId: sym.tableId || null,
        });
      }
    }

    // 2b. Parse user code into IR and compare exact structure + run test cases!
    if (!hasSyntaxError && window.FlowCodegen && window.FlowSimulator) {
      const parsedUser = window.FlowCodegen.importFromCode(source, lang, doc.title || 'Check');
      if (!parsedUser.ok) {
        diags.push({ line: 1, severity: 'error', message: parsedUser.error || 'Errore di sintassi nel codice' });
      } else {
        const userCompiled = window.FlowCodegen.compileToIR(parsedUser.doc);
        if (userCompiled.ok) {
          const expSkel = flattenControlSkeleton(flowIR.body);
          const actSkel = flattenControlSkeleton(userCompiled.ir.body);
          const ctrlLines = scan.stmtLines.filter((s) => s.kind !== 'stmt');
          compareStructure(expSkel, actSkel, ctrlLines, { idx: 0 }, diags);

          // 3. Automated Runtime Equivalence Tests (3 diverse vectors, ignoring printf label wording!)
          const testVectors = [
            ['3', '10', '20', '30', '5', '12', '7'],
            ['5', '4', '17', '2', '99', '12', '8'],
            ['1', '7', '3', '11', '2', '6', '4'],
          ];
          let passed = 0;
          for (const vec of testVectors) {
            const refRes = runVmTest(doc, vec, opts);
            if (!refRes.ok) continue;
            const usrRes = runVmTest(parsedUser.doc, vec, opts);
            if (usrRes.infiniteLoop) {
              const loopLine = (scan.loopLines[0] && scan.loopLines[0].line) || 1;
              diags.push({
                line: loopLine,
                severity: 'error',
                message: `Loop infinito durante l'esecuzione (input: ${refRes.usedInputs.join(', ')})`,
              });
              break;
            }
            if (!usrRes.ok) {
              diags.push({ line: 1, severity: 'error', message: `Errore in esecuzione: ${usrRes.error}` });
              break;
            }
            if (!valuesMatch(refRes.outputs, usrRes.outputs)) {
              diags.push({
                line: (scan.stmtLines.find((s) => s.kind === 'output')?.line) || 1,
                severity: 'error',
                message: `Output errato con input [${refRes.usedInputs.join(', ')}]: atteso [${refRes.outputs.join(', ')}], ottenuto [${usrRes.outputs.join(', ')}]`,
              });
              break;
            }
            passed++;
          }
          const finalDiags = dedupeAndSort(diags);
          return {
            ok: !finalDiags.some((d) => d.severity === 'error'),
            diagnostics: finalDiags,
            testsPassed: passed,
            testsTotal: testVectors.length,
          };
        }
      }
    }

    const finalDiags = dedupeAndSort(diags);
    return { ok: !finalDiags.some((d) => d.severity === 'error'), diagnostics: finalDiags };
  }

  function dedupeAndSort(list) {
    const seen = new Set();
    const out = [];
    for (const d of list) {
      const k = `${d.line}|${d.severity}|${d.message}`;
      if (seen.has(k)) continue;
      seen.add(k);
      out.push(d);
    }
    out.sort((a, b) => (a.line - b.line) || (a.severity === 'error' ? -1 : 1));
    return out;
  }

  window.FlowChecker = { check };
})();
