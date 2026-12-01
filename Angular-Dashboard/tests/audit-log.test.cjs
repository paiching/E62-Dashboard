const { test } = require("node:test");
const assert = require("node:assert/strict");
const { mkdtempSync, readFileSync } = require("node:fs");
const { tmpdir } = require("node:os");
const path = require("node:path");
const db = require("../electron/database.cjs");

const directory = mkdtempSync(path.join(tmpdir(), "c62-audit-"));
db.initializeDatabase(directory);

test("operations are recorded and searchable by keyword, category and time", () => {
  assert.throws(() => db.login("admin", "wrong"));
  const { session } = db.login("admin", "SGS@1234");
  const token = session.token;
  assert.ok(session.permissions.includes("audit.export"));
  db.saveSetting(token, "alarms.sound_interval_seconds", 5);
  db.saveSetting(token, "api.auth_token", "very-secret-token");
  db.ingestSnapshotAuthorized(token, {
    channels: [{ id: "1", name: "冷藏庫", pv: 4, sv: 4, st: 0, history: [] }],
  });
  db.saveChannelName(token, "1", "疫苗冰箱");
  db.saveChannelLimits(token, "1", { low: 1, high: 9 });

  const all = db.queryAuditLog(token, {});
  const actions = all.rows.map((row) => row.action);
  for (const action of ["登入失敗", "登入", "修改設定", "更改感應器名稱", "修改警報上下限"])
    assert.ok(actions.includes(action), action);
  assert.ok(
    !JSON.stringify(all.rows).includes("very-secret-token"),
    "secrets never reach the log",
  );
  const failed = all.rows.find((row) => row.action === "登入失敗");
  assert.equal(failed.result, "failure");
  assert.equal(failed.username, "admin");

  const byKeyword = db.queryAuditLog(token, { query: "疫苗" });
  assert.ok(byKeyword.total >= 1);
  assert.ok(byKeyword.rows.every((row) => JSON.stringify(row).includes("疫苗")));
  // % is literal, not a wildcard.
  assert.equal(db.queryAuditLog(token, { query: "%" }).total, 0);

  const sensors = db.queryAuditLog(token, { category: "感應器" });
  assert.equal(sensors.total, 2);

  const failures = db.queryAuditLog(token, { result: "failure" });
  assert.equal(failures.total, 1);

  const future = new Date(Date.now() + 3_600_000).toISOString();
  assert.equal(db.queryAuditLog(token, { from: future }).total, 0);
  const past = new Date(Date.now() - 3_600_000).toISOString();
  assert.equal(db.queryAuditLog(token, { from: past, to: future }).total, all.total);
  assert.throws(() => db.queryAuditLog(token, { from: future, to: past }), /開始時間/);

  const page = db.queryAuditLog(token, { limit: 2, offset: 0 });
  assert.equal(page.rows.length, 2);
  assert.equal(page.total, all.total);
});

test("audit log requires its permissions", () => {
  const { session } = db.login("operator1", "1234");
  assert.throws(() => db.queryAuditLog(session.token, {}), /權限不足/);
});

test("export writes a CSV report and logs the export itself", async () => {
  const { session } = db.login("admin", "SGS@1234");
  const filePath = path.join(directory, "audit.csv");
  const result = await db.exportAuditLog(
    session.token,
    { category: "感應器" },
    null,
    { showSaveDialog: async () => ({ canceled: false, filePath }) },
  );
  assert.equal(result.rowCount, 2);
  const content = readFileSync(filePath, "utf8");
  assert.ok(content.startsWith("﻿"));
  assert.ok(content.includes('"時間","帳號","姓名","類別","操作","對象","內容","結果"'));
  assert.ok(content.includes('"查詢條件","類別：感應器"'));
  assert.ok(content.includes("系統管理員（admin）"));
  const logged = db.queryAuditLog(session.token, { query: "匯出操作紀錄" });
  assert.equal(logged.total, 1);
  await assert.rejects(
    db.exportAuditLog(session.token, { query: "找不到的字" }, null, {
      showSaveDialog: async () => ({ canceled: true }),
    }),
    /沒有符合條件/,
  );
});
