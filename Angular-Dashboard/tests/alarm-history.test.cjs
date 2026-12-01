const { test } = require("node:test");
const assert = require("node:assert/strict");
const { mkdtempSync } = require("node:fs");
const { tmpdir } = require("node:os");
const path = require("node:path");
const db = require("../electron/database.cjs");

const directory = mkdtempSync(path.join(tmpdir(), "c62-alarm-history-"));
db.initializeDatabase(directory);
const { token } = db.login("admin", "SGS@1234").session;
db.saveSetting(token, "alarms.default_limits", { low: 2, high: 8 });

const base = Date.parse("2026-11-30T00:00:00.000Z");
const at = (minute) => new Date(base + minute * 60_000).toISOString();
// CH1: too warm at 3-5 and 9-10, fault at 7. CH2: normal throughout.
// CH3: too cold from 15 to the end (still abnormal).
for (let minute = 0; minute < 20; minute += 1) {
  const warm = (minute >= 3 && minute <= 5) || minute === 9 || minute === 10;
  db.ingestSnapshotAuthorized(token, {
    time: at(minute),
    channels: [
      {
        id: "1",
        name: "冷藏庫",
        pv: minute === 7 ? null : warm ? 9 + minute / 10 : 5,
        sv: 5,
        st: minute === 7 ? 2 : 0,
        time: at(minute),
        history: [],
      },
      { id: "2", name: "冷凍庫", pv: 5, sv: 5, st: 0, time: at(minute), history: [] },
      { id: "3", name: "藥品櫃", pv: minute >= 15 ? 1 : 5, sv: 5, st: 0, time: at(minute), history: [] },
    ],
  });
}

const all = () => db.queryAlarmHistory(token, { from: at(0), to: at(19) });

test("groups consecutive abnormal readings into events, newest first", () => {
  const result = all();
  assert.equal(result.total, 4);
  assert.deepEqual(result.counts, { all: 4, alarm: 3, error: 1 });
  const summary = result.rows.map((row) => [row.id, row.state, row.start, row.end, row.count]);
  assert.deepEqual(summary, [
    ["3", "alarm", at(15), at(19), 5],
    ["1", "alarm", at(9), at(10), 2],
    ["1", "error", at(7), at(7), 1],
    ["1", "alarm", at(3), at(5), 3],
  ]);
  const cold = result.rows[0];
  assert.equal(cold.ongoing, true);
  assert.match(cold.reason, /低於警報下限/);
  assert.equal(cold.name, "藥品櫃");
  const warm = result.rows[3];
  assert.equal(warm.ongoing, false);
  assert.equal(warm.min, 9.3);
  assert.equal(warm.max, 9.5);
  assert.equal(warm.low, 2);
  assert.equal(warm.high, 8);
});

test("filters by state, keyword and time, and pages", () => {
  const errors = db.queryAlarmHistory(token, { from: at(0), to: at(19), state: "error" });
  assert.deepEqual(errors.rows.map((row) => row.start), [at(7)]);
  assert.equal(errors.counts.all, 4, "tab counts ignore the state filter");
  const byName = db.queryAlarmHistory(token, { from: at(0), to: at(19), query: "藥品" });
  assert.deepEqual(byName.rows.map((row) => row.id), ["3"]);
  const byNumber = db.queryAlarmHistory(token, { from: at(0), to: at(19), query: "CH1" });
  assert.ok(byNumber.rows.every((row) => row.id === "1"));
  assert.equal(db.queryAlarmHistory(token, { from: at(0), to: at(19), query: "%" }).total, 0);
  // A range cut inside an event shows only the part within it.
  const early = db.queryAlarmHistory(token, { from: at(4), to: at(8) });
  assert.deepEqual(early.rows.map((row) => [row.start, row.end]), [
    [at(7), at(7)],
    [at(4), at(5)],
  ]);
  const page = db.queryAlarmHistory(token, { from: at(0), to: at(19), limit: 2, offset: 2 });
  assert.equal(page.rows.length, 2);
  assert.equal(page.rows[0].start, at(7));
});

