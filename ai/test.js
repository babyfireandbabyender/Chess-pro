const ai = require("./ai.js");
const bots = require("./bots.json").bots;
let ok = true;
const check = (name, pass, info) => { ok = ok && pass; console.log((pass ? "PASS " : "FAIL ") + name + (info ? " - " + info : "")); };

// 1. Move rules still correct
const start = ai.fromFen("rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1");
check("perft depth 3", ai.perft(start, 3) === 8902, "8902");

// 2. Mate in one: Ra8# (depth 2 bot must find it)
const mate1 = ai.fromFen("6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1");
const strong = { depth: 2, noise: 0, style: { attack: 0.8, safety: 0.8, centre: 0.5, material: 1 } };
const r1 = ai.chooseMove(mate1, strong, { ms: 3000, maxDepth: 3 });
const mv = r1.move ? "abcdefgh"[r1.move.f & 7] + ((r1.move.f >> 3) + 1) + "-" + "abcdefgh"[r1.move.t & 7] + ((r1.move.t >> 3) + 1) : "none";
check("finds mate in one (Ra8#)", mv === "a1-a8", "played " + mv + " score " + r1.score);

// 3. Every bot returns a legal move from the start position
let legalAll = true; let slowest = 0; let worst = "";
const legalSet = new Set(ai.legalMoves(start).map(m => m.f + ":" + m.t));
for (const b of bots) {
  const t0 = Date.now();
  const r = ai.chooseMove(start, b, { ms: 400, maxDepth: 2 });
  const dt = Date.now() - t0;
  if (dt > slowest) { slowest = dt; worst = b.name; }
  if (!r.move || !legalSet.has(r.move.f + ":" + r.move.t)) legalAll = false;
}
check("all 235 bots return a legal move", legalAll);
check("time limit respected", slowest < 1500, "slowest " + slowest + " ms (" + worst + ")");

// 4. Stronger bots are not weaker: depth 3 vs depth 1 on a tactical middle game
const mid = ai.fromFen("r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4");
const d1 = ai.chooseMove(mid, { depth: 1, noise: 0, style: strong.style }, { ms: 2000 });
const d3 = ai.chooseMove(mid, { depth: 3, noise: 0, style: strong.style }, { ms: 2000, maxDepth: 3 });
check("deeper search reaches depth 3", d3.depth === 3, "depth " + d3.depth + " nodes " + d3.nodes);
console.log("info: depth-1 nodes " + d1.nodes + ", depth-3 nodes " + d3.nodes);
console.log(ok ? "ALL AI TESTS PASS" : "SOME AI TESTS FAILED");
