const { test } = require("node:test");
const assert = require("node:assert/strict");
const { mkdtempSync } = require("node:fs");
const { tmpdir } = require("node:os");
const path = require("node:path");
const db = require("../electron/database.cjs");

const directory = mkdtempSync(path.join(tmpdir(), "c62-trend-"));
db.initializeDatabase(directory);
const { token } = db.login("admin", "SGS@1234").session;
db.saveSetting(token, "alarms.default_limits", { low: 2, high: 8 });

const base = Date.parse("2026-11-30T00:00:00.000Z");
const at = (minute) => new Date(base + minute * 60_000).toISOString();
// Minute 0-9 normal, 10-11 too warm, 12 sensor fault, 13-19 normal.
for (let minute = 0; minute < 20; minute += 1) {
  const pv = minute === 12 ? null : minute === 10 || minute === 11 ? 9.5 : 5;
  db.ingestSnapshotAuthorized(token, {
    time: at(minute),
    channels: [
      { id: "1", name: "冷藏庫", pv, sv: 5, st: minute === 12 ? 2 : 0, time: at(minute), history: [] },
      { id: "2", name: "冷凍庫", pv: 5, sv: 5, st: 0, time: at(minute), history: [] },
    ],
  });
}

test("returns readings of the selected channels within the range, with states", () => {
  const result = db.queryTrendHistory(token, { ids: ["1", "2"], from: at(5), to: at(14) });
  const [first, second] = result.channels;
  assert.equal(first.id, "1");
  assert.equal(first.name, "冷藏庫");
  assert.equal(first.total, 10);
  assert.equal(first.alarmCount, 2);
  assert.equal(first.errorCount, 1);
  assert.equal(first.points[0].time, at(5));
  assert.equal(first.points.at(-1).time, at(14));
  const warm = first.points.find((point) => point.time === at(10));
  assert.equal(warm.state, "alarm");
  assert.match(warm.reason, /高於警報上限/);
  const fault = first.points.find((point) => point.time === at(12));
  assert.equal(fault.state, "error");
  assert.equal(fault.value, null);
  assert.equal(second.alarmCount + second.errorCount, 0);
  assert.ok(second.points.every((point) => point.reason === null));
});

test("rejects bad ranges and missing channels", () => {
  assert.throws(() => db.queryTrendHistory(token, { ids: ["1"], from: at(9), to: at(1) }), /開始時間/);
  assert.throws(() => db.queryTrendHistory(token, { ids: ["1"], from: "", to: at(1) }), /開始與結束/);
  assert.throws(
    () => db.queryTrendHistory(token, { ids: ["1"], from: at(0), to: at(32 * 24 * 60) }),
    /31 天/,
  );
  assert.throws(() => db.queryTrendHistory(token, { ids: [], from: at(0), to: at(1) }), /通道/);
  assert.throws(() => db.queryTrendHistory("bad-token", { ids: ["1"], from: at(0), to: at(1) }));
});

test("thinning out many readings keeps every alarm and fault", () => {
  // 1500 readings, far over the 600-point chart limit, with two lone spikes.
  const start = 100_000;
  for (let minute = 0; minute < 1500; minute += 1) {
    const spike = minute === 333 || minute === 1201;
    db.ingestSnapshotAuthorized(token, {
      time: at(start + minute),
      channels: [
        {
          id: "3",
          name: "藥品櫃",
          pv: minute === 777 ? null : spike ? 1 : 5,
          sv: 5,
          st: minute === 777 ? 2 : 0,
          time: at(start + minute),
          history: [],
        },
      ],
    });
  }
  const [series] = db.queryTrendHistory(token, {
    ids: ["3"],
    from: at(start),
    to: at(start + 1499),
  }).channels;
  assert.equal(series.total, 1500);
  assert.ok(series.points.length <= 600);
  assert.equal(series.alarmCount, 2);
  assert.equal(series.errorCount, 1);
  const kept = series.points.filter((point) => point.state !== "ok").map((point) => point.time);
  assert.deepEqual(kept, [at(start + 333), at(start + 777), at(start + 1201)]);
});
