// Checks the Domino Effect boards: node tools/check-domino-boards.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const file = new URL("../static/lab/domino-effect/boards.js", import.meta.url);
const sandbox = { window: {} };
vm.runInNewContext(readFileSync(file, "utf8"), sandbox);
// Copy into this realm so deepEqual compares plain values.
const BOARDS = JSON.parse(JSON.stringify(sandbox.window.DOMINO_BOARDS));
const { cascade, score, won, solve, curve } = sandbox.window.DOMINO_RULES;

const BOX = { w: 92, h: 52 };
const SOCKET = 22;

// Waves with no breaker, then the number of placements and the winning ones.
const EXPECTED = [
  { waves: ["Ledger", "Payments", "Checkout", "Gateway"], links: 5, total: 5, wins: 3, best: 6,
    bestCuts: [["Payments>Ledger"]] },
  { waves: ["Ledger", "Fraud Payments", "Checkout", "Gateway"], links: 7, total: 7, wins: 1, best: 5,
    bestCuts: [["Checkout>Payments"]] },
  { waves: ["Ledger", "Checkout Payments", "Cart", "Gateway"], links: 9, total: 36, wins: 3, best: 10,
    bestCuts: [["Checkout>Ledger", "Payments>Ledger"]] },
  { waves: ["Ledger", "Fraud Payments Pricing", "Checkout", "Gateway"], links: 10, total: 45, wins: 2, best: 8,
    bestCuts: [["Checkout>Payments", "Pricing>Ledger"]], trap: ["Fraud>Ledger", "Gateway>Checkout"] },
  { waves: ["Ledger", "Fraud Payments Pricing", "Cart Checkout", "Gateway"], links: 11, total: 55, wins: 2, best: 8,
    bestCuts: [["Fraud>Ledger", "Pricing>Ledger"]], trap: ["Payments>Ledger"] },
];

assert.equal(BOARDS.length, EXPECTED.length);

BOARDS.forEach((board, n) => {
  const want = EXPECTED[n];
  const name = (i) => `${board.links[i][0]}>${board.links[i][1]}`;
  const about = `board ${board.id}`;
  const solved = solve(board);

  assert.equal(board.links.length, want.links, `${about}: links`);
  assert.deepEqual([...cascade(board, new Set()).waves].map((w) => [...w].sort().join(" ")), want.waves, `${about}: waves`);
  assert.equal(solved.total, want.total, `${about}: placements`);
  assert.equal(solved.wins.length, want.wins, `${about}: winning placements`);
  assert.equal(solved.best, want.best, `${about}: best score`);
  const bestCuts = [...solved.wins].filter((w) => w.score === solved.best).map((w) => [...w.cut].map(name));
  assert.equal(JSON.stringify(bestCuts), JSON.stringify(want.bestCuts), `${about}: best placement`);
  assert.ok(won(board, new Set(solved.answer)) && score(board, new Set(solved.answer)) === solved.best);

  // No single breaker wins a two-breaker board.
  if (board.breakers === 2) {
    assert.ok(board.links.every((_, i) => !won(board, new Set([i]))), `${about}: one breaker wins`);
  }
  // Traps tie for the best single breaker but are in no winning pair.
  if (want.trap) {
    const singles = board.links.map((_, i) => score(board, new Set([i])));
    const top = Math.max(...singles);
    for (const link of want.trap) {
      const i = board.links.findIndex((_, k) => name(k) === link);
      assert.equal(singles[i], top, `${about}: ${link} is a best single breaker`);
      assert.ok(solved.wins.every((w) => ![...w.cut].includes(i)), `${about}: ${link} is in no winning pair`);
    }
  }

  // Layout: links point down, nothing a player taps or reads is covered.
  const services = Object.entries(board.services);
  const boxGap = (p, s) =>
    Math.hypot(Math.max(Math.abs(p.x - s.x) - BOX.w / 2, 0), Math.max(Math.abs(p.y - s.y) - BOX.h / 2, 0));
  services.forEach(([a, s], i) => {
    assert.ok(s.x - BOX.w / 2 >= 0 && s.x + BOX.w / 2 <= 328, `${about}: ${a} leaves the board sideways`);
    assert.ok(s.y - BOX.h / 2 >= 0 && s.y + BOX.h / 2 <= board.height, `${about}: ${a} leaves the board`);
    for (const [b, o] of services.slice(i + 1)) {
      assert.ok(Math.abs(s.x - o.x) >= BOX.w || Math.abs(s.y - o.y) >= BOX.h, `${about}: ${a} overlaps ${b}`);
    }
  });
  const curves = board.links.map((link) => curve(board, link));
  curves.forEach((k, i) => {
    assert.ok(k.a.y < k.b.y, `${about}: ${name(i)} does not point down`);
    const p = k.socket;
    assert.ok(p.x >= SOCKET && p.x <= 328 - SOCKET && p.y >= SOCKET && p.y <= board.height - SOCKET,
      `${about}: socket ${name(i)} leaves the board`);
    for (const [service, s] of services) {
      assert.ok(boxGap(p, s) >= SOCKET, `${about}: socket ${name(i)} covers ${service} by ${(SOCKET - boxGap(p, s)).toFixed(1)}`);
      // A line must not run behind a box it doesn't connect.
      if (service === board.links[i][0] || service === board.links[i][1]) continue;
      for (let u = 0; u <= 1; u += 0.01) {
        assert.ok(boxGap(k.at(u), s) > 2, `${about}: line ${name(i)} runs behind ${service}`);
      }
    }
    curves.slice(i + 1).forEach((o, j) => {
      const gap = Math.hypot(p.x - o.socket.x, p.y - o.socket.y);
      assert.ok(gap >= SOCKET * 2, `${about}: sockets ${name(i)} and ${name(i + 1 + j)} overlap (${gap.toFixed(1)})`);
    });
  });
  console.log(`ok  board ${board.id}: ${solved.wins.length} of ${solved.total} placements win, best ${solved.best}`);
});
