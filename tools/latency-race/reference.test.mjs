import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

const lab = new URL("../../static/lab/latency-race/", import.meta.url);

test("static latency reference matches the quiz numbers and sources", () => {
  const window = {};
  runInNewContext(readFileSync(new URL("questions.js", lab), "utf8"), { window });
  const html = readFileSync(new URL("index.html", lab), "utf8");
  const reference = html.match(/<details id="reference">([\s\S]*?)<\/details>/);
  assert.ok(reference, "reference exists and is collapsed by default");
  const rows = [...reference[1].matchAll(/<tr data-question="(\d+)" data-side="([ab])">[\s\S]*?<a href="([^"]+)"[^>]*>([^<]+)<\/a>[\s\S]*?<\/tr>/g)];
  assert.equal(rows.length, (reference[1].match(/<th scope="row">/g) || []).length);
  assert.ok(rows.length > 0);
  for (const [, id, side, url, time] of rows) {
    const question = window.LATENCY_QUESTIONS.find((q) => q.id === Number(id));
    assert.ok(question, `Question ${id} is missing`);
    assert.equal(time, question[side].time, `Question ${id}, side ${side}: timing`);
    assert.equal(url, question[side].source[1], `Question ${id}, side ${side}: source`);
  }
});
