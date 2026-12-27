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
  var RUN = 6;              // seconds of holding in one run
  var RATE = data.timeSpeedUp / 60; // minutes of sunset per second, standing still
  var SET = 3;              // h after a winning vehicle's sunset has finished
  var POLE = 89.9;
  var URL = "https://526avijitgupta.github.io/lab/outrun-the-sunset/";

  // Rail position (0 equator, 1 pole) against latitude. Uneven on purpose: all
  // the interesting part is crowded against the pole.
  var RAIL = [[0, 0], [0.14, 30], [0.3, 52.5], [0.45, 70], [0.58, 85], [0.72, 89], [0.84, 89.5], [0.93, 89.83], [1, POLE]];

  // Simple shapes, one per vehicle, all heading right.
  var ICONS = {
    walk: '<circle cx="13.5" cy="3.8" r="2"/><path d="M12.5 8.2 11 14.2l3 3.2 1 4.6M11 14.2 9.6 18 6.8 21.6M12.5 8.4 9.2 10.4 8.4 13.6M12.5 8.4l2.2 3.4 3.3 1.2"/>',
    bike: '<circle cx="5.5" cy="16.5" r="4"/><circle cx="18.5" cy="16.5" r="4"/><path d="M5.5 16.5 9.5 9.5h6L12 16.5H5.5M12 16.5 8.8 7.5M7 7.5h3.5M18.5 16.5 14.5 6h2.8"/>',
    car: '<path d="M4.6 16.5H3v-4.6l2.4-.6L8 7h7l3.6 4.4 2.9.9v4.2h-2M9.6 16.5h4.8M5.6 11.4h13"/><circle cx="7.1" cy="16.8" r="2.2"/><circle cx="16.9" cy="16.8" r="2.2"/>',
    train: '<rect x="5.5" y="2.5" width="13" height="16" rx="3.5"/><path d="M5.5 10.5h13M9 18.5 6.5 22M15 18.5l2.5 3.5M9 14.5h.1M15 14.5h.1"/>',
    airliner: '<path class="solid" transform="rotate(90 12 12)" d="M12 1.5c.9 0 1.6 1 1.6 2.3V9l8.4 5v2.2l-8.4-2.6v5.2l2.6 2V22.5L12 21.4l-4.2 1.1v-1.7l2.6-2v-5.2L2 16.2V14l8.4-5V3.8c0-1.3.7-2.3 1.6-2.3z"/>',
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
    return { lat: Math.min(POLE, Math.abs(lat)), south: lat < 0, guessed: guessed };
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
  var state = {
    mode: "intro",   // intro, ready, run, done, table, pole
    step: 0,
    holding: false,
    t: 0,            // seconds into the run (or into the intro's demonstration)
    at: 0,           // when this mode began
    lat: here.lat,
    h: START,
    roseAt: 0,       // when the sun came back up
    veil: null,      // the sky a new scene fades in from
    hintUntil: 0,
    pressedAt: 0,
    keyboard: false,
    phase: 0
  };

  function needed(lat) { return EQUATOR * Math.cos((lat === undefined ? state.lat : lat) * RAD); }
  function vehicle() { return vehicles[state.step]; }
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

  /* ---- The scene for this instant ---- */

  // Time passed, in minutes, t seconds into a run: the standing-still pace at
  // first, then a fast-forward so that every run takes the same few seconds.
  function elapsed(t, total) {
    var end = Math.min(total, 1440);
    return RATE * t + (end - RATE * RUN) * Math.pow(t / RUN, 3);
  }
  function smooth(x) { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); }

  function scene(now) {
    var v = vehicle(), total = until(v, state.lat);
    var s = { h: START, ghost: null, speed: 0, effort: 0, minutes: 0, total: total };
    var since = (now - state.at) / 1000;
    if (state.mode === "intro") {
      // Standing still, on repeat: this is what an hour looks like.
      s.total = LEAD;
      s.minutes = reduced.matches ? LEAD : Math.min(LEAD, RATE * state.t);
      s.h = reduced.matches ? START : START + s.minutes / 4 + 2.5 * smooth((state.t - RUN) / 0.8);
    } else if (state.mode === "ready") {
      s.h = total === Infinity ? SET : START;
    } else if (state.mode === "run" || state.mode === "done") {
      var t = state.mode === "done" ? RUN : state.t;
      if (total === Infinity) {
        // The sun has set. Bring it back over the western horizon.
        s.h = SET + (START - SET) * smooth(t / RUN);
        s.minutes = (SET - s.h) * 4 / Math.max(v.kmh / needed() - 1, 0.05);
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
    if (now < state.hintUntil) return "Keep holding until the button fills.";
    if (state.mode === "intro") return "The sun sets in 1 hour. Hold to chase it.";
    if (state.mode === "ready") return "The sun sets in 1 hour. Hold to chase it.";
    if (state.mode === "run") {
      if (!state.holding) return "Keep holding to finish.";
      if (state.roseAt) return "The sun just rose in the west.";
      return v.going + "\u2026";
    }
    if (state.mode === "done") {
      if (total === Infinity) return v.kept + " outruns it. The sun never sets.";
      return v.kept + " kept the sun up " + gained(total) + " longer.";
    }
    if (state.mode === "pole") {
      if (total === Infinity) return "Yes. " + number((90 - state.lat) * KM_PER_DEGREE) + " km from the pole, you can walk all day.";
      return "Drag up. Can walking ever win?";
    }
    return "";
  }

  function caption(now, s) {
    if (state.mode === "intro") return "time passed, standing still";
    if (state.mode === "pole") return "walking at " + degrees(state.lat);
    if (s.total === Infinity) {
      return state.mode === "done" ? "the sun is back up" : state.mode === "run" ? "in the air" : "until the sun sets";
    }
    if (state.mode === "done") return "until the sun set";
    var fast = state.mode === "run" && state.holding && elapsed(state.t + 0.1, s.total) - elapsed(state.t, s.total) > RATE * 0.15;
    return fast ? "time passed \u00b7 fast-forward" : "time passed";
  }

  function clock(s) {
    var never = s.total === Infinity && (state.mode === "done" || state.mode === "pole");
    if (never) return "Never";
    if (state.mode === "pole") return s.total > 1440 ? "Over a day" : clockHtml(s.total, s.total);
    if (state.mode === "done" && s.total > 1440) return "Over a day";
    return clockHtml(s.minutes, s.total === Infinity ? 1440 : Math.min(s.total, 1440));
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

  function render(now) {
    var s = scene(now);
    state.h = s.h;
    var drawn = sky.draw({
      h: s.h,
      lat: state.lat,
      south: here.south,
      top: top(),
      effort: s.effort,
      speed: reduced.matches ? 0 : s.speed,
      phase: state.phase,
      ghost: reduced.matches ? null : s.ghost,
      ring: state.roseAt && !reduced.matches ? (now - state.roseAt) / 1000 : null,
      veil: veil(now)
    });
    lastSky = drawn.latest;
    set($("status"), status(now));
    set($("caption"), caption(now, s));
    var html = clock(s);
    if (html !== shownClock) { shownClock = html; $("clock").innerHTML = html; }
    $("fill").style.transform = "scaleX(" + (state.mode === "run" ? state.t / RUN : 0) + ")";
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
    var dt = Math.min(0.05, Math.max(0, now - (last || now)) / 1000);
    last = now;
    if (!reduced.matches) {
      if (state.mode === "intro") {
        state.t += dt;
        if (state.t > RUN + 2.2) { fade(); state.t = 0; }
      } else if (state.mode === "run" && state.holding) {
        var before = state.h;
        state.t = Math.min(RUN, state.t + dt);
        state.phase = (state.phase + dt * Math.log(1 + vehicle().kmh) / Math.LN10 * 0.42) % 1;
        // The peak: the sun climbs back over the horizon.
        if (before > 0 && scene(now).h <= 0 && !state.roseAt) {
          state.roseAt = now;
          if (navigator.vibrate && navigator.userActivation && navigator.userActivation.hasBeenActive) navigator.vibrate(30);
          $("live").textContent = "The sun just rose in the west.";
        }
        if (state.t >= RUN) finish();
      }
    }
    render(now);
    if (!reduced.matches) wake();
  }
  function wake() { if (!frame && !document.hidden) frame = requestAnimationFrame(tick); }

  /* ---- Moving between screens ---- */

  function announce() { $("live").textContent = status(performance.now()) + " " + $("clock").textContent; }

  function enter(mode) {
    var before = $("stage").getAttribute("data-mode");
    state.mode = mode;
    state.at = performance.now();
    state.hintUntil = 0;
    $("stage").setAttribute("data-mode", mode);
    $("play").hidden = mode === "table" || mode === "pole";
    $("table").hidden = mode !== "table";
    $("pole").hidden = mode !== "pole";
    $("rail").hidden = mode !== "pole";
    $("hold").hidden = lastRun();
    $("next").hidden = !lastRun();
    if (mode !== "run") state.holding = false;
    showStep();
    if (before !== mode && (mode === "table" || mode === "pole" || before === "table" || before === "pole")) resize();
    wake();
  }

  var change = document.createElement("button");
  change.type = "button";
  change.className = "change";
  change.textContent = "Change city";
  var shownIcon = "";
  function showStep() {
    var at = offered(), v = vehicles[at];
    Array.prototype.forEach.call($("steps").children, function (dot, i) {
      dot.className = i < at || lastRun() ? "done" : i === at ? "current" : "";
    });
    var step = $("step"), link = document.createElement("a");
    link.href = v.source || "#notes";
    link.textContent = v.source ? v.sourceName : "our assumption";
    step.textContent = (v.id === "airliner" ? "Jet" : v.label) + ", " + number(v.kmh) + " km/h ";
    step.appendChild(link);

    if (v.id !== shownIcon) {
      var icon = $("icon");
      icon.innerHTML = ICONS[v.id];
      // The new one slides in, so the change is noticed.
      if (shownIcon) {
        icon.classList.remove("arrive");
        icon.getBoundingClientRect();
        icon.classList.add("arrive");
      }
      shownIcon = v.id;
    }
    holdLabel();

    var fine = $("fine");
    fine.textContent = "";
    if (lastRun()) {
      var eclipse = document.createElement("a");
      eclipse.href = data.eclipse.source;
      eclipse.textContent = data.eclipse.minutes + " minutes";
      fine.appendChild(document.createTextNode("In " + data.eclipse.year + " a Concorde stayed inside a solar eclipse for "));
      fine.appendChild(eclipse);
      fine.appendChild(document.createTextNode("."));
    } else {
      var where = here.name ? "For " + here.name + "." : here.guessed ? "Estimated from your time zone." : "Shown for central Europe.";
      fine.appendChild(document.createTextNode(where + " "));
      fine.appendChild(change);
      fine.appendChild(document.createElement("br"));
      fine.appendChild(document.createTextNode("Time is sped up."));
    }
  }
  function holdLabel() {
    set($("hold-label"), state.holding ? "Keep holding" : vehicles[offered()].hold);
  }

  function setHolding(on) {
    if (on === state.holding) return;
    var now = performance.now();
    if (on) {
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
        enter("run");
      }
      if (state.mode !== "run") return;
      state.holding = true;
      state.pressedAt = now;
      state.hintUntil = 0;
    } else {
      state.holding = false;
      // A tap, not a hold: say what to do.
      if (state.mode === "run" && now - state.pressedAt < 350) state.hintUntil = now + 2500;
    }
    $("hold").classList.toggle("held", state.holding);
    $("hold").setAttribute("aria-pressed", String(state.holding));
    holdLabel();
    // Without motion, go straight to the result.
    if (reduced.matches && state.holding) finish();
    wake();
  }

  function finish() {
    state.t = RUN;
    state.holding = false;
    state.hintUntil = 0;
    $("hold").classList.remove("held");
    $("hold").setAttribute("aria-pressed", "false");
    var held = document.activeElement === $("hold");
    enter("done");
    render(performance.now());
    announce();
    if (held && lastRun() && !state.keyboard) $("next").focus({ preventScroll: true });
  }

  function showTable() {
    fade();
    state.lat = here.lat;
    state.step = vehicles.length - 1;
    state.roseAt = 0;
    var rows = $("rows");
    rows.textContent = "";
    [{ name: "Standing still", total: LEAD }].concat(vehicles.map(function (v) {
      return { name: v.id === "airliner" ? "Jet" : v.label, total: until(v, here.lat) };
    })).forEach(function (row, i) {
      var line = document.createElement("div"), name = document.createElement("dt"), value = document.createElement("dd");
      if (row.total === Infinity) line.className = "never";
      line.style.setProperty("--i", i);
      name.textContent = row.name;
      value.textContent = clockText(row.total);
      line.appendChild(name);
      line.appendChild(value);
      rows.appendChild(line);
    });
    set($("table-title"), (here.name ? "In " + here.name : here.guessed ? "At your latitude" : "In central Europe") + ", the sun sets after");
    enter("table");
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
      fine.textContent = "On an equinox the sun skims the horizon all day up here.";
    } else {
      var speed = document.createElement("a");
      speed.href = "#notes";
      speed.textContent = number(needed()) + " km/h";
      fine.appendChild(document.createTextNode("To stop the sun here you need "));
      fine.appendChild(speed);
      fine.appendChild(document.createTextNode(". You walk at " + vehicles[0].kmh + "."));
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
    $("silly").hidden = query.length > 0;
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
    set($("finder-note"), matches.length ? (matches.length === 1 ? "1 match." : matches.length + " matches.") : "Not found. Try the nearest large city.");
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
  function somewhereSilly() {
    var others = data.silly.filter(function (place) { return place[0] !== here.name; });
    var place = others[Math.floor(Math.random() * others.length)];
    $("finder").close();
    relocate(picked(place[0], place[1]));
  }

  // A new place: show its table again, or start over from walking.
  function relocate(where) {
    fade();
    here = where;
    state.lat = here.lat;
    state.roseAt = 0;
    state.t = 0;
    $("rail").classList.toggle("south", here.south);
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

  function share(button, text) {
    function copy() {
      var all = text + " " + URL;
      var fallback = function () { window.prompt("Copy your result", all); };
      if (!navigator.clipboard) return fallback();
      navigator.clipboard.writeText(all).then(function () {
        set(button, "Copied");
        setTimeout(function () { set(button, "Share"); }, 1800);
        $("live").textContent = "Result copied.";
      }, fallback);
    }
    if (navigator.share) navigator.share({ text: text, url: URL }).catch(function (error) { if (error.name !== "AbortError") copy(); });
    else copy();
  }
  function tableText() {
    var jet = until(vehicles[4], here.lat), concorde = until(vehicles[5], here.lat);
    var text = "Outrun the Sunset" + (here.name ? " in " + here.name : "") + ": the sun sets in 1 hour. ";
    text += jet === Infinity ? "A jet can stop it. " : "By jet you hold it off for " + clockText(jet) + ". ";
    return text + (concorde === Infinity ? "On Concorde it never sets." : "On Concorde, " + clockText(concorde) + ".");
  }

  /* ---- Notes and input ---- */

  function item(text, href, label) {
    var li = document.createElement("li");
    li.appendChild(document.createTextNode(text));
    if (href) {
      var link = document.createElement("a");
      link.href = href;
      link.textContent = label;
      li.appendChild(link);
    }
    $("notes-list").appendChild(li);
  }

  // A mouse click leaves focus where it was, so Space still means "hold".
  function keepSpace(button) {
    button.addEventListener("mousedown", function (event) { event.preventDefault(); });
  }

  function build() {
    vehicles.forEach(function () { $("steps").appendChild(document.createElement("span")); });
    $("rail").classList.toggle("south", here.south);
    item("The sun stands still if you go west as fast as the Earth turns under it: the circumference, from an equatorial radius of 6,378.137 km, divided by a 24-hour day, times the cosine of your latitude. ", data.earth.source, "NASA Earth fact sheet");
    item("At a slower speed, the hour before sunset stretches to 1 hour divided by (1 minus your speed over the speed needed).");
    item("Airliner: about 900 km/h, a Mach 0.85 cruise. ", vehicles[4].source, "Cruise speeds");
    item("Concorde: about 2,180 km/h, a Mach 2.04 cruise. ", vehicles[5].source, "Flightradar24 on Concorde");
    item("Walking 5, cycling 20, driving 130 and high-speed rail 300 km/h are our own assumptions.");
    item("In " + data.eclipse.year + " a Concorde chased the shadow of a solar eclipse and saw " + data.eclipse.minutes + " minutes of totality. ", data.eclipse.source, "The 1973 eclipse flight");
    item("Unless you pick a city, your latitude is that of the main city of your device\u2019s time zone, so it can be several degrees off. The jet result changes the most with it. We never ask for your location. ", data.latitudeSource, "IANA time zone table");
    item("Every run starts 1 hour before sunset. The screen begins " + data.timeSpeedUp + " times faster than real life, then fast-forwards so each run takes " + RUN + " seconds. Heights in the sky are stretched.");
    item("The scene is staged on an equinox and follows the centre of the sun. It ignores refraction and hills.");
    item("Next to a pole on an equinox the sun skims the horizon all day, which is why walking is enough there, about 19 km from the pole.");
    item("It assumes you can keep going due west: no oceans, borders or fuel stops.");
    item("The city search covers places with 100,000 people or more, and uses only their latitude. It runs on your device. The silly places are real too. City data, CC BY 4.0: ", data.citiesSource, "GeoNames");
  }

  function input() {
    var press = null;
    function down(event) {
      if (press !== null || event.button > 0) return;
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
        state.pressedAt -= 1000;
        setHolding(!state.holding);
      }
    });

    var spaced = false;
    var strayUntil = 0;
    var rail = null;
    function slide(event) {
      var box = $("track").getBoundingClientRect();
      travel(latitudeAt(Math.max(0, Math.min(1, (box.bottom - event.clientY) / box.height))));
    }
    // In the bonus, drag the rail or the sky itself.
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

    $("next").addEventListener("click", function () {
      if (performance.now() >= strayUntil) showTable();
    });
    $("share").addEventListener("click", function () { share(this, tableText()); });
    $("share-pole").addEventListener("click", function () {
      share(this, "Outrun the Sunset: " + number((90 - state.lat) * KM_PER_DEGREE) + " km from the pole, you can walk and the sun never sets.");
    });
    $("to-pole").addEventListener("click", showPole);
    $("to-table").addEventListener("click", showTable);
    $("again").addEventListener("click", function () {
      fade();
      state.step = 0;
      state.t = 0;
      enter("ready");
      set($("status"), status(performance.now()));
      announce();
    });
    ["next", "share", "share-pole", "to-pole", "to-table", "again"].forEach(function (id) { keepSpace($(id)); });

    change.addEventListener("click", openFinder);
    keepSpace(change);
    $("table-change").addEventListener("click", openFinder);
    keepSpace($("table-change"));
    $("finder-close").addEventListener("click", function () { $("finder").close(); });
    $("use-zone").addEventListener("click", function () {
      try { localStorage.removeItem("outrun-city"); } catch (e) {}
      $("finder").close();
      relocate(home());
    });
    $("silly").addEventListener("click", somewhereSilly);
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
        spaced = true;
        if (lastRun()) showTable(); else setHolding(true);
      } else if (state.mode === "pole" && (event.key === "ArrowUp" || event.key === "ArrowDown")) {
        event.preventDefault();
        travel(latitudeAt(Math.max(0, Math.min(1, railAt(state.lat) + (event.key === "ArrowUp" ? 0.02 : -0.02)))));
        announce();
      }
    });
    document.addEventListener("keyup", function (event) {
      // Only a Space that started here; on a button it must still click.
      if (event.code !== "Space" || !spaced) return;
      spaced = false;
      event.preventDefault();
      if (state.holding && press === null) setHolding(false);
      // Focus moves on only once the key is up, so it cannot click by itself.
      if (lastRun()) $("next").focus({ preventScroll: true });
    });
    window.addEventListener("blur", function () { press = null; setHolding(false); });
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
  document.addEventListener("visibilitychange", function () { last = 0; wake(); });
  new MutationObserver(function () { sky.readTheme(); wake(); })
    .observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
})();
