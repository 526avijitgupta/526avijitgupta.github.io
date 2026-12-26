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
  let timers = [];
  let animations = [];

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

  function renderMarks(set, answers) {
    fill(
      $("#marks"),
      set.map((_, i) => {
        const mark = document.createElement("span");
        mark.className = "mark" + (i < answers.length ? (answers[i] ? " right" : " wrong") : "");
        return mark;
      })
    );
  }

  function stopRace() {
    timers.forEach(clearTimeout);
    animations.forEach((a) => a.cancel());
    timers = [];
    animations = [];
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
    renderMarks(set, answers);

    lanes.forEach((lane, i) => {
      lane.classList.remove("chosen", "won");
      $(".label", lane).textContent = current.sides[i].label;
      $(".pick", lane).removeAttribute("aria-disabled");
      $(".bar", lane).style.transform = "";
      fill($(".meta", lane), []);
    });
    $("#reveal").classList.remove("shown");
    $("#live").textContent = "";
    if (focus) $(".pick", lanes[0]).focus();
  }

  function showTime(i) {
    const side = current.sides[i];
    const time = document.createElement("strong");
    time.textContent = side.time;
    fill($(".meta", lanes[i]), [time, "Source: ", sourceLink(side.source, side.label)]);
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

    const finish = (side) => {
      $(".bar", lanes[side]).style.transform = "scaleX(1)";
      showTime(side);
      if (side === winner) showVerdict(winner, right, q, set, answers);
    };

    lanes.forEach((lane, side) => {
      const duration = (SLOW_MS * both[side].ns) / slowest;
      if (reducedMotion.matches || !lane.animate) return finish(side);
      animations.push(
        $(".bar", lane).animate(
          [{ transform: "scaleX(0)" }, { transform: "scaleX(1)" }],
          { duration, easing: "linear", fill: "forwards" }
        )
      );
      timers.push(setTimeout(finish, duration, side));
    });
  }

  function ratioText(q, sides) {
    const ratio = Math.max(sides[0].ns, sides[1].ns) / Math.min(sides[0].ns, sides[1].ns);
    // "At least" figures round down so they never overstate.
    const shown = q.qualifier === "at least" ? Math.floor(ratio * 10) / 10 : Math.round(ratio * 10) / 10;
    return `${q.qualifier} ${shown} times as long`;
  }

  function showVerdict(winner, right, q, set, answers) {
    const fastest = current.sides[winner];
    lanes[winner].classList.add("won");
    renderMarks(set, answers);
    $("#verdict").textContent = right ? "Correct." : "Not this one.";
    $("#margin").textContent = `${fastest.label} finished first. The other takes ${ratioText(q, current.sides)}.`;
    $("#note").textContent = q.note;
    $("#next").textContent = answers.length === set.length ? "See your score" : "Next";
    $("#reveal").classList.add("shown");
    $("#live").textContent = `${$("#verdict").textContent} ${$("#margin").textContent}`;
    $("#next").focus({ preventScroll: true });
    $("#next").scrollIntoView({ block: "nearest" });
  }

  function answerItem(q, right) {
    const [fast, slow] = q.a.ns < q.b.ns ? [q.a, q.b] : [q.b, q.a];
    const item = document.createElement("li");
    const outcome = document.createElement("p");
    outcome.className = "outcome";
    outcome.textContent = right ? "You got it" : "You missed it";
    const list = document.createElement("ul");
    for (const [side, place] of [[fast, "First"], [slow, "Second"]]) {
      const row = document.createElement("li");
      const name = document.createElement(place === "First" ? "strong" : "span");
      name.textContent = `${place}: ${side.label}, ${side.time}. `;
      row.append(name, sourceLink(side.source, side.label));
      list.append(row);
    }
    item.append(outcome, list);
    return item;
  }

  const longDate = (iso) =>
    new Date(`${iso}T12:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

  function shareText() {
    const score = dailyAnswers.filter(Boolean).length;
    const squares = dailyAnswers.map((v) => (v ? "\u25A0" : "\u25A1")).join("");
    const query = preview ? `?date=${preview}` : "";
    return `Latency race, ${longDate(today)}: ${score} of ${daily.length}\n${squares}\n${location.origin}${location.pathname}${query}`;
  }

  function summaryText() {
    if (practice) return "Practice does not count towards your record.";
    if (preview) return "Preview: nothing is recorded.";
    const played = Object.values(loadDays()).filter((a) => validAnswers(a) && a.length === daily.length);
    const next = "New set tomorrow.";
    if (!played.length) return next;
    const average = played.reduce((sum, a) => sum + a.filter(Boolean).length, 0) / played.length;
    return `Days played: ${played.length}. Average: ${Math.round(average * 10) / 10} of ${daily.length}. ${next}`;
  }

  function showResult(focus) {
    stopRace();
    current = null;
    const { set, answers } = run();
    $("#game").hidden = true;
    $("#result").hidden = false;
    $("#score").textContent = `${answers.filter(Boolean).length} of ${set.length}`;
    $("#summary").textContent = summaryText();
    $("#copy").hidden = Boolean(practice);
    $("#copy").textContent = "Copy result";
    $("#share-text").hidden = true;
    $("#practice").textContent = practice ? "Practice again" : "Practice all questions";
    $("#today").hidden = !practice;
    fill($("#answers"), set.map((q, i) => answerItem(q, answers[i])));
    if (focus) $("#score").focus();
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
