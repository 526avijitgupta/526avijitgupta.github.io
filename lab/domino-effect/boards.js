// Board data and game rules. tools/check-domino-boards.mjs runs this same file.
//
// A line between two services means the upper one calls the lower one, so
// failure travels upwards. A link is [caller, callee, slots held, bend, socket].
// x and y are service centres on a board 328 px wide; a box is 84 by 46 px.
// Bigger screens spread the positions apart; boxes and sockets keep their size.
window.DOMINO_BOARDS = [
  {
    id: 1, title: "Cut where it starts", breakers: 1, root: "Ledger", height: 362,
    services: {
      Gateway: { x: 168, y: 30, slots: 2 }, Checkout: { x: 55, y: 130, slots: 2 }, Catalog: { x: 282, y: 130 },
      Payments: { x: 167, y: 230, slots: 2 }, Ledger: { x: 46, y: 330 },
    },
    links: [
      ["Checkout", "Ledger", 1, 0, 0.54], ["Checkout", "Payments", 1, 3, 0.49], ["Gateway", "Catalog", 1, -1, 0.51],
      ["Gateway", "Checkout", 2, 1, 0.5], ["Payments", "Ledger", 2, -4, 0.49],
    ],
  },
  {
    id: 2, title: "Only one cut works", breakers: 1, root: "Ledger", height: 462,
    services: {
      Gateway: { x: 229, y: 30, slots: 3 }, Checkout: { x: 100, y: 130, slots: 3 }, Cart: { x: 219, y: 230 },
      Payments: { x: 94, y: 230, slots: 2 }, Fraud: { x: 219, y: 330, slots: 1 }, Ledger: { x: 107, y: 430 },
    },
    links: [
      ["Checkout", "Cart", 2, -4, 0.51], ["Checkout", "Payments", 3, 5, 0.51], ["Fraud", "Ledger", 1, -4, 0.48],
      ["Gateway", "Cart", 2, 0, 0.47], ["Gateway", "Checkout", 3, 0, 0.5], ["Payments", "Fraud", 2, 0, 0.52],
      ["Payments", "Ledger", 2, 1, 0.49],
    ],
  },
  {
    id: 3, title: "Two breakers", breakers: 2, root: "Ledger", height: 462,
    services: {
      Gateway: { x: 180, y: 30, slots: 3 }, Checkout: { x: 162, y: 130, slots: 3 }, Cart: { x: 46, y: 130, slots: 1 },
      Catalog: { x: 282, y: 130, slots: 2 }, Pricing: { x: 278, y: 230 }, Payments: { x: 57, y: 330, slots: 2 },
      Ledger: { x: 176, y: 430 },
    },
    links: [
      ["Cart", "Payments", 1, 3, 0.52], ["Cart", "Pricing", 1, 15, 0.41], ["Catalog", "Pricing", 2, -7, 0.49],
      ["Checkout", "Ledger", 3, -7, 0.53], ["Checkout", "Pricing", 2, 5, 0.49], ["Gateway", "Cart", 3, 10, 0.58],
      ["Gateway", "Catalog", 1, -3, 0.52], ["Gateway", "Checkout", 1, 7, 0.49], ["Payments", "Ledger", 2, 4, 0.51],
    ],
  },
  {
    id: 4, title: "Follow the waiting calls", breakers: 2, root: "Ledger", height: 462,
    services: {
      Gateway: { x: 130, y: 30, slots: 2 }, Checkout: { x: 139, y: 130, slots: 2 }, Cart: { x: 46, y: 230 },
      Search: { x: 282, y: 130 }, Pricing: { x: 104, y: 330, slots: 2 }, Payments: { x: 282, y: 230, slots: 1 },
      Fraud: { x: 223, y: 330, slots: 2 }, Ledger: { x: 282, y: 430 },
    },
    links: [
      ["Checkout", "Cart", 2, -8, 0.45], ["Checkout", "Fraud", 1, -1, 0.62], ["Checkout", "Payments", 2, -3, 0.47],
      ["Checkout", "Pricing", 2, -4, 0.58], ["Fraud", "Ledger", 2, 3, 0.51], ["Gateway", "Checkout", 2, -1, 0.49],
      ["Gateway", "Search", 2, 0, 0.51], ["Payments", "Fraud", 1, -2, 0.52], ["Payments", "Ledger", 1, -17, 0.52],
      ["Pricing", "Ledger", 2, 10, 0.44],
    ],
  },
  {
    id: 5, title: "A tempting dead end", breakers: 2, root: "Ledger", height: 462,
    services: {
      Gateway: { x: 264, y: 30, slots: 3 }, Checkout: { x: 145, y: 130, slots: 3 }, Cart: { x: 132, y: 230, slots: 3 },
      Pricing: { x: 212, y: 330, slots: 2 }, Payments: { x: 46, y: 330, slots: 2 }, Fraud: { x: 282, y: 230, slots: 2 },
      Limits: { x: 46, y: 430 }, Ledger: { x: 269, y: 430 },
    },
    links: [
      ["Cart", "Payments", 1, 4, 0.54], ["Cart", "Pricing", 2, 17, 0.43], ["Checkout", "Cart", 2, 0, 0.49],
      ["Checkout", "Fraud", 3, -9, 0.45], ["Checkout", "Payments", 1, 33, 0.5], ["Checkout", "Pricing", 3, -20, 0.56],
      ["Fraud", "Ledger", 2, -7, 0.46], ["Gateway", "Checkout", 3, -2, 0.5], ["Payments", "Ledger", 2, 2, 0.44],
      ["Payments", "Limits", 2, -8, 0.53], ["Pricing", "Ledger", 2, 7, 0.45],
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
