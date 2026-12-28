(function () {
  "use strict";

  const QUESTIONS = window.LATENCY_QUESTIONS;
  const STORE_KEY = "latency-race:v3";
  const RACE_MS = 700; // Both runners stop when the winner crosses the line.
  const DAILY_MIX = { easy: 1, medium: 1, hard: 3 };
  const FIRST_DAY = "2026-12-26"; // Day 0 of the question rotation.

  const $ = (selector, root = document) => root.querySelector(selector);
  const lanes = [...document.querySelectorAll(".lane")];
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

  // Runners: pictograms of plain shapes that say what kind of work is racing.
  const ICONS = {
    cpu: "M7 7h10v10H7zM10 10h4v4h-4zM9 3v4M15 3v4M9 17v4M15 17v4M3 9h4M3 15h4M17 9h4M17 15h4",
    ram: "M3 7h18v9H3zM7 10v3M12 10v3M17 10v3M6 16v3M10 16v3M14 16v3M18 16v3",
    ssd: "M5 3h14v18H5zM8 6h8v5H8zM8 14h3v3H8zM14 14h2v3h-2z",
    disk: "M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18M12 10a2 2 0 1 0 0 4a2 2 0 1 0 0-4M13.5 13.5L18 18",
    net: "M5 15a3 3 0 1 0 0 6a3 3 0 1 0 0-6M19 15a3 3 0 1 0 0 6a3 3 0 1 0 0-6M12 3a3 3 0 1 0 0 6a3 3 0 1 0 0-6M10.5 8.5L6.5 15.5M13.5 8.5L17.5 15.5M8 18h8",
    db: "M5 6a7 3 0 1 0 14 0a7 3 0 1 0-14 0M5 6v12a7 3 0 0 0 14 0V6M5 12a7 3 0 0 0 14 0",
    blob: "M4 8l8-4 8 4v9l-8 4-8-4zM4 8l8 4 8-4M12 12v9",
    lock: "M5 11h14v10H5zM8 11V7a4 4 0 0 1 8 0v4M12 15v2",
    queue: "M2 8h5v8H2zM9.5 8h5v8h-5zM17 8h5v8h-5z",
    clock: "M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18M12 7v5l4 3",
    light: "M12 8a4 4 0 1 0 0 8a4 4 0 1 0 0-8M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2",
    eye: "M2 12q10-12 20 0q-10 12-20 0zM12 9a3 3 0 1 0 0 6a3 3 0 1 0 0-6",
    zip: "M12 2v7M9 6l3 3 3-3M12 22v-7M9 18l3-3 3 3M4 12h16",
  };

  function icon(name) {
    const ns = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(ns, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("aria-hidden", "true");
    const path = document.createElementNS(ns, "path");
    path.setAttribute("d", ICONS[name]);
    svg.append(path);
    return svg;
  }

  // ---- Dates and seeded draws ----

  const pad = (n) => String(n).padStart(2, "0");
  const localDate = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

  // ?date=2027-01-31 previews another day and records nothing.
  function previewDate() {
    const value = new URLSearchParams(location.search).get("date");
    if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
    const parsed = new Date(`${value}T12:00:00`);
    return !Number.isNaN(parsed.getTime()) && localDate(parsed) === value ? value : null;
  }

  function seeded(text) {
    let h = 2166136261;
    for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
    return function () {
      h = (h + 0x6d2b79f5) | 0;
      let t = Math.imul(h ^ (h >>> 15), 1 | h);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function shuffle(list, random) {
    const out = list.slice();
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  }

  // Each difficulty is a queue. A day takes from the front and sends what it
  // took to the back, so a question doesn't come round again until the others
  // have had their turn. One that shares a tag with another pick keeps its place.
  function takeDay(queues) {
    const picked = [];
    const used = new Set();
    for (const [level, count] of Object.entries(DAILY_MIX)) {
      const queue = queues[level];
      for (let taken = 0; taken < count; taken++) {
        const at = queue.findIndex((q) => !picked.includes(q) && !q.tags.some((tag) => used.has(tag)));
        const [q] = queue.splice(at, 1);
        queue.push(q);
        q.tags.forEach((tag) => used.add(tag));
        picked.push(q);
      }
    }
    return picked;
  }

  // Replays the rotation from FIRST_DAY, so everyone gets the same set on the
  // same date without a server.
  function dailySet(date) {
    const since = Math.round((Date.parse(date) - Date.parse(FIRST_DAY)) / 864e5);
    const day = Math.min(Math.max(since, 0), 3650);
    const random = seeded("rotation");
    const queues = {};
    for (const level of Object.keys(DAILY_MIX)) {
      queues[level] = shuffle(QUESTIONS.filter((q) => q.level === level), random);
    }
    let picked;
    for (let i = 0; i <= day; i++) picked = takeDay(queues);
    // Easy first, the rest in any order.
    return [picked[0], ...shuffle(picked.slice(1), seeded(date))];
  }

  // Questions already played since the page loaded, so "more" means new ones.
  const seen = new Set();

  // Five unplayed questions, on different topics where the leftovers allow it.
  function extraSet() {
    const unseen = () => shuffle(QUESTIONS.filter((q) => !seen.has(q.id)), Math.random);
    let pool = unseen();
    if (pool.length < 5) {
      seen.clear();
      daily.forEach((q) => seen.add(q.id));
      pool = unseen();
    }
    const picked = [];
    const used = new Set();
    for (const q of pool) {
      if (picked.length === 5 || q.tags.some((tag) => used.has(tag))) continue;
      q.tags.forEach((tag) => used.add(tag));
      picked.push(q);
    }
    for (const q of pool) if (picked.length < 5 && !picked.includes(q)) picked.push(q);
    return picked;
  }

  // ---- Local record (optional: the game works without it) ----

  function loadDays() {
    try {
      const days = JSON.parse(localStorage.getItem(STORE_KEY)).days;
      return days && typeof days === "object" && !Array.isArray(days) ? days : {};
    } catch (e) {
      return {};
    }
  }

  function saveDay(date, answers) {
    try {
      const days = loadDays();
      days[date] = answers;
      localStorage.setItem(STORE_KEY, JSON.stringify({ days }));
    } catch (e) {}
  }

  // ---- State ----

  const preview = previewDate();
  const today = preview || localDate(new Date());
  const daily = dailySet(today);
  const validAnswers = (a) =>
    Array.isArray(a) && a.length <= daily.length && a.every((v) => v === 0 || v === 1);
  const stored = preview ? null : loadDays()[today];
  const dailyAnswers = validAnswers(stored) ? stored.slice() : [];

  let practice = null; // { set, answers, retry } never touches the daily record
  daily.forEach((q) => seen.add(q.id));
  let current = null; // the question on screen
  let frame = 0;

  const run = () => practice || { set: daily, answers: dailyAnswers };

  // Which side each contender sits on. Fixed for a given day.
  function sides(q) {
    const random = practice ? Math.random : seeded(`${today}#${q.id}`);
    return random() < 0.5 ? [q.a, q.b] : [q.b, q.a];
  }

  // ---- Scoring ----

  const completed = (a) => validAnswers(a) && a.length === daily.length;
  const count = (answers) => answers.filter(Boolean).length;

  const rewardFor = (streak) => 100 + 50 * streak;

  // 100 for a right answer, plus 50 for each right answer just before it.
  function pointsFor(answers) {
    let total = 0;
    let streak = 0;
    for (const right of answers) {
      if (right) total += rewardFor(streak);
      streak = right ? streak + 1 : 0;
    }
    return total;
  }

  function streakOf(answers) {
    let streak = 0;
    for (let i = answers.length - 1; i >= 0 && answers[i]; i--) streak++;
    return streak;
  }

  // Consecutive finished days, ending today.
  function dayStreak(days) {
    const date = new Date(`${today}T12:00:00`);
    let streak = 0;
    while (completed(days[localDate(date)])) {
      streak++;
      date.setDate(date.getDate() - 1);
    }
    return streak;
  }

  function rank(answers, total) {
    const share = count(answers) / total;
    if (share === 1) return "L1 cache: a perfect round";
    if (share >= 0.8) return "Hot path";
    if (share >= 0.4) return "Warm cache";
    return "Cold start";
  }

  // ---- Rendering ----

  const asksShorter = (q) => Boolean(q.a.setting || q.b.setting);

  function element(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function sourceLink([name, url], about) {
    const a = element("a", "", name);
    a.href = url;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    a.setAttribute("aria-label", `Source for ${about}: ${name}`);
    return a;
  }

  function fill(parent, children) {
    parent.textContent = "";
    parent.append(...children);
  }

  const markClass = (right) => (right ? "mark right" : "mark wrong");

  function renderMarks(target, set, answers) {
    fill(
      target,
      set.map((_, i) => {
        let name = "mark";
        if (i < answers.length) name = markClass(answers[i]);
        else if (i === answers.length) name = "mark current";
        const mark = element("span", name);
        mark.style.setProperty("--i", i);
        return mark;
      })
    );
  }

  function stopRace() {
    cancelAnimationFrame(frame);
  }

  // Put both runners at a point between the start (0) and the finish (1).
  function place(lane, fraction) {
    $(".run", lane).style.transform = `translateX(${fraction * 100}%)`;
    $(".trail", lane).style.transform = `scaleX(${fraction})`;
  }

  function showQuestion(focus) {
    stopRace();
    const { set, answers } = run();
    const q = set[answers.length];
    current = { q, sides: sides(q), picked: null };

    $("#game").hidden = false;
    $("#hud").hidden = false;
    $("#result").hidden = true;
    $("#ask").hidden = false;
    $("#said").hidden = true;
    $("#progress").textContent = `Question ${answers.length + 1} of ${set.length}`;
    const mode = practice ? (practice.retry ? "Retry" : "Bonus round") : preview ? `Preview of ${preview}` : "";
    $("#mode").textContent = mode;
    $("#mode").hidden = !mode;
    renderMarks($("#marks"), set, answers);
    $("#goal").textContent = asksShorter(q) ? "shorter" : "faster";
    $("#points").textContent = pointsFor(answers);
    $("#points").classList.remove("pop");

    lanes.forEach((lane, i) => {
      const side = current.sides[i];
      lane.classList.remove("racing", "done", "won", "picked", "right", "wrong");
      $(".name", lane).textContent = side.name;
      $(".detail", lane).textContent = side.detail;
      $(".clock", lane).textContent = "";
      $(".said", lane).textContent = "";
      $(".badge", lane).className = "badge";
      $(".pick", lane).removeAttribute("aria-disabled");
      fill($(".runner", lane), [icon(side.icon)]);
      place(lane, 0);
      fill($(".source", lane), []);
    });
    $("#reveal").hidden = true;
    $("#live").textContent = "";
    if (focus) {
      $(".pick", lanes[0]).focus({ preventScroll: true });
      $("#game").scrollIntoView({ block: "nearest" });
    }
  }

  function finishLane(i, winner, right) {
    const lane = lanes[i];
    const side = current.sides[i];
    const picked = i === current.picked;
    const [won, lost] = asksShorter(current.q) ? ["Shorter.", "Longer."] : ["Faster.", "Slower."];
    $(".clock", lane).textContent = side.time;
    lane.classList.remove("racing");
    lane.classList.add("done");
    if (i === winner) lane.classList.add("won");
    if (picked) {
      lane.classList.add(right ? "right" : "wrong");
      $(".badge", lane).className = `badge ${markClass(right)}`;
    }
    $(".said", lane).textContent = `${i === winner ? won : lost}${picked ? " Your pick." : ""}`;
    fill($(".source", lane), [sourceLink(side.source, side.label)]);
  }

  function pick(i) {
    if (!current || current.picked !== null || $("#game").hidden) return;
    const { sides: both, q } = current;
    const winner = both[0].ns < both[1].ns ? 0 : 1;
    const right = i === winner;
    current.picked = i;

    lanes[i].classList.add("picked");
    lanes.forEach((lane) => lane.classList.add("racing"));
    lanes.forEach((lane) => $(".pick", lane).setAttribute("aria-disabled", "true"));

    const { set, answers } = run();
    answers.push(right ? 1 : 0);
    if (!practice && !preview) saveDay(today, answers);

    // Run on a shared time scale. Only the transforms change between frames.
    const start = performance.now();
    const step = (now) => {
      const progress = reducedMotion.matches ? 1 : Math.min(1, Math.max(0, now - start) / RACE_MS);
      lanes.forEach((lane, side) => place(lane, (progress * both[winner].ns) / both[side].ns));
      if (progress < 1) {
        frame = requestAnimationFrame(step);
        return;
      }
      finishLane(0, winner, right);
      finishLane(1, winner, right);
      showVerdict(winner, right, q, set, answers);
    };
    step(start);
  }

  // "X is about 2x faster", or for settings "Shorter: X, by about 2x".
  function marginText(q, sides, name) {
    const ratio = Math.max(sides[0].ns, sides[1].ns) / Math.min(sides[0].ns, sides[1].ns);
    // "At least" figures round down so they never overstate.
    const shown = q.qualifier === "at least" ? Math.floor(ratio * 10) / 10 : Math.round(ratio * 10) / 10;
    const times = `${q.qualifier} ${shown.toLocaleString("en-GB")}\u00D7`;
    return asksShorter(q) ? `Shorter: ${name}, by ${times}` : `${name} is ${times} faster`;
  }

  function showVerdict(winner, right, q, set, answers) {
    const fastest = current.sides[winner];
    const streak = streakOf(answers);
    const gained = right ? rewardFor(streak - 1) : 0;

    renderMarks($("#marks"), set, answers);
    $("#marks").children[answers.length - 1].classList.add("pop");
    const next = $("#marks").children[answers.length];
    if (next) next.classList.remove("current");
    $("#points").textContent = pointsFor(answers);
    if (right) $("#points").classList.add("pop");

    $("#ask").hidden = true;
    $("#said").hidden = false;
    $("#said").className = right ? "right" : "wrong";
    $("#verdict").textContent = !right ? "Not this one" : streak > 1 ? `${streak} in a row!` : "Correct!";
    $("#gain").textContent = right ? `+${gained}` : "";
    $("#margin").textContent = `${marginText(q, current.sides, fastest.name)}.`;
    $("#note").textContent = q.note;
    $("#next").textContent = answers.length === set.length ? "See your score" : "Next";
    $("#reveal").hidden = false;
    $("#live").textContent = `${right ? "Correct" : "Wrong"}. ${gained} points. ${$("#margin").textContent} ${q.note}`;
    $("#next").focus({ preventScroll: true });
    $("#next").scrollIntoView({ block: "nearest" });
  }

  // One question as a two-bar chart, faster side first.
  function answerItem(q, right) {
    const [fast, slow] = q.a.ns < q.b.ns ? [q.a, q.b] : [q.b, q.a];
    const item = element("li");
    const title = element("h3");
    const mark = element("span", markClass(right));
    mark.setAttribute("aria-hidden", "true");
    title.append(mark, element("span", "sr-only", right ? "Correct: " : "Missed: "), marginText(q, [fast, slow], fast.name));
    item.append(title, element("p", "gap", q.note));

    for (const side of [fast, slow]) {
      const entry = element("div", "entry" + (side === fast ? " won" : ""));
      const top = element("div", "top");
      top.append(element("span", "", side.label), sourceLink(side.source, side.label));
      const plot = element("div", "plot");
      const track = element("span", "track");
      track.setAttribute("aria-hidden", "true");
      const bar = element("span", "fill");
      bar.style.width = `${(side.ns / slow.ns) * 100}%`;
      track.append(bar);
      plot.append(track, element("span", "time", side.time));
      entry.append(top, plot);
      item.append(entry);
    }
    return item;
  }

  const longDate = (iso) =>
    new Date(`${iso}T12:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

  function shareMessage() {
    const squares = dailyAnswers.map((v) => (v ? "\u25A0" : "\u25A1")).join("");
    const query = preview ? `?date=${preview}` : "";
    return {
      text: `Latency race, ${longDate(today)}: ${count(dailyAnswers)} of ${daily.length}, ${pointsFor(dailyAnswers)} points\n${squares}`,
      url: `${location.origin}${location.pathname}${query}`,
    };
  }

  // Where there is no share menu, or it fails.
  async function copyResult({ text, url }) {
    const all = `${text}\n${url}`;
    try {
      await navigator.clipboard.writeText(all);
      $("#copy").textContent = "Copied";
      $("#live").textContent = "Result copied.";
    } catch (e) {
      const box = $("#share-text");
      box.value = all;
      box.hidden = false;
      box.focus();
      box.select();
      $("#live").textContent = "Copying is blocked here. The result is selected for you to copy.";
    }
  }

  async function shareResult() {
    const message = shareMessage();
    if (!navigator.share) return copyResult(message);
    try {
      await navigator.share(message);
    } catch (e) {
      // Closing the menu, or tapping while it is open, is not a failure.
      if (e.name !== "AbortError" && e.name !== "InvalidStateError") copyResult(message);
    }
  }

  function renderStats() {
    const days = practice || preview ? {} : loadDays();
    const played = Object.keys(days).filter((date) => completed(days[date]));
    $("#stats").hidden = !played.length;
    if (!played.length) return;
    $("#stat-streak").textContent = dayStreak(days);
    $("#stat-days").textContent = played.length;
    $("#stat-best").textContent = Math.max(...played.map((date) => pointsFor(days[date])));
  }

  function showResult(focus) {
    stopRace();
    current = null;
    const { set, answers } = run();
    $("#game").hidden = true;
    $("#hud").hidden = true;
    $("#result").hidden = false;
    $("#score").textContent = `${count(answers)} of ${set.length}`;
    $("#rank").textContent = `${pointsFor(answers)} points. ${rank(answers, set.length)}.`;
    renderMarks($("#result-marks"), set, answers);
    renderStats();
    $("#summary").textContent = practice
      ? "Bonus rounds don't count towards your streak."
      : preview ? "Preview. Nothing is recorded." : "New daily set tomorrow.";
    const missed = set.length - count(answers);
    $("#copy").hidden = Boolean(practice);
    $("#copy").textContent = "Share result";
    $("#share-text").hidden = true;
    $("#retry").hidden = !missed;
    $("#retry").textContent = `Retry ${missed} missed`;
    $("#today").hidden = !practice;
    $("#review").open = false;
    fill($("#answers"), set.map((q, i) => answerItem(q, answers[i])));
    window.scrollTo(0, 0);
    if (focus) $("#score").focus({ preventScroll: true });
  }

  const finished = () => run().answers.length >= run().set.length;
  const advance = (focus) => (finished() ? showResult(focus) : showQuestion(focus));

  // ---- Input ----

  function startPractice(set, retry) {
    set.forEach((q) => seen.add(q.id));
    practice = { set, answers: [], retry };
    showQuestion(true);
  }

  function backToDaily() {
    practice = null;
    advance(true);
  }

  lanes.forEach((lane, i) => $(".pick", lane).addEventListener("click", () => pick(i)));
  $("#next").addEventListener("click", () => advance(true));
  $("#more").addEventListener("click", () => startPractice(extraSet(), false));
  $("#retry").addEventListener("click", () => {
    const { set, answers } = run();
    startPractice(shuffle(set.filter((_, i) => !answers[i]), Math.random), true);
  });
  $("#today").addEventListener("click", backToDaily);
  $("#copy").addEventListener("click", shareResult);
  document.addEventListener("keydown", (event) => {
    // A held key must not answer or skip the next question.
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.repeat) {
      if (event.key === "Enter" || event.key === " ") event.preventDefault();
      return;
    }
    if (event.key === "1") pick(0);
    if (event.key === "2") pick(1);
  });

  advance(false);
})();
