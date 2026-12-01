import { Injectable } from "@angular/core";
import {
  AlarmLimits,
  AlarmLatch,
  AlarmRelease,
  LocalAccount,
  SensorChannel,
  UserSession,
  ViewKey,
} from "./dashboard.model";

export interface DatabaseMenu {
  key: ViewKey;
  label: string;
  icon: string;
  route: string;
}
export interface DatabaseLogin {
  session: UserSession;
  settings: Record<string, unknown>;
  channelLimits: Record<string, AlarmLimits>;
  channelNames?: Record<string, string>;
  alarmReleases?: Record<string, AlarmRelease>;
  alarmRecordCounts?: Record<string, number>;
  alarmLatches?: Record<string, AlarmLatch>;
  menus: DatabaseMenu[];
}
export interface ReportFilter {
  query?: string;
  state?: string;
  from?: string;
  to?: string;
  limit?: number;
  offset?: number;
}
export interface ReportRow {
  id: string;
  name: string;
  pv: number | null;
  sv: number | null;
  state: string;
  reason: string | null;
  web_lo: number | null;
  web_hi: number | null;
  time: string;
  source: string;
}
export interface ReportResult {
  rows: ReportRow[];
  total: number;
  limit: number;
  offset: number;
}
export interface AuditFilter {
  query?: string;
  category?: string;
  result?: string;
  /** ISO timestamps. */
  from?: string;
  to?: string;
  limit?: number;
  offset?: number;
}
export interface AuditRow {
  id: number;
  time: string;
  username: string;
  displayName: string;
  category: string;
  action: string;
  target: string;
  detail: string;
  result: "success" | "failure";
}
export interface AuditResult {
  rows: AuditRow[];
  total: number;
  limit: number;
  offset: number;
  categories?: string[];
}
export interface TrendFilter {
  ids: string[];
  /** ISO timestamps. */
  from: string;
  to: string;
}
export interface TrendPoint {
  time: string;
  value: number | null;
  state: "ok" | "alarm" | "error";
  reason: string | null;
  low?: number | null;
  high?: number | null;
}
export interface TrendSeries {
  id: string;
  name: string;
  /** Readings in the range before thinning out for the chart. */
  total: number;
  alarmCount: number;
  errorCount: number;
  points: TrendPoint[];
}
export interface TrendResult {
  from: string;
  to: string;
  channels: TrendSeries[];
}
export interface AlarmHistoryFilter {
  /** ISO timestamps. */
  from: string;
  to: string;
  query?: string;
  state?: string;
  limit?: number;
  offset?: number;
}
/** Whether an alarm was pushed to LINE: sent, failed, or LINE turned off. */
export interface LineNotice {
  status: "sent" | "failed" | "off";
  message: string;
  sentAt: string;
}
export interface ReleaseNotice {
  reason: string;
  username: string;
  displayName: string;
  releasedAt: string;
}
/** LINE pushes and releases of one channel within a time range. */
export interface AlarmNotices {
  lines: LineNotice[];
  releases: ReleaseNotice[];
}
/** One run of consecutive abnormal readings of a channel. */
export interface AlarmHistoryRow {
  id: string;
  name: string;
  unit: string;
  state: "alarm" | "error";
  start: string;
  end: string;
  /** Still abnormal at the channel's latest reading. */
  ongoing: boolean;
  count: number;
  min: number | null;
  max: number | null;
  low: number | null;
  high: number | null;
  reason: string;
  /** A later part of the same alarm; LINE and release are on its first part. */
  continued?: boolean;
  /** The whole alarm is still going on. */
  alarmOngoing?: boolean;
  line?: LineNotice | null;
  release: ReleaseNotice | null;
}
export interface AlarmHistoryResult {
  from: string;
  to: string;
  rows: AlarmHistoryRow[];
  total: number;
  counts: { all: number; alarm: number; error: number };
  limit: number;
  offset: number;
}
/** The channel secret itself never leaves the main process. */
export interface LineSettings {
  enabled: boolean;
  channelId: string;
  recipients: string[];
  hasSecret: boolean;
}
export interface LineSettingsInput {
  enabled: boolean;
  channelId: string;
  recipients: string[];
  /** Blank keeps the saved secret. */
  secret: string;
}
export interface DatabaseStatus {
  connected: boolean;
  checkedAt: string;
  error?: string;
}
export interface CleanupResult {
  canceled: boolean;
  readingsDeleted?: number;
  logsDeleted?: number;
  warning?: string;
}
export interface AccountRole {
  code: string;
  displayName: string;
  description: string;
  isSystem: boolean;
  userCount: number;
  permissions: Array<{ code: string; label: string }>;
}
export interface RoleInput {
  /** Omitted when adding a role. */
  code?: string;
  displayName: string;
  description: string;
  permissions: string[];
}
export interface AlarmReleaseResult {
  releases: Record<string, AlarmRelease>;
  recordCounts?: Record<string, number>;
  latches?: Record<string, AlarmLatch>;
  settings: Record<string, unknown>;
  usage?: Record<string, number>;
}
export interface ApiSnapshot {
  schema_version: number;
  status_version: number;
  st_version: number;
  status: string;
  collected_at: string;
  channel_count: number;
  age_seconds: number;
  stale: boolean;
  channels: SensorChannel[];
}

