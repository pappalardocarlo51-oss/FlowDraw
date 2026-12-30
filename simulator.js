(() => {
  'use strict';

  const MAX_STEPS_GUARD = 25000;
  let rngState = (Date.now() & 0x7fffffff) || 12345;
  const simClockStart = Date.now();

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
      if ('()[],.:'.includes(ch)) {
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
  function evalExpression(exprStr, env, symMap, rtCtx = null) {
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

    function nextRandInt() {
      rngState = (Math.imul(rngState, 1103515245) + 12345) & 0x7fffffff;
      return (rngState >> 16) & 0x7fff; // 0..32767 (RAND_MAX)
    }

    function callStdFunc(name, args) {
      const fn = name.toLowerCase();
      if (rtCtx && rtCtx.subprograms && rtCtx.subprograms.has(fn)) {
        return rtCtx.execSubprogram(rtCtx.subprograms.get(fn), args);
      }
      // Safe non-throwing numeric projection so string functions (lower, upper, strlen, strcmp, etc.) never fail!
      const nums = args.map((a) => {
        if (typeof a === 'number') return a;
        if (typeof a === 'boolean') return a ? 1 : 0;
        if (typeof a === 'string') {
          const n = Number(a.trim().replace(',', '.'));
          return Number.isNaN(n) ? 0 : n;
        }
        return 0;
      });
      const str0 = args.length > 0 ? String(args[0]) : '';
      const str1 = args.length > 1 ? String(args[1]) : '';
      const ch0 = typeof args[0] === 'number' ? String.fromCharCode(args[0]) : (str0[0] || '');

      switch (fn) {
        // --- Time & Random (time.h, stdlib.h, Python random, JS Math.random) ---
        case 'time':      return Math.floor(Date.now() / 1000);
        case 'clock':     return Date.now() - simClockStart;
        case 'difftime':  return (nums[0] || 0) - (nums[1] || 0);
        case 'srand': {
          const seed = Math.trunc(nums[0] || Date.now());
          rngState = (seed & 0x7fffffff) || 1;
          return 0;
        }
        case 'rand':      return nextRandInt();
        case 'random':    return Math.random();
        case 'randint': {
          const lo = Math.ceil(nums[0] || 0);
          const hi = Math.floor(nums[1] || 100);
          return lo + Math.floor(Math.random() * (hi - lo + 1));
        }
        case 'uniform': {
          const lo = nums[0] || 0;
          const hi = nums[1] || 1;
          return lo + Math.random() * (hi - lo);
        }

        // --- Math (math.h, stdlib.h, Python math, JS Math) ---
        case 'sqrt':
          if (nums[0] < 0) throw new Error('Radice quadrata di un numero negativo!');
          return Math.sqrt(nums[0]);
        case 'cbrt':      return Math.cbrt(nums[0]);
        case 'pow':       return Math.pow(nums[0], nums[1]);
        case 'abs':
        case 'fabs':
        case 'fabsf':
        case 'fabsl':
        case 'labs':
        case 'llabs':
        case 'imaxabs':   return Math.abs(nums[0]);
        case 'sin':       return Math.sin(nums[0]);
        case 'cos':       return Math.cos(nums[0]);
        case 'tan':       return Math.tan(nums[0]);
        case 'asin':      return Math.asin(nums[0]);
        case 'acos':      return Math.acos(nums[0]);
        case 'atan':      return Math.atan(nums[0]);
        case 'atan2':     return Math.atan2(nums[0], nums[1]);
        case 'sinh':      return Math.sinh(nums[0]);
        case 'cosh':      return Math.cosh(nums[0]);
        case 'tanh':      return Math.tanh(nums[0]);
        case 'asinh':     return Math.asinh(nums[0]);
        case 'acosh':     return Math.acosh(nums[0]);
        case 'atanh':     return Math.atanh(nums[0]);
        case 'log':
          if (nums[0] <= 0) throw new Error('Logaritmo di un numero <= 0!');
          return Math.log(nums[0]);
        case 'log10':
          if (nums[0] <= 0) throw new Error('Logaritmo in base 10 di un numero <= 0!');
          return Math.log10(nums[0]);
        case 'log2':
          if (nums[0] <= 0) throw new Error('Logaritmo in base 2 di un numero <= 0!');
          return Math.log2(nums[0]);
        case 'log1p':     return Math.log1p(nums[0]);
        case 'exp':       return Math.exp(nums[0]);
        case 'exp2':      return Math.pow(2, nums[0]);
        case 'expm1':     return Math.expm1(nums[0]);
        case 'floor':     return Math.floor(nums[0]);
        case 'ceil':      return Math.ceil(nums[0]);
        case 'trunc':     return Math.trunc(nums[0]);
        case 'round':
        case 'lround':
        case 'llround':
        case 'nearbyint':
        case 'rint':      return Math.round(nums[0]);
        case 'fmod':
        case 'remainder': return nums[1] === 0 ? 0 : nums[0] % nums[1];
        case 'fma':       return nums[0] * nums[1] + nums[2];
        case 'fmax':
        case 'max':       return nums.length ? Math.max(...nums) : 0;
        case 'fmin':
        case 'min':       return nums.length ? Math.min(...nums) : 0;
        case 'fdim':      return Math.max(nums[0] - nums[1], 0);
        case 'hypot':     return Math.hypot(...nums);
        case 'copysign':  return Math.sign(nums[1]) < 0 ? -Math.abs(nums[0]) : Math.abs(nums[0]);
        case 'ldexp':
        case 'scalbn':    return nums[0] * Math.pow(2, nums[1]);
        case 'clamp':     return Math.min(Math.max(nums[0], nums[1]), nums[2]);
        case 'isnan':     return Number.isNaN(nums[0]) ? 1 : 0;
        case 'isinf':     return (!Number.isFinite(nums[0]) && !Number.isNaN(nums[0])) ? 1 : 0;
        case 'isfinite':  return Number.isFinite(nums[0]) ? 1 : 0;
        case 'signbit':   return nums[0] < 0 ? 1 : 0;
        case 'degrees':   return (nums[0] * 180) / Math.PI;
        case 'radians':   return (nums[0] * Math.PI) / 180;
        case 'gcd': {
          let a = Math.abs(Math.trunc(nums[0] || 0));
          let b = Math.abs(Math.trunc(nums[1] || 0));
          while (b) { const t = b; b = a % b; a = t; }
          return a;
        }
        case 'lcm': {
          let a = Math.abs(Math.trunc(nums[0] || 0));
          let b = Math.abs(Math.trunc(nums[1] || 0));
          if (!a || !b) return 0;
          let x = a, y = b;
          while (y) { const t = y; y = x % y; x = t; }
          return Math.trunc((a / x) * b);
        }
        case 'factorial': {
          const n = Math.trunc(nums[0] || 0);
          if (n < 0 || n > 170) throw new Error('Fattoriale non valido!');
          let res = 1;
          for (let k = 2; k <= n; k++) res *= k;
          return res;
        }

        // --- Strings (string.h, Python/JS string ops) ---
        case 'strlen':
        case 'len':       return Array.isArray(args[0]) ? args[0].length : str0.length;
        case 'strcmp':    return str0 < str1 ? -1 : (str0 > str1 ? 1 : 0);
        case 'strncmp': {
          const n = Math.max(0, Math.trunc(nums[2] || 0));
          const a = str0.slice(0, n), b = str1.slice(0, n);
          return a < b ? -1 : (a > b ? 1 : 0);
        }
        case 'strcasecmp': {
          const a = str0.toLowerCase(), b = str1.toLowerCase();
          return a < b ? -1 : (a > b ? 1 : 0);
        }
        case 'strcpy':    return str1;
        case 'strncpy':   return str1.slice(0, Math.max(0, Math.trunc(nums[2] || 0)));
        case 'strcat':    return str0 + str1;
        case 'strncat':   return str0 + str1.slice(0, Math.max(0, Math.trunc(nums[2] || 0)));
        case 'strchr':
        case 'find':
        case 'indexof':   return str0.indexOf(str1);
        case 'strrchr':   return str0.lastIndexOf(str1);
        case 'strstr': {
          const idx = str0.indexOf(str1);
          return idx >= 0 ? str0.slice(idx) : '';
        }
        case 'upper':     return str0.toUpperCase();
        case 'lower':     return str0.toLowerCase();
        case 'strip':
        case 'trim':      return str0.trim();
        case 'replace':   return str0.split(str1).join(String(args[2] ?? ''));
        case 'startswith': return str0.startsWith(str1) ? 1 : 0;
        case 'endswith':  return str0.endsWith(str1) ? 1 : 0;
        case 'substring':
        case 'slice':     return args.length >= 3 ? str0.slice(Math.trunc(nums[1]), Math.trunc(nums[2])) : str0.slice(Math.trunc(nums[1] || 0));
        case 'repeat':    return str0.repeat(Math.max(0, Math.trunc(nums[1] || 0)));

        // --- Characters (ctype.h, Python chr/ord) ---
        case 'isalnum':   return /^[A-Za-z0-9]$/.test(ch0) ? 1 : 0;
        case 'isalpha':   return /^[A-Za-z]$/.test(ch0) ? 1 : 0;
        case 'isblank':   return (ch0 === ' ' || ch0 === '\t') ? 1 : 0;
        case 'iscntrl':   return ch0.length === 1 && (ch0.charCodeAt(0) < 32 || ch0.charCodeAt(0) === 127) ? 1 : 0;
        case 'isdigit':   return /^[0-9]$/.test(ch0) ? 1 : 0;
        case 'isgraph':   return ch0.length === 1 && ch0.charCodeAt(0) > 32 && ch0.charCodeAt(0) < 127 ? 1 : 0;
        case 'islower':   return /^[a-z]$/.test(ch0) ? 1 : 0;
        case 'isprint':   return ch0.length === 1 && ch0.charCodeAt(0) >= 32 && ch0.charCodeAt(0) < 127 ? 1 : 0;
        case 'ispunct':   return /^[^\w\s]$/.test(ch0) ? 1 : 0;
        case 'isspace':   return /^\s$/.test(ch0) ? 1 : 0;
        case 'isupper':   return /^[A-Z]$/.test(ch0) ? 1 : 0;
        case 'isxdigit':  return /^[0-9A-Fa-f]$/.test(ch0) ? 1 : 0;
        case 'toupper':   return str0.toUpperCase();
        case 'tolower':   return str0.toLowerCase();
        case 'chr':       return String.fromCharCode(Math.trunc(nums[0] || 0));
        case 'ord':       return ch0 ? ch0.charCodeAt(0) : 0;

        // --- Conversions & Formatting (stdlib.h, Python/JS builtins) ---
        case 'atoi':
        case 'atol':
        case 'atoll':
        case 'int':
        case 'parseint':
        case 'strtol':
        case 'strtoll':
        case 'strtoul': {
          const base = args.length >= 2 && Number(args[1]) >= 2 ? Math.trunc(nums[1]) : 10;
          const v = parseInt(str0, base);
          return Number.isNaN(v) ? 0 : v;
        }
        case 'atof':
        case 'float':
        case 'double':
        case 'parsefloat':
        case 'strtof':
        case 'strtod': {
          const v = parseFloat(str0.replace(',', '.'));
          return Number.isNaN(v) ? 0 : v;
        }
        case 'str':       return str0;
        case 'bool':      return Boolean(args[0]);
        case 'bin':       return '0b' + Math.trunc(nums[0] || 0).toString(2);
        case 'hex':       return '0x' + Math.trunc(nums[0] || 0).toString(16);
        case 'oct':       return '0o' + Math.trunc(nums[0] || 0).toString(8);

        // --- Collections & System Utilities ---
        case 'sum':       return Array.isArray(args[0]) ? args[0].reduce((a, b) => a + toNum(b), 0) : nums.reduce((a, b) => a + b, 0);
        case 'div':
        case 'ldiv':
        case 'lldiv':     return nums[1] === 0 ? 0 : Math.trunc(nums[0] / nums[1]);
        case 'any':       return args.some(Boolean) ? 1 : 0;
        case 'all':       return args.every(Boolean) ? 1 : 0;
        case 'assert':
          if (!args[0]) throw new Error('Asserzione fallita (assert)!');
          return 1;
        case 'modf':      return (nums[0] || 0) - Math.trunc(nums[0] || 0);
        case 'imaxdiv':   return nums[1] ? Math.trunc(nums[0] / nums[1]) : 0;
        case 'strcspn': {
          for (let k = 0; k < str0.length; k++) if (str1.includes(str0[k])) return k;
          return str0.length;
        }
        case 'strspn': {
          let k = 0;
          while (k < str0.length && str1.includes(str0[k])) k++;
          return k;
        }
        case 'strpbrk': {
          for (let k = 0; k < str0.length; k++) if (str1.includes(str0[k])) return str0.slice(k);
          return '';
        }
        case 'strtok':    return str0 ? str0.split(str1 || ' ')[0] : '';
        case 'strerror':  return 'OK';
        case 'getenv':    return 'OK';
        case 'sizeof':    return 4;
        case 'fopen':
        case 'freopen':
        case 'malloc':
        case 'calloc':
        case 'realloc':
        case 'localeconv':
          return 1;
        case 'setjmp':
        case 'atexit':
        case 'at_quick_exit':
        case 'quick_exit':
        case 'signal':
        case 'raise':
        case 'longjmp':
        case 'free':
        case 'fclose':
        case 'fwrite':
        case 'fread':
        case 'fgets':
        case 'fputs':
        case 'fgetc':
        case 'getc':
        case 'fputc':
        case 'putc':
        case 'ungetc':
        case 'setbuf':
        case 'setvbuf':
        case 'fseek':
        case 'ftell':
        case 'rewind':
        case 'fgetpos':
        case 'fsetpos':
        case 'feof':
        case 'ferror':
        case 'clearerr':
        case 'perror':
        case 'remove':
        case 'rename':
        case 'qsort':
        case 'bsearch':
        case 'memcpy':
        case 'memmove':
        case 'memset':
        case 'memcmp':
        case 'memchr':
        case 'vsnprintf':
        case 'snprintf':
        case 'sprintf':
        case 'sscanf':
        case 'puts':
        case 'putchar':
        case 'getchar':
        case 'setlocale':
        case 'fflush':
        case 'system':
        case 'exit':
        case 'abort':
          return 0;
        default:
          // Gracefully simulate user-defined helpers or external library functions (Python/JS/C++)
          return args.length > 0 ? args[0] : 0;
      }
    }

    const STD_CONSTANTS = {
      null: 0, nullptr: 0, none: 0,
      m_pi: Math.PI, pi: Math.PI, m_e: Math.E,
      rand_max: 32767, int_max: 2147483647, int_min: -2147483648,
      eof: -1, exit_success: 0, exit_failure: 1, clocks_per_sec: 1000,
    };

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
      // Array / 2D Matrix literal: [1, 2, 3] or [[1, 2, 3], [4, 5, 6]]
      if (tok.type === 'PUNC' && tok.value === '[') {
        consume();
        const items = [];
        if (!(peek().type === 'PUNC' && peek().value === ']')) {
          items.push(parseOr());
          while (peek().type === 'PUNC' && peek().value === ',') {
            consume();
            if (peek().type === 'PUNC' && peek().value === ']') break;
            items.push(parseOr());
          }
        }
        expect('PUNC', ']');
        return items;
      }
      if (tok.type === 'IDENT') {
        let name = consume().value;
        // Support dotted / namespaced calls: Math.sqrt(x), random.randint(a,b), std::abs(x)
        if ((peek().type === 'PUNC' && peek().value === '.') ||
            (peek().type === 'PUNC' && peek().value === ':' && peek(1).type === 'PUNC' && peek(1).value === ':')) {
          if (peek().value === '.') consume();
          else { consume(); consume(); }
          if (peek().type === 'IDENT') {
            name = consume().value;
          }
        }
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
          return callStdFunc(name, args);
        }

        const lowName = name.toLowerCase();
        if (Object.prototype.hasOwnProperty.call(STD_CONSTANTS, lowName)) {
          return STD_CONSTANTS[lowName];
        }

        const sym = symMap.get(lowName);
        const key = sym ? sym.name : name;
        if (!(key in env)) {
          throw new Error(`Variabile "${name}" non trovata in memoria.`);
        }

        // Array / 2D Matrix indexing (supports v[i] and matrice[i][j])
        let curVal = env[key];
        const accessedIndices = [];
        while (peek().type === 'PUNC' && peek().value === '[') {
          consume();
          const idxRaw = parseOr();
          expect('PUNC', ']');
          if (typeof curVal === 'string') {
            const idx = Math.trunc(toNum(idxRaw));
            accessedIndices.push(idx);
            curVal = (idx >= 0 && idx < curVal.length) ? curVal[idx] : '';
            continue;
          }
          if (!Array.isArray(curVal)) {
            throw new Error(`"${key}" non è un vettore.`);
          }
          const idx = Math.trunc(toNum(idxRaw));
          if (idx < 0 || idx >= curVal.length) {
            throw new Error(`Indice fuori dai limiti: ${key}[${idx}] (dimensione ${curVal.length}).`);
          }
          accessedIndices.push(idx);
          curVal = curVal[idx];
        }
        if (accessedIndices.length > 0) {
          rtCtx?.onArrayAccess?.(key, accessedIndices, 'read');
        }

        return curVal;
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

  function resolveTarget(targetStr, env, symMap, rtCtx = null) {
    // 2D Matrix indexing: matrice[i][j]
    const matMatch = targetStr.trim().match(/^([A-Za-z_][A-Za-z0-9_]*)\s*\[\s*([^\]]+)\s*\]\s*\[\s*([^\]]+)\s*\]$/);
    if (matMatch) {
      const rawName = matMatch[1];
      const sym = symMap.get(rawName.toLowerCase());
      const key = sym ? sym.name : rawName;
      if (sym && sym.isConst) throw new Error(`Impossibile modificare la costante "${key}".`);
      const mat = env[key];
      if (!Array.isArray(mat)) throw new Error(`"${key}" non è una matrice.`);
      const rIdx = Math.trunc(Number(evalExpression(matMatch[2], env, symMap, rtCtx)));
      const cIdx = Math.trunc(Number(evalExpression(matMatch[3], env, symMap, rtCtx)));
      if (Number.isNaN(rIdx) || rIdx < 0 || rIdx >= mat.length || !Array.isArray(mat[rIdx]) || Number.isNaN(cIdx) || cIdx < 0 || cIdx >= mat[rIdx].length) {
        throw new Error(`Indice matrice fuori dai limiti: ${key}[${rIdx}][${cIdx}].`);
      }
      return {
        key,
        display: `${key}[${rIdx}][${cIdx}]`,
        type: sym ? sym.type : 'INT',
        get: () => {
          rtCtx?.onArrayAccess?.(key, [rIdx, cIdx], 'read');
          return mat[rIdx][cIdx];
        },
        set: (v) => {
          mat[rIdx][cIdx] = coerceToType(v, sym ? sym.type : 'INT');
          rtCtx?.onArrayAccess?.(key, [rIdx, cIdx], 'write');
        },
      };
    }

    // 1D Array / String indexing: v[i]
    const arrMatch = targetStr.trim().match(/^([A-Za-z_][A-Za-z0-9_]*)\s*\[\s*(.+)\s*\]$/);
    if (arrMatch) {
      const rawName = arrMatch[1];
      const sym = symMap.get(rawName.toLowerCase());
      const key = sym ? sym.name : rawName;
      if (sym && sym.isConst) throw new Error(`Impossibile modificare la costante "${key}".`);
      const arr = env[key];
      const idx = Math.trunc(Number(evalExpression(arrMatch[2], env, symMap, rtCtx)));
      if (typeof arr === 'string') {
        return {
          key,
          display: `${key}[${idx}]`,
          type: 'CHAR',
          get: () => {
            rtCtx?.onArrayAccess?.(key, [idx], 'read');
            return arr[idx] || '';
          },
          set: (v) => {
            const ch = String(v || '')[0] || '';
            if (idx >= 0 && idx < env[key].length) {
              env[key] = env[key].slice(0, idx) + ch + env[key].slice(idx + 1);
            }
            rtCtx?.onArrayAccess?.(key, [idx], 'write');
          },
        };
      }
      if (!Array.isArray(arr)) throw new Error(`"${key}" non è un vettore.`);
      if (Number.isNaN(idx) || idx < 0 || idx >= arr.length) {
        throw new Error(`Indice fuori dai limiti: ${key}[${idx}] (dimensione ${arr.length}).`);
      }
      return {
        key,
        display: `${key}[${idx}]`,
        type: sym ? sym.type : 'INT',
        get: () => {
          rtCtx?.onArrayAccess?.(key, [idx], 'read');
          return arr[idx];
        },
        set: (v) => {
          arr[idx] = coerceToType(v, sym ? sym.type : 'INT');
          rtCtx?.onArrayAccess?.(key, [idx], 'write');
        },
      };
    }

    const rawName = targetStr.trim();
    const sym = symMap.get(rawName.toLowerCase());
    const key = sym ? sym.name : rawName;
    if (sym && sym.isConst) throw new Error(`Impossibile modificare la costante "${key}".`);
    if (!(key in env)) throw new Error(`Variabile "${rawName}" non dichiarata.`);
    const elemType = sym ? sym.type : 'INT';
    return {
      key,
      display: key,
      type: elemType,
      get: () => env[key],
      set: (v) => {
        if (Array.isArray(v)) {
          env[key] = v.map((row) => Array.isArray(row)
            ? row.map((cell) => coerceToType(cell, elemType))
            : coerceToType(row, elemType));
        } else {
          env[key] = coerceToType(v, elemType);
        }
      },
    };
  }

  function execStatement(rawStmt, env, symMap, rtCtx = null) {
    const s = rawStmt.trim();
    if (!s) return null;

    // Increment / Decrement
    let m = s.match(/^([A-Za-z_][A-Za-z0-9_]*(?:\s*\[[^\]]+\])*)\s*\+\+$/);
    if (!m) m = s.match(/^\+\+\s*([A-Za-z_][A-Za-z0-9_]*(?:\s*\[[^\]]+\])*)$/);
    if (m) {
      const t = resolveTarget(m[1], env, symMap, rtCtx);
      t.set(Number(t.get()) + 1);
      return t.key;
    }

    m = s.match(/^([A-Za-z_][A-Za-z0-9_]*(?:\s*\[[^\]]+\])*)\s*--$/);
    if (!m) m = s.match(/^--\s*([A-Za-z_][A-Za-z0-9_]*(?:\s*\[[^\]]+\])*)$/);
    if (m) {
      const t = resolveTarget(m[1], env, symMap, rtCtx);
      t.set(Number(t.get()) - 1);
      return t.key;
    }

    // Assignment (=, +=, -=, *=, /=, %=)
    const assignMatch = s.match(/^([A-Za-z_][A-Za-z0-9_]*(?:\s*\[[^\]]+\])*)\s*([+\-*/%]?=)\s*(.+)$/);
    if (assignMatch) {
      try {
        const t = resolveTarget(assignMatch[1], env, symMap, rtCtx);
        const op = assignMatch[2];
        const rhsVal = evalExpression(assignMatch[3], env, symMap, rtCtx);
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
      } catch (err) {
        // Keep real runtime errors (division by zero, negative sqrt, etc.), but gracefully simulate advanced syntax (pointers, lambdas, arrow fns)
        if (/Divisione per zero|Modulo per zero|Radice quadrata|Logaritmo|Asserzione fallita/.test(err.message || '')) {
          throw err;
        }
        return null;
      }
    }

    // Fallback: evaluate standalone expression safely
    try {
      evalExpression(s, env, symMap, rtCtx);
    } catch (err) {
      if (/Divisione per zero|Modulo per zero|Radice quadrata|Logaritmo|Asserzione fallita/.test(err.message || '')) {
        throw err;
      }
    }
    return null;
  }

  // --- Compile IR into Flat Bytecode VM ---
  function compileIRToVM(ir) {
    const ops = [];
    const loopStack = [];

    function emitBlock(stmts) {
      for (const s of stmts) {
        if (s.kind === 'break' && loopStack.length > 0) {
          const top = loopStack[loopStack.length - 1];
          const brkIdx = ops.length;
          ops.push({ op: 'JUMP', targetPc: -1, nodeId: s.nodeId });
          top.breaks.push(brkIdx);
        } else if (s.kind === 'continue' && loopStack.length > 0) {
          const top = loopStack[loopStack.length - 1];
          const cntIdx = ops.length;
          ops.push({ op: 'JUMP', targetPc: -1, nodeId: s.nodeId });
          top.continues.push(cntIdx);
        } else if (s.kind === 'return') {
          ops.push({ op: 'RETURN', expr: s.expr || '', nodeId: s.nodeId });
        } else if (s.kind === 'call') {
          ops.push({ op: 'STMT', raw: s.raw, nodeId: s.nodeId });
        } else if (s.kind === 'stmt') {
          const trimmed = String(s.raw || '').trim();
          if (trimmed === 'break' && loopStack.length > 0) {
            const top = loopStack[loopStack.length - 1];
            const brkIdx = ops.length;
            ops.push({ op: 'JUMP', targetPc: -1, nodeId: s.nodeId });
            top.breaks.push(brkIdx);
          } else if (trimmed === 'continue' && loopStack.length > 0) {
            const top = loopStack[loopStack.length - 1];
            const cntIdx = ops.length;
            ops.push({ op: 'JUMP', targetPc: -1, nodeId: s.nodeId });
            top.continues.push(cntIdx);
          } else {
            ops.push({ op: 'STMT', raw: s.raw, nodeId: s.nodeId });
          }
        } else if (s.kind === 'input') {
          for (const target of s.targets) {
            const base = target.split('[')[0].trim();
            const sym = ir.symMap.get(base.toLowerCase());
            ops.push({
              op: 'INPUT',
              target,
              prompt: s.prompt || '',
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
          const frame = { breaks: [], continues: [] };
          loopStack.push(frame);
          emitBlock(s.body);
          loopStack.pop();
          ops.push({ op: 'JUMP', targetPc: condPc });
          const exitPc = ops.length;
          ops[condPc].falsePc = exitPc;
          frame.breaks.forEach((idx) => { ops[idx].targetPc = exitPc; });
          frame.continues.forEach((idx) => { ops[idx].targetPc = condPc; });
        } else if (s.kind === 'dowhile') {
          const bodyPc = ops.length;
          const frame = { breaks: [], continues: [] };
          loopStack.push(frame);
          emitBlock(s.body);
          loopStack.pop();
          const brIdx = ops.length;
          ops.push({ op: 'BRANCH', cond: s.cond, truePc: bodyPc, falsePc: brIdx + 1, nodeId: s.nodeId });
          const exitPc = brIdx + 1;
          frame.breaks.forEach((idx) => { ops[idx].targetPc = exitPc; });
          frame.continues.forEach((idx) => { ops[idx].targetPc = brIdx; });
        } else if (s.kind === 'for') {
          ops.push({ op: 'STMT', raw: s.init, nodeId: s.nodeId, phase: 'init' });
          const condPc = ops.length;
          ops.push({ op: 'BRANCH', cond: s.cond, truePc: -1, falsePc: -1, nodeId: s.nodeId, phase: 'cond' });
          ops[condPc].truePc = ops.length;
          const frame = { breaks: [], continues: [] };
          loopStack.push(frame);
          emitBlock(s.body);
          loopStack.pop();
          const stepPc = ops.length;
          ops.push({ op: 'STMT', raw: s.step, nodeId: s.nodeId, phase: 'step' });
          ops.push({ op: 'JUMP', targetPc: condPc });
          const exitPc = ops.length;
          ops[condPc].falsePc = exitPc;
          frame.breaks.forEach((idx) => { ops[idx].targetPc = exitPc; });
          frame.continues.forEach((idx) => { ops[idx].targetPc = stepPc; });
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
    const subprogramsMap = new Map();
    for (const sp of ir.subprograms || []) {
      subprogramsMap.set(sp.name.toLowerCase(), sp);
    }
    let subCallDepth = 0;
    const rtCtx = {
      subprograms: subprogramsMap,
      onArrayAccess: null,
      execSubprogram(sp, args) {
        if (++subCallDepth > 64) { subCallDepth--; throw new Error(`Ricorsione troppo profonda in "${sp.name}" (max 64).`); }
        try {
          const subOps = compileIRToVM(sp.ir);
          const subEnv = {};
          for (const s of sp.ir.symList) {
            if (s.isConst && s.constVal !== null) subEnv[s.name] = coerceToType(evalExpression(s.constVal, subEnv, sp.ir.symMap, rtCtx), s.type);
            else if (s.isArray) subEnv[s.name] = new Array(Math.max(1, Math.min(200, Number(s.size) || 10))).fill(0);
            else subEnv[s.name] = s.type === 'BOOL' ? false : (s.type === 'CHAR' || s.type === 'STRING' ? '' : 0);
          }
          (sp.params || []).forEach((p, idx) => {
            const sym = sp.ir.symMap.get(p.name.toLowerCase());
            const key = sym ? sym.name : p.name;
            subEnv[key] = coerceToType(args[idx] !== undefined ? args[idx] : 0, p.type || (sym ? sym.type : 'INT'));
          });
          let spc = 0;
          let guard = 0;
          while (spc < subOps.length && guard++ < 4000) {
            const si = subOps[spc];
            if (si.op === 'JUMP') { spc = si.targetPc; continue; }
            if (si.op === 'START') { spc++; continue; }
            if (si.op === 'END') break;
            if (si.op === 'RETURN') {
              return si.expr ? coerceToType(evalExpression(si.expr, subEnv, sp.ir.symMap, rtCtx), sp.returnType || 'INT') : 0;
            }
            if (si.op === 'STMT') {
              execStatement(si.raw, subEnv, sp.ir.symMap, rtCtx);
              spc++;
            } else if (si.op === 'BRANCH') {
              const bRes = Boolean(evalExpression(si.cond, subEnv, sp.ir.symMap, rtCtx));
              spc = bRes ? si.truePc : si.falsePc;
            } else if (si.op === 'OUTPUT') {
              const parts = si.items.map((it) => formatValue(evalExpression(it.expr, subEnv, sp.ir.symMap, rtCtx), it.type));
              consoleLog.push({ kind: 'out', text: parts.join(' ') });
              spc++;
            } else {
              spc++;
            }
          }
          if (sp.returnExpr && sp.returnType !== 'VOID') {
            return coerceToType(evalExpression(sp.returnExpr, subEnv, sp.ir.symMap, rtCtx), sp.returnType);
          }
          return 0;
        } finally {
          subCallDepth--;
        }
      },
    };

    // Initialize memory environment
    const env = {};
    const initialized = new Set();
    try {
      for (const s of ir.symList) {
        if (s.isConst && s.constVal !== null) {
          env[s.name] = coerceToType(evalExpression(s.constVal, env, ir.symMap), s.type);
          initialized.add(s.name);
        } else if (s.isArray) {
          if (String(s.size).includes('][')) {
            const [rStr, cStr] = String(s.size).split('][');
            const rVal = Math.max(1, Math.min(200, Math.trunc(Number(evalExpression(rStr, env, ir.symMap))) || 2));
            const cVal = Math.max(1, Math.min(200, Math.trunc(Number(evalExpression(cStr, env, ir.symMap))) || 2));
            const defVal = s.type === 'BOOL' ? false : (s.type === 'CHAR' || s.type === 'STRING' ? '' : 0);
            env[s.name] = Array.from({ length: rVal }, () => new Array(cVal).fill(defVal));
          } else {
            const sizeVal = Math.trunc(Number(evalExpression(s.size, env, ir.symMap)));
            if (Number.isNaN(sizeVal) || sizeVal <= 0 || sizeVal > 10000) {
              return { ok: false, error: `Dimensione vettore non valida per "${s.name}[${s.size}]".`, nodeId: null };
            }
            const defVal = s.type === 'BOOL' ? false : (s.type === 'CHAR' || s.type === 'STRING' ? '' : 0);
            env[s.name] = new Array(sizeVal).fill(defVal);
          }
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
    let activeArrayAccess = null; // { name, indices: [i]|[r,c], mode: 'read'|'write' }
    let errorMsg = null;
    const consoleLog = []; // [{ kind: 'out'|'in'|'sys'|'err', text }]
    const traceRows = [];  // [{ step, nodeId, blockText, condResult, vars, changedVars }]
    const historyStack = [];
    const MAX_HISTORY_SNAPSHOTS = 1000;
    const nodeTextMap = new Map((Array.isArray(doc.nodes) ? doc.nodes : []).map((n) => [n.id, String(n.text || n.type || '').trim()]));

    rtCtx.onArrayAccess = (name, indices, mode) => {
      activeArrayAccess = { name, indices: indices.slice(), mode };
    };

    function cloneEnvSnapshot() {
      const copy = {};
      for (const k of Object.keys(env)) {
        const v = env[k];
        copy[k] = Array.isArray(v) ? v.map((row) => (Array.isArray(row) ? row.slice() : row)) : v;
      }
      return copy;
    }

    function pushStepSnapshot() {
      if (historyStack.length >= MAX_HISTORY_SNAPSHOTS) historyStack.shift();
      historyStack.push({
        pc,
        stepsExecuted,
        status,
        pendingInput: pendingInput ? { ...pendingInput } : null,
        lastNodeId,
        lastChangedVar,
        lastBranchResult: lastBranchResult ? { ...lastBranchResult } : null,
        activeArrayAccess: activeArrayAccess ? { ...activeArrayAccess, indices: activeArrayAccess.indices.slice() } : null,
        errorMsg,
        env: cloneEnvSnapshot(),
        initialized: Array.from(initialized),
        consoleLogLen: consoleLog.length,
        traceLen: traceRows.length,
      });
    }

    function recordTraceRow(nodeId, condRes, changedVarName) {
      const vars = {};
      for (const s of ir.symList) {
        if (!initialized.has(s.name)) { vars[s.name] = '—'; continue; }
        const raw = env[s.name];
        vars[s.name] = Array.isArray(raw)
          ? `[${raw.map((v) => (Array.isArray(v) ? `[${v.map((c) => formatValue(c, s.type)).join(',')}]` : formatValue(v, s.type))).join(', ')}]`
          : formatValue(raw, s.type);
      }
      const prevRow = traceRows[traceRows.length - 1];
      const changedVars = [];
      for (const s of ir.symList) {
        if (changedVarName === s.name || (prevRow && prevRow.vars[s.name] !== vars[s.name])) {
          changedVars.push(s.name);
        }
      }
      traceRows.push({
        step: stepsExecuted,
        nodeId: nodeId || null,
        blockText: nodeTextMap.get(nodeId) || '',
        condResult: condRes === null || condRes === undefined ? '' : (condRes ? 'Vero' : 'Falso'),
        vars,
        changedVars,
      });
    }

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
      const watch = ir.symList.map((s) => {
        const raw = env[s.name];
        const isArr = Array.isArray(raw);
        let formatted;
        if (isArr) {
          if (s.type === 'CHAR') {
            const joined = raw.join('').replace(/\0.*$/, '');
            formatted = joined ? `"${joined}"` : '""';
          } else {
            formatted = `[${raw.map((v) => formatValue(v, s.type)).join(', ')}]`;
          }
        } else {
          formatted = formatValue(raw, s.type);
        }
        return {
          name: s.name,
          type: s.type,
          isArray: s.isArray || isArr,
          isConst: s.isConst,
          value: formatted,
          rawValue: isArr ? raw.map((v) => (Array.isArray(v) ? v.slice() : v)) : raw,
          changed: lastChangedVar === s.name,
          initialized: initialized.has(s.name),
        };
      });
      return {
        status,
        pc,
        stepsExecuted,
        currentNodeId: (pc < ops.length && ops[pc].nodeId) ? ops[pc].nodeId : lastNodeId,
        lastNodeId,
        lastChangedVar,
        lastBranchResult,
        activeArrayAccess,
        pendingInput,
        errorMsg,
        canStepBack: historyStack.length > 0,
        consoleLog: consoleLog.slice(),
        traceRows: traceRows.slice(),
        watch,
      };
    }

    function stepBack() {
      if (historyStack.length === 0) return getState();
      const snap = historyStack.pop();
      pc = snap.pc;
      stepsExecuted = snap.stepsExecuted;
      status = snap.status;
      pendingInput = snap.pendingInput;
      lastNodeId = snap.lastNodeId;
      lastChangedVar = snap.lastChangedVar;
      lastBranchResult = snap.lastBranchResult;
      activeArrayAccess = snap.activeArrayAccess;
      errorMsg = snap.errorMsg;
      for (const k of Object.keys(env)) delete env[k];
      for (const k of Object.keys(snap.env)) {
        const v = snap.env[k];
        env[k] = Array.isArray(v) ? v.map((row) => (Array.isArray(row) ? row.slice() : row)) : v;
      }
      initialized.clear();
      snap.initialized.forEach((n) => initialized.add(n));
      consoleLog.length = snap.consoleLogLen;
      traceRows.length = snap.traceLen;
      return getState();
    }

    function exportTraceCSV() {
      const varNames = ir.symList.map((s) => s.name);
      const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
      const header = ['Passo', 'Blocco', 'Condizione', ...varNames].map(esc).join(',');
      const lines = [header];
      for (const row of traceRows) {
        lines.push([row.step, row.blockText, row.condResult, ...varNames.map((vn) => row.vars[vn] ?? '—')].map(esc).join(','));
      }
      return lines.join('\n') + '\n';
    }

    function step() {
      if (status === 'finished' || status === 'error') return getState();
      if (status === 'waiting-input') return getState();

      skipJumps();
      if (pc >= ops.length) {
        status = 'finished';
        return getState();
      }

      if (stepsExecuted + 1 > MAX_STEPS_GUARD) {
        status = 'error';
        errorMsg = `Superato il limite di ${MAX_STEPS_GUARD} passi: probabile ciclo infinito!`;
        consoleLog.push({ kind: 'err', text: errorMsg });
        return getState();
      }

      pushStepSnapshot();
      stepsExecuted++;
      const inst = ops[pc];
      lastNodeId = inst.nodeId || lastNodeId;
      lastChangedVar = null;
      lastBranchResult = null;
      activeArrayAccess = null;

      try {
        if (inst.op === 'START') {
          status = 'running';
          consoleLog.push({ kind: 'sys', text: '▶ Avvio esecuzione...' });
          recordTraceRow(inst.nodeId, null, null);
          pc++;
          skipJumps();
          return getState();
        }

        if (inst.op === 'END') {
          status = 'finished';
          consoleLog.push({ kind: 'sys', text: '■ Esecuzione terminata.' });
          recordTraceRow(inst.nodeId, null, null);
          pc++;
          return getState();
        }

        if (inst.op === 'STMT') {
          status = 'running';
          const changed = execStatement(inst.raw, env, ir.symMap, rtCtx);
          if (changed) {
            initialized.add(changed);
            lastChangedVar = changed;
          }
          recordTraceRow(inst.nodeId, null, changed);
          pc++;
          skipJumps();
          return getState();
        }

        if (inst.op === 'BRANCH') {
          status = 'running';
          let res = false;
          try {
            res = Boolean(evalExpression(inst.cond, env, ir.symMap, rtCtx));
          } catch (err) {
            if (/Divisione per zero|Modulo per zero|Radice quadrata|Logaritmo/.test(err.message || '')) throw err;
            res = false;
          }
          lastBranchResult = { nodeId: inst.nodeId, result: res, cond: inst.cond };
          recordTraceRow(inst.nodeId, res, null);
          pc = res ? inst.truePc : inst.falsePc;
          skipJumps();
          return getState();
        }

        if (inst.op === 'OUTPUT') {
          status = 'running';
          const parts = inst.items.map((it) => {
            try {
              const v = evalExpression(it.expr, env, ir.symMap, rtCtx);
              return formatValue(v, it.type);
            } catch (_) {
              return String(it.expr || '').replace(/^["']|["']$/g, '');
            }
          });
          consoleLog.push({ kind: 'out', text: parts.join(' ') });
          recordTraceRow(inst.nodeId, null, null);
          pc++;
          skipJumps();
          return getState();
        }

        if (inst.op === 'INPUT') {
          const targetObj = resolveTarget(inst.target, env, ir.symMap, rtCtx);
          status = 'waiting-input';
          pendingInput = {
            target: targetObj.display,
            rawTarget: inst.target,
            prompt: inst.prompt || '',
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
        pushStepSnapshot();
        activeArrayAccess = null;
        const targetObj = resolveTarget(targetInfo.rawTarget, env, ir.symMap, rtCtx);
        let parsed = str;
        if (targetObj.type === 'INT') {
          const norm = str.replace(',', '.');
          if (norm === '' || Number.isNaN(Number(norm))) {
            historyStack.pop();
            throw new Error(`Inserisci un numero intero valido per "${targetObj.display}".`);
          }
          parsed = Math.trunc(Number(norm));
        } else if (targetObj.type === 'FLOAT') {
          const norm = str.replace(',', '.');
          if (norm === '' || Number.isNaN(Number(norm))) {
            historyStack.pop();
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
        recordTraceRow(targetInfo.nodeId, null, targetObj.key);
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
      stepBack,
      canStepBack: () => historyStack.length > 0,
      submitInput,
      getState,
      exportTraceCSV,
    };
  }

  window.FlowSimulator = {
    createSession,
    evalExpression,
  };
})();