test("shows the release made during an event", () => {
  // CH2 reports a sensor fault now; it is released while still faulty.
  const fault = () =>
    db.ingestSnapshotAuthorized(token, {
      channels: [{ id: "2", name: "冷凍庫", pv: null, sv: 5, st: 2, history: [] }],
    });
  fault();
  db.releaseAlarm(token, "2", "已通知廠商維修");
  fault();
  const result = db.queryAlarmHistory(token, {
    from: new Date(Date.now() - 60_000).toISOString(),
    to: new Date(Date.now() + 60_000).toISOString(),
  });
  const event = result.rows.find((row) => row.id === "2");
  assert.equal(event.state, "error");
  assert.equal(event.count, 2);
  assert.equal(event.release?.reason, "已通知廠商維修");
  assert.equal(event.release?.username, "admin");
  // An older event of CH1 has no release.
  assert.ok(all().rows.every((row) => row.release === null));
});

test("rejects bad ranges and accounts without the permission", () => {
  assert.throws(() => db.queryAlarmHistory(token, { from: at(9), to: at(1) }), /開始時間/);
  assert.throws(() => db.queryAlarmHistory(token, { from: "", to: at(1) }), /開始與結束/);
  assert.throws(
    () => db.queryAlarmHistory(token, { from: at(0), to: at(32 * 24 * 60) }),
    /31 天/,
  );
  const { session } = db.login("operator1", "1234");
  assert.ok(session.permissions.includes("alarms.history"));
});

test("records LINE pushes per channel and matches them to alarms", () => {
  const fresh = db.login("admin", "SGS@1234").session.token;
  // CH5 goes abnormal now and stays so.
  db.ingestSnapshotAuthorized(fresh, {
    channels: [{ id: "5", name: "檢體冰箱", pv: 5, sv: 5, st: 0, history: [] }],
  });
  const hot = () =>
    db.ingestSnapshotAuthorized(fresh, {
      channels: [{ id: "5", name: "檢體冰箱", pv: 12, sv: 5, st: 0, history: [] }],
    });
  hot();
  assert.deepEqual(db.currentLineNotifications(fresh, ["5"]), { 5: null });
  // A failed push, then a successful one: success wins.
  db.recordLineNotifications(fresh, [{ id: "5", state: "alarm" }], {
    sent: false,
    message: "驗證失敗",
  });
  assert.equal(db.currentLineNotifications(fresh, ["5"])["5"].status, "failed");
  db.recordLineNotifications(fresh, [{ id: "5", state: "alarm" }], {
    sent: true,
    message: "已送出至 1 個 LINE 對象",
  });
  hot();
  const current = db.currentLineNotifications(fresh, ["5"])["5"];
  assert.equal(current.status, "sent");
  assert.equal(current.message, "已送出至 1 個 LINE 對象");
  const history = db.queryAlarmHistory(fresh, {
    from: new Date(Date.now() - 60_000).toISOString(),
    to: new Date(Date.now() + 60_000).toISOString(),
    query: "檢體",
  });
  assert.equal(history.rows[0].line.status, "sent");
  // Earlier events had no push.
  assert.equal(all().rows.find((row) => row.id === "1").line, null);

  // Recovery ends the episode; the next alarm starts without a notice.
  db.ingestSnapshotAuthorized(fresh, {
    channels: [{ id: "5", name: "檢體冰箱", pv: 5, sv: 5, st: 0, history: [] }],
  });
  hot();
  assert.equal(db.currentLineNotifications(fresh, ["5"])["5"], null);
  // LINE turned off is recorded as "off", not as a failure.
  db.recordLineNotifications(fresh, [{ id: "5", state: "alarm" }], {
    sent: false,
    skipped: true,
    message: "LINE 通知已關閉",
  });
  assert.equal(db.currentLineNotifications(fresh, ["5"])["5"].status, "off");
  // Without a session nothing is recorded.
  assert.equal(db.recordLineNotifications("bad", [{ id: "5" }], { sent: true }), 0);
});

test("lists LINE pushes and releases of charted channels in a range", () => {
  const fresh = db.login("admin", "SGS@1234").session.token;
  const from = new Date(Date.now() - 60_000).toISOString();
  db.recordLineNotifications(fresh, [{ id: "6", state: "error" }], {
    sent: true,
    message: "已送出至 2 個 LINE 對象",
  });
  db.ingestSnapshotAuthorized(fresh, {
    channels: [{ id: "6", name: "培養箱", pv: null, sv: 5, st: 2, history: [] }],
  });
  db.releaseAlarm(fresh, "6", "感應器更換中");
  const to = new Date(Date.now() + 60_000).toISOString();
  const notices = db.queryAlarmNotices(fresh, { ids: ["6", "2"], from, to });
  assert.deepEqual(
    notices["6"].lines.map((line) => [line.status, line.message]),
    [["sent", "已送出至 2 個 LINE 對象"]],
  );
  assert.equal(notices["6"].releases[0].reason, "感應器更換中");
  assert.equal(notices["6"].releases[0].username, "admin");
  // Outside the range nothing is returned.
  const earlier = db.queryAlarmNotices(fresh, {
    ids: ["6"],
    from: at(0),
    to: at(19),
  });
  assert.deepEqual(earlier["6"], { lines: [], releases: [] });
  assert.deepEqual(db.queryAlarmNotices(fresh, { ids: ["6"], from: to, to: from }), {});
});

