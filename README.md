# u-Sub Drills

Step-by-step practice for u-substitution. It starts with nothing but picking u, then adds one skill per level until you're doing full indefinite and definite integrals.

Every problem is randomly generated, so you never run out. Answers are checked by evaluating what you type at several test points, so any equivalent form is accepted (`u^6/12`, `1/12 u^6`, and `(1/12)*u^6` all count). Antiderivatives are accepted up to a constant.

## Levels

| # | Level | What you enter |
|---|-------|----------------|
| 1 | Pick u | Choose u from four options |
| 2 | Find du | du for a given polynomial u |
| 3 | Pick u and du | u and du from an integral |
| 4 | Swap to u (exact match) | u, du, the integral rewritten in u |
| 5 | Fix the constant | Same, but the leftover is off by a constant (x dx = ½ du) |
| 6 | Power rule | Full solve: u, du, rewrite, integrate, back-substitute. Includes roots and negative powers |
| 7 | Exponentials | Full solve with e^u |
| 8 | Logs: ∫ du/u | Full solve with ln\|u\|, including u = ln x |
| 9 | Leftover x | Full solve where you also solve for x in terms of u |
| 10 | Change the bounds | Definite integrals: new bounds, rewrite, evaluate |
| 11 | Trig (bonus) | sin, cos, sec², powers of sin/cos/tan |
| 12 | Mixed review | Random problems from levels 6–11 |

Levels 1–10 use no trig. Five correct in a row without opening the solution marks a level as mastered. Progress is saved in your browser.

Each problem has a **Hint** (for the first step you haven't gotten yet) and a **Show solution** with every step written out.

## Typing answers

| | Examples |
|---|---|
| Powers | `x^2`, `(x^2+1)^5`, `u^(3/2)` |
| Multiply | `2x`, `3(x+1)`, `x*e^x` |
| Fractions | `1/2 u^4`, `u^6/12` |
| Roots | `sqrt(x+1)` |
| e and ln | `e^(x^2)`, `ln(x)`, `ln|x+1|` |
| Trig | `sin(x)^3`, `sin^3(x)`, `sec(x)^2` |

`+ C` is optional. A live preview under each box shows how your input was read.

## Put it on GitHub Pages

1. Create a new public repository on GitHub (for example `usub-drills`).
2. Upload everything in this folder to the repository root: `index.html`, `.nojekyll`, `README.md`, and the `css/` and `js/` folders. (On github.com: **Add file → Upload files**, then drag the folder contents in.)
3. In the repository go to **Settings → Pages**. Under **Build and deployment**, set Source to **Deploy from a branch**, Branch to **main**, folder **/ (root)**, and save.
4. After a minute the site is live at `https://<your-username>.github.io/usub-drills/`.

No build step. The page loads math.js (expression parsing) and MathJax (rendering) from the jsDelivr CDN.

To run it locally, open `index.html` in a browser, or run `python3 -m http.server` in this folder and visit `http://localhost:8000`.

## Files

```
index.html       page shell
css/style.css    styles (light and dark)
js/gen.js        problem generators, levels, worked solutions
js/check.js      input parsing and answer checking
js/app.js        page logic: levels, inputs, hints, progress
```

## Adding or changing problems

Levels live at the bottom of `js/gen.js` in the `LEVELS` array. Each level lists which steps to ask (`chooseU`, `u`, `du`, `xInU`, `rewrite`, `antiU`, `final`, `lo`, `hi`, `value`) and a generator function. The generator families (`famMono`, `famExp`, `famLog`, `famTrig`, `famLeftover`, `famDefinite`, …) build a problem from an inner function u, a constant k, and an outer function, and `finish()` derives every step's answer and the worked solution from those. To add a new level, write or reuse a family and add an entry to `LEVELS`.
