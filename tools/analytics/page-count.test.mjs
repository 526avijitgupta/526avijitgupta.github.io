import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { readFileSync } from "node:fs";

const source = readFileSync(new URL("../../static/js/page-count.js", import.meta.url), "utf8");

function run({ path = "/posts/test/", origin = "https://avijitgupta.com", navigator = {}, disabled = false, storageFails = false, readyState = "complete", preference = false } = {}) {
  const calls = [];
  const handlers = {};
  const data = new Map(disabled ? [["site-analytics-disabled", "1"]] : []);
  const status = { textContent: "" };
  const button = { hidden: true, textContent: "", addEventListener(name, fn) { handlers[name] = fn; } };
  const storage = {
    getItem(key) { if (storageFails) throw Error("blocked"); return data.get(key) ?? null; },
    setItem(key, value) { if (storageFails) throw Error("blocked"); data.set(key, value); },
    removeItem(key) { if (storageFails) throw Error("blocked"); data.delete(key); }
  };
  vm.runInNewContext(source, {
    document: {
      currentScript: { dataset: { path } },
      readyState,
      getElementById(id) { return preference ? (id === "analytics-toggle" ? button : status) : null; }
    },
    location: { origin, search: "?email=private@example.org", hash: "#private" },
    navigator,
    localStorage: storage,
    window: { addEventListener(name, fn) { handlers[name] = fn; } },
    fetch(url, opts) { calls.push({ url, opts }); return Promise.resolve(); }
  });
  return { calls, handlers, data, status, button };
}

test("sends a fixed public path only, without cookies or a referrer", () => {
  const { calls } = run();
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, "https://avijitgupta.goatcounter.com/count?p=%2Fposts%2Ftest%2F");
  assert.equal(calls[0].opts.credentials, "omit");
  assert.equal(calls[0].opts.referrerPolicy, "no-referrer");
  assert.equal(calls[0].opts.mode, "no-cors");
  assert.equal(calls[0].opts.cache, "no-store");
});

test("respects browser privacy signals, local opt-out, storage failures, and non-production URLs", () => {
  for (const options of [
    { disabled: true }, { navigator: { globalPrivacyControl: true } },
    { navigator: { doNotTrack: "1" } }, { storageFails: true },
    { origin: "http://localhost:1313" }, { path: "" },
    { path: "/posts/test/?secret=1" }, { path: "/posts/test/#secret" }, { path: "//other.example/" }
  ]) assert.equal(run(options).calls.length, 0, JSON.stringify(options));
});

test("does not count the privacy page, and the local preference can be changed", () => {
  const { calls, handlers, data, status, button } = run({ path: "", preference: true });
  assert.equal(calls.length, 0);
  assert.equal(button.hidden, false);
  assert.match(status.textContent, /enabled/);
  handlers.click();
  assert.equal(data.get("site-analytics-disabled"), "1");
  assert.match(status.textContent, /disabled/);
  handlers.click();
  assert.equal(data.has("site-analytics-disabled"), false);
  assert.match(status.textContent, /enabled/);
  assert.equal(calls.length, 0);
});

test("waits until page load before counting", () => {
  const { calls, handlers } = run({ readyState: "loading", path: "/lab/latency-race/" });
  assert.equal(calls.length, 0);
  handlers.load();
  assert.equal(calls.length, 1);
  assert.match(calls[0].url, /%2Flab%2Flatency-race%2F$/);
});
