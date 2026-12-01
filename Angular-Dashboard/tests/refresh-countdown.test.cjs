const { test } = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const path = require("node:path");
const ts = require("typescript");

// Exercise the real countdown getters without booting Angular.
const source = readFileSync(
  path.join(__dirname, "../src/app/app.component.ts"),
  "utf8",
);
const ast = ts.createSourceFile("app.component.ts", source, ts.ScriptTarget.Latest, true);
const component = ast.statements.find(
  (node) => ts.isClassDeclaration(node) && node.name.text === "AppComponent",
);
const getters = component.members.filter(
  (node) =>
    (ts.isGetAccessorDeclaration(node) || ts.isMethodDeclaration(node)) &&
    ["refreshCountdown", "refreshProgress", "alignedRefreshAt"].includes(
      node.name.getText(ast),
    ),
);
assert.equal(getters.length, 3);
const Harness = new Function(
  ts.transpileModule(
    `class Harness { ${getters.map((node) => node.getText(ast)).join("\n")} }; return Harness;`,
    { compilerOptions: { target: ts.ScriptTarget.ES2022 } },
  ).outputText,
)();

test("the countdown never shows more than the 60-second interval", () => {
  const subject = Object.assign(new Harness(), { pollIntervalMs: 60000 });
  const at = (clock, next) => {
    subject.clock = new Date(clock);
    subject.nextRefreshAt = next;
    return subject.refreshCountdown;
  };
  // A refresh finished 900 ms after the last clock tick.
  assert.equal(at(1_000, 1_900 + 60000), 60);
  assert.equal(at(1_000, 1_000 + 60000), 60);
  assert.equal(at(2_000, 1_900 + 60000), 60);
  assert.equal(at(3_000, 1_900 + 60000), 59);
  assert.equal(at(61_000, 1_900 + 60000), 1);
  assert.equal(at(70_000, 1_900 + 60000), 0);
  subject.clock = new Date(1_000);
  subject.nextRefreshAt = 1_900 + 60000;
  assert.ok(subject.refreshProgress >= 0 && subject.refreshProgress <= 1);
});

test("jittery clock ticks still count down one second at a time", () => {
  const subject = Object.assign(new Harness(), { pollIntervalMs: 60000 });
  for (const end of [0, 1, 499, 500, 999]) {
    // The clock last ticked at 10 000; the refresh ended `end` ms later.
    subject.clock = new Date(10_000);
    subject.nextRefreshAt = subject.alignedRefreshAt(10_000 + end, 10_000);
    const shown = [subject.refreshCountdown];
    let refreshedAt = null;
    for (let k = 1; refreshedAt === null && k < 70; k++) {
      // setInterval ticks run up to ~20 ms early or late.
      const tick = 10_000 + k * 1000 + (k % 2 ? 20 : -20);
      subject.clock = new Date(tick);
      if (tick >= subject.nextRefreshAt) refreshedAt = k;
      else shown.push(subject.refreshCountdown);
    }
    // It reads 60 right after the refresh (once the first tick lands, if the
    // refresh ended mid-second), then exactly one second less per tick.
    const steps = shown[1] === 60 ? shown.slice(1) : shown;
    const expected = Array.from({ length: 60 }, (_, i) => 60 - i);
    assert.deepEqual(steps, expected, `end=${end}: ${shown.join(",")}`);
  }
});
