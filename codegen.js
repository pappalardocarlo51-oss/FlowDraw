(() => {
  'use strict';

  const FLOW_TYPES = new Set([
    'oval', 'rect', 'input', 'output', 'diamond', 'for', 'while_block', 'dowhile_block',
    'call', 'connector', 'parallelogram', 'rounded', 'junction',
    'hexagon', 'circle', 'triangle', 'cylinder',
  ]);

  const KEYWORDS = new Set([
    'and', 'or', 'not', 'true', 'false', 'vero', 'falso', 'mod', 'div',
    'int', 'float', 'double', 'char', 'bool', 'void', 'return',
    'long', 'short', 'unsigned', 'signed', 'const', 'static', 'volatile', 'struct', 'sizeof',
    'size_t', 'ptrdiff_t', 'time_t', 'clock_t', 'intmax_t', 'uintmax_t', 'imaxdiv_t', 'div_t', 'fpos_t', 'sig_atomic_t', 'file',
    'list', 'dict', 'set', 'tuple', 'str', 'lambda', 'in', 'for', 'if', 'else', 'while', 'def', 'let', 'var',
    'switch', 'case', 'default', 'break', 'continue',
    'null', 'nullptr', 'none', 'm_pi', 'pi', 'm_e', 'rand_max', 'int_max', 'int_min', 'eof',
    'exit_success', 'exit_failure', 'clocks_per_sec', 'math', 'random', 'std', 'errno', 'stdout', 'stdin', 'stderr',
  ]);

  const MATH_FUNCS = new Set([
    'sqrt', 'cbrt', 'pow', 'abs', 'fabs', 'fabsf', 'fabsl', 'labs', 'llabs', 'imaxabs',
    'sin', 'cos', 'tan', 'asin', 'acos', 'atan', 'atan2', 'sinh', 'cosh', 'tanh', 'asinh', 'acosh', 'atanh',
    'exp', 'exp2', 'expm1', 'log', 'log10', 'log2', 'log1p',
    'floor', 'ceil', 'round', 'lround', 'llround', 'trunc', 'nearbyint', 'rint',
    'fmod', 'remainder', 'fma', 'fmax', 'fmin', 'max', 'min', 'fdim', 'hypot', 'copysign', 'ldexp', 'scalbn',
    'isnan', 'isinf', 'isfinite', 'signbit', 'gcd', 'lcm', 'factorial', 'degrees', 'radians', 'clamp',
  ]);

  const STDLIB_FUNCS = new Set([
    'rand', 'srand', 'random', 'randint', 'uniform', 'sample', 'choice', 'shuffle',
    'atoi', 'atol', 'atoll', 'atof', 'strtol', 'strtoll', 'strtoul', 'strtoull', 'strtof', 'strtod', 'strtold', 'strtoimax', 'strtoumax',
    'parseint', 'parsefloat', 'int', 'float', 'str', 'bool', 'bin', 'hex', 'oct', 'list', 'dict', 'set', 'tuple',
    'div', 'ldiv', 'lldiv', 'imaxdiv', 'divmod', 'exit', '_exit', 'quick_exit', 'abort', 'atexit', 'at_quick_exit',
    'malloc', 'calloc', 'realloc', 'free', 'aligned_alloc', 'qsort', 'bsearch', 'sizeof',
    'system', 'getenv', 'assert', 'static_assert', 'setlocale', 'localeconv',
    'signal', 'raise', 'setjmp', 'longjmp',
    'sum', 'any', 'all', 'len', 'chr', 'ord', 'sorted', 'reversed', 'isinstance', 'type', 'range', 'enumerate', 'zip',
  ]);

  const TIME_FUNCS = new Set([
    'time', 'clock', 'difftime', 'mktime', 'ctime', 'asctime', 'localtime', 'gmtime', 'strftime', 'timespec_get',
  ]);

  const STRING_FUNCS = new Set([
    'strlen', 'strcmp', 'strncmp', 'strcasecmp', 'strcoll', 'strxfrm', 'strcpy', 'strncpy', 'strcat', 'strncat',
    'strchr', 'strrchr', 'strstr', 'strspn', 'strcspn', 'strpbrk', 'strtok', 'strerror',
    'memcpy', 'memmove', 'memset', 'memcmp', 'memchr',
    'upper', 'lower', 'strip', 'trim', 'replace', 'replaceall', 'startswith', 'endswith', 'substring', 'slice', 'find', 'indexof', 'repeat', 'padstart', 'padend', 'split', 'join',
  ]);

  const CTYPE_FUNCS = new Set([
    'isalnum', 'isalpha', 'isblank', 'iscntrl', 'isdigit', 'isgraph', 'islower', 'isprint',
    'ispunct', 'isspace', 'isupper', 'isxdigit', 'toupper', 'tolower',
  ]);

  const STDIO_FUNCS = new Set([
    'printf', 'fprintf', 'sprintf', 'snprintf', 'vprintf', 'vfprintf', 'vsprintf', 'vsnprintf',
    'scanf', 'fscanf', 'sscanf', 'puts', 'fputs', 'gets', 'fgets', 'putchar', 'fputc', 'putc', 'getchar', 'fgetc', 'getc', 'ungetc',
    'fopen', 'freopen', 'fclose', 'fflush', 'setbuf', 'setvbuf', 'fread', 'fwrite', 'fseek', 'ftell', 'rewind', 'fgetpos', 'fsetpos', 'feof', 'ferror', 'clearerr', 'perror', 'remove', 'rename', 'tmpfile', 'tmpnam',
  ]);

  const ALL_STD_FUNCS = new Set([
    ...MATH_FUNCS, ...STDLIB_FUNCS, ...TIME_FUNCS, ...STRING_FUNCS, ...CTYPE_FUNCS, ...STDIO_FUNCS,
  ]);

  const VIRTUAL_END = '__VIRTUAL_END__';

  function makeError(message, nodeId = null) {
    return { ok: false, error: message, nodeId };
  }

  function createEmitter() {
    const lines = [];
    const lineMap = [];
    return {
      push(text, nodeId = null) {
        lines.push(text);
        lineMap.push(nodeId);
      },
      finish() {
        return { code: lines.join('\n'), lineMap };
      },
    };
  }

  // --- Variable Table Parser ---
  function parseVarTables(nodes) {
    const tables = nodes.filter((n) => n.type === 'vartable');
    const symMap = new Map();
    const symList = [];

    for (const tbl of tables) {
      const rows = Array.isArray(tbl.rows) ? tbl.rows : [];
      for (const row of rows) {
        const rawNome = (row.nome || '').trim();
        if (!rawNome) continue;
        const rawTipo = (row.tipo || 'INT').trim().toUpperCase();
        const rawVC = (row.vc || 'V').trim().toUpperCase();
        const rawIOL = (row.iol || 'L').trim().toUpperCase();

        const parts = splitTopLevelCommas(rawNome);
        for (const part of parts) {
          let name = part;
          let isArray = false;
          let size = null;
          let dims = [];
          let isConst = rawVC === 'C';
          let constVal = null;

          const matMatch = part.match(/^([A-Za-z_][A-Za-z0-9_]*)\s*\[\s*([^\]]+)\s*\]\s*\[\s*([^\]]+)\s*\]$/);
          const arrMatch = part.match(/^([A-Za-z_][A-Za-z0-9_]*)\s*\[\s*([^\]]+)\s*\]$/);
          const constMatch = part.match(/^([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.+)$/);

          if (matMatch) {
            name = matMatch[1];
            isArray = true;
            dims = [matMatch[2].trim(), matMatch[3].trim()];
            size = `${dims[0]}][${dims[1]}`;
          } else if (arrMatch) {
            name = arrMatch[1];
            isArray = true;
            dims = [arrMatch[2].trim()];
            size = dims[0];
          } else if (constMatch) {
            name = constMatch[1];
            isConst = true;
            constVal = constMatch[2].trim();
          } else if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(part)) {
            return makeError(`Nome variabile non valido nella tabella variabili: "${part}".`, tbl.id);
          }

          // Super-tolerant type normalization (case-insensitive, abbreviations, C/Python/Italian aliases)
          const tLow = rawTipo.toLowerCase().replace(/\s+/g, ' ').trim();
          let normType = null;
          if (/^(fl|f$|doub|dbl|dec|real|long\s+double|num)/.test(tLow)) normType = 'FLOAT';
          else if (/^(str|testo|text|char\s*\*|char\s*\[|s$)/.test(tLow)) normType = 'STRING';
          else if (/^(ch|car|c$)/.test(tLow)) normType = 'CHAR';
          else if (/^(bo|log|b$)/.test(tLow)) normType = 'BOOL';
          else if (/^(in|long|short|uint|size_t|i$|nat|signed|unsigned)/.test(tLow)) normType = 'INT';
          if (!normType) {
            return makeError(`Tipo non riconosciuto "${row.tipo}" per "${name}" (usa INT, FLOAT, DOUBLE, CHAR, BOOL o STRING).`, tbl.id);
          }

          const key = name.toLowerCase();
          if (!symMap.has(key)) {
            const sym = { name, type: normType, isArray, size, dims, isConst, constVal, iol: rawIOL, tableId: tbl.id };
            symMap.set(key, sym);
            symList.push(sym);
          }
        }
      }
    }

    return { ok: true, symMap, symList, hasTable: tables.length > 0 };
  }

  // Normalize didactic operators (←, :=, <>, ≠, ≤, ≥, ×, ÷) outside string/char literals
  function preprocessExprOperators(expr) {
    let out = '';
    let i = 0;
    const len = expr.length;
    while (i < len) {
      const ch = expr[i];
      if (ch === '"' || ch === "'") {
        const quote = ch;
        out += ch;
        i++;
        while (i < len) {
          out += expr[i];
          if (expr[i] === '\\' && i + 1 < len) {
            i++;
            out += expr[i];
          } else if (expr[i] === quote) {
            i++;
            break;
          }
          i++;
        }
        continue;
      }
      if (ch === '←') { out += '='; i++; continue; }
      if (ch === ':' && expr[i + 1] === '=') { out += '='; i += 2; continue; }
      if (ch === '<' && expr[i + 1] === '>') { out += '!='; i += 2; continue; }
      if (ch === '≠') { out += '!='; i++; continue; }
      if (ch === '≤') { out += '<='; i++; continue; }
      if (ch === '≥') { out += '>='; i++; continue; }
      if (ch === '×') { out += '*'; i++; continue; }
      if (ch === '÷') { out += '/'; i++; continue; }
      out += ch;
      i++;
    }
    return out;
  }

  function hasAssignmentInCondition(expr) {
    let i = 0;
    const len = expr.length;
    while (i < len) {
      const ch = expr[i];
      if (ch === '"' || ch === "'") {
        const quote = ch;
        i++;
        while (i < len) {
          if (expr[i] === '\\' && i + 1 < len) { i += 2; continue; }
          if (expr[i] === quote) { i++; break; }
          i++;
        }
        continue;
      }
      if (ch === '=') {
        const prev = i > 0 ? expr[i - 1] : '';
        const next = i + 1 < len ? expr[i + 1] : '';
        if (next === '=') { i += 2; continue; }
        if (prev !== '!' && prev !== '<' && prev !== '>') return true;
      }
      i++;
    }
    return false;
  }

  function normalizeAndCheckExpr(rawExpr, symMap, hasTable, nodeId, features) {
    const expr = preprocessExprOperators(rawExpr);
    let out = '';
    let i = 0;
    const len = expr.length;

    while (i < len) {
      const ch = expr[i];
      if (ch === '"' || ch === "'") {
        const quote = ch;
        let lit = ch;
        i++;
        while (i < len) {
          lit += expr[i];
          if (expr[i] === '\\' && i + 1 < len) {
            i++;
            lit += expr[i];
          } else if (expr[i] === quote) {
            i++;
            break;
          }
          i++;
        }
        out += lit;
        continue;
      }

      if (/[0-9]/.test(ch) || (ch === '.' && i + 1 < len && /[0-9]/.test(expr[i + 1]))) {
        let num = '';
        if (ch === '0' && i + 1 < len && (expr[i + 1] === 'x' || expr[i + 1] === 'X')) {
          num += expr[i] + expr[i + 1];
          i += 2;
          while (i < len && /[0-9a-fA-F]/.test(expr[i])) num += expr[i++];
        } else {
          while (i < len && /[0-9]/.test(expr[i])) num += expr[i++];
          if (i < len && expr[i] === '.') {
            num += expr[i++];
            while (i < len && /[0-9]/.test(expr[i])) num += expr[i++];
          }
          if (i < len && (expr[i] === 'e' || expr[i] === 'E')) {
            const nextCh = expr[i + 1] || '';
            const afterSign = expr[i + 2] || '';
            if (/[0-9]/.test(nextCh) || ((nextCh === '+' || nextCh === '-') && /[0-9]/.test(afterSign))) {
              num += expr[i++];
              if (expr[i] === '+' || expr[i] === '-') num += expr[i++];
              while (i < len && /[0-9]/.test(expr[i])) num += expr[i++];
            }
          }
          while (i < len && /[fFlLuU]/.test(expr[i])) num += expr[i++];
        }
        out += num;
        continue;
      }

      if (/[A-Za-z_]/.test(ch)) {
        const startPos = i;
        let ident = '';
        while (i < len && /[A-Za-z0-9_]/.test(expr[i])) ident += expr[i++];
        const low = ident.toLowerCase();

        // Check preceding char (member access .prop or ->prop) and following char (call fn(...) or namespace mod.)
        const prevTrim = out.trimEnd();
        const isMember = prevTrim.endsWith('.') || prevTrim.endsWith('->');
        let look = i;
        while (look < len && /\s/.test(expr[look])) look++;
        const isCall = look < len && expr[look] === '(';
        const isNamespace = look < len && (expr[look] === '.' || (expr[look] === ':' && expr[look + 1] === ':'));
        const isMacroConst = /^_?[A-Z][A-Z0-9_]+$/.test(ident) && !symMap.has(low);

        if (isCall && ALL_STD_FUNCS.has(low)) {
          if (features) {
            if (STDLIB_FUNCS.has(low) || low === 'abs' || low === 'labs' || low === 'llabs') features.usesStdlib = true;
            if (TIME_FUNCS.has(low)) features.usesTime = true;
            if (STRING_FUNCS.has(low)) features.usesString = true;
            if (CTYPE_FUNCS.has(low)) features.usesCtype = true;
            if (MATH_FUNCS.has(low) && low !== 'abs' && low !== 'labs' && low !== 'llabs') features.usesMath = true;
          }
          out += ident;
        } else if (isCall || isMember || isNamespace || isMacroConst) {
          out += ident;
        } else if (KEYWORDS.has(low)) {
          if (low === 'vero') {
            if (features) features.usesBool = true;
            out += 'true';
          } else if (low === 'falso') {
            if (features) features.usesBool = true;
            out += 'false';
          } else if (low === 'mod') {
            out += '%';
          } else if (low === 'div') {
            out += '/';
          } else if (low === 'null' || low === 'nullptr' || low === 'none') {
            out += 'NULL';
          } else {
            if (features && (low === 'true' || low === 'false' || low === 'bool')) features.usesBool = true;
            if (features && (low === 'rand_max')) features.usesStdlib = true;
            if (features && (low === 'm_pi' || low === 'm_e')) features.usesMath = true;
            if (features && low === 'clocks_per_sec') features.usesTime = true;
            out += ident;
          }
        } else {
          const sym = symMap.get(low);
          if (!sym) {
            if (!hasTable) {
              return makeError(
                `Variabile "${ident}" non dichiarata. Aggiungi una "Tabella Variabili" dalla barra a sinistra e dichiara tutte le variabili usate.`,
                nodeId
              );
            }
            return makeError(`Variabile "${ident}" non dichiarata nella tabella variabili.`, nodeId);
          }
          out += sym.name;
        }
        continue;
      }

      out += ch;
      i++;
    }

    return { ok: true, expr: out };
  }

  function splitTopLevel(str, delimiters) {
    const items = [];
    let cur = '';
    let depth = 0;
    let quote = null;
    for (let i = 0; i < str.length; i++) {
      const ch = str[i];
      if (quote) {
        cur += ch;
        if (ch === '\\' && i + 1 < str.length) cur += str[++i];
        else if (ch === quote) quote = null;
      } else if (ch === '"' || ch === "'") {
        quote = ch;
        cur += ch;
      } else if (ch === '(' || ch === '[' || ch === '{') {
        depth++;
        cur += ch;
      } else if (ch === ')' || ch === ']' || ch === '}') {
        depth = Math.max(0, depth - 1);
        cur += ch;
      } else if (delimiters.includes(ch) && depth === 0) {
        if (cur.trim()) items.push(cur.trim());
        cur = '';
      } else {
        cur += ch;
      }
    }
    if (cur.trim()) items.push(cur.trim());
    return items;
  }

  const splitTopLevelCommas = (str) => splitTopLevel(str, ',');
  const splitTopLevelStatements = (str) => splitTopLevel(str, '\n;');

  function isValidInputTarget(expr) {
    return /^[A-Za-z_][A-Za-z0-9_]*(\s*\[[^\]]+\])*$/.test(expr.trim());
  }

  function inferExprType(expr, symMap) {
    const trimmed = expr.trim();
    if (/^".*"$/.test(trimmed)) return 'STRING';
    if (/^'.*'$/.test(trimmed)) return 'CHAR';
    if (/^(true|false)$/.test(trimmed)) return 'BOOL';
    const stripped = trimmed.replace(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'/g, '');
    if (/\b\d+\.\d+/.test(stripped) || /\b\d+[eE][+-]?\d+/.test(stripped)) return 'FLOAT';
    if (/\b(sqrt|pow|fabs|sin|cos|tan|log|exp|floor|ceil|round)\s*\(/.test(stripped)) return 'FLOAT';
    let foundType = 'INT';
    const idents = stripped.match(/[A-Za-z_][A-Za-z0-9_]*/g) || [];
    for (const id of idents) {
      const sym = symMap.get(id.toLowerCase());
      if (sym) {
        if (sym.type === 'FLOAT') return 'FLOAT';
        if (sym.type === 'STRING' && idents.length === 1) return 'STRING';
        if (sym.type === 'CHAR' && idents.length === 1) foundType = 'CHAR';
        if (sym.type === 'BOOL' && idents.length === 1) foundType = 'BOOL';
      }
    }
    return foundType;
  }

  function negateCondition(cond) {
    const c = cond.trim();
    return c ? `!(${c})` : c;
  }

  // --- Step 1: Compile Graph to Intermediate Representation (IR) ---
  function compileToIR(doc) {
    const nodes = Array.isArray(doc.nodes) ? doc.nodes : [];
    const edges = Array.isArray(doc.edges) ? doc.edges : [];

    const nodeMap = new Map();
    nodes.forEach((n) => nodeMap.set(n.id, n));

    const varRes = parseVarTables(nodes);
    if (!varRes.ok) return varRes;
    const { symMap, symList, hasTable } = varRes;
    const features = {
      usesMath: false,
      usesStdlib: false,
      usesTime: false,
      usesString: false,
      usesCtype: false,
      usesBool: symList.some((s) => s.type === 'BOOL'),
    };

    const outEdges = new Map();
    const inEdges = new Map();
    nodes.forEach((n) => { outEdges.set(n.id, []); inEdges.set(n.id, []); });
    edges.forEach((e) => {
      if (outEdges.has(e.from) && inEdges.has(e.to)) {
        outEdges.get(e.from).push(e);
        inEdges.get(e.to).push(e);
      }
    });

    const startNodes = nodes.filter(
      (n) => (n.type === 'oval' || n.type === 'rounded') && /^(inizio|start)$/i.test((n.text || '').trim())
    );
    const endNodes = nodes.filter(
      (n) => (n.type === 'oval' || n.type === 'rounded') && /^(fine|end)$/i.test((n.text || '').trim())
    );

    if (startNodes.length === 0) return makeError('Manca il blocco INIZIO.', null);
    if (endNodes.length === 0) return makeError('Manca il blocco FINE.', null);
    const startNode = startNodes[0];
    const endIds = new Set(endNodes.map((n) => n.id));

    const connectorsByNum = new Map();
    for (const n of nodes) {
      if (n.type === 'connector') {
        const key = (n.text || '').trim();
        if (!connectorsByNum.has(key)) connectorsByNum.set(key, []);
        connectorsByNum.get(key).push(n);
      }
    }

    const reachedNodes = new Set([startNode.id]);

    function getDiamondBranches(diamondNode) {
      const outs = outEdges.get(diamondNode.id) || [];
      let trueEdge = null;
      let falseEdge = null;
      const truePort = diamondNode.truePort || 'right';
      const falsePort = diamondNode.falsePort || 'left';

      for (const e of outs) {
        const lbl = (e.branch || e.label || '').trim().toUpperCase();
        if (lbl === 'V' || lbl === 'TRUE' || lbl === 'SI' || lbl === 'SÌ' || lbl === 'T' || lbl === 'YES') {
          trueEdge = e;
        } else if (lbl === 'F' || lbl === 'FALSE' || lbl === 'NO') {
          falseEdge = e;
        }
      }
      if (!trueEdge) trueEdge = outs.find((e) => e.fromPort === truePort && e !== falseEdge) || null;
      if (!falseEdge) falseEdge = outs.find((e) => e.fromPort === falsePort && e !== trueEdge) || null;
      return { trueEdge, falseEdge };
    }

    function collectReachable(startId, stopSet, allowReturnToStop = true) {
      const dist = new Map();
      const queue = [{ id: startId, d: 0 }];
      while (queue.length > 0) {
        const { id, d } = queue.shift();
        if (!id) continue;
        const normId = endIds.has(id) ? VIRTUAL_END : id;
        if (dist.has(normId)) continue;
        dist.set(normId, d);
        if (normId === VIRTUAL_END || stopSet.has(id)) continue;

        const n = nodeMap.get(id);
        if (!n) continue;

        if (n.type === 'connector') {
          const outs = outEdges.get(id) || [];
          if (outs.length > 0) {
            outs.forEach((e) => queue.push({ id: e.to, d: d + 1 }));
          } else {
            const num = (n.text || '').trim();
            const peers = (connectorsByNum.get(num) || []).filter(
              (p) => p.id !== id && (outEdges.get(p.id) || []).length > 0
            );
            peers.forEach((p) => (outEdges.get(p.id) || []).forEach((e) => queue.push({ id: e.to, d: d + 1 })));
          }
          continue;
        }

        if (n.type === 'for' || n.type === 'while_block' || n.type === 'dowhile_block') {
          const exitE = (outEdges.get(id) || []).find((e) => e.fromPort === 'right');
          if (exitE) {
            queue.push({ id: exitE.to, d: d + 1 });
            continue;
          }
        }

        for (const e of outEdges.get(id) || []) {
          if (e.isReturn && !(allowReturnToStop && stopSet.has(e.to))) continue;
          queue.push({ id: e.to, d: d + 1 });
        }
      }
      return dist;
    }

    function canReachNode(fromId, targetId, stopSet) {
      const visited = new Set();
      const queue = [fromId];
      while (queue.length > 0) {
        const id = queue.shift();
        if (!id || visited.has(id)) continue;
        if (id === targetId) return true;
        visited.add(id);
        if (endIds.has(id) || stopSet.has(id)) continue;

        const n = nodeMap.get(id);
        if (!n) continue;

        if (n.type === 'connector') {
          const outs = outEdges.get(id) || [];
          if (outs.length > 0) outs.forEach((e) => queue.push(e.to));
          else {
            const num = (n.text || '').trim();
            const peers = (connectorsByNum.get(num) || []).filter(
              (p) => p.id !== id && (outEdges.get(p.id) || []).length > 0
            );
            peers.forEach((p) => (outEdges.get(p.id) || []).forEach((e) => queue.push(e.to)));
          }
          continue;
        }

        for (const e of outEdges.get(id) || []) queue.push(e.to);
      }
      return false;
    }

    function findMergeNode(trueStartId, falseStartId, stopSet) {
      const rTrue = collectReachable(trueStartId, stopSet, true);
      const rFalse = collectReachable(falseStartId, stopSet, true);
      let bestId = null;
      let bestScore = Infinity;
      for (const [id, d1] of rTrue.entries()) {
        if (rFalse.has(id)) {
          const score = d1 + rFalse.get(id);
          if (score < bestScore) { bestScore = score; bestId = id; }
        }
      }
      return bestId;
    }

    function findDoWhileDiamond(headerId, stopSet) {
      const headerNode = nodeMap.get(headerId);
      if (headerNode && headerNode.type === 'diamond') {
        const { trueEdge: hT, falseEdge: hF } = getDiamondBranches(headerNode);
        if (hT && hF) {
          const tBack = canReachNode(hT.to, headerId, stopSet);
          const fBack = canReachNode(hF.to, headerId, stopSet);
          if (tBack !== fBack) return null;
        }
      }

      const ins = inEdges.get(headerId) || [];
      const candidates = [];
      for (const e of ins) {
        if (e.from === headerId) continue;
        const src = nodeMap.get(e.from);
        if (!src || (src.type !== 'diamond' && src.type !== 'dowhile_block')) continue;
        const { trueEdge, falseEdge } = getDiamondBranches(src);
        const trueHitsHeader = trueEdge && trueEdge.to === headerId;
        const falseHitsHeader = falseEdge && falseEdge.to === headerId;
        if (trueHitsHeader && !falseHitsHeader && trueEdge.id === e.id) {
          candidates.push({ diamond: src, repeatOnTrue: true });
        } else if (falseHitsHeader && !trueHitsHeader && falseEdge.id === e.id) {
          candidates.push({ diamond: src, repeatOnTrue: false });
        }
      }
      if (candidates.length === 0) return null;

      const reach = collectReachable(headerId, stopSet, false);
      return candidates.find((c) => reach.has(c.diamond.id)) || null;
    }

    function parseSequence(startId, stopSet, activeDoWhileHeaders = new Set(), depth = 0) {
      if (depth > 60) return makeError('Struttura troppo annidata o ciclo non riconosciuto nel diagramma.', startId);

      const stmts = [];
      let curId = startId;
      let steps = 0;

      while (curId && !stopSet.has(curId)) {
        if (++steps > 500) return makeError('Rilevato un ciclo infinito o una struttura non chiusa correttamente.', curId);

        const rawNode = nodeMap.get(curId);
        if (!rawNode) break;
        reachedNodes.add(curId);

        if (endIds.has(curId)) return { ok: true, stmts, endedAt: VIRTUAL_END, rawEndId: curId };

        if (!activeDoWhileHeaders.has(curId)) {
          const dwMatch = findDoWhileDiamond(curId, stopSet);
          if (dwMatch) {
            const { diamond: dwDiamond, repeatOnTrue } = dwMatch;
            const { trueEdge, falseEdge } = getDiamondBranches(dwDiamond);
            if (!trueEdge || !falseEdge) {
              return makeError('Il rombo del ciclo do-while deve avere entrambe le uscite V e F.', dwDiamond.id);
            }
            const condRaw = (dwDiamond.text || '').replace(/\s*\n\s*/g, ' ').trim();
            if (!condRaw) return makeError('Inserisci la condizione nel rombo del ciclo do-while.', dwDiamond.id);
            if (hasAssignmentInCondition(condRaw)) {
              return makeError(`Usa "==" per il confronto invece di "=" nella condizione: "${condRaw}".`, dwDiamond.id);
            }
            const condCheck = normalizeAndCheckExpr(condRaw, symMap, hasTable, dwDiamond.id, features);
            if (!condCheck.ok) return condCheck;

            const innerStop = new Set(stopSet);
            innerStop.add(dwDiamond.id);
            const nextHeaders = new Set(activeDoWhileHeaders);
            nextHeaders.add(curId);

            let bodyStart = curId;
            if (rawNode.type === 'junction') {
              const jOuts = outEdges.get(curId) || [];
              if (jOuts.length !== 1) return makeError('Punto di unione del ciclo do-while non collegato correttamente.', curId);
              bodyStart = jOuts[0].to;
            }

            const bodyRes = parseSequence(bodyStart, innerStop, nextHeaders, depth + 1);
            if (!bodyRes.ok) return bodyRes;
            reachedNodes.add(dwDiamond.id);

            stmts.push({
              kind: 'dowhile',
              cond: repeatOnTrue ? condCheck.expr : negateCondition(condCheck.expr),
              body: bodyRes.stmts,
              nodeId: dwDiamond.id,
            });

            curId = repeatOnTrue ? falseEdge.to : trueEdge.to;
            continue;
          }
        }

        if (rawNode.type === 'junction') {
          const outs = outEdges.get(curId) || [];
          if (outs.length === 0) return makeError('Punto di unione senza uscita.', curId);
          curId = outs[0].to;
          continue;
        }

        if (rawNode.type === 'connector') {
          const outs = outEdges.get(curId) || [];
          if (outs.length === 1) { curId = outs[0].to; continue; }
          const num = (rawNode.text || '').trim();
          const peers = (connectorsByNum.get(num) || []).filter(
            (p) => p.id !== curId && (outEdges.get(p.id) || []).length > 0
          );
          if (peers.length === 0) return makeError(`Connettore "${num}" senza connettore gemello con uscita.`, curId);
          if (peers.length > 1) return makeError(`Connettore "${num}" ambiguo: esistono più connettori gemelli con lo stesso numero e uscita.`, curId);
          reachedNodes.add(peers[0].id);
          curId = outEdges.get(peers[0].id)[0].to;
          continue;
        }

        // Legacy dedicated WHILE / DO-WHILE blocks (backward-compatible)
        if (rawNode.type === 'while_block' || rawNode.type === 'dowhile_block') {
          const isDo = rawNode.type === 'dowhile_block';
          const lbl = isDo ? 'DO-WHILE' : 'WHILE';
          const condRaw = (rawNode.text || '').replace(/\s*\n\s*/g, ' ').trim();
          if (!condRaw) return makeError(`Blocco ${lbl} senza condizione.`, curId);
          if (hasAssignmentInCondition(condRaw)) return makeError(`Usa "==" invece di "=" nella condizione del ${lbl}: "${condRaw}".`, curId);
          const condCheck = normalizeAndCheckExpr(condRaw, symMap, hasTable, curId, features);
          if (!condCheck.ok) return condCheck;
          const outs = outEdges.get(curId) || [];
          const bodyEdge = outs.find((e) => e.fromPort === 'bottom');
          const exitEdge = outs.find((e) => e.fromPort === 'right');
          if (!bodyEdge) return makeError(`Il blocco ${lbl} non ha un collegamento dal basso verso il corpo.`, curId);
          if (!exitEdge) return makeError(`Il blocco ${lbl} non ha un collegamento di uscita a destra.`, curId);
          const innerStop = new Set(stopSet);
          innerStop.add(curId);
          const bodyRes = parseSequence(bodyEdge.to, innerStop, activeDoWhileHeaders, depth + 1);
          if (!bodyRes.ok) return bodyRes;
          if (bodyRes.endedAt !== curId) return makeError(`Il corpo del ciclo ${lbl} non torna al lato sinistro del blocco.`, curId);
          stmts.push({ kind: isDo ? 'dowhile' : 'while', cond: condCheck.expr, body: bodyRes.stmts, nodeId: curId });
          curId = exitEdge.to;
          continue;
        }

        // FOR block
        if (rawNode.type === 'for') {
          const text = (rawNode.text || '').replace(/\s*\n\s*/g, ' ').trim();
          const parts = text.split(';').map((s) => s.trim());
          if (parts.length !== 3 || !parts[0] || !parts[1] || !parts[2]) {
            return makeError(`Intestazione FOR non riconosciuta: "${text}". Usa il formato "init; condizione; passo".`, curId);
          }
          if (hasAssignmentInCondition(parts[1])) return makeError(`Usa "==" invece di "=" nella condizione del FOR: "${parts[1]}".`, curId);
          const c0 = normalizeAndCheckExpr(parts[0], symMap, hasTable, curId, features);
          if (!c0.ok) return c0;
          const c1 = normalizeAndCheckExpr(parts[1], symMap, hasTable, curId, features);
          if (!c1.ok) return c1;
          const c2 = normalizeAndCheckExpr(parts[2], symMap, hasTable, curId, features);
          if (!c2.ok) return c2;

          const outs = outEdges.get(curId) || [];
          const bodyEdge = outs.find((e) => e.fromPort === 'bottom');
          const exitEdge = outs.find((e) => e.fromPort === 'right');
          if (!bodyEdge) return makeError('Il blocco FOR non ha un collegamento dal lato inferiore verso il corpo del ciclo.', curId);
          if (!exitEdge) return makeError('Il blocco FOR non ha un collegamento di uscita dalla punta destra.', curId);

          const innerStop = new Set(stopSet);
          innerStop.add(curId);
          const bodyRes = parseSequence(bodyEdge.to, innerStop, activeDoWhileHeaders, depth + 1);
          if (!bodyRes.ok) return bodyRes;
          if (bodyRes.endedAt !== curId) return makeError('Il corpo del ciclo FOR non torna al lato sinistro del blocco FOR.', curId);

          stmts.push({ kind: 'for', init: c0.expr, cond: c1.expr, step: c2.expr, body: bodyRes.stmts, nodeId: curId });
          curId = exitEdge.to;
          continue;
        }

        // DIAMOND (while OR if / if-else)
        if (rawNode.type === 'diamond') {
          const condRaw = (rawNode.text || '').replace(/\s*\n\s*/g, ' ').trim();
          if (!condRaw) return makeError('Rombo senza condizione.', curId);
          if (hasAssignmentInCondition(condRaw)) return makeError(`Usa "==" per il confronto invece di "=" nella condizione: "${condRaw}".`, curId);
          const condCheck = normalizeAndCheckExpr(condRaw, symMap, hasTable, curId, features);
          if (!condCheck.ok) return condCheck;

          const { trueEdge, falseEdge } = getDiamondBranches(rawNode);
          if (!trueEdge || !falseEdge) return makeError("Il rombo deve avere sia l'uscita V che l'uscita F collegate.", curId);

          const trueLoopsBack = canReachNode(trueEdge.to, curId, stopSet);
          const falseLoopsBack = canReachNode(falseEdge.to, curId, stopSet);

          if (trueLoopsBack && !falseLoopsBack) {
            const innerStop = new Set(stopSet);
            innerStop.add(curId);
            const bodyRes = parseSequence(trueEdge.to, innerStop, activeDoWhileHeaders, depth + 1);
            if (!bodyRes.ok) return bodyRes;
            stmts.push({ kind: 'while', cond: condCheck.expr, body: bodyRes.stmts, nodeId: curId });
            curId = falseEdge.to;
            continue;
          }

          if (falseLoopsBack && !trueLoopsBack) {
            const innerStop = new Set(stopSet);
            innerStop.add(curId);
            const bodyRes = parseSequence(falseEdge.to, innerStop, activeDoWhileHeaders, depth + 1);
            if (!bodyRes.ok) return bodyRes;
            stmts.push({ kind: 'while', cond: negateCondition(condCheck.expr), body: bodyRes.stmts, nodeId: curId });
            curId = trueEdge.to;
            continue;
          }

          if (trueLoopsBack && falseLoopsBack) {
            return makeError('Entrambi i rami V e F del rombo tornano al rombo stesso (ciclo infinito).', curId);
          }

          const mergeId = findMergeNode(trueEdge.to, falseEdge.to, stopSet);
          if (!mergeId) return makeError('Struttura IF che non si chiude: i rami V e F devono ricongiungersi (o raggiungere FINE).', curId);

          const branchStop = new Set(stopSet);
          if (mergeId !== VIRTUAL_END) branchStop.add(mergeId);

          const thenRes = parseSequence(trueEdge.to, branchStop, activeDoWhileHeaders, depth + 1);
          if (!thenRes.ok) return thenRes;
          const elseRes = parseSequence(falseEdge.to, branchStop, activeDoWhileHeaders, depth + 1);
          if (!elseRes.ok) return elseRes;

          stmts.push({ kind: 'if', cond: condCheck.expr, thenBody: thenRes.stmts, elseBody: elseRes.stmts, nodeId: curId });
          if (mergeId === VIRTUAL_END) return { ok: true, stmts, endedAt: VIRTUAL_END };
          curId = mergeId;
          continue;
        }

        if (rawNode.type === 'input') {
          const text = (rawNode.text || '').trim();
          if (!text) return makeError('Blocco Input vuoto.', curId);
          const rawTrig = (typeof window !== 'undefined' && window.FlowSettings?.get?.().varTriggerChar) || '@';
          const trig = rawTrig === 'none' ? '' : rawTrig;
          const escTrig = trig ? trig.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') : '';
          const mentionRe = trig ? new RegExp(`${escTrig}([A-Za-z_][A-Za-z0-9_]*(?:\\[[^\\]]+\\])*)`, 'g') : null;
          const normTargets = [];
          let prompt = '';

          if (mentionRe && mentionRe.test(text)) {
            mentionRe.lastIndex = 0;
            let m;
            while ((m = mentionRe.exec(text)) !== null) {
              const chk = normalizeAndCheckExpr(m[1], symMap, hasTable, curId, features);
              if (!chk.ok) return chk;
              if (!isValidInputTarget(chk.expr)) {
                return makeError(`Nel blocco Input sono ammesse solo variabili o elementi di vettore (es. "${trig}N" o "${trig}vet[i]"), non "${m[1]}".`, curId);
              }
              normTargets.push(chk.expr);
            }
            prompt = text.replace(mentionRe, '').replace(/\s{2,}/g, ' ').replace(/,\s*$/, '').trim();
          } else {
            for (const t of splitTopLevelCommas(text)) {
              const chk = normalizeAndCheckExpr(t, symMap, hasTable, curId, features);
              if (!chk.ok) return chk;
              if (!isValidInputTarget(chk.expr)) {
                const exHint = trig ? ` o "Inserisci valore: ${trig}N"` : '';
                return makeError(`Nel blocco Input sono ammesse solo variabili o elementi di vettore (es. "N"${exHint}), non "${t}".`, curId);
              }
              normTargets.push(chk.expr);
            }
          }
          for (const target of normTargets) {
            const sym = symMap.get(target.split('[')[0].trim().toLowerCase());
            if (sym && sym.type === 'STRING') features.usesString = true;
          }
          stmts.push({ kind: 'input', targets: normTargets, prompt, nodeId: curId });
        } else if (rawNode.type === 'output') {
          const text = (rawNode.text || '').trim();
          if (!text) return makeError('Blocco Output vuoto.', curId);
          const normItems = [];
          const rawTrig = (typeof window !== 'undefined' && window.FlowSettings?.get?.().varTriggerChar) || '@';
          const trig = rawTrig === 'none' ? '' : rawTrig;
          const escTrig = trig ? trig.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') : '';
          const mentionRe = trig ? new RegExp(`${escTrig}([A-Za-z_][A-Za-z0-9_]*(?:\\[[^\\]]+\\])?)`, 'g') : null;
          const hasQuote = /["']/.test(text);

          if (!hasQuote && mentionRe && mentionRe.test(text)) {
            mentionRe.lastIndex = 0;
            let lastIdx = 0;
            let m;
            while ((m = mentionRe.exec(text)) !== null) {
              if (m.index > lastIdx) {
                const lit = text.slice(lastIdx, m.index);
                normItems.push({ expr: `"${lit.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`, type: 'STRING' });
              }
              const chk = normalizeAndCheckExpr(m[1], symMap, hasTable, curId, features);
              if (!chk.ok) return chk;
              normItems.push({ expr: chk.expr, type: inferExprType(chk.expr, symMap) });
              lastIdx = m.index + m[0].length;
            }
            if (lastIdx < text.length) {
              const lit = text.slice(lastIdx);
              normItems.push({ expr: `"${lit.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`, type: 'STRING' });
            }
          } else {
            for (const it of splitTopLevelCommas(text)) {
              const chk = normalizeAndCheckExpr(it, symMap, hasTable, curId, features);
              if (!chk.ok) return chk;
              normItems.push({ expr: chk.expr, type: inferExprType(chk.expr, symMap) });
            }
          }
          stmts.push({ kind: 'output', items: normItems, nodeId: curId });
        } else if (rawNode.type === 'call') {
          const text = (rawNode.text || '').trim();
          if (!text) return makeError('Blocco Sottoprogramma vuoto.', curId);
          const chk = normalizeAndCheckExpr(text, symMap, hasTable, curId, features);
          if (!chk.ok) return chk;
          stmts.push({ kind: 'call', raw: chk.expr, nodeId: curId });
        } else if (rawNode.type === 'rect' || rawNode.type === 'rounded') {
          const text = (rawNode.text || '').trim();
          if (!text) return makeError('Blocco Processo vuoto.', curId);
          for (const line of splitTopLevelStatements(text)) {
            const trimmedLine = line.trim();
            if (/^break$/i.test(trimmedLine)) {
              stmts.push({ kind: 'break', raw: 'break', nodeId: curId });
              continue;
            }
            if (/^continue$/i.test(trimmedLine)) {
              stmts.push({ kind: 'continue', raw: 'continue', nodeId: curId });
              continue;
            }
            const retM = trimmedLine.match(/^return(?:\s+(.+))?$/i);
            if (retM) {
              if (retM[1]) {
                const chk = normalizeAndCheckExpr(retM[1], symMap, hasTable, curId, features);
                if (!chk.ok) return chk;
                stmts.push({ kind: 'return', expr: chk.expr, raw: `return ${chk.expr}`, nodeId: curId });
              } else {
                stmts.push({ kind: 'return', expr: '', raw: 'return', nodeId: curId });
              }
              continue;
            }
            const chk = normalizeAndCheckExpr(line, symMap, hasTable, curId, features);
            if (!chk.ok) return chk;
            stmts.push({ kind: 'stmt', raw: chk.expr, nodeId: curId });
          }
        } else if (rawNode.type === 'parallelogram') {
          return makeError("Scegli se questo blocco è Input ' oppure Output °.", curId);
        } else {
          return makeError(`Blocco di tipo "${rawNode.type}" non supportato nella generazione codice.`, curId);
        }

        const outs = outEdges.get(curId) || [];
        if (outs.length === 0) return makeError('Blocco senza collegamento in uscita (non raggiunge FINE).', curId);
        curId = outs[0].to;
      }

      return { ok: true, stmts, endedAt: curId };
    }

    const startOuts = outEdges.get(startNode.id) || [];
    if (startOuts.length === 0) return makeError('Il blocco INIZIO non è collegato a nessun blocco.', startNode.id);

    const mainRes = parseSequence(startOuts[0].to, new Set(), new Set(), 0);
    if (!mainRes.ok) return mainRes;
    if (mainRes.endedAt !== VIRTUAL_END) return makeError('Il flusso principale non raggiunge il blocco FINE.', mainRes.endedAt || startNode.id);

    for (const n of nodes) {
      if (!FLOW_TYPES.has(n.type) || n.type === 'junction') continue;
      if (endIds.has(n.id) && reachedNodes.has(n.id)) continue;
      if (!reachedNodes.has(n.id)) return makeError(`Blocco scollegato dal flusso principale: "${(n.text || n.type).trim()}".`, n.id);
    }

    const compiledSubprograms = [];
    if (Array.isArray(doc.subprograms) && doc.subprograms.length > 0) {
      for (const sp of doc.subprograms) {
        if (!sp || !sp.name || !Array.isArray(sp.nodes) || sp.nodes.length === 0) continue;
        const paramRows = (Array.isArray(sp.params) ? sp.params : []).map((p) => ({
          nome: p.name, tipo: p.type || 'INT', vc: 'V', iol: 'I',
        }));
        const hasOwnVt = sp.nodes.some((n) => n.type === 'vartable');
        const spNodes = sp.nodes.map((n) => {
          if (n.type === 'vartable' && paramRows.length) {
            const existing = new Set((n.rows || []).map((r) => String(r.nome || '').toLowerCase()));
            const extra = paramRows.filter((pr) => !existing.has(pr.nome.toLowerCase()));
            return { ...n, rows: [...extra, ...(n.rows || [])] };
          }
          return n;
        });
        if (!hasOwnVt && paramRows.length) {
          spNodes.unshift({ id: `__vt_${sp.id || sp.name}`, type: 'vartable', rows: paramRows });
        }
        const subCompiled = compileToIR({
          title: sp.name,
          nodes: spNodes,
          edges: Array.isArray(sp.edges) ? sp.edges : [],
        });
        if (!subCompiled.ok) return makeError(`Sottoprogramma "${sp.name}": ${subCompiled.error}`, subCompiled.nodeId);
        // Merge feature flags into main IR
        Object.keys(subCompiled.ir.features || {}).forEach((fk) => {
          if (subCompiled.ir.features[fk]) features[fk] = true;
        });
        compiledSubprograms.push({
          id: sp.id || sp.name,
          name: sp.name,
          params: Array.isArray(sp.params) ? sp.params : [],
          returnType: (sp.returnType || 'VOID').toUpperCase(),
          returnExpr: sp.returnExpr || '',
          ir: subCompiled.ir,
        });
      }
    }

    return {
      ok: true,
      ir: {
        title: doc.title || 'Flowchart',
        startNodeId: startNode.id,
        endNodeIds: Array.from(endIds),
        symList,
        symMap,
        features,
        body: mainRes.stmts,
        subprograms: compiledSubprograms,
      },
    };
  }

  // --- Step 2A: C Code Generator (with lineMap) ---
  function cFormatSpecifier(type) {
    return type === 'FLOAT' ? '%f' : (type === 'CHAR' ? '%c' : (type === 'STRING' ? '%s' : '%d'));
  }

  function cScanfSpecifier(type) {
    return type === 'FLOAT' ? '%f' : (type === 'CHAR' ? ' %c' : (type === 'STRING' ? '%255s' : '%d'));
  }

  function translateExprToC(expr) {
    const literals = [];
    let s = expr.replace(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'/g, (m) => { literals.push(m); return `__LIT_${literals.length - 1}__`; });
    s = s.replace(/\band\b/g, '&&').replace(/\bor\b/g, '||').replace(/\bnot\b\s*/g, '!');
    return s.replace(/__LIT_(\d+)__/g, (_, idx) => literals[Number(idx)]);
  }

  function castLeftOperandOfDivisions(rhs) {
    let s = rhs;
    let i = 0;
    while (i < s.length) {
      const ch = s[i];
      if (ch === '"' || ch === "'") {
        const q = ch; i++;
        while (i < s.length) {
          if (s[i] === '\\' && i + 1 < s.length) { i += 2; continue; }
          if (s[i] === q) { i++; break; }
          i++;
        }
        continue;
      }
      if (ch === '/') {
        let end = i - 1;
        while (end >= 0 && /\s/.test(s[end])) end--;
        if (end < 0) { i++; continue; }
        let start = end;
        if (s[start] === ')') {
          let depthParen = 0;
          while (start >= 0) {
            if (s[start] === ')') depthParen++;
            else if (s[start] === '(' && --depthParen === 0) { start--; break; }
            start--;
          }
          while (start >= 0 && /[A-Za-z0-9_]/.test(s[start])) start--;
        } else {
          let depthBrack = 0;
          while (start >= 0) {
            const c = s[start];
            if (c === ']') depthBrack++;
            else if (c === '[') { if (depthBrack > 0) depthBrack--; else break; }
            else if (depthBrack === 0 && !/[A-Za-z0-9_.]/.test(c)) break;
            start--;
          }
        }
        start++;
        if (!/\(\s*(float|double)\s*\)$/.test(s.slice(0, start).trimEnd())) {
          s = s.slice(0, start) + '(float)' + s.slice(start);
          i += 8;
          continue;
        }
      }
      i++;
    }
    return s;
  }

  function fixCIntDivision(stmt, symMap) {
    const m = stmt.match(/^([A-Za-z_][A-Za-z0-9_]*(?:\s*\[[^\]]+\])*)\s*=\s*(.+)$/);
    if (!m) return stmt;
    const lhsSym = symMap.get(m[1].split('[')[0].trim().toLowerCase());
    if (!lhsSym || lhsSym.type !== 'FLOAT' || !m[2].includes('/')) return stmt;
    return inferExprType(m[2], symMap) === 'INT' ? `${m[1]} = ${castLeftOperandOfDivisions(m[2])}` : stmt;
  }

  function generateC(ir, opts = {}) {
    const useComma = opts && opts.decimalSeparator === ',';
    const out = createEmitter();
    const { symList, symMap } = ir;
    const endId = (ir.endNodeIds && ir.endNodeIds[0]) || null;

    out.push('#include <stdio.h>');
    if (useComma) out.push('#include <locale.h>');
    if (ir.features && ir.features.usesStdlib) out.push('#include <stdlib.h>');
    if (ir.features && ir.features.usesBool) out.push('#include <stdbool.h>');
    if (ir.features && ir.features.usesMath) out.push('#include <math.h>');
    if (ir.features && ir.features.usesTime) out.push('#include <time.h>');
    if (ir.features && ir.features.usesString) out.push('#include <string.h>');
    if (ir.features && ir.features.usesCtype) out.push('#include <ctype.h>');
    out.push('');

    const consts = symList.filter((s) => s.isConst && s.constVal !== null);
    for (const c of consts) out.push(`#define ${c.name} ${c.constVal}`, c.tableId || null);
    if (consts.length > 0) out.push('');

    function cTypeStr(t) {
      const u = String(t || 'INT').toUpperCase();
      if (u === 'FLOAT') return 'float';
      if (u === 'CHAR') return 'char';
      if (u === 'BOOL') return 'bool';
      if (u === 'STRING') return 'char*';
      if (u === 'VOID') return 'void';
      return 'int';
    }

    function emitCBlock(stmts, indent, localSymMap, skipSet) {
      const pad = '    '.repeat(indent);
      for (const s of stmts) {
        if (s.kind === 'input') {
          if (s.prompt) {
            const escP = s.prompt.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/%/g, '%%');
            out.push(`${pad}printf("${escP} ");`, s.nodeId);
          }
          for (const target of s.targets) {
            const sym = localSymMap.get(target.split('[')[0].trim().toLowerCase());
            const t = sym ? sym.type : 'INT';
            if (t === 'STRING') {
              out.push(`${pad}fgets(${target}, sizeof(${target}), stdin);`, s.nodeId);
              out.push(`${pad}${target}[strcspn(${target}, "\\n")] = '\\0';`, s.nodeId);
            } else if (t === 'BOOL') {
              out.push(`${pad}{ int _b; scanf("%d", &_b); ${target} = (_b != 0); }`, s.nodeId);
            } else {
              out.push(`${pad}scanf("${cScanfSpecifier(t)}", &${target});`, s.nodeId);
            }
          }
        } else if (s.kind === 'output') {
          const fmtParts = [];
          const args = [];
          for (const it of s.items) {
            if (it.type === 'STRING' && /^".*"$/.test(it.expr.trim())) {
              fmtParts.push(it.expr.trim().slice(1, -1).replace(/%/g, '%%'));
            } else if (it.type === 'BOOL') {
              fmtParts.push('%s');
              args.push(`(${translateExprToC(it.expr)} ? "true" : "false")`);
            } else {
              fmtParts.push(cFormatSpecifier(it.type));
              args.push(translateExprToC(it.expr));
            }
          }
          const fmt = fmtParts.join(' ');
          out.push(args.length === 0 ? `${pad}printf("${fmt}\\n");` : `${pad}printf("${fmt}\\n", ${args.join(', ')});`, s.nodeId);
        } else if (s.kind === 'break') {
          out.push(`${pad}break;`, s.nodeId);
        } else if (s.kind === 'continue') {
          out.push(`${pad}continue;`, s.nodeId);
        } else if (s.kind === 'return') {
          out.push(s.expr ? `${pad}return ${translateExprToC(s.expr)};` : `${pad}return;`, s.nodeId);
        } else if (s.kind === 'call') {
          out.push(`${pad}${translateExprToC(s.raw)};`, s.nodeId);
        } else if (s.kind === 'stmt') {
          if (skipSet && skipSet.has(s)) continue;
          out.push(`${pad}${fixCIntDivision(translateExprToC(s.raw), localSymMap)};`, s.nodeId);
        } else if (s.kind === 'if') {
          out.push(`${pad}if (${translateExprToC(s.cond)}) {`, s.nodeId);
          emitCBlock(s.thenBody, indent + 1, localSymMap, skipSet);
          let curElse = s.elseBody;
          while (curElse && curElse.length === 1 && curElse[0].kind === 'if') {
            const elifNode = curElse[0];
            out.push(`${pad}} else if (${translateExprToC(elifNode.cond)}) {`, elifNode.nodeId);
            emitCBlock(elifNode.thenBody, indent + 1, localSymMap, skipSet);
            curElse = elifNode.elseBody;
          }
          if (curElse && curElse.length > 0) {
            out.push(`${pad}} else {`, s.nodeId);
            emitCBlock(curElse, indent + 1, localSymMap, skipSet);
          }
          out.push(`${pad}}`, s.nodeId);
        } else if (s.kind === 'for') {
          out.push(`${pad}for (${translateExprToC(s.init)}; ${translateExprToC(s.cond)}; ${translateExprToC(s.step)}) {`, s.nodeId);
          emitCBlock(s.body, indent + 1, localSymMap, skipSet);
          out.push(`${pad}}`, s.nodeId);
        } else if (s.kind === 'while') {
          out.push(`${pad}while (${translateExprToC(s.cond)}) {`, s.nodeId);
          emitCBlock(s.body, indent + 1, localSymMap, skipSet);
          out.push(`${pad}}`, s.nodeId);
        } else if (s.kind === 'dowhile') {
          out.push(`${pad}do {`, s.nodeId);
          emitCBlock(s.body, indent + 1, localSymMap, skipSet);
          out.push(`${pad}} while (${translateExprToC(s.cond)});`, s.nodeId);
        }
      }
    }

    // Emit user-defined subprograms before main()
    for (const sp of ir.subprograms || []) {
      const paramNames = new Set((sp.params || []).map((p) => p.name.toLowerCase()));
      const paramSig = (sp.params || []).length > 0
        ? sp.params.map((p) => `${cTypeStr(p.type)} ${p.name}`).join(', ')
        : 'void';
      out.push(`${cTypeStr(sp.returnType)} ${sp.name}(${paramSig}) {`);
      const localDecls = { INT: [], FLOAT: [], CHAR: [], BOOL: [], STRING: [] };
      for (const s of sp.ir.symList) {
        if (paramNames.has(s.name.toLowerCase()) || (s.isConst && s.constVal !== null)) continue;
        const decl = s.type === 'STRING' ? `${s.name}[256]` : (s.isArray ? `${s.name}[${s.size}]` : s.name);
        localDecls[s.type]?.push(decl);
      }
      if (localDecls.INT.length) out.push(`    int ${localDecls.INT.join(', ')};`);
      if (localDecls.FLOAT.length) out.push(`    float ${localDecls.FLOAT.join(', ')};`);
      if (localDecls.CHAR.length) out.push(`    char ${localDecls.CHAR.join(', ')};`);
      if (localDecls.BOOL.length) out.push(`    bool ${localDecls.BOOL.join(', ')};`);
      if (localDecls.STRING.length) out.push(`    char ${localDecls.STRING.join(', ')};`);
      emitCBlock(sp.ir.body, 1, sp.ir.symMap, null);
      if (sp.returnExpr && sp.returnType !== 'VOID' && !sp.ir.body.some((st) => st.kind === 'return')) {
        out.push(`    return ${translateExprToC(sp.returnExpr)};`);
      }
      out.push('}');
      out.push('');
    }

    const mainSig = (opts && opts.cMainStyle === 'void') ? 'int main(void) {' : 'int main() {';
    out.push(mainSig, ir.startNodeId);
    if (useComma) out.push('    setlocale(LC_NUMERIC, ""); /* separatore decimale: virgola */', ir.startNodeId);

    // Collect top-level array/matrix literal initializers
    const arrInits = new Map();
    const skippedInitNodes = new Set();
    for (const s of ir.body || []) {
      if (s.kind === 'stmt') {
        const m = s.raw.match(/^([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(\[[\s\S]*\])$/);
        if (m) {
          const sym = symMap.get(m[1].toLowerCase());
          if (sym && sym.isArray && !arrInits.has(sym.name)) {
            arrInits.set(sym.name, m[2].replace(/\[/g, '{').replace(/\]/g, '}'));
            skippedInitNodes.add(s);
          }
        }
      }
    }

    const groups = { INT: [], FLOAT: [], CHAR: [], BOOL: [], STRING: [] };
    const tableId = symList[0] ? symList[0].tableId : null;
    for (const s of symList) {
      if (s.isConst && s.constVal !== null) continue;
      let decl = s.type === 'STRING' ? (s.isArray ? `${s.name}[${s.size}][256]` : `${s.name}[256]`) : (s.isArray ? `${s.name}[${s.size}]` : s.name);
      if (arrInits.has(s.name)) decl += ` = ${arrInits.get(s.name)}`;
      groups[s.type].push(decl);
    }
    if (groups.INT.length) out.push(`    int ${groups.INT.join(', ')};`, tableId);
    if (groups.FLOAT.length) out.push(`    float ${groups.FLOAT.join(', ')};`, tableId);
    if (groups.CHAR.length) out.push(`    char ${groups.CHAR.join(', ')};`, tableId);
    if (groups.BOOL.length) out.push(`    bool ${groups.BOOL.join(', ')};`, tableId);
    if (groups.STRING.length) out.push(`    char ${groups.STRING.join(', ')};`, tableId);
    if (Object.values(groups).some((g) => g.length > 0)) out.push('');

    emitCBlock(ir.body, 1, symMap, skippedInitNodes);
    out.push('');
    out.push('    return 0;', endId);
    out.push('}', endId);
    return out.finish();
  }

  // --- Step 2B: Python Code Generator (with lineMap) ---
  const PY_MATH_MODULE_FUNCS = new Set(['sqrt', 'pow', 'fabs', 'sin', 'cos', 'tan', 'log', 'exp', 'floor', 'ceil']);

  function translateExprToPython(expr, symMap, forceFloatDiv = false) {
    const literals = [];
    let s = expr.replace(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'/g, (m) => { literals.push(m); return `__LIT_${literals.length - 1}__`; });
    s = s.replace(/\(\s*(?:float|double|int)\s*\)\s*/g, '')
      .replace(/\btrue\b/g, 'True').replace(/\bfalse\b/g, 'False')
      .replace(/&&/g, ' and ').replace(/\|\|/g, ' or ').replace(/!(?!=)/g, 'not ')
      .replace(/\b([a-z]+)\s*\(/g, (full, fn) => (PY_MATH_MODULE_FUNCS.has(fn) ? `math.${fn}(` : full));
    if (!forceFloatDiv && s.includes('/') && !s.includes('//') && inferExprType(expr, symMap) === 'INT') {
      s = s.replace(/\//g, '//');
    }
    return s.replace(/\s+/g, ' ').trim().replace(/__LIT_(\d+)__/g, (_, idx) => literals[Number(idx)]);
  }

  function translateStmtToPython(raw, symMap) {
    const s = raw.trim();
    let m = s.match(/^([A-Za-z_][A-Za-z0-9_]*(?:\[[^\]]+\])*)\s*\+\+$/) || s.match(/^\+\+\s*([A-Za-z_][A-Za-z0-9_]*(?:\[[^\]]+\])*)$/);
    if (m) return `${m[1]} += 1`;
    m = s.match(/^([A-Za-z_][A-Za-z0-9_]*(?:\[[^\]]+\])*)\s*--$/) || s.match(/^--\s*([A-Za-z_][A-Za-z0-9_]*(?:\[[^\]]+\])*)$/);
    if (m) return `${m[1]} -= 1`;

    const assignMatch = s.match(/^([A-Za-z_][A-Za-z0-9_]*(?:\s*\[[^\]]+\])*)\s*([+\-*/%]?=)\s*(.+)$/);
    if (assignMatch) {
      const lhs = assignMatch[1].trim();
      let op = assignMatch[2];
      const rhs = assignMatch[3];
      const lhsSym = symMap.get(lhs.split('[')[0].trim().toLowerCase());
      const forceFloatDiv = !!(lhsSym && lhsSym.type === 'FLOAT');
      if (op === '/=' && !forceFloatDiv && inferExprType(rhs, symMap) === 'INT') op = '//=';
      return `${lhs} ${op} ${translateExprToPython(rhs, symMap, forceFloatDiv)}`;
    }
    return translateExprToPython(s, symMap, false);
  }

  function tryConvertForToRange(init, cond, step, symMap) {
    if (/&&|\|\||\band\b|\bor\b/.test(cond)) return null;
    const initM = init.match(/^([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.+)$/);
    if (!initM) return null;
    const v = initM[1];
    const startExpr = translateExprToPython(initM[2], symMap);
    const condM = cond.match(/^([A-Za-z_][A-Za-z0-9_]*)\s*(<=|<|>=|>)\s*(.+)$/);
    if (!condM || condM[1] !== v) return null;
    const op = condM[2];
    const endRaw = translateExprToPython(condM[3], symMap);

    let stepVal = null;
    const st = step.replace(/\s+/g, '');
    if (st === `${v}++` || st === `++${v}` || st === `${v}+=1` || st === `${v}=${v}+1`) stepVal = '1';
    else if (st === `${v}--` || st === `--${v}` || st === `${v}-=1` || st === `${v}=${v}-1`) stepVal = '-1';
    else {
      const mPlus = step.match(new RegExp(`^${v}\\s*\\+=\\s*(.+)$`));
      const mMinus = step.match(new RegExp(`^${v}\\s*-=\\s*(.+)$`));
      if (mPlus) stepVal = translateExprToPython(mPlus[1], symMap);
      else if (mMinus) {
        const inner = translateExprToPython(mMinus[1], symMap);
        stepVal = /^[A-Za-z0-9_]+$/.test(inner) ? `-${inner}` : `-(${inner})`;
      }
    }
    if (!stepVal) return null;

    if ((op === '<' || op === '<=') && !stepVal.startsWith('-')) {
      const stopExpr = op === '<=' ? `${endRaw} + 1` : endRaw;
      if (startExpr === '0' && stepVal === '1') return `for ${v} in range(${stopExpr}):`;
      if (stepVal === '1') return `for ${v} in range(${startExpr}, ${stopExpr}):`;
      return `for ${v} in range(${startExpr}, ${stopExpr}, ${stepVal}):`;
    }
    if ((op === '>' || op === '>=') && stepVal.startsWith('-')) {
      const stopExpr = op === '>=' ? `${endRaw} - 1` : endRaw;
      return `for ${v} in range(${startExpr}, ${stopExpr}, ${stepVal}):`;
    }
    return null;
  }

  function generatePython(ir, opts = {}) {
    const useComma = opts && opts.decimalSeparator === ',';
    const out = createEmitter();
    const { symList, symMap, features } = ir;

    if (features && features.usesMath) { out.push('import math'); out.push(''); }
    if (useComma) {
      out.push('def _fmt(v):');
      out.push('    return str(v).replace(".", ",") if isinstance(v, float) else v');
      out.push('');
    }

    let hadDecl = false;
    for (const s of symList) {
      if (s.isConst && s.constVal !== null) {
        out.push(`${s.name} = ${translateExprToPython(s.constVal, symMap, s.type === 'FLOAT')}`, s.tableId || null);
        hadDecl = true;
      } else if (s.isConst) {
        const defVal = s.type === 'FLOAT' ? '0.0' : (s.type === 'BOOL' ? 'False' : (s.type === 'CHAR' || s.type === 'STRING' ? "''" : '0'));
        out.push(`${s.name} = ${defVal}  # costante`, s.tableId || null);
        hadDecl = true;
      } else if (s.isArray) {
        const zero = s.type === 'FLOAT' ? '0.0' : (s.type === 'BOOL' ? 'False' : (s.type === 'CHAR' || s.type === 'STRING' ? "''" : '0'));
        if (Array.isArray(s.dims) && s.dims.length === 2) {
          out.push(`${s.name} = [[${zero}] * ${translateExprToPython(s.dims[1], symMap)} for _ in range(${translateExprToPython(s.dims[0], symMap)})]`, s.tableId || null);
        } else {
          out.push(`${s.name} = [${zero}] * ${translateExprToPython(s.size, symMap)}`, s.tableId || null);
        }
        hadDecl = true;
      }
    }
    if (hadDecl) out.push('');

    function emitPyBlock(stmts, indent, localSymMap) {
      const pad = '    '.repeat(indent);
      if (stmts.length === 0) { out.push(`${pad}pass`); return; }
      for (const s of stmts) {
        if (s.kind === 'input') {
          const pyPrompt = s.prompt ? `"${s.prompt.replace(/\\/g, '\\\\').replace(/"/g, '\\"')} "` : '';
          for (const target of s.targets) {
            const sym = localSymMap.get(target.split('[')[0].trim().toLowerCase());
            const t = sym ? sym.type : 'INT';
            if (t === 'FLOAT') out.push(useComma ? `${pad}${target} = float(input(${pyPrompt}).replace(",", "."))` : `${pad}${target} = float(input(${pyPrompt}))`, s.nodeId);
            else if (t === 'CHAR') out.push(`${pad}${target} = (input(${pyPrompt}) or ' ')[0]`, s.nodeId);
            else if (t === 'STRING') out.push(`${pad}${target} = input(${pyPrompt})`, s.nodeId);
            else if (t === 'BOOL') out.push(`${pad}${target} = input(${pyPrompt}).strip().lower() in ("1", "true", "vero", "si", "sì")`, s.nodeId);
            else out.push(`${pad}${target} = int(input(${pyPrompt}))`, s.nodeId);
          }
        } else if (s.kind === 'output') {
          const pyArgs = s.items.map((it) => {
            if (it.type === 'STRING' && /^".*"$/.test(it.expr.trim())) return it.expr;
            const pyExpr = translateExprToPython(it.expr, localSymMap, it.type === 'FLOAT');
            return useComma ? `_fmt(${pyExpr})` : pyExpr;
          });
          out.push(`${pad}print(${pyArgs.join(', ')})`, s.nodeId);
        } else if (s.kind === 'break') {
          out.push(`${pad}break`, s.nodeId);
        } else if (s.kind === 'continue') {
          out.push(`${pad}continue`, s.nodeId);
        } else if (s.kind === 'return') {
          out.push(s.expr ? `${pad}return ${translateExprToPython(s.expr, localSymMap)}` : `${pad}return`, s.nodeId);
        } else if (s.kind === 'call') {
          out.push(`${pad}${translateStmtToPython(s.raw, localSymMap)}`, s.nodeId);
        } else if (s.kind === 'stmt') {
          out.push(`${pad}${translateStmtToPython(s.raw, localSymMap)}`, s.nodeId);
        } else if (s.kind === 'if') {
          out.push(`${pad}if ${translateExprToPython(s.cond, localSymMap)}:`, s.nodeId);
          emitPyBlock(s.thenBody, indent + 1, localSymMap);
          let curElse = s.elseBody;
          while (curElse && curElse.length === 1 && curElse[0].kind === 'if') {
            const elifNode = curElse[0];
            out.push(`${pad}elif ${translateExprToPython(elifNode.cond, localSymMap)}:`, elifNode.nodeId);
            emitPyBlock(elifNode.thenBody, indent + 1, localSymMap);
            curElse = elifNode.elseBody;
          }
          if (curElse && curElse.length > 0) {
            out.push(`${pad}else:`, s.nodeId);
            emitPyBlock(curElse, indent + 1, localSymMap);
          }
        } else if (s.kind === 'for') {
          const rangeHdr = tryConvertForToRange(s.init, s.cond, s.step, localSymMap);
          if (rangeHdr) {
            out.push(`${pad}${rangeHdr}`, s.nodeId);
            emitPyBlock(s.body, indent + 1, localSymMap);
          } else {
            out.push(`${pad}${translateStmtToPython(s.init, localSymMap)}`, s.nodeId);
            out.push(`${pad}while ${translateExprToPython(s.cond, localSymMap)}:`, s.nodeId);
            emitPyBlock(s.body, indent + 1, localSymMap);
            out.push(`${pad}    ${translateStmtToPython(s.step, localSymMap)}`, s.nodeId);
          }
        } else if (s.kind === 'while') {
          out.push(`${pad}while ${translateExprToPython(s.cond, localSymMap)}:`, s.nodeId);
          emitPyBlock(s.body, indent + 1, localSymMap);
        } else if (s.kind === 'dowhile') {
          out.push(`${pad}while True:`, s.nodeId);
          emitPyBlock(s.body, indent + 1, localSymMap);
          out.push(`${pad}    if not (${translateExprToPython(s.cond, localSymMap)}):`, s.nodeId);
          out.push(`${pad}        break`, s.nodeId);
        }
      }
    }

    for (const sp of ir.subprograms || []) {
      const pList = (sp.params || []).map((p) => p.name).join(', ');
      out.push(`def ${sp.name}(${pList}):`);
      emitPyBlock(sp.ir.body, 1, sp.ir.symMap);
      if (sp.returnExpr && sp.returnType !== 'VOID' && !sp.ir.body.some((st) => st.kind === 'return')) {
        out.push(`    return ${translateExprToPython(sp.returnExpr, sp.ir.symMap)}`);
      }
      out.push('');
    }

    emitPyBlock(ir.body, 0, symMap);
    return out.finish();
  }

  // --- Step 2C: Italian Pseudocode Generator (with lineMap) ---
  function translateExprToPseudo(expr) {
    const literals = [];
    let s = expr.replace(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'/g, (m) => { literals.push(m); return `__LIT_${literals.length - 1}__`; });
    s = s.replace(/&&/g, ' AND ').replace(/\|\|/g, ' OR ').replace(/!(?!=)/g, 'NOT ')
      .replace(/\band\b/gi, 'AND').replace(/\bor\b/gi, 'OR').replace(/\bnot\b/gi, 'NOT')
      .replace(/\btrue\b/g, 'VERO').replace(/\bfalse\b/g, 'FALSO').replace(/\s+/g, ' ').trim();
    return s.replace(/__LIT_(\d+)__/g, (_, idx) => literals[Number(idx)]);
  }

  function translateStmtToPseudo(raw) {
    const s = raw.trim();
    const inc = s.match(/^([A-Za-z_][A-Za-z0-9_]*(?:\[[^\]]+\])*)\s*\+\+$/);
    if (inc) return `${inc[1]} ← ${inc[1]} + 1`;
    const dec = s.match(/^([A-Za-z_][A-Za-z0-9_]*(?:\[[^\]]+\])*)\s*--$/);
    if (dec) return `${dec[1]} ← ${dec[1]} - 1`;
    const m = s.match(/^([A-Za-z_][A-Za-z0-9_]*(?:\s*\[[^\]]+\])*)\s*=\s*(.+)$/);
    return m ? `${m[1].trim()} ← ${translateExprToPseudo(m[2])}` : translateExprToPseudo(s);
  }

  function generatePseudocode(ir) {
    const out = createEmitter();
    const endId = (ir.endNodeIds && ir.endNodeIds[0]) || null;
    out.push(`ALGORITMO ${ir.title || 'Flowchart'}`, ir.startNodeId);
    const consts = ir.symList.filter((s) => s.isConst);
    const vars = ir.symList.filter((s) => !s.isConst);
    if (consts.length > 0) {
      out.push('COSTANTI', consts[0].tableId || null);
      for (const c of consts) out.push(`    ${c.name}${c.constVal !== null ? ` = ${c.constVal}` : ''} : ${c.type}`, c.tableId || null);
    }
    if (vars.length > 0) {
      out.push('VARIABILI', vars[0].tableId || null);
      for (const v of vars) out.push(`    ${v.isArray ? `${v.name}[${v.size}]` : v.name} : ${v.type}`, v.tableId || null);
    }

    for (const sp of ir.subprograms || []) {
      const pSig = (sp.params || []).map((p) => `${p.name} : ${p.type || 'INT'}`).join(', ');
      out.push(`FUNZIONE ${sp.name}(${pSig})${sp.returnType && sp.returnType !== 'VOID' ? ` : ${sp.returnType}` : ''}`);
      emitPseudoBlock(sp.ir.body, 1);
      if (sp.returnExpr && sp.returnType !== 'VOID' && !sp.ir.body.some((st) => st.kind === 'return')) {
        out.push(`    RITORNA ${translateExprToPseudo(sp.returnExpr)}`);
      }
      out.push('FINE FUNZIONE');
      out.push('');
    }

    out.push('INIZIO', ir.startNodeId);
    function emitPseudoBlock(stmts, indent) {
      const pad = '    '.repeat(indent);
      for (const s of stmts) {
        if (s.kind === 'input') out.push(`${pad}LEGGI ${s.targets.join(', ')}`, s.nodeId);
        else if (s.kind === 'output') out.push(`${pad}SCRIVI ${s.items.map((it) => translateExprToPseudo(it.expr)).join(', ')}`, s.nodeId);
        else if (s.kind === 'break') out.push(`${pad}ESCI`, s.nodeId);
        else if (s.kind === 'continue') out.push(`${pad}CONTINUA`, s.nodeId);
        else if (s.kind === 'return') out.push(s.expr ? `${pad}RITORNA ${translateExprToPseudo(s.expr)}` : `${pad}RITORNA`, s.nodeId);
        else if (s.kind === 'call') out.push(`${pad}${translateStmtToPseudo(s.raw)}`, s.nodeId);
        else if (s.kind === 'stmt') out.push(`${pad}${translateStmtToPseudo(s.raw)}`, s.nodeId);
        else if (s.kind === 'if') {
          out.push(`${pad}SE (${translateExprToPseudo(s.cond)}) ALLORA`, s.nodeId);
          emitPseudoBlock(s.thenBody, indent + 1);
          let curElse = s.elseBody;
          while (curElse && curElse.length === 1 && curElse[0].kind === 'if') {
            const elifNode = curElse[0];
            out.push(`${pad}ALTRIMENTI SE (${translateExprToPseudo(elifNode.cond)}) ALLORA`, elifNode.nodeId);
            emitPseudoBlock(elifNode.thenBody, indent + 1);
            curElse = elifNode.elseBody;
          }
          if (curElse && curElse.length > 0) {
            out.push(`${pad}ALTRIMENTI`, s.nodeId);
            emitPseudoBlock(curElse, indent + 1);
          }
          out.push(`${pad}FINE SE`, s.nodeId);
        } else if (s.kind === 'for') {
          out.push(`${pad}PER (${translateStmtToPseudo(s.init)}; ${translateExprToPseudo(s.cond)}; ${translateStmtToPseudo(s.step)}) ESEGUI`, s.nodeId);
          emitPseudoBlock(s.body, indent + 1);
          out.push(`${pad}FINE PER`, s.nodeId);
        } else if (s.kind === 'while') {
          out.push(`${pad}MENTRE (${translateExprToPseudo(s.cond)}) ESEGUI`, s.nodeId);
          emitPseudoBlock(s.body, indent + 1);
          out.push(`${pad}FINE MENTRE`, s.nodeId);
        } else if (s.kind === 'dowhile') {
          out.push(`${pad}RIPETI`, s.nodeId);
          emitPseudoBlock(s.body, indent + 1);
          out.push(`${pad}FINCHÉ (${translateExprToPseudo(s.cond)})`, s.nodeId);
        }
      }
    }
    emitPseudoBlock(ir.body, 1);
    out.push('FINE', endId);
    return out.finish();
  }

  // --- Step 2D: JavaScript Code Generator (with lineMap) ---
  function translateExprToJS(expr) {
    const literals = [];
    let s = expr.replace(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'/g, (m) => { literals.push(m); return `__LIT_${literals.length - 1}__`; });
    s = s.replace(/\(\s*(?:float|double)\s*\)\s*/g, '').replace(/\(\s*int\s*\)\s*/g, 'Math.trunc')
      .replace(/\band\b/g, '&&').replace(/\bor\b/g, '||').replace(/\bnot\b\s*/g, '!')
      .replace(/(^|[^.])\b(sqrt|pow|abs|fabs|sin|cos|tan|log|exp|floor|ceil|round)\s*\(/g, (_, pre, fn) => `${pre}Math.${fn === 'fabs' ? 'abs' : fn}(`);
    return s.replace(/__LIT_(\d+)__/g, (_, idx) => literals[Number(idx)]);
  }

  function generateJS(ir, opts = {}) {
    const useComma = opts && opts.decimalSeparator === ',';
    const out = createEmitter();
    const { symList, symMap } = ir;
    out.push(`// ${ir.title || 'Flowchart'}`, ir.startNodeId);
    for (const s of symList) {
      const def = s.type === 'BOOL' ? 'false' : (s.type === 'CHAR' || s.type === 'STRING' ? "''" : '0');
      if (s.isConst && s.constVal !== null) out.push(`const ${s.name} = ${translateExprToJS(s.constVal)};`, s.tableId || null);
      else if (s.isArray) {
        if (Array.isArray(s.dims) && s.dims.length === 2) {
          out.push(`const ${s.name} = Array.from({ length: ${translateExprToJS(s.dims[0])} }, () => new Array(${translateExprToJS(s.dims[1])}).fill(${def}));`, s.tableId || null);
        } else {
          out.push(`const ${s.name} = new Array(${translateExprToJS(s.size)}).fill(${def});`, s.tableId || null);
        }
      }
      else out.push(`let ${s.name} = ${def};`, s.tableId || null);
    }
    if (symList.length > 0) out.push('');

    function emitBlock(stmts, indent) {
      const pad = '  '.repeat(indent);
      for (const s of stmts) {
        if (s.kind === 'input') {
          for (const target of s.targets) {
            const sym = symMap.get(target.split('[')[0].trim().toLowerCase());
            const t = sym ? sym.type : 'INT';
            if (t === 'FLOAT') out.push(`${pad}${target} = parseFloat((prompt("Inserisci ${target}:") || "0").replace(",", "."));`, s.nodeId);
            else if (t === 'CHAR') out.push(`${pad}${target} = (prompt("Inserisci ${target}:") || " ")[0];`, s.nodeId);
            else if (t === 'STRING') out.push(`${pad}${target} = prompt("Inserisci ${target}:") || "";`, s.nodeId);
            else if (t === 'BOOL') out.push(`${pad}${target} = /^(1|true|vero|si|sì)$/i.test((prompt("Inserisci ${target}:") || "").trim());`, s.nodeId);
            else out.push(`${pad}${target} = parseInt(prompt("Inserisci ${target}:") || "0", 10);`, s.nodeId);
          }
        } else if (s.kind === 'output') {
          const jsArgs = s.items.map((it) => {
            const ex = translateExprToJS(it.expr);
            return useComma && it.type === 'FLOAT' ? `String(${ex}).replace(".", ",")` : ex;
          });
          out.push(`${pad}console.log(${jsArgs.join(', ')});`, s.nodeId);
        } else if (s.kind === 'break') {
          out.push(`${pad}break;`, s.nodeId);
        } else if (s.kind === 'continue') {
          out.push(`${pad}continue;`, s.nodeId);
        } else if (s.kind === 'return') {
          out.push(s.expr ? `${pad}return ${translateExprToJS(s.expr)};` : `${pad}return;`, s.nodeId);
        } else if (s.kind === 'call') {
          out.push(`${pad}${translateExprToJS(s.raw)};`, s.nodeId);
        } else if (s.kind === 'stmt') {
          let jsStmt = translateExprToJS(s.raw);
          const m = jsStmt.match(/^([A-Za-z_][A-Za-z0-9_]*(?:\s*\[[^\]]+\])*)\s*=\s*(.+)$/);
          if (m) {
            const lhsSym = symMap.get(m[1].split('[')[0].trim().toLowerCase());
            if (lhsSym && lhsSym.type === 'INT' && m[2].includes('/') && inferExprType(m[2], symMap) === 'INT') {
              jsStmt = `${m[1]} = Math.trunc(${m[2]})`;
            }
          }
          out.push(`${pad}${jsStmt};`, s.nodeId);
        } else if (s.kind === 'if') {
          out.push(`${pad}if (${translateExprToJS(s.cond)}) {`, s.nodeId);
          emitBlock(s.thenBody, indent + 1);
          let curElse = s.elseBody;
          while (curElse && curElse.length === 1 && curElse[0].kind === 'if') {
            const elifNode = curElse[0];
            out.push(`${pad}} else if (${translateExprToJS(elifNode.cond)}) {`, elifNode.nodeId);
            emitBlock(elifNode.thenBody, indent + 1);
            curElse = elifNode.elseBody;
          }
          if (curElse && curElse.length > 0) {
            out.push(`${pad}} else {`, s.nodeId);
            emitBlock(curElse, indent + 1);
          }
          out.push(`${pad}}`, s.nodeId);
        } else if (s.kind === 'for') {
          out.push(`${pad}for (${translateExprToJS(s.init)}; ${translateExprToJS(s.cond)}; ${translateExprToJS(s.step)}) {`, s.nodeId);
          emitBlock(s.body, indent + 1);
          out.push(`${pad}}`, s.nodeId);
        } else if (s.kind === 'while') {
          out.push(`${pad}while (${translateExprToJS(s.cond)}) {`, s.nodeId);
          emitBlock(s.body, indent + 1);
          out.push(`${pad}}`, s.nodeId);
        } else if (s.kind === 'dowhile') {
          out.push(`${pad}do {`, s.nodeId);
          emitBlock(s.body, indent + 1);
          out.push(`${pad}} while (${translateExprToJS(s.cond)});`, s.nodeId);
        }
      }
    }
    for (const sp of ir.subprograms || []) {
      const pList = (sp.params || []).map((p) => p.name).join(', ');
      out.push(`function ${sp.name}(${pList}) {`);
      emitBlock(sp.ir.body, 1);
      if (sp.returnExpr && sp.returnType !== 'VOID' && !sp.ir.body.some((st) => st.kind === 'return')) {
        out.push(`  return ${translateExprToJS(sp.returnExpr)};`);
      }
      out.push('}');
      out.push('');
    }
    emitBlock(ir.body, 0);
    return out.finish();
  }

  // --- Mermaid Export ---
  function exportMermaid(doc) {
    const nodes = Array.isArray(doc.nodes) ? doc.nodes : [];
    const edges = Array.isArray(doc.edges) ? doc.edges : [];
    const lines = ['flowchart TD'];
    const idMap = new Map();
    let idx = 1;
    const safeText = (txt) => String(txt || '').replace(/"/g, "'").replace(/\r?\n/g, '<br/>').trim() || ' ';

    for (const n of nodes) {
      if (n.type === 'vartable' || n.type === 'prompt' || n.type === 'note') continue;
      const mid = n.type === 'junction' ? `J${idx++}` : `N${idx++}`;
      idMap.set(n.id, mid);
      const t = safeText(n.text);
      if (n.type === 'oval' || n.type === 'rounded') lines.push(`    ${mid}(["${t}"])`);
      else if (n.type === 'diamond' || n.type === 'while_block' || n.type === 'dowhile_block') lines.push(`    ${mid}{"${t}"}`);
      else if (n.type === 'input' || n.type === 'output' || n.type === 'parallelogram') lines.push(`    ${mid}[/"${t}"/]`);
      else if (n.type === 'for' || n.type === 'hexagon') lines.push(`    ${mid}{{"${t}"}}`);
      else if (n.type === 'call') lines.push(`    ${mid}[["${t}"]]`);
      else if (n.type === 'connector' || n.type === 'circle') lines.push(`    ${mid}(("${t}"))`);
      else if (n.type === 'cylinder') lines.push(`    ${mid}[("${t}")]`);
      else if (n.type === 'junction') lines.push(`    ${mid}(( ))`);
      else lines.push(`    ${mid}["${t}"]`);
    }

    for (const e of edges) {
      const f = idMap.get(e.from);
      const t = idMap.get(e.to);
      if (!f || !t) continue;
      const arrow = e.dashed ? '-.->' : '-->';
      const lbl = (e.label || '').trim();
      lines.push(lbl ? `    ${f} ${arrow}|"${safeText(lbl)}"| ${t}` : `    ${f} ${arrow} ${t}`);
    }
    return lines.join('\n') + '\n';
  }

  // =========================================================================
  // REVERSE IMPORTER: C / Python Code -> FlowDraw Flowchart
  // =========================================================================
  function findBalanced(str, openIdx, openCh, closeCh) {
    let depth = 0;
    let quote = null;
    for (let i = openIdx; i < str.length; i++) {
      const ch = str[i];
      if (quote) {
        if (ch === '\\') { i++; continue; }
        if (ch === quote) quote = null;
        continue;
      }
      if (ch === '"' || ch === "'") { quote = ch; continue; }
      if (ch === openCh) depth++;
      else if (ch === closeCh && --depth === 0) return i;
    }
    return -1;
  }

  function stripCComments(src) {
    let out = '';
    let i = 0;
    let quote = null;
    while (i < src.length) {
      const ch = src[i];
      if (quote) {
        out += ch;
        if (ch === '\\' && i + 1 < src.length) out += src[++i];
        else if (ch === quote) quote = null;
        i++;
        continue;
      }
      if (ch === '"' || ch === "'") { quote = ch; out += ch; i++; continue; }
      if (ch === '/' && src[i + 1] === '/') {
        while (i < src.length && src[i] !== '\n') i++;
        continue;
      }
      if (ch === '/' && src[i + 1] === '*') {
        i += 2;
        while (i < src.length && !(src[i] === '*' && src[i + 1] === '/')) i++;
        i += 2;
        continue;
      }
      out += ch;
      i++;
    }
    return out;
  }

  function parseCSource(rawSrc, isSubprogram = false) {
    const symMap = new Map();
    const symList = [];
    const addSym = (name, type = 'INT', extra = {}) => {
      const clean = name.trim();
      if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(clean)) return;
      const k = clean.toLowerCase();
      if (!symMap.has(k)) {
        const s = { name: clean, type, isArray: false, size: null, isConst: false, constVal: null, iol: 'L', ...extra };
        symMap.set(k, s);
        symList.push(s);
      } else if (extra.iol && symMap.get(k).iol === 'L') {
        symMap.get(k).iol = extra.iol;
      }
    };

    const noComments = stripCComments(rawSrc);
    // Extract #define constants
    for (const m of noComments.matchAll(/^\s*#define\s+([A-Za-z_][A-Za-z0-9_]*)\s+([^\n]+)/gm)) {
      const val = m[2].trim();
      addSym(m[1], val.includes('.') ? 'FLOAT' : 'INT', { isConst: true, constVal: val });
    }
    let bodySrc = noComments.replace(/^\s*#[^\n]*/gm, '').trim();
    const subprograms = [];

    function mapCType(raw) {
      const t = raw.toLowerCase();
      if (t === 'float' || t === 'double') return 'FLOAT';
      if (t === 'char') return 'CHAR';
      if (t === 'bool') return 'BOOL';
      if (t === 'void') return 'VOID';
      return 'INT';
    }

    // Extract helper functions before main()
    const fnRe = /\b(int|float|double|char|bool|void)\s+([A-Za-z_][A-Za-z0-9_]*)\s*\(([^)]*)\)\s*\{/g;
    let fnM;
    while ((fnM = fnRe.exec(bodySrc)) !== null) {
      const fnName = fnM[2];
      if (fnName === 'main') continue;
      const openB = fnM.index + fnM[0].length - 1;
      const closeB = findBalanced(bodySrc, openB, '{', '}');
      if (closeB <= openB) continue;
      const fnBodyStr = bodySrc.slice(openB + 1, closeB);
      const rawParams = fnM[3].trim();
      const params = (!rawParams || rawParams === 'void') ? [] : splitTopLevelCommas(rawParams).map((p) => {
        const pm = p.trim().match(/^(?:const\s+)?(int|float|double|char|bool)\s*\*?\s*([A-Za-z_][A-Za-z0-9_]*)/);
        return pm ? { name: pm[2], type: mapCType(pm[1]) } : null;
      }).filter(Boolean);
      const subParsed = parseCSource(fnBodyStr, true);
      subprograms.push({
        id: `sp_${fnName}`,
        name: fnName,
        params,
        returnType: mapCType(fnM[1]),
        symList: subParsed.symList,
        body: subParsed.body,
      });
      fnRe.lastIndex = closeB + 1;
    }

    // Extract int main(...) { ... } if present
    const mainMatch = bodySrc.match(/\b(?:int|void)\s+main\s*\([^)]*\)\s*\{/);
    if (mainMatch) {
      const braceOpen = mainMatch.index + mainMatch[0].length - 1;
      const braceClose = findBalanced(bodySrc, braceOpen, '{', '}');
      if (braceClose > braceOpen) bodySrc = bodySrc.slice(braceOpen + 1, braceClose);
    }

    function parseBlock(src) {
      const stmts = [];
      let i = 0;
      const len = src.length;
      const skipWs = () => { while (i < len && /\s/.test(src[i])) i++; };

      function readStatementOrBlock() {
        skipWs();
        if (i >= len) return [];
        if (src[i] === '{') {
          const end = findBalanced(src, i, '{', '}');
          if (end < 0) throw new Error('Parentesi graffa "{" non chiusa nel codice C.');
          const inner = src.slice(i + 1, end);
          i = end + 1;
          return parseBlock(inner);
        }
        const one = readSingle();
        return one ? (Array.isArray(one) ? one : [one]) : [];
      }

      function readUntilSemi() {
        let start = i;
        let quote = null;
        let paren = 0;
        while (i < len) {
          const ch = src[i];
          if (quote) {
            if (ch === '\\') { i += 2; continue; }
            if (ch === quote) quote = null;
            i++; continue;
          }
          if (ch === '"' || ch === "'") { quote = ch; i++; continue; }
          if (ch === '(') paren++;
          else if (ch === ')') paren = Math.max(0, paren - 1);
          else if (ch === ';' && paren === 0) {
            const text = src.slice(start, i).trim();
            i++;
            return text;
          }
          i++;
        }
        const rest = src.slice(start).trim();
        i = len;
        return rest;
      }

      function readSingle() {
        skipWs();
        if (i >= len) return null;
        if (src[i] === ';') { i++; return null; }

        // Standalone { ... } block (e.g. bool scanf helper)
        if (src[i] === '{') {
          const end = findBalanced(src, i, '{', '}');
          if (end < 0) throw new Error('Parentesi graffa "{" non chiusa.');
          const inner = src.slice(i + 1, end);
          i = end + 1;
          const boolScanf = inner.match(/scanf\([^,]+,\s*&[A-Za-z_]\w*\);\s*([A-Za-z_][A-Za-z0-9_]*(?:\[[^\]]+\])*)\s*=/);
          if (boolScanf) return { kind: 'input', targets: [boolScanf[1].trim()] };
          return parseBlock(inner);
        }

        const rest = src.slice(i);

        // SWITCH (expr) { case v1: ... break; default: ... } -> clean if / else-if / else chain
        let m = rest.match(/^switch\s*\(/);
        if (m) {
          const openP = i + m[0].length - 1;
          const closeP = findBalanced(src, openP, '(', ')');
          if (closeP < 0) throw new Error('Intestazione switch(...) non chiusa.');
          const swExpr = src.slice(openP + 1, closeP).trim();
          i = closeP + 1;
          skipWs();
          if (src[i] !== '{') throw new Error('Corpo switch senza "{".');
          const closeB = findBalanced(src, i, '{', '}');
          if (closeB < 0) throw new Error('Corpo switch non chiuso.');
          const swBody = src.slice(i + 1, closeB);
          i = closeB + 1;

          // Split switch body into case / default clauses
          const clauses = [];
          const clauseRe = /\b(case\s+([^:]+):|default\s*:)/g;
          const matches = [];
          let cm;
          while ((cm = clauseRe.exec(swBody)) !== null) {
            matches.push({ idx: cm.index, end: clauseRe.lastIndex, isDefault: !cm[2], val: cm[2] ? cm[2].trim() : null });
          }
          for (let ci = 0; ci < matches.length; ci++) {
            const curC = matches[ci];
            const nextIdx = ci + 1 < matches.length ? matches[ci + 1].idx : swBody.length;
            const rawChunk = swBody.slice(curC.end, nextIdx).replace(/\bbreak\s*;/g, '');
            const bodyStmts = parseBlock(rawChunk);
            clauses.push({ isDefault: curC.isDefault, val: curC.val, body: bodyStmts });
          }

          let elseChain = [];
          const defClause = clauses.find((c) => c.isDefault);
          if (defClause) elseChain = defClause.body;
          const caseClauses = clauses.filter((c) => !c.isDefault);
          for (let ci = caseClauses.length - 1; ci >= 0; ci--) {
            const c = caseClauses[ci];
            elseChain = [{ kind: 'if', cond: `${swExpr} == ${c.val}`, thenBody: c.body, elseBody: elseChain }];
          }
          return elseChain.length === 1 ? elseChain[0] : (elseChain.length ? elseChain : null);
        }

        // IF / ELSE
        m = rest.match(/^if\s*\(/);
        if (m) {
          const openP = i + m[0].length - 1;
          const closeP = findBalanced(src, openP, '(', ')');
          if (closeP < 0) throw new Error('Condizione if(...) non chiusa.');
          const cond = src.slice(openP + 1, closeP).trim();
          i = closeP + 1;
          const thenBody = readStatementOrBlock();
          skipWs();
          let elseBody = [];
          if (/^else\b/.test(src.slice(i))) {
            i += 4;
            elseBody = readStatementOrBlock();
          }
          // Recognize classic C input guard: `if (scanf("...", &x) != 1) { return 1; }` -> clean Input block!
          const guardScanf = cond.match(/^!?\s*scanf\s*\((.+)\)(?:\s*(?:!=|==|<|<=)\s*\d+)?$/);
          if (guardScanf && thenBody.length === 0 && elseBody.length === 0) {
            const args = splitTopLevelCommas(guardScanf[1]);
            const targets = args.slice(1).map((a) => a.replace(/^&\s*/, '').trim()).filter(Boolean);
            targets.forEach((t) => addSym(t.split('[')[0].trim(), 'INT', { iol: 'I' }));
            if (targets.length) return { kind: 'input', targets };
          }
          return { kind: 'if', cond, thenBody, elseBody };
        }

        // FOR
        m = rest.match(/^for\s*\(/);
        if (m) {
          const openP = i + m[0].length - 1;
          const closeP = findBalanced(src, openP, '(', ')');
          if (closeP < 0) throw new Error('Intestazione for(...) non chiusa.');
          const hdr = src.slice(openP + 1, closeP);
          i = closeP + 1;
          const parts = splitTopLevel(hdr, ';');
          if (parts.length !== 3) throw new Error(`Intestazione for non valida: "for (${hdr})"`);
          let init = parts[0];
          const declInFor = init.match(/^(?:(?:unsigned|signed|long|short)\s+)*(?:int|size_t|ptrdiff_t|float|double|char)\s+(.+)$/);
          if (declInFor) {
            const vName = declInFor[1].split('=')[0].trim();
            addSym(vName, 'INT');
            init = declInFor[1].trim();
          }
          const body = readStatementOrBlock();
          return { kind: 'for', init, cond: parts[1], step: parts[2], body };
        }

        // WHILE
        m = rest.match(/^while\s*\(/);
        if (m) {
          const openP = i + m[0].length - 1;
          const closeP = findBalanced(src, openP, '(', ')');
          if (closeP < 0) throw new Error('Condizione while(...) non chiusa.');
          const cond = src.slice(openP + 1, closeP).trim();
          i = closeP + 1;
          const body = readStatementOrBlock();
          return { kind: 'while', cond, body };
        }

        // DO ... WHILE
        m = rest.match(/^do\b/);
        if (m) {
          i += 2;
          const body = readStatementOrBlock();
          skipWs();
          const wm = src.slice(i).match(/^while\s*\(/);
          if (!wm) throw new Error('Manca "while (...)" alla fine del blocco do.');
          const openP = i + wm[0].length - 1;
          const closeP = findBalanced(src, openP, '(', ')');
          if (closeP < 0) throw new Error('Condizione do-while(...) non chiusa.');
          const cond = src.slice(openP + 1, closeP).trim();
          i = closeP + 1;
          skipWs();
          if (src[i] === ';') i++;
          return { kind: 'dowhile', cond, body };
        }

        const stmt = readUntilSemi();
        if (!stmt) return null;
        if (/^return\b/i.test(stmt)) {
          if (!isSubprogram) return null;
          const expr = stmt.replace(/^return\s*/i, '').trim();
          return { kind: 'return', expr, raw: expr ? `return ${expr}` : 'return' };
        }
        if (/^(setlocale\s*\(|system\s*\(|\(\s*void\s*\)\s*[A-Za-z_]\w*$)/i.test(stmt)) return null;

        // Variable declaration (supports qualifiers, stdint/time/stdio types, structs, pointers, and multiline array/matrix initializers)
        const declM = stmt.match(/^(?:(?:static|volatile|const|unsigned|signed|long|short|register|extern)\s+)*(?:struct\s+[A-Za-z_]\w*|(?:int|float|double|char|bool|size_t|ptrdiff_t|time_t|clock_t|intmax_t|uintmax_t|int8_t|int16_t|int32_t|int64_t|uint8_t|uint16_t|uint32_t|uint64_t|imaxdiv_t|div_t|ldiv_t|fpos_t|sig_atomic_t|FILE|va_list|[A-Z][A-Za-z0-9_]*))\s*(\*+\s*)?([\s\S]+)$/);
        if (declM && !/^\s*\(/.test(declM[2])) {
          const isConst = /\bconst\b/.test(stmt.slice(0, stmt.indexOf(declM[2])));
          const rawTypeToken = stmt.match(/\b(float|double|char|bool)\b/);
          const baseType = rawTypeToken ? mapCType(rawTypeToken[1]) : 'INT';
          const items = splitTopLevelCommas(declM[2]);
          const initStmts = [];
          for (const rawItem of items) {
            const item = rawItem.replace(/^\*+\s*/, '').trim();
            const matInitM = item.match(/^([A-Za-z_][A-Za-z0-9_]*)\s*\[\s*([^\]]*)\s*\]\s*\[\s*([^\]]*)\s*\]\s*=\s*([\s\S]+)$/);
            const matM = item.match(/^([A-Za-z_][A-Za-z0-9_]*)\s*\[\s*([^\]]+)\s*\]\s*\[\s*([^\]]+)\s*\]$/);
            const arrInitM = item.match(/^([A-Za-z_][A-Za-z0-9_]*)\s*\[\s*([^\]]*)\s*\]\s*=\s*([\s\S]+)$/);
            const arrM = item.match(/^([A-Za-z_][A-Za-z0-9_]*)\s*\[\s*([^\]]+)\s*\](?:\s*\[\s*256\s*\])?$/);
            const initM = item.match(/^([A-Za-z_][A-Za-z0-9_]*)\s*=\s*([\s\S]+)$/);
            if (matInitM) {
              const rDim = matInitM[2].trim() || '2';
              const cDim = matInitM[3].trim() || '2';
              addSym(matInitM[1], baseType, { isArray: true, size: `${rDim}][${cDim}` });
              const cleanVal = matInitM[4].replace(/\s*\n\s*/g, ' ').replace(/\{/g, '[').replace(/\}/g, ']').trim();
              initStmts.push({ kind: 'stmt', raw: `${matInitM[1]} = ${cleanVal}` });
            } else if (matM) {
              addSym(matM[1], baseType, { isArray: true, size: `${matM[2].trim()}][${matM[3].trim()}` });
            } else if (arrInitM) {
              const sz = arrInitM[2].trim();
              const isStr = baseType === 'CHAR';
              addSym(arrInitM[1], isStr ? 'STRING' : baseType, isStr ? {} : { isArray: true, size: sz || '10' });
              const cleanVal = arrInitM[3].replace(/\s*\n\s*/g, ' ').replace(/\{/g, '[').replace(/\}/g, ']').trim();
              initStmts.push({ kind: 'stmt', raw: `${arrInitM[1]} = ${cleanVal}` });
            } else if (arrM) {
              if (baseType === 'CHAR' && !item.includes('][')) {
                addSym(arrM[1], 'STRING');
              } else {
                addSym(arrM[1], baseType, { isArray: true, size: arrM[2].trim() });
              }
            } else if (initM) {
              if (isConst && /^-?\d+(?:\.\d+)?$/.test(initM[2].trim())) {
                addSym(initM[1], baseType, { isConst: true, constVal: initM[2].trim() });
              } else {
                addSym(initM[1], baseType);
                initStmts.push({ kind: 'stmt', raw: `${initM[1]} = ${initM[2].trim()}` });
              }
            } else if (/^[A-Za-z_][A-Za-z0-9_]*$/.test(item)) {
              addSym(item, baseType, { isConst });
            }
          }
          return initStmts.length ? initStmts : null;
        }

        // puts(...) / putchar(...)
        const putsM = stmt.match(/^(?:puts|putchar)\s*\((.+)\)$/);
        if (putsM) {
          return { kind: 'output', items: [{ expr: putsM[1].trim() }] };
        }

        // Skip fgets newline strip boilerplate: var[strcspn(var, "\n")] = '\0'
        if (/^[A-Za-z_][A-Za-z0-9_]*\s*\[\s*strcspn\s*\(/.test(stmt)) return null;

        // fgets(buf, size, stdin) -> Input block
        const fgM = stmt.match(/^fgets\s*\(\s*([A-Za-z_][A-Za-z0-9_]*)\s*,[^,]+,\s*stdin\s*\)$/);
        if (fgM) {
          addSym(fgM[1], 'STRING', { iol: 'I' });
          return { kind: 'input', targets: [fgM[1]] };
        }

        // scanf(...)
        const scM = stmt.match(/^scanf\s*\((.+)\)$/);
        if (scM) {
          const args = splitTopLevelCommas(scM[1]);
          const targets = args.slice(1).map((a) => a.replace(/^&\s*/, '').trim()).filter(Boolean);
          targets.forEach((t) => addSym(t.split('[')[0].trim(), 'INT', { iol: 'I' }));
          return targets.length ? { kind: 'input', targets } : null;
        }

        // printf(...)
        const prM = stmt.match(/^printf\s*\((.+)\)$/);
        if (prM) {
          const args = splitTopLevelCommas(prM[1]);
          const items = [];
          if (args.length > 0 && /^".*"$/.test(args[0].trim())) {
            const fmt = args[0].trim().slice(1, -1).replace(/\\n/g, '').replace(/%%/g, '%');
            let argIdx = 1;
            const parts = fmt.split(/(%[+\-#0 ]*[0-9.]*(?:hh|h|ll|l|j|z|t|L)?[diuoxXfFeEgGaAcspn])/);
            for (const p of parts) {
              if (!p) continue;
              if (/^%[+\-#0 ]*[0-9.]*(?:hh|h|ll|l|j|z|t|L)?[diuoxXfFeEgGaAcspn]$/.test(p)) {
                if (argIdx < args.length) {
                  let a = args[argIdx++].trim();
                  const boolTern = a.match(/^\((.+)\s*\?\s*"true"\s*:\s*"false"\)$/);
                  if (boolTern) a = boolTern[1].trim();
                  items.push({ expr: a });
                }
              } else if (p.trim()) {
                items.push({ expr: `"${p.trim()}"` });
              }
            }
            while (argIdx < args.length) items.push({ expr: args[argIdx++].trim() });
          } else {
            args.forEach((a) => items.push({ expr: a }));
          }
          return items.length ? { kind: 'output', items } : null;
        }

        // Strip redundant C casts like (float), (double), (char), (unsigned char) for cleaner flowchart blocks
        const cleaned = stmt.replace(/\(\s*(?:(?:unsigned|signed|const)\s+)?(?:float|double|char|int|size_t)\s*\)\s*/g, '');
        return { kind: 'stmt', raw: cleaned };
      }

      while (i < len) {
        const res = readSingle();
        if (Array.isArray(res)) stmts.push(...res);
        else if (res) stmts.push(res);
      }
      // Merge consecutive pure-prompt Output + Input into a single clean Input block (e.g. "Inserisci una parola: @nome")
      const merged = [];
      for (let k = 0; k < stmts.length; k++) {
        const cur = stmts[k];
        const nxt = stmts[k + 1];
        if (cur && cur.kind === 'output' && cur.items.length === 1 && /^".*"$/.test(cur.items[0].expr.trim()) &&
            nxt && nxt.kind === 'input' && !nxt.prompt) {
          const promptTxt = cur.items[0].expr.trim().slice(1, -1).trim();
          merged.push({ ...nxt, prompt: promptTxt });
          k++;
        } else {
          merged.push(cur);
        }
      }
      return merged;
    }

    const body = parseBlock(bodySrc);
    return { symList, body, subprograms };
  }

  function parsePythonSource(rawSrc) {
    const symMap = new Map();
    const symList = [];
    const addSym = (name, type = 'INT', extra = {}) => {
      const clean = name.trim();
      if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(clean) || KEYWORDS.has(clean.toLowerCase()) || MATH_FUNCS.has(clean.toLowerCase())) return;
      const k = clean.toLowerCase();
      if (!symMap.has(k)) {
        const s = { name: clean, type, isArray: false, size: null, isConst: false, constVal: null, iol: 'L', ...extra };
        symMap.set(k, s);
        symList.push(s);
      } else if (type === 'FLOAT' && symMap.get(k).type === 'INT') {
        symMap.get(k).type = 'FLOAT';
      }
    };

    const stripPyComment = (line) => {
      let quote = null;
      for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        if (quote) {
          if (ch === '\\') { i++; continue; }
          if (ch === quote) quote = null;
        } else if (ch === '"' || ch === "'") quote = ch;
        else if (ch === '#') return line.slice(0, i);
      }
      return line;
    };

    const pyExprToFlow = (expr) => {
      const literals = [];
      let s = expr.replace(/f?"(?:\\.|[^"\\])*"|f?'(?:\\.|[^'\\])*'/g, (m) => { literals.push(m); return `__LIT_${literals.length - 1}__`; });
      s = s.replace(/\bmath\./g, '')
        .replace(/\b([A-Za-z_][A-Za-z0-9_]*)\.(lower|upper|strip)\s*\(\s*\)/g, '$2($1)')
        .replace(/\bTrue\b/g, 'true').replace(/\bFalse\b/g, 'false')
        .replace(/\band\b/g, '&&').replace(/\bor\b/g, '||').replace(/\bnot\s+/g, '!')
        .replace(/\/\//g, '/');
      return s.replace(/__LIT_(\d+)__/g, (_, idx) => literals[Number(idx)]).trim();
    };

    const rawLines = rawSrc.replace(/\r\n/g, '\n').split('\n');
    const lines = [];
    for (const rl of rawLines) {
      const clean = stripPyComment(rl).replace(/\s+$/, '');
      if (!clean.trim()) continue;
      const indent = clean.match(/^(\s*)/)[1].replace(/\t/g, '    ').length;
      lines.push({ indent, text: clean.trim() });
    }

    let idx = 0;
    const subprograms = [];
    function parseIndented(minIndent) {
      const stmts = [];
      while (idx < lines.length && lines[idx].indent >= minIndent) {
        const cur = lines[idx];
        const t = cur.text;

        // Skip imports, pass, and helper def _fmt
        if (/^(import\s|from\s|pass$)/.test(t)) { idx++; continue; }
        if (/^def\s+_fmt\b/.test(t)) {
          const defInd = cur.indent;
          idx++;
          while (idx < lines.length && lines[idx].indent > defInd) idx++;
          continue;
        }
        // Extract user helper functions into subprograms; unwrap def main()
        const defM = t.match(/^def\s+([A-Za-z_]\w*)\s*\(([^)]*)\)\s*:$/);
        if (defM) {
          const defInd = cur.indent;
          const fnName = defM[1];
          const params = defM[2].trim()
            ? splitTopLevelCommas(defM[2]).map((p) => ({ name: p.trim().split(':')[0].split('=')[0].trim(), type: 'INT' })).filter((p) => p.name)
            : [];
          idx++;
          const fnBody = (idx < lines.length && lines[idx].indent > defInd) ? parseIndented(lines[idx].indent) : [];
          if (fnName === 'main') {
            stmts.push(...fnBody);
          } else {
            const hasRet = fnBody.some((st) => st.kind === 'return' || (st.kind === 'stmt' && /^return\b/.test(st.raw || '')));
            subprograms.push({
              id: `sp_${fnName}`,
              name: fnName,
              params,
              returnType: hasRet ? 'INT' : 'VOID',
              symList: [],
              body: fnBody,
            });
          }
          continue;
        }
        // Skip `if __name__ == "__main__":` boilerplate wrapper
        if (/^if\s+__name__\s*==\s*['"]__main__['"]\s*:$/.test(t)) {
          const baseInd = cur.indent;
          idx++;
          while (idx < lines.length && lines[idx].indent > baseInd) idx++;
          continue;
        }
        // sys.stdout.write(...) -> Output
        const stdoutM = t.match(/^sys\.stdout\.write\((.*)\)$/);
        if (stdoutM) {
          idx++;
          stmts.push({ kind: 'output', items: [{ expr: pyExprToFlow(stdoutM[1]) }] });
          continue;
        }

        // IF / ELIF / ELSE
        const ifM = t.match(/^if\s+(.+):$/);
        if (ifM) {
          const baseInd = cur.indent;
          idx++;
          const thenBody = parseIndented(baseInd + 1);
          const rootIf = { kind: 'if', cond: pyExprToFlow(ifM[1]), thenBody, elseBody: [] };
          let tail = rootIf;
          while (idx < lines.length && lines[idx].indent === baseInd) {
            const elifM = lines[idx].text.match(/^elif\s+(.+):$/);
            if (elifM) {
              idx++;
              const nextIf = { kind: 'if', cond: pyExprToFlow(elifM[1]), thenBody: parseIndented(baseInd + 1), elseBody: [] };
              tail.elseBody = [nextIf];
              tail = nextIf;
            } else if (/^else\s*:$/.test(lines[idx].text)) {
              idx++;
              tail.elseBody = parseIndented(baseInd + 1);
              break;
            } else break;
          }
          stmts.push(rootIf);
          continue;
        }

        // FOR v in range(...)
        const forM = t.match(/^for\s+([A-Za-z_][A-Za-z0-9_]*)\s+in\s+range\((.+)\):$/);
        if (forM) {
          const baseInd = cur.indent;
          const v = forM[1];
          addSym(v, 'INT');
          const rArgs = splitTopLevelCommas(forM[2]).map(pyExprToFlow);
          let start = '0', stop = rArgs[0] || 'N', step = '1';
          if (rArgs.length === 2) { start = rArgs[0]; stop = rArgs[1]; }
          else if (rArgs.length >= 3) { start = rArgs[0]; stop = rArgs[1]; step = rArgs[2]; }
          const neg = step.startsWith('-');
          const stepExpr = step === '1' ? `${v}++` : (step === '-1' ? `${v}--` : (neg ? `${v} -= ${step.slice(1)}` : `${v} += ${step}`));
          idx++;
          const body = parseIndented(baseInd + 1);
          stmts.push({ kind: 'for', init: `${v} = ${start}`, cond: `${v} ${neg ? '>' : '<'} ${stop}`, step: stepExpr, body });
          continue;
        }

        // WHILE True: ... if not (cond): break -> DO-WHILE
        if (/^while\s+True\s*:$/.test(t)) {
          const baseInd = cur.indent;
          idx++;
          const body = parseIndented(baseInd + 1);
          const last = body[body.length - 1];
          if (last && last.kind === 'if' && last.thenBody.length === 1 && last.thenBody[0].raw === 'break') {
            body.pop();
            let cond = last.cond.trim();
            if (cond.startsWith('!(') && cond.endsWith(')')) cond = cond.slice(2, -1).trim();
            else if (cond.startsWith('!')) cond = cond.slice(1).trim();
            else cond = `!(${cond})`;
            stmts.push({ kind: 'dowhile', cond, body });
          } else {
            stmts.push({ kind: 'while', cond: 'true', body });
          }
          continue;
        }

        // WHILE cond:
        const whlM = t.match(/^while\s+(.+):$/);
        if (whlM) {
          const baseInd = cur.indent;
          idx++;
          const body = parseIndented(baseInd + 1);
          stmts.push({ kind: 'while', cond: pyExprToFlow(whlM[1]), body });
          continue;
        }

        // print(...)
        const prM = t.match(/^print\((.*)\)$/);
        if (prM) {
          idx++;
          const items = [];
          for (const a of splitTopLevelCommas(prM[1])) {
            const unwrapped = a.match(/^_fmt\((.+)\)$/);
            const rawArg = (unwrapped ? unwrapped[1] : a).trim();
            // Expand Python f-strings: f"Parola {p} e {cat}" -> ["Parola", p, "e", cat]
            const fstrM = rawArg.match(/^f(["'])([\s\S]*)\1$/);
            if (fstrM) {
              const inner = fstrM[2];
              const parts = inner.split(/(\{[^}]+\})/);
              for (const p of parts) {
                if (!p) continue;
                if (p.startsWith('{') && p.endsWith('}')) {
                  items.push({ expr: pyExprToFlow(p.slice(1, -1)) });
                } else if (p.trim()) {
                  items.push({ expr: `"${p.trim().replace(/"/g, '\\"')}"` });
                }
              }
            } else {
              items.push({ expr: pyExprToFlow(rawArg) });
            }
          }
          if (items.length) stmts.push({ kind: 'output', items });
          continue;
        }

        // Top-level Python constant (PEP 8 ALL_CAPS, >=2 chars): e.g. DIM = 5, PI = 3.14
        const pyConstM = minIndent === 0 ? t.match(/^([A-Z][A-Z0-9_]+)\s*=\s*(-?\d+(?:\.\d+)?)$/) : null;
        if (pyConstM) {
          idx++;
          const val = pyConstM[2];
          addSym(pyConstM[1], val.includes('.') ? 'FLOAT' : 'INT', { isConst: true, constVal: val, iol: 'L' });
          continue;
        }

        // Array initialization: vet = [0] * N
        const arrInitM = t.match(/^([A-Za-z_][A-Za-z0-9_]*)\s*=\s*\[\s*([^\]]+)\s*\]\s*\*\s*(.+)$/);
        if (arrInitM) {
          idx++;
          const defVal = arrInitM[2].trim();
          const tp = defVal.includes('.') ? 'FLOAT' : ((defVal === 'True' || defVal === 'False') ? 'BOOL' : (/^['"]/.test(defVal) ? 'CHAR' : 'INT'));
          addSym(arrInitM[1], tp, { isArray: true, size: pyExprToFlow(arrInitM[3]) });
          continue;
        }

        // Input assignment: x = int(input("Prompt")) / float(input("Prompt")) / input("Prompt")
        const inpM = t.match(/^([A-Za-z_][A-Za-z0-9_]*(?:\[[^\]]+\])*)\s*=\s*(?:(int|float)\s*\(\s*input\(([^)]*)\)(?:\.replace\([^)]*\))?\s*\)|input\(([^)]*)\).*|\(input\(\)[^)]*\)\[0\])$/);
        if (inpM) {
          idx++;
          const target = pyExprToFlow(inpM[1]);
          const base = target.split('[')[0].trim();
          const tp = inpM[2] === 'float' ? 'FLOAT' : (inpM[2] === 'int' ? 'INT' : (t.includes('[0]') ? 'CHAR' : (t.includes('in ("1"') ? 'BOOL' : 'STRING')));
          addSym(base, tp, { iol: 'I' });
          const rawPromptArg = (inpM[3] || inpM[4] || '').trim();
          const pm = rawPromptArg.match(/^["']([\s\S]*)["']$/);
          const prompt = pm ? pm[1].trim() : '';
          stmts.push({ kind: 'input', targets: [target], prompt });
          continue;
        }

        // General assignment / statement
        idx++;
        const flowStmt = pyExprToFlow(t);
        const asgn = flowStmt.match(/^([A-Za-z_][A-Za-z0-9_]*(?:\[[^\]]+\])*)\s*([+\-*/%]?=)\s*(.+)$/);
        if (asgn) {
          const base = asgn[1].split('[')[0].trim();
          const rhs = asgn[3].trim();
          const isStrRhs = /^".*"$|^'.*'$|^(?:lower|upper|strip|str|replace)\s*\(/i.test(rhs);
          const tp = isStrRhs
            ? 'STRING'
            : ((rhs === 'true' || rhs === 'false' || /==|!=|<=|>=|<|>|&&|\|\|/.test(rhs))
                ? 'BOOL'
                : ((/\d+\.\d+/.test(rhs) || (rhs.includes('/') && !t.includes('//'))) ? 'FLOAT' : 'INT'));
          addSym(base, tp);
          stmts.push({ kind: 'stmt', raw: `${asgn[1]} ${asgn[2]} ${rhs}` });
        } else {
          stmts.push({ kind: 'stmt', raw: flowStmt });
        }
      }
      return stmts;
    }

    const body = parseIndented(0);
    return { symList, body, subprograms };
  }

  function buildFlowchartFromIR(ir, title = 'Flowchart importato') {
    const nodes = [];
    const edges = [];
    let seq = 1;
    const nid = (p = 'imp') => `${p}_${seq++}`;

    const STYLE = {
      oval:     { w: 160, h: 60,  fill: '#f0f9ff', stroke: '#0284c7', textColor: '#1e293b' },
      rect:     { w: 180, h: 64,  fill: '#eef2ff', stroke: '#4f46e5', textColor: '#1e293b' },
      input:    { w: 180, h: 64,  fill: '#fdf2f8', stroke: '#db2777', textColor: '#1e293b' },
      output:   { w: 200, h: 64,  fill: '#f0fdf4', stroke: '#16a34a', textColor: '#1e293b' },
      diamond:  { w: 180, h: 100, fill: '#fffbeb', stroke: '#d97706', textColor: '#1e293b' },
      for:      { w: 210, h: 66,  fill: '#ecfeff', stroke: '#0891b2', textColor: '#1e293b' },
      call:     { w: 190, h: 64,  fill: '#f5f3ff', stroke: '#7c3aed', textColor: '#1e293b' },
      vartable: { w: 340, h: 140, fill: '#ffffff', stroke: '#475569', textColor: '#0f172a' },
      junction: { w: 12,  h: 12,  fill: '#4f46e5', stroke: '#4f46e5', textColor: '#1e293b' },
    };

    function mkNode(type, text = '', extra = {}) {
      const s = STYLE[type] || STYLE.rect;
      const n = {
        id: nid(type === 'junction' ? 'j' : 'n'),
        type, x: 400, y: 100, width: s.w, height: s.h,
        text, fill: s.fill, stroke: s.stroke, strokeWidth: 2, textColor: s.textColor, fontSize: 14,
        ...extra,
      };
      if (type === 'diamond') { n.truePort = extra.truePort || 'right'; n.falsePort = extra.falsePort || 'left'; }
      nodes.push(n);
      return n;
    }

    function mkEdge(from, fromPort, to, toPort, extra = {}) {
      const e = {
        id: nid('e'), from, fromPort, to, toPort,
        label: '', branch: null, stroke: '#475569', strokeWidth: 2,
        style: 'orthogonal', dashed: false, arrow: 'inherit', isReturn: false,
        ...extra,
      };
      edges.push(e);
      return e;
    }

    // Group variables by (type, isConst, isArray) for a crisp, readable Tabella Variabili
    if (ir.symList && ir.symList.length > 0) {
      const rows = ir.symList.map((s) => ({
        nome: s.isConst && s.constVal !== null ? `${s.name} = ${s.constVal}` : (s.isArray ? `${s.name}[${s.size}]` : s.name),
        tipo: s.type,
        vc: s.isConst ? 'C' : 'V',
        iol: s.iol || 'L',
      }));
      mkNode('vartable', '', { rows, height: Math.max(96, 56 + rows.length * 28) });
    }

    const startNode = mkNode('oval', 'INIZIO');

    function lowerBlock(stmts, prevId, prevPort, prevExtra = {}) {
      let curId = prevId;
      let curPort = prevPort;
      let curExtra = prevExtra;

      for (const s of stmts) {
        if (s.kind === 'call') {
          const n = mkNode('call', s.raw);
          mkEdge(curId, curPort, n.id, 'top', curExtra);
          curId = n.id; curPort = 'bottom'; curExtra = {};
        } else if (s.kind === 'break' || s.kind === 'continue' || s.kind === 'return') {
          const n = mkNode('rect', s.raw || s.kind);
          mkEdge(curId, curPort, n.id, 'top', curExtra);
          curId = n.id; curPort = 'bottom'; curExtra = {};
        } else if (s.kind === 'stmt') {
          const isSubCall = (ir.subprograms || []).some((sp) => new RegExp(`\\b${sp.name}\\s*\\(`).test(s.raw));
          const n = mkNode(isSubCall ? 'call' : 'rect', s.raw);
          mkEdge(curId, curPort, n.id, 'top', curExtra);
          curId = n.id; curPort = 'bottom'; curExtra = {};
        } else if (s.kind === 'input') {
          const rawTrig = (typeof window !== 'undefined' && window.FlowSettings?.get?.().varTriggerChar) || '@';
          const trig = rawTrig === 'none' ? '' : rawTrig;
          const inputLabel = (s.prompt && trig)
            ? `${s.prompt} ${s.targets.map((t) => `${trig}${t}`).join(', ')}`
            : s.targets.join(', ');
          const n = mkNode('input', inputLabel);
          mkEdge(curId, curPort, n.id, 'top', curExtra);
          curId = n.id; curPort = 'bottom'; curExtra = {};
        } else if (s.kind === 'output') {
          const n = mkNode('output', s.items.map((it) => it.expr).join(', '));
          mkEdge(curId, curPort, n.id, 'top', curExtra);
          curId = n.id; curPort = 'bottom'; curExtra = {};
        } else if (s.kind === 'if') {
          const d = mkNode('diamond', s.cond, { truePort: 'right', falsePort: 'left' });
          mkEdge(curId, curPort, d.id, 'top', curExtra);
          const j = mkNode('junction', '');
          if (s.thenBody && s.thenBody.length > 0) {
            const tEnd = lowerBlock(s.thenBody, d.id, 'right', { branch: 'V', label: 'V' });
            mkEdge(tEnd.id, tEnd.port, j.id, 'right', tEnd.extra);
          } else {
            mkEdge(d.id, 'right', j.id, 'right', { branch: 'V', label: 'V' });
          }
          if (s.elseBody && s.elseBody.length > 0) {
            const eEnd = lowerBlock(s.elseBody, d.id, 'left', { branch: 'F', label: 'F' });
            mkEdge(eEnd.id, eEnd.port, j.id, 'left', eEnd.extra);
          } else {
            mkEdge(d.id, 'left', j.id, 'left', { branch: 'F', label: 'F' });
          }
          curId = j.id; curPort = 'bottom'; curExtra = {};
        } else if (s.kind === 'for') {
          const f = mkNode('for', `${s.init}; ${s.cond}; ${s.step}`);
          mkEdge(curId, curPort, f.id, 'top', curExtra);
          if (s.body && s.body.length > 0) {
            const bEnd = lowerBlock(s.body, f.id, 'bottom', {});
            mkEdge(bEnd.id, bEnd.port, f.id, 'left', { ...bEnd.extra, isReturn: true });
          } else {
            mkEdge(f.id, 'bottom', f.id, 'left', { isReturn: true });
          }
          curId = f.id; curPort = 'right'; curExtra = {};
        } else if (s.kind === 'while') {
          const d = mkNode('diamond', s.cond, { truePort: 'bottom', falsePort: 'right' });
          mkEdge(curId, curPort, d.id, 'top', curExtra);
          if (s.body && s.body.length > 0) {
            const bEnd = lowerBlock(s.body, d.id, 'bottom', { branch: 'V', label: 'V' });
            mkEdge(bEnd.id, bEnd.port, d.id, 'left', { ...bEnd.extra, isReturn: true });
          } else {
            mkEdge(d.id, 'bottom', d.id, 'left', { branch: 'V', label: 'V', isReturn: true });
          }
          curId = d.id; curPort = 'right'; curExtra = { branch: 'F', label: 'F' };
        } else if (s.kind === 'dowhile') {
          const jTop = mkNode('junction', '');
          mkEdge(curId, curPort, jTop.id, 'top', curExtra);
          const bEnd = (s.body && s.body.length > 0)
            ? lowerBlock(s.body, jTop.id, 'bottom', {})
            : { id: jTop.id, port: 'bottom', extra: {} };
          const d = mkNode('diamond', s.cond, { truePort: 'left', falsePort: 'bottom' });
          mkEdge(bEnd.id, bEnd.port, d.id, 'top', bEnd.extra);
          mkEdge(d.id, 'left', jTop.id, 'left', { branch: 'V', label: 'V', isReturn: true });
          curId = d.id; curPort = 'bottom'; curExtra = { branch: 'F', label: 'F' };
        }
      }

      return { id: curId, port: curPort, extra: curExtra };
    }

    const endLink = lowerBlock(ir.body || [], startNode.id, 'bottom', {});
    const fineNode = mkNode('oval', 'FINE');
    mkEdge(endLink.id, endLink.port, fineNode.id, 'top', endLink.extra);

    const builtSubprograms = [];
    for (const sp of ir.subprograms || []) {
      const subDoc = buildFlowchartFromIR({ symList: sp.symList || [], body: sp.body || [], subprograms: [] }, sp.name);
      builtSubprograms.push({
        id: sp.id || `sp_${sp.name}`,
        name: sp.name,
        params: sp.params || [],
        returnType: sp.returnType || 'VOID',
        returnExpr: sp.returnExpr || '',
        nodes: subDoc.nodes,
        edges: subDoc.edges,
      });
    }

    return {
      format: 'flowdraw',
      version: 3,
      title,
      problemText: '',
      arrowMode: 'auto',
      nodes,
      edges,
      ...(builtSubprograms.length ? { subprograms: builtSubprograms } : {}),
    };
  }

  function parseJsSource(rawSrc) {
    const symMap = new Map();
    const symList = [];
    const addSym = (name, type = 'INT', extra = {}) => {
      const clean = name.trim();
      if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(clean) || KEYWORDS.has(clean.toLowerCase())) return;
      const k = clean.toLowerCase();
      if (!symMap.has(k)) {
        const s = { name: clean, type, isArray: false, size: null, isConst: false, constVal: null, iol: 'L', ...extra };
        symMap.set(k, s);
        symList.push(s);
      }
    };

    const normJsExpr = (e) => String(e || '').replace(/===/g, '==').replace(/!==/g, '!=').trim();
    const noComments = stripCComments(rawSrc).trim();

    function parseJsBlock(src) {
      const stmts = [];
      let i = 0;
      const len = src.length;
      const skipWs = () => { while (i < len && /\s/.test(src[i])) i++; };

      function readJsBlockOrSingle() {
        skipWs();
        if (i >= len) return [];
        if (src[i] === '{') {
          const end = findBalanced(src, i, '{', '}');
          if (end < 0) throw new Error('Parentesi graffa "{" non chiusa nel codice JS.');
          const inner = src.slice(i + 1, end);
          i = end + 1;
          return parseJsBlock(inner);
        }
        const one = readJsSingle();
        return one ? (Array.isArray(one) ? one : [one]) : [];
      }

      function readJsStmt() {
        const start = i;
        let quote = null, paren = 0, brace = 0, bracket = 0;
        while (i < len) {
          const ch = src[i];
          if (quote) {
            if (ch === '\\') { i += 2; continue; }
            if (ch === quote) quote = null;
            i++; continue;
          }
          if (ch === '"' || ch === "'" || ch === '`') { quote = ch; i++; continue; }
          if (ch === '(') paren++;
          else if (ch === ')') paren = Math.max(0, paren - 1);
          else if (ch === '{') brace++;
          else if (ch === '}') brace = Math.max(0, brace - 1);
          else if (ch === '[') bracket++;
          else if (ch === ']') bracket = Math.max(0, bracket - 1);
          else if (ch === ';' && paren === 0 && brace === 0 && bracket === 0) {
            const text = src.slice(start, i).trim();
            i++;
            return text;
          }
          i++;
        }
        const rest = src.slice(start).trim();
        i = len;
        return rest;
      }

      function readJsSingle() {
        skipWs();
        if (i >= len) return null;
        if (src[i] === ';') { i++; return null; }
        const rest = src.slice(i);
        let m;

        // DO ... WHILE
        m = rest.match(/^do\b/);
        if (m) {
          i += 2;
          const body = readJsBlockOrSingle();
          skipWs();
          const wm = src.slice(i).match(/^while\s*\(/);
          if (!wm) throw new Error('Manca "while (...)" alla fine del blocco do in JS.');
          const openP = i + wm[0].length - 1;
          const closeP = findBalanced(src, openP, '(', ')');
          if (closeP < 0) throw new Error('Condizione do-while(...) non chiusa in JS.');
          const cond = normJsExpr(src.slice(openP + 1, closeP));
          i = closeP + 1;
          skipWs();
          if (src[i] === ';') i++;
          return { kind: 'dowhile', cond, body };
        }

        // SWITCH
        m = rest.match(/^switch\s*\(/);
        if (m) {
          const openP = i + m[0].length - 1;
          const closeP = findBalanced(src, openP, '(', ')');
          if (closeP < 0) throw new Error('Intestazione switch(...) non chiusa in JS.');
          const swExpr = normJsExpr(src.slice(openP + 1, closeP));
          i = closeP + 1;
          skipWs();
          if (src[i] !== '{') throw new Error('Corpo switch senza "{" in JS.');
          const closeB = findBalanced(src, i, '{', '}');
          if (closeB < 0) throw new Error('Corpo switch non chiuso in JS.');
          const swBody = src.slice(i + 1, closeB);
          i = closeB + 1;

          const clauses = [];
          const clauseRe = /\b(case\s+([^:]+):|default\s*:)/g;
          const matches = [];
          let cm;
          while ((cm = clauseRe.exec(swBody)) !== null) {
            matches.push({ idx: cm.index, end: clauseRe.lastIndex, isDefault: !cm[2], val: cm[2] ? normJsExpr(cm[2]) : null });
          }
          for (let ci = 0; ci < matches.length; ci++) {
            const curC = matches[ci];
            const nextIdx = ci + 1 < matches.length ? matches[ci + 1].idx : swBody.length;
            const rawChunk = swBody.slice(curC.end, nextIdx).replace(/\bbreak\s*;?/g, '');
            clauses.push({ isDefault: curC.isDefault, val: curC.val, body: parseJsBlock(rawChunk) });
          }
          let elseChain = [];
          const defClause = clauses.find((c) => c.isDefault);
          if (defClause) elseChain = defClause.body;
          const caseClauses = clauses.filter((c) => !c.isDefault);
          for (let ci = caseClauses.length - 1; ci >= 0; ci--) {
            const c = caseClauses[ci];
            elseChain = [{ kind: 'if', cond: `${swExpr} == ${c.val}`, thenBody: c.body, elseBody: elseChain }];
          }
          return elseChain.length === 1 ? elseChain[0] : (elseChain.length ? elseChain : null);
        }

        // IF / ELSE
        m = rest.match(/^if\s*\(/);
        if (m) {
          const openP = i + m[0].length - 1;
          const closeP = findBalanced(src, openP, '(', ')');
          if (closeP < 0) throw new Error('Condizione if(...) non chiusa.');
          const cond = normJsExpr(src.slice(openP + 1, closeP));
          i = closeP + 1;
          const thenBody = readJsBlockOrSingle();
          skipWs();
          let elseBody = [];
          if (/^else\b/.test(src.slice(i))) {
            i += 4;
            elseBody = readJsBlockOrSingle();
          }
          return { kind: 'if', cond, thenBody, elseBody };
        }

        // WHILE
        m = rest.match(/^while\s*\(/);
        if (m) {
          const openP = i + m[0].length - 1;
          const closeP = findBalanced(src, openP, '(', ')');
          if (closeP < 0) throw new Error('Condizione while(...) non chiusa.');
          const cond = normJsExpr(src.slice(openP + 1, closeP));
          i = closeP + 1;
          const body = readJsBlockOrSingle();
          return { kind: 'while', cond, body };
        }

        // FOR
        m = rest.match(/^for\s*\(/);
        if (m) {
          const openP = i + m[0].length - 1;
          const closeP = findBalanced(src, openP, '(', ')');
          if (closeP < 0) throw new Error('Intestazione for(...) non chiusa.');
          const hdr = src.slice(openP + 1, closeP);
          i = closeP + 1;
          const body = readJsBlockOrSingle();
          const parts = splitTopLevel(hdr, ';');
          let init = normJsExpr(parts[0] || '');
          const declInFor = init.match(/^(?:let|var|const)\s+(.+)$/);
          if (declInFor) {
            init = declInFor[1].trim();
            const vn = init.split('=')[0].trim();
            addSym(vn, 'INT');
          }
          return { kind: 'for', init, cond: normJsExpr(parts[1] || ''), step: normJsExpr(parts[2] || ''), body };
        }

        const s = readJsStmt();
        if (!s) return null;
        const consoleM = s.match(/^console\.(?:log|table|info|warn|error)\s*\(([\s\S]+)\)$/);
        if (consoleM) {
          const items = splitTopLevelCommas(consoleM[1]).map((a) => ({ expr: normJsExpr(a) }));
          return { kind: 'output', items };
        }
        // JS 2D matrix declaration: const m = Array.from({ length: R }, () => new Array(C).fill(0))
        const matDeclM = s.match(/^(?:const|let|var)\s+([A-Za-z_][A-Za-z0-9_]*)\s*=\s*Array\.from\(\s*\{\s*length\s*:\s*([^}]+)\}\s*,\s*\(\)\s*=>\s*(?:new\s+)?Array\(([^)]+)\)\.fill\(([^)]*)\)\s*\)$/);
        if (matDeclM) {
          const defV = matDeclM[4].trim();
          const tp = defV === 'false' || defV === 'true' ? 'BOOL' : (/^['"]/.test(defV) ? 'STRING' : 'INT');
          addSym(matDeclM[1], tp, { isArray: true, size: `${normJsExpr(matDeclM[2])}][${normJsExpr(matDeclM[3])}` });
          return null;
        }
        // JS 1D array declaration: const v = new Array(N).fill(0)
        const arrDeclM = s.match(/^(?:const|let|var)\s+([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(?:new\s+)?Array\(([^)]+)\)\.fill\(([^)]*)\)$/);
        if (arrDeclM) {
          const defV = arrDeclM[3].trim();
          const tp = defV === 'false' || defV === 'true' ? 'BOOL' : (/^['"]/.test(defV) ? 'STRING' : 'INT');
          addSym(arrDeclM[1], tp, { isArray: true, size: normJsExpr(arrDeclM[2]) });
          return null;
        }
        // JS prompt(...) input assignment (with or without const/let/var)
        const promptAsgnM = s.match(/^(?:(?:const|let|var)\s+)?([A-Za-z_][A-Za-z0-9_]*(?:\s*\[[^\]]+\])*)\s*=\s*([\s\S]*\bprompt\s*\([\s\S]*)$/);
        if (promptAsgnM) {
          const target = normJsExpr(promptAsgnM[1]);
          const rhsRaw = promptAsgnM[2];
          const base = target.split('[')[0].trim();
          let tp = 'STRING';
          if (/\bparseFloat\b/.test(rhsRaw)) tp = 'FLOAT';
          else if (/\bparseInt\b|\bNumber\b/.test(rhsRaw)) tp = 'INT';
          else if (/\.test\s*\(/.test(rhsRaw)) tp = 'BOOL';
          else if (/\[\s*0\s*\]\s*$/.test(rhsRaw)) tp = 'CHAR';
          addSym(base, tp, { iol: 'I' });
          return { kind: 'input', targets: [target] };
        }
        const declM = s.match(/^(?:const|let|var)\s+([A-Za-z_][A-Za-z0-9_]*)\s*=\s*([\s\S]+)$/);
        if (declM) {
          const isConst = /^const\b/.test(s) && /^[A-Z][A-Z0-9_]*$/.test(declM[1]);
          const rhs = normJsExpr(declM[2].replace(/\s*\n\s*/g, ' '));
          const tp = /^["'`]/.test(rhs) ? 'STRING' : (/^(true|false)$/.test(rhs) ? 'BOOL' : (/\d+\.\d+/.test(rhs) ? 'FLOAT' : 'INT'));
          if (isConst && /^-?\d+(?:\.\d+)?$/.test(rhs)) {
            addSym(declM[1], tp, { isConst: true, constVal: rhs });
            return null;
          }
          addSym(declM[1], tp);
          return { kind: 'stmt', raw: `${declM[1]} = ${rhs}` };
        }
        let rawClean = normJsExpr(s.replace(/\s*\n\s*/g, ' '));
        rawClean = rawClean.replace(/\bMath\.trunc\((.+)\)$/, '$1');
        return { kind: 'stmt', raw: rawClean };
      }

      while (i < len) {
        const res = readJsSingle();
        if (Array.isArray(res)) stmts.push(...res);
        else if (res) stmts.push(res);
      }
      return stmts;
    }

    return { symList, body: parseJsBlock(noComments) };
  }

  function importFromCode(source, lang = 'auto', title = 'Flowchart da codice') {
    const src = String(source || '').trim();
    if (!src) return makeError('Incolla del codice C, Python o JavaScript prima di convertire.');
    const detected = lang === 'auto'
      ? (/(#include|\bint\s+main\b|\bscanf\s*\(|\bprintf\s*\()/m.test(src)
          ? 'c'
          : (/\b(?:const|let|var)\s+[A-Za-z_]|\bconsole\.(?:log|table)\b|=>|\bPromise\./.test(src)
              ? 'javascript'
              : 'python'))
      : lang;

    // Basic syntax validation before parsing so invalid code reports a clear error
    if (detected === 'c' || detected === 'javascript') {
      const stripped = src
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .replace(/\/\/[^\n]*/g, '')
        .replace(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`/g, '');
      let braceDepth = 0;
      for (let i = 0; i < stripped.length; i++) {
        if (stripped[i] === '{') braceDepth++;
        else if (stripped[i] === '}') {
          braceDepth--;
          if (braceDepth < 0) return makeError('Errore di sintassi: parentesi graffa \'}\' in eccesso.');
        }
      }
      if (braceDepth > 0) {
        return makeError('Errore di sintassi: parentesi graffa \'{\' non chiusa.');
      }
    } else if (detected === 'python') {
      const pyLines = src.split(/\r?\n/);
      for (let i = 0; i < pyLines.length; i++) {
        const clean = pyLines[i].replace(/#.*$/, '').trim();
        if (!clean) continue;
        if (/^(?:if|elif|while|for)\b/.test(clean) || /^else\b/.test(clean)) {
          if (!clean.endsWith(':')) {
            return makeError(`Errore di sintassi Python alla riga ${i + 1}: manca ':' alla fine di "${clean}".`);
          }
        }
      }
    }

    try {
      const ir = detected === 'c'
        ? parseCSource(src)
        : (detected === 'javascript' ? parseJsSource(src) : parsePythonSource(src));
      if (!ir.body || ir.body.length === 0) {
        return makeError('Nessuna istruzione riconosciuta nel codice inserito.');
      }
      // Auto-declare ONLY genuine variable identifiers (skip function calls, member props, types, macros, and stdlib names)
      const IGNORE_SCAN = new Set([
        ...KEYWORDS, ...ALL_STD_FUNCS,
        'static', 'volatile', 'const', 'let', 'var', 'struct', 'typedef', 'unsigned', 'signed', 'long', 'short', 'sizeof',
        'size_t', 'time_t', 'clock_t', 'intmax_t', 'imaxdiv_t', 'div_t', 'fpos_t', 'sig_atomic_t', 'file', 'va_list', 'stdout', 'stdin', 'stderr',
        'errno', 'sigint', 'lc_all', 'os', 'sys', 're', 'json', 'path', 'collections', 'itertools', 'functools', 'lambda', 'def', 'for', 'in', 'if', 'else', 'while', 'return',
        'console', 'object', 'array', 'number', 'string', 'promise', 'encodeuricomponent', 'decodeuricomponent', 'undefined',
      ]);
      const known = new Set(ir.symList.map((s) => s.name.toLowerCase()));
      const scanExpr = (ex) => {
        const stripped = String(ex || '').replace(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`/g, '');
        const re = /([.>-]\s*)?([A-Za-z_][A-Za-z0-9_]*)(\s*\()?/g;
        let m;
        while ((m = re.exec(stripped)) !== null) {
          if (m[1] || m[3]) continue;
          const id = m[2];
          const low = id.toLowerCase();
          if (/^[A-Z0-9_]{2,}$/.test(id)) continue;
          if (!known.has(low) && !IGNORE_SCAN.has(low)) {
            known.add(low);
            ir.symList.push({ name: id, type: 'INT', isArray: false, size: null, isConst: false, constVal: null, iol: 'L' });
          }
        }
      };
      const scanBlock = (stmts) => {
        for (const s of stmts) {
          if (s.kind === 'stmt') scanExpr(s.raw);
          else if (s.kind === 'input') s.targets.forEach(scanExpr);
          else if (s.kind === 'output') s.items.forEach((it) => scanExpr(it.expr));
          else if (s.kind === 'if') { scanExpr(s.cond); scanBlock(s.thenBody); scanBlock(s.elseBody); }
          else if (s.kind === 'for') { scanExpr(s.init); scanExpr(s.cond); scanExpr(s.step); scanBlock(s.body); }
          else if (s.kind === 'while' || s.kind === 'dowhile') { scanExpr(s.cond); scanBlock(s.body); }
        }
      };
      scanBlock(ir.body);

      const doc = buildFlowchartFromIR(ir, title);
      return { ok: true, doc, lang: detected };
    } catch (err) {
      return makeError(err.message || String(err));
    }
  }

  const generators = {
    c: generateC,
    python: generatePython,
    pseudocode: generatePseudocode,
    javascript: generateJS,
  };

  function generate(doc, lang = 'c', opts = {}) {
    const compiled = compileToIR(doc);
    if (!compiled.ok) return compiled;
    const gen = generators[lang];
    if (!gen) return makeError(`Linguaggio non supportato: ${lang}`);
    const out = gen(compiled.ir, opts);
    return {
      ok: true,
      code: out.code,
      lineMap: out.lineMap,
      ir: compiled.ir,
    };
  }

  window.FlowCodegen = {
    compileToIR,
    generators,
    generate,
    exportMermaid,
    importFromCode,
    preprocessExprOperators,
    splitTopLevelCommas,
    splitTopLevelStatements,
  };
})();