interface C62DatabaseBridge {
  bootstrap(): Promise<{
    settings: Record<string, unknown>;
    databasePath: string;
  }>;
  status(): Promise<DatabaseStatus>;
  focusEditor?(): Promise<boolean>;
  notify(
    token: string,
    body: string,
    test?: boolean,
  ): Promise<{ sent: boolean; message: string }>;
  saveLineSettings?(
    token: string,
    input: LineSettingsInput,
  ): Promise<Record<string, unknown>>;
  notifyLine?(
    token: string,
    body: string,
    test?: boolean,
    channels?: Array<{ id: string; state: string }>,
  ): Promise<{ sent: boolean; skipped?: boolean; message: string }>;
  currentLineNotifications?(
    token: string,
    ids: string[],
  ): Promise<Record<string, LineNotice | null>>;
  queryAlarmNotices?(
    token: string,
    filter: { ids: string[]; from: string; to: string },
  ): Promise<Record<string, AlarmNotices>>;
  cleanupHistory(token: string): Promise<CleanupResult>;
  login(username: string, password: string): Promise<DatabaseLogin>;
  logout(token: string): Promise<void>;
  saveSetting(
    token: string,
    key: string,
    value: unknown,
  ): Promise<Record<string, unknown>>;
  saveChannelName?(
    token: string,
    channelId: string,
    name: string | null,
  ): Promise<Record<string, string>>;
  saveChannelLimits(
    token: string,
    channelId: string,
    limits: AlarmLimits | null,
  ): Promise<Record<string, AlarmLimits>>;
  releaseAlarm?(
    token: string,
    channelId: string,
    reason: string,
    saveAsOption?: boolean,
  ): Promise<AlarmReleaseResult>;
  saveAlarmLatches?(
    token: string,
    latches: Record<string, string>,
  ): Promise<Record<string, AlarmLatch>>;
  releaseReasonUsage?(token: string): Promise<Record<string, number>>;
  renameReleaseReason?(
    token: string,
    from: string,
    to: string,
  ): Promise<AlarmReleaseResult>;
  exportAlarmReleases?(
    token: string,
    channelId: string,
  ): Promise<{ canceled: boolean; filePath?: string; rowCount?: number }>;
  ingestSnapshot(
    token: string,
    snapshot: unknown,
    source?: string,
  ): Promise<{ batchId: string; channelCount: number }>;
  syncApi(
    token: string,
    persist?: boolean,
  ): Promise<{ snapshot: ApiSnapshot; result: unknown }>;
  latestChannels(token: string): Promise<SensorChannel[]>;
  queryReport(token: string, filter: ReportFilter): Promise<ReportResult>;
  exportReport(
    token: string,
    filter: ReportFilter,
  ): Promise<{ canceled: boolean; filePath?: string; rowCount?: number }>;
  queryAuditLog?(token: string, filter: AuditFilter): Promise<AuditResult>;
  queryTrendHistory?(token: string, filter: TrendFilter): Promise<TrendResult>;
  queryAlarmHistory?(
    token: string,
    filter: AlarmHistoryFilter,
  ): Promise<AlarmHistoryResult>;
  exportAuditLog?(
    token: string,
    filter: AuditFilter,
  ): Promise<{ canceled: boolean; filePath?: string; rowCount?: number }>;
  listUsers(token: string): Promise<LocalAccount[]>;
  saveUser(token: string, user: LocalAccount): Promise<LocalAccount[]>;
  deleteUser(token: string, id: number): Promise<LocalAccount[]>;
  listRoles(token: string): Promise<AccountRole[]>;
  saveRole?(
    token: string,
    role: RoleInput,
  ): Promise<{ code: string; roles: AccountRole[] }>;
  deleteRole?(token: string, code: string): Promise<AccountRole[]>;
}

declare global {
  interface Window {
    c62Db?: C62DatabaseBridge;
  }
}

