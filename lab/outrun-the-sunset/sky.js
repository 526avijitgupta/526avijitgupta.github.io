// The sky, drawn on one canvas.
//
// The geometry is the equinox case. The sun then follows the celestial equator:
//   sin(height) = cos(latitude) * cos(hour angle)
// and seen looking west it travels in a straight line that meets the horizon at
// 90 degrees minus the latitude. "h" is the hour angle in degrees past sunset:
// negative before the sun sets, positive after.
window.OTSSky = function (canvas) {
  "use strict";
  var ctx = canvas.getContext("2d");
  var RAD = Math.PI / 180;
  var box = { w: 0, h: 0, top: 0, horizon: 0, radius: 28 };
  var stops = [];
  var sunColour = "#ffcb5c", winColour = "#a7e4c4";

  // Colours are mixed in OKLab so that the steps between them stay clean.
  function linear(c) { c /= 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }
  function gamma(c) { c = c <= 0.0031308 ? c * 12.92 : 1.055 * Math.pow(c, 1 / 2.4) - 0.055; return Math.round(Math.max(0, Math.min(1, c)) * 255); }
  function toLab(hex) {
    var n = parseInt(hex.slice(1), 16);
    var r = linear(n >> 16), g = linear((n >> 8) & 255), b = linear(n & 255);
    var l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
    var m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
    var s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
      1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
      0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
  }
  function toRgb(lab) {
    var l = Math.pow(lab[0] + 0.3963377774 * lab[1] + 0.2158037573 * lab[2], 3);
    var m = Math.pow(lab[0] - 0.1055613458 * lab[1] - 0.0638541728 * lab[2], 3);
    var s = Math.pow(lab[0] - 0.0894841775 * lab[1] - 1.291485548 * lab[2], 3);
    return [gamma(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
      gamma(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
      gamma(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s)];
  }
  function css(rgb) { return "rgb(" + rgb[0] + "," + rgb[1] + "," + rgb[2] + ")"; }

  // Reads the four sky colours from the stylesheet, so themes live in one place.
  function readTheme() {
    var style = getComputedStyle(document.documentElement);
    function token(name) { return style.getPropertyValue(name).trim(); }
    stops = [[-6.5, "--night"], [-3, "--blue"], [0, "--rose"], [4.5, "--gold"]].map(function (s) {
      return [s[0], toLab(token(s[1]))];
    });
    sunColour = token("--sun");
    winColour = token("--win");
  }

  // The sky colour for a sun at this height in degrees.
  function colourAt(height) {
    if (height <= stops[0][0]) return toRgb(stops[0][1]);
    for (var i = 1; i < stops.length; i++) {
      if (height <= stops[i][0]) {
        var a = stops[i - 1], b = stops[i];
        var t = (height - a[0]) / (b[0] - a[0]);
        return toRgb([0, 1, 2].map(function (k) { return a[1][k] + (b[1][k] - a[1][k]) * t; }));
      }
    }
    return toRgb(stops[stops.length - 1][1]);
  }

  function height(h, lat) {
    return Math.asin(Math.cos(lat * RAD) * Math.sin(-h * RAD)) / RAD;
  }

  // Sizes everything from where the page has put the sky and the ground.
  function layout(top, horizon) {
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    box.w = canvas.clientWidth;
    box.h = canvas.clientHeight;
    box.top = top;
    box.horizon = horizon;
    canvas.width = Math.round(box.w * dpr);
    canvas.height = Math.round(box.h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    box.radius = Math.max(22, Math.min(34, Math.min(box.w, 704) * 0.075));
  }

  // Screen position of the sun. "top" is the height in degrees that reaches the
  // top of the sky, so the height axis is stretched to fill the screen; the path
  // still flattens as you move towards a pole.
  function place(h, lat, south, top) {
    var up = Math.max(box.horizon - box.top - box.radius * 1.4, 40) / top;
    var sin = Math.sin(lat * RAD);
    var along = Math.min(up, Math.min(box.w, 704) * 0.36 / (15 * sin + 0.001));
    return {
      x: box.w / 2 + (south ? -1 : 1) * h * sin * along,
      y: box.horizon - height(h, lat) * up
    };
  }

  function disc(x, y, r) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Where the sun would be if you had stood still.
  function ghost(scene, sun) {
    if (scene.ghost === null) return;
    var p = place(scene.ghost, scene.lat, scene.south, scene.top);
    var r = box.radius;
    var apart = Math.hypot(p.x - sun.x, p.y - sun.y);
    if (apart < 10) return;
    ctx.strokeStyle = "rgba(255,255,255,0.75)";
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 5]);
    ctx.beginPath();
    ctx.arc(p.x, p.y, r - 1, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    if (apart > r * 2.4 && p.y + r + 18 < box.horizon) {
      ctx.fillStyle = "#ffffff";
      ctx.font = "700 12px Lato, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("standing still", Math.max(50, Math.min(box.w - 50, p.x)), p.y + r + 16);
    }
  }

  // Vehicles head towards the sunset: right in the north, left in the south.
  function facing(south) {
    if (!south) return;
    ctx.translate(box.w, 0);
    ctx.scale(-1, 1);
  }

  // How far down its 24-unit picture each vehicle touches the ground.
  var FEET = { bike: 20.5, car: 19, train: 22, racecar: 19, trolley: 20.7, chair: 21.5, cheetah: 17 };

  // The vehicle itself. The sun goes down at the middle of the screen: a slower
  // vehicle stops short of that spot, nearer the faster it is, and a vehicle that
  // beats the sun drives past it.
  function traveller(scene) {
    var it = scene.traveller;
    if (!it) return;
    var plane = it.id === "airliner" || it.id === "concorde";
    var size = 56, horizon = box.horizon, spot = box.w / 2;
    var sunStart = place(it.from, scene.lat, false, scene.top).x;
    var start = Math.max(size / 2 + 4, Math.min(sunStart - size / 2, spot - size - 80));
    var end = it.won ? Math.min(box.w - size / 2 - 4, spot + Math.max(100, box.w * 0.2)) :
      start + (spot - size * 0.95 - start) * (0.65 + 0.35 * it.close);
    var x = start + (end - start) * it.p;
    ctx.save();
    facing(scene.south);
    if (plane) {
      var y = horizon - 62;
      if (it.p > 0) {
        var trail = ctx.createLinearGradient(0, 0, x, 0);
        trail.addColorStop(0, "rgba(255,255,255,0)");
        trail.addColorStop(1, "rgba(255,255,255,0.8)");
        ctx.fillStyle = trail;
        if (it.id === "concorde") {
          ctx.fillRect(0, y - 6, x - size * 0.3, 3);
          ctx.fillRect(0, y + 3, x - size * 0.3, 3);
        } else {
          ctx.fillRect(0, y - 1.5, x - size * 0.4, 3);
        }
      }
      if (it.image.complete && it.image.naturalWidth) ctx.drawImage(it.image, x - size / 2, y - size / 2, size, size);
    } else if (it.id === "walk") {
      // Drawn here, not from the picture, so that the legs can move.
      var stride = it.moving ? Math.sin(it.t * 2 * Math.PI * 1.6) * 11 : 8;
      var line = function (x1, y1, x2, y2) { ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); };
      ctx.strokeStyle = ctx.fillStyle = "#ffffff";
      ctx.lineWidth = 4;
      ctx.lineCap = "round";
      var foot = horizon - 3;
      disc(x, foot - 45, 6);
      line(x, foot - 36, x, foot - 18);
      line(x, foot - 30, x + stride, foot - 22);
      line(x, foot - 30, x - stride * 0.7, foot - 22);
      line(x, foot - 18, x - stride, foot);
      line(x, foot - 18, x + stride, foot);
    } else if (it.image.complete && it.image.naturalWidth) {
      ctx.drawImage(it.image, x - size / 2, horizon - size * (FEET[it.id] || 21) / 24, size, size);
    }
    ctx.restore();
  }

  // The scenery is deliberately sparse: the sun is still the star.
  function scenery(scene) {
    if (scene.speed < 0.5) return;
    var horizon = box.horizon, phase = scene.phase;
    ctx.save();
    facing(scene.south);
    ctx.strokeStyle = ctx.fillStyle = "rgba(255,255,255,0.28)";
    ctx.lineWidth = 2;
    ctx.lineCap = "round";
    function line(x1, y1, x2, y2) {
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    }
    function tree(x, size) {
      ctx.beginPath(); ctx.moveTo(x, horizon - size);
      ctx.lineTo(x - size * .4, horizon - 3);
      ctx.lineTo(x + size * .4, horizon - 3); ctx.closePath(); ctx.fill();
      line(x, horizon - 3, x, horizon);
    }
    var i, x, y;
    if (scene.vehicle === "airliner" || scene.vehicle === "concorde") {
      // Cottony cloud bands drift below the sun.
      ctx.fillStyle = "rgba(255,255,255,0.13)";
      var cloudY = Math.max(box.top + 8, horizon - 34);
      for (i = 0; i < 6; i++) {
        x = ((i / 6 + 1 - phase) % 1) * (box.w + 100) - 50;
        ctx.beginPath(); ctx.ellipse(x, cloudY - (i % 3) * 9, 23 + (i % 3) * 8, 7, 0, 0, Math.PI * 2); ctx.fill();
      }
      if (scene.vehicle === "concorde") {
        ctx.strokeStyle = "rgba(255,255,255,0.2)";
        var sweep = ((phase * 2) % 1);
        ctx.beginPath(); ctx.arc(box.w / 2, horizon - 10, 12 + sweep * 70, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
      }
    } else if (scene.vehicle === "walk") {
      for (i = 0; i < 9; i++) {
        x = ((i / 9 + 1 - phase) % 1) * (box.w + 40) - 20;
        line(x, horizon + 9, x + 6, horizon + 9);
      }
    } else if (scene.vehicle === "bike" || scene.vehicle === "cheetah") {
      for (i = 0; i < 7; i++) {
        x = ((i / 7 + 1 - phase) % 1) * (box.w + 80) - 40;
        tree(x, 12 + (i % 3) * 7);
      }
    } else if (scene.vehicle === "train") {
      // A low rolling landscape, with the rails in the foreground.
      for (i = 0; i < 5; i++) {
        x = ((i / 5 + 1 - phase) % 1) * (box.w + 120) - 60;
        ctx.beginPath(); ctx.moveTo(x - 60, horizon);
        ctx.quadraticCurveTo(x, horizon - 48 - (i % 2) * 12, x + 60, horizon); ctx.fill();
      }
      line(0, horizon + 6, box.w, horizon + 6);
      line(0, horizon + 12, box.w, horizon + 12);
    } else {
      // Dashed road markers (and the absurd wheeled vehicles).
      for (i = 0; i < 8; i++) {
        x = ((i / 8 + 1 - phase) % 1) * (box.w + 80) - 40;
        line(x, horizon + 9, x + 22, horizon + 9);
      }
    }
    ctx.restore();
  }

  function draw(scene) {
    var sunHeight = height(scene.h, scene.lat);
    var sky = colourAt(sunHeight);
    var ground = [0, 1, 2].map(function (k) { return Math.round(sky[k] * 0.62); });
    var sun = place(scene.h, scene.lat, scene.south, scene.top);
    var r = box.radius;

    ctx.fillStyle = css(sky);
    ctx.fillRect(0, 0, box.w, box.h);

    // The path the sun is on, down to the horizon.
    ctx.strokeStyle = "rgba(255,255,255,0.28)";
    ctx.lineWidth = 1.5;
    ctx.setLineDash([2, 8]);
    ctx.beginPath();
    for (var a = -15; a <= 0; a += 1) {
      var p = place(a, scene.lat, scene.south, scene.top);
      if (a === -15) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
    }
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, box.w, box.horizon);
    ctx.clip();

    // A glow marks the sun as live, and grows while you hold it back.
    var reach = r * (2.4 + scene.effort * 1.4);
    var glow = ctx.createRadialGradient(sun.x, sun.y, r * 0.8, sun.x, sun.y, reach);
    glow.addColorStop(0, "rgba(255,203,92," + (0.3 + scene.effort * 0.25) + ")");
    glow.addColorStop(1, "rgba(255,203,92,0)");
    ctx.fillStyle = glow;
    disc(sun.x, sun.y, reach);
    ctx.fillStyle = sunColour;
    disc(sun.x, sun.y, r);
    ghost(scene, sun);

    // One ring spreads out when the sun comes back over the horizon.
    if (scene.ring !== null && scene.ring < 1.6) {
      var t = scene.ring / 1.6;
      ctx.strokeStyle = "rgba(255,203,92," + (0.9 * (1 - t)).toFixed(3) + ")";
      ctx.lineWidth = 1 + 5 * (1 - t);
      ctx.beginPath();
      ctx.arc(sun.x, box.horizon, r + (1 - Math.pow(1 - t, 3)) * box.w * 0.8, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();

    // A replay fades in from the sky it replaces.
    var shown = sky;
    if (scene.veil) {
      ctx.fillStyle = "rgba(" + scene.veil.rgb.join(",") + "," + scene.veil.alpha.toFixed(3) + ")";
      ctx.fillRect(0, 0, box.w, box.horizon);
      shown = sky.map(function (c, k) { return Math.round(c + (scene.veil.rgb[k] - c) * scene.veil.alpha); });
      ground = shown.map(function (c) { return Math.round(c * 0.62); });
    }

    ctx.fillStyle = css(ground);
    ctx.fillRect(0, box.horizon, box.w, box.h - box.horizon);
    // The horizon turns green when the sun has been beaten.
    ctx.fillStyle = scene.won ? winColour : "rgba(255,255,255,0.45)";
    ctx.fillRect(0, box.horizon - (scene.won ? 2 : 1), box.w, scene.won ? 4 : 2);
    if (scene.ring !== null && scene.ring < 2) {
      ctx.fillStyle = "rgba(255,203,92," + (1 - scene.ring / 2).toFixed(3) + ")";
      ctx.fillRect(0, box.horizon - 2, box.w, 4);
    }
    scenery(scene);
    traveller(scene);

    return { sky: shown, latest: sky };
  }

  readTheme();
  return { draw: draw, layout: layout, place: place, height: height, readTheme: readTheme, box: box };
};

