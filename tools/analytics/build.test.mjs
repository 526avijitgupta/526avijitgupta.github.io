import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (file) => readFileSync(new URL("../../public/" + file, import.meta.url), "utf8");

test("built pages have the Privacy link and fixed counting path", () => {
  for (const [file, path] of [
    ["index.html", "/"],
    ["posts/index.html", "/posts/"],
    ["about/index.html", "/about/"],
    ["lab/latency-race/index.html", "/lab/latency-race/"],
    ["lab/outrun-the-sunset/index.html", "/lab/outrun-the-sunset/"],
    ["lab/one-million-berliners/index.html", "/lab/one-million-berliners/"]
  ]) {
    const html = read(file);
    assert.ok(html.includes("/privacy/"), file + ": missing Privacy link");
    assert.ok(html.includes("/js/page-count.js"), file + ": missing counter");
    assert.ok(html.includes('data-path="' + path + '"') || html.includes('data-path=' + path), file + ": missing fixed path");
  }
  assert.ok(read("index.html").includes("gokarna-theme/gokarna-hugo"), "Gokarna footer credit");
});

test("privacy is a real public page with an opt-out, not tracked, indexed or syndicated", () => {
  const html = read("privacy/index.html");
  assert.ok(html.includes("analytics-toggle"));
  assert.ok(html.includes("noindex"));
  assert.ok(html.includes("/js/page-count.js"));
  assert.ok(!html.includes("data-path="));
  for (const file of ["sitemap.xml", "index.xml", "search-index.json"]) {
    assert.ok(!read(file).includes("avijitgupta.com/privacy/"), file + ": privacy page included");
  }
  assert.ok(!read("search-index.json").includes('"/privacy/"'), "privacy page in search index");
});
