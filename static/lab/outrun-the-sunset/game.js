(function () {
  "use strict";
  var data = window.OTS_DATA;
  var RAD = Math.PI / 180;
  // Speed of the ground under the sun at the equator, about 1,670 km/h.
  var EQUATOR = 2 * Math.PI * data.earth.equatorialRadiusKm / data.earth.solarDayHours;
  var KM_PER_DEGREE = 2 * Math.PI * data.earth.equatorialRadiusKm / 360;
  var LEAD = data.minutesBeforeSunset;
  // The sun moves 15 degrees an hour, so this is where each run starts.
  var START = -LEAD / 4;
  var LOW = START / 2;      // how far a winner lets the sun sink
  var DIP = 0.3;            // the share of its run spent sinking
  var POLE = 89.9;
  var URL = "https://526avijitgupta.github.io/lab/outrun-the-sunset/";

  // Rail position (0 equator, 1 pole) against latitude. Uneven on purpose: all
  // the interesting part is crowded against the pole.
  var RAIL = [[0, 0], [0.14, 30], [0.3, 52.5], [0.45, 70], [0.58, 85], [0.72, 89], [0.84, 89.5], [0.93, 89.83], [1, POLE]];

  // Simple shapes, one per vehicle, all heading right.
  var ICONS = {
    walk: '<circle cx="13.5" cy="3.8" r="2"/><path d="M12.5 8.2 11 14.2l3 3.2 1 4.6M11 14.2 9.6 18 6.8 21.6M12.5 8.4 9.2 10.4 8.4 13.6M12.5 8.4l2.2 3.4 3.3 1.2"/>',
    racecar: '<path fill="currentColor" d="M1 2.5H9.5V5H6V9L11 8.5L28 3.5H32.5L34 11H41L49.300 12.5A7.200 7.200 0 0 0 49.100 16.800L41 19H20.200A7.200 7.200 0 0 0 7.800 11.400L3 12.5V5H1Z"/><path fill="currentColor" d="M63 13.5L69 17V18.5L62.900 17A7.200 7.200 0 0 0 63 13.5Z"/><path fill="currentColor" d="M62 19H68.5V16H71V21H62Z"/><circle cx="37.2" cy="8.400" r="2.400" fill="currentColor"/><path fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" d="M33.5 6.200C38 4.200 42.5 6.5 43.300 11.300"/><path fill="none" stroke="#000" stroke-opacity=".4" stroke-width="1.300" stroke-linecap="round" d="M24 16.5L31 13H40L45 14"/><circle cx="14" cy="15" r="4.2" fill="none" stroke="currentColor" stroke-width="3.2"/><circle cx="14" cy="15" r="1.2" fill="currentColor"/><circle cx="56" cy="15" r="4.2" fill="none" stroke="currentColor" stroke-width="3.2"/><circle cx="56" cy="15" r="1.2" fill="currentColor"/>',
    airliner: '<path class="solid" transform="rotate(90 12 12)" d="M12 1.5c.9 0 1.6 1 1.6 2.3V9l8.4 5v2.2l-8.4-2.6v5.2l2.6 2V22.5L12 21.4l-4.2 1.1v-1.7l2.6-2v-5.2L2 16.2V14l8.4-5V3.8c0-1.3.7-2.3 1.6-2.3z"/>',
    cheetah: '<path d="M16.5 13.5C11 13.5 8 17 2.5 12.5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/><path d="M22 15.5C20 19.5 17 22 13.5 27L11 28" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/><path d="M42 16.5C44 20.5 47 23.500 51 27L53.500 27.500" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/><path fill="currentColor" d="M15 13.500C17 10 23 10 28 11.500C33 12.800 38 9.800 43 10.500C46 10.500 47 8.500 49.500 7.800L50.500 5.800L52.300 7.300C55.500 7.300 59 9 59 11C59 12.800 56.500 13.200 54.500 13C51.500 12.800 50 14.500 48 16.800C45.500 20 41 20 37 18C32 15.500 28 15.500 24.500 17.500C20 19.500 15 17.500 15 13.500Z"/><path d="M19 15C15.500 17.500 13 21 8 22L4 24.500" fill="none" stroke="currentColor" stroke-width="2.9" stroke-linecap="round" stroke-linejoin="round"/><path d="M44 15.500C48 18.500 52 20.500 57 21.500L61 23.500" fill="none" stroke="currentColor" stroke-width="2.9" stroke-linecap="round" stroke-linejoin="round"/><circle cx="21" cy="13" r="0.9" fill="#000" fill-opacity=".45"/><circle cx="25" cy="14.5" r="0.8" fill="#000" fill-opacity=".45"/><circle cx="27.5" cy="12.8" r="0.7" fill="#000" fill-opacity=".45"/><circle cx="31" cy="14" r="0.9" fill="#000" fill-opacity=".45"/><circle cx="35" cy="13" r="0.8" fill="#000" fill-opacity=".45"/><circle cx="34" cy="16" r="0.7" fill="#000" fill-opacity=".45"/><circle cx="39" cy="12.6" r="0.8" fill="#000" fill-opacity=".45"/><circle cx="40" cy="16" r="0.9" fill="#000" fill-opacity=".45"/><circle cx="44" cy="13" r="0.8" fill="#000" fill-opacity=".45"/><circle cx="19" cy="15.5" r="0.7" fill="#000" fill-opacity=".45"/><circle cx="46" cy="15.5" r="0.7" fill="#000" fill-opacity=".45"/>',
    // The other half of the cheetah's stride: legs gathered under the body.
    'cheetah-gather': '<path d="M20.500 14C14 10.500 10 14 4.500 10" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/><path d="M24 17.500C24.500 22 28 25 32 28L35 28.500" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/><path d="M45 17C45.500 21.500 43.500 25 40 28L37.500 28.500" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/><path fill="currentColor" d="M19 15C19 10 27 6.500 33.500 8.500C37.500 10 41 11.500 44 11C46 10.500 47 9 49.500 8.500L50.500 6.500L52.300 8C55.500 8 58.500 9.800 58.500 11.800C58.500 13.600 56 14 54 13.800C51 13.800 49.500 15.500 47 18C44 21 39 20 35 16.500C32 14.500 30 16 28 18.800C24.500 22 19 20 19 15Z"/><path d="M23 16C27 20 33 20 37.500 24L41.500 24.500" fill="none" stroke="currentColor" stroke-width="2.9" stroke-linecap="round" stroke-linejoin="round"/><path d="M43 16C42.500 21 38 23.500 33.500 22.500L30.500 23.500" fill="none" stroke="currentColor" stroke-width="2.9" stroke-linecap="round" stroke-linejoin="round"/><circle cx="23" cy="14" r="0.9" fill="#000" fill-opacity=".45"/><circle cx="26.5" cy="11.8" r="0.8" fill="#000" fill-opacity=".45"/><circle cx="29" cy="13.8" r="0.7" fill="#000" fill-opacity=".45"/><circle cx="32" cy="11" r="0.9" fill="#000" fill-opacity=".45"/><circle cx="36" cy="12.5" r="0.8" fill="#000" fill-opacity=".45"/><circle cx="38" cy="15.5" r="0.9" fill="#000" fill-opacity=".45"/><circle cx="41.5" cy="14" r="0.8" fill="#000" fill-opacity=".45"/><circle cx="44.5" cy="16" r="0.7" fill="#000" fill-opacity=".45"/><circle cx="24" cy="18" r="0.7" fill="#000" fill-opacity=".45"/><circle cx="46" cy="13" r="0.7" fill="#000" fill-opacity=".45"/>',
    concorde: '<path class="solid" transform="rotate(90 12 12)" d="M12 0l.9 4 .3 6c1.3 3.4 3.9 7 8.3 9.4v1l-8.3-.7-.3 2.5-.4 1.8h-1l-.4-1.8-.3-2.5-8.3.7v-1c4.4-2.4 7-6 8.3-9.4l.3-6z"/>'
  };

  function $(id) { return document.getElementById(id); }
  var sky = window.OTSSky($("sky"));
  var reduced = matchMedia("(prefers-reduced-motion: reduce)");
  var vehicles = data.vehicles;

  function between(value, from, to) {
    for (var i = 1; i < RAIL.length; i++) {
      if (value <= RAIL[i][from] || i === RAIL.length - 1) {
        var a = RAIL[i - 1], b = RAIL[i];
        var t = Math.max(0, Math.min(1, (value - a[from]) / (b[from] - a[from])));
        return a[to] + (b[to] - a[to]) * t;
      }
    }
  }
  function latitudeAt(u) { return between(u, 0, 1); }
  function railAt(lat) { return between(lat, 1, 0); }

  // Where the visitor is, from the device's time zone. No location prompt.
  function home() {
    var table = {}, aliases = {};
    window.OTS_ZONES.split(";").forEach(function (row) { var p = row.split(":"); table[p[0]] = +p[1]; });
    window.OTS_ALIASES.split(";").forEach(function (row) { var p = row.split(":"); aliases[p[0]] = p[1]; });
    var zone = "";
    try { zone = Intl.DateTimeFormat().resolvedOptions().timeZone || ""; } catch (e) {}
    zone = aliases[zone] || zone;
    var guessed = Object.prototype.hasOwnProperty.call(table, zone);
    if (!guessed) zone = "Europe/Berlin";
    var lat = table[zone];
    return { lat: Math.min(POLE, Math.abs(lat)), south: lat < 0, guessed: guessed, near: zone.split("/").pop().replace(/_/g, " ") };
  }

  function picked(name, lat) {
    return { lat: Math.min(POLE, Math.abs(lat)), south: lat < 0, name: name };
  }
  function saved() {
    try {
      var city = JSON.parse(localStorage.getItem("outrun-city"));
      if (city && typeof city.name === "string" && Math.abs(city.lat) <= 90) return picked(city.name, city.lat);
    } catch (e) {}
    return null;
  }

  var here = saved() || home();
  var compared = null, cardBlob = null;
  var state = {
    mode: "intro",   // intro, ready, run, done, table, pole
    step: 0,
    holding: false,
    t: 0,            // seconds into the run (or into the intro's demonstration)
    at: 0,           // when this mode began
    lat: here.lat,
    h: START,
    roseAt: 0,       // when the sun was beaten
    turned: false,   // a winner has the sun climbing again
    veil: null,      // the sky a new scene fades in from
    hintUntil: 0,
    pressedAt: 0,
    keyboard: false,
    phase: 0,
    auto: false,
    hint: "",
    spaced: false,   // Space is down and started a run
    pick: null,      // the guess for one round: { at, label, right }
    choices: {},     // the three answers offered, by round
    answers: []      // right or wrong, by round
  };

  function needed(lat) { return EQUATOR * Math.cos((lat === undefined ? state.lat : lat) * RAD); }
  function vehicle() { return vehicles[state.step]; }
  function byId(id) { return vehicles.filter(function (v) { return v.id === id; })[0]; }
  // One progress mark for each run.
  function buildSteps() {
    vehicles.forEach(function () { $("steps").appendChild(document.createElement("span")); });
  }
  // The city being used, so a wrong guess can be seen and fixed.
  function placeLabel() { return here.name || "Near " + here.near; }
  function showPlace() {
    set($("place-name"), placeLabel());
    $("place").setAttribute("aria-label", placeLabel() + ". Change city");
  }
  function lastRun() { return state.mode === "done" && state.step === vehicles.length - 1; }
  function offered() { return state.mode === "done" && !lastRun() ? state.step + 1 : state.step; }
  function wins(v, lat) { return v.kmh >= needed(lat); }
  // Minutes until the sun sets if you keep going. Infinity if it never does.
  function until(v, lat) {
    return wins(v, lat) ? Infinity : LEAD / (1 - v.kmh / needed(lat));
  }

  function number(n) { return Math.round(n).toLocaleString("en-US"); }
  function degrees(lat) { return lat.toFixed(lat >= 89 ? 2 : 1) + "\u00b0 " + (here.south ? "S" : "N"); }
  function set(el, text) { if (el.textContent !== text) el.textContent = text; }
  function plural(n, word) { return n + " " + word + (n === 1 ? "" : "s"); }

  // Seconds matter only for the slow runs, where they are all you gain.
  function parts(minutes, total) {
    var fine = total < LEAD + 5;
    var all = Math.round(minutes * (fine ? 60 : 1));
    var s = fine ? all % 60 : null;
    var m = fine ? Math.floor(all / 60) : all;
    return { h: Math.floor(m / 60), m: m % 60, s: s };
  }
  function pad(n) { return (n < 10 ? "0" : "") + n; }
  function clockHtml(minutes, total) {
    var p = parts(minutes, total);
    return p.h + "<small>h</small>" + pad(p.m) + "<small>m</small>" + (p.s === null ? "" : pad(p.s) + "<small>s</small>");
  }
  function clockText(total) {
    if (total === Infinity) return "Never";
    if (total > 1440) return "Over a day";
    var p = parts(total, total);
    return p.h + " h " + pad(p.m) + " min" + (p.s === null ? "" : " " + pad(p.s) + " s");
  }
  // "18 seconds", "9 minutes", "7 hours 44 minutes": what you gained.
  function gained(total) {
    var p = parts(total - LEAD, total);
    var words = [];
    if (p.h) words.push(plural(p.h, "hour"));
    if (p.m) words.push(plural(p.m, "minute"));
    if (p.s) words.push(plural(p.s, "second"));
    return words.join(" ") || "nothing you would notice";
  }

  /* ---- Guessing ---- */

  // Some runs ask for a guess first; the others are there to watch.
  function needsGuess() {
    var mode = state.mode;
    if (!(mode === "intro" || mode === "ready" || mode === "done" && !lastRun())) return false;
    return !!vehicles[offered()].guess && !(state.pick && state.pick.at === offered());
  }
  // Easy values to choose between, in minutes, three to six times apart.
  // The values a guess can be right with, in minutes.
  var STEPS = [1 / 6, 1 / 4, 1 / 3, 1 / 2, 3 / 4, 1, 2, 3, 5, 10, 15, 20, 30, 45,
    60, 120, 180, 300, 480, 720, 1440];
  // The other two answers are 60 times apart, like seconds, minutes and hours,
  // so a guess is about the scale and not about arithmetic.
  var APART = 60;
  // The step closest to the real answer, by ratio.
  function closest(extra) {
    return STEPS.reduce(function (best, step) {
      return Math.abs(Math.log(extra / step)) < Math.abs(Math.log(extra / best)) ? step : best;
    });
  }
  function answerLabel(minutes) {
    if (minutes > 1440) return "Never sets";
    var seconds = minutes * 60;
    if (seconds < 1) return Math.round(seconds * 10) / 10 + " sec";
    if (seconds < 59.5) return Math.round(seconds) + " sec";
    if (minutes < 59.5) return Math.round(minutes) + " min";
    var hours = Math.round(minutes / 60);
    return hours + (hours === 1 ? " hour" : " hours");
  }
  // Three answers, smallest first. The right one moves between places, as far
  // as the other two stay sensible: at least 0.1 seconds, and only the largest
  // can be "Never sets".
  function choicesFor(i) {
    if (state.choices[i]) return state.choices[i];
    var total = until(vehicles[i], here.lat);
    if (total === Infinity) {
      state.choices[i] = { labels: [answerLabel(8), answerLabel(480), "Never sets"], answer: 2 };
      return state.choices[i];
    }
    var right = closest(total - LEAD);
    var places = [0, 1, 2].filter(function (n) {
      var low = right / Math.pow(APART, n);
      return low * 60 >= 0.1 && low * APART <= 1440;
    });
    var answer = places[Math.floor(Math.random() * places.length)];
    state.choices[i] = {
      labels: [0, 1, 2].map(function (n) { return answerLabel(right * Math.pow(APART, n - answer)); }),
      answer: answer
    };
    return state.choices[i];
  }
  function resetGuesses() {
    state.pick = null;
    state.choices = {};
    state.answers = [];
  }
  function guesses() { return vehicles.filter(function (v) { return v.guess; }).length; }
  // How many guesses were right, or null if they were not all made here.
  function called() {
    var made = state.answers.filter(function (a) { return a !== undefined; });
    return made.length === guesses() ? made.filter(Boolean).length : null;
  }
  function feedback() {
    if (!state.pick || state.pick.at !== state.step) return "";
    return state.pick.right ? " \u00b7 you called it" : " \u00b7 you guessed " + state.pick.label.toLowerCase();
  }

  function hint(text) {
    state.hint = text;
    state.hintUntil = performance.now() + 2500;
    setTimeout(wake, 2600);
    wake();
  }

  function pickAnswer(n) {
    if (!needsGuess()) return;
    var at = offered(), choices = choicesFor(at);
    var focused = $("guess").contains(document.activeElement);
    state.pick = { at: at, label: choices.labels[n], right: n === choices.answer };
    if (state.mode === "done") {
      fade();
      state.step = at;
      state.t = 0;
      state.roseAt = 0;
      enter("ready");
    } else {
      state.hintUntil = 0;
      showStep();
      wake();
    }
    if (focused) $("hold").focus({ preventScroll: true });
    $("live").textContent = "Your guess: " + choices.labels[n] + ". " + vehicles[at].hold + ".";
  }

  /* ---- The scene for this instant ---- */

  // Time passed, in minutes, t seconds into a run: an even pace at first, then
  // a fast-forward so that a long sunset still fits in the run.
  function elapsed(t, total) {
    var run = vehicle().seconds, end = Math.min(total, 1440);
    return LEAD * t / run + (end - LEAD) * Math.pow(t / run, 3);
  }
  function smooth(x) { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); }

  function scene(now) {
    var v = vehicle(), total = until(v, state.lat);
    var s = { h: START, ghost: null, speed: 0, effort: 0, minutes: 0, total: total };
    var since = (now - state.at) / 1000;
    if (state.mode === "intro") {
      // A quiet starting scene: the clock does not run until the player acts.
      s.total = LEAD;
      s.minutes = 0;
      s.h = START;
    } else if (state.mode === "ready") {
      s.h = START;
    } else if (state.mode === "run" || state.mode === "done") {
      var t = state.mode === "done" ? vehicle().seconds : state.t;
      if (total === Infinity) {
        // The sun sinks while you get up to speed, then climbs back. It never sets.
        var u = t / v.seconds;
        s.h = u < DIP ? START + (LOW - START) * smooth(u / DIP) : LOW + (START - LOW) * smooth((u - DIP) / (1 - DIP));
        s.minutes = u < DIP ? 0 : (LOW - s.h) * 4 / Math.max(v.kmh / needed() - 1, 0.05);
      } else {
        s.minutes = state.mode === "done" ? Math.min(total, 1440) : elapsed(t, total);
        s.h = START - START * s.minutes / Math.min(total, 1440);
        // When the clock stops, the sun slips under and the sky cools.
        var dip = state.mode === "done" && !reduced.matches ? 2.5 * smooth(since / 0.9) : 0;
        s.h += dip;
        s.ghost = Math.min(8, START + s.minutes / 4 + dip);
      }
      if (state.mode === "run" && state.holding) {
        s.speed = v.kmh;
        s.effort = Math.min(1, v.kmh / needed());
      }
    } else if (state.mode === "table") {
      s.h = -6;
    } else {
      s.h = total === Infinity ? -1 : START; // the pole
    }
    return s;
  }

  /* ---- Words ---- */

  function status(now) {
    var v = vehicle(), total = until(v, state.lat);
    if (now < state.hintUntil) return state.hint;
    if (state.mode === "intro") return "Can you move fast enough to stop the sun setting?";
    if (state.mode === "ready") return "You have one hour. Head west.";
    if (state.mode === "run") {
      if (!state.holding) return "Paused. The sun is enjoying the break.";
      if (state.turned) return "The sun is climbing in the west. Awkward.";
      return v.going;
    }
    if (state.mode === "done") {
      if (total === Infinity) return v.id === "concorde" ? "It only took supersonic aviation." : v.kept + " wins. Evening has been cancelled.";
      return v.verdict;
    }
    if (state.mode === "pole") {
      if (total === Infinity) return number((90 - state.lat) * KM_PER_DEGREE) + " km from the pole, walking wins. Bring socks.";
      return "Drag up. Somewhere, walking wins.";
    }
    return "";
  }

  // Once a run starts, the big number is always the extra daylight.
  function plus(extra, total) {
    if (extra >= 1440) return "24h+";
    var p = parts(extra, total);
    if (p.s === null && !p.h && !p.m) return "+0<small>m</small>";
    return "+" + (p.h ? p.h + "<small>h</small>" : "") +
      (p.m || p.h ? p.m + "<small>m</small>" : "") +
      (p.s !== null && (p.s || !p.m && !p.h) ? p.s + "<small>s</small>" : "");
  }
  function clock(s) {
    if (s.total === Infinity && (state.mode === "done" || state.mode === "pole")) return "Never";
    if (state.mode === "done") return plus(s.total - LEAD, s.total);
    if (state.mode === "intro" || state.mode === "ready") return "1<small>h</small>";
    if (state.mode === "pole") return s.total > 1440 ? "Over a day" : clockHtml(s.total, s.total);
    // Of the time passed, the part you won back is your speed over the sun's.
    if (s.total === Infinity) return plus(Math.max(0, s.minutes), 1440);
    return plus(Math.max(0, s.minutes) * vehicle().kmh / needed(), Math.min(s.total, 1440));
  }

  function clockCaption(s) {
    if (state.mode === "done") return (s.total === Infinity ? "Sunset cancelled" : "extra daylight") + feedback();
    if (state.mode === "intro" || state.mode === "ready") return "until sunset";
    if (state.mode === "pole") return s.total === Infinity ? "Sunset cancelled" : "until sunset";
    return s.total === Infinity && state.turned ? "sun moving backwards \u00b7 simulated" : "extra daylight \u00b7 simulated";
  }

  /* ---- Drawing ---- */

  var lastSky = null, shownColour = "", shownClock = "";
  function veil(now) {
    if (!state.veil) return null;
    var alpha = 1 - (now - state.veil.at) / 600;
    if (alpha <= 0) state.veil = null;
    return state.veil && { rgb: state.veil.rgb, alpha: Math.min(1, alpha) };
  }
  function fade() {
    if (lastSky && !reduced.matches) state.veil = { rgb: lastSky, at: performance.now() };
  }

  // The height that reaches the top of the sky: the run's starting height.
  function top() {
    if (state.mode === "pole") return 15.5;
    return Math.max(5, sky.height(START, here.lat));
  }

  // Most icons are square. The running cheetah and the F1 car are long and low.
  var VIEW = { cheetah: "0 0 64 32", "cheetah-gather": "0 0 64 32", racecar: "0 0 72 22" };

  // The vehicle icons again, as white pictures the canvas can draw.
  var pictures = {};
  function picture(id) {
    if (!pictures[id]) {
      var img = new Image(), view = (VIEW[id] || "0 0 24 24").split(" "), width = VIEW[id] ? 256 : 128;
      img.onload = function () { wake(); };
      img.src = "data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="' + view.join(" ") + '" width="' + width + '" height="' + Math.round(width * view[3] / view[2]) + '" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' +
        ICONS[id].replace(/class="solid"/g, 'fill="#fff" stroke="none"').replace(/currentColor/g, "#fff") + "</svg>");
      pictures[id] = img;
    }
    return pictures[id];
  }
  // Where the vehicle is on its way across the ground.
  function traveller() {
    var mode = state.mode, v = vehicle();
    if (mode === "table" || mode === "pole") return null;
    var won = until(v, state.lat) === Infinity, p = 0;
    // A slower vehicle keeps step with the sun, behind it. A faster one does not wait.
    if (mode === "done") p = 1;
    else if (mode === "run") p = won ? state.t / v.seconds : Math.max(0, Math.min(1, 1 - state.h / START));
    return {
      id: v.id,
      image: picture(v.id),
      stride: v.id === "cheetah" ? picture("cheetah-gather") : null,
      p: p,
      won: won,
      close: Math.min(1, v.kmh / needed()),
      from: START,
      moving: mode === "run" && state.holding,
      t: state.t
    };
  }

  function render(now) {
    var s = scene(now);
    state.h = s.h;
    var drawn = sky.draw({
      h: s.h,
      vehicle: vehicle().id,
      lat: state.lat,
      south: here.south,
      top: top(),
      effort: s.effort,
      speed: reduced.matches ? 0 : s.speed,
      traveller: traveller(),
      won: state.mode === "done" && s.total === Infinity,
      phase: state.phase,
      ghost: reduced.matches ? null : s.ghost,
      ring: state.roseAt && !reduced.matches ? (now - state.roseAt) / 1000 : null,
      veil: veil(now)
    });
    lastSky = drawn.latest;
    set($("status"), status(now));
    set($("clock-caption"), clockCaption(s));
    var html = clock(s);
    if (html !== shownClock) { shownClock = html; $("clock").innerHTML = html; }
    $("fill").style.transform = "scaleX(" + (state.mode === "run" ? state.t / vehicle().seconds : 0) + ")";
    // The browser's own bars take the colour of the sky.
    var colour = "rgb(" + drawn.sky.join(",") + ")";
    if (colour !== shownColour) {
      shownColour = colour;
      document.querySelector('meta[name="theme-color"]').content = colour;
    }
  }

  var last = 0, frame = 0;
  function tick(now) {
    frame = 0;
    // Use real elapsed time while actively holding, not a capped frame delta.
    // Hidden tabs and losing focus pause explicitly.
    var dt = Math.max(0, (now - (last || now)) / 1000);
    last = now;
    if (!reduced.matches && state.mode === "run" && state.holding) {
      state.t = Math.min(vehicle().seconds, state.t + dt);
      state.phase = (state.phase + dt * Math.log(1 + vehicle().kmh) / Math.LN10 * 0.42) % 1;
      if (until(vehicle(), state.lat) === Infinity && state.t >= DIP * vehicle().seconds && !state.turned) {
        state.turned = true;
        $("live").textContent = "The sun is climbing in the west. Awkward.";
      }
      if (state.t >= vehicle().seconds) finish();
    }
    render(now);
    // Idle scenes are static. Only animate an active run or a short transition.
    if (!reduced.matches && ((state.mode === "run" && state.holding) || state.veil ||
        (state.mode === "done" && now - state.at < 950) || (state.roseAt && now - state.roseAt < 1600) ||
        now < state.hintUntil)) wake();
  }
  function wake() { if (!frame && !document.hidden) frame = requestAnimationFrame(tick); }

  /* ---- Moving between screens ---- */

  function announce() { $("live").textContent = status(performance.now()) + " " + $("clock").textContent + " " + $("clock-caption").textContent + ". " + (needsGuess() ? $("round-label").textContent : ""); }

  function enter(mode) {
    var before = $("stage").getAttribute("data-mode");
    state.mode = mode;
    state.at = performance.now();
    state.hintUntil = 0;
    if (mode !== "run") state.auto = false;
    $("stage").setAttribute("data-mode", mode);
    $("play").hidden = mode === "table" || mode === "pole";
    $("table").hidden = mode !== "table";
    $("pole").hidden = mode !== "pole";
    $("rail").hidden = mode !== "pole";
    if (mode !== "run") state.holding = false;
    $("stage").toggleAttribute("data-won", mode === "done" && until(vehicle(), state.lat) === Infinity);
    showStep();
    if (before !== mode && (mode === "table" || mode === "pole" || before === "table" || before === "pole")) {
      // The buttons that lead here sit low on a long page: start at the top.
      window.scrollTo(0, 0);
      resize();
    }
    wake();
  }

  var shownIcon = "";
  function showStep() {
    var at = offered(), v = vehicles[at], guessing = needsGuess();
    $("hold").hidden = lastRun() || guessing;
    $("guess").hidden = !guessing;
    $("next").hidden = !lastRun();
    $("control-hints").hidden = lastRun();
    $("control-hints").classList.toggle("waiting", guessing);
    if (guessing) {
      var labels = choicesFor(at).labels;
      Array.prototype.forEach.call($("guess").children, function (button, i) { set(button, labels[i]); });
    }
    Array.prototype.forEach.call($("steps").children, function (dot, i) {
      dot.className = i < at || lastRun() ? "done" : i === at ? "current" : "";
    });
    if (v.id !== shownIcon) {
      var icon = $("icon");
      icon.innerHTML = ICONS[v.id];
      icon.setAttribute("viewBox", VIEW[v.id] || "0 0 24 24");
      icon.classList.toggle("wide", !!VIEW[v.id]);
      // The new one slides in, so the change is noticed.
      if (shownIcon) {
        icon.classList.remove("arrive");
        icon.getBoundingClientRect();
        icon.classList.add("arrive");
      }
      shownIcon = v.id;
    }
    holdLabel();
    var racing = v;
    // With the speeds on show a guess is just a sum, so they wait until it is in.
    set($("race-vehicle"), racing.label);
    set($("your-speed"), guessing ? "? km/h" : (racing.source ? "" : "≈") + number(racing.kmh) + " km/h");
    linkSpeed($("your-speed"), racing);
    $("speed-race").setAttribute("aria-label", guessing ? "The speed is shown after your guess." :
      racing.label + ": " + number(racing.kmh) + " kilometres per hour.");
    var round = (state.mode === "done" ? "Finished " : "Round ") + (state.step + 1) + " of " + vehicles.length;
    if (guessing) {
      round = (state.mode === "done" ? "Next" : "Guess") + ": about how much daylight from " + v.ask + "?";
    } else if (state.mode === "done" && at !== state.step) {
      round = v.upNext;
    } else if (state.mode !== "done" && state.pick && state.pick.at === state.step) {
      round += " \u00b7 your guess: " + state.pick.label.toLowerCase();
    }
    set($("round-label"), round);
    $("round-label").classList.toggle("question", guessing);
  }
  // A source opens in a new tab, so the game is not lost.
  function linkSpeed(link, v) {
    link.href = v.source || "#notes";
    if (v.source) { link.target = "_blank"; link.rel = "noopener"; }
    else { link.removeAttribute("target"); link.removeAttribute("rel"); }
  }
  function holdLabel() {
    set($("hold-label"), state.holding ? (state.auto ? "Chasing the sun…" : "Keep holding") : vehicles[offered()].hold);
    set($("tap-play"), state.auto && state.holding ? "Pause" : "Play with a tap");
    $("tap-play").setAttribute("aria-pressed", String(state.auto && state.holding));
  }

  function setHolding(on) {
    if (on === state.holding) return;
    var now = performance.now();
    if (on) {
      if (needsGuess()) { hint("Make your guess first, then hold."); return; }
      if (state.mode === "done" && !lastRun()) {
        // Straight into the next vehicle's run.
        fade();
        state.step++;
        state.mode = "ready";
      }
      if (state.mode === "intro" || state.mode === "ready") {
        if (state.mode === "intro") fade();
        state.t = 0;
        state.roseAt = 0;
        state.turned = false;
        enter("run");
      }
      if (state.mode !== "run") return;
      state.holding = true;
      last = now;
      state.pressedAt = now;
      state.hintUntil = 0;
    } else {
      var wasAuto = state.auto;
      state.holding = false;
      state.auto = false;
      last = 0;
      // A tap, not a hold: go back to the start line and say what to do.
      if (state.mode === "run" && !wasAuto && state.t < 0.35) {
        state.t = 0;
        state.roseAt = 0;
        enter("ready");
        hint("Press and hold, or play with a tap.");
      }
    }
    $("hold").classList.toggle("held", state.holding);
    $("hold").setAttribute("aria-pressed", String(state.holding));
    holdLabel();
    // Without motion, go straight to the result.
    if (reduced.matches && state.holding) finish();
    wake();
  }

  function finish() {
    state.t = vehicle().seconds;
    state.holding = false;
    state.auto = false;
    var won = until(vehicle(), state.lat) === Infinity;
    if (!reduced.matches && navigator.vibrate && navigator.userActivation && navigator.userActivation.hasBeenActive) navigator.vibrate(won ? [30, 60, 30, 60, 90] : 25);
    if (won && !reduced.matches) state.roseAt = performance.now();
    if (state.pick && state.pick.at === state.step) state.answers[state.step] = state.pick.right;
    state.hintUntil = 0;
    $("hold").classList.remove("held");
    $("hold").setAttribute("aria-pressed", "false");
    var held = document.activeElement === $("hold") || document.activeElement === $("tap-play");
    enter("done");
    render(performance.now());
    announce();
    // With Space still down, focus waits for the key to come up.
    if (held && !state.spaced) focusNext();
  }

  function focusNext() {
    var target = lastRun() ? $("next") : needsGuess() ? $("guess").firstElementChild : null;
    if (target) target.focus({ preventScroll: true });
  }

  function extraLabel(total) {
    if (total === Infinity) return "Never sets";
    if (total - LEAD >= 1440) return "24h+ extra";
    return "+" + gained(total);
  }
  function showTable() {
    fade();
    state.lat = here.lat;
    state.step = vehicles.length - 1;
    state.roseAt = 0;
    var rows = $("rows"), won = 0;
    rows.textContent = "";
    // Bars are to scale with each other. "Never sets" fills the line, so the
    // longest finite bar stops short of it.
    var times = vehicles.map(function (v) { return until(v, here.lat); });
    var max = Math.max.apply(null, times.map(function (t) { return t === Infinity ? 0 : t - LEAD; }));
    var room = times.indexOf(Infinity) >= 0 ? 85 : 100;
    vehicles.forEach(function (v, i) {
      var total = until(v, here.lat);
      var line = document.createElement("div"), name = document.createElement("dt"), value = document.createElement("dd");
      var bar = document.createElement("dd"), fill = document.createElement("span");
      if (total === Infinity) { line.className = "never"; won++; }
      line.style.setProperty("--i", i);
      name.textContent = v.label;
      var speed = document.createElement("a");
      linkSpeed(speed, v);
      speed.className = "speed";
      speed.textContent = (v.source ? "" : "≈") + number(v.kmh) + " km/h";
      name.appendChild(document.createTextNode(" "));
      name.appendChild(speed);
      value.textContent = extraLabel(total);
      bar.className = "result-track";
      bar.setAttribute("aria-hidden", "true");
      fill.style.width = (total === Infinity ? 100 : room * (total - LEAD) / max) + "%";
      bar.appendChild(fill); line.appendChild(name); line.appendChild(value); line.appendChild(bar);
      rows.appendChild(line);
    });
    var right = called();
    set($("score"), right === null ? "Sun " + (vehicles.length - won) + ", you " + won : right + " of " + guesses());
    set($("score-caption"), right === null ? "You vs. the Sun" : "guesses right");
    set($("table-title"), placeLabel() + " · extra daylight vs. standing still");
    set($("result-takeaway"), won ? (won === 1 ? "One way to cancel sunset. It only took Concorde." : won + " vehicles can cancel sunset here.") : "The sun wins every round.");
    $("more").open = false;
    // Start on a city where the answer is different from here.
    selectComparison(data.challenges.filter(function (c) {
      return c.lat > here.lat + 1 && wins(byId("airliner"), c.lat);
    })[0] || data.challenges[data.challenges.length - 1]);
    prepareCard();
    $("live").textContent = $("score").textContent + ". " + $("table-title").textContent;
    enter("table");
    window.scrollTo(0, 0);
    $("table-title").focus({ preventScroll: true });
  }

  function showPole() {
    fade();
    state.step = 0; // walking
    state.lat = here.lat;
    enter("pole");
    place();
    if (state.keyboard) $("track").focus({ preventScroll: true });
    announce();
  }

  function place() {
    var u = railAt(state.lat);
    $("knob").style.bottom = u * 100 + "%";
    $("knob-label").style.bottom = u * 100 + "%";
    set($("knob-label"), degrees(state.lat));
    var win = Math.acos(vehicles[0].kmh / EQUATOR) / RAD;
    $("zone").style.height = (1 - railAt(win)) * 100 + "%";
    var fine = $("pole-fine");
    fine.textContent = "";
    var won = wins(vehicles[0], state.lat);
    if (won) {
      fine.textContent = "On an equinox the sun just circles the horizon up here.";
    } else {
      fine.textContent = "To stop the sun here you need " + number(needed()) + " km/h. You manage " + vehicles[0].kmh + ".";
    }
    $("share-pole").style.visibility = won ? "visible" : "hidden";
    var track = $("track");
    track.setAttribute("aria-valuenow", state.lat.toFixed(2));
    track.setAttribute("aria-valuetext", degrees(state.lat) + ", sunset after " + clockText(until(vehicles[0], state.lat)));
  }

  function travel(lat) {
    if (state.mode !== "pole") return;
    lat = Math.max(0, Math.min(POLE, lat));
    var won = wins(vehicles[0], state.lat);
    state.lat = lat;
    if (!won && wins(vehicles[0], lat)) {
      if (!reduced.matches) state.roseAt = performance.now();
      announce();
    }
    place();
    wake();
  }

  /* ---- Picking a city ---- */

  var cities = null, matches = [];
  // "Zürich" is found by "zurich", "Łódź" by "lodz".
  function fold(text) {
    return text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
      .replace(/\u0142/g, "l").replace(/\u00f8/g, "o").replace(/\u0111/g, "d").replace(/\u00df/g, "ss").replace(/\u0131/g, "i").trim();
  }
  function parseCities() {
    cities = window.OTS_CITIES.split(";").map(function (row) {
      var p = row.split("|");
      return { name: p[0], where: p[1], lat: +p[2], keys: [p[0]].concat(p[3] ? p[3].split(",") : []).map(fold) };
    });
  }
  function country(where) {
    var p = where.split("-"), name = p[0];
    try { name = new Intl.DisplayNames(["en"], { type: "region" }).of(p[0]); } catch (e) {}
    return p[1] ? p[1] + ", " + name : name;
  }
  // Names that start with what was typed, then names with a word that does.
  function find(query) {
    var q = fold(query), first = [], then = [];
    for (var i = 0; i < cities.length && first.length < 5; i++) {
      var keys = cities[i].keys;
      if (keys.some(function (k) { return k.indexOf(q) === 0; })) first.push(cities[i]);
      else if (then.length < 5 && keys.some(function (k) { return (" " + k.replace(/-/g, " ")).indexOf(" " + q) >= 0; })) then.push(cities[i]);
    }
    return first.concat(then).slice(0, 5);
  }

  var loading = null;
  function loadCities() {
    if (cities || loading) return;
    loading = document.createElement("script");
    loading.src = data.cities;
    loading.onload = function () { parseCities(); suggest(); };
    loading.onerror = function () {
      loading.remove();
      loading = null;
      set($("finder-note"), "Couldn\u2019t load the city list. Type again to retry.");
    };
    document.head.appendChild(loading);
  }

  function suggest() {
    var query = $("city-input").value.trim(), list = $("matches");
    list.textContent = "";
    matches = [];
    $("teleport").hidden = query.length > 0;
    $("suggested-cities").hidden = query.length > 0;
    if (query.length < 2) {
      set($("finder-note"), "What you type stays on your device.");
      return;
    }
    if (!cities) {
      set($("finder-note"), "Loading cities\u2026");
      loadCities();
      return;
    }
    matches = find(query);
    set($("finder-note"), matches.length ? (matches.length === 1 ? "1 match." : matches.length + " matches.") : "Never heard of it. Try a bigger city nearby.");
    matches.forEach(function (city) {
      var li = document.createElement("li"), button = document.createElement("button"), name = document.createElement("span"), where = document.createElement("small");
      button.type = "button";
      name.textContent = city.name;
      where.textContent = country(city.where);
      button.appendChild(name);
      button.appendChild(where);
      button.addEventListener("click", function () { choose(city); });
      li.appendChild(button);
      list.appendChild(li);
    });
  }

  function openFinder() {
    if (state.holding || !$("finder").showModal) return;
    $("city-input").value = "";
    $("restart-note").hidden = !((state.mode === "run" && state.t > 0) || state.mode === "done" || (state.step > 0 || state.pick) && state.mode !== "table");
    $("use-zone").hidden = !here.name;
    suggest();
    $("finder").showModal();
    $("city-input").focus();
    loadCities();
  }
  function choose(city) {
    try { localStorage.setItem("outrun-city", JSON.stringify({ name: city.name, lat: city.lat })); } catch (e) {}
    $("finder").close();
    relocate(picked(city.name, city.lat));
  }

  // A random one, never the one already showing. Not remembered on the device.
  function teleport() {
    var others = data.teleport.filter(function (place) { return place[0] !== here.name; });
    var place = others[Math.floor(Math.random() * others.length)];
    $("finder").close();
    relocate(picked(place[0], place[1]));
  }

  // A new place: show its table again, or start over from walking.
  function relocate(where) {
    fade();
    resetGuesses();
    here = where;
    state.lat = here.lat;
    state.roseAt = 0;
    state.t = 0;
    $("rail").classList.toggle("south", here.south);
    showPlace();
    if (state.mode === "table") {
      showTable();
    } else {
      state.step = 0;
      enter("ready");
      set($("status"), status(performance.now()));
    }
    $("live").textContent = (here.name ? "Now showing " + here.name + "." : "Using your time zone.");
  }

  /* ---- Sharing ---- */

  function selectComparison(city) {
    compared = city;
    var speed = needed(Math.abs(city.lat)), t = until(byId("airliner"), Math.abs(city.lat));
    Array.prototype.forEach.call($("compare-cities").children, function (button) {
      button.setAttribute("aria-pressed", String(button.dataset.city === city.name));
    });
    set($("compare-result"), city.name + ": " + number(speed) + " km/h needed. " +
      (t === Infinity ? "A 900 km/h jet wins!" : "A 900 km/h jet buys " + gained(t) + "."));
    set($("try-city"), "See " + city.name + " results");
    $("try-city").hidden = city.name === here.name;
  }

  function buildChoices() {
    data.challenges.forEach(function (city) {
      var compare = document.createElement("button"), pick = document.createElement("button");
      compare.type = pick.type = "button";
      compare.dataset.city = city.name;
      compare.textContent = city.name;
      compare.addEventListener("click", function () { selectComparison(city); });
      pick.textContent = city.name + " · " + city.hint;
      pick.addEventListener("click", function () { choose(city); });
      $("compare-cities").appendChild(compare);
      $("city-options").appendChild(pick);
    });
  }

  function share(button, text, file) {
    var label = button.textContent;
    function copy() {
      var all = text + " " + URL;
      var fallback = function () { window.prompt("Copy your result", all); };
      if (!navigator.clipboard) return fallback();
      navigator.clipboard.writeText(all).then(function () {
        set(button, "Copied");
        setTimeout(function () { set(button, label); }, 1800);
        $("live").textContent = "Result copied.";
      }, fallback);
    }
    var payload = { text: text, url: URL };
    if (file && navigator.canShare && navigator.canShare({ files: [file] })) payload.files = [file];
    if (navigator.share) navigator.share(payload).catch(function (error) {
      if (error.name !== "AbortError") copy();
    });
    else copy();
  }
  // The jet's figure differs from place to place, so it is the one worth sharing.
  function jetLine() {
    var t = until(byId("airliner"), here.lat);
    return isFinite(t) ? "A jet buys me " + extraLabel(t).slice(1) + " of daylight" : "In a jet, my sun never sets";
  }

  function tableText() {
    var won = vehicles.filter(function (v) { return wins(v, here.lat); }).length;
    var right = called();
    return "Outrun the Sunset · " + placeLabel() + ". " +
      (right === null ? "Sun " + (vehicles.length - won) + " – me " + won : "I guessed " + right + " of " + guesses() + " right") +
      ". " + jetLine() + ". Can you beat the sun in your city?";
  }

  // Local PNG generation; no personal data leaves the browser.
  var cardVersion = 0;
  function prepareCard() {
    var version = ++cardVersion;
    cardBlob = null;
    $("save-card").disabled = true;
    var canvas = document.createElement("canvas");
    canvas.width = 1080; canvas.height = 720;
    var ctx = canvas.getContext("2d");
    var style = getComputedStyle(document.documentElement);
    var gold = style.getPropertyValue("--gold").trim(), rose = style.getPropertyValue("--rose").trim();
    var sun = style.getPropertyValue("--sun").trim(), night = style.getPropertyValue("--night").trim();
    var gradient = ctx.createLinearGradient(0, 0, 0, 245);
    gradient.addColorStop(0, gold); gradient.addColorStop(1, rose);
    ctx.fillStyle = gradient; ctx.fillRect(0, 0, 1080, 720);
    ctx.fillStyle = sun; ctx.beginPath(); ctx.arc(540, 245, 90, 0, 2 * Math.PI); ctx.fill();
    ctx.fillStyle = night; ctx.fillRect(0, 245, 1080, 475);
    ctx.fillStyle = "#ffffff"; ctx.textAlign = "center";
    function line(text, y, size, colour, weight) {
      ctx.font = (weight || "700") + " " + size + "px Lato, sans-serif";
      ctx.fillStyle = colour || "#ffffff";
      ctx.fillText(text, 540, y, 980);
    }
    line("OUTRUN THE SUNSET", 70, 32, "#ffffff");
    line(placeLabel(), 119, 36);
    var won = vehicles.filter(function (v) { return wins(v, here.lat); }).length;
    var right = called();
    line(right === null ? "Sun " + (vehicles.length - won) + " — Me " + won : "I guessed " + right + " of " + guesses(), 350, 78);
    line(jetLine(), 435, 47, sun);
    line("Can you beat the sun in your city?", 535, 38);
    line("Simplified equinox model", 585, 25, "#ffffff", "400");
    line("526avijitgupta.github.io/lab/outrun-the-sunset", 650, 28, "#ffffff", "400");
    canvas.toBlob(function (blob) {
      if (version !== cardVersion || !blob) return;
      cardBlob = blob;
      $("save-card").disabled = false;
    }, "image/png");
  }
  function saveCard() {
    if (!cardBlob) return;
    var url = window.URL.createObjectURL(cardBlob), a = document.createElement("a");
    a.href = url; a.download = "outrun-the-sunset.png";
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { window.URL.revokeObjectURL(url); }, 1000);
  }

  /* ---- Notes and input ---- */

  function item(text, links) {
    var li = document.createElement("li");
    li.appendChild(document.createTextNode(text));
    (links || []).forEach(function (pair, i) {
      var link = document.createElement("a");
      link.href = pair[0];
      link.textContent = pair[1];
      if (i) li.appendChild(document.createTextNode(", "));
      li.appendChild(link);
    });
    $("notes-list").appendChild(li);
  }

  // A mouse click leaves focus where it was, so Space still means "hold".
  function keepSpace(button) {
    button.addEventListener("mousedown", function (event) { event.preventDefault(); });
  }

  function build() {
    buildSteps();
    buildChoices();
    showPlace();
    $("rail").classList.toggle("south", here.south);
    item("Earth\u2019s size and spin: ", [[data.earth.source, "NASA"]]);
    item("Jet and Concorde speeds: ", [[byId("airliner").source, "Cruise speeds"], [byId("concorde").source, "Flightradar24"]]);
    item("F1 car: ", [[byId("racecar").source, "about 350 km/h with low-drag wings"]]);
    item("Cheetah: ", [[byId("cheetah").source, "wild cheetahs, Nature 2013"]]);
    item("Other speeds are our guesses.");
    item("Places: ", [[data.citiesSource, "GeoNames (CC BY 4.0)"], [data.latitudeSource, "IANA"], [data.tromsoSource, "Tromsø"]]);
    item("Simplified: sped-up time, an equinox, due west, no oceans, and nobody gets tired.");
  }

  function input() {
    var press = null;
    function down(event) {
      if (press !== null || event.button > 0 || state.auto) return;
      var another = state.mode === "done" && !lastRun() && event.currentTarget === $("hold");
      if (state.mode !== "intro" && state.mode !== "ready" && state.mode !== "run" && !another) return;
      press = event.pointerId;
      event.preventDefault();
      setHolding(true);
    }
    function up(event) {
      if (event.pointerId !== press) return;
      press = null;
      // Held to the end: the next button is now under the finger, and the
      // browser may click it as the finger lifts. That is not a choice.
      if (state.mode === "done") strayUntil = performance.now() + 400;
      setHolding(false);
    }
    window.addEventListener("pointerdown", function () { state.keyboard = false; }, true);
    [$("hold"), $("skyspace"), $("sky")].forEach(function (el) {
      el.addEventListener("pointerdown", down);
      el.addEventListener("contextmenu", function (event) { event.preventDefault(); });
    });
    // On the window, because the button goes away under your finger at the end.
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
    // A screen reader activates the button with a click and no pointer: toggle.
    $("hold").addEventListener("click", function (event) {
      if (event.detail === 0 && press === null) {
        setHolding(!state.holding);
        if (state.holding) { state.auto = true; holdLabel(); }
      }
    });

    var strayUntil = 0;
    var rail = null;
    function slide(event) {
      var box = $("track").getBoundingClientRect();
      travel(latitudeAt(Math.max(0, Math.min(1, (box.bottom - event.clientY) / box.height))));
    }
    // At the pole, drag the rail or the sky itself.
    [$("track"), $("skyspace")].forEach(function (el) {
      el.addEventListener("pointerdown", function (event) {
        if (state.mode !== "pole" || rail !== null) return;
        event.preventDefault();
        event.stopPropagation();
        rail = event.pointerId;
        try { el.setPointerCapture(rail); } catch (e) {}
        slide(event);
      });
      el.addEventListener("pointermove", function (event) { if (event.pointerId === rail) slide(event); });
      ["pointerup", "pointercancel"].forEach(function (name) {
        el.addEventListener(name, function (event) {
          if (event.pointerId === rail) { rail = null; announce(); }
        });
      });
    });

    Array.prototype.forEach.call($("guess").children, function (button, i) {
      button.addEventListener("click", function (event) {
        // Not the click that can follow a finger lifting off the Hold button.
        if (event.detail !== 0 && performance.now() < strayUntil) return;
        pickAnswer(i);
      });
      keepSpace(button);
    });
    $("next").addEventListener("click", function () {
      if (performance.now() >= strayUntil) showTable();
    });
    $("tap-play").addEventListener("click", function () {
      if (performance.now() < strayUntil) return;
      if (state.holding) { setHolding(false); return; }
      setHolding(true);
      if (state.holding) { state.auto = true; holdLabel(); }
    });
    $("share").addEventListener("click", function () {
      share(this, tableText(), cardBlob && typeof File === "function" ? new File([cardBlob], "outrun-the-sunset.png", { type: "image/png" }) : null);
    });
    $("save-card").addEventListener("click", saveCard);
    $("try-city").addEventListener("click", function () {
      if (compared) relocate(picked(compared.name, compared.lat));
    });
    $("share-pole").addEventListener("click", function () {
      share(this, "Outrun the Sunset: " + number((90 - state.lat) * KM_PER_DEGREE) + " km from the pole, you can walk and the sun never sets.");
    });
    $("to-pole").addEventListener("click", showPole);
    $("to-table").addEventListener("click", function () { showTable(); });
    $("again").addEventListener("click", function () {
      fade();
      resetGuesses();
      state.step = 0;
      state.t = 0;
      enter("ready");
      set($("status"), status(performance.now()));
      announce();
    });
    ["next", "share", "share-pole", "to-pole", "to-table", "again", "place"].forEach(function (id) { keepSpace($(id)); });

    $("place").addEventListener("click", openFinder);
    $("finder-close").addEventListener("click", function () { $("finder").close(); });
    $("use-zone").addEventListener("click", function () {
      try { localStorage.removeItem("outrun-city"); } catch (e) {}
      $("finder").close();
      relocate(home());
    });
    $("teleport").addEventListener("click", teleport);
    $("city-input").addEventListener("input", suggest);
    $("city-input").addEventListener("keydown", function (event) {
      if (event.key === "Enter" && matches.length) { event.preventDefault(); choose(matches[0]); }
    });

    document.addEventListener("keydown", function (event) {
      if (event.altKey || event.ctrlKey || event.metaKey || $("finder").open) return;
      state.keyboard = true;
      // Further down the page, keys scroll as usual.
      if (window.scrollY > $("stage").offsetHeight / 2) return;
      if (event.code === "Space") {
        var tag = event.target.tagName;
        if (event.target.id !== "hold" && (tag === "A" || tag === "BUTTON")) return;
        if (state.mode === "table" || state.mode === "pole") return;
        event.preventDefault();
        if (event.repeat) return;
        state.spaced = true;
        if (lastRun()) showTable(); else if (!state.auto) setHolding(true);
      } else if (state.mode === "pole" && (event.key === "ArrowUp" || event.key === "ArrowDown")) {
        event.preventDefault();
        travel(latitudeAt(Math.max(0, Math.min(1, railAt(state.lat) + (event.key === "ArrowUp" ? 0.02 : -0.02)))));
        announce();
      }
    });
    document.addEventListener("keyup", function (event) {
      // Only a Space that started here; on a button it must still click.
      if (event.code !== "Space" || !state.spaced) return;
      state.spaced = false;
      event.preventDefault();
      if (state.holding && press === null && !state.auto) setHolding(false);
      // Focus moves on only once the key is up, so it cannot click by itself.
      if (state.mode === "done") focusNext();
    });
    window.addEventListener("blur", function () { press = null; state.spaced = false; setHolding(false); });
  }

  function resize() {
    sky.layout($("skyspace").offsetTop, $("ground").offsetTop);
    wake();
  }

  build();
  input();
  enter("intro");
  resize();
  render(performance.now());
  window.addEventListener("resize", resize);
  if (window.ResizeObserver) {
    var watch = new ResizeObserver(resize);
    watch.observe($("ground"));
    watch.observe($("skyspace"));
  }
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(resize);
  document.addEventListener("visibilitychange", function () { if (document.hidden) setHolding(false); last = 0; wake(); });
  new MutationObserver(function () { sky.readTheme(); wake(); })
    .observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
})();

