// Board data and game rules. tools/check-domino-boards.mjs runs this same file.
//
// A line between two services means the upper one calls the lower one, so
// failure travels upwards. A link is [caller, callee, slots held, bend, socket].
// x and y are service centres on a board 328 px wide; a box is 92 by 52 px.
window.DOMINO_BOARDS = [
  {
    id: 1, title: "Cut where it starts", breakers: 1, root: "Ledger", height: 362,
    services: {
      Gateway: { x: 205, y: 30, slots: 2 }, Checkout: { x: 218, y: 130, slots: 2 }, Catalog: { x: 46, y: 130 },
      Payments: { x: 64, y: 230, slots: 2 }, Ledger: { x: 206, y: 330 },
    },
    links: [
      ["Checkout", "Ledger", 1, -13, 0.5], ["Checkout", "Payments", 1, 10, 0.5], ["Gateway", "Catalog", 1, 11, 0.5],
      ["Gateway", "Checkout", 2, 0, 0.5], ["Payments", "Ledger", 2, -5, 0.5],
    ],
  },
  {
    id: 2, title: "Only one cut works", breakers: 1, root: "Ledger", height: 462,
    services: {
      Gateway: { x: 91, y: 30, slots: 3 }, Checkout: { x: 197, y: 130, slots: 3 }, Cart: { x: 46, y: 230 },
      Payments: { x: 282, y: 230, slots: 2 }, Fraud: { x: 92, y: 330, slots: 1 }, Ledger: { x: 282, y: 430 },
    },
    links: [
      ["Checkout", "Cart", 2, 0, 0.5], ["Checkout", "Payments", 3, 22, 0.43], ["Fraud", "Ledger", 1, -2, 0.5],
      ["Gateway", "Cart", 2, 45, 0.5], ["Gateway", "Checkout", 3, -32, 0.5], ["Payments", "Fraud", 2, 16, 0.5],
      ["Payments", "Ledger", 2, 52, 0.5],
    ],
  },
  {
    id: 3, title: "Two breakers", breakers: 2, root: "Ledger", height: 362,
    services: {
      Gateway: { x: 274, y: 30, slots: 3 }, Checkout: { x: 155, y: 130, slots: 3 }, Cart: { x: 48, y: 130, slots: 1 },
      Catalog: { x: 278, y: 130, slots: 2 }, Pricing: { x: 282, y: 230 }, Payments: { x: 46, y: 230, slots: 2 },
      Ledger: { x: 196, y: 330 },
    },
    links: [
      ["Cart", "Payments", 1, 16, 0.5], ["Cart", "Pricing", 1, 52, 0.4], ["Catalog", "Pricing", 2, 9, 0.5],
      ["Checkout", "Ledger", 3, 1, 0.4], ["Checkout", "Pricing", 2, -2, 0.5], ["Gateway", "Cart", 3, 41, 0.5],
      ["Gateway", "Catalog", 1, -8, 0.5], ["Gateway", "Checkout", 1, 10, 0.5], ["Payments", "Ledger", 2, -19, 0.5],
    ],
  },
  {
    id: 4, title: "Follow the waiting calls", breakers: 2, root: "Ledger", height: 462,
    services: {
      Gateway: { x: 255, y: 30, slots: 2 }, Checkout: { x: 60, y: 130, slots: 2 }, Cart: { x: 282, y: 230 },
      Search: { x: 277, y: 130 }, Pricing: { x: 46, y: 230, slots: 2 }, Payments: { x: 185, y: 230, slots: 1 },
      Fraud: { x: 172, y: 330, slots: 2 }, Ledger: { x: 282, y: 430 },
    },
    links: [
      ["Checkout", "Cart", 2, -42, 0.5], ["Checkout", "Fraud", 1, 1, 0.5], ["Checkout", "Payments", 2, -9, 0.5],
      ["Checkout", "Pricing", 2, 10, 0.51], ["Fraud", "Ledger", 2, -6, 0.5], ["Gateway", "Checkout", 2, 26, 0.5],
      ["Gateway", "Search", 2, 50, 0.45], ["Payments", "Fraud", 1, -23, 0.48], ["Payments", "Ledger", 1, -41, 0.5],
      ["Pricing", "Ledger", 2, 55, 0.54],
    ],
  },
  {
    id: 5, title: "A tempting dead end", breakers: 2, root: "Ledger", height: 462,
    services: {
      Gateway: { x: 46, y: 30, slots: 3 }, Checkout: { x: 175, y: 130, slots: 3 }, Cart: { x: 56, y: 230, slots: 3 },
      Pricing: { x: 196, y: 330, slots: 2 }, Payments: { x: 91, y: 330, slots: 2 }, Fraud: { x: 282, y: 230, slots: 2 },
      Limits: { x: 46, y: 430 }, Ledger: { x: 268, y: 430 },
    },
    links: [
      ["Cart", "Payments", 1, 48, 0.41], ["Cart", "Pricing", 2, -30, 0.55], ["Checkout", "Cart", 2, 54, 0.51],
      ["Checkout", "Fraud", 3, -34, 0.5], ["Checkout", "Payments", 1, 2, 0.42], ["Checkout", "Pricing", 3, -1, 0.49],
      ["Fraud", "Ledger", 2, -24, 0.5], ["Gateway", "Checkout", 3, 19, 0.5], ["Payments", "Ledger", 2, 53, 0.5],
      ["Payments", "Limits", 2, 37, 0.62], ["Pricing", "Ledger", 2, 39, 0.45],
    ],
  },
];

