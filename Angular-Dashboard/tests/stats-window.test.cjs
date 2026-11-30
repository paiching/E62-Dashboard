const { test } = require("node:test");
const assert = require("node:assert/strict");
const { mkdtempSync } = require("node:fs");
const { tmpdir } = require("node:os");
const path = require("node:path");
const { DatabaseSync } = require("node:sqlite");
const db = require("../electron/database.cjs");
const { SETTING_PERMISSIONS, ALL_CODES } = require("../electron/permissions.cjs");

test("card MIN/AVG/MAX only cover the configured stats window", () => {
  const directory = mkdtempSync(path.join(tmpdir(), "c62-stats-window-test-"));
  const inspector = new DatabaseSync(db.initializeDatabase(directory));
  const admin = db.login("admin", "SGS@1234").session;
  assert.equal(db.settingsObject()["report.stats_window_minutes"], 15);

  const at = (minutesAgo) => new Date(Date.now() - minutesAgo * 60000).toISOString();
  db.ingestSnapshotAuthorized(admin.token, { channels: [{ id: "1", name: "T1", pv: 100, sv: 0, st: 0, time: at(120) }] });
  db.ingestSnapshotAuthorized(admin.token, { channels: [{ id: "1", name: "T1", pv: 10, sv: 0, st: 0, time: at(30) }] });
  db.ingestSnapshotAuthorized(admin.token, { channels: [{ id: "1", name: "T1", pv: 20, sv: 0, st: 0, time: at(3) }] });
  db.ingestSnapshotAuthorized(admin.token, { channels: [{ id: "1", name: "T1", pv: 30, sv: 0, st: 0, time: at(0) }] });
  // recorded_at follows the snapshot time; pin each row to its intended age.
  const rows = inspector.prepare("SELECT id FROM sensor_readings ORDER BY id").all();
  [120, 30, 3, 0].forEach((ago, i) =>
    inspector.prepare("UPDATE sensor_readings SET recorded_at=? WHERE id=?").run(at(ago), rows[i].id),
  );

  const stats = () => {
    const channel = db.latestSnapshot(admin.token).find((item) => item.id === "1");
    return [channel.min, channel.max, channel.avg, channel.count];
  };
  assert.deepEqual(stats(), [20, 30, 25, 2]); // 15 minutes
  db.saveSetting(admin.token, "report.stats_window_minutes", 60);
  assert.deepEqual(stats(), [10, 30, 20, 3]);
  db.saveSetting(admin.token, "report.stats_window_minutes", 1);
  assert.deepEqual(stats(), [30, 30, 30, 1]);

  for (const bad of [0, 2, 30, 1440, "15", null])
    assert.throws(() => db.saveSetting(admin.token, "report.stats_window_minutes", bad));

  inspector.exec("UPDATE app_settings SET value_json='7' WHERE key='report.stats_window_minutes'");
  db.initializeDatabase(directory);
  assert.equal(db.settingsObject()["report.stats_window_minutes"], 15);
});

test("stats window has its own settings card permission", () => {
  assert.equal(SETTING_PERMISSIONS["report.stats_window_minutes"], "settings.data.stats-window.edit");
  assert.ok(ALL_CODES.includes("settings.data.stats-window"));
});