test("LINE is pushed once per alarm, when it first appears", () => {
  const fresh = db.login("admin", "SGS@1234").session.token;
  // Readings are stamped around now, apart from the pushes (stamped now).
  const now = Date.now();
  const reading = (pv, st, offset) => {
    const time = new Date(now + offset).toISOString();
    db.ingestSnapshotAuthorized(fresh, {
      time,
      channels: [{ id: "7", name: "疫苗櫃", pv, sv: 5, st, time, history: [] }],
    });
  };
  reading(5, 0, -4000);
  reading(12, 0, -3000);
  const alarm = [{ id: "7", state: "alarm" }];
  assert.deepEqual(db.channelsToNotify(alarm), alarm, "new alarm is notified");
  db.recordLineNotifications(fresh, alarm, { sent: true, message: "ok" });
  // Same alarm, even after turning into a fault: no second push.
  reading(null, 2, 1000);
  assert.deepEqual(db.channelsToNotify([{ id: "7", state: "error" }]), []);
  // A failed push does not count; it may be tried again.
  reading(5, 0, 2000);
  reading(13, 0, 3000);
  db.recordLineNotifications(fresh, alarm, { sent: false, message: "驗證失敗" });
  assert.equal(db.channelsToNotify(alarm).length, 1);
});

test("later parts of the same alarm carry no LINE or release of their own", () => {
  // CH1 in the shared data: 警報 at 3-5, normal at 6, 異常 at 7, normal at 8.
  // Add CH8: 警報 at 0-1 turning into 異常 at 2-3 without recovering.
  for (let minute = 0; minute < 5; minute += 1)
    db.ingestSnapshotAuthorized(token, {
      time: at(minute),
      channels: [
        {
          id: "8",
          name: "血庫",
          pv: minute <= 1 ? 12 : minute <= 3 ? null : 5,
          sv: 5,
          st: minute >= 2 && minute <= 3 ? 2 : 0,
          time: at(minute),
          history: [],
        },
      ],
    });
  const rows = db
    .queryAlarmHistory(token, { from: at(0), to: at(19), query: "血庫" })
    .rows.map((row) => [row.state, row.start, row.continued]);
  assert.deepEqual(rows, [
    ["error", at(2), true],
    ["alarm", at(0), false],
  ]);
  // Separate alarms (with a normal reading between) are each their own.
  const ch1 = all().rows.filter((row) => row.id === "1");
  assert.ok(ch1.every((row) => row.continued === false));
});

test("a release after a limit change belongs to the alarm before it", () => {
  // CH9 is too warm at 0-2; then its limits are widened, so 3-4 read normal,
  // and the kept alarm (保留警報) is released afterwards.
  const reading = (minute) =>
    db.ingestSnapshotAuthorized(token, {
      time: at(minute),
      channels: [{ id: "9", name: "試劑櫃", pv: 12, sv: 5, st: 0, time: at(minute), history: [] }],
    });
  for (const minute of [0, 1, 2]) reading(minute);
  db.saveChannelLimits(token, "9", { low: 0, high: 20 });
  for (const minute of [3, 4]) reading(minute);
  db.saveAlarmLatches(token, { 9: "溫度過高" });
  db.releaseAlarm(token, "9", "已確認為設定錯誤");
  const [event] = db.queryAlarmHistory(token, {
    from: at(0),
    to: new Date(Date.now() + 60_000).toISOString(),
    query: "試劑",
  }).rows;
  assert.deepEqual([event.start, event.end], [at(0), at(2)]);
  assert.equal(event.release?.reason, "已確認為設定錯誤");

  // The live chart keeps each reading's recorded state and limits.
  const channel = db.latestSnapshot(token).find((item) => item.id === "9");
  const states = channel.history.slice(-5).map((point) => [point.state, point.high]);
  assert.deepEqual(states, [
    ["alarm", 8],
    ["alarm", 8],
    ["alarm", 8],
    ["ok", 20],
    ["ok", 20],
  ]);
});