window.DOMINO_RULES = (function () {
  // cut is a Set of link indexes that carry a breaker.
  function cascade({ services, links, root }, cut) {
    const down = new Set([root]);
    const waves = [[root]];
    for (;;) {
      const next = Object.keys(services).filter((name) => !down.has(name) &&
        links.reduce((held, [from, to, holds], i) =>
          held + (from === name && down.has(to) && !cut.has(i) ? holds : 0), 0)
        >= services[name].slots);
      if (!next.length) return { down, waves };
      next.forEach((name) => down.add(name));
      waves.push(next);
    }
  }

  // 2 up with everything it calls up, 1 degraded, 0 down.
  function score(board, cut) {
    const { down } = cascade(board, cut);
    return Object.keys(board.services).reduce((total, name) => total +
      (down.has(name) ? 0 :
        board.links.some(([from, to]) => from === name && down.has(to)) ? 1 : 2), 0);
  }

  const won = (board, cut) => {
    const { down } = cascade(board, cut);
    return !down.has("Gateway") && !down.has("Checkout");
  };

  // Every way to place exactly `count` breakers.
  function placements(links, count, from = 0) {
    if (!count) return [[]];
    const out = [];
    for (let i = from; i <= links - count; i++) {
      for (const rest of placements(links, count - 1, i + 1)) out.push([i, ...rest]);
    }
    return out;
  }

  // Tries every placement: which ones win, and the best score among them.
  function solve(board) {
    const all = placements(board.links.length, board.breakers);
    const wins = all.filter((p) => won(board, new Set(p))).map((p) => ({ cut: p, score: score(board, new Set(p)) }));
    const best = Math.max(...wins.map((w) => w.score));
    return { total: all.length, wins, best, answer: wins.find((w) => w.score === best).cut };
  }

  // A link is a quadratic curve from caller to callee. The socket sits at t.
  function curve(board, [from, to, , bend, t]) {
    const a = board.services[from];
    const b = board.services[to];
    const length = Math.hypot(b.x - a.x, b.y - a.y);
    const c = {
      x: (a.x + b.x) / 2 - ((b.y - a.y) / length) * bend * 2,
      y: (a.y + b.y) / 2 + ((b.x - a.x) / length) * bend * 2,
    };
    const at = (u) => ({
      x: (1 - u) ** 2 * a.x + 2 * u * (1 - u) * c.x + u ** 2 * b.x,
      y: (1 - u) ** 2 * a.y + 2 * u * (1 - u) * c.y + u ** 2 * b.y,
    });
    return { a, b, c, t, at, socket: at(t) };
  }

  return { cascade, score, won, solve, curve };
})();
