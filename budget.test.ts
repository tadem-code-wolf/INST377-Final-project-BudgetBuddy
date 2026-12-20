const test = require("node:test");
const assert = require("node:assert/strict");
const app = require("./index");
test("Compare the same month, ignoring missing observations", () => {
  assert.deepEqual(
    app.annual([
      { date: "2025-04-01", value: "100" },
      { date: "2026-04-01", value: "103" },
      { date: "2026-05-01", value: "." },
    ]),
    { date: "2026-04", rate: 3 },
  );
  assert.throws(() => app.annual([{ date: "2025-01-01", value: "100" }]));
});
test("Serve the three pages and reject invalid expenses before a database write", async (t) => {
  const server = app.listen(0, "127.0.0.1");
  await new Promise((r) => server.once("listening", r));
  t.after(() => server.close());
  const base = "http://127.0.0.1:" + server.address().port;
  for (const path of ["/", "/planner.html", "/about.html"]) {
    const response = await fetch(base + path);
    assert.equal(response.status, 200);
    assert.match(await response.text(), /BudgetBuddy/);
  }
  const bad = {
    name: "Test",
    goal: null,
    months: {
      "2026-12": {
        limits: [10, 20, 30, 40],
        items: [{ date: "2026-12-01", amount: -1, i: 0, note: "" }],
      },
    },
  };
  const response = await fetch(base + "/api/save", {
    method: "POST",
    body: JSON.stringify(bad),
    headers: { "Content-Type": "application/json" },
  });
  assert.equal(response.status, 400);
});

test("All configured FRED series have dated backup observations", () => {
  const { series, snapshot } = require("./index.json");
  assert.equal(new Set(series).size, 3);
  for (const key of series) {
    const reading = app.annual(snapshot[key]);
    assert.match(reading.date, /^\d{4}-\d{2}$/);
    assert.ok(Number.isFinite(reading.rate));
  }
});
test("BudgetBuddy serves both browser libraries and keeps configuration private", async (t) => {
  const server = app.listen(0, "127.0.0.1");
  await new Promise((r) => server.once("listening", r));
  t.after(() => server.close());
  const base = "http://127.0.0.1:" + server.address().port;
  for (const file of [
    "chart.umd.min.js",
    "nouislider.min.js",
    "nouislider.min.css",
  ]) {
    assert.equal((await fetch(base + "/vendor/" + file)).status, 200);
  }
  for (const file of [
    ".env",
    "index.json",
    "index.js",
    "package.json",
    "docs/schema.sql",
  ]) {
    assert.equal((await fetch(base + "/" + file)).status, 404);
  }
});