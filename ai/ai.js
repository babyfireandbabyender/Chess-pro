// Cheater's Chess bot AI: our own chess code, not Stockfish.
// Step 1 (this file): board state, FEN, and legal move generation.
// Squares are numbered 0..63: a1 = 0, b1 = 1, ..., h8 = 63 (rank * 8 + file).
// Pieces: 0 empty; white P1 N2 B3 R4 Q5 K6; black = white + 8.

(function (root) {
  const P = 1, N = 2, B = 3, R = 4, Q = 5, K = 6;
  const KN = [[1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]];
  const KG = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];
  const DB = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
  const DR = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  const kind = p => (p > 8 ? p - 8 : p);
  const sideOf = p => (p === 0 ? -1 : p > 8 ? 1 : 0); // 0 white, 1 black
  const inside = (r, f) => r >= 0 && r < 8 && f >= 0 && f < 8;

  function fromFen(fen) {
    const parts = fen.trim().split(/\s+/);
    const b = new Array(64).fill(0);
    const rows = parts[0].split("/");
    const map = { p: 1, n: 2, b: 3, r: 4, q: 5, k: 6 };
    for (let i = 0; i < 8; i++) {
      const rank = 7 - i;
      let f = 0;
      for (const ch of rows[i]) {
        if (/\d/.test(ch)) { f += +ch; continue; }
        const lower = ch.toLowerCase();
        b[rank * 8 + f] = map[lower] + (ch === lower ? 8 : 0);
        f++;
      }
    }
    const side = parts[1] === "b" ? 1 : 0;
    const cr = parts[2] || "-";
    let castle = 0;
    if (cr.includes("K")) castle |= 1;
    if (cr.includes("Q")) castle |= 2;
    if (cr.includes("k")) castle |= 4;
    if (cr.includes("q")) castle |= 8;
    let ep = -1;
    if (parts[3] && parts[3] !== "-") {
      ep = (parts[3].charCodeAt(1) - 49) * 8 + (parts[3].charCodeAt(0) - 97);
    }
    return { b, side, castle, ep };
  }

  function attacked(b, sq, by) {
    const r = sq >> 3, f = sq & 7;
    // pawns: a white pawn attacks upward, a black pawn attacks downward
    const pr = by === 0 ? r - 1 : r + 1;
    const pawn = by === 0 ? P : P + 8;
    for (const df of [-1, 1]) {
      if (inside(pr, f + df) && b[pr * 8 + f + df] === pawn) return true;
    }
    const knight = (by === 0 ? N : N + 8);
    for (const [dr, df] of KN) {
      const rr = r + dr, ff = f + df;
      if (inside(rr, ff) && b[rr * 8 + ff] === knight) return true;
    }
    const king = (by === 0 ? K : K + 8);
    for (const [dr, df] of KG) {
      const rr = r + dr, ff = f + df;
      if (inside(rr, ff) && b[rr * 8 + ff] === king) return true;
    }
    const bishop = by === 0 ? B : B + 8, rook = by === 0 ? R : R + 8, queen = by === 0 ? Q : Q + 8;
    for (const [dr, df] of DB) {
      let rr = r + dr, ff = f + df;
      while (inside(rr, ff)) {
        const p = b[rr * 8 + ff];
        if (p) { if (p === bishop || p === queen) return true; break; }
        rr += dr; ff += df;
      }
    }
    for (const [dr, df] of DR) {
      let rr = r + dr, ff = f + df;
      while (inside(rr, ff)) {
        const p = b[rr * 8 + ff];
        if (p) { if (p === rook || p === queen) return true; break; }
        rr += dr; ff += df;
      }
    }
    return false;
  }

  function kingSquare(b, side) {
    const k = side === 0 ? K : K + 8;
    for (let s = 0; s < 64; s++) if (b[s] === k) return s;
    return -1;
  }

  function inCheck(st, side) {
    const ks = kingSquare(st.b, side);
    return ks < 0 ? false : attacked(st.b, ks, 1 - side);
  }

  // Pseudo-legal moves (may leave own king in check). Move: {f, t, promo, ep, castle}
  function pseudo(st) {
    const out = [];
    const b = st.b, side = st.side, mine = side === 0 ? 0 : 1;
    const enemyTest = p => p && sideOf(p) !== mine;
    for (let from = 0; from < 64; from++) {
      const p = b[from];
      if (!p || sideOf(p) !== mine) continue;
      const k = kind(p), r = from >> 3, f = from & 7;
      if (k === P) {
        const dir = mine === 0 ? 1 : -1;
        const startRank = mine === 0 ? 1 : 6, promoRank = mine === 0 ? 7 : 0;
        const r1 = r + dir;
        if (inside(r1, f) && !b[r1 * 8 + f]) {
          if (r1 === promoRank) for (const pr of [Q, R, B, N]) out.push({ f: from, t: r1 * 8 + f, promo: pr });
          else {
            out.push({ f: from, t: r1 * 8 + f, promo: 0 });
            const r2 = r + 2 * dir;
            if (r === startRank && !b[r2 * 8 + f]) out.push({ f: from, t: r2 * 8 + f, promo: 0, dbl: true });
          }
        }
        for (const df of [-1, 1]) {
          const ff = f + df, rr = r + dir;
          if (!inside(rr, ff)) continue;
          const to = rr * 8 + ff;
          if (enemyTest(b[to])) {
            if (rr === promoRank) for (const pr of [Q, R, B, N]) out.push({ f: from, t: to, promo: pr });
            else out.push({ f: from, t: to, promo: 0 });
          } else if (to === st.ep) out.push({ f: from, t: to, promo: 0, ep: true });
        }
      } else if (k === N || k === K) {
        const offs = k === N ? KN : KG;
        for (const [dr, df] of offs) {
          const rr = r + dr, ff = f + df;
          if (!inside(rr, ff)) continue;
          const to = rr * 8 + ff;
          if (!b[to] || enemyTest(b[to])) out.push({ f: from, t: to, promo: 0 });
        }
        if (k === K) castles(st, from, out, mine);
      } else {
        const dirs = k === B ? DB : k === R ? DR : DB.concat(DR);
        for (const [dr, df] of dirs) {
          let rr = r + dr, ff = f + df;
          while (inside(rr, ff)) {
            const to = rr * 8 + ff;
            if (!b[to]) out.push({ f: from, t: to, promo: 0 });
            else { if (enemyTest(b[to])) out.push({ f: from, t: to, promo: 0 }); break; }
            rr += dr; ff += df;
          }
        }
      }
    }
    return out;
  }

  function castles(st, from, out, mine) {
    const b = st.b;
    if (mine === 0) {
      if (from !== 4) return;
      if ((st.castle & 1) && b[7] === R && !b[5] && !b[6] && !attacked(b, 4, 1) && !attacked(b, 5, 1) && !attacked(b, 6, 1))
        out.push({ f: 4, t: 6, promo: 0, castle: true });
      if ((st.castle & 2) && b[0] === R && !b[1] && !b[2] && !b[3] && !attacked(b, 4, 1) && !attacked(b, 3, 1) && !attacked(b, 2, 1))
        out.push({ f: 4, t: 2, promo: 0, castle: true });
    } else {
      if (from !== 60) return;
      if ((st.castle & 4) && b[63] === R + 8 && !b[61] && !b[62] && !attacked(b, 60, 0) && !attacked(b, 61, 0) && !attacked(b, 62, 0))
        out.push({ f: 60, t: 62, promo: 0, castle: true });
      if ((st.castle & 8) && b[56] === R + 8 && !b[57] && !b[58] && !b[59] && !attacked(b, 60, 0) && !attacked(b, 59, 0) && !attacked(b, 58, 0))
        out.push({ f: 60, t: 58, promo: 0, castle: true });
    }
  }

  function makeMove(st, m) {
    const b = st.b.slice();
    const p = b[m.f];
    const mine = st.side;
    b[m.t] = m.promo ? m.promo + (mine === 1 ? 8 : 0) : p;
    b[m.f] = 0;
    if (m.ep) b[(m.f >> 3) * 8 + (m.t & 7)] = 0; // remove the captured pawn
    if (m.castle) {
      if (m.t === 6) { b[5] = b[7]; b[7] = 0; }
      else if (m.t === 2) { b[3] = b[0]; b[0] = 0; }
      else if (m.t === 62) { b[61] = b[63]; b[63] = 0; }
      else if (m.t === 58) { b[59] = b[56]; b[56] = 0; }
    }
    let castle = st.castle;
    if (kind(p) === K) castle &= mine === 0 ? ~3 : ~12;
    for (const s of [m.f, m.t]) {
      if (s === 0) castle &= ~2; else if (s === 7) castle &= ~1;
      else if (s === 56) castle &= ~8; else if (s === 63) castle &= ~4;
    }
    const ep = m.dbl ? (m.f + m.t) >> 1 : -1;
    return { b, side: 1 - mine, castle, ep };
  }

  function legalMoves(st) {
    const out = [];
    for (const m of pseudo(st)) {
      const next = makeMove(st, m);
      if (!inCheck(next, st.side)) out.push(m);
    }
    return out;
  }

  function perft(st, depth) {
    if (depth === 0) return 1;
    let n = 0;
    for (const m of legalMoves(st)) n += perft(makeMove(st, m), depth - 1);
    return n;
  }

  // ---------- evaluation ----------
  const VAL = [0, 100, 320, 330, 500, 900, 0];
  const MATE = 100000;
  const centreBonus = sq => {
    const r = sq >> 3, f = sq & 7;
    const d = Math.abs(3.5 - r) + Math.abs(3.5 - f);
    return 7 - d; // 0..7, higher near the centre
  };

  // Evaluation from the side to move's point of view (positive = good for side to move).
  function evaluate(st, style) {
    const b = st.b, me = st.side;
    let score = 0, mineCaps = 0, theirCaps = 0;
    let mineHang = 0, theirHang = 0;
    for (let sq = 0; sq < 64; sq++) {
      const p = b[sq];
      if (!p) continue;
      const k = kind(p), side = sideOf(p), sign = side === me ? 1 : -1;
      let v = VAL[k];
      if (k === N || k === B || k === P || k === Q) v += 4 * centreBonus(sq) * style.centre;
      if (k === P) {
        const adv = side === 0 ? (sq >> 3) - 1 : 6 - (sq >> 3);
        v += adv * 6;
      }
      score += sign * v;
    }
    // king safety: pawns in front of the king
    for (const side of [0, 1]) {
      const ks = kingSquare(b, side);
      if (ks < 0) continue;
      const r = ks >> 3, f = ks & 7, dir = side === 0 ? 1 : -1;
      let shield = 0;
      for (const df of [-1, 0, 1]) {
        const rr = r + dir, ff = f + df;
        if (inside(rr, ff) && b[rr * 8 + ff] === (side === 0 ? P : P + 8)) shield++;
      }
      const sign = side === me ? 1 : -1;
      score += sign * shield * 12 * style.safety;
    }
    // attack and safety: captures available and pieces left hanging
    for (const m of pseudo(st)) {
      if (b[m.t]) mineCaps++;
    }
    const other = { b, side: 1 - me, castle: st.castle, ep: -1 };
    for (const m of pseudo(other)) if (b[m.t]) theirCaps++;
    for (let sq = 0; sq < 64; sq++) {
      const p = b[sq];
      if (!p || kind(p) === K) continue;
      const side = sideOf(p);
      const attackedNow = attacked(b, sq, 1 - side);
      if (!attackedNow) continue;
      const defended = attacked(b, sq, side);
      if (!defended) { if (side === me) mineHang += VAL[kind(p)]; else theirHang += VAL[kind(p)]; }
    }
    score += style.attack * (mineCaps - theirCaps) * 6;
    score -= style.safety * mineHang * 0.5;
    score += style.safety * theirHang * 0.5;
    return score;
  }

  // ---------- search ----------
  const ORDER = { captureBase: 1000 };
  function orderMoves(st, moves) {
    const b = st.b;
    return moves.map(m => {
      const victim = b[m.t] ? VAL[kind(b[m.t])] : 0;
      const attacker = VAL[kind(b[m.f])];
      const sc = (victim ? ORDER.captureBase + victim * 10 - attacker : 0) + (m.promo ? 800 + VAL[m.promo] : 0);
      return { m, sc };
    }).sort((x, y) => y.sc - x.sc).map(x => x.m);
  }

  function keyOf(st) {
    return st.b.join(",") + "|" + st.side + "|" + st.castle + "|" + st.ep;
  }

  function quiesce(st, alpha, beta, ctx, style) {
    ctx.nodes++;
    if (ctx.stop || ((ctx.nodes & 1023) === 0 && Date.now() > ctx.deadline)) { ctx.stop = true; return 0; }
    const stand = evaluate(st, style);
    if (stand >= beta) return stand;
    if (stand > alpha) alpha = stand;
    const caps = orderMoves(st, pseudo(st).filter(m => st.b[m.t] || m.ep));
    for (const m of caps) {
      const next = makeMove(st, m);
      if (inCheck(next, st.side)) continue;
      const sc = -quiesce(next, -beta, -alpha, ctx, style);
      if (ctx.stop) return 0;
      if (sc >= beta) return sc;
      if (sc > alpha) alpha = sc;
    }
    return alpha;
  }

  function search(st, depth, alpha, beta, ply, ctx, style) {
    ctx.nodes++;
    if (ctx.stop || ((ctx.nodes & 1023) === 0 && Date.now() > ctx.deadline)) { ctx.stop = true; return 0; }
    if (depth <= 0) return quiesce(st, alpha, beta, ctx, style);
    const key = keyOf(st);
    const hit = ctx.tt.get(key);
    if (hit && hit.depth >= depth) {
      if (hit.flag === 0) return hit.score;
      if (hit.flag === 1 && hit.score >= beta) return hit.score;
      if (hit.flag === 2 && hit.score <= alpha) return hit.score;
    }
    const moves = legalMoves(st);
    if (!moves.length) return inCheck(st, st.side) ? -MATE + ply : 0;
    const ordered = orderMoves(st, moves);
    const alpha0 = alpha;
    let best = -Infinity;
    for (const m of ordered) {
      const sc = -search(makeMove(st, m), depth - 1, -beta, -alpha, ply + 1, ctx, style);
      if (ctx.stop) return 0;
      if (sc > best) best = sc;
      if (sc > alpha) alpha = sc;
      if (alpha >= beta) break;
    }
    const flag = best <= alpha0 ? 2 : best >= beta ? 1 : 0;
    ctx.tt.set(key, { depth, score: best, flag });
    return best;
  }

  // Bot settings come from bots.json: depth, noise (0-100) and the style weights.
  // opts: { ms: time limit per move, maxDepth: cap on depth }
  function chooseMove(fen, bot, opts) {
    const o = Object.assign({ ms: 1500, maxDepth: 4 }, opts || {});
    const st = typeof fen === "string" ? fromFen(fen) : fen;
    const moves = legalMoves(st);
    if (!moves.length) return { move: null, score: 0, depth: 0 };
    const style = Object.assign({ attack: 0.5, safety: 0.5, centre: 0.5, material: 1 }, bot.style || {});
    const depthWanted = Math.min(bot.depth || 2, o.maxDepth);
    const ctx = { nodes: 0, stop: false, deadline: Date.now() + o.ms, tt: new Map() };
    let best = { move: moves[0], score: -Infinity }, reached = 0;
    let scored = [];
    for (let d = 1; d <= depthWanted; d++) {
      const roundScores = [];
      let alpha = -Infinity, beta = Infinity, bestHere = null, bestScore = -Infinity;
      for (const m of orderMoves(st, moves)) {
        const sc = -search(makeMove(st, m), d - 1, -beta, -alpha, 1, ctx, style);
        if (ctx.stop) break;
        roundScores.push({ m, sc });
        if (sc > bestScore) { bestScore = sc; bestHere = m; }
        if (sc > alpha) alpha = sc;
      }
      if (ctx.stop) break;
      reached = d;
      scored = roundScores.sort((x, y) => y.sc - x.sc);
      best = { move: bestHere, score: bestScore };
    }
    // Randomness: a noisy bot sometimes picks another move that is nearly as good.
    const noise = Math.max(0, Math.min(100, bot.noise || 0)) / 100;
    if (scored.length > 1 && Math.random() < noise) {
      const close = scored.filter(x => x.sc >= best.score - 80);
      const pick = close[Math.floor(Math.random() * close.length)];
      return { move: pick.m, score: pick.sc, depth: reached, nodes: ctx.nodes, noisy: true };
    }
    return { move: best.move, score: best.score, depth: reached, nodes: ctx.nodes, noisy: false };
  }

  const api = { fromFen, legalMoves, makeMove, inCheck, perft, evaluate, chooseMove };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.CheaterAI = api;
})(typeof self !== "undefined" ? self : this);
