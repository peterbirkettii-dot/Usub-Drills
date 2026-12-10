/* app.js — page logic: level picker, step inputs, checking, hints, solutions, progress. */
(function () {
  'use strict';
  const G = window.USubGen, C = window.USubCheck;
  const STREAK_GOAL = 5;
  const KEY = 'usub-drills-progress-v1';

  /* ---------- progress (browser storage is optional) ---------- */
  function load() {
    try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; }
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(progress)); } catch (e) { /* storage blocked: progress lasts this visit only */ }
  }
  let progress = load();
  progress.levels = progress.levels || {};
  progress.closedConcepts = progress.closedConcepts || {};
  const lv = (id) => (progress.levels[id] = progress.levels[id] || { streak: 0, solved: 0, mastered: false });

  /* ---------- rendering helpers ---------- */
  const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
  function tex(target, t, display) {
    target.textContent = '';
    if (!t) return target;
    try { target.appendChild(window.MathJax.tex2svg(t, { display: !!display })); } catch (e) { target.textContent = t; }
    return target;
  }
  // text with $inline math$, **bold**, `code`
  function rich(target, text) {
    target.textContent = '';
    String(text).split(/(\$[^$]+\$|\*\*[^*]+\*\*|`[^`]+`)/).forEach((part) => {
      if (!part) return;
      if (part[0] === '$') tex(target.appendChild(el('span')), part.slice(1, -1), false);
      else if (part.startsWith('**')) target.appendChild(el('strong', null, part.slice(2, -2)));
      else if (part[0] === '`') target.appendChild(el('code', null, part.slice(1, -1)));
      else target.appendChild(document.createTextNode(part));
    });
    return target;
  }

  /* ---------- state ---------- */
  const startLevel = G.LEVELS.some((l) => l.id === progress.last) ? progress.last : 1;
  const state = { level: startLevel, prob: null, rows: [], ok: [], revealed: false, done: false };
  window.USubApp = { state }; // handy for debugging from the console

  /* ---------- level navigation ---------- */
  function renderRail() {
    const rail = document.getElementById('rail');
    rail.textContent = '';
    const groups = [];
    G.LEVELS.forEach((L) => {
      let g = groups.find((x) => x.name === L.group);
      if (!g) groups.push((g = { name: L.group, levels: [] }));
      g.levels.push(L);
    });
    groups.forEach((g) => {
      const box = el('div', 'rail-group');
      box.appendChild(el('h2', null, g.name));
      const ol = el('ol');
      g.levels.forEach((L) => {
        const li = el('li');
        const b = el('button', 'lvl');
        b.type = 'button';
        b.setAttribute('aria-current', String(L.id === state.level));
        b.appendChild(el('span', 'lvl-num', String(L.id).padStart(2, '0')));
        b.appendChild(el('span', 'lvl-name', L.name));
        const p = lv(L.id);
        if (p.mastered) b.appendChild(el('span', 'mastered', 'Done'));
        else {
          const dots = el('span', 'dots');
          dots.setAttribute('aria-label', `${p.streak} of ${STREAK_GOAL} in a row`);
          for (let i = 0; i < STREAK_GOAL; i++) dots.appendChild(el('i', i < p.streak ? 'on' : ''));
          b.appendChild(dots);
        }
        b.addEventListener('click', () => setLevel(L.id));
        li.appendChild(b);
        ol.appendChild(li);
      });
      box.appendChild(ol);
      rail.appendChild(box);
    });

    const sel = document.getElementById('levelSelect');
    sel.textContent = '';
    G.LEVELS.forEach((L) => {
      const o = el('option', null, `Level ${L.id} · ${L.name}${lv(L.id).mastered ? '  ✓' : ''}`);
      o.value = L.id;
      if (L.id === state.level) o.selected = true;
      sel.appendChild(o);
    });
  }

  function setLevel(id) {
    state.level = id;
    progress.last = id;
    save();
    renderRail();
    newProblem();
    document.getElementById('sheet').scrollIntoView({ block: 'start', behavior: 'smooth' });
  }

  /* ---------- problem ---------- */
  function newProblem() {
    state.prob = G.generate(state.level);
    state.revealed = false;
    state.done = false;
    state.ok = state.prob.stepList.map(() => false);
    renderSheet();
  }

  function promptFor(L, prob) {
    if (prob.family === 'du') return 'Find du';
    if (L.steps && L.steps[0] === 'chooseU') return 'Which u?';
    if (L.id === 10 || prob.valE !== undefined) return 'Evaluate';
    if (L.steps && L.steps.length <= 3) return 'Set it up';
    return 'Integrate';
  }

  function renderSheet() {
    const sheet = document.getElementById('sheet');
    const L = G.LEVELS.find((l) => l.id === state.level);
    const prob = state.prob;
    const p = lv(L.id);
    sheet.textContent = '';

    // heading
    const head = el('div', 'sheet-head');
    const hl = el('div');
    hl.appendChild(el('div', 'eyebrow', `Level ${L.id} · ${L.group}`));
    hl.appendChild(el('h2', null, L.name));
    head.appendChild(hl);
    const st = el('div', 'streak');
    st.innerHTML = p.mastered
      ? `Mastered · <b>${p.solved}</b> solved`
      : `In a row: <b>${p.streak}</b>/${STREAK_GOAL} · solved <b>${p.solved}</b>`;
    head.appendChild(st);
    sheet.appendChild(head);

    // concept
    const det = el('details', 'concept');
    det.open = !progress.closedConcepts[L.id];
    det.appendChild(el('summary', null, 'How this level works'));
    det.appendChild(rich(el('p'), L.concept));
    det.addEventListener('toggle', () => { progress.closedConcepts[L.id] = !det.open; save(); });
    sheet.appendChild(det);

    // the problem
    const box = el('div', 'problem');
    box.appendChild(el('div', 'ask', promptFor(L, prob)));
    tex(box.appendChild(el('div', 'big')), prob.mainTex, true);
    if (prob.fromLevel) {
      const src = G.LEVELS.find((l) => l.id === prob.fromLevel);
      box.appendChild(el('div', 'from', `From level ${src.id}: ${src.name}`));
    }
    sheet.appendChild(box);

    // steps
    const ol = el('ol', 'steps');
    state.rows = prob.stepList.map((step, i) => {
      const row = step.kind === 'choice' ? choiceRow(step, i) : exprRow(step, i);
      ol.appendChild(row.li);
      return row;
    });
    sheet.appendChild(ol);

    // actions
    const actions = el('div', 'actions');
    const checkBtn = button('Check', 'btn primary', checkAll);
    const hintBtn = button('Hint', 'btn', showHint);
    const solBtn = button('Show solution', 'btn', reveal);
    const nextBtn = button('New problem', 'btn quiet', newProblem);
    nextBtn.id = 'nextBtn';
    if (prob.stepList[0].kind === 'choice') checkBtn.hidden = true;
    actions.append(checkBtn, hintBtn, solBtn, el('span', 'spacer'), nextBtn);
    if (prob.stepList[0].kind !== 'choice') actions.appendChild(el('span', 'kbd', 'Enter checks a step'));
    sheet.appendChild(actions);

    const result = el('div', 'result');
    result.id = 'result';
    result.hidden = true;
    sheet.appendChild(result);

    const sol = el('section', 'solution');
    sol.id = 'solution';
    sol.hidden = true;
    sheet.appendChild(sol);

    sheet.appendChild(typingHelp());

    const first = sheet.querySelector('.step input');
    if (first && window.matchMedia('(pointer: fine)').matches) first.focus({ preventScroll: true });
  }

  function button(label, cls, fn) {
    const b = el('button', cls, label);
    b.type = 'button';
    b.addEventListener('click', fn);
    return b;
  }

  function exprRow(step, i) {
    const li = el('li', 'step');
    const lab = el('div', 'step-label', step.label);
    if (step.v) lab.appendChild(el('small', null, `in terms of ${step.v}`));
    li.appendChild(lab);
    const body = el('div', 'step-body');
    const line = el('div', 'line');
    if (step.pre) tex(line.appendChild(el('span', 'pre')), step.pre, false);
    const input = el('input');
    input.type = 'text';
    input.id = `step-${state.prob.level}-${i}`;
    input.autocomplete = 'off';
    input.spellcheck = false;
    input.setAttribute('autocapitalize', 'off');
    input.setAttribute('aria-label', step.label);
    input.placeholder = placeholderFor(step);
    line.appendChild(input);
    if (step.post) tex(line.appendChild(el('span', 'post')), step.post, false);
    const pill = el('span', 'pill');
    pill.hidden = true;
    line.appendChild(pill);
    body.appendChild(line);
    const preview = el('div', 'preview');
    body.appendChild(preview);
    const msg = el('div', 'msg');
    msg.hidden = true;
    body.appendChild(msg);
    li.appendChild(body);

    let t;
    input.addEventListener('input', () => {
      clearTimeout(t);
      t = setTimeout(() => updatePreview(input.value, preview), 120);
      if (li.classList.contains('bad')) setStatus(i, null);
    });
    input.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter') return;
      e.preventDefault();
      const ok = checkStep(i, true);
      if (ok) focusNext(i);
    });
    return { li, input, pill, msg, preview, step };
  }

  function placeholderFor(step) {
    const ex = {
      u: 'e.g. x^2 + 3', du: 'e.g. 2x', rewrite: 'e.g. 1/2 u^5', antiU: 'e.g. u^6/12', final: 'e.g. (x^2+3)^6/12',
      xInU: 'e.g. u - 2', lo: 'a number', hi: 'a number', value: 'exact or decimal',
    };
    return ex[step.key] || '';
  }

  function updatePreview(value, preview) {
    preview.classList.remove('unreadable');
    if (!value.trim()) { preview.textContent = ''; return; }
    const t = C.toTex(value);
    if (t === null) {
      preview.classList.add('unreadable');
      preview.textContent = 'Keep typing… (not readable yet)';
      return;
    }
    preview.textContent = '';
    preview.appendChild(el('span', 'lbl', 'reads as'));
    tex(preview.appendChild(el('span')), t, false);
  }

  function choiceRow(step, i) {
    const li = el('li', 'step');
    li.appendChild(el('div', 'step-label', step.label));
    const body = el('div', 'step-body');
    const grid = el('div', 'choices');
    const btns = step.options.map((opt, j) => {
      const b = el('button', 'choice');
      b.type = 'button';
      tex(b.appendChild(el('span')), `u = ${opt.tex}`, false);
      b.addEventListener('click', () => {
        if (state.ok[i]) return;
        const r = C.check(step, j, state.prob);
        if (r.ok) {
          b.classList.add('ok');
          btns.forEach((x) => (x.disabled = true));
          showMsg(i, 'ok', step.why);
          markOk(i);
        } else {
          b.classList.add('bad');
          b.disabled = true;
          li.classList.add('bad');
          showMsg(i, 'bad', 'Not that one. ' + step.hint);
        }
      });
      grid.appendChild(b);
      return b;
    });
    body.appendChild(grid);
    const msg = el('div', 'msg');
    msg.hidden = true;
    body.appendChild(msg);
    li.appendChild(body);
    return { li, msg, btns, step };
  }

  /* ---------- checking ---------- */
  function setStatus(i, ok) {
    const r = state.rows[i];
    r.li.classList.toggle('ok', ok === true);
    r.li.classList.toggle('bad', ok === false);
    if (r.pill) {
      r.pill.hidden = ok === null;
      r.pill.className = 'pill ' + (ok ? 'ok' : 'bad');
      r.pill.textContent = ok ? 'Right' : 'Not yet';
    }
    if (ok === null && r.msg.classList.contains('bad')) r.msg.hidden = true;
  }
  function showMsg(i, kind, text) {
    const r = state.rows[i];
    r.msg.className = 'msg ' + kind;
    rich(r.msg, text);
    r.msg.hidden = false;
  }
  function markOk(i) {
    state.ok[i] = true;
    setStatus(i, true);
    if (state.ok.every(Boolean)) finish();
  }

  function checkStep(i, fromEnter) {
    const r = state.rows[i];
    if (r.step.kind === 'choice') return state.ok[i];
    const res = C.check(r.step, r.input.value, state.prob);
    if (res.empty) {
      if (fromEnter) showMsg(i, 'bad', res.msg);
      return false;
    }
    if (res.ok) {
      if (!r.msg.classList.contains('key')) r.msg.hidden = true;
      markOk(i);
      return true;
    }
    state.ok[i] = false;
    setStatus(i, false);
    showMsg(i, 'bad', res.msg);
    return false;
  }

  function checkAll() {
    let any = false;
    state.rows.forEach((r, i) => {
      if (r.step.kind === 'choice') return;
      if (r.input.value.trim()) { any = true; checkStep(i, false); }
    });
    if (!any) {
      const i = state.rows.findIndex((r) => r.step.kind !== 'choice');
      if (i >= 0) { showMsg(i, 'bad', 'Type an answer first.'); state.rows[i].input.focus(); }
      return;
    }
    const firstBad = state.rows.findIndex((r, i) => !state.ok[i] && r.input);
    if (firstBad >= 0 && !state.done) state.rows[firstBad].input.focus();
  }

  function focusNext(i) {
    for (let j = i + 1; j < state.rows.length; j++) {
      if (!state.ok[j] && state.rows[j].input) { state.rows[j].input.focus(); return; }
    }
    for (let j = 0; j < i; j++) {
      if (!state.ok[j] && state.rows[j].input) { state.rows[j].input.focus(); return; }
    }
  }

  function showHint() {
    const i = state.ok.findIndex((v) => !v);
    if (i < 0) return;
    showMsg(i, 'hint', state.rows[i].step.hint);
    if (state.rows[i].input) state.rows[i].input.focus();
  }

  function reveal() {
    if (state.revealed) { document.getElementById('solution').scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
    state.revealed = true;
    if (!state.done) {
      const p = lv(state.level);
      p.streak = 0;
      save();
      renderRail();
      refreshStreak();
    }
    state.rows.forEach((r, i) => {
      if (state.ok[i]) return;
      if (r.step.kind === 'choice') {
        r.btns.forEach((b, j) => { if (r.step.options[j].correct) b.classList.add('ok'); b.disabled = true; });
        showMsg(i, 'ok', r.step.why);
        return;
      }
      const ansTex = r.step.ansTex + (r.step.mode === 'C' ? ' + C' : '');
      r.msg.className = 'msg key';
      r.msg.textContent = '';
      tex(r.msg.appendChild(el('span')), ansTex, false);
      r.msg.hidden = false;
    });
    const sol = document.getElementById('solution');
    sol.textContent = '';
    sol.appendChild(el('h3', null, 'Worked solution'));
    const ol = el('ol');
    state.prob.solution.forEach((s) => {
      const li = el('li');
      li.appendChild(el('div', 'sol-label', s.label));
      tex(li.appendChild(el('div', 'sol-math')), s.tex, true);
      if (s.note) rich(li.appendChild(el('div', 'sol-note')), s.note);
      ol.appendChild(li);
    });
    sol.appendChild(ol);
    sol.hidden = false;
    sol.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function refreshStreak() {
    const p = lv(state.level);
    const st = document.querySelector('.streak');
    if (st) st.innerHTML = p.mastered
      ? `Mastered · <b>${p.solved}</b> solved`
      : `In a row: <b>${p.streak}</b>/${STREAK_GOAL} · solved <b>${p.solved}</b>`;
  }

  function finish() {
    if (state.done) return;
    state.done = true;
    const p = lv(state.level);
    const result = document.getElementById('result');
    result.textContent = '';
    let justMastered = false;
    if (!state.revealed) {
      p.solved++;
      p.streak++;
      if (p.streak >= STREAK_GOAL && !p.mastered) { p.mastered = true; justMastered = true; }
      save();
      renderRail();
      refreshStreak();
      result.className = 'result';
      result.appendChild(el('strong', null, justMastered ? 'Level mastered' : 'Solved'));
      result.appendChild(el('span', null, justMastered
        ? `${STREAK_GOAL} in a row without opening the solution.`
        : p.mastered ? 'Keep it sharp, or move on.' : `${p.streak} of ${STREAK_GOAL} in a row.`));
    } else {
      result.className = 'result plain';
      result.appendChild(el('strong', null, 'All steps filled in'));
      result.appendChild(el('span', null, 'The solution was open, so this one does not count toward the streak.'));
    }
    const next = G.LEVELS.find((l) => l.id === state.level + 1);
    result.appendChild(button('Next problem', 'btn primary', newProblem));
    if (p.mastered && next) result.appendChild(button(`Go to level ${next.id}: ${next.name}`, 'btn', () => setLevel(next.id)));
    result.hidden = false;
    result.querySelector('.btn.primary').focus({ preventScroll: true });
    result.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  /* ---------- typing help ---------- */
  function typingHelp() {
    const d = el('details', 'typing');
    d.appendChild(el('summary', null, 'How to type answers'));
    const wrap = el('div', 'typing-wrap');
    const tbl = el('table');
    [
      ['Powers', '`x^2`, `(x^2+1)^5`, `u^(3/2)`'],
      ['Multiply', '`2x`, `3(x+1)`, `x*e^x` (use * between letters)'],
      ['Fractions', '`1/2 u^4`, `u^6/12`, `1/(x+1)`'],
      ['Roots', '`sqrt(x+1)`, or `(x+1)^(1/2)`'],
      ['e and ln', '`e^(x^2)`, `exp(x^2)`, `ln(x)`, `ln|x+1|`'],
      ['Trig', '`sin(x)^3`, `sin^3(x)`, `cos(2x)`, `sec(x)^2`'],
      ['+ C', 'Optional. Any constant you add is accepted.'],
      ['Prefixes', '`u =` and a trailing `dx` are ignored, so `du = 2x dx` is fine.'],
    ].forEach(([a, b]) => {
      const tr = el('tr');
      tr.appendChild(el('td', null, a));
      tr.appendChild(rich(el('td'), b));
      tbl.appendChild(tr);
    });
    wrap.appendChild(tbl);
    d.appendChild(wrap);
    return d;
  }

  /* ---------- boot ---------- */
  document.getElementById('levelSelect').addEventListener('change', (e) => setLevel(+e.target.value));
  const reset = document.getElementById('resetBtn');
  reset.addEventListener('click', () => {
    if (!reset.classList.contains('armed')) {
      reset.classList.add('armed');
      reset.textContent = 'Click again to erase all progress';
      setTimeout(() => { reset.classList.remove('armed'); reset.textContent = 'Reset progress'; }, 4000);
      return;
    }
    progress = { levels: {}, closedConcepts: {}, last: state.level };
    save();
    reset.classList.remove('armed');
    reset.textContent = 'Progress erased';
    renderRail();
    renderSheet();
  });

  function boot() {
    if (!window.math || !G || !C) {
      document.getElementById('loading').textContent = 'Could not load the math libraries. Check your connection and reload.';
      return;
    }
    try { document.head.appendChild(window.MathJax.svgStylesheet()); } catch (e) { /* older MathJax: inline styles still work */ }
    renderRail();
    newProblem();
  }
  const ready = window.MathJax && window.MathJax.startup && window.MathJax.startup.promise;
  if (ready) ready.then(boot); else window.addEventListener('load', () => (window.MathJax.startup ? window.MathJax.startup.promise.then(boot) : boot()));
})();
