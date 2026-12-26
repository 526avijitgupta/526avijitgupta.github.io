(function () {
  "use strict";
  var data = window.OTS_DATA;
  var RAD = Math.PI / 180;
  // Speed of the ground under the sun at the equator, about 1,670 km/h.
  var EQUATOR = 2 * Math.PI * data.earth.equatorialRadiusKm / data.earth.solarDayHours;
  var KM_PER_DEGREE = 2 * Math.PI * data.earth.equatorialRadiusKm / 360;
  // Degrees of hour angle per real second while you stand still (the Earth turns 15 an hour).
  var SINK = data.timeSpeedUp * 15 / 3600;
  var END = 10; // h at which the sunset is over
  var SKIMS = 86; // above this latitude the sun never gets fully below the horizon
  var POLE = 89.9;
  var URL = "https://526avijitgupta.github.io/lab/outrun-the-sunset/";

  // Rail position (0 equator, 1 pole) against latitude. Uneven on purpose: all
  // the interesting thresholds crowd towards the pole.
  var RAIL = [[0, 0], [0.16, 30], [0.36, 52.5], [0.46, 57.4], [0.56, 70], [0.66, 80], [0.75, 85.5], [0.85, 89.3], [0.94, 89.83], [1, POLE]];

  function $(id) { return document.getElementById(id); }
  var sky = window.OTSSky($("sky"));
  var reduced = matchMedia("(prefers-reduced-motion: reduce)");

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
    return { lat: Math.min(POLE, Math.abs(lat)), south: lat < 0, city: zone.split("/").pop().replace(/_/g, " "), guessed: guessed };
  }

  var here = home();
  var state = {
    lat: here.lat,
    vehicle: data.vehicles[0],
    holding: false,
    h: 0,
    shown: 0,      // speed on the readout, which eases towards the real one
    ghost: null,   // where the sun would be if you had stood still
    everHeld: false,
    tried: false,  // a result exists for this vehicle and latitude
    heldAt: 0,
    hintUntil: 0,  // "keep holding", after a tap
    overAt: 0,     // when the sun finished setting
    drop: null,    // the sun being set for Concorde
    roseAt: 0,     // when the sun came back up
    veil: null,    // the sky a replay fades in from
    phase: 0
  };

  function needed() { return EQUATOR * Math.cos(state.lat * RAD); }
  function ratio() { return state.vehicle.kmh / needed(); }
  // The sunset starts with the sun 6 degrees up, or 10 degrees of hour angle out.
  function start(lat) {
    var s = Math.sin(6 * RAD) / Math.cos((lat === undefined ? state.lat : lat) * RAD);
    return -Math.min(10, s < 1 ? Math.asin(s) / RAD : 10);
  }

  function number(n) { return Math.round(n).toLocaleString("en-US"); }
  function degrees(lat) {
    return lat.toFixed(lat >= 89 ? 2 : 1) + "\u00b0 " + (here.south ? "S" : "N");
  }
  function atHome() { return Math.abs(state.lat - here.lat) < 0.05; }
  function fromPole() { return number((90 - state.lat) * KM_PER_DEGREE) + " km from the pole"; }
  function whereabouts() {
    if (atHome()) return "over " + (here.guessed ? here.city : "Berlin");
    if (state.lat >= 88) return fromPole();
    return "at " + degrees(state.lat);
  }
  function set(el, text) { if (el.textContent !== text) el.textContent = text; }

  // "9 times", "1.4 times" or "0.5% longer" for a speed below the one needed.
  function stretch(r) {
    var times = 1 / (1 - r);
    if (times < 1.095) return ((times - 1) * 100).toFixed(1) + "% longer";
    if (times < 3) return times.toFixed(1) + " times longer";
    return (times > 100 ? "over 100" : Math.round(times)) + " times longer";
  }

  // The one line worth sending to a friend.
  function result(who) {
    var r = ratio();
    var what = r > 1.02 ? "made the sun go back up" :
      r >= 0.98 ? "stopped the sunset" :
      "made the sunset last " + stretch(r);
    return state.vehicle.subject + " " + whereabouts() + ", " + who + " " + what + ".";
  }

  function message(now) {
    var r = ratio(), v = state.vehicle;
    if (state.holding) {
      if (state.roseAt && now - state.roseAt < 3500) return "The sun just rose in the west.";
      if (state.overAt && r < 1) return "The sun set. You were " + number(needed() - v.kmh) + " km/h too slow.";
      if (r > 1.02) {
        if (state.lat >= 88) return "That works. Up here the sun skims the horizon all day.";
        return state.h <= start() ? "You\u2019re winning. The sun is back where it began." : "You\u2019re winning. The sun is coming back up.";
      }
      if (r >= 0.98) return "The sun has stopped.";
      if (r < 0.01) return "Still sinking. " + number(v.kmh) + " against " + number(needed()) + " km/h.";
      return "Slower now. This sunset lasts " + stretch(r) + ".";
    }
    if (now < state.hintUntil) return "Press and keep holding.";
    if (state.tried) return result("you");
    if (r > 1.02 && (state.drop || state.overAt || (state.h > 0 && state.lat < SKIMS))) return "The sun has set. Hold to bring it back.";
    if (state.overAt) return "The sun set without you.";
    if (!state.everHeld) return "Hold to chase it.";
    return "Hold to try " + (v.id === "walk" ? "walking." : v.id === "concorde" ? "Concorde." : "the " + v.label.toLowerCase() + ".");
  }

  var shownColour = "";
  var lastSky = null;
  function veil(now) {
    if (!state.veil) return null;
    var alpha = 1 - (now - state.veil.at) / 700;
    if (alpha <= 0) state.veil = null;
    return state.veil && { rgb: state.veil.rgb, alpha: Math.min(1, alpha) };
  }
  function render(now) {
    var scene = sky.draw({
      h: state.h,
      lat: state.lat,
      south: here.south,
      effort: Math.min(1, state.shown / needed()),
      speed: reduced.matches ? 0 : state.shown,
      phase: state.phase,
      ghost: reduced.matches ? null : state.ghost,
      ring: state.roseAt && !reduced.matches ? (now - state.roseAt) / 1000 : null,
      veil: veil(now)
    });
    lastSky = scene.sky;
    set($("you"), number(state.shown));
    set($("status"), message(now));
    $("share").hidden = state.holding || !state.tried;
    $("eclipse").hidden = !(state.vehicle.id === "concorde" && state.everHeld && (state.tried || state.roseAt));
    $("facts").hidden = !$("eclipse").hidden;
    // The browser's own bars take the colour of the sky.
    var colour = "rgb(" + scene.sky.join(",") + ")";
    if (colour !== shownColour) {
      shownColour = colour;
      document.querySelector('meta[name="theme-color"]').content = colour;
    }
  }

  function announce() { $("live").textContent = message(performance.now()); }

  function setHolding(on) {
    if (state.holding === on) return;
    var now = performance.now();
    state.holding = on;
    if (on) {
      state.everHeld = true;
      state.drop = null;
      state.heldAt = now;
      state.hintUntil = 0;
      // Too slow to bring it back: play the sunset again from the top.
      if (state.overAt && ratio() < 1) restart();
      state.overAt = 0;
      state.tried = false;
      state.ghost = state.h;
    } else if (now - state.heldAt > 350 || reduced.matches) {
      state.tried = true;
    } else {
      state.hintUntil = now + 2500;
      state.ghost = null;
    }
    $("hold").classList.toggle("held", on);
    $("hold").setAttribute("aria-pressed", String(on));
    set($("hold"), on ? "Chasing" : "Hold");
    if (reduced.matches && on) settle();
    announce();
    wake();
  }

  function restart() {
    if (lastSky && !reduced.matches) state.veil = { rgb: lastSky, at: performance.now() };
    state.h = start();
    state.ghost = null;
    state.overAt = 0;
    state.roseAt = 0;
  }

  // Reduced motion: show where the sun ends up after a whole sunset, at once.
  function settle() {
    var from = start();
    state.h = Math.max(from, Math.min(END, from + (1 - ratio()) * (END - from)));
    state.shown = state.vehicle.kmh;
  }

  var last = 0, frame = 0;
  function tick(now) {
    frame = 0;
    var dt = Math.min(0.05, Math.max(0, now - (last || now)) / 1000);
    last = now;
    var target = state.holding ? state.vehicle.kmh : 0;
    if (reduced.matches) {
      state.shown = target;
      render(now);
      return;
    }
    state.shown += (target - state.shown) * (1 - Math.exp(-dt / (state.holding ? 0.22 : 0.14)));
    if (Math.abs(target - state.shown) < 0.5) state.shown = target;
    state.phase = (state.phase + dt * Math.log(1 + state.shown) / Math.LN10 * 0.42) % 1;

    var from = start();
    var before = state.h;
    if (state.drop) {
      var t = Math.min(1, (now - state.drop.at) / 800);
      state.h = state.drop.from + (2.5 - state.drop.from) * t * t * (3 - 2 * t);
      if (t === 1) { state.drop = null; announce(); }
    } else {
      state.h = Math.max(from, Math.min(END, state.h + SINK * (1 - state.shown / needed()) * dt));
    }
    if (state.ghost !== null) state.ghost = Math.min(END, state.ghost + SINK * dt);

    // The peak: the sun climbs back over the horizon.
    if (state.holding && before > 0 && state.h <= 0 && state.lat < SKIMS) {
      state.roseAt = now;
      if (navigator.vibrate && navigator.userActivation && navigator.userActivation.hasBeenActive) navigator.vibrate(30);
      $("live").textContent = "The sun just rose in the west.";
    }

    if (state.h >= END && state.lat >= SKIMS) {
      // Next to a pole it circles the horizon: simply carry on round.
      restart();
    } else if (state.h >= END) {
      if (!state.overAt) { state.overAt = now; announce(); }
      // Rest a moment, then play it again. A fast vehicle waits longer, to be used.
      else if (!state.holding && now - state.overAt > (ratio() > 1 ? 9000 : 3500)) restart();
    } else {
      state.overAt = 0;
    }
    render(now);
    wake();
  }
  function wake() { if (!frame && !document.hidden) frame = requestAnimationFrame(tick); }

  // The vehicle's own number, with where it comes from.
  function showSource() {
    var v = state.vehicle, source = $("you-source"), link = document.createElement("a");
    link.href = v.source || "#notes";
    link.textContent = v.source ? v.sourceName : "our assumption";
    source.textContent = "\u00b7 ";
    source.appendChild(link);
  }

  function choose(vehicle) {
    var changed = state.vehicle !== vehicle;
    state.vehicle = vehicle;
    Array.prototype.forEach.call($("vehicles").children, function (button) {
      button.setAttribute("aria-pressed", String(button.value === vehicle.id));
    });
    showSource();
    if (changed) {
      state.tried = false;
      state.ghost = state.holding ? state.h : null;
      state.roseAt = 0;
      state.hintUntil = 0;
      state.drop = null;
      // Concorde's trick is bringing the sun back, so let it set first.
      if (vehicle.id === "concorde" && !state.holding && !reduced.matches && state.lat < SKIMS && state.h < 2.5) {
        state.drop = { from: state.h, at: performance.now() };
      }
    }
    place();
    if (reduced.matches && state.holding) settle();
    announce();
    wake();
  }

  function step(by) {
    var list = data.vehicles;
    var index = Math.max(0, Math.min(list.length - 1, list.indexOf(state.vehicle) + by));
    choose(list[index]);
  }

  // Latitude, the rail and everything that depends on them.
  function place() {
    var lat = state.lat, u = railAt(lat);
    set($("need"), number(needed()));
    $("knob").style.bottom = u * 100 + "%";
    set($("knob-label"), degrees(lat));
    $("knob-label").style.bottom = u * 100 + "%";

    var fastEnough = state.vehicle.kmh >= EQUATOR;
    var threshold = fastEnough ? 0 : Math.acos(state.vehicle.kmh / EQUATOR) / RAD;
    var w = railAt(threshold);
    $("zone").style.height = (1 - w) * 100 + "%";
    var win = $("win-label");
    set(win, fastEnough ? "wins anywhere" : "wins above " + (threshold > 89 ? threshold.toFixed(1) : Math.round(threshold)) + "\u00b0");
    var at = Math.max(w, 0.1); // clear of the word "Equator"
    win.style.bottom = at * 100 + "%";
    // The two labels share a column; the latitude you are at comes first.
    win.style.visibility = Math.abs(u - at) * $("track").offsetHeight < 20 ? "hidden" : "visible";

    var text = (atHome() ? (here.guessed ? here.city : "Berlin") + ", " : "") + degrees(lat);
    var where = $("where");
    set(where, atHome() ? text : "Back to " + (here.guessed ? here.city : "Berlin"));
    where.classList.toggle("moved", !atHome());
    where.disabled = atHome();
    set($("guess"), lat >= 88 ? "\u00b7 " + fromPole() : !atHome() ? "" : here.guessed ? "from your time zone" : "as a starting point");

    var track = $("track");
    track.setAttribute("aria-valuenow", lat.toFixed(2));
    track.setAttribute("aria-valuetext", degrees(lat) + ", " + number(needed()) + " km/h to stop the sun");
  }

  function travel(lat) {
    lat = Math.max(0, Math.min(POLE, lat));
    if (Math.abs(lat - here.lat) < 0.4) lat = here.lat; // easy to get home
    if (lat === state.lat) return;
    // Keep how far through the sunset you are.
    var done = (state.h - start()) / (END - start());
    state.h = start(lat) + done * (END - start(lat));
    state.lat = lat;
    state.drop = null;
    state.ghost = state.holding ? state.h : null;
    state.roseAt = 0;
    state.overAt = 0;
    if (!state.holding) state.tried = false;
    if (reduced.matches && state.holding) settle();
    place();
    wake();
  }
  function nudge(by) {
    var next = latitudeAt(Math.max(0, Math.min(1, railAt(state.lat) + by)));
    // A small step must not be swallowed by the pull towards home.
    if (Math.abs(next - here.lat) < 0.4 && state.lat === here.lat) next = here.lat + (by > 0 ? 0.45 : -0.45);
    travel(next);
  }

  function share() {
    var text = "Outrun the Sunset: " + result("I").replace(/^./, function (c) { return c.toLowerCase(); });
    function copy() {
      var all = text + " " + URL;
      var fallback = function () { window.prompt("Copy your result", all); };
      if (!navigator.clipboard) return fallback();
      navigator.clipboard.writeText(all).then(function () {
        set($("share"), "Copied");
        setTimeout(function () { set($("share"), "Share"); }, 1800);
        $("live").textContent = "Result copied.";
      }, fallback);
    }
    if (navigator.share) navigator.share({ text: text, url: URL }).catch(function (error) { if (error.name !== "AbortError") copy(); });
    else copy();
  }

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
    data.vehicles.forEach(function (vehicle) {
      var button = document.createElement("button");
      button.type = "button";
      button.value = vehicle.id;
      button.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + vehicle.icon + '"/></svg>';
      button.appendChild(document.createTextNode(vehicle.label));
      button.addEventListener("click", function () { choose(vehicle); });
      keepSpace(button);
      $("vehicles").appendChild(button);
    });

    set($("speed-up"), data.timeSpeedUp + "\u00d7");
    $("need-source").href = data.earth.source;
    set($("need-source"), data.earth.sourceName);
    $("rail").classList.toggle("south", here.south);

    var fact = $("eclipse"), link = document.createElement("a");
    link.href = data.eclipse.source;
    link.textContent = data.eclipse.minutes + " minutes";
    fact.appendChild(document.createTextNode("In " + data.eclipse.year + " a Concorde stayed inside a solar eclipse for "));
    fact.appendChild(link);
    fact.appendChild(document.createTextNode("."));

    item("The speed needed is the Earth\u2019s circumference, from an equatorial radius of 6,378.137 km, divided by a 24-hour day, then multiplied by the cosine of your latitude. The latitude where each vehicle starts to win follows from the same sum. ", data.earth.source, "NASA Earth fact sheet");
    item("Airliner: about 900 km/h, a Mach 0.85 cruise. ", data.vehicles[4].source, "Cruise speeds");
    item("Concorde: about 2,180 km/h, a Mach 2.04 cruise. ", data.vehicles[5].source, "Flightradar24 on Concorde");
    item("Walking 5, cycling 20, driving 130 and high-speed rail 300 km/h are our own assumptions.");
    item("In " + data.eclipse.year + " a Concorde chased the shadow of a solar eclipse and saw " + data.eclipse.minutes + " minutes of totality. ", data.eclipse.source, "The 1973 eclipse flight");
    item("Your latitude is a guess from your device\u2019s time zone. We never ask for your location. ", data.latitudeSource, "IANA time zone table");
    item("The scene is staged on an equinox and follows the centre of the sun. It ignores refraction and hills.");
    item("Next to a pole on an equinox the sun skims the horizon all day, which is why walking is enough there.");
    item("It assumes you can keep going due west: no oceans, borders or fuel stops.");
    item("Time runs " + data.timeSpeedUp + " times faster than real life, and heights in the sky are stretched to fit the screen.");
  }

  function input() {
    var press = null;
    // Press on the sky or the button to chase. On the sky you can also drag up
    // and down to change latitude, or swipe sideways to change vehicle.
    function down(event) {
      if (press || event.button > 0) return;
      press = { id: event.pointerId, x: event.clientX, y: event.clientY, gestures: event.currentTarget.id !== "hold", mode: "" };
      try { event.currentTarget.setPointerCapture(press.id); } catch (e) {}
      event.preventDefault();
      setHolding(true);
    }
    function move(event) {
      if (!press || event.pointerId !== press.id || !press.gestures) return;
      var dx = event.clientX - press.x, dy = event.clientY - press.y;
      if (!press.mode) {
        if (Math.abs(dy) > 20 && Math.abs(dy) > Math.abs(dx) * 1.3) {
          press.mode = "latitude";
          press.y = event.clientY;
          press.from = railAt(state.lat);
        } else if (Math.abs(dx) > 56 && Math.abs(dx) > Math.abs(dy) * 1.3) {
          press.mode = "vehicle";
          step(dx < 0 ? 1 : -1);
        }
      } else if (press.mode === "latitude") {
        travel(latitudeAt(Math.max(0, Math.min(1, press.from - (event.clientY - press.y) / 320))));
      }
    }
    function up(event) {
      if (!press || event.pointerId !== press.id) return;
      press = null;
      setHolding(false);
    }
    [$("hold"), $("skyspace"), $("sky")].forEach(function (el) {
      el.addEventListener("pointerdown", down);
      el.addEventListener("pointermove", move);
      el.addEventListener("pointerup", up);
      el.addEventListener("pointercancel", up);
      el.addEventListener("contextmenu", function (event) { event.preventDefault(); });
    });
    // A screen reader activates the button with a click and no pointer: toggle.
    $("hold").addEventListener("click", function (event) {
      if (event.detail === 0 && !press) {
        state.heldAt -= 1000;
        setHolding(!state.holding);
      }
    });

    // The rail: press or drag anywhere along it, without setting off.
    var rail = null;
    function slide(event) {
      var box = $("track").getBoundingClientRect();
      travel(latitudeAt(Math.max(0, Math.min(1, (box.bottom - event.clientY) / box.height))));
    }
    $("track").addEventListener("pointerdown", function (event) {
      event.preventDefault();
      event.stopPropagation();
      rail = event.pointerId;
      try { this.setPointerCapture(rail); } catch (e) {}
      this.focus({ preventScroll: true });
      slide(event);
    });
    $("track").addEventListener("pointermove", function (event) { event.stopPropagation(); if (event.pointerId === rail) slide(event); });
    ["pointerup", "pointercancel"].forEach(function (name) {
      $("track").addEventListener(name, function (event) { event.stopPropagation(); rail = null; announce(); });
    });
    $("win-label").addEventListener("pointerdown", function (event) { event.stopPropagation(); });

    $("where").addEventListener("click", function () { travel(here.lat); announce(); });
    $("share").addEventListener("click", share);
    keepSpace($("share"));
    keepSpace($("where"));

    // A focused button or link keeps Space for itself.
    function spaceTaken(target) {
      return target.id !== "hold" && (target.tagName === "A" || target.tagName === "BUTTON");
    }
    document.addEventListener("keydown", function (event) {
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      // Further down the page, keys scroll as usual.
      if (window.scrollY > $("stage").offsetHeight / 2) return;
      if (event.code === "Space") {
        if (spaceTaken(event.target)) return;
        event.preventDefault();
        if (!event.repeat) setHolding(true);
      } else if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
        event.preventDefault();
        step(event.key === "ArrowRight" ? 1 : -1);
      } else if (event.key === "ArrowUp" || event.key === "ArrowDown") {
        event.preventDefault();
        nudge(event.key === "ArrowUp" ? 0.02 : -0.02);
        announce();
      }
    });
    document.addEventListener("keyup", function (event) {
      if (event.code !== "Space" || !state.holding || press) return;
      event.preventDefault();
      setHolding(false);
    });
    window.addEventListener("blur", function () { press = null; setHolding(false); });
  }

  function resize() {
    sky.layout($("skyspace").offsetTop, $("ground").offsetTop);
    place();
    wake();
  }

  build();
  input();
  state.h = start();
  choose(state.vehicle);
  resize();
  render(performance.now());
  window.addEventListener("resize", resize);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(resize);
  document.addEventListener("visibilitychange", function () { last = 0; wake(); });
  new MutationObserver(function () { sky.readTheme(); wake(); })
    .observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
})();