@Injectable({ providedIn: "root" })
export class DatabaseService {
  get available(): boolean {
    return Boolean(window.c62Db);
  }
  get desktopExpected(): boolean {
    return (
      /Electron\//i.test(navigator.userAgent) ||
      window.location.protocol === "file:"
    );
  }
  focusEditor() {
    return window.c62Db?.focusEditor?.();
  }
  bootstrap() {
    return window.c62Db?.bootstrap();
  }
  status() {
    return window.c62Db?.status();
  }
  saveLineSettings(token: string, input: LineSettingsInput) {
    return window.c62Db?.saveLineSettings?.(token, input);
  }
  notifyLine(
    token: string,
    body: string,
    test = false,
    channels: Array<{ id: string; state: string }> = [],
  ) {
    return window.c62Db?.notifyLine?.(token, body, test, channels);
  }
  async queryAlarmNotices(
    token: string,
    filter: { ids: string[]; from: string; to: string },
  ) {
    return (await window.c62Db?.queryAlarmNotices?.(token, filter)) ?? {};
  }
  /** Older desktop builds lack this; the page then shows no LINE status. */
  async currentLineNotifications(token: string, ids: string[]) {
    return (await window.c62Db?.currentLineNotifications?.(token, ids)) ?? {};
  }
  notify(token: string, body: string, test = false) {
    return window.c62Db?.notify(token, body, test);
  }
  cleanupHistory(token: string) {
    return window.c62Db?.cleanupHistory(token);
  }
  login(username: string, password: string) {
    return window.c62Db?.login(username, password);
  }
  logout(token: string) {
    return window.c62Db?.logout(token);
  }
  saveSetting(token: string, key: string, value: unknown) {
    return window.c62Db?.saveSetting(token, key, value);
  }
  saveChannelName(token: string, channelId: string, name: string | null) {
    return window.c62Db?.saveChannelName?.(token, channelId, name);
  }
  saveChannelLimits(
    token: string,
    channelId: string,
    limits: AlarmLimits | null,
  ) {
    return window.c62Db?.saveChannelLimits(token, channelId, limits);
  }
  releaseAlarm(
    token: string,
    channelId: string,
    reason: string,
    saveAsOption = false,
  ) {
    if (!window.c62Db?.releaseAlarm)
      throw new Error("桌面連線模組版本過舊，請重新啟動桌面程式");
    return window.c62Db.releaseAlarm(token, channelId, reason, saveAsOption);
  }
  saveAlarmLatches(token: string, latches: Record<string, string>) {
    if (!window.c62Db?.saveAlarmLatches)
      throw new Error("桌面連線模組版本過舊，請重新啟動桌面程式");
    return window.c62Db.saveAlarmLatches(token, latches);
  }
  releaseReasonUsage(token: string) {
    return window.c62Db?.releaseReasonUsage?.(token);
  }
  renameReleaseReason(token: string, from: string, to: string) {
    if (!window.c62Db?.renameReleaseReason)
      throw new Error("桌面連線模組版本過舊，請重新啟動桌面程式");
    return window.c62Db.renameReleaseReason(token, from, to);
  }
  exportAlarmReleases(token: string, channelId: string) {
    if (!window.c62Db?.exportAlarmReleases)
      throw new Error("桌面連線模組版本過舊，請重新啟動桌面程式");
    return window.c62Db.exportAlarmReleases(token, channelId);
  }
  ingestSnapshot(token: string, snapshot: unknown, source = "mock") {
    return window.c62Db?.ingestSnapshot(token, snapshot, source);
  }
  syncApi(token: string, persist = true) {
    return window.c62Db?.syncApi(token, persist);
  }
  latestChannels(token: string) {
    return window.c62Db?.latestChannels(token);
  }
  queryReport(token: string, filter: ReportFilter) {
    return window.c62Db?.queryReport(token, filter);
  }
  exportReport(token: string, filter: ReportFilter) {
    return window.c62Db?.exportReport(token, filter);
  }
  queryAlarmHistory(token: string, filter: AlarmHistoryFilter) {
    if (!window.c62Db?.queryAlarmHistory)
      throw new Error("桌面連線模組版本過舊，請重新啟動桌面程式");
    return window.c62Db.queryAlarmHistory(token, filter);
  }
  queryTrendHistory(token: string, filter: TrendFilter) {
    if (!window.c62Db?.queryTrendHistory)
      throw new Error("桌面連線模組版本過舊，請重新啟動桌面程式");
    return window.c62Db.queryTrendHistory(token, filter);
  }
  queryAuditLog(token: string, filter: AuditFilter) {
    if (!window.c62Db?.queryAuditLog)
      throw new Error("桌面連線模組版本過舊，請重新啟動桌面程式");
    return window.c62Db.queryAuditLog(token, filter);
  }
  exportAuditLog(token: string, filter: AuditFilter) {
    if (!window.c62Db?.exportAuditLog)
      throw new Error("桌面連線模組版本過舊，請重新啟動桌面程式");
    return window.c62Db.exportAuditLog(token, filter);
  }
  listUsers(token: string) {
    return window.c62Db?.listUsers(token);
  }
  listRoles(token: string) {
    return window.c62Db?.listRoles(token);
  }
  saveRole(token: string, role: RoleInput) {
    if (!window.c62Db?.saveRole)
      throw new Error("桌面連線模組版本過舊，請重新啟動桌面程式");
    return window.c62Db.saveRole(token, role);
  }
  deleteRole(token: string, code: string) {
    if (!window.c62Db?.deleteRole)
      throw new Error("桌面連線模組版本過舊，請重新啟動桌面程式");
    return window.c62Db.deleteRole(token, code);
  }
  saveUser(token: string, user: LocalAccount) {
    return window.c62Db?.saveUser(token, user);
  }
  deleteUser(token: string, id: number) {
    return window.c62Db?.deleteUser(token, id);
  }
}
