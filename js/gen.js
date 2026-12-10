/* gen.js — randomized u-substitution problems.
   Every problem carries the exact answer for each step (as a math.js
   expression) plus LaTeX for display and a fully worked solution. */
(function (root, factory) {
  const m = root.math || (typeof require !== 'undefined' ? require('mathjs') : null);
  const api = factory(m);
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.USubGen = api;
})(typeof self !== 'undefined' ? self : this, function (math) {
  'use strict';

  /* ---------- random ---------- */
  const R = {
    int: (a, b) => a + Math.floor(Math.random() * (b - a + 1)),
    pick: (arr) => arr[Math.floor(Math.random() * arr.length)],
    chance: (p) => Math.random() < p,
    shuffle: (arr) => {
      const a = arr.slice();
      for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
      }
      return a;
    },
  };

  /* ---------- exact fractions ---------- */
  function gcd(a, b) { a = Math.abs(a); b = Math.abs(b); while (b) [a, b] = [b, a % b]; return a || 1; }
  class Q {
    constructor(n, d = 1) {
      if (d < 0) { n = -n; d = -d; }
      const g = gcd(n, d);
      this.n = n / g; this.d = d / g;
    }
    static of(x) { return x instanceof Q ? x : new Q(x, 1); }
    add(o) { o = Q.of(o); return new Q(this.n * o.d + o.n * this.d, this.d * o.d); }
    sub(o) { return this.add(Q.of(o).neg()); }
    mul(o) { o = Q.of(o); return new Q(this.n * o.n, this.d * o.d); }
    div(o) { o = Q.of(o); return new Q(this.n * o.d, this.d * o.n); }
    neg() { return new Q(-this.n, this.d); }
    eq(o) { o = Q.of(o); return this.n === o.n && this.d === o.d; }
    isNeg() { return this.n < 0; }
    val() { return this.n / this.d; }
    expr() { return this.d === 1 ? `(${this.n})` : `(${this.n}/${this.d})`; }
    tex() {
      if (this.d === 1) return `${this.n}`;
      return `${this.n < 0 ? '-' : ''}\\frac{${Math.abs(this.n)}}{${this.d}}`;
    }
    expTex() { return this.d === 1 ? `${this.n}` : `${this.n}/${this.d}`; }
  }
  const coefStr = (c) => { c = Q.of(c); return c.eq(1) ? '' : c.eq(-1) ? '-' : c.tex(); };

  /* ---------- polynomials ---------- */
  function polyTex(terms, v = 'x') {
    let s = '';
    for (const [c0, p] of terms) {
      const c = Q.of(c0);
      if (c.n === 0) continue;
      const neg = c.isNeg(), ac = neg ? c.neg() : c;
      const vp = p === 0 ? '' : p === 1 ? v : `${v}^{${p}}`;
      const body = p === 0 ? ac.tex() : (ac.eq(1) ? '' : ac.tex()) + vp;
      s += s === '' ? (neg ? '-' : '') + body : (neg ? ' - ' : ' + ') + body;
    }
    return s || '0';
  }
  const polyExpr = (terms, v = 'x') =>
    terms.filter(([c]) => Q.of(c).n !== 0).map(([c, p]) => `${Q.of(c).expr()}*${v}^(${p})`).join(' + ') || '0';
  const deriv = (terms) => terms.filter(([, p]) => p > 0).map(([c, p]) => [Q.of(c).mul(p), p - 1]);

  /* ---------- "u" objects: how an inner function prints ---------- */
  function mkU(o) {
    const wrap = o.multi || o.wrapPow;
    o.powTex = o.powTex || ((p) => (wrap ? `\\left(${o.tex}\\right)^{${p}}` : `${o.tex}^{${p}}`));
    o.sqrtTex = o.sqrtTex || ((r) => (r === 2 ? `\\sqrt{${o.tex}}` : `\\sqrt[${r}]{${o.tex}}`));
    o.argTex = o.argTex || (o.tex.length === 1 ? ` ${o.tex}` : `\\left(${o.tex}\\right)`);
    o.absTex = o.absTex || (o.positive ? `\\left(${o.tex}\\right)` : `\\left|${o.tex}\\right|`);
    o.oneTex = o.oneTex || (o.multi ? `\\left(${o.tex}\\right)` : o.tex);
    return o;
  }
  function polyU(terms) {
    const live = terms.filter(([c]) => Q.of(c).n !== 0);
    const d = deriv(live);
    const positive = live.every(([c, p]) => Q.of(c).n > 0 && p % 2 === 0) && live.some(([, p]) => p === 0);
    return mkU({
      kind: 'poly', terms: live, deriv: d,
      tex: polyTex(live), expr: `(${polyExpr(live)})`,
      dTex: polyTex(d), dExpr: `(${polyExpr(d)})`,
      multi: live.length > 1, wrapPow: true, positive,
    });
  }
  const U_ = {
    u: () => mkU({ tex: 'u', expr: 'u', powTex: (p) => `u^{${p}}`, absTex: '|u|', argTex: ' u' }),
    lnx: () => mkU({ tex: '\\ln x', expr: 'log(x)', dTex: '\\frac{1}{x}', dExpr: '(1/x)', wrapPow: true, argTex: '\\left(\\ln x\\right)', oneTex: '\\ln x' }),
    expPlus: (b) => mkU({ tex: `e^{x} ${b < 0 ? '-' : '+'} ${Math.abs(b)}`, expr: `(exp(x) + (${b}))`, dTex: 'e^{x}', dExpr: 'exp(x)', multi: true, positive: b > 0 }),
    sqrtx: () => mkU({ tex: '\\sqrt{x}', expr: 'sqrt(x)', dTex: '\\frac{1}{2\\sqrt{x}}', dExpr: '(1/(2*sqrt(x)))', positive: true }),
    invx: () => mkU({ tex: '\\frac{1}{x}', expr: '(1/x)', dTex: '-\\frac{1}{x^{2}}', dExpr: '(-1/x^2)', wrapPow: true }),
    sinx: () => mkU({ tex: '\\sin x', expr: 'sin(x)', dTex: '\\cos x', dExpr: 'cos(x)', powTex: (p) => `\\sin^{${p}} x`, argTex: '\\left(\\sin x\\right)' }),
    cosx: () => mkU({ tex: '\\cos x', expr: 'cos(x)', dTex: '-\\sin x', dExpr: '(-sin(x))', powTex: (p) => `\\cos^{${p}} x`, argTex: '\\left(\\cos x\\right)' }),
    tanx: () => mkU({ tex: '\\tan x', expr: 'tan(x)', dTex: '\\sec^{2} x', dExpr: '(sec(x)^2)', powTex: (p) => `\\tan^{${p}} x`, argTex: '\\left(\\tan x\\right)' }),
  };
  const UVAR = U_.u();

  // U raised to rational power q, printed nicely
  function powT(U, q) {
    q = Q.of(q);
    if (q.eq(1)) return U.oneTex;
    if (q.eq(new Q(1, 2))) return U.sqrtTex(2);
    if (q.eq(new Q(1, 3))) return U.sqrtTex(3);
    return U.powTex(q.expTex());
  }
  // c * U^q, negative powers shown as fractions
  function termTex(c, U, q) {
    c = Q.of(c); q = Q.of(q);
    if (q.isNeg()) {
      const den = (c.d === 1 ? '' : c.d) + powT(U, q.neg());
      return `${c.isNeg() ? '-' : ''}\\frac{${Math.abs(c.n)}}{${den}}`;
    }
    return coefStr(c) + powT(U, q);
  }
  // sum of c_i * U^q_i
  function sumTex(list, U) {
    let s = '';
    for (const [c0, q] of list) {
      const c = Q.of(c0);
      if (c.n === 0) continue;
      if (s === '') s = termTex(c, U, q);
      else s += c.isNeg() ? ' - ' + termTex(c.neg(), U, q) : ' + ' + termTex(c, U, q);
    }
    return s;
  }

  /* ---------- outer functions f(u) and their antiderivatives ---------- */
  const Outer = {
    pow(n0) {
      const n = Q.of(n0), log = n.eq(-1), n1 = n.add(1);
      return {
        kind: 'pow', n, log,
        f: (U, c) => termTex(c, U, n),
        fE: (Ue) => (log ? `(1/(${Ue}))` : `((${Ue})^${n.expr()})`),
        F: (U, c) => (log ? coefStr(c) + `\\ln${U.absTex}` : termTex(Q.of(c).div(n1), U, n1)),
        FE: (Ue, c) => (log ? `${Q.of(c).expr()}*log(abs(${Ue}))` : `${Q.of(c).div(n1).expr()}*(${Ue})^${n1.expr()}`),
        rule: log ? '\\int \\frac{1}{u}\\,du = \\ln|u| + C'
          : `\\int u^{${n.expTex()}}\\,du = \\frac{u^{${n1.expTex()}}}{${n1.expTex()}} + C`,
        ruleNote: log ? 'Power rule fails for $u^{-1}$, so use $\\int \\frac{1}{u}\\,du = \\ln|u|$.'
          : `Power rule: add 1 to the exponent ($${n.expTex()} + 1 = ${n1.expTex()}$), then divide by the new exponent.`,
      };
    },
    exp() {
      return {
        kind: 'exp',
        f: (U, c) => coefStr(c) + `e^{${U.tex}}`, fE: (Ue) => `exp(${Ue})`,
        F: (U, c) => coefStr(c) + `e^{${U.tex}}`, FE: (Ue, c) => `${Q.of(c).expr()}*exp(${Ue})`,
        rule: '\\int e^{u}\\,du = e^{u} + C', ruleNote: '$e^{u}$ is its own antiderivative.',
      };
    },
    sin() {
      return {
        kind: 'sin',
        f: (U, c) => coefStr(c) + `\\sin${U.argTex}`, fE: (Ue) => `sin(${Ue})`,
        F: (U, c) => coefStr(Q.of(c).neg()) + `\\cos${U.argTex}`, FE: (Ue, c) => `${Q.of(c).neg().expr()}*cos(${Ue})`,
        rule: '\\int \\sin u\\,du = -\\cos u + C', ruleNote: 'The antiderivative of $\\sin u$ is $-\\cos u$ (watch the sign).',
      };
    },
    cos() {
      return {
        kind: 'cos',
        f: (U, c) => coefStr(c) + `\\cos${U.argTex}`, fE: (Ue) => `cos(${Ue})`,
        F: (U, c) => coefStr(c) + `\\sin${U.argTex}`, FE: (Ue, c) => `${Q.of(c).expr()}*sin(${Ue})`,
        rule: '\\int \\cos u\\,du = \\sin u + C', ruleNote: 'The antiderivative of $\\cos u$ is $\\sin u$.',
      };
    },
    sec2() {
      return {
        kind: 'sec2',
        f: (U, c) => coefStr(c) + `\\sec^{2}${U.argTex}`, fE: (Ue) => `(sec(${Ue})^2)`,
        F: (U, c) => coefStr(c) + `\\tan${U.argTex}`, FE: (Ue, c) => `${Q.of(c).expr()}*tan(${Ue})`,
        rule: '\\int \\sec^{2} u\\,du = \\tan u + C', ruleNote: '$\\tan u$ has derivative $\\sec^2 u$.',
      };
    },
  };

  /* ---------- numeric helpers ---------- */
  const cache = new Map();
  function ev(expr, scope) {
    let code = cache.get(expr);
    if (!code) { code = math.compile(expr); cache.set(expr, code); }
    try { return real(code.evaluate(Object.assign({}, scope))); } catch (e) { return NaN; }
  }
  function real(v) {
    if (typeof v === 'number') return v;
    if (v && typeof v.re === 'number') return Math.abs(v.im) < 1e-9 ? v.re : NaN;
    if (v && typeof v.toNumber === 'function') return v.toNumber();
    return NaN;
  }
  const finite = (v) => typeof v === 'number' && isFinite(v);
  const DEFAULT_XS = [-1.55, -1.1, -0.65, -0.3, 0.35, 0.7, 1.15, 1.5, 1.9, 2.35];

  function sampleXs(p, cands, nonzeroU) {
    const xs = [];
    for (const x of cands || DEFAULT_XS) {
      const u = ev(p.uE, { x });
      const ok = [p.intE, p.finE, p.uE, p.dE].every((e) => finite(ev(e, { x })));
      if (!ok) continue;
      if (Math.abs(u) < (nonzeroU ? 0.08 : 0.05)) continue;
      if (!finite(ev(p.rwE, { u })) || !finite(ev(p.auE, { u }))) continue;
      xs.push(x);
    }
    if (xs.length < 4) throw new Error('domain');
    return xs.slice(0, 8);
  }

  /* ---------- assemble a standard problem ---------- */
  // s: {family, U, k, outer, intTex, FE, Fdx, uWhy, choices?, xCands?}
  function finish(s) {
    const { U, outer } = s;
    const k = Q.of(s.k);
    const p = { family: s.family, k, outerKind: outer.kind };
    p.intTex = s.intTex;
    p.mainTex = `\\int ${s.intTex}\\,dx`;
    p.intE = `(${s.FE})*${outer.fE(U.expr)}`;
    p.uTex = U.tex; p.uE = U.expr; p.dTex = U.dTex; p.dE = U.dExpr;
    p.rwTex = outer.f(UVAR, k); p.rwE = `${k.expr()}*${outer.fE('u')}`;
    p.auTex = outer.F(UVAR, k); p.auE = outer.FE('u', k);
    p.finTex = outer.F(U, k); p.finE = outer.FE(U.expr, k);
    p.xs = sampleXs(p, s.xCands, outer.kind === 'pow' && outer.n.isNeg());
    p.us = p.xs.map((x) => ev(p.uE, { x }));

    const kOne = k.eq(1);
    const matchTex = kOne ? `${s.Fdx} = du` : `${s.Fdx} = ${coefStr(k) || '1'}\\,du`;
    const matchNote = kOne
      ? `The leftover piece $${s.Fdx}$ is exactly $du$.`
      : `$du = ${p.dTex}\\,dx$, but the integral has $${s.Fdx}$. They differ only by a constant, so solve for it: $${matchTex}$.`;
    p.matchTex = matchTex;

    p.steps = {
      u: { key: 'u', label: 'Pick u', pre: 'u =', v: 'x', mode: 'eq', ans: p.uE, ansTex: p.uTex, hint: s.uWhy },
      du: {
        key: 'du', label: 'Find du', pre: 'du =', post: '\\,dx', v: 'x', mode: 'eq', ans: p.dE, ansTex: p.dTex,
        hint: `Differentiate $u = ${p.uTex}$ with respect to $x$. Type just the derivative; the $dx$ is already there.`,
      },
      rewrite: {
        key: 'rewrite', label: 'Rewrite in u', pre: '\\int', post: '\\,du', v: 'u', mode: 'eq', ans: p.rwE, ansTex: p.rwTex,
        hint: (kOne ? `The inside becomes $u$, and $${s.Fdx}$ becomes $du$.` : `Replace the inside with $u$. Then use $${matchTex}$.`) + ' No $x$ can remain.',
      },
      antiU: {
        key: 'antiU', label: 'Integrate', pre: '=', post: '+ C', v: 'u', mode: 'C', ans: p.auE, ansTex: p.auTex,
        hint: `${outer.ruleNote}${kOne ? '' : ' Keep the constant out front.'}`,
      },
      final: {
        key: 'final', label: 'Back-substitute', pre: '=', post: '+ C', v: 'x', mode: 'C', ans: p.finE, ansTex: p.finTex,
        hint: `Replace every $u$ with $${p.uTex}$.`,
      },
    };
    if (s.choices) {
      const opts = R.shuffle(s.choices.map((t, i) => ({ tex: t, correct: i === 0 })));
      p.steps.chooseU = {
        key: 'chooseU', label: 'Pick u', kind: 'choice', options: opts,
        hint: 'Look for a function sitting inside another function (inside a power, a root, or a denominator).',
        why: s.uWhy,
      };
    }

    const rw2 = kOne ? '' : ` = ${coefStr(k) || ''}\\int ${outer.f(UVAR, 1)}\\,du`;
    p.solution = [
      { label: 'Pick u', tex: `u = ${p.uTex}`, note: s.uWhy },
      { label: 'Find du', tex: `\\frac{du}{dx} = ${p.dTex} \\quad\\Rightarrow\\quad du = ${wrapIfSum(p.dTex)}\\,dx`, note: 'Differentiate $u$, then multiply both sides by $dx$.' },
      { label: 'Match the leftover', tex: matchTex, note: matchNote },
      { label: 'Rewrite in u', tex: `\\int ${s.intTex}\\,dx = \\int ${p.rwTex}\\,du${rw2}`, note: 'Every $x$ is gone, including the $dx$.' },
      { label: 'Integrate', tex: `= ${p.auTex} + C`, note: outer.ruleNote },
      { label: 'Back-substitute', tex: `= ${p.finTex} + C`, note: `Replace $u$ with $${p.uTex}$.` },
    ];
    return p;
  }
  const wrapIfSum = (t) => (/[+]| - /.test(t.replace(/^-/, '')) ? `\\left(${t}\\right)` : t);

  /* ---------- integrand display for "F(x) * U^n" ---------- */
  function powIntegrand(Ftex, Fmulti, U, n) {
    n = Q.of(n);
    if (n.isNeg()) return `\\frac{${Ftex || '1'}}{${powT(U, n.neg())}}`;
    const body = powT(U, n);
    if (!Ftex) return body;
    return `${Fmulti ? `\\left(${Ftex}\\right)` : Ftex}\\,${body}`;
  }
  function powerChoices(U, n, Ftex, extra = []) {
    const n0 = Q.of(n);
    const cands = [
      n0.isNeg() ? powT(U, n0.neg()) : powT(U, n0),
      Ftex,
      U.kind === 'poly' ? polyTex([U.terms[0]]) : null,
      U.dTex,
      ...extra,
      'x',
      U.kind === 'poly' ? `x^{${U.terms[0][1] + 1}}` : 'x^{2}',
    ];
    const out = [U.tex];
    for (const c of cands) {
      if (c && !out.includes(c) && c !== '1' && out.length < 4) out.push(c);
    }
    return out;
  }
  const whyPower = (U) =>
    `$${U.tex}$ is the inside of the power, and its derivative $${U.dTex}$ shows up (up to a constant) as the leftover factor.`;
  const whyLinear = (U) =>
    `$${U.tex}$ is the inside of the power. Its derivative is just the constant $${U.dTex}$, which is easy to fix.`;

  const INTS = [2, 3, 4, 5, 6, 7, 8];
  const MIXED = [2, 3, 4, 5, 6, 7, -2, -3, new Q(1, 2), new Q(1, 2), new Q(-1, 2), new Q(3, 2), new Q(1, 3)];
  const SOFT = [2, 3, 4, 5, 6, 7, 8, 9, -2, new Q(1, 2)];

  /* ---------- POWER families ---------- */
  function famLinear(pool) {
    const a = R.pick([2, 3, 4, 5, 6, 7, -2, -3, -5]);
    const b = R.pick([1, 2, 3, 4, 5, 7, 9, -1, -2, -4]);
    const U = polyU([[a, 1], [b, 0]]);
    const n = Q.of(R.pick(pool));
    return finish({
      family: 'power-linear', U, k: new Q(1, a), outer: Outer.pow(n),
      intTex: powIntegrand('', false, U, n), FE: '1', Fdx: 'dx',
      uWhy: whyLinear(U), choices: powerChoices(U, n, null, [`${a}x`]),
    });
  }
  function famMono(pool, exact) {
    const m = R.pick([2, 2, 3, 3, 4]);
    const a = R.pick(m === 4 ? [1, 2] : [1, 1, 2, 3, 4, 5]) * (R.chance(0.2) ? -1 : 1);
    const b = R.pick([1, 2, 3, 4, 5, 6, 7, 8, 9]) * (R.chance(0.2) ? -1 : 1);
    const U = R.chance(0.15) ? polyU([[b, 0], [a, m]]) : polyU([[a, m], [b, 0]]);
    const d = a * m;
    let c = d;
    if (!exact) { do { c = R.pick([1, 1, 1, 2, 3, 4, 5, 6, -1, -2]); } while (c === d); }
    const F = [[c, m - 1]];
    const Ftex = polyTex(F);
    const n = Q.of(R.pick(pool));
    return finish({
      family: 'power-mono', U, k: new Q(c, d), outer: Outer.pow(n),
      intTex: powIntegrand(Ftex, false, U, n), FE: polyExpr(F), Fdx: `${Ftex}\\,dx`,
      uWhy: whyPower(U), choices: powerChoices(U, n, Ftex),
    });
  }
  function famPolyFull(pool, exact, cubic) {
    const p = cubic ? R.pick([1, 2, 3, 6, -3, 4]) : R.pick([1, 2, 3, 4, 5, 6, -2, -4]);
    const q = R.pick([0, 1, 2, 3, 5, -1, -3]);
    const U = cubic ? polyU([[1, 3], [p, 1], [q, 0]]) : polyU([[1, 2], [p, 1], [q, 0]]);
    const lead = cubic ? 3 : 2;
    let j = Q.of(1);
    if (!exact) {
      const opts = [Q.of(2), Q.of(3), Q.of(-1)];
      if (p % lead === 0) opts.push(new Q(1, lead), new Q(1, lead));
      j = R.pick(opts);
    }
    const F = U.deriv.map(([c, pw]) => [Q.of(c).mul(j), pw]);
    const Ftex = polyTex(F);
    const n = Q.of(R.pick(pool));
    return finish({
      family: 'power-poly', U, k: j, outer: Outer.pow(n),
      intTex: powIntegrand(Ftex, true, U, n), FE: polyExpr(F), Fdx: `\\left(${Ftex}\\right)dx`,
      uWhy: whyPower(U), choices: powerChoices(U, n, Ftex),
    });
  }
  const powerAny = (pool, exactMode) => {
    // exactMode: true = exact only, false = needs constant, null = either
    const ex = () => (exactMode === null ? R.chance(0.45) : exactMode);
    const r = Math.random();
    if (exactMode === true) return r < 0.6 ? famMono(pool, true) : famPolyFull(pool, true, R.chance(0.35));
    if (r < 0.28) return famLinear(pool);
    if (r < 0.75) return famMono(pool, ex());
    return famPolyFull(pool, ex(), R.chance(0.35));
  };

  /* ---------- EXPONENTIAL families ---------- */
  function famExp() {
    const r = Math.random();
    if (r < 0.25) {
      const a = R.pick([2, 3, 4, 5, -1, -2, -3]), b = R.pick([0, 0, 1, 2, -1, 3]);
      const U = polyU([[a, 1], [b, 0]]);
      return finish({ family: 'exp-linear', U, k: new Q(1, a), outer: Outer.exp(), intTex: `e^{${U.tex}}`, FE: '1', Fdx: 'dx',
        uWhy: `For $e^{\\text{stuff}}$, let $u$ be the exponent: $u = ${U.tex}$. Its derivative is just a constant.` });
    }
    if (r < 0.6) {
      const m = R.pick([2, 2, 3, 4]), a = R.pick([1, 1, 2, 3, -1]) , b = R.pick([0, 0, 1, 2, -1]);
      const U = polyU([[a, m], [b, 0]]);
      const d = a * m, c = R.chance(0.35) ? d : R.pick([1, 1, 2, 3, 4, 5].filter((v) => v !== d));
      const F = [[c, m - 1]], Ftex = polyTex(F);
      return finish({ family: 'exp-mono', U, k: new Q(c, d), outer: Outer.exp(), intTex: `${Ftex}\\,e^{${U.tex}}`, FE: polyExpr(F), Fdx: `${Ftex}\\,dx`,
        uWhy: `Let $u$ be the exponent, $${U.tex}$. Its derivative $${U.dTex}$ matches the $${Ftex}$ out front up to a constant.` });
    }
    if (r < 0.72) {
      const c = R.pick([1, 1, 2, 3]);
      return finish({ family: 'exp-sqrt', U: U_.sqrtx(), k: Q.of(2 * c), outer: Outer.exp(),
        intTex: `\\frac{${c === 1 ? '' : c}e^{\\sqrt{x}}}{\\sqrt{x}}`, FE: `(${c}/sqrt(x))`, Fdx: `\\frac{${c}}{\\sqrt{x}}\\,dx`,
        uWhy: 'Let $u$ be the exponent, $\\sqrt{x}$. Its derivative $\\frac{1}{2\\sqrt{x}}$ matches the $\\frac{1}{\\sqrt{x}}$ up to a constant.',
        xCands: [0.3, 0.8, 1.4, 2.1, 2.9, 3.7, 4.6] });
    }
    if (r < 0.82) {
      const c = R.pick([1, 1, 2]);
      return finish({ family: 'exp-inv', U: U_.invx(), k: Q.of(-c), outer: Outer.exp(),
        intTex: `\\frac{${c === 1 ? '' : c}e^{1/x}}{x^{2}}`.replace('e^{1/x}', 'e^{\\frac{1}{x}}'), FE: `(${c}/x^2)`, Fdx: `\\frac{${c}}{x^{2}}\\,dx`,
        uWhy: 'Let $u$ be the exponent, $\\frac{1}{x}$. Its derivative is $-\\frac{1}{x^2}$, which matches the $\\frac{1}{x^2}$ up to a sign.',
        xCands: [-1.6, -0.9, 0.5, 0.9, 1.4, 2.0, 2.7] });
    }
    // e^x (e^x + b)^n
    const b = R.pick([1, 2, 3, 4, 5]), n = Q.of(R.pick([2, 3, 4, 5, -2, new Q(1, 2)]));
    const U = U_.expPlus(b);
    return finish({ family: 'exp-power', U, k: 1, outer: Outer.pow(n), intTex: powIntegrand('e^{x}', false, U, n), FE: 'exp(x)', Fdx: 'e^{x}\\,dx',
      uWhy: `$e^{x} + ${b}$ is inside the power, and its derivative $e^{x}$ is the leftover factor.` });
  }

  /* ---------- LOG families (∫ du/u) ---------- */
  function famLog() {
    const r = Math.random();
    const L = Outer.pow(-1);
    if (r < 0.2) {
      const a = R.pick([2, 3, 4, 5, -2]), b = R.pick([1, 2, 3, 5, -1, -4]), c = R.pick([1, 1, 2, 3, 5]);
      const U = polyU([[a, 1], [b, 0]]);
      return finish({ family: 'log-linear', U, k: new Q(c, a), outer: L, intTex: `\\frac{${c}}{${U.tex}}`, FE: `${c}`, Fdx: `${c}\\,dx`,
        uWhy: `Let $u$ be the denominator, $${U.tex}$. Its derivative is a constant.` });
    }
    if (r < 0.45) {
      const m = R.pick([2, 2, 3, 4]), a = R.pick([1, 1, 2, 3]), b = R.pick([1, 2, 3, 4, 5, 7, 9, -1]);
      const U = polyU([[a, m], [b, 0]]);
      const d = a * m, c = R.chance(0.4) ? d : R.pick([1, 1, 2, 3, 5].filter((v) => v !== d));
      const F = [[c, m - 1]], Ftex = polyTex(F);
      return finish({ family: 'log-mono', U, k: new Q(c, d), outer: L, intTex: `\\frac{${Ftex}}{${U.tex}}`, FE: polyExpr(F), Fdx: `${Ftex}\\,dx`,
        uWhy: `Let $u$ be the denominator, $${U.tex}$. Its derivative $${U.dTex}$ matches the numerator up to a constant.` });
    }
    if (r < 0.6) {
      const p = R.pick([1, 2, 3, 4, 5, -2]), q = R.pick([1, 2, 3, 5, -1]);
      const U = polyU([[1, 2], [p, 1], [q, 0]]);
      const j = R.pick([Q.of(1), Q.of(1), Q.of(3)].concat(p % 2 === 0 ? [new Q(1, 2)] : []));
      const F = U.deriv.map(([c, pw]) => [Q.of(c).mul(j), pw]), Ftex = polyTex(F);
      return finish({ family: 'log-poly', U, k: j, outer: L, intTex: `\\frac{${Ftex}}{${U.tex}}`, FE: polyExpr(F), Fdx: `\\left(${Ftex}\\right)dx`,
        uWhy: `Let $u$ be the denominator, $${U.tex}$. Its derivative $${U.dTex}$ matches the numerator up to a constant.` });
    }
    if (r < 0.72) {
      const b = R.pick([1, 2, 3, 4, 5]), c = R.pick([1, 1, 2, 3]);
      const U = U_.expPlus(b);
      return finish({ family: 'log-exp', U, k: c, outer: L, intTex: `\\frac{${c === 1 ? '' : c}e^{x}}{${U.tex}}`, FE: `${c}*exp(x)`, Fdx: `${c === 1 ? '' : c}e^{x}\\,dx`,
        uWhy: `Let $u$ be the denominator, $${U.tex}$. Its derivative $e^{x}$ is the numerator.` });
    }
    // u = ln x
    const n = Q.of(R.pick([2, 3, 4, 5, new Q(1, 2), -1, -1, -2])), c = R.pick([1, 1, 1, 2, 3, 4]);
    const U = U_.lnx();
    let intTex;
    if (n.eq(-1)) intTex = `\\frac{${c}}{x\\ln x}`;
    else if (n.isNeg()) intTex = `\\frac{${c}}{x${powT(U, n.neg())}}`;
    else intTex = `\\frac{${c === 1 ? '' : c}${powT(U, n)}}{x}`;
    return finish({ family: 'log-lnx', U, k: c, outer: Outer.pow(n), intTex, FE: `(${c}/x)`, Fdx: `\\frac{${c}}{x}\\,dx`,
      uWhy: 'Let $u = \\ln x$: its derivative $\\frac{1}{x}$ is sitting right there in the integrand.',
      xCands: [1.25, 1.6, 2.1, 2.7, 3.4, 4.2, 5.5] });
  }

  /* ---------- TRIG families (bonus) ---------- */
  const TRIG_XS = [0.25, 0.55, 0.9, 1.2, 2.0, 2.45, 2.8];
  function famTrig() {
    const r = Math.random();
    if (r < 0.22) {
      const a = R.pick([2, 3, 4, 5, -2]), b = R.pick([0, 0, 1, 2, -1]);
      const U = polyU([[a, 1], [b, 0]]);
      const o = R.pick([Outer.sin(), Outer.cos(), Outer.cos(), Outer.sec2()]);
      return finish({ family: 'trig-linear', U, k: new Q(1, a), outer: o, intTex: o.f(U, 1), FE: '1', Fdx: 'dx',
        uWhy: `Let $u$ be the inside of the trig function, $${U.tex}$.`, xCands: o.kind === 'sec2' ? [0.1, 0.2, 0.3, -0.1, -0.2, 0.05] : TRIG_XS });
    }
    if (r < 0.42) {
      const m = R.pick([2, 2, 3]), a = R.pick([1, 1, 2]);
      const U = polyU([[a, m]]);
      const d = a * m, c = R.chance(0.4) ? d : R.pick([1, 1, 3, 5].filter((v) => v !== d));
      const F = [[c, m - 1]], Ftex = polyTex(F);
      const o = R.pick([Outer.sin(), Outer.cos()]);
      return finish({ family: 'trig-mono', U, k: new Q(c, d), outer: o, intTex: `${Ftex}${o.f(U, 1)}`, FE: polyExpr(F), Fdx: `${Ftex}\\,dx`,
        uWhy: `Let $u$ be the inside of the trig function, $${U.tex}$. Its derivative matches $${Ftex}$ up to a constant.`, xCands: TRIG_XS });
    }
    if (r < 0.82) {
      const which = R.pick(['sin', 'sin', 'cos', 'tan']);
      const n = Q.of(R.pick([2, 3, 4, 5, 6, new Q(1, 2)])), c = R.pick([1, 1, 1, 2, 3]);
      const cs = c === 1 ? '' : c;
      if (which === 'sin') return finish({ family: 'trig-sinpow', U: U_.sinx(), k: c, outer: Outer.pow(n), intTex: `${cs}${powT(U_.sinx(), n)}\\cos x`, FE: `${c}*cos(x)`, Fdx: `${cs}\\cos x\\,dx`,
        uWhy: 'Let $u = \\sin x$: it is the thing being raised to a power, and $du = \\cos x\\,dx$ is the leftover.', xCands: TRIG_XS });
      if (which === 'cos') return finish({ family: 'trig-cospow', U: U_.cosx(), k: -c, outer: Outer.pow(n), intTex: `${cs}${powT(U_.cosx(), n)}\\sin x`, FE: `${c}*sin(x)`, Fdx: `${cs}\\sin x\\,dx`,
        uWhy: 'Let $u = \\cos x$: it is raised to a power, and $du = -\\sin x\\,dx$ matches the leftover up to a sign.', xCands: [0.2, 0.45, 0.7, 0.95, 1.2, 1.4, -0.5] });
      return finish({ family: 'trig-tanpow', U: U_.tanx(), k: c, outer: Outer.pow(n), intTex: `${cs}${powT(U_.tanx(), n)}\\sec^{2} x`, FE: `${c}*sec(x)^2`, Fdx: `${cs}\\sec^{2} x\\,dx`,
        uWhy: 'Let $u = \\tan x$: it is raised to a power, and $du = \\sec^2 x\\,dx$ is the leftover.', xCands: [0.2, 0.45, 0.7, 0.95, 1.2, 1.35, 3.6, 4.0] });
    }
    if (r < 0.92) {
      const sinTop = R.chance(0.5);
      return sinTop
        ? finish({ family: 'trig-tan', U: U_.cosx(), k: -1, outer: Outer.pow(-1), intTex: '\\frac{\\sin x}{\\cos x}', FE: 'sin(x)', Fdx: '\\sin x\\,dx',
          uWhy: 'Let $u$ be the denominator, $\\cos x$. Its derivative $-\\sin x$ is the numerator up to a sign.', xCands: TRIG_XS })
        : finish({ family: 'trig-cot', U: U_.sinx(), k: 1, outer: Outer.pow(-1), intTex: '\\frac{\\cos x}{\\sin x}', FE: 'cos(x)', Fdx: '\\cos x\\,dx',
          uWhy: 'Let $u$ be the denominator, $\\sin x$. Its derivative $\\cos x$ is the numerator.', xCands: TRIG_XS });
    }
    const w = R.pick(['sin', 'cos']);
    return w === 'sin'
      ? finish({ family: 'trig-exp', U: U_.sinx(), k: 1, outer: Outer.exp(), intTex: 'e^{\\sin x}\\cos x', FE: 'cos(x)', Fdx: '\\cos x\\,dx',
        uWhy: 'Let $u$ be the exponent, $\\sin x$. Its derivative $\\cos x$ is the leftover.', xCands: TRIG_XS })
      : finish({ family: 'trig-exp', U: U_.cosx(), k: -1, outer: Outer.exp(), intTex: 'e^{\\cos x}\\sin x', FE: 'sin(x)', Fdx: '\\sin x\\,dx',
        uWhy: 'Let $u$ be the exponent, $\\cos x$. Its derivative $-\\sin x$ matches the leftover up to a sign.', xCands: TRIG_XS });
  }

  /* ---------- LEFTOVER-x family ---------- */
  function famLeftover() {
    const sq = R.chance(0.3);
    const n = Q.of(R.pick([2, 3, 4, 5, new Q(1, 2), new Q(1, 2), new Q(-1, 2), new Q(3, 2), -3]));
    let U, a = 1, b, c0, xVarTex, xAnsE, xAnsTex, intTex, intFE, uWhy;
    const sb = (b) => (b > 0 ? `- ${b}` : `+ ${-b}`); // "u - b"
    if (!sq) {
      a = R.pick([1, 1, 1, 2, 3]); b = R.pick([1, 2, 3, 4, 5, -1, -2, -3]);
      U = polyU([[a, 1], [b, 0]]);
      c0 = new Q(1, a * a);
      xVarTex = 'x';
      xAnsTex = a === 1 ? `u ${sb(b)}` : `\\frac{u ${sb(b)}}{${a}}`;
      xAnsE = `((u - (${b}))/${a})`;
      intTex = n.isNeg() ? `\\frac{x}{${powT(U, n.neg())}}` : `x\\,${powT(U, n)}`;
      intFE = 'x';
      uWhy = `$${U.tex}$ is inside the power. Its derivative is a constant, so the extra $x$ has to be handled separately.`;
    } else {
      b = R.pick([1, 2, 3, 4, 5, 9]);
      U = polyU([[1, 2], [b, 0]]);
      c0 = new Q(1, 2);
      xVarTex = 'x^2';
      xAnsTex = `u - ${b}`; xAnsE = `(u - ${b})`;
      intTex = n.isNeg() ? `\\frac{x^{3}}{${powT(U, n.neg())}}` : `x^{3}\\,${powT(U, n)}`;
      intFE = 'x^3';
      uWhy = `$${U.tex}$ is inside the power. Split $x^3 = x^2\\cdot x$: the $x\\,dx$ becomes $du$, and the $x^2$ is the leftover.`;
    }
    const n1 = n.add(1), n2 = n.add(2);
    const uMinusB = `u ${sb(b)}`;
    const p = { family: sq ? 'leftover-sq' : 'leftover-lin', k: c0 };
    p.intTex = intTex;
    p.mainTex = `\\int ${intTex}\\,dx`;
    p.intE = `${intFE}*(${U.expr})^${n.expr()}`;
    p.uTex = U.tex; p.uE = U.expr; p.dTex = U.dTex; p.dE = U.dExpr;
    const inner = n.isNeg() ? `\\frac{${uMinusB}}{${powT(UVAR, n.neg())}}` : `\\left(${uMinusB}\\right)${powT(UVAR, n)}`;
    p.rwTex = coefStr(c0) + inner;
    p.rwE = `${c0.expr()}*(u - (${b}))*u^${n.expr()}`;
    const t1 = c0.div(n2), t2 = c0.mul(-b).div(n1);
    p.auTex = sumTex([[t1, n2], [t2, n1]], UVAR);
    p.auE = `${t1.expr()}*u^${n2.expr()} + ${t2.expr()}*u^${n1.expr()}`;
    p.finTex = sumTex([[t1, n2], [t2, n1]], U);
    p.finE = `${t1.expr()}*(${U.expr})^${n2.expr()} + ${t2.expr()}*(${U.expr})^${n1.expr()}`;
    p.xs = sampleXs(p, null, n.isNeg());
    p.us = p.xs.map((x) => ev(p.uE, { x }));

    const dxTex = sq ? 'x\\,dx = \\frac{1}{2}\\,du' : a === 1 ? 'dx = du' : `dx = \\frac{1}{${a}}\\,du`;
    const expanded = sumTex([[1, n1], [-b, n]], UVAR);
    p.steps = {
      u: { key: 'u', label: 'Pick u', pre: 'u =', v: 'x', mode: 'eq', ans: p.uE, ansTex: p.uTex, hint: uWhy },
      du: { key: 'du', label: 'Find du', pre: 'du =', post: '\\,dx', v: 'x', mode: 'eq', ans: p.dE, ansTex: p.dTex, hint: `Differentiate $u = ${p.uTex}$.` },
      xInU: { key: 'xInU', label: 'Solve for ' + (sq ? 'x²' : 'x'), pre: `${xVarTex} =`, v: 'u', mode: 'eq', ans: xAnsE, ansTex: xAnsTex,
        hint: `Solve $u = ${p.uTex}$ for $${xVarTex}$.` },
      rewrite: { key: 'rewrite', label: 'Rewrite in u', pre: '\\int', post: '\\,du', v: 'u', mode: 'eq', ans: p.rwE, ansTex: p.rwTex,
        hint: `Replace $${xVarTex}$ with $${xAnsTex}$ and use $${dxTex}$. No $x$ can remain.` },
      antiU: { key: 'antiU', label: 'Integrate', pre: '=', post: '+ C', v: 'u', mode: 'C', ans: p.auE, ansTex: p.auTex,
        hint: `Distribute first: $${p.rwTex} = ${coefStr(c0)}\\left(${expanded}\\right)$. Then power rule on each term.` },
      final: { key: 'final', label: 'Back-substitute', pre: '=', post: '+ C', v: 'x', mode: 'C', ans: p.finE, ansTex: p.finTex, hint: `Replace every $u$ with $${p.uTex}$.` },
    };
    p.solution = [
      { label: 'Pick u', tex: `u = ${p.uTex}`, note: uWhy },
      { label: 'Find du', tex: `du = ${p.dTex}\\,dx \\quad\\Rightarrow\\quad ${dxTex}`, note: sq ? 'Divide by 2 so you can swap out the $x\\,dx$.' : 'Solve for $dx$.' },
      { label: 'Solve for the leftover', tex: `${xVarTex} = ${xAnsTex}`, note: `There's still an $${xVarTex}$ in the integrand after swapping $dx$. Solve $u = ${p.uTex}$ for it.` },
      { label: 'Rewrite in u', tex: `\\int ${intTex}\\,dx = \\int ${p.rwTex}\\,du`, note: 'Everything in terms of $u$ now.' },
      { label: 'Distribute', tex: `= ${coefStr(c0)}\\int \\left(${expanded}\\right)du`, note: `$u^{${n.expTex()}}\\cdot u = u^{${n1.expTex()}}$: add exponents.` },
      { label: 'Integrate', tex: `= ${p.auTex} + C`, note: 'Power rule on each term separately.' },
      { label: 'Back-substitute', tex: `= ${p.finTex} + C`, note: `Replace $u$ with $${p.uTex}$.` },
    ];
    return p;
  }

  /* ---------- DEFINITE integrals ---------- */
  const eT = (v) => (v === 0 ? '1' : v === 1 ? 'e' : `e^{${v}}`);
  const paren = (v) => (v < 0 ? `(${v})` : `${v}`);
  function addDefinite(p, x0, x1, U, valTex, valE, middleTex) {
    const ua = ev(p.uE, { x: x0 }), ub = ev(p.uE, { x: x1 });
    p.family += '-def';
    p.mainTex = `\\int_{${x0}}^{${x1}} ${p.intTex}\\,dx`;
    p.valE = valE;
    p.ua = ua; p.ub = ub;
    const s = p.steps;
    p.steps = {
      u: s.u, du: s.du,
      lo: { key: 'lo', label: 'New lower bound', pre: `x = ${x0} \\;\\to\\; u =`, v: null, mode: 'num', ans: `${ua}`, ansTex: `${ua}`, hint: `Plug $x = ${x0}$ into $u = ${p.uTex}$.` },
      hi: { key: 'hi', label: 'New upper bound', pre: `x = ${x1} \\;\\to\\; u =`, v: null, mode: 'num', ans: `${ub}`, ansTex: `${ub}`, hint: `Plug $x = ${x1}$ into $u = ${p.uTex}$.` },
      rewrite: Object.assign({}, s.rewrite, { pre: '\\int_{\\square}^{\\square}', hint: s.rewrite.hint + ' (The bounds are the ones you just found.)' }),
      value: { key: 'value', label: 'Evaluate', pre: '=', v: null, mode: 'num', ans: valE, ansTex: valTex,
        hint: `Antiderivative is $${p.auTex}$. Plug in $u = ${ub}$, subtract the value at $u = ${ua}$. Exact form like ${'`'}1/2*ln(5)${'`'} or a decimal both work.` },
    };
    const sol = p.solution;
    p.solution = [
      sol[0], sol[1], sol[2],
      { label: 'Change the bounds', tex: `x = ${x0} \\Rightarrow u = ${ua}, \\qquad x = ${x1} \\Rightarrow u = ${ub}`, note: `Plug each $x$-bound into $u = ${p.uTex}$.` },
      { label: 'Rewrite in u', tex: `\\int_{${x0}}^{${x1}} ${p.intTex}\\,dx = \\int_{${ua}}^{${ub}} ${p.rwTex}\\,du`, note: 'New integrand, new bounds. No back-substitution needed.' },
      { label: 'Integrate', tex: `= \\left[${p.auTex}\\right]_{${ua}}^{${ub}}`, note: 'Find the antiderivative in $u$.' },
      { label: 'Evaluate', tex: `= ${middleTex} = ${valTex}`, note: 'Top bound minus bottom bound.' },
    ];
    return p;
  }
  function famDefinite() {
    const r = Math.random();
    if (r < 0.4) {
      for (let tries = 0; tries < 60; tries++) {
        const m = R.pick([1, 2, 2, 3]), a = R.pick([1, 1, 2, 3]), b = R.pick([1, 2, 3, 4]);
        const n = R.pick([2, 3, 4]);
        const [x0, x1] = R.pick([[0, 1], [0, 2], [1, 2], [0, 1]]);
        const U = polyU([[a, m], [b, 0]]);
        const ua = a * x0 ** m + b, ub = a * x1 ** m + b;
        if (Math.abs(ub) ** (n + 1) > 5e7) continue;
        const d = a * m, c = m === 1 ? 1 : R.pick([d, d, 1, 2].filter((v) => v > 0));
        const F = m === 1 ? null : [[c, m - 1]];
        const Ftex = F ? polyTex(F) : '';
        const p = finish({ family: 'power', U, k: new Q(c, d), outer: Outer.pow(n), intTex: powIntegrand(Ftex, false, U, n),
          FE: F ? polyExpr(F) : '1', Fdx: F ? `${Ftex}\\,dx` : 'dx', uWhy: whyPower(U) });
        const coef = new Q(c, d).div(n + 1);
        const val = coef.mul(ub ** (n + 1) - ua ** (n + 1));
        const mid = `${coefStr(coef)}\\left(${paren(ub)}^{${n + 1}} - ${paren(ua)}^{${n + 1}}\\right)`;
        return addDefinite(p, x0, x1, U, val.tex(), val.expr(), mid);
      }
    }
    if (r < 0.6) {
      const presets = [
        { t: [[1, 2], [9, 0]], c: 1, m: 2, x: [0, 4] }, { t: [[1, 2], [16, 0]], c: 1, m: 2, x: [0, 3] },
        { t: [[2, 1], [1, 0]], m: 1, x: [0, 4] }, { t: [[3, 1], [1, 0]], m: 1, x: [0, 5] },
        { t: [[1, 3], [1, 0]], c: 1, m: 3, x: [0, 2] }, { t: [[4, 1], [1, 0]], m: 1, x: [0, 2] },
        { t: [[1, 2], [7, 0]], c: 1, m: 2, x: [3, 3] },
      ].filter((q) => q.x[0] !== q.x[1]);
      const P = R.pick(presets);
      const U = polyU(P.t);
      const a = P.t[0][0], d = a * P.m;
      const n = R.pick([new Q(1, 2), new Q(-1, 2)]);
      const F = P.m === 1 ? null : [[P.c, P.m - 1]], Ftex = F ? polyTex(F) : '';
      const k = new Q(F ? P.c : 1, d);
      const p = finish({ family: 'power-sqrt', U, k, outer: Outer.pow(n), intTex: powIntegrand(Ftex, false, U, n),
        FE: F ? polyExpr(F) : '1', Fdx: F ? `${Ftex}\\,dx` : 'dx', uWhy: whyPower(U) });
      const [x0, x1] = P.x;
      const ua = ev(U.expr, { x: x0 }), ub = ev(U.expr, { x: x1 });
      const ra = Math.round(Math.sqrt(ua)), rb = Math.round(Math.sqrt(ub));
      const n1 = n.add(1), coef = k.div(n1), pw = n1.eq(new Q(3, 2)) ? 3 : 1;
      const val = coef.mul(rb ** pw - ra ** pw);
      const mid = `${coefStr(coef)}\\left(${ub}^{${n1.expTex()}} - ${ua}^{${n1.expTex()}}\\right) = ${coefStr(coef)}\\left(${rb ** pw} - ${ra ** pw}\\right)`;
      return addDefinite(p, x0, x1, U, val.tex(), val.expr(), mid);
    }
    if (r < 0.8) {
      const m = R.pick([1, 2, 2, 3]), a = R.pick([1, 1, 2, -1]);
      const U = polyU([[a, m]]);
      const d = a * m, c = m === 1 ? 1 : R.pick([1, Math.abs(d)]);
      const F = m === 1 ? null : [[c, m - 1]], Ftex = F ? polyTex(F) : '';
      const k = new Q(c, d);
      const p = finish({ family: 'exp', U, k, outer: Outer.exp(), intTex: `${Ftex}${Ftex ? '\\,' : ''}e^{${U.tex}}`,
        FE: F ? polyExpr(F) : '1', Fdx: F ? `${Ftex}\\,dx` : 'dx', uWhy: `Let $u$ be the exponent, $${U.tex}$.` });
      const [x0, x1] = R.pick([[0, 1], [0, 1], [0, 2]].filter(([, b]) => Math.abs(a * b ** m) <= 8));
      const ua = a * x0 ** m, ub = a * x1 ** m;
      const valTex = `${coefStr(k)}\\left(${eT(ub)} - ${eT(ua)}\\right)`;
      return addDefinite(p, x0, x1, U, valTex, `${k.expr()}*(exp(${ub}) - exp(${ua}))`, valTex);
    }
    const m = R.pick([1, 2, 2, 3]), q = R.pick([1, 1, 2, 3, 4]);
    const U = polyU([[1, m], [q, 0]]);
    const c = m === 1 ? R.pick([1, 2, 3]) : R.pick([1, m, 2]);
    const F = m === 1 ? null : [[c, m - 1]], Ftex = F ? polyTex(F) : `${c}`;
    const k = new Q(c, m);
    const p = finish({ family: 'log', U, k, outer: Outer.pow(-1), intTex: `\\frac{${Ftex}}{${U.tex}}`,
      FE: F ? polyExpr(F) : `${c}`, Fdx: `${Ftex}\\,dx`, uWhy: `Let $u$ be the denominator, $${U.tex}$.` });
    const x1 = R.pick([1, 2, 3].filter((v) => v ** m + q <= 30));
    const ua = q, ub = x1 ** m + q;
    const ratio = new Q(ub, ua);
    const lnT = ratio.d === 1 ? `\\ln ${ratio.n}` : `\\ln\\frac{${ratio.n}}{${ratio.d}}`;
    const valTex = `${coefStr(k)}${lnT}`;
    const mid = `${coefStr(k)}\\left(\\ln ${ub} - \\ln ${ua}\\right)`;
    return addDefinite(p, 0, x1, U, valTex, `${k.expr()}*log(${ub}/${ua})`, mid);
  }

  /* ---------- "find du" only ---------- */
  function famDu() {
    let terms;
    const r = Math.random();
    const co = () => R.pick([1, 1, 2, 3, 4, 5, 6, -1, -2, -3]);
    if (r < 0.3) terms = [[co(), R.pick([2, 3, 4, 5])], [R.pick([1, 2, 3, 5, 7, -4, -1]), 0]];
    else if (r < 0.55) terms = [[co(), 1], [R.pick([1, 2, 3, 5, -4, -1]), 0]];
    else if (r < 0.8) terms = [[co(), R.pick([2, 3, 4])], [co(), 1], [R.pick([0, 1, 2, -5]), 0]];
    else { const p = R.pick([3, 4, 5]); terms = [[co(), p], [co(), R.pick([2, 1])], [R.pick([0, 3, -2]), 0]]; }
    if (R.chance(0.15)) terms.reverse();
    const U = polyU(terms);
    const p = { family: 'du', uTex: U.tex, uE: U.expr, dTex: U.dTex, dE: U.dExpr };
    p.mainTex = `u = ${U.tex}`;
    p.xs = [-1.5, -0.8, 0.3, 0.9, 1.6, 2.2];
    p.us = [];
    const pieces = U.terms.map(([c, pw]) => `\\frac{d}{dx}\\left(${polyTex([[c, pw]])}\\right) = ${pw === 0 ? '0' : polyTex([[Q.of(c).mul(pw), pw - 1]])}`);
    p.steps = {
      du: { key: 'du', label: 'Find du', pre: 'du =', post: '\\,dx', v: 'x', mode: 'eq', ans: U.dExpr, ansTex: U.dTex,
        hint: 'Power rule on each term: bring the exponent down, subtract 1. Constants differentiate to 0.' },
    };
    p.solution = [
      { label: 'Term by term', tex: pieces.join(',\\quad '), note: 'Power rule: $\\frac{d}{dx}x^n = n x^{n-1}$; constants go to 0.' },
      { label: 'Assemble du', tex: `\\frac{du}{dx} = ${U.dTex} \\quad\\Rightarrow\\quad du = ${wrapIfSum(U.dTex)}\\,dx`, note: 'Multiply both sides by $dx$.' },
    ];
    return p;
  }

  /* ---------- levels ---------- */
  const retry = (fn) => () => {
    for (let i = 0; i < 80; i++) { try { return fn(); } catch (e) { if (e.message !== 'domain') throw e; } }
    throw new Error('generator failed');
  };
  const LEVELS = [
    { id: 1, group: 'Foundations', name: 'Pick u', steps: ['chooseU'], gen: retry(() => powerAny(SOFT, null)),
      concept: 'Look for a function sitting **inside** another function, usually the thing raised to a power or under a root. That inside piece is $u$. A good $u$ is one whose derivative also shows up (up to a constant) elsewhere in the integrand. In $\\int 2x\\,(x^2+3)^5\\,dx$ the inside is $x^2+3$, and its derivative $2x$ is right there.' },
    { id: 2, group: 'Foundations', name: 'Find du', steps: ['du'], gen: retry(famDu),
      concept: '$du$ is the derivative of $u$ times $dx$. If $u = x^3+4x$, then $\\frac{du}{dx} = 3x^2+4$, so $du = (3x^2+4)\\,dx$. Type only the derivative; the $dx$ is already printed for you.' },
    { id: 3, group: 'Foundations', name: 'Pick u and du', steps: ['u', 'du'], gen: retry(() => powerAny(SOFT, null)),
      concept: 'Put the first two together: choose the inside function as $u$, then differentiate it to get $du$. Nothing to integrate yet.' },
    { id: 4, group: 'Rewriting', name: 'Swap to u (exact match)', steps: ['u', 'du', 'rewrite'], gen: retry(() => powerAny(SOFT, true)),
      concept: 'When the leftover factor times $dx$ is exactly $du$, swap both pieces: the inside becomes $u$ and the leftover $\\cdot\\,dx$ becomes $du$. $\\int 3x^2(x^3+1)^4\\,dx = \\int u^4\\,du$. No $x$ may remain.' },
    { id: 5, group: 'Rewriting', name: 'Fix the constant', steps: ['u', 'du', 'rewrite'], gen: retry(() => powerAny(SOFT, false)),
      concept: 'Usually the leftover is off by a constant. With $u = x^2+1$, $du = 2x\\,dx$, but the integral only has $x\\,dx$. Divide: $x\\,dx = \\frac{1}{2}\\,du$, so $\\int x(x^2+1)^4\\,dx = \\int \\frac{1}{2}u^4\\,du$. Only constants can be fixed this way, never a leftover $x$.' },
    { id: 6, group: 'Full problems', name: 'Power rule', steps: ['u', 'du', 'rewrite', 'antiU', 'final'], gen: retry(() => powerAny(MIXED, null)),
      concept: 'Now finish the job. Integrate in $u$ with $\\int u^n\\,du = \\frac{u^{n+1}}{n+1} + C$, then put $u$ back. Roots and fractions are just exponents: $\\sqrt{u} = u^{1/2}$ and $\\frac{1}{u^3} = u^{-3}$.' },
    { id: 7, group: 'Full problems', name: 'Exponentials', steps: ['u', 'du', 'rewrite', 'antiU', 'final'], gen: retry(famExp),
      concept: '$\\int e^{u}\\,du = e^{u} + C$. For $e^{\\text{something}}$, try $u$ = the exponent. Same pattern as before: find $du$, fix the constant, integrate, substitute back.' },
    { id: 8, group: 'Full problems', name: 'Logs: ∫ du/u', steps: ['u', 'du', 'rewrite', 'antiU', 'final'], gen: retry(famLog),
      concept: '$\\int \\frac{1}{u}\\,du = \\ln|u| + C$. If the numerator is (a constant times) the derivative of the denominator, let $u$ = the denominator. Also watch for $\\frac{1}{x}$: it is the derivative of $\\ln x$, which makes $u = \\ln x$ work.' },
    { id: 9, group: 'Full problems', name: 'Leftover x', steps: ['u', 'du', 'xInU', 'rewrite', 'antiU', 'final'], gen: retry(famLeftover),
      concept: 'Sometimes an $x$ is still left after you replace $dx$. Solve the $u$ equation for $x$ and substitute that too. With $u = x+2$: $x = u-2$, so $\\int x\\sqrt{x+2}\\,dx = \\int (u-2)\\sqrt{u}\\,du$. Distribute, then power rule on each term.' },
    { id: 10, group: 'Definite integrals', name: 'Change the bounds', steps: ['u', 'du', 'lo', 'hi', 'rewrite', 'value'], gen: retry(famDefinite),
      concept: 'Convert the bounds too: plug each $x$-bound into $u$. Then evaluate in $u$, with no back-substitution. Exact answers like `1/2*ln(5)` or decimals both work.' },
    { id: 11, group: 'Bonus', name: 'Trig', steps: ['u', 'du', 'rewrite', 'antiU', 'final'], gen: retry(famTrig),
      concept: 'Same pattern with trig. $\\int \\sin u\\,du = -\\cos u$, $\\int \\cos u\\,du = \\sin u$, $\\int \\sec^2 u\\,du = \\tan u$. For $\\sin^4 x\\cos x$, take $u = \\sin x$, since $du = \\cos x\\,dx$.' },
    { id: 12, group: 'Bonus', name: 'Mixed review', steps: null, mix: [6, 7, 8, 9, 10, 11],
      concept: 'A random problem from levels 6–11. Same steps as the level it comes from.' },
  ];

  function generate(levelId) {
    let L = LEVELS.find((l) => l.id === levelId);
    let from = null;
    if (L.mix) { from = R.pick(L.mix); L = LEVELS.find((l) => l.id === from); }
    const p = L.gen();
    p.level = levelId;
    p.fromLevel = from;
    p.stepList = L.steps.map((k) => p.steps[k]).filter(Boolean);
    return p;
  }

  return { LEVELS, generate, Q, ev, _internal: { famDu, famLinear, famMono, famPolyFull, famExp, famLog, famTrig, famLeftover, famDefinite } };
});
