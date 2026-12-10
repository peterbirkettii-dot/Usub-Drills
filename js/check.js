/* check.js — reads typed answers and checks them numerically.
   Two expressions are "equal" if they agree at several sample points;
   antiderivatives are accepted if they differ from the key by a constant. */
(function (root, factory) {
  const m = root.math || (typeof require !== 'undefined' ? require('mathjs') : null);
  const api = factory(m);
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.USubCheck = api;
})(typeof self !== 'undefined' ? self : this, function (math) {
  'use strict';

  const TRIG = 'sin|cos|tan|sec|csc|cot';
  const FUNCS = `${TRIG}|ln|log|sqrt|exp|abs`;

  function fixFuncPow(s) {
    // sin^2(x) -> (sin(x))^2
    const re = new RegExp(`\\b(${TRIG}|log)\\s*\\^\\s*(\\d+|\\([^()]*\\))\\s*\\(`);
    for (let guard = 0; guard < 20; guard++) {
      const m = re.exec(s);
      if (!m) break;
      const open = m.index + m[0].length - 1;
      let depth = 0, i = open;
      for (; i < s.length; i++) {
        if (s[i] === '(') depth++;
        else if (s[i] === ')' && --depth === 0) break;
      }
      if (i >= s.length) break;
      s = s.slice(0, m.index) + `(${m[1]}(${s.slice(open + 1, i)}))^${m[2]}` + s.slice(i + 1);
    }
    return s;
  }

  function prep(raw) {
    let s = String(raw).trim();
    s = s.replace(/\*\*/g, '^').replace(/[−–—]/g, '-').replace(/[×·]/g, '*').replace(/÷/g, '/')
      .replace(/π/g, 'pi').replace(/√/g, 'sqrt');
    // drop a typed left side like "u =", "du =", "du/dx =", "x^2 ="
    s = s.replace(/^\s*(?:du\s*\/\s*dx|du|x\s*\^\s*2|[a-z])\s*=\s*/i, '');
    // drop trailing "+ C" and a trailing "dx" / "du"
    s = s.replace(/\s*\+\s*[cC]\s*$/, '');
    s = s.replace(/\s*\*?\s*\bd[xu]\s*$/, '');
    s = s.replace(/\bln\b/g, 'log');
    // |stuff| -> abs(stuff)
    if (s.includes('|')) { let open = false; s = s.replace(/\|/g, () => ((open = !open) ? '(abs(' : '))')); }
    // "sin x", "ln x", "sin^2 x" -> with parentheses
    s = s.replace(new RegExp(`\\b(${FUNCS})\\s*(\\^\\s*\\d+)?\\s+([a-z0-9.]+)\\b(?!\\s*\\()`, 'g'),
      (m, f, p, arg) => `${f}${p ? p.replace(/\s/g, '') : ''}(${arg})`);
    s = fixFuncPow(s);
    // x(…) / u(…) / e(…) mean multiplication, not a function call
    s = s.replace(/\b([xue])\s*\(/g, '$1*(');
    // "xe", "ux", "xu" etc. glued together
    s = s.replace(/\b([xu][xue]+|e[xu][xue]*)\b(?!\s*\()/g, (m) => m.split('').join('*'));
    return s;
  }

  function parse(raw) { return math.parse(prep(raw)); }

  function symbolsOf(node) {
    const names = new Set();
    node.traverse((n, path, parent) => {
      if (n.isSymbolNode && !(parent && parent.isFunctionNode && path === 'fn')) names.add(n.name);
    });
    return names;
  }

  function toTex(raw) {
    if (!String(raw).trim()) return '';
    try { return parse(raw).toTex({ parenthesis: 'auto', implicit: 'hide' }); } catch (e) { return null; }
  }

  function real(v) {
    if (typeof v === 'number') return v;
    if (v && typeof v.re === 'number') return Math.abs(v.im) < 1e-9 ? v.re : NaN;
    if (v && typeof v.toNumber === 'function') return v.toNumber();
    return NaN;
  }
  const fin = (v) => typeof v === 'number' && isFinite(v);
  const close = (a, b, tol = 1e-6) => Math.abs(a - b) <= tol * Math.max(1, Math.abs(a), Math.abs(b));
  const keyCache = new Map();
  const compiled = (e) => { let c = keyCache.get(e); if (!c) { c = math.compile(e); keyCache.set(e, c); } return c; };

  function evalPair(code, key, scope) {
    let a, b;
    try { a = real(code.evaluate(Object.assign({ C: 0, c: 0 }, scope))); } catch (e) { a = NaN; }
    try { b = real(compiled(key).evaluate(Object.assign({}, scope))); } catch (e) { b = NaN; }
    return [a, b];
  }

  // Returns {ok, msg}
  function check(step, input, prob) {
    if (step.kind === 'choice') {
      const opt = step.options[input];
      return opt && opt.correct ? { ok: true } : { ok: false, msg: 'Not that one. ' + step.hint };
    }
    const raw = String(input || '').trim();
    if (!raw) return { ok: false, empty: true, msg: 'Type an answer first.' };
    let node;
    try { node = parse(raw); } catch (e) { return { ok: false, msg: "I couldn't read that. Check your parentheses and operators." }; }

    const syms = symbolsOf(node);
    const v = step.v;
    if (v === 'u' && syms.has('x')) {
      return { ok: false, msg: step.key === 'rewrite' ? 'There is still an x in it. Everything has to be in terms of u, including the leftover factor.' : 'This answer should be in terms of u only.' };
    }
    if (v === 'x' && syms.has('u')) {
      return { ok: false, msg: step.key === 'final' ? `That is still in terms of u. Replace u with ${'$'}${prob.uTex}${'$'}.` : 'This answer should be in terms of x.' };
    }
    if (v === null && (syms.has('x') || syms.has('u'))) return { ok: false, msg: 'This should be a number, not an expression.' };
    const allowed = new Set(['e', 'pi', 'C', 'c', v].filter(Boolean));
    for (const s of syms) {
      if (!allowed.has(s)) return { ok: false, msg: `I don't recognize "${s}". Use * between letters, e.g. x*e^x, and functions like sqrt(), ln(), e^().` };
    }

    const code = node.compile();
    if (v === null) {
      const [a, b] = evalPair(code, step.ans, {});
      if (!fin(a)) return { ok: false, msg: "That doesn't evaluate to a real number." };
      if (close(a, b, 5e-4) || Math.abs(a - b) < 1e-6) return { ok: true };
      if (close(a, -b, 5e-4)) return { ok: false, msg: 'Off by a sign. Top bound minus bottom bound.' };
      return { ok: false, msg: 'Not quite. ' + (step.key === 'value' ? 'Check the antiderivative and the arithmetic.' : '') };
    }

    const pts = v === 'x' ? prob.xs : prob.us;
    const pairs = [];
    let undefinedWhereKeyIsNot = 0;
    for (const val of pts) {
      const [a, b] = evalPair(code, step.ans, { [v]: val });
      if (fin(a) && fin(b)) pairs.push([a, b]);
      else if (fin(b)) undefinedWhereKeyIsNot++;
    }
    // ln(u) where the key has ln|u|: undefined wherever the inside is negative
    if (undefinedWhereKeyIsNot > 0 && !step._absRetry) {
      const fixed = absLog(node);
      if (fixed) {
        const r2 = check(Object.assign({}, step, { _absRetry: true }), fixed, prob);
        const absMsg = 'The ln needs absolute value bars: $\\int \\frac{1}{u}\\,du = \\ln|u|$. Plain ln only works on positive numbers, and here the inside of your ln is negative at some points. Type it as `ln|...|` or `ln(abs(...))`.';
        if (r2.ok) return { ok: false, msg: 'Almost. ' + absMsg };
        if (r2.msg && !/defined at the test points/.test(r2.msg)) {
          return { ok: false, msg: `Two things. ${absMsg} And even with the bars added: ${r2.msg}` };
        }
      }
    }
    if (pairs.length < 3) return { ok: false, msg: "Your expression isn't defined at the test points. Double-check it (roots of negatives, dividing by zero)." };

    if (step.mode === 'eq') {
      if (pairs.every(([a, b]) => close(a, b))) return { ok: true };
      const r = ratioConst(pairs.map(([a]) => a), pairs.map(([, b]) => b));
      if (r !== null) {
        if (close(r, -1)) return { ok: false, msg: 'Off by a sign.' };
        if (step.key === 'rewrite') return { ok: false, msg: 'Right shape, but the constant out front is off. Compare the leftover piece with du.' };
        if (step.key === 'du' || step.key === 'u') return { ok: false, msg: 'Close, but off by a constant factor.' };
        return { ok: false, msg: 'Off by a constant factor.' };
      }
      if (step.key === 'rewrite' && v === 'u') {
        // maybe they integrated already?
        const d = deriv(code, pts);
        if (d && d.every((dv, i) => fin(dv) && close(dv, real(compiled(step.ans).evaluate({ u: pts[i] })), 1e-4))) {
          return { ok: false, msg: "That's the antiderivative. This step only rewrites the integrand; integrate in the next step." };
        }
      }
      return { ok: false, msg: 'Not quite.' };
    }

    // mode 'C': equal up to an additive constant
    const diffs = pairs.map(([a, b]) => a - b);
    if (diffs.every((d) => close(d, diffs[0], 1e-6))) return { ok: true };
    const da = [], db = [];
    for (let i = 1; i < pairs.length; i++) { da.push(pairs[i][0] - pairs[0][0]); db.push(pairs[i][1] - pairs[0][1]); }
    const r = ratioConst(da, db);
    if (r !== null) {
      if (close(r, -1)) return { ok: false, msg: 'Off by a sign.' };
      return { ok: false, msg: 'Off by a constant factor. Did you keep the constant out front and divide by the new exponent?' };
    }
    return { ok: false, msg: 'Not quite.' };
  }

  // Rewrites every log(stuff) as log(abs(stuff)); returns null if there is no bare log.
  function absLog(node) {
    let changed = false;
    const out = node.transform((n) => {
      if (n.isFunctionNode && n.fn.name === 'log' && n.args.length === 1) {
        const arg = n.args[0];
        if (arg.isFunctionNode && arg.fn.name === 'abs') return n;
        changed = true;
        return new math.FunctionNode('log', [new math.FunctionNode('abs', [arg])]);
      }
      return n;
    });
    return changed ? out.toString() : null;
  }

  function ratioConst(as, bs) {
    const rs = [];
    for (let i = 0; i < as.length; i++) {
      if (Math.abs(bs[i]) < 1e-9) { if (Math.abs(as[i]) > 1e-9) return null; continue; }
      rs.push(as[i] / bs[i]);
    }
    if (rs.length < 2) return null;
    if (!rs.every((r) => close(r, rs[0], 1e-6))) return null;
    if (close(rs[0], 1)) return null;
    if (Math.abs(rs[0]) < 1e-9) return null;
    return rs[0];
  }
  function deriv(code, pts) {
    const h = 1e-5;
    try {
      return pts.map((u) => (real(code.evaluate({ u: u + h, C: 0, c: 0 })) - real(code.evaluate({ u: u - h, C: 0, c: 0 }))) / (2 * h));
    } catch (e) { return null; }
  }

  return { check, toTex, prep, parse };
});
