(function () {
  "use strict";

  const QUESTIONS = window.LATENCY_QUESTIONS;
  const STORE_KEY = "latency-race:v1";
  const SLOW_MS = 2000; // The slower bar always takes this long.
  const DAILY_MIX = { easy: 1, medium: 1, hard: 3 };

  const $ = (selector, root = document) => root.querySelector(selector);
  const lanes = [...document.querySelectorAll(".lane")];
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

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

  // One easy question first, then a mix, never two sharing a tag.
  function dailySet(date) {
    const random = seeded(date);
    for (;;) {
      const picked = [];
      const used = new Set();
      for (const [level, count] of Object.entries(DAILY_MIX)) {
        const pool = shuffle(QUESTIONS.filter((q) => q.level === level), random);
        let taken = 0;
        for (const q of pool) {
          if (taken === count) break;
          if (q.tags.some((tag) => used.has(tag))) continue;
          q.tags.forEach((tag) => used.add(tag));
          picked.push(q);
          taken++;
        }
      }
      if (picked.length === 5) return [picked[0], ...shuffle(picked.slice(1), random)];
    }
  }

  // ---- Local record (optional: the game works without it) ----

  function loadDays() {
    try {
      const days = JSON.parse(localStorage.getItem(STORE_KEY)).days;
      return days && typeof days === "object" ? days : {};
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

  let practice = null; // { set, answers } while practising
  let current = null; // the question on screen
  let frame = 0;

  const run = () => practice || { set: daily, answers: dailyAnswers };

  // Which side each contender sits on. Fixed for a given day.
  function sides(q) {
    const random = practice ? Math.random : seeded(`${today}#${q.id}`);
    return random() < 0.5 ? [q.a, q.b] : [q.b, q.a];
  }

  // ---- Rendering ----

  // Like replaceChildren, which older browsers lack.
  function fill(parent, children) {
    parent.textContent = "";
    parent.append(...children);
  }

  function sourceLink([name, url], about) {
    const a = document.createElement("a");
    a.href = url;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    a.textContent = name;
    a.setAttribute("aria-label", `Source for ${about}: ${name}`);
    return a;
  }

  // Like replaceChildren, which older browsers lack.
  function fill(parent, children) {
    parent.textContent = "";
    parent.append(...children);
  }

  // ---- Scoring ----

  const completed = (a) => validAnswers(a) && a.length === daily.length;
  const count = (answers) => answers.filter(Boolean).length;

  // 100 for a right answer, plus 50 for each right answer just before it.
  function pointsFor(answers) {
    let total = 0;
    let streak = 0;
    for (const right of answers) {
      streak = right ? streak + 1 : 0;
      if (right) total += 100 + 50 * (streak - 1);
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

  // Restart a CSS animation.
  function replay(node, className) {
    node.classList.remove(className);
    void node.offsetWidth;
    node.classList.add(className);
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

  // The running clock counts in the unit of the slower side.
  function clockText(ns, slowest) {
    if (slowest >= 6e10) return `${Math.floor(ns / 6e10)} min ${Math.floor(ns / 1e9) % 60} s`;
    const [unit, size] =
      slowest >= 1e9 ? ["s", 1e9] : slowest >= 1e6 ? ["ms", 1e6] : slowest >= 1e3 ? ["\u00B5s", 1e3] : ["ns", 1];
    return `${(ns / size).toFixed(slowest / size < 10 ? 1 : 0)} ${unit}`;
  }

  function stopRace() {
    cancelAnimationFrame(frame);
  }

  function showQuestion(focus) {
    stopRace();
    const { set, answers } = run();
    const q = set[answers.length];
    current = { q, sides: sides(q), picked: null };

    $("#game").hidden = false;
    $("#result").hidden = true;
    const where = `${answers.length + 1} of ${set.length}`;
    $("#progress").textContent = practice
      ? `Practice, ${where}`
      : preview ? `Preview of ${preview}, ${where}` : `Question ${where}`;
    renderMarks($("#marks"), set, answers);
    $("#points").textContent = pointsFor(answers);

    lanes.forEach((lane, i) => {
      lane.classList.remove("chosen", "done", "won", "miss");
      replay(lane, "enter");
      $(".label", lane).textContent = current.sides[i].label;
      $(".clock", lane).textContent = "";
      $(".place", lane).textContent = "2nd";
      $(".pick", lane).removeAttribute("aria-disabled");
      $(".bar", lane).style.transform = "";
      fill($(".meta", lane), []);
    });
    $("#reveal").classList.remove("shown");
    $("#live").textContent = "";
    if (focus) $(".pick", lanes[0]).focus();
  }

  function finishLane(i, winner) {
    const lane = lanes[i];
    const side = current.sides[i];
    $(".bar", lane).style.transform = "none";
    $(".clock", lane).textContent = side.time;
    $(".place", lane).textContent = i === winner ? "1st" : "2nd";
    lane.classList.add("done");
    fill($(".meta", lane), ["Source: ", sourceLink(side.source, side.label)]);
  }

  function pick(i) {
    if (!current || current.picked !== null || $("#game").hidden) return;
    const { sides: both, q } = current;
    const winner = both[0].ns < both[1].ns ? 0 : 1;
    const slowest = Math.max(both[0].ns, both[1].ns);
    const right = i === winner;
    current.picked = i;

    lanes[i].classList.add("chosen");
    lanes.forEach((lane) => $(".pick", lane).setAttribute("aria-disabled", "true"));

    const { set, answers } = run();
    answers.push(right ? 1 : 0);
    if (!practice && !preview) saveDay(today, answers);

    const done = [false, false];
    const finish = (side) => {
      done[side] = true;
      finishLane(side, winner);
      if (side === winner) showVerdict(winner, right, q, set, answers);
    };

    if (reducedMotion.matches) {
      finish(winner);
      finish(1 - winner);
      return;
    }

    const start = performance.now();
    const step = (now) => {
      const elapsed = Math.max(0, now - start);
      for (const side of [winner, 1 - winner]) {
        if (done[side]) continue;
        const progress = Math.min(1, elapsed / ((SLOW_MS * both[side].ns) / slowest));
        if (progress === 1) {
          finish(side);
          continue;
        }
        $(".bar", lanes[side]).style.transform = `translateX(${(progress - 1) * 100}%)`;
        $(".clock", lanes[side]).textContent = clockText(progress * both[side].ns, slowest);
      }
      if (!done[0] || !done[1]) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
  }

  function ratioText(q, sides) {
    const ratio = Math.max(sides[0].ns, sides[1].ns) / Math.min(sides[0].ns, sides[1].ns);
    // "At least" figures round down so they never overstate.
    const shown = q.qualifier === "at least" ? Math.floor(ratio * 10) / 10 : Math.round(ratio * 10) / 10;
    return `${q.qualifier} ${shown} times as long`;
  }

  function showVerdict(winner, right, q, set, answers) {
    const fastest = current.sides[winner];
    const streak = streakOf(answers);
    const gained = pointsFor(answers) - pointsFor(answers.slice(0, -1));
    lanes[winner].classList.add("won");
    if (!right) lanes[1 - winner].classList.add("miss");

    renderMarks($("#marks"), set, answers);
    $("#marks").children[answers.length - 1].classList.add("pop");
    const next = $("#marks").children[answers.length];
    if (next) next.classList.remove("current");
    $("#points").textContent = pointsFor(answers);
    if (right) replay($("#points"), "pop");

    $("#icon").className = markClass(right);
    $("#verdict").textContent = !right ? "Not this one." : streak > 1 ? `Correct. ${streak} in a row.` : "Correct.";
    $("#gain").textContent = right ? `+${gained}` : "";
    $("#margin").textContent = `${fastest.label} finished first. The other takes ${ratioText(q, current.sides)}.`;
    $("#note").textContent = q.note;
    $("#next").textContent = answers.length === set.length ? "See your score" : "Next";
    $("#reveal").classList.add("shown");
    $("#live").textContent = `${$("#verdict").textContent} ${$("#margin").textContent}`;
    $("#next").focus({ preventScroll: true });
    $("#next").scrollIntoView({ block: "nearest" });
  }

  // One question as a two-bar chart, faster side first.
  function answerItem(q, right, number) {
    const [fast, slow] = q.a.ns < q.b.ns ? [q.a, q.b] : [q.b, q.a];
    const item = element("li");
    const title = element("h3");
    const mark = element("span", markClass(right));
    mark.setAttribute("aria-hidden", "true");
    title.append(mark, `Question ${number}: ${right ? "correct" : "missed"}`);
    item.append(title, element("p", "gap", `The second takes ${ratioText(q, [fast, slow])}.`));

    for (const side of [fast, slow]) {
      const isFast = side === fast;
      const picked = isFast === Boolean(right);
      const entry = element("div", "entry" + (isFast ? " won" : picked ? " miss" : ""));

      const top = element("div", "top");
      const name = element("span", "", `${isFast ? "1st" : "2nd"}. ${side.label} `);
      if (picked) name.append(element("span", "chip", "Your pick"));
      top.append(name, sourceLink(side.source, side.label));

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

  function shareText() {
    const squares = dailyAnswers.map((v) => (v ? "\u25A0" : "\u25A1")).join("");
    const query = preview ? `?date=${preview}` : "";
    return `Latency race, ${longDate(today)}: ${count(dailyAnswers)} of ${daily.length}, ${pointsFor(dailyAnswers)} points\n${squares}\n${location.origin}${location.pathname}${query}`;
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
    $("#result").hidden = false;
    $("#score").textContent = `${count(answers)} of ${set.length}`;
    $("#rank").textContent = `${pointsFor(answers)} points. ${rank(answers, set.length)}.`;
    renderMarks($("#result-marks"), set, answers);
    renderStats();
    $("#summary").textContent = practice
      ? "Practice does not count towards your record."
      : preview ? "Preview: nothing is recorded." : "New set tomorrow.";
    $("#copy").hidden = Boolean(practice);
    $("#copy").textContent = "Copy result";
    $("#share-text").hidden = true;
    $("#practice").textContent = practice ? "Practice again" : "Practice all questions";
    $("#practice").classList.toggle("primary", Boolean(practice));
    $("#today").hidden = !practice;
    fill($("#answers"), set.map((q, i) => answerItem(q, answers[i], i + 1)));
    window.scrollTo(0, 0);
    if (focus) $("#score").focus({ preventScroll: true });
  }

  const finished = () => run().answers.length >= run().set.length;
  const advance = (focus) => (finished() ? showResult(focus) : showQuestion(focus));

  // ---- Input ----

  lanes.forEach((lane, i) => $(".pick", lane).addEventListener("click", () => pick(i)));
  $("#next").addEventListener("click", () => advance(true));
  $("#practice").addEventListener("click", () => {
    practice = { set: shuffle(QUESTIONS, Math.random), answers: [] };
    showQuestion(true);
  });
  $("#today").addEventListener("click", () => {
    practice = null;
    advance(true);
  });
  $("#copy").addEventListener("click", async () => {
    const text = shareText();
    try {
      await navigator.clipboard.writeText(text);
      $("#copy").textContent = "Copied";
      $("#live").textContent = "Result copied.";
    } catch (e) {
      const box = $("#share-text");
      box.value = text;
      box.hidden = false;
      box.focus();
      box.select();
      $("#live").textContent = "Copying is blocked here. The result is selected for you to copy.";
    }
  });
  document.addEventListener("keydown", (event) => {
    // A held key must not answer or skip the next question.
    if (event.repeat && (event.key === "Enter" || event.key === " ")) return event.preventDefault();
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.key === "1") pick(0);
    if (event.key === "2") pick(1);
  });

  advance(false);
})();
