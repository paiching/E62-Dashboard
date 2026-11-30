const { test } = require("node:test");
const assert = require("node:assert/strict");
const { mkdtempSync } = require("node:fs");
const { tmpdir } = require("node:os");
const path = require("node:path");
const db = require("../electron/database.cjs");

function setup() {
  const directory = mkdtempSync(path.join(tmpdir(), "c62-names-"));
  db.initializeDatabase(directory, true);
  const { token } = db.login("admin", "SGS@1234").session;
  const ingest = (name) =>
    db.ingestSnapshotAuthorized(
      token,
      {
        time: new Date().toISOString(),
        channels: [
          { id: "001", name, pv: 5, st: 0 },
          { id: "002", name: "B", pv: 6, st: 0 },
        ],
      },
      "mock",
    );
  ingest("A1-R01-1");
  return { directory, token, ingest };
}

test("a given name survives device syncs and reaches reports and exports", () => {
  const { directory, token, ingest } = setup();
  assert.deepEqual(db.saveChannelName(token, "001", "  冷藏櫃   A  "), {
    "001": "冷藏櫃 A",
  });
  ingest("A1-R01-1 renamed by device");
  const [first] = db.latestSnapshot(token);
  assert.equal(first.name, "冷藏櫃 A");
  assert.equal(first.device_name, "A1-R01-1 renamed by device");
  const report = db.queryReport(token, { query: "冷藏櫃" });
  assert.ok(report.total >= 2);
  assert.ok(report.rows.every((row) => row.name === "冷藏櫃 A"));
  assert.ok(db.queryReport(token, { query: "renamed by device" }).total >= 1);
  assert.deepEqual(db.login("admin", "SGS@1234").channelNames, {
    "001": "冷藏櫃 A",
  });
  db.initializeDatabase(directory, true);
  const admin = db.login("admin", "SGS@1234").session.token;
  assert.equal(db.latestSnapshot(admin)[0].name, "冷藏櫃 A");
  // Blank goes back to the device name.
  assert.deepEqual(db.saveChannelName(admin, "001", " "), {});
  assert.equal(
    db.latestSnapshot(admin)[0].name,
    "A1-R01-1 renamed by device",
  );
});

test("names are validated and need the rename permission", () => {
  const { token } = setup();
  assert.throws(() => db.saveChannelName(token, "999", "X"), /通道不存在/);
  assert.throws(
    () => db.saveChannelName(token, "001", "x".repeat(41)),
    /40 個字/,
  );
  assert.throws(() => db.saveChannelName(token, "001", 5), /文字/);
  assert.deepEqual(db.saveChannelName(token, "001", null), {});
  const guest = db.login("guest", "").session.token;
  assert.throws(() => db.saveChannelName(guest, "001", "X"), /權限不足/);
  const operator = db.login("operator1", "1234").session.token;
  assert.throws(() => db.saveChannelName(operator, "001", "X"), /權限不足/);
});
