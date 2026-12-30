(() => {
  'use strict';

  const C_KEYWORDS = new Set([
    'int', 'float', 'double', 'char', 'bool', 'void', 'long', 'short', 'unsigned', 'signed', 'const',
    'if', 'else', 'for', 'while', 'do', 'switch', 'case', 'default', 'break', 'continue', 'return',
    'true', 'false', 'sizeof', 'main', 'scanf', 'printf', 'puts', 'gets', 'fgets', 'stdin', 'strcspn',
    'sqrt', 'pow', 'abs', 'fabs', 'sin', 'cos', 'tan', 'log', 'exp', 'floor', 'ceil', 'round', 'setlocale', 'LC_NUMERIC',
  ]);

  const PY_KEYWORDS = new Set([
    'if', 'elif', 'else', 'for', 'while', 'in', 'range', 'break', 'continue', 'pass', 'return', 'def',
    'and', 'or', 'not', 'True', 'False', 'None', 'import', 'from', 'as', 'int', 'float', 'str', 'bool',
    'input', 'print', 'len', 'abs', 'round', 'min', 'max', 'sum', 'math', 'sqrt', 'pow', 'fabs', 'sin',
    'cos', 'tan', 'log', 'exp', 'floor', 'ceil', 'replace', 'strip', 'lower', 'upper', 'format', '_fmt',
  ]);

  const C_TYPES = new Set(['int', 'float', 'double', 'char', 'bool', 'void', 'long', 'short', 'unsigned', 'signed']);

  // =========================================================================
  // 1. Real Lexer + Lightweight Recursive-Descent AST Parser (C & Python)
  // =========================================================================
  function tokenizeC(source, diags) {
    const tokens = [];
    let i = 0;
    let line = 1;
    const len = source.length;
    const delimStack = [];
    const pairs = { '(': ')', '{': '}', '[': ']' };
    const closers = { ')': '(', '}': '{', ']': '[' };

    while (i < len) {
      const ch = source[i];
      if (ch === '\n') { line++; i++; continue; }
      if (ch === '\r' || ch === ' ' || ch === '\t') { i++; continue; }

      // Preprocessor directives (#include, #define)
      if (ch === '#') {
        const startLine = line;
        let text = '';
        while (i < len && source[i] !== '\n') text += source[i++];
        tokens.push({ type: 'PREPROC', value: text.trim(), line: startLine });
        continue;
      }

      // Line comment
      if (ch === '/' && source[i + 1] === '/') {
        while (i < len && source[i] !== '\n') i++;
        continue;
      }
      // Block comment
      if (ch === '/' && source[i + 1] === '*') {
        const startLine = line;
        i += 2;
        let closed = false;
        while (i < len) {
          if (source[i] === '\n') line++;
          if (source[i] === '*' && source[i + 1] === '/') { i += 2; closed = true; break; }
          i++;
        }
        if (!closed) diags.push({ line: startLine, severity: 'error', message: 'Commento /* non chiuso' });
        continue;
      }

      // String / Char literal
      if (ch === '"' || ch === "'") {
        const q = ch;
        const startLine = line;
        let raw = q;
        i++;
        let closed = false;
        while (i < len && source[i] !== '\n') {
          if (source[i] === '\\' && i + 1 < len) { raw += source[i] + source[i + 1]; i += 2; continue; }
          raw += source[i];
          if (source[i] === q) { i++; closed = true; break; }
          i++;
        }
        if (!closed) diags.push({ line: startLine, severity: 'error', message: `Stringa non chiusa (${q})` });
        tokens.push({ type: q === '"' ? 'STRING' : 'CHAR', value: raw, line: startLine });
        continue;
      }

      // Numbers
      if (/[0-9]/.test(ch)) {
        let num = '';
        while (i < len && /[0-9.]/.test(source[i])) num += source[i++];
        tokens.push({ type: 'NUMBER', value: num, line });
        continue;
      }

      // Identifiers & Keywords
      if (/[A-Za-z_]/.test(ch)) {
        let id = '';
        while (i < len && /[A-Za-z0-9_]/.test(source[i])) id += source[i++];
        tokens.push({ type: 'IDENT', value: id, line });
        continue;
      }

      // Two-char operators
      const two = source.slice(i, i + 2);
      if (['==', '!=', '<=', '>=', '&&', '||', '++', '--', '+=', '-=', '*=', '/=', '%=', '->'].includes(two)) {
        tokens.push({ type: 'OP', value: two, line });
        i += 2;
        continue;
      }

      // Delimiters
      if (pairs[ch]) {
        delimStack.push({ ch, line });
        tokens.push({ type: 'PUNC', value: ch, line });
        i++;
        continue;
      }
      if (closers[ch]) {
        if (delimStack.length === 0 || delimStack[delimStack.length - 1].ch !== closers[ch]) {
          const prev = delimStack[delimStack.length - 1];
          diags.push({
            line: prev ? prev.line : line,
            severity: 'error',
            message: prev ? `Parentesi '${prev.ch}' non chiusa` : `Parentesi '${ch}' non bilanciata`,
          });
        } else {
          delimStack.pop();
        }
        tokens.push({ type: 'PUNC', value: ch, line });
        i++;
        continue;
      }

      if ('+-*/%=<>!&|?:;,.'.includes(ch)) {
        tokens.push({ type: ';,:'.includes(ch) ? 'PUNC' : 'OP', value: ch, line });
        i++;
        continue;
      }
      i++;
    }

    if (delimStack.length > 0) {
      const top = delimStack[delimStack.length - 1];
      diags.push({ line: top.line, severity: 'error', message: `'${top.ch}' aperta qui ma mai chiusa` });
    }
    tokens.push({ type: 'EOF', value: '', line });
    return tokens;
  }

  function parseCAST(source, diags) {
    const tokens = tokenizeC(source, diags);
    let pos = 0;
    const peek = (o = 0) => tokens[Math.min(pos + o, tokens.length - 1)];
    const next = () => tokens[pos++];
    const declared = new Map();
    const userFunctions = new Set();
    const stmtLines = [];
    const loopLines = [];
    let hasMain = false;

    function tokensToText(arr) {
      return arr.map((t) => t.value).join(' ');
    }

    function readBalanced(openCh, closeCh) {
      if (peek().value !== openCh) return [];
      next();
      const out = [];
      let depth = 1;
      while (peek().type !== 'EOF' && depth > 0) {
        const tok = next();
        if (tok.value === openCh) depth++;
        else if (tok.value === closeCh) { depth--; if (depth === 0) break; }
        out.push(tok);
      }
      return out;
    }

    function readUntilSemiOrBrace() {
      const out = [];
      let paren = 0;
      const startLine = peek().line;
      while (peek().type !== 'EOF') {
        const t = peek();
        if (t.value === '(' || t.value === '[') paren++;
        else if (t.value === ')' || t.value === ']') paren = Math.max(0, paren - 1);
        else if (paren === 0 && t.value === ';') { next(); return { toks: out, semi: true, line: startLine }; }
        else if (paren === 0 && (t.value === '{' || t.value === '}')) { return { toks: out, semi: false, line: startLine }; }
        else if (paren === 0 && out.length > 0 && t.line > out[out.length - 1].line) {
          const prev = out[out.length - 1];
          const prevEndsStmt = prev.value === ')' || prev.value === ']' || prev.value === '++' || prev.value === '--' ||
            prev.type === 'IDENT' || prev.type === 'NUMBER' || prev.type === 'STRING' || prev.type === 'CHAR';
          if (prevEndsStmt && t.type === 'IDENT') {
            return { toks: out, semi: false, line: prev.line };
          }
        }
        out.push(next());
      }
      return { toks: out, semi: false, line: startLine };
    }

    function checkExprTokens(exprToks, line, allowUninit = false) {
      for (let i = 0; i < exprToks.length; i++) {
        const t = exprToks[i];
        if (t.type === 'OP' && (t.value === '/' || t.value === '%')) {
          const rhs = exprToks[i + 1];
          if (rhs && rhs.type === 'NUMBER' && Number(rhs.value) === 0) {
            diags.push({ line: t.line || line, severity: 'error', message: 'Divisione per zero' });
          }
        }
        if (t.type === 'IDENT') {
          const id = t.value;
          const prevTok = exprToks[i - 1];
          const nextTok = exprToks[i + 1];
          if (prevTok && (prevTok.value === '.' || prevTok.value === '->')) continue;
          if (nextTok && nextTok.value === '(') continue; // function call
          if (C_KEYWORDS.has(id) || userFunctions.has(id)) continue;
          const sym = declared.get(id.toLowerCase());
          if (!sym) {
            diags.push({ line: t.line || line, severity: 'error', message: `Variabile '${id}' non dichiarata` });
          } else {
            sym.used = true;
            if (!allowUninit && !sym.init && !sym.isArray) {
              diags.push({ line: t.line || line, severity: 'error', message: `Variabile '${id}' usata prima di essere inizializzata` });
            }
          }
        }
      }
    }

    function hasAssignOpInTokens(toks) {
      return toks.some((t) => t.type === 'OP' && t.value === '=');
    }

    function splitToksByComma(toks) {
      const parts = [];
      let cur = [];
      let depth = 0;
      for (const t of toks) {
        if (t.value === '(' || t.value === '[' || t.value === '{') depth++;
        else if (t.value === ')' || t.value === ']' || t.value === '}') depth = Math.max(0, depth - 1);
        if (t.value === ',' && depth === 0) { parts.push(cur); cur = []; }
        else cur.push(t);
      }
      if (cur.length) parts.push(cur);
      return parts;
    }

    function parseDecl(firstTok, isConst) {
      const tp = firstTok.value === 'double' ? 'FLOAT' : firstTok.value.toUpperCase();
      // Skip extra qualifiers like long/unsigned/short
      while (peek().type === 'IDENT' && C_TYPES.has(peek().value)) next();
      const startLine = firstTok.line;

      // Function definition or prototype: type name(...) { ... }
      if (peek().type === 'IDENT' && peek(1).value === '(') {
        const fnName = next().value;
        const paramToks = readBalanced('(', ')');
        if (fnName === 'main') hasMain = true;
        else userFunctions.add(fnName);

        // Register function parameters as declared & initialized
        for (const pGroup of splitToksByComma(paramToks)) {
          const idents = pGroup.filter((t) => t.type === 'IDENT' && !C_TYPES.has(t.value) && t.value !== 'const');
          const typeTok = pGroup.find((t) => t.type === 'IDENT' && C_TYPES.has(t.value));
          if (idents.length > 0) {
            const pName = idents[idents.length - 1].value;
            const pType = typeTok ? (typeTok.value === 'double' ? 'FLOAT' : typeTok.value.toUpperCase()) : 'INT';
            declared.set(pName.toLowerCase(), {
              name: pName, type: pType, isArray: pGroup.some((t) => t.value === '['), isConst: false,
              line: startLine, used: true, init: true, isParam: true,
            });
          }
        }
        if (peek().value === '{') {
          const body = parseBlock();
          return { kind: 'func', name: fnName, line: startLine, body };
        }
        if (peek().value === ';') next();
        return null;
      }

      const { toks, semi, line } = readUntilSemiOrBrace();
      if (!semi) diags.push({ line, severity: 'error', message: "Manca ';' a fine dichiarazione" });

      for (const item of splitToksByComma(toks)) {
        if (!item.length) continue;
        let idx = 0;
        while (idx < item.length && item[idx].value === '*') idx++;
        const nameTok = item[idx];
        if (!nameTok || nameTok.type !== 'IDENT') continue;
        const vName = nameTok.value;
        idx++;
        let isArr = false;
        let isStringBuf = false;
        while (idx < item.length && item[idx].value === '[') {
          isArr = true;
          idx++;
          const sizeToks = [];
          while (idx < item.length && item[idx].value !== ']') sizeToks.push(item[idx++]);
          if (idx < item.length && item[idx].value === ']') idx++;
          if (tp === 'CHAR' && sizeToks.length === 1 && Number(sizeToks[0].value) >= 16) isStringBuf = true;
        }
        let hasInit = false;
        if (idx < item.length && item[idx].value === '=') {
          hasInit = true;
          checkExprTokens(item.slice(idx + 1), nameTok.line);
        }
        declared.set(vName.toLowerCase(), {
          name: vName,
          type: isStringBuf ? 'STRING' : tp,
          isArray: isArr && !isStringBuf,
          isConst,
          line: nameTok.line,
          used: false,
          init: hasInit || isArr,
        });
      }
      return { kind: 'decl', line: startLine };
    }

    function collectModifiedVars(node, outSet) {
      if (!node) return;
      if (Array.isArray(node)) { node.forEach((n) => collectModifiedVars(n, outSet)); return; }
      if (node.modifiedVars) node.modifiedVars.forEach((v) => outSet.add(v.toLowerCase()));
      if (node.hasBreakOrReturn) outSet.add('__BREAK__');
      collectModifiedVars(node.body, outSet);
      collectModifiedVars(node.thenBody, outSet);
      collectModifiedVars(node.elseBody, outSet);
    }

    function parseStmt() {
      const t = peek();
      if (t.type === 'EOF') return null;
      if (t.type === 'PREPROC') {
        next();
        const defM = t.value.match(/^#define\s+([A-Za-z_][A-Za-z0-9_]*)\s+(.+)$/);
        if (defM) {
          declared.set(defM[1].toLowerCase(), {
            name: defM[1], type: defM[2].includes('.') ? 'FLOAT' : 'INT',
            isArray: false, isConst: true, line: t.line, used: false, init: true,
          });
        }
        return null;
      }
      if (t.value === ';') { next(); return null; }
      if (t.value === '{') return { kind: 'block', line: t.line, body: parseBlock() };

      // Declarations
      if (t.type === 'IDENT' && t.value === 'const' && peek(1).type === 'IDENT' && C_TYPES.has(peek(1).value)) {
        next();
        return parseDecl(next(), true);
      }
      if (t.type === 'IDENT' && C_TYPES.has(t.value)) {
        return parseDecl(next(), false);
      }

      // IF / ELSE IF / ELSE
      if (t.type === 'IDENT' && t.value === 'if') {
        const line = next().line;
        const condToks = readBalanced('(', ')');
        if (hasAssignOpInTokens(condToks)) diags.push({ line, severity: 'error', message: "Usato '=' invece di '==' nella condizione" });
        checkExprTokens(condToks, line);
        const thenBody = parseBlockOrSingle();
        let elseBody = [];
        if (peek().type === 'IDENT' && peek().value === 'else') {
          next();
          elseBody = parseBlockOrSingle();
        }
        stmtLines.push({ kind: 'if', line });
        return { kind: 'if', line, cond: tokensToText(condToks), thenBody, elseBody };
      }

      // WHILE
      if (t.type === 'IDENT' && t.value === 'while') {
        const line = next().line;
        const condToks = readBalanced('(', ')');
        if (hasAssignOpInTokens(condToks)) diags.push({ line, severity: 'error', message: "Usato '=' invece di '==' nella condizione" });
        checkExprTokens(condToks, line);
        const body = parseBlockOrSingle();
        stmtLines.push({ kind: 'while', line });
        loopLines.push({ kind: 'while', line });
        // Static infinite while check via AST
        const mods = new Set();
        collectModifiedVars(body, mods);
        if (!mods.has('__BREAK__')) {
          const condTxt = tokensToText(condToks).trim();
          if (condTxt === '1' || condTxt === 'true') {
            diags.push({ line, severity: 'error', message: 'Loop infinito: condizione sempre vera senza break' });
          } else {
            const condVars = condToks.filter((ct) => ct.type === 'IDENT' && !C_KEYWORDS.has(ct.value)).map((ct) => ct.value);
            if (condVars.length > 0 && !condVars.some((v) => mods.has(v.toLowerCase()))) {
              diags.push({ line, severity: 'error', message: `Loop infinito: '${condVars.join("', '")}' non viene mai modificata nel ciclo` });
            }
          }
        }
        return { kind: 'while', line, cond: tokensToText(condToks), body };
      }

      // DO ... WHILE
      if (t.type === 'IDENT' && t.value === 'do') {
        const line = next().line;
        const body = parseBlockOrSingle();
        let condToks = [];
        let wLine = line;
        if (peek().type === 'IDENT' && peek().value === 'while') {
          wLine = next().line;
          condToks = readBalanced('(', ')');
          if (hasAssignOpInTokens(condToks)) diags.push({ line: wLine, severity: 'error', message: "Usato '=' invece di '==' nella condizione" });
          checkExprTokens(condToks, wLine);
          if (peek().value === ';') next();
          else diags.push({ line: wLine, severity: 'error', message: "Manca ';' dopo '} while (...)'" });
        }
        stmtLines.push({ kind: 'dowhile', line: wLine });
        loopLines.push({ kind: 'dowhile', line: wLine });
        return { kind: 'dowhile', line: wLine, cond: tokensToText(condToks), body };
      }

      // FOR
      if (t.type === 'IDENT' && t.value === 'for') {
        const line = next().line;
        const hdrToks = readBalanced('(', ')');
        const parts = [[], [], []];
        let pIdx = 0;
        for (const ht of hdrToks) {
          if (ht.value === ';' && pIdx < 2) pIdx++;
          else parts[pIdx].push(ht);
        }
        const [initToks, condToks, stepToks] = parts;
        // Inline C99 decl `for (int i = 0; ...)`
        if (initToks.length >= 2 && C_TYPES.has(initToks[0].value) && initToks[1].type === 'IDENT') {
          declared.set(initToks[1].value.toLowerCase(), {
            name: initToks[1].value, type: initToks[0].value === 'double' ? 'FLOAT' : initToks[0].value.toUpperCase(),
            isArray: false, isConst: false, line, used: true, init: true,
          });
        } else if (initToks.length >= 2 && initToks[0].type === 'IDENT' && initToks[1].value === '=') {
          const sym = declared.get(initToks[0].value.toLowerCase());
          if (!sym) diags.push({ line, severity: 'error', message: `Variabile '${initToks[0].value}' non dichiarata` });
          else { sym.init = true; sym.used = true; }
        }
        if (hasAssignOpInTokens(condToks)) diags.push({ line, severity: 'error', message: "Usato '=' invece di '==' nella condizione del for" });
        checkExprTokens(condToks, line);
        checkForDirectionInfiniteLoop(tokensToText(initToks), tokensToText(condToks), tokensToText(stepToks), line, diags);
        const body = parseBlockOrSingle();
        stmtLines.push({ kind: 'for', line });
        loopLines.push({ kind: 'for', line });
        return { kind: 'for', line, body };
      }

      // SWITCH
      if (t.type === 'IDENT' && t.value === 'switch') {
        const line = next().line;
        const condToks = readBalanced('(', ')');
        checkExprTokens(condToks, line);
        const body = parseBlockOrSingle();
        return { kind: 'switch', line, body };
      }

      // CASE / DEFAULT labels
      if (t.type === 'IDENT' && (t.value === 'case' || t.value === 'default')) {
        next();
        while (peek().type !== 'EOF' && peek().value !== ':') next();
        if (peek().value === ':') next();
        return null;
      }

      // BREAK / CONTINUE / RETURN
      if (t.type === 'IDENT' && (t.value === 'break' || t.value === 'continue' || t.value === 'return')) {
        const kw = next().value;
        const { toks, semi, line } = readUntilSemiOrBrace();
        if (!semi) diags.push({ line, severity: 'error', message: "Manca ';' a fine istruzione" });
        if (kw === 'return' && toks.length) checkExprTokens(toks, line);
        return { kind: kw, line: t.line, hasBreakOrReturn: true };
      }

      // Expression / Call / Assignment statement
      const { toks, semi, line } = readUntilSemiOrBrace();
      if (!toks.length) return null;
      if (!semi) diags.push({ line, severity: 'error', message: "Manca ';' a fine istruzione" });

      const first = toks[0];
      const modVars = [];

      // scanf(...)
      if (first.type === 'IDENT' && first.value === 'scanf' && toks[1]?.value === '(') {
        const argToks = toks.slice(2, toks[toks.length - 1]?.value === ')' ? -1 : undefined);
        const args = splitToksByComma(argToks);
        const fmt = args[0]?.[0]?.type === 'STRING' ? args[0][0].value : '';
        const specs = fmt.match(/%[0-9.]*[dfcs]/g) || [];
        args.slice(1).forEach((arg, idx) => {
          const hasAmp = arg[0]?.value === '&';
          const cleanArg = hasAmp ? arg.slice(1) : arg;
          const baseTok = cleanArg[0];
          if (!baseTok || baseTok.type !== 'IDENT') return;
          const sym = declared.get(baseTok.value.toLowerCase());
          modVars.push(baseTok.value);
          if (!sym) {
            diags.push({ line, severity: 'error', message: `Variabile '${baseTok.value}' non dichiarata` });
          } else {
            sym.init = true;
            sym.used = true;
            if (!hasAmp && sym.type !== 'STRING') {
              diags.push({ line, severity: 'error', message: `Manca '&' davanti a '${tokensToText(cleanArg)}' in scanf` });
            }
            const sp = specs[idx] || '';
            if (sp.endsWith('d') && sym.type === 'FLOAT') {
              diags.push({ line, severity: 'error', message: `Usato '%d' in scanf per variabile float '${sym.name}' (usa '%f')` });
            } else if (sp.endsWith('f') && sym.type === 'INT') {
              diags.push({ line, severity: 'error', message: `Usato '%f' in scanf per variabile int '${sym.name}' (usa '%d')` });
            }
          }
          // Check array index variables
          if (cleanArg.length > 1) checkExprTokens(cleanArg.slice(1), line);
        });
        stmtLines.push({ kind: 'input', line });
        return { kind: 'input', line, modifiedVars: modVars };
      }

      // fgets(buf, size, stdin)
      if (first.type === 'IDENT' && first.value === 'fgets' && toks[1]?.value === '(') {
        const argToks = toks.slice(2, toks[toks.length - 1]?.value === ')' ? -1 : undefined);
        const args = splitToksByComma(argToks);
        const baseTok = args[0]?.[0];
        if (baseTok && baseTok.type === 'IDENT') {
          modVars.push(baseTok.value);
          const sym = declared.get(baseTok.value.toLowerCase());
          if (!sym) diags.push({ line, severity: 'error', message: `Variabile '${baseTok.value}' non dichiarata` });
          else { sym.init = true; sym.used = true; }
        }
        stmtLines.push({ kind: 'input', line });
        return { kind: 'input', line, modifiedVars: modVars };
      }

      // printf(...)
      if (first.type === 'IDENT' && first.value === 'printf' && toks[1]?.value === '(') {
        const argToks = toks.slice(2, toks[toks.length - 1]?.value === ')' ? -1 : undefined);
        const args = splitToksByComma(argToks);
        const fmt = args[0]?.[0]?.type === 'STRING' ? args[0][0].value : '';
        const specs = fmt.match(/%[0-9.]*[dfcs]/g) || [];
        args.slice(1).forEach((arg, idx) => {
          checkExprTokens(arg, line);
          if (arg.length === 1 && arg[0].type === 'IDENT') {
            const sym = declared.get(arg[0].value.toLowerCase());
            const sp = specs[idx] || '';
            if (sym) {
              if (sp.endsWith('d') && sym.type === 'FLOAT') {
                diags.push({ line, severity: 'warning', message: `Usato '%d' in printf per variabile float '${sym.name}' (usa '%f')` });
              } else if (sp.endsWith('f') && sym.type === 'INT') {
                diags.push({ line, severity: 'warning', message: `Usato '%f' in printf per variabile int '${sym.name}' (usa '%d')` });
              }
            }
          }
        });
        stmtLines.push({ kind: 'output', line });
        return { kind: 'output', line };
      }

      // Increment / Decrement
      if (toks.length >= 2 && ((first.type === 'IDENT' && (toks[1].value === '++' || toks[1].value === '--')) ||
          ((first.value === '++' || first.value === '--') && toks[1].type === 'IDENT'))) {
        const idTok = first.type === 'IDENT' ? first : toks[1];
        const sym = declared.get(idTok.value.toLowerCase());
        modVars.push(idTok.value);
        if (!sym) diags.push({ line, severity: 'error', message: `Variabile '${idTok.value}' non dichiarata` });
        else {
          if (!sym.init) diags.push({ line, severity: 'error', message: `Variabile '${idTok.value}' incrementata prima di essere inizializzata` });
          sym.used = true;
        }
        stmtLines.push({ kind: 'stmt', line });
        return { kind: 'stmt', line, modifiedVars: modVars };
      }

      // Assignment
      const eqIdx = toks.findIndex((tk) => tk.type === 'OP' && ['=', '+=', '-=', '*=', '/=', '%='].includes(tk.value));
      if (eqIdx > 0 && toks[0].type === 'IDENT') {
        const lhsBase = toks[0].value;
        const op = toks[eqIdx].value;
        const rhsToks = toks.slice(eqIdx + 1);
        const lhsSym = declared.get(lhsBase.toLowerCase());
        modVars.push(lhsBase);

        // Check RHS before marking LHS initialized
        checkExprTokens(rhsToks, line);
        if (eqIdx > 1) checkExprTokens(toks.slice(1, eqIdx), line);
        if (op !== '=' && lhsSym && !lhsSym.init && !lhsSym.isArray) {
          diags.push({ line, severity: 'error', message: `Variabile '${lhsBase}' usata prima di essere inizializzata` });
        }
        // Integer division warning into float
        if (lhsSym && lhsSym.type === 'FLOAT' && rhsToks.some((rt) => rt.value === '/') &&
            !rhsToks.some((rt) => rt.value === 'float' || rt.value === 'double' || (rt.type === 'NUMBER' && rt.value.includes('.')))) {
          const rhsIds = rhsToks.filter((rt) => rt.type === 'IDENT' && !C_KEYWORDS.has(rt.value));
          if (rhsIds.length > 0 && rhsIds.every((rt) => declared.get(rt.value.toLowerCase())?.type === 'INT')) {
            diags.push({ line, severity: 'warning', message: `Divisione tra interi assegnata a float '${lhsSym.name}' (usa (float))` });
          }
        }
        if (!lhsSym) diags.push({ line, severity: 'error', message: `Variabile '${lhsBase}' non dichiarata` });
        else { lhsSym.init = true; lhsSym.used = true; }
        stmtLines.push({ kind: 'stmt', line });
        return { kind: 'stmt', line, modifiedVars: modVars };
      }

      checkExprTokens(toks, line);
      stmtLines.push({ kind: 'stmt', line });
      return { kind: 'stmt', line };
    }

    function parseBlock() {
      if (peek().value !== '{') return [];
      next();
      const body = [];
      while (peek().type !== 'EOF' && peek().value !== '}') {
        const before = pos;
        const st = parseStmt();
        if (st) body.push(st);
        if (pos === before) next();
      }
      if (peek().value === '}') next();
      return body;
    }

    function parseBlockOrSingle() {
      if (peek().value === '{') return parseBlock();
      const st = parseStmt();
      return st ? [st] : [];
    }

    const ast = [];
    while (peek().type !== 'EOF') {
      const before = pos;
      const st = parseStmt();
      if (st) ast.push(st);
      if (pos === before) next();
    }

    if (!hasMain && source.trim().length > 0) {
      diags.push({ line: 1, severity: 'error', message: 'Manca la funzione int main()' });
    }
    for (const sym of declared.values()) {
      if (!sym.used && !sym.isConst && !sym.isParam) {
        diags.push({ line: sym.line, severity: 'warning', message: `Variabile '${sym.name}' dichiarata ma mai usata` });
      }
    }

    return { ast, declared, stmtLines, loopLines };
  }

  function tokenizePyLine(text, lineNo, diags) {
    const tokens = [];
    let i = 0;
    const len = text.length;
    while (i < len) {
      const ch = text[i];
      if (ch === ' ' || ch === '\t') { i++; continue; }
      if (ch === '#') break;
      if (ch === '"' || ch === "'") {
        const q = ch;
        let raw = q;
        i++;
        let closed = false;
        while (i < len) {
          if (text[i] === '\\' && i + 1 < len) { raw += text[i] + text[i + 1]; i += 2; continue; }
          raw += text[i];
          if (text[i] === q) { i++; closed = true; break; }
          i++;
        }
        if (!closed) diags.push({ line: lineNo, severity: 'error', message: `Stringa non chiusa (${q})` });
        tokens.push({ type: 'STRING', value: raw, line: lineNo });
        continue;
      }
      if (/[0-9]/.test(ch)) {
        let num = '';
        while (i < len && /[0-9.]/.test(text[i])) num += text[i++];
        tokens.push({ type: 'NUMBER', value: num, line: lineNo });
        continue;
      }
      if (/[A-Za-z_]/.test(ch)) {
        let id = '';
        while (i < len && /[A-Za-z0-9_]/.test(text[i])) id += text[i++];
        tokens.push({ type: 'IDENT', value: id, line: lineNo });
        continue;
      }
      const two = text.slice(i, i + 2);
      if (['==', '!=', '<=', '>=', '//', '**', '+=', '-=', '*=', '/=', '%='].includes(two)) {
        tokens.push({ type: 'OP', value: two, line: lineNo });
        i += 2;
        continue;
      }
      tokens.push({ type: '()[]{}:,.'.includes(ch) ? 'PUNC' : 'OP', value: ch, line: lineNo });
      i++;
    }
    return tokens;
  }

  function parsePyAST(source, diags) {
    const rawLines = source.split(/\r?\n/);
    const lines = [];
    const delimStack = [];
    const pairs = { '(': ')', '[': ']', '{': '}' };
    const closers = { ')': '(', ']': '[', '}': '{' };

    for (let i = 0; i < rawLines.length; i++) {
      const lineNo = i + 1;
      const raw = rawLines[i];
      const indent = (raw.match(/^([ \t]*)/) || ['', ''])[1].replace(/\t/g, '    ').length;
      const toks = tokenizePyLine(raw.trim(), lineNo, diags);
      for (const tk of toks) {
        if (pairs[tk.value]) delimStack.push({ ch: tk.value, line: lineNo });
        else if (closers[tk.value]) {
          if (!delimStack.length || delimStack[delimStack.length - 1].ch !== closers[tk.value]) {
            diags.push({ line: lineNo, severity: 'error', message: `Parentesi '${tk.value}' non bilanciata` });
          } else delimStack.pop();
        }
      }
      if (toks.length) lines.push({ indent, line: lineNo, toks, raw: raw.trim() });
    }
    if (delimStack.length) {
      const top = delimStack[delimStack.length - 1];
      diags.push({ line: top.line, severity: 'error', message: `'${top.ch}' aperta qui ma mai chiusa` });
    }

    const declared = new Map();
    const userFunctions = new Set();
    const stmtLines = [];
    const loopLines = [];
    let idx = 0;

    function checkPyExpr(toks, line) {
      for (let i = 0; i < toks.length; i++) {
        const t = toks[i];
        if (t.type === 'OP' && (t.value === '/' || t.value === '//' || t.value === '%')) {
          const rhs = toks[i + 1];
          if (rhs && rhs.type === 'NUMBER' && Number(rhs.value) === 0) {
            diags.push({ line, severity: 'error', message: 'Divisione per zero' });
          }
        }
        if (t.type === 'IDENT') {
          const id = t.value;
          if (toks[i - 1]?.value === '.') continue;
          if (toks[i + 1]?.value === '(') continue;
          if (PY_KEYWORDS.has(id) || userFunctions.has(id)) continue;
          if (!declared.has(id.toLowerCase())) {
            diags.push({ line, severity: 'error', message: `Variabile '${id}' usata prima di essere inizializzata` });
          } else {
            declared.get(id.toLowerCase()).used = true;
          }
        }
      }
    }

    function collectPyMods(nodes, outSet) {
      for (const n of nodes || []) {
        if (n.modifiedVars) n.modifiedVars.forEach((v) => outSet.add(v.toLowerCase()));
        if (n.hasBreakOrReturn) outSet.add('__BREAK__');
        collectPyMods(n.body, outSet);
        collectPyMods(n.thenBody, outSet);
        collectPyMods(n.elseBody, outSet);
      }
    }

    function parseIndented(minIndent) {
      const stmts = [];
      while (idx < lines.length && lines[idx].indent >= minIndent) {
        const cur = lines[idx++];
        const { toks, line, indent } = cur;
        const first = toks[0];
        const last = toks[toks.length - 1];

        if (first.type === 'IDENT' && (first.value === 'import' || first.value === 'from' || first.value === 'pass')) continue;

        if (first.type === 'IDENT' && first.value === 'def') {
          const fnName = toks[1]?.value || '';
          if (fnName) userFunctions.add(fnName);
          if (last.value !== ':') diags.push({ line, severity: 'error', message: "Manca ':' a fine definizione funzione" });
          // Register params
          const pOpen = toks.findIndex((t) => t.value === '(');
          const pClose = toks.findIndex((t) => t.value === ')');
          if (pOpen >= 0 && pClose > pOpen) {
            for (let k = pOpen + 1; k < pClose; k++) {
              if (toks[k].type === 'IDENT' && toks[k - 1]?.value !== ':') {
                declared.set(toks[k].value.toLowerCase(), { name: toks[k].value, type: 'INT', isArray: false, line, used: true, init: true });
              }
            }
          }
          const body = (idx < lines.length && lines[idx].indent > indent) ? parseIndented(lines[idx].indent) : [];
          stmts.push({ kind: 'func', name: fnName, line, body });
          continue;
        }

        if (first.type === 'IDENT' && (first.value === 'if' || first.value === 'elif' || first.value === 'while')) {
          if (last.value !== ':') diags.push({ line, severity: 'error', message: "Manca ':' a fine riga" });
          const condToks = toks.slice(1, last.value === ':' ? -1 : undefined);
          if (condToks.some((t) => t.type === 'OP' && t.value === '=')) {
            diags.push({ line, severity: 'error', message: "Usato '=' invece di '==' nella condizione" });
          }
          checkPyExpr(condToks, line);
          const body = (idx < lines.length && lines[idx].indent > indent) ? parseIndented(lines[idx].indent) : [];
          const kind = first.value === 'elif' ? 'if' : first.value;
          stmtLines.push({ kind, line });
          if (kind === 'while') {
            loopLines.push({ kind: 'while', line });
            const mods = new Set();
            collectPyMods(body, mods);
            if (!mods.has('__BREAK__')) {
              if (condToks.length === 1 && condToks[0].value === 'True') {
                diags.push({ line, severity: 'error', message: 'Loop infinito: while True senza break' });
              } else {
                const condVars = condToks.filter((ct) => ct.type === 'IDENT' && !PY_KEYWORDS.has(ct.value)).map((ct) => ct.value);
                if (condVars.length > 0 && !condVars.some((v) => mods.has(v.toLowerCase()))) {
                  diags.push({ line, severity: 'error', message: `Loop infinito: '${condVars.join("', '")}' non viene mai modificata nel ciclo` });
                }
              }
            }
          }
          stmts.push({ kind, line, body, thenBody: kind === 'if' ? body : undefined });
          continue;
        }

        if (first.type === 'IDENT' && first.value === 'else') {
          if (last.value !== ':') diags.push({ line, severity: 'error', message: "Manca ':' dopo else" });
          const body = (idx < lines.length && lines[idx].indent > indent) ? parseIndented(lines[idx].indent) : [];
          stmts.push({ kind: 'else', line, body });
          continue;
        }

        if (first.type === 'IDENT' && first.value === 'for') {
          if (last.value !== ':') diags.push({ line, severity: 'error', message: "Manca ':' a fine riga" });
          const inIdx = toks.findIndex((t) => t.type === 'IDENT' && t.value === 'in');
          if (toks[1]?.type === 'IDENT') {
            declared.set(toks[1].value.toLowerCase(), { name: toks[1].value, type: 'INT', isArray: false, line, used: true, init: true });
          }
          if (inIdx > 0) checkPyExpr(toks.slice(inIdx + 1, last.value === ':' ? -1 : undefined), line);
          const body = (idx < lines.length && lines[idx].indent > indent) ? parseIndented(lines[idx].indent) : [];
          stmtLines.push({ kind: 'for', line });
          loopLines.push({ kind: 'for', line });
          stmts.push({ kind: 'for', line, body });
          continue;
        }

        if (first.type === 'IDENT' && (first.value === 'break' || first.value === 'continue' || first.value === 'return')) {
          if (first.value === 'return' && toks.length > 1) checkPyExpr(toks.slice(1), line);
          stmts.push({ kind: first.value, line, hasBreakOrReturn: true });
          continue;
        }

        if (first.type === 'IDENT' && first.value === 'print') {
          checkPyExpr(toks.slice(1), line);
          stmtLines.push({ kind: 'output', line });
          stmts.push({ kind: 'output', line });
          continue;
        }

        // Assignment
        const eqIdx = toks.findIndex((tk) => tk.type === 'OP' && ['=', '+=', '-=', '*=', '/=', '%='].includes(tk.value));
        if (eqIdx > 0 && toks[0].type === 'IDENT') {
          const lhsBase = toks[0].value;
          const op = toks[eqIdx].value;
          const rhsToks = toks.slice(eqIdx + 1);
          const isInput = rhsToks.some((t) => t.type === 'IDENT' && t.value === 'input');
          if (!isInput) checkPyExpr(rhsToks, line);
          if (eqIdx > 1) checkPyExpr(toks.slice(1, eqIdx), line);
          if (op !== '=' && !declared.has(lhsBase.toLowerCase())) {
            diags.push({ line, severity: 'error', message: `Variabile '${lhsBase}' usata prima di essere inizializzata` });
          }
          if (!declared.has(lhsBase.toLowerCase())) {
            const isFloat = rhsToks.some((t) => t.value === 'float' || (t.type === 'NUMBER' && t.value.includes('.')));
            const isArr = rhsToks[0]?.value === '[';
            declared.set(lhsBase.toLowerCase(), { name: lhsBase, type: isFloat ? 'FLOAT' : 'INT', isArray: isArr, line, used: false, init: true });
          }
          stmtLines.push({ kind: isInput ? 'input' : 'stmt', line });
          stmts.push({ kind: isInput ? 'input' : 'stmt', line, modifiedVars: [lhsBase] });
          continue;
        }

        checkPyExpr(toks, line);
        stmtLines.push({ kind: 'stmt', line });
        stmts.push({ kind: 'stmt', line });
      }
      return stmts;
    }

    const ast = parseIndented(0);
    return { ast, declared, stmtLines, loopLines };
  }

  function checkForDirectionInfiniteLoop(initS, condS, stepS, lineNo, diags) {
    const condM = condS.trim().match(/^([A-Za-z_][A-Za-z0-9_]*)\s*(<=|<|>=|>)\s*(.+)$/);
    if (!condM) return;
    const v = condM[1];
    const op = condM[2];
    const st = stepS.replace(/\s+/g, '');
    if (!st) {
      diags.push({ line: lineNo, severity: 'error', message: 'Possibile loop infinito: passo mancante nel ciclo for' });
      return;
    }
    if (!new RegExp(`\\b${v}\\b`).test(stepS)) {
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

  // =========================================================================
  // 2. Smart Output Comparison (Ignores Decorative Labels like "Caso 1: 42")
  // =========================================================================
  function extractComparableValues(consoleLog) {
    const outs = consoleLog.filter((l) => l.kind === 'out').map((l) => String(l.text || ''));
    const vals = [];
    for (const rawLine of outs) {
      const line = rawLine.trim();
      if (!line) continue;
      // If line has decorative label prefix like "Caso 1: 42" or "Passo 2 = 15.5",
      // strip the decorative prefix before the last ':' / '=' when the right side contains a value!
      let target = line;
      const sepIdx = Math.max(line.lastIndexOf(':'), line.lastIndexOf('='));
      if (sepIdx > 0 && sepIdx < line.length - 1) {
        const afterSep = line.slice(sepIdx + 1).trim();
        if (afterSep && /^-?\d+(?:[.,]\d+)?(?:\s+-?\d+(?:[.,]\d+)?)*$/.test(afterSep)) {
          target = afterSep;
        }
      }
      const matches = target.match(/-?\d+(?:[.,]\d+)?/g);
      if (matches) {
        for (const m of matches) vals.push(Number(m.replace(',', '.')));
      } else {
        vals.push(target.toLowerCase());
      }
    }
    return vals;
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

  // =========================================================================
  // 3. Smart Type- & Condition-Aware Test Case Generator
  // =========================================================================
  function generateSmartTestCases(doc, ir, customCases) {
    if (Array.isArray(customCases) && customCases.length > 0) {
      return customCases.map((tc) => ({
        inputs: Array.isArray(tc.inputs) ? tc.inputs.map(String) : [],
        expected: Array.isArray(tc.expected) ? tc.expected : null,
        label: tc.label || '',
      }));
    }
    if (Array.isArray(doc?.testCases) && doc.testCases.length > 0) {
      return doc.testCases.map((tc) => ({
        inputs: Array.isArray(tc.inputs) ? tc.inputs.map(String) : [],
        expected: Array.isArray(tc.expected) ? tc.expected : null,
        label: tc.label || '',
      }));
    }

    // Inspect input types & condition constants in the flowchart
    const inputTypes = [];
    const condConstants = new Set();
    let hasStringInput = false;
    let hasFloatInput = false;
    let hasBoolInput = false;
    let hasSentinelZero = false;
    let hasSentinelNeg = false;

    function walkIR(stmts) {
      for (const s of stmts || []) {
        if (s.kind === 'input') {
          for (const tgt of s.targets || []) {
            const sym = ir.symMap.get(tgt.split('[')[0].trim().toLowerCase());
            const t = sym ? sym.type : 'INT';
            inputTypes.push(t);
            if (t === 'STRING' || t === 'CHAR') hasStringInput = true;
            if (t === 'FLOAT') hasFloatInput = true;
            if (t === 'BOOL') hasBoolInput = true;
          }
        }
        if (s.cond) {
          for (const m of String(s.cond).matchAll(/-?\d+(?:\.\d+)?/g)) {
            const n = Number(m[0]);
            if (n === 0) hasSentinelZero = true;
            if (n === -1) hasSentinelNeg = true;
            if (Math.abs(n) <= 100) condConstants.add(n);
          }
        }
        walkIR(s.thenBody);
        walkIR(s.elseBody);
        walkIR(s.body);
      }
    }
    walkIR(ir.body);

    const buildVec = (seedIdx) => {
      const vec = [];
      const intPools = [
        [3, 10, 20, 30, 5, 12, 7, 4, 9, 1],
        [4, -5, 17, 0, 27, -3, 11, 2, 8, 6],
        [1, 7, 3, 11, 2, 6, 4, 15, 0, -1],
        [2, 2, 1, 2, 3, 4, 5, 6, 0, -1],
        [5, 0, -1, 4, 9, 12, -2, 8, 3, 0],
      ];
      const floatPools = [
        [3, 2.5, 4.5, 1.5, 3.0, 0.5],
        [2, -1.5, 3.25, 0.0, 7.5, -2.5],
        [1, 0.0, 5.5, -3.5, 2.25, 1.0],
        [2, 1.5, 2.5, 3.5, 4.5, 0.0],
        [3, -0.5, 0.0, 10.25, 4.75, -1.0],
      ];
      const strPools = [
        ['Mario Rossi', 'Ciao', 'Test', 'Alfa', 'Beta'],
        ['Anna', 'Mondo', 'Flow', 'Uno', 'Due'],
        ['Luca', 'A', 'B', 'C', 'D'],
        ['Sara', 'OK', 'Fine', 'Stop', 'Via'],
        ['Alex', 'Zero', 'Uno', 'Due', 'Tre'],
      ];
      const ints = intPools[seedIdx % intPools.length];
      const flts = floatPools[seedIdx % floatPools.length];
      const strs = strPools[seedIdx % strPools.length];

      for (let k = 0; k < 16; k++) {
        const expectedType = inputTypes[k] || (hasStringInput && k === 0 ? 'STRING' : (hasFloatInput ? 'FLOAT' : (hasBoolInput ? 'BOOL' : 'INT')));
        if (expectedType === 'STRING') vec.push(strs[k % strs.length]);
        else if (expectedType === 'CHAR') vec.push(strs[k % strs.length][0] || 'A');
        else if (expectedType === 'BOOL') vec.push((k + seedIdx) % 2 === 0 ? 'true' : 'false');
        else if (expectedType === 'FLOAT') vec.push(String(flts[k % flts.length]));
        else vec.push(String(ints[k % ints.length]));
      }
      // Append sentinel terminator at the end so sentinel-driven while loops always terminate cleanly
      if (hasSentinelNeg) vec.push('-1', '-1');
      if (hasSentinelZero) vec.push('0', '0');
      return { inputs: vec, expected: null };
    };

    return [0, 1, 2, 3, 4].map(buildVec);
  }

  // =========================================================================
  // 4. Style/Structure Advisory Comparison (Warnings Only — Never Fails Valid Code!)
  // =========================================================================
  function kindLabel(k) {
    const map = { input: 'Input', output: 'Output', if: 'If', for: 'For', while: 'While', dowhile: 'Do-While', stmt: 'Assegnazione' };
    return map[k] || k;
  }

  function flattenControlSkeleton(stmts) {
    const out = [];
    for (const s of stmts || []) {
      if (s.kind === 'stmt' || s.kind === 'break' || s.kind === 'continue' || s.kind === 'return') continue;
      out.push({
        kind: s.kind,
        nodeId: s.nodeId || null,
        hasElse: s.kind === 'if' ? (s.elseBody && s.elseBody.length > 0) : false,
        thenBody: s.kind === 'if' ? flattenControlSkeleton(s.thenBody) : null,
        elseBody: s.kind === 'if' ? flattenControlSkeleton(s.elseBody) : null,
        body: (s.kind === 'for' || s.kind === 'while' || s.kind === 'dowhile') ? flattenControlSkeleton(s.body) : null,
      });
    }
    return out;
  }

  function compareStructureAdvisory(expected, actual, stmtLines, cursorRef, diags) {
    const maxLen = Math.max(expected.length, actual.length);
    for (let i = 0; i < maxLen; i++) {
      const exp = expected[i];
      const act = actual[i];
      const approxLine = (stmtLines[cursorRef.idx] && stmtLines[cursorRef.idx].line) || 1;
      if (act) cursorRef.idx++;
      if (!exp || !act) continue;
      if (exp.kind !== act.kind) {
        const isLoopEquiv = ['for', 'while', 'dowhile'].includes(exp.kind) && ['for', 'while', 'dowhile'].includes(act.kind);
        diags.push({
          line: approxLine,
          severity: 'warning',
          category: 'style',
          message: isLoopEquiv
            ? `Stile: il flowchart usa un ciclo ${kindLabel(exp.kind)}, nel codice hai usato ${kindLabel(act.kind)} (equivalente se i test passano)`
            : `Stile: struttura diversa dal flowchart (atteso ${kindLabel(exp.kind)}, trovato ${kindLabel(act.kind)})`,
          nodeId: exp.nodeId,
        });
        return;
      }
      if (exp.kind === 'if') {
        compareStructureAdvisory(exp.thenBody, act.thenBody, stmtLines, cursorRef, diags);
        if (exp.hasElse && act.hasElse) compareStructureAdvisory(exp.elseBody, act.elseBody, stmtLines, cursorRef, diags);
      } else if (exp.kind === 'for' || exp.kind === 'while' || exp.kind === 'dowhile') {
        compareStructureAdvisory(exp.body, act.body, stmtLines, cursorRef, diags);
      }
    }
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
    const diags = [];

    if (!source.trim()) {
      return { ok: false, diagnostics: [{ line: 1, severity: 'error', category: 'syntax', message: 'Scrivi il codice prima di controllare' }] };
    }

    // 1. Lexer + AST Syntax & Static Semantic Analysis
    const scan = lang === 'python'
      ? parsePyAST(source, diags)
      : parseCAST(source, diags);

    const hasSyntaxError = diags.some((d) => d.severity === 'error');

    // 2. Compile Flowchart IR for runtime equivalence & style advisories
    const flowCompiled = window.FlowCodegen ? window.FlowCodegen.compileToIR(doc) : { ok: false };
    if (!flowCompiled.ok) {
      if (diags.length === 0) {
        diags.push({ line: 1, severity: 'warning', category: 'style', message: 'Completa prima il flowchart per verificare la conformità' });
      }
      return { ok: !hasSyntaxError, diagnostics: dedupeAndSort(diags) };
    }

    const flowIR = flowCompiled.ir;

    // 2a. Variable Table advisory (missing variables are style warnings if runtime output passes)
    for (const sym of flowIR.symList) {
      const userSym = scan.declared.get(sym.name.toLowerCase());
      if (!userSym) {
        diags.push({
          line: 1,
          severity: 'warning',
          category: 'style',
          message: `Stile: variabile '${sym.name}' (${sym.type}) presente nel flowchart non trovata con lo stesso nome`,
          nodeId: sym.tableId || null,
        });
      } else if (lang === 'c' && userSym.type !== sym.type && !(sym.type === 'BOOL' && userSym.type === 'INT')) {
        diags.push({
          line: userSym.line,
          severity: 'warning',
          category: 'style',
          message: `Stile: variabile '${sym.name}' dichiarata come ${userSym.type} invece di ${sym.type} come nel flowchart`,
          nodeId: sym.tableId || null,
        });
      }
    }

    // 2b. Parse user code into IR and run smart + custom test cases
    if (!hasSyntaxError && window.FlowCodegen && window.FlowSimulator) {
      const parsedUser = window.FlowCodegen.importFromCode(source, lang, doc.title || 'Check');
      if (!parsedUser.ok) {
        diags.push({ line: 1, severity: 'error', category: 'syntax', message: parsedUser.error || 'Errore di sintassi nel codice' });
      } else {
        const userCompiled = window.FlowCodegen.compileToIR(parsedUser.doc);
        if (userCompiled.ok) {
          const expSkel = flattenControlSkeleton(flowIR.body);
          const actSkel = flattenControlSkeleton(userCompiled.ir.body);
          const ctrlLines = scan.stmtLines.filter((s) => s.kind !== 'stmt');
          compareStructureAdvisory(expSkel, actSkel, ctrlLines, { idx: 0 }, diags);

          const testCases = generateSmartTestCases(doc, flowIR, opts.testCases);
          let passed = 0;
          let totalRun = 0;
          for (const tc of testCases) {
            let expectedOuts = tc.expected;
            let usedInputs = tc.inputs;
            if (!expectedOuts) {
              const refRes = runVmTest(doc, tc.inputs, opts);
              if (!refRes.ok) continue;
              expectedOuts = refRes.outputs;
              usedInputs = refRes.usedInputs;
            } else {
              expectedOuts = extractComparableValues(expectedOuts.map((e) => ({ kind: 'out', text: String(e) })));
            }
            totalRun++;
            const usrRes = runVmTest(parsedUser.doc, tc.inputs, opts);
            if (usrRes.infiniteLoop) {
              const loopLine = (scan.loopLines[0] && scan.loopLines[0].line) || 1;
              diags.push({
                line: loopLine,
                severity: 'error',
                category: 'runtime',
                message: `Loop infinito durante l'esecuzione (input: ${usedInputs.join(', ')})`,
              });
              break;
            }
            if (!usrRes.ok) {
              diags.push({ line: 1, severity: 'error', category: 'runtime', message: `Errore in esecuzione: ${usrRes.error}` });
              break;
            }
            if (!valuesMatch(expectedOuts, usrRes.outputs)) {
              diags.push({
                line: (scan.stmtLines.find((s) => s.kind === 'output')?.line) || 1,
                severity: 'error',
                category: 'functional',
                message: `Output errato con input [${usedInputs.join(', ')}]: atteso [${expectedOuts.join(', ')}], ottenuto [${usrRes.outputs.join(', ')}]`,
              });
              break;
            }
            passed++;
          }
          const finalDiags = dedupeAndSort(diags);
          return {
            ok: !finalDiags.some((d) => d.severity === 'error'),
            diagnostics: finalDiags,
            errors: finalDiags.filter((d) => d.severity === 'error'),
            warnings: finalDiags.filter((d) => d.severity === 'warning'),
            testsPassed: passed,
            testsTotal: totalRun,
          };
        }
      }
    }

    const finalDiags = dedupeAndSort(diags);
    return {
      ok: !finalDiags.some((d) => d.severity === 'error'),
      diagnostics: finalDiags,
      errors: finalDiags.filter((d) => d.severity === 'error'),
      warnings: finalDiags.filter((d) => d.severity === 'warning'),
    };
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

  window.FlowChecker = {
    check,
    tokenizeC,
    parseCAST,
    parsePyAST,
    extractComparableValues,
    generateSmartTestCases,
  };
})();
