(function () {
  "use strict";
  var data = window.OTS_DATA;
  var RAD = Math.PI / 180;
  // Speed of the ground under the sun at the equator, about 1,670 km/h.
  var EQUATOR = 2 * Math.PI * data.earth.equatorialRadiusKm / data.earth.solarDayHours;
  // Degrees of hour angle per real second while you stand still (the Earth turns 15 an hour).
  var SINK = data.timeSpeedUp * 15 / 3600;
  var END = 10; // h at which the sunset is over

  function $(id) { return document.getElementById(id); }
  var sky = window.OTSSky($("sky"));
  var reduced = matchMedia("(prefers-reduced-motion: reduce)");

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
    return { lat: table[zone], city: zone.split("/").pop().replace(/_/g, " "), guessed: guessed };
  }

  var here = home();
  var state = {
    lat: Math.abs(here.lat),
    south: here.lat < 0,
    vehicle: data.vehicles[0],
    holding: false,
    h: 0,
    shown: 0, // speed on the readout, which eases towards the real one
    everHeld: false,
    overAt: 0
  };

  function needed() { return EQUATOR * Math.cos(state.lat * RAD); }
  function ratio() { return state.vehicle.kmh / needed(); }
  // The sunset starts with the sun 6 degrees up, or 10 degrees of hour angle out.
  function start() {
    var s = Math.sin(6 * RAD) / Math.cos(state.lat * RAD);
    return -Math.min(10, s < 1 ? Math.asin(s) / RAD : 10);
  }

  function number(n) { return Math.round(n).toLocaleString("en-US"); }
  function latitudeText() {
    return state.lat.toFixed(1) + "\u00b0 " + (state.south ? "S" : "N");
  }
  function set(el, text) { if (el.textContent !== text) el.textContent = text; }

  // "9 times", "1.4 times" or "0.5% longer" for a speed below the one needed.
  function stretch(r) {
    var times = 1 / (1 - r);
    if (times < 1.095) return ((times - 1) * 100).toFixed(1) + "% longer";
    if (times < 3) return times.toFixed(1) + " times longer";
    return (times > 100 ? "over 100" : Math.round(times)) + " times longer";
  }

  function message() {
    var r = ratio(), v = state.vehicle;
    if (state.holding) {
      if (r > 1.02) return "You\u2019re winning. The sun is coming back up.";
      if (r >= 0.98) return "The sun has stopped.";
      if (r < 0.01) return "Still sinking. " + number(v.kmh) + " against " + number(needed()) + " km/h.";
      return "Slower now. This sunset lasts " + stretch(r) + ".";
    }
    if (!state.everHeld) return state.overAt ? "The sun set without you." : "Hold to chase it.";
    var over = " over " + here.city;
    if (r > 1.02) return v.subject + over + ", you made the sun go back up.";
    if (r >= 0.98) return v.subject + over + ", you stopped the sunset.";
    return v.subject + over + ", you made the sunset last " + stretch(r) + ".";
  }

  var shownColour = "";
  function render() {
    var scene = sky.draw({
      h: state.h,
      lat: state.lat,
      south: state.south,
      effort: Math.min(1, state.shown / needed())
    });
    set($("you"), number(state.shown));
    set($("status"), message());
    // The browser's own bars take the colour of the sky.
    var colour = "rgb(" + scene.sky.join(",") + ")";
    if (colour !== shownColour) {
      shownColour = colour;
      document.querySelector('meta[name="theme-color"]').content = colour;
    }
  }

  function announce() { $("live").textContent = message(); }

  function setHolding(on) {
    if (state.holding === on) return;
    state.holding = on;
    if (on) {
      state.everHeld = true;
      if (state.overAt) restart();
    }
    $("hold").classList.toggle("held", on);
    $("hold").setAttribute("aria-pressed", String(on));
    set($("hold"), on ? "Chasing" : "Hold");
    if (reduced.matches && on) settle();
    announce();
    wake();
  }

  function restart() {
    state.h = start();
    state.overAt = 0;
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
    var dt = Math.min(0.05, (now - (last || now)) / 1000);
    last = now;
    var target = state.holding ? state.vehicle.kmh : 0;
    if (reduced.matches) {
      state.shown = state.holding ? target : 0;
      render();
      return;
    }
    state.shown += (target - state.shown) * (1 - Math.exp(-dt / (state.holding ? 0.22 : 0.14)));
    if (Math.abs(target - state.shown) < 0.5) state.shown = target;

    var from = start();
    state.h = Math.max(from, Math.min(END, state.h + SINK * (1 - state.shown / needed()) * dt));

    // The sunset is over: rest a moment, then play it again.
    if (state.h >= END) {
      if (!state.overAt) { state.overAt = now; announce(); }
      else if (now - state.overAt > 3000 && !state.holding) restart();
    } else {
      state.overAt = 0;
    }
    render();
    wake();
  }
  function wake() { if (!frame && !document.hidden) frame = requestAnimationFrame(tick); }

  function choose(vehicle) {
    state.vehicle = vehicle;
    Array.prototype.forEach.call($("vehicles").children, function (button) {
      button.setAttribute("aria-pressed", String(button.value === vehicle.id));
    });
    var source = $("you-source");
    source.textContent = "";
    var link = document.createElement("a");
    link.href = vehicle.source || "#notes";
    link.textContent = vehicle.source ? vehicle.sourceName : "our assumption";
    source.appendChild(document.createTextNode("\u00b7 "));
    source.appendChild(link);
    if (reduced.matches && state.everHeld) settle();
    announce();
    wake();
  }

  function place() {
    set($("need"), number(needed()));
    set($("where"), (here.guessed ? here.city : "Berlin") + ", " + latitudeText());
  }

  function build() {
    data.vehicles.forEach(function (vehicle) {
      var button = document.createElement("button");
      button.type = "button";
      button.value = vehicle.id;
      button.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + vehicle.icon + '"/></svg>';
      button.appendChild(document.createTextNode(vehicle.label));
      button.addEventListener("click", function () { choose(vehicle); });
      $("vehicles").appendChild(button);
    });

    set($("speed-up"), data.timeSpeedUp + "\u00d7");
    var need = $("need-source");
    need.href = data.earth.source;
    need.textContent = data.earth.sourceName;

    var notes = [
      ["The speed needed is the Earth\u2019s circumference, from an equatorial radius of 6,378.137 km, divided by a 24-hour day, then multiplied by the cosine of your latitude. ", data.earth.source, "NASA Earth fact sheet"],
      ["Airliner: about 900 km/h, a Mach 0.85 cruise. ", data.vehicles[4].source, "Cruise speeds"],
      ["Concorde: about 2,180 km/h, a Mach 2.04 cruise. ", data.vehicles[5].source, "Flightradar24 on Concorde"],
      ["Walking 5, cycling 20, driving 130 and high-speed rail 300 km/h are our own assumptions."],
      ["Your latitude is a guess from your device\u2019s time zone. We never ask for your location. ", data.latitudeSource, "IANA time zone table"],
      ["The scene is staged on an equinox and follows the centre of the sun. It ignores refraction and hills."],
      ["It assumes you can keep going due west: no oceans, borders or fuel stops."],
      ["Time runs " + data.timeSpeedUp + " times faster than real life, and heights in the sky are stretched to fit the screen."]
    ];
    notes.forEach(function (note) {
      var item = document.createElement("li");
      item.appendChild(document.createTextNode(note[0]));
      if (note[1]) {
        var link = document.createElement("a");
        link.href = note[1];
        link.textContent = note[2];
        item.appendChild(link);
      }
      $("notes-list").appendChild(item);
    });
  }

  function input() {
    var pointer = null;
    function down(event) {
      if (pointer !== null || event.button > 0) return;
      pointer = event.pointerId;
      try { event.currentTarget.setPointerCapture(pointer); } catch (e) {}
      event.preventDefault();
      setHolding(true);
    }
    function up(event) {
      if (event.pointerId !== pointer) return;
      pointer = null;
      setHolding(false);
    }
    [$("hold"), $("skyspace"), $("sky")].forEach(function (el) {
      el.addEventListener("pointerdown", down);
      el.addEventListener("pointerup", up);
      el.addEventListener("pointercancel", up);
      el.addEventListener("contextmenu", function (event) { event.preventDefault(); });
    });
    // A screen reader activates the button with a click and no pointer: toggle.
    $("hold").addEventListener("click", function (event) {
      if (event.detail === 0) setHolding(!state.holding);
    });
    document.addEventListener("keydown", function (event) {
      if (event.code !== "Space" || event.target.tagName === "A") return;
      event.preventDefault();
      if (!event.repeat) setHolding(true);
    });
    document.addEventListener("keyup", function (event) {
      if (event.code !== "Space" || event.target.tagName === "A") return;
      event.preventDefault();
      setHolding(false);
    });
    window.addEventListener("blur", function () { pointer = null; setHolding(false); });
  }

  function resize() {
    sky.layout($("skyspace").offsetTop, $("ground").offsetTop);
    wake();
  }

  build();
  input();
  place();
  state.h = start();
  choose(state.vehicle);
  resize();
  render();
  window.addEventListener("resize", resize);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(resize);
  document.addEventListener("visibilitychange", function () { last = 0; wake(); });
  new MutationObserver(function () { sky.readTheme(); wake(); })
    .observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
})();
