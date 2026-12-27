(() => {
  'use strict';

  const MAX_STEPS_GUARD = 25000;

  // --- Safe Expression Tokenizer ---
  function tokenize(src) {
    const tokens = [];
    let i = 0;
    const len = src.length;

    while (i < len) {
      const ch = src[i];
      if (/\s/.test(ch)) { i++; continue; }

      // String literal
      if (ch === '"') {
        let val = '';
        i++;
        while (i < len && src[i] !== '"') {
          if (src[i] === '\\' && i + 1 < len) {
            i++;
            const esc = src[i];
            if (esc === 'n') val += '\n';
            else if (esc === 't') val += '\t';
            else if (esc === 'r') val += '\r';
            else val += esc;
          } else {
            val += src[i];
          }
          i++;
        }
        if (i >= len) throw new Error('Stringa non chiusa con ".');
        i++; // closing quote
        tokens.push({ type: 'STRING', value: val });
        continue;
      }

      // Char literal
      if (ch === "'") {
        let val = '';
        i++;
        while (i < len && src[i] !== "'") {
          if (src[i] === '\\' && i + 1 < len) {
            i++;
            const esc = src[i];
            if (esc === 'n') val += '\n';
            else if (esc === 't') val += '\t';
            else val += esc;
          } else {
            val += src[i];
          }
          i++;
        }
        if (i >= len) throw new Error("Carattere non chiuso con '.");
        i++;
        tokens.push({ type: 'CHAR', value: val });
        continue;
      }

      // Number literal
      if (/[0-9]/.test(ch) || (ch === '.' && i + 1 < len && /[0-9]/.test(src[i + 1]))) {
        let numStr = '';
        let isFloat = false;
        if (ch === '0' && i + 1 < len && (src[i + 1] === 'x' || src[i + 1] === 'X')) {
          numStr += src[i] + src[i + 1];
          i += 2;
          while (i < len && /[0-9a-fA-F]/.test(src[i])) numStr += src[i++];
          tokens.push({ type: 'NUMBER', value: parseInt(numStr, 16), isFloat: false });
          continue;
        }
        while (i < len && /[0-9]/.test(src[i])) numStr += src[i++];
        if (i < len && src[i] === '.') {
          isFloat = true;
          numStr += src[i++];
          while (i < len && /[0-9]/.test(src[i])) numStr += src[i++];
        }
        if (i < len && (src[i] === 'e' || src[i] === 'E')) {
          const nxt = src[i + 1] || '';
          const aft = src[i + 2] || '';
          if (/[0-9]/.test(nxt) || ((nxt === '+' || nxt === '-') && /[0-9]/.test(aft))) {
            isFloat = true;
            numStr += src[i++];
            if (src[i] === '+' || src[i] === '-') numStr += src[i++];
            while (i < len && /[0-9]/.test(src[i])) numStr += src[i++];
          }
        }
        while (i < len && /[fFlLuU]/.test(src[i])) {
          if (src[i] === 'f' || src[i] === 'F') isFloat = true;
          i++;
        }
        tokens.push({ type: 'NUMBER', value: Number(numStr), isFloat });
        continue;
      }

      // Identifiers & keywords
      if (/[A-Za-z_]/.test(ch)) {
        let id = '';
        while (i < len && /[A-Za-z0-9_]/.test(src[i])) id += src[i++];
        const low = id.toLowerCase();
        if (low === 'true' || low === 'vero') tokens.push({ type: 'BOOL', value: true });
        else if (low === 'false' || low === 'falso') tokens.push({ type: 'BOOL', value: false });
        else if (low === 'and') tokens.push({ type: 'OP', value: '&&' });
        else if (low === 'or') tokens.push({ type: 'OP', value: '||' });
        else if (low === 'not') tokens.push({ type: 'OP', value: '!' });
        else if (low === 'mod') tokens.push({ type: 'OP', value: '%' });
        else tokens.push({ type: 'IDENT', value: id });
        continue;
      }

      // 2-char operators
      const two = src.slice(i, i + 2);
      if (['==', '!=', '<=', '>=', '&&', '||', '++', '--', '+=', '-=', '*=', '/=', '%=', '//'].includes(two)) {
        tokens.push({ type: 'OP', value: two });
        i += 2;
        continue;
      }

      // 1-char operators & punctuation
      if ('+-*/%<>!='.includes(ch)) {
        tokens.push({ type: 'OP', value: ch });
        i++;
        continue;
      }
      if ('()[],'.includes(ch)) {
        tokens.push({ type: 'PUNC', value: ch });
        i++;
        continue;
      }

      throw new Error(`Carattere imprevisto nell'espressione: "${ch}"`);
    }

    tokens.push({ type: 'EOF', value: '' });
    return tokens;
  }

  // --- Safe Recursive-Descent Expression Evaluator ---
  function evalExpression(exprStr, env, symMap) {
    const tokens = tokenize(exprStr);
    let pos = 0;

    function peek(offset = 0) {
      return tokens[Math.min(pos + offset, tokens.length - 1)];
    }

    function consume() {
      return tokens[pos++];
    }

    function expect(type, val = null) {
      const tok = peek();
      if (tok.type !== type || (val !== null && tok.value !== val)) {
        throw new Error(`Errore di sintassi vicino a "${tok.value || 'fine espressione'}" in "${exprStr}".`);
      }
      return consume();
    }

    function toNum(v) {
      if (typeof v === 'boolean') return v ? 1 : 0;
      if (typeof v === 'string' && v.length === 1) return v.charCodeAt(0);
      const n = Number(v);
      if (Number.isNaN(n)) throw new Error(`Valore non numerico "${v}" nell'espressione "${exprStr}".`);
      return n;
    }

    function parseOr() {
      let left = parseAnd();
      while (peek().type === 'OP' && peek().value === '||') {
        consume();
        const right = parseAnd();
        left = Boolean(left) || Boolean(right);
      }
      return left;
    }

    function parseAnd() {
      let left = parseEquality();
      while (peek().type === 'OP' && peek().value === '&&') {
        consume();
        const right = parseEquality();
        left = Boolean(left) && Boolean(right);
      }
      return left;
    }

    function parseEquality() {
      let left = parseRelational();
      while (peek().type === 'OP' && (peek().value === '==' || peek().value === '!=')) {
        const op = consume().value;
        const right = parseRelational();
        left = op === '==' ? (left === right) : (left !== right);
      }
      return left;
    }

    function parseRelational() {
      let left = parseAdditive();
      while (peek().type === 'OP' && ['<', '<=', '>', '>='].includes(peek().value)) {
        const op = consume().value;
        const right = parseAdditive();
        if (typeof left === 'string' && typeof right === 'string') {
          if (op === '<') left = left < right;
          else if (op === '<=') left = left <= right;
          else if (op === '>') left = left > right;
          else left = left >= right;
        } else {
          const a = toNum(left);
          const b = toNum(right);
          if (op === '<') left = a < b;
          else if (op === '<=') left = a <= b;
          else if (op === '>') left = a > b;
          else left = a >= b;
        }
      }
      return left;
    }

    function parseAdditive() {
      let left = parseMultiplicative();
      while (peek().type === 'OP' && (peek().value === '+' || peek().value === '-')) {
        const op = consume().value;
        const right = parseMultiplicative();
        if (op === '+' && (typeof left === 'string' || typeof right === 'string')) {
          left = String(left) + String(right);
        } else {
          left = op === '+' ? (toNum(left) + toNum(right)) : (toNum(left) - toNum(right));
        }
      }
      return left;
    }

    function parseMultiplicative() {
      let left = parseUnary();
      while (peek().type === 'OP' && ['*', '/', '//', '%'].includes(peek().value)) {
        const op = consume().value;
        const right = parseUnary();
        const a = toNum(left);
        const b = toNum(right);
        if ((op === '/' || op === '//' || op === '%') && b === 0) {
          throw new Error('Divisione per zero!');
        }
        if (op === '*') left = a * b;
        else if (op === '/') left = a / b;
        else if (op === '//') left = Math.trunc(a / b);
        else left = a % b;
      }
      return left;
    }

    function parseUnary() {
      const tok = peek();
      if (tok.type === 'OP' && tok.value === '-') {
        consume();
        return -toNum(parseUnary());
      }
      if (tok.type === 'OP' && tok.value === '+') {
        consume();
        return +toNum(parseUnary());
      }
      if (tok.type === 'OP' && tok.value === '!') {
        consume();
        return !Boolean(parseUnary());
      }
      // C-style casts: (float)x, (double)x, (int)x
      if (
        tok.type === 'PUNC' && tok.value === '(' &&
        peek(1).type === 'IDENT' &&
        ['float', 'double', 'int'].includes(peek(1).value.toLowerCase()) &&
        peek(2).type === 'PUNC' && peek(2).value === ')'
      ) {
        consume(); // '('
        const castType = consume().value.toLowerCase();
        consume(); // ')'
        const val = toNum(parseUnary());
        return castType === 'int' ? Math.trunc(val) : val;
      }
      return parsePrimary();
    }

    function callMathFunc(name, args) {
      const fn = name.toLowerCase();
      const nums = args.map(toNum);
      switch (fn) {
        case 'sqrt':
          if (nums[0] < 0) throw new Error('Radice quadrata di un numero negativo!');
          return Math.sqrt(nums[0]);
        case 'pow':   return Math.pow(nums[0], nums[1]);
        case 'abs':
        case 'fabs':  return Math.abs(nums[0]);
        case 'sin':   return Math.sin(nums[0]);
        case 'cos':   return Math.cos(nums[0]);
        case 'tan':   return Math.tan(nums[0]);
        case 'log':
          if (nums[0] <= 0) throw new Error('Logaritmo di un numero <= 0!');
          return Math.log(nums[0]);
        case 'exp':   return Math.exp(nums[0]);
        case 'floor': return Math.floor(nums[0]);
        case 'ceil':  return Math.ceil(nums[0]);
        case 'round': return Math.round(nums[0]);
        default:
          throw new Error(`Funzione non supportata: ${name}()`);
      }
    }

    function parsePrimary() {
      const tok = peek();
      if (tok.type === 'NUMBER' || tok.type === 'STRING' || tok.type === 'CHAR' || tok.type === 'BOOL') {
        consume();
        return tok.value;
      }
      if (tok.type === 'PUNC' && tok.value === '(') {
        consume();
        const v = parseOr();
        expect('PUNC', ')');
        return v;
      }
      if (tok.type === 'IDENT') {
        const name = consume().value;
        // Function call
        if (peek().type === 'PUNC' && peek().value === '(') {
          consume();
          const args = [];
          if (!(peek().type === 'PUNC' && peek().value === ')')) {
            args.push(parseOr());
            while (peek().type === 'PUNC' && peek().value === ',') {
              consume();
              args.push(parseOr());
            }
          }
          expect('PUNC', ')');
          return callMathFunc(name, args);
        }

        const sym = symMap.get(name.toLowerCase());
        const key = sym ? sym.name : name;
        if (!(key in env)) {
          throw new Error(`Variabile "${name}" non trovata in memoria.`);
        }

        // Array indexing
        if (peek().type === 'PUNC' && peek().value === '[') {
          consume();
          const idxRaw = parseOr();
          expect('PUNC', ']');
          const arr = env[key];
          if (!Array.isArray(arr)) {
            throw new Error(`"${key}" non è un vettore.`);
          }
          const idx = Math.trunc(toNum(idxRaw));
          if (idx < 0 || idx >= arr.length) {
            throw new Error(`Indice fuori dai limiti: ${key}[${idx}] (dimensione ${arr.length}).`);
          }
          return arr[idx];
        }

        return env[key];
      }

      throw new Error(`Espressione non valida vicino a "${tok.value || 'fine'}" in "${exprStr}".`);
    }

    const result = parseOr();
    if (peek().type !== 'EOF') {
      throw new Error(`Token inatteso "${peek().value}" in "${exprStr}".`);
    }
    return result;
  }

  function coerceToType(val, type) {
    switch (type) {
      case 'INT': {
        const n = Number(val);
        if (Number.isNaN(n)) throw new Error(`Valore "${val}" non valido per una variabile INT.`);
        return Math.trunc(n);
      }
      case 'FLOAT': {
        const n = Number(val);
        if (Number.isNaN(n)) throw new Error(`Valore "${val}" non valido per una variabile FLOAT.`);
        return n;
      }
      case 'BOOL':
        if (typeof val === 'string') {
          const s = val.trim().toLowerCase();
          if (['1', 'true', 'vero', 'si', 'sì', 'v', 'yes'].includes(s)) return true;
          if (['0', 'false', 'falso', 'no', 'f'].includes(s)) return false;
        }
        return Boolean(val);
      case 'CHAR': {
        const s = String(val);
        return s.length > 0 ? s[0] : '';
      }
      case 'STRING':
        return String(val);
      default:
        return val;
    }
  }

  function resolveTarget(targetStr, env, symMap) {
    const arrMatch = targetStr.trim().match(/^([A-Za-z_][A-Za-z0-9_]*)\s*\[\s*(.+)\s*\]$/);
    if (arrMatch) {
      const rawName = arrMatch[1];
      const sym = symMap.get(rawName.toLowerCase());
      const key = sym ? sym.name : rawName;
      if (sym && sym.isConst) throw new Error(`Impossibile modificare la costante "${key}".`);
      const arr = env[key];
      if (!Array.isArray(arr)) throw new Error(`"${key}" non è un vettore.`);
      const idx = Math.trunc(Number(evalExpression(arrMatch[2], env, symMap)));
      if (Number.isNaN(idx) || idx < 0 || idx >= arr.length) {
        throw new Error(`Indice fuori dai limiti: ${key}[${idx}] (dimensione ${arr.length}).`);
      }
      return {
        key,
        display: `${key}[${idx}]`,
        type: sym ? sym.type : 'INT',
        get: () => arr[idx],
        set: (v) => { arr[idx] = coerceToType(v, sym ? sym.type : 'INT'); },
      };
    }

    const rawName = targetStr.trim();
    const sym = symMap.get(rawName.toLowerCase());
    const key = sym ? sym.name : rawName;
    if (sym && sym.isConst) throw new Error(`Impossibile modificare la costante "${key}".`);
    if (!(key in env)) throw new Error(`Variabile "${rawName}" non dichiarata.`);
    return {
      key,
      display: key,
      type: sym ? sym.type : 'INT',
      get: () => env[key],
      set: (v) => { env[key] = coerceToType(v, sym ? sym.type : 'INT'); },
    };
  }

  function execStatement(rawStmt, env, symMap) {
    const s = rawStmt.trim();
    if (!s) return null;

    // Increment / Decrement
    let m = s.match(/^([A-Za-z_][A-Za-z0-9_]*(?:\s*\[[^\]]+\])*)\s*\+\+$/);
    if (!m) m = s.match(/^\+\+\s*([A-Za-z_][A-Za-z0-9_]*(?:\s*\[[^\]]+\])*)$/);
    if (m) {
      const t = resolveTarget(m[1], env, symMap);
      t.set(Number(t.get()) + 1);
      return t.key;
    }

    m = s.match(/^([A-Za-z_][A-Za-z0-9_]*(?:\s*\[[^\]]+\])*)\s*--$/);
    if (!m) m = s.match(/^--\s*([A-Za-z_][A-Za-z0-9_]*(?:\s*\[[^\]]+\])*)$/);
    if (m) {
      const t = resolveTarget(m[1], env, symMap);
      t.set(Number(t.get()) - 1);
      return t.key;
    }

    // Assignment (=, +=, -=, *=, /=, %=)
    const assignMatch = s.match(/^([A-Za-z_][A-Za-z0-9_]*(?:\s*\[[^\]]+\])*)\s*([+\-*/%]?=)\s*(.+)$/);
    if (assignMatch) {
      const t = resolveTarget(assignMatch[1], env, symMap);
      const op = assignMatch[2];
      const rhsVal = evalExpression(assignMatch[3], env, symMap);
      if (op === '=') {
        t.set(rhsVal);
      } else {
        const cur = Number(t.get());
        const r = Number(rhsVal);
        if (op === '+=') t.set(cur + r);
        else if (op === '-=') t.set(cur - r);
        else if (op === '*=') t.set(cur * r);
        else if (op === '/=') {
          if (r === 0) throw new Error('Divisione per zero!');
          t.set(cur / r);
        } else if (op === '%=') {
          if (r === 0) throw new Error('Modulo per zero!');
          t.set(cur % r);
        }
      }
      return t.key;
    }

    // Fallback: evaluate standalone expression
    evalExpression(s, env, symMap);
    return null;
  }

  // --- Compile IR into Flat Bytecode VM ---
  function compileIRToVM(ir) {
    const ops = [];

    function emitBlock(stmts) {
      for (const s of stmts) {
        if (s.kind === 'stmt') {
          ops.push({ op: 'STMT', raw: s.raw, nodeId: s.nodeId });
        } else if (s.kind === 'input') {
          for (const target of s.targets) {
            const base = target.split('[')[0].trim();
            const sym = ir.symMap.get(base.toLowerCase());
            ops.push({
              op: 'INPUT',
              target,
              varType: sym ? sym.type : 'INT',
              nodeId: s.nodeId,
            });
          }
        } else if (s.kind === 'output') {
          ops.push({ op: 'OUTPUT', items: s.items, nodeId: s.nodeId });
        } else if (s.kind === 'if') {
          const brIdx = ops.length;
          ops.push({ op: 'BRANCH', cond: s.cond, truePc: -1, falsePc: -1, nodeId: s.nodeId });
          ops[brIdx].truePc = ops.length;
          emitBlock(s.thenBody);
          if (s.elseBody && s.elseBody.length > 0) {
            const jmpIdx = ops.length;
            ops.push({ op: 'JUMP', targetPc: -1 });
            ops[brIdx].falsePc = ops.length;
            emitBlock(s.elseBody);
            ops[jmpIdx].targetPc = ops.length;
          } else {
            ops[brIdx].falsePc = ops.length;
          }
        } else if (s.kind === 'while') {
          const condPc = ops.length;
          ops.push({ op: 'BRANCH', cond: s.cond, truePc: -1, falsePc: -1, nodeId: s.nodeId });
          ops[condPc].truePc = ops.length;
          emitBlock(s.body);
          ops.push({ op: 'JUMP', targetPc: condPc });
          ops[condPc].falsePc = ops.length;
        } else if (s.kind === 'dowhile') {
          const bodyPc = ops.length;
          emitBlock(s.body);
          const brIdx = ops.length;
          ops.push({ op: 'BRANCH', cond: s.cond, truePc: bodyPc, falsePc: brIdx + 1, nodeId: s.nodeId });
        } else if (s.kind === 'for') {
          ops.push({ op: 'STMT', raw: s.init, nodeId: s.nodeId, phase: 'init' });
          const condPc = ops.length;
          ops.push({ op: 'BRANCH', cond: s.cond, truePc: -1, falsePc: -1, nodeId: s.nodeId, phase: 'cond' });
          ops[condPc].truePc = ops.length;
          emitBlock(s.body);
          ops.push({ op: 'STMT', raw: s.step, nodeId: s.nodeId, phase: 'step' });
          ops.push({ op: 'JUMP', targetPc: condPc });
          ops[condPc].falsePc = ops.length;
        }
      }
    }

    ops.push({ op: 'START', nodeId: ir.startNodeId });
    emitBlock(ir.body);
    ops.push({ op: 'END', nodeId: (ir.endNodeIds && ir.endNodeIds[0]) || null });
    return ops;
  }

  // --- Simulator Session Instance ---
  function createSession(doc, opts = {}) {
    if (!window.FlowCodegen) {
      return { ok: false, error: 'Modulo FlowCodegen non caricato.', nodeId: null };
    }
    const compiled = window.FlowCodegen.compileToIR(doc);
    if (!compiled.ok) return compiled;

    const ir = compiled.ir;
    const ops = compileIRToVM(ir);
    const decimalSeparator = opts.decimalSeparator || '.';

    // Initialize memory environment
    const env = {};
    const initialized = new Set();
    try {
      for (const s of ir.symList) {
        if (s.isConst && s.constVal !== null) {
          env[s.name] = coerceToType(evalExpression(s.constVal, env, ir.symMap), s.type);
          initialized.add(s.name);
        } else if (s.isArray) {
          const sizeVal = Math.trunc(Number(evalExpression(s.size, env, ir.symMap)));
          if (Number.isNaN(sizeVal) || sizeVal <= 0 || sizeVal > 10000) {
            return { ok: false, error: `Dimensione vettore non valida per "${s.name}[${s.size}]".`, nodeId: null };
          }
          const defVal = s.type === 'BOOL' ? false : (s.type === 'CHAR' || s.type === 'STRING' ? '' : 0);
          env[s.name] = new Array(sizeVal).fill(defVal);
        } else {
          env[s.name] = s.type === 'BOOL' ? false : (s.type === 'CHAR' || s.type === 'STRING' ? '' : 0);
        }
      }
    } catch (err) {
      return { ok: false, error: err.message || String(err), nodeId: null };
    }

    let pc = 0;
    let stepsExecuted = 0;
    let status = 'ready'; // 'ready' | 'running' | 'waiting-input' | 'finished' | 'error'
    let pendingInput = null;
    let lastNodeId = ir.startNodeId;
    let lastChangedVar = null;
    let lastBranchResult = null; // { nodeId, result: true|false }
    let errorMsg = null;
    const consoleLog = []; // [{ kind: 'out'|'in'|'sys'|'err', text }]

    function formatValue(val, type) {
      if (typeof val === 'boolean') return val ? 'true' : 'false';
      if (typeof val === 'number') {
        const str = Number.isInteger(val) ? String(val) : String(Number(val.toFixed(6)));
        return decimalSeparator === ',' ? str.replace('.', ',') : str;
      }
      return String(val);
    }

    function skipJumps() {
      let guard = 0;
      while (pc < ops.length && ops[pc].op === 'JUMP' && guard++ < 100) {
        pc = ops[pc].targetPc;
      }
    }

    function getState() {
      const watch = ir.symList.map((s) => ({
        name: s.name,
        type: s.type,
        isArray: s.isArray,
        isConst: s.isConst,
        value: Array.isArray(env[s.name])
          ? `[${env[s.name].map((v) => formatValue(v, s.type)).join(', ')}]`
          : formatValue(env[s.name], s.type),
        changed: lastChangedVar === s.name,
        initialized: initialized.has(s.name),
      }));
      return {
        status,
        pc,
        stepsExecuted,
        currentNodeId: (pc < ops.length && ops[pc].nodeId) ? ops[pc].nodeId : lastNodeId,
        lastNodeId,
        lastChangedVar,
        lastBranchResult,
        pendingInput,
        errorMsg,
        consoleLog: consoleLog.slice(),
        watch,
      };
    }

    function step() {
      if (status === 'finished' || status === 'error') return getState();
      if (status === 'waiting-input') return getState();

      skipJumps();
      if (pc >= ops.length) {
        status = 'finished';
        return getState();
      }

      if (++stepsExecuted > MAX_STEPS_GUARD) {
        status = 'error';
        errorMsg = `Superato il limite di ${MAX_STEPS_GUARD} passi: probabile ciclo infinito!`;
        consoleLog.push({ kind: 'err', text: errorMsg });
        return getState();
      }

      const inst = ops[pc];
      lastNodeId = inst.nodeId || lastNodeId;
      lastChangedVar = null;
      lastBranchResult = null;

      try {
        if (inst.op === 'START') {
          status = 'running';
          consoleLog.push({ kind: 'sys', text: '▶ Avvio esecuzione...' });
          pc++;
          skipJumps();
          return getState();
        }

        if (inst.op === 'END') {
          status = 'finished';
          consoleLog.push({ kind: 'sys', text: '■ Esecuzione terminata.' });
          pc++;
          return getState();
        }

        if (inst.op === 'STMT') {
          status = 'running';
          const changed = execStatement(inst.raw, env, ir.symMap);
          if (changed) {
            initialized.add(changed);
            lastChangedVar = changed;
          }
          pc++;
          skipJumps();
          return getState();
        }

        if (inst.op === 'BRANCH') {
          status = 'running';
          const res = Boolean(evalExpression(inst.cond, env, ir.symMap));
          lastBranchResult = { nodeId: inst.nodeId, result: res, cond: inst.cond };
          pc = res ? inst.truePc : inst.falsePc;
          skipJumps();
          return getState();
        }

        if (inst.op === 'OUTPUT') {
          status = 'running';
          const parts = inst.items.map((it) => {
            const v = evalExpression(it.expr, env, ir.symMap);
            return formatValue(v, it.type);
          });
          consoleLog.push({ kind: 'out', text: parts.join(' ') });
          pc++;
          skipJumps();
          return getState();
        }

        if (inst.op === 'INPUT') {
          const targetObj = resolveTarget(inst.target, env, ir.symMap);
          status = 'waiting-input';
          pendingInput = {
            target: targetObj.display,
            rawTarget: inst.target,
            varType: targetObj.type,
            nodeId: inst.nodeId,
          };
          return getState();
        }
      } catch (err) {
        status = 'error';
        errorMsg = err.message || String(err);
        consoleLog.push({ kind: 'err', text: `Errore: ${errorMsg}` });
        return getState();
      }

      return getState();
    }

    function submitInput(rawValue) {
      if (status !== 'waiting-input' || !pendingInput) return getState();
      const str = String(rawValue ?? '').trim();
      const targetInfo = pendingInput;

      try {
        const targetObj = resolveTarget(targetInfo.rawTarget, env, ir.symMap);
        let parsed = str;
        if (targetObj.type === 'INT') {
          const norm = str.replace(',', '.');
          if (norm === '' || Number.isNaN(Number(norm))) {
            throw new Error(`Inserisci un numero intero valido per "${targetObj.display}".`);
          }
          parsed = Math.trunc(Number(norm));
        } else if (targetObj.type === 'FLOAT') {
          const norm = str.replace(',', '.');
          if (norm === '' || Number.isNaN(Number(norm))) {
            throw new Error(`Inserisci un numero decimale valido per "${targetObj.display}".`);
          }
          parsed = Number(norm);
        } else if (targetObj.type === 'BOOL') {
          parsed = coerceToType(str, 'BOOL');
        } else if (targetObj.type === 'CHAR') {
          parsed = str.length > 0 ? str[0] : ' ';
        }
        targetObj.set(parsed);
        initialized.add(targetObj.key);
        lastChangedVar = targetObj.key;
        consoleLog.push({ kind: 'in', text: `${targetObj.display} ← ${formatValue(parsed, targetObj.type)}` });
        pendingInput = null;
        status = 'running';
        pc++;
        skipJumps();
        return getState();
      } catch (err) {
        return { ...getState(), inputError: err.message || String(err) };
      }
    }

    return {
      ok: true,
      ir,
      ops,
      step,
      submitInput,
      getState,
    };
  }

  window.FlowSimulator = {
    createSession,
    evalExpression,
  };
})();
