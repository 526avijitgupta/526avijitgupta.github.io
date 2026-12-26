(function () {
  "use strict";

  const BOARDS = window.DOMINO_BOARDS;
  const { cascade, score, won, solve, curve } = window.DOMINO_RULES;
  const STORE_KEY = "domino-effect:v1";
  const WAVE_MS = 600;
  const CALL_MS = 340; // How long a request takes to travel down its line.
  const FALL_MS = 440; // When a full service turns red, within a wave.
  const GUARD_MS = 350; // A double tap must not skip and then press what appears.
  const SVG = "http://www.w3.org/2000/svg";

  const $ = (selector) => document.querySelector(selector);
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const solutions = BOARDS.map(solve);

  // ---- Local record (optional: the game works without it) ----
  // For each board: best score, tries until first solved, solved in this run,
  // and the winning placements the player has found.

  const blank = () => ({ best: 0, tries: 0, solved: false, ways: [] });

  function load() {
    const records = BOARDS.map(blank);
    try {
      const saved = JSON.parse(localStorage.getItem(STORE_KEY)).boards;
      BOARDS.forEach((board, i) => {
        const r = saved[board.id];
        if (!r) return;
        const known = solutions[i].wins.map((w) => w.cut.join());
        records[i] = {
          best: Number.isInteger(r.best) && r.best > 0 ? Math.min(r.best, solutions[i].best) : 0,
          tries: Number.isInteger(r.tries) && r.tries > 0 ? r.tries : 0,
          solved: r.solved === true,
          ways: Array.isArray(r.ways) ? known.filter((way) => r.ways.includes(way)) : [],
        };
      });
    } catch (e) {}
    return records;
  }

  function save() {
    try {
      const boards = {};
      BOARDS.forEach((board, i) => (boards[board.id] = records[i]));
      localStorage.setItem(STORE_KEY, JSON.stringify({ boards }));
    } catch (e) {}
  }

  const records = load();

  // ?board=3 opens a board directly and records nothing.
  const preview = (() => {
    const n = Number(new URLSearchParams(location.search).get("board"));
    return Number.isInteger(n) && n >= 1 && n <= BOARDS.length ? n - 1 : null;
  })();

  // ---- State ----

  let index = 0;
  let cut = new Set(); // link indexes that carry a breaker, oldest first
  let phase = "plan"; // plan, spread, done
  let losses = 0;
  let shown = false; // the player asked for the answer on this board
  let timers = [];
  let frames = [];
  let finishedAt = 0;
  let outcome = null;
  let view = null; // the elements of the board on screen

  // ---- Building a board ----

  function element(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function shape(tag, attributes) {
    const node = document.createElementNS(SVG, tag);
    for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
    return node;
  }

  function icon(path, box) {
    const svg = shape("svg", { viewBox: box, "aria-hidden": "true" });
    svg.append(shape("path", { d: path }));
    return svg;
  }

  const point = (p) => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`;
  const mix = (p, q, t) => ({ x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t });

  function build() {
    const board = BOARDS[index];
    const curves = board.links.map((link) => curve(board, link));
    const wires = $("#wires");
    wires.textContent = "";

    // Each line is split at its socket, so a breaker can show it broken.
    const lines = curves.map(() => {
      const group = shape("g", { class: "wire" });
      group.append(shape("path", { class: "upper" }), shape("path", { class: "lower" }));
      wires.append(group);
      return group;
    });
    const dots = shape("g", {});
    wires.append(dots);

    const services = {};
    $("#services").textContent = "";
    for (const [name, s] of Object.entries(board.services)) {
      const node = element("div", "service");
      if (name === "Gateway" || name === "Checkout") node.classList.add("keep-up");
      const slots = element("span", "slots");
      for (let i = 0; i < (s.slots || 0); i++) slots.append(element("span", "slot"));
      const fallen = element("span", "fallen");
      fallen.append(icon("M2 2l6 6M8 2l-6 6", "0 0 10 10"), "down");
      node.append(element("span", "name", name), ...(s.slots ? [slots] : []), fallen);
      $("#services").append(node);
      services[name] = node;
    }

    // Tab order runs from top to bottom, then left to right.
    const order = board.links.map((_, i) => i).sort((i, j) =>
      curves[i].socket.y - curves[j].socket.y || curves[i].socket.x - curves[j].socket.x);
    const sockets = [];
    $("#sockets").textContent = "";
    for (const i of order) {
      const [from, to, holds] = board.links[i];
      const button = element("button", "socket");
      button.type = "button";
      button.setAttribute("aria-label",
        `Breaker on ${from} to ${to}. This call holds ${holds} of the ${board.services[from].slots} slots of ${from}.`);
      // An open switch: the contact arm is lifted.
      button.append(icon("M3 12.5a2 2 0 1 0 0 4a2 2 0 1 0 0-4M15 12.5a2 2 0 1 0 0 4a2 2 0 1 0 0-4M4.5 13L12.5 5", "0 0 18 20"), String(holds));
      button.addEventListener("click", () => toggle(i));
      $("#sockets").append(button);
      sockets[i] = button;
    }

    view = { board, curves, lines, dots, services, sockets, first: sockets[order[0]] };
    $("#legend").hidden = index !== 0;
    fit();
  }

  // Spread the positions over the space there is. Boxes and sockets grow less
  // than the distances between them, and positions never move closer than on a
  // 360 by 640 phone, so nothing that was apart there can touch here.
  function fit() {
    const { board, curves, lines, services, sockets } = view;
    const around = 44 + 44 + 50 + 40; // header, status, bar, footer
    const width = Math.max(328, $("#game").clientWidth);
    const room = Math.max(462, Math.min(640, innerHeight - around));
    // The first board leaves space under it for the legend.
    const height = index ? room : Math.max(board.height, Math.min(board.height * 1.4, room - 96));
    const sx = width / 328;
    const sy = height / board.height;
    const to = (p) => ({ x: p.x * sx, y: p.y * sy });
    // Only wide screens enlarge the pieces, and never more than the distances.
    $("#stage").style.setProperty("--k", width >= 420 ? Math.max(1, Math.min(1.2, sx, sy)) : 1);

    $("#stage").style.width = `${width}px`;
    $("#stage").style.height = `${room}px`;
    $("#board").style.height = `${height}px`;
    $("#legend").style.top = `${height + 8}px`;
    $("#wires").setAttribute("viewBox", `0 0 ${width} ${height}`);
    $("#wires").style.width = `${width}px`;
    $("#wires").style.height = `${height}px`;

    const put = (node, p) => {
      node.style.left = `${p.x}px`;
      node.style.top = `${p.y}px`;
    };
    for (const [name, s] of Object.entries(board.services)) put(services[name], to(s));
    view.at = curves.map(({ at }) => (u) => to(at(u)));
    curves.forEach(({ a, b, c, t, socket }, i) => {
      const s = to(socket);
      put(sockets[i], s);
      lines[i].firstChild.setAttribute("d", `M${point(to(a))}Q${point(to(mix(a, c, t)))} ${point(s)}`);
      lines[i].lastChild.setAttribute("d", `M${point(s)}Q${point(to(mix(c, b, t)))} ${point(to(b))}`);
    });
  }

  // ---- Painting ----

  // down: services shown as fallen. hanging: fallen services whose callers
  // have reached them and are now waiting, or failing fast at a breaker.
  function paint(down, hanging) {
    const { board, lines, services, sockets } = view;
    const text = [];
    for (const [name, service] of Object.entries(board.services)) {
      const node = services[name];
      const calls = board.links.map((link, i) => [...link, i]).filter(([from]) => from === name);
      const held = calls.reduce((sum, [, to, holds, , , i]) => sum + (hanging.has(to) && !cut.has(i) ? holds : 0), 0);
      const fallen = down.has(name);
      const degraded = !fallen && calls.some(([, to]) => hanging.has(to));
      node.classList.toggle("down", fallen);
      node.classList.toggle("degraded", degraded);
      node.querySelectorAll(".slot").forEach((slot, i) => slot.classList.toggle("held", i < held));
      const state = fallen ? "down" : degraded ? "degraded" : "up";
      const made = calls.map(([, to, holds, , , i]) => `${to}, holding ${holds}${cut.has(i) ? ", breaker on" : ""}`);
      text.push(element("li", "", `${name}, ${state}${service.slots ? `, ${service.slots} slots` : ""}.${made.length ? ` Calls ${made.join("; ")}.` : ""}`));
    }
    board.links.forEach(([, to], i) => {
      const broken = cut.has(i) && hanging.has(to);
      const waiting = !cut.has(i) && hanging.has(to);
      lines[i].classList.toggle("cut", cut.has(i));
      lines[i].classList.toggle("broken", broken);
      lines[i].classList.toggle("waiting", waiting);
      sockets[i].classList.toggle("waiting", waiting);
      sockets[i].setAttribute("aria-pressed", String(cut.has(i)));
    });
    $("#text-board").textContent = "";
    $("#text-board").append(...text);
  }

  function say(line, sub = "", tone = "") {
    $("#line").className = tone;
    if (typeof line === "string") $("#line").textContent = line;
    else {
      $("#line").textContent = "";
      $("#line").append(...line);
    }
    $("#sub").textContent = sub;
  }

  const announce = (text) => ($("#live").textContent = text);

  function setDisabled(node, off) {
    if (off) node.setAttribute("aria-disabled", "true");
    else node.removeAttribute("aria-disabled");
  }

  function renderBar() {
    const limit = view.board.breakers;
    const win = phase === "done" && outcome.win;
    const lost = phase === "done" && !outcome.win;
    $("#count").textContent =
      phase === "spread" ? "Tap anywhere to skip"
      : phase === "done" ? ""
      : cut.size ? `${cut.size} of ${limit} breaker${limit > 1 ? "s" : ""} placed`
      : limit > 1 ? `Tap numbers to place ${limit} breakers`
      : "Tap a number to place a breaker";
    $("#count").hidden = win;
    $("#show").hidden = !(lost && losses >= 3);
    $("#again").hidden = !win;
    $("#go").textContent = win ? (isLast() ? "See result" : "Next board") : lost ? "Try again" : "Send traffic";
    setDisabled($("#go"), phase === "spread");
    view.sockets.forEach((socket) => setDisabled(socket, phase === "spread"));
  }

  const isLast = () => index === BOARDS.length - 1;

  // Back to placing breakers, keeping the ones already there.
  function plan() {
    stop();
    phase = "plan";
    outcome = null;
    view.dots.textContent = "";
    for (const node of Object.values(view.services)) node.classList.remove("fell");
    paint(new Set([view.board.root]), new Set());
    const keep = (name) => element("span", "keep", name);
    say([`${view.board.root} is down. Keep `, keep("Gateway"), " and ", keep("Checkout"), " up."]);
    renderBar();
  }

  function open(i, focus) {
    stop();
    index = i;
    cut = new Set();
    losses = 0;
    shown = false;
    build();
    $("#game").hidden = false;
    $("#result").hidden = true;
    $("#boards").hidden = false;
    $("#boards").textContent = `Board ${i + 1} of ${BOARDS.length}`;
    $("#boards").setAttribute("aria-label", `Board ${i + 1} of ${BOARDS.length}. Show all boards.`);
    $("#progress").textContent = `Board ${i + 1} of ${BOARDS.length}`;
    fit();
    plan();
    announce(`Board ${i + 1}. ${view.board.root} is down. Place ${view.board.breakers === 1 ? "one breaker" : "two breakers"} to keep Gateway and Checkout up.`);
    window.scrollTo(0, 0);
    if (focus) view.first.focus({ preventScroll: true });
  }

  function toggle(i) {
    if (phase === "spread") return;
    if (phase === "done") plan();
    let note = "Breaker removed.";
    if (cut.has(i)) cut.delete(i);
    else {
      note = "Breaker placed.";
      // At the limit, the oldest breaker moves: one tap instead of two.
      if (cut.size >= view.board.breakers) {
        cut.delete(cut.values().next().value);
        note = "Breaker moved.";
      }
      cut.add(i);
    }
    paint(new Set([view.board.root]), new Set());
    renderBar();
    announce(`${note} ${cut.size} of ${view.board.breakers} placed.`);
  }

  // ---- Sending traffic ----

  function stop() {
    timers.forEach(clearTimeout);
    frames.forEach(cancelAnimationFrame);
    timers = [];
    frames = [];
  }

  const later = (ms, run) => timers.push(setTimeout(run, ms));

  // A request runs down its line: green if it is answered, amber if it will
  // hang. A breaker stops it at the socket.
  function sendCall(i, hangs) {
    const { curves, dots } = view;
    const { t } = curves[i];
    const at = (u) => view.at[i](u);
    const stopped = hangs && cut.has(i);
    const end = stopped ? t : 1;
    const duration = CALL_MS * end;
    const dot = shape("circle", { r: 6, class: stopped ? "dot stopped" : hangs ? "dot" : "dot ok" });
    dots.append(dot);
    const start = performance.now();
    const move = (now) => {
      const u = Math.min(1, Math.max(0, now - start) / duration);
      const p = at(u * end);
      dot.style.transform = `translate(${p.x}px, ${p.y}px)`;
      if (u < 1) frames.push(requestAnimationFrame(move));
      else dot.remove();
    };
    move(start);
  }

  function list(names) {
    return names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
  }

  function send() {
    const { board, services } = view;
    const result = cascade(board, cut);
    outcome = { ...result, win: won(board, cut), score: score(board, cut) };
    record();
    phase = "spread";
    renderBar();
    say(`Calls to ${board.root} are hanging.`);
    announce("Sending traffic.");
    if (reducedMotion.matches) return finish();

    const { waves } = result;
    waves.forEach((wave, w) => {
      const at = w * WAVE_MS;
      const reached = new Set(waves.slice(0, w + 1).flat());
      // Traffic keeps arriving: each wave, every call that is not already stuck.
      later(at, () => board.links.forEach(([, to], i) => {
        if (wave.includes(to)) sendCall(i, true);
        else if (!reached.has(to)) sendCall(i, false);
      }));
      later(at + CALL_MS, () => paint(new Set(waves.slice(0, w + 1).flat()), reached));
      if (waves[w + 1]) {
        later(at + FALL_MS, () => {
          paint(new Set(waves.slice(0, w + 2).flat()), reached);
          waves[w + 1].forEach((name) => services[name].classList.add("fell"));
          say(`${list(waves[w + 1])} went down.`);
        });
      }
    });
    later(waves.length * WAVE_MS, finish);
  }

  // Counted the moment traffic is sent, so leaving mid-animation changes nothing.
  function record() {
    if (!outcome.win) losses++;
    if (preview !== null || shown) return;
    const r = records[index];
    if (!r.solved) r.tries++;
    if (outcome.win) {
      r.solved = true;
      r.best = Math.max(r.best, outcome.score);
      const way = [...cut].sort((a, b) => a - b).join();
      const full = solutions[index].wins.some((w) => w.cut.join() === way);
      if (full && !r.ways.includes(way)) r.ways.push(way);
    }
    save();
  }

  // Why Gateway or Checkout fell. Checkout is named first: it falls first.
  function reason() {
    const name = outcome.down.has("Checkout") ? "Checkout" : "Gateway";
    const { slots } = view.board.services[name];
    return [`${name} went down.`, `${slots} of its ${slots} slots were waiting.`];
  }

  function finish() {
    stop();
    phase = "done";
    finishedAt = performance.now();
    view.dots.textContent = "";
    paint(outcome.down, outcome.down);

    const { best } = solutions[index];
    const points = outcome.score >= best ? `Score ${outcome.score}, the best possible.` : `Score ${outcome.score} of a possible ${best}.`;
    const note = preview !== null ? " Preview." : shown ? " Not recorded." : "";
    if (outcome.win) say("Checkout stayed up.", points + note, "good");
    else say(...reason(), "bad");
    renderBar();

    const degraded = Object.keys(view.board.services).filter((name) =>
      !outcome.down.has(name) && view.board.links.some(([from, to]) => from === name && outcome.down.has(to)));
    announce(`${outcome.win ? `Checkout stayed up. ${points}` : reason().join(" ")} Down: ${list([...outcome.down])}.${degraded.length ? ` Degraded: ${list(degraded)}.` : ""}`);
    $("#go").focus({ preventScroll: true });
  }

  function showAnswer() {
    shown = true;
    cut = new Set(solutions[index].answer);
    plan();
    say("Here is one answer.", "Send traffic to see it hold.");
    announce("Breakers placed for one answer. Send traffic to see it hold.");
    $("#go").focus({ preventScroll: true });
  }

  // ---- Result and board picker ----

  const total = (values) => values.reduce((sum, v) => sum + v, 0);
  const solvedCount = () => records.filter((r) => r.solved).length;
  const bestCount = () => records.filter((r, i) => r.best >= solutions[i].best).length;
  const allSolved = () => solvedCount() === BOARDS.length;
  const nextUnsolved = () => Math.max(0, records.findIndex((r) => !r.solved));

  // Ticked once solved in this run, filled if that board is at its best score.
  const markClass = (r, i) => (!r.solved ? "mark" : r.best >= solutions[i].best ? "mark solved best" : "mark solved");

  function rank() {
    if (allSolved()) return bestCount() === BOARDS.length ? "Every board at its best score." : "Every board solved. Some scores can go higher.";
    return solvedCount() ? "Boards solved so far." : "Boards solved. Pick one to start.";
  }

  function boardRow(board, i) {
    const r = records[i];
    const { best, wins } = solutions[i];
    const button = element("button");
    button.type = "button";
    const mark = element("span", markClass(r, i));
    mark.setAttribute("aria-hidden", "true");
    const what = element("span", "what");
    const state = r.best
      ? `${r.solved ? "" : "Not solved this run. "}Best ${r.best} of ${best}. Ways to win: ${r.ways.length} of ${wins.length}.`
      : "Not solved yet.";
    what.append(element("strong", "", `Board ${board.id}`), element("span", "", state));
    button.append(mark, what, element("span", "go", r.solved ? "Replay" : "Play"));
    button.addEventListener("click", () => open(i, true));
    const item = element("li");
    item.append(button);
    return item;
  }

  function showResult(focus) {
    stop();
    phase = "plan";
    $("#game").hidden = true;
    $("#boards").hidden = true;
    $("#result").hidden = false;
    $("#total").textContent = `${solvedCount()} of ${BOARDS.length}`;
    $("#rank").textContent = rank();
    $("#marks").textContent = "";
    records.forEach((r, i) => {
      const mark = element("span", markClass(r, i));
      mark.style.setProperty("--i", i);
      $("#marks").append(mark);
    });
    $("#stat-tries").textContent = total(records.map((r) => r.tries));
    $("#stat-best").textContent = `${bestCount()} of ${BOARDS.length}`;
    $("#stat-ways").textContent = `${total(records.map((r) => r.ways.length))} of ${total(solutions.map((s) => s.wins.length))}`;
    $("#main").textContent = allSolved() ? "Play again" : solvedCount() ? `Continue with board ${nextUnsolved() + 1}` : `Play board ${nextUnsolved() + 1}`;
    $("#copy").hidden = !solvedCount();
    $("#copy").textContent = "Share result";
    $("#share-text").hidden = true;
    $("#list").textContent = "";
    $("#list").append(...BOARDS.map(boardRow));
    announce("");
    window.scrollTo(0, 0);
    if (focus) $("#total").focus({ preventScroll: true });
  }

  // A new run: solved and tries start over, best scores and ways found stay.
  function playAgain() {
    records.forEach((r) => Object.assign(r, { solved: false, tries: 0 }));
    save();
    open(0, true);
  }

  function shareText() {
    const squares = records.map((r, i) => (markClass(r, i).includes("best") ? "\u25A0" : "\u25A1")).join("");
    const tries = total(records.map((r) => r.tries));
    return `The Domino Effect: ${solvedCount()} of ${BOARDS.length} boards, ${tries} ${tries === 1 ? "try" : "tries"}\n${squares}\n${location.origin}${location.pathname}`;
  }

  // ---- Input ----

  $("#go").addEventListener("click", () => {
    if (phase === "spread" || performance.now() - finishedAt < GUARD_MS) return;
    if (phase === "plan") return send();
    if (!outcome.win) {
      plan();
      return view.first.focus({ preventScroll: true });
    }
    if (isLast()) showResult(true);
    else open(index + 1, true);
  });
  $("#again").addEventListener("click", () => {
    if (performance.now() - finishedAt < GUARD_MS) return;
    plan();
    view.first.focus({ preventScroll: true });
  });
  $("#show").addEventListener("click", () => performance.now() - finishedAt >= GUARD_MS && showAnswer());
  $("#boards").addEventListener("click", () => showResult(true));
  $("#main").addEventListener("click", () => (allSolved() ? playAgain() : open(nextUnsolved(), true)));
  $("#copy").addEventListener("click", async () => {
    const text = shareText();
    try {
      await navigator.clipboard.writeText(text);
      $("#copy").textContent = "Copied";
      announce("Result copied.");
    } catch (e) {
      const box = $("#share-text");
      box.value = text;
      box.hidden = false;
      box.focus();
      box.select();
      announce("Copying is blocked here. The result is selected for you to copy.");
    }
  });

  // A tap, Enter or Space during the spread skips to the end.
  document.addEventListener("click", (event) => {
    if (phase !== "spread" || event.target.closest("a, #boards")) return;
    event.stopPropagation();
    finish();
  }, true);
  document.addEventListener("keydown", (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.key !== "Enter" && event.key !== " ") return;
    // A held key must not send, skip and move on by itself.
    if (event.repeat) return event.preventDefault();
    if (phase !== "spread" || event.target.closest("a, #boards")) return;
    event.preventDefault();
    finish();
  });
  addEventListener("resize", () => view && !$("#game").hidden && fit());

  if (preview !== null) open(preview, false);
  else if (allSolved()) showResult(false);
  else open(nextUnsolved(), false);
})();
