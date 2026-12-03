import { CommonModule } from "@angular/common";
import {
  Component,
  ElementRef,
  OnDestroy,
  OnInit,
  ViewChild,
} from "@angular/core";
import { FormsModule } from "@angular/forms";
import { DomSanitizer } from "@angular/platform-browser";
import { MatIconModule, MatIconRegistry } from "@angular/material/icon";
import {
  AlarmFilter,
  AlarmLimits,
  AlarmLatch,
  AlarmRelease,
  LocalAccount,
  SensorChannel,
  SensorState,
  UserSession,
  ViewKey,
  sensorReason,
  sensorReasonIcon,
  sensorState,
  KNOWN_CHANNEL_TYPES,
  DEFAULT_CHANNEL_TYPE,
  SEED_TYPE_DEFAULT_LIMITS,
  typeDefaultLimits,
  typeUnit,
  channelType,
  channelTypeLabel,
  channelUnit,
  outsideLimits,
} from "./dashboard.model";
import { createMockChannels, MockMode } from "./mock-data";
import { AlarmTracker } from "./alert-state";
import {
  AccountRole,
  DatabaseMenu,
  DatabaseService,
  AlarmHistoryFilter,
  AlarmHistoryResult,
  AlarmHistoryRow,
  LineNotice,
  AlarmNotices,
  ReleaseNotice,
  AuditFilter,
  AuditRow,
  LineSettings,
  TrendPoint,
  TrendResult,
  ReportFilter,
  ReportRow,
} from "./database.service";
import {
  BRAND_IMAGES,
  BRAND_SUBTITLE_MAX_LENGTH,
  BRAND_TITLE_MAX_LENGTH,
  BrandImage,
  BrandImageKey,
  BrandTitles,
  DEFAULT_BRAND_TITLES,
  DEFAULT_LOGO_SIZE,
  DEFAULT_LOGO_STYLE,
  DEFAULT_LOGO_URL,
  IMAGE_FILE_TYPES,
  LOGO_SIZES,
  LOGO_STYLES,
  LogoSize,
  LogoStyle,
  emptyBrandImage,
  isOpaqueImage,
  parseBrandImage,
  parseBrandTitles,
  parseLogoSize,
  parseLogoStyle,
  readBrandImage,
} from "./branding";
import {
  CARD_SIZES,
  DEFAULT_CARD_SIZE,
  CARD_HOVER_SCALES,
  DEFAULT_CARD_HOVER,
  parseCardHover,
  applyCardHover,
  DEFAULT_READING_COLORS,
  parseReadingColors,
  applyReadingColors,
  type ReadingColorKind,
  type ReadingColors,
  applyCardSize,
  parseCardSize,
} from "./card-size";
import {
  DEFAULT_FONT_SIZES,
  FONT_SIZE_AREAS,
  FontSizeArea,
  FontSizes,
  applyFontSizes,
  parseFontSizes,
} from "./font-size";
import {
  MaterialSvgIconDirective,
  registerDashboardMaterialIcons,
} from "./material-icons";

import { MasonryDirective } from "./masonry.directive";
import {
  SELECTABLE_COUNT,
  builtInRoles,
  permissionSummary,
} from "./permissions";
import { RoleManagerComponent } from "./role-manager.component";
import { HelpCenterComponent } from "./help-center.component";
import { HelpTourComponent } from "./help-tour.component";
import {
  HELP_CHAPTERS,
  HELP_CHAPTER_FOR_VIEW,
  HelpChapter,
  HelpTourStep,
} from "./help-content";

interface NavItem {
  key: ViewKey;
  label: string;
  icon: string;
}

type PermissionTab = "accounts" | "roles";
type AuditRange = "today" | "7d" | "30d" | "all";
type TrendRange = "1h" | "6h" | "24h" | "7d";
interface TrendBounds {
  minValue: number;
  maxValue: number;
  minTime: number;
  maxTime: number;
}
/** Newest reading of a line; state is "ok" unless it is marked abnormal. */
interface TrendLatest {
  x: number;
  y: number;
  value: number;
  state: TrendPoint["state"];
}
interface TrendMarker {
  /** Position in the chart's viewBox units. */
  x: number;
  y: number;
  state: "ok" | "alarm" | "error";
  /** Index of the line (and its colour) in the chart. */
  series: number;
  /** Index of the reading within that line's points. */
  point: number;
  channelId: string;
  name: string;
  unit: string;
  time: string;
  value: number | null;
  reason: string;
  low: number | null;
  high: number | null;
  /** Set when the alarm this reading belongs to was released. */
  release: ReleaseNotice | null;
}
/** The small chart in the detail dialog: readings around one marker. */
interface TrendDetailChart {
  path: string;
  point: { x: number; y: number } | null;
  faults: number[];
  low: { y: number; value: number } | null;
  high: { y: number; value: number } | null;
  from: string;
  to: string;
}
/** A run of consecutive abnormal readings of one channel. */
interface TrendEvent {
  id: string;
  name: string;
  unit: string;
  state: "ok" | "alarm" | "error";
  start: string;
  end: string;
  count: number;
  reason: string;
  peak: number | null;
  /** Still abnormal at the latest reading. */
  ongoing: boolean;
  /** A later part of the same alarm (警報 turned 異常 or back, no recovery). */
  continued: boolean;
  /** The whole alarm this part belongs to is still going on. */
  alarmOngoing: boolean;
  /** LINE and release of the whole alarm; also set on its later parts. */
  line: LineNotice | null;
  release: ReleaseNotice | null;
}
/** The alarm range drawn when only one channel is charted. */
interface TrendLimits {
  band: string;
  high: { path: string; y: number; label: string } | null;
  low: { path: string; y: number; label: string } | null;
}
/** A vertical line on the chart where an alarm was released. */
interface TrendReleaseLine {
  x: number;
  series: number;
  channelId: string;
  name: string;
  release: ReleaseNotice;
}
interface TrendCache {
  bounds: TrendBounds;
  limits: TrendLimits | null;
  releases: TrendReleaseLine[];
  lines: Array<{
    path: string;
    markers: TrendMarker[];
    latest: TrendLatest | null;
  }>;
  events: TrendEvent[];
  /** Every abnormal reading of every line, events not filtered. */
  allEvents: TrendEvent[];
  /** Every marker drawn, oldest first; the detail dialog steps through it. */
  markers: TrendMarker[];
  points: TrendPoint[][];
  alarmPoints: number;
  errorPoints: number;
}
type SettingsTab = "theme" | "data" | "database" | "alarm" | "notification";
/** Card ids per column for each settings tab that has been rearranged. */
type CardLayouts = Partial<Record<SettingsTab, string[][]>>;

const RELEASE_REASON_OTHER = "__other__";
const RELEASE_REASON_MAX_LENGTH = 60;

interface PendingLimitChange {
  useDefault: boolean;
  message: string;
}

@Component({
  selector: "app-root",
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    MasonryDirective,
    MatIconModule,
    MaterialSvgIconDirective,
    RoleManagerComponent,
    HelpCenterComponent,
    HelpTourComponent,
  ],
  templateUrl: "./app.component.html",
})
export class AppComponent implements OnInit, OnDestroy {
  readonly Math = Math;
  navItems: NavItem[] = [
    { key: "overview", label: "儀錶板", icon: "speed" },
    { key: "trends", label: "趨勢圖", icon: "trending_up" },
    { key: "channels", label: "報表資料", icon: "table_view" },
    { key: "alarms", label: "警報紀錄", icon: "notifications_active" },
    { key: "permissions", label: "帳號權限", icon: "verified_user" },
    { key: "audit", label: "操作紀錄", icon: "history" },
    { key: "settings", label: "設定", icon: "settings" },
    { key: "help", label: "使用說明", icon: "menu_book" },
  ];
  /** What each menu needs in the browser preview; SQLite decides otherwise. */
  private readonly previewMenus = this.navItems;
  readonly viewPermissions: Partial<Record<ViewKey, string>> = {
    overview: "dashboard.view",
    trends: "trends.view",
    channels: "reports.view",
    alarms: "alarms.view",
    permissions: "users.manage",
    audit: "audit.view",
    settings: "settings.manage",
  };
  readonly viewTitles: Record<ViewKey, string> = {
    overview: "儀錶板",
    trends: "趨勢圖",
    channels: "報表資料",
    alarms: "警報紀錄",
    permissions: "帳號權限",
    audit: "操作紀錄",
    account: "系統測試",
    settings: "系統設定",
    help: "使用說明",
  };
  /** Chapter shown on the 使用說明 page. */
  helpChapter = "start";
  /** Steps of the running guided tour; empty when no tour is running. */
  helpTourSteps: HelpTourStep[] = [];
  helpTourTitle = "";
  /** Sensor dialog opened by the tour, closed again when the tour moves on. */
  private helpTourSensor = false;
  /**
   * Where the tour started, so ending it returns there: the manual chapter,
   * or the page (and its tab) whose「？」button started it.
   */
  private helpTourReturn:
    | { kind: "manual"; chapter: string; scroll: number }
    | {
        kind: "page";
        view: ViewKey;
        settingsTab: SettingsTab;
        permissionTab: PermissionTab;
        scroll: number;
      }
    | null = null;
  readonly pageSizes = [25, 50, 100];
  readonly pointOptions = [30, 60, 120, 300, 500];
  readonly seriesColors = [
    "#2364aa",
    "#f28e2b",
    "#16856b",
    "#c53b4b",
    "#7a5dc7",
    "#9a604e",
    "#087e8b",
    "#c77d10",
  ];

  session: UserSession | null = null;
  appSettings: Record<string, unknown> = {};
  databasePath = "瀏覽器開發模式（Electron 啟動後使用 SQLite）";
  get databaseFileName(): string {
    return this.databasePath.split(/[\\/]/).pop() ?? this.databasePath;
  }
  databaseState: "checking" | "connected" | "disconnected" | "browser" =
    "checking";
  databaseError = "";
  databaseCheckedAt = "";
  databaseChecking = false;
  databaseCleaning = false;
  databaseCleanupMessage = "";
  databaseCleanupFailed = false;
  private databaseTimer?: number;
  syncError = "";
  apiStatus = "unknown";
  apiStale = false;
  get snapshotReminderEnabled(): boolean {
    return this.appSettings["notifications.snapshot_stale_enabled"] === true;
  }
  apiAgeSeconds = 0;
  apiCollectedAt = "";
  reportMessage = "";
  settingsMessage = "";
  readonly settingsTabs: ReadonlyArray<{
    key: SettingsTab;
    label: string;
    icon: string;
  }> = [
    { key: "theme", label: "主題設定", icon: "palette" },
    { key: "data", label: "資料設定", icon: "dns" },
    { key: "database", label: "資料庫維護", icon: "storage" },
    { key: "alarm", label: "警報設定", icon: "warning" },
    { key: "notification", label: "通知設定", icon: "notifications_active" },
  ];
  settingsTab: SettingsTab = "theme";
  readonly permissionTabs: ReadonlyArray<{
    key: PermissionTab;
    label: string;
    icon: string;
  }> = [
    { key: "accounts", label: "帳號", icon: "group" },
    { key: "roles", label: "角色", icon: "badge" },
  ];
  permissionTab: PermissionTab = "accounts";
  readonly alarmTabs: ReadonlyArray<{ key: AlarmFilter; label: string }> = [
    { key: "all", label: "全部" },
    { key: "alarm", label: "警報" },
    { key: "error", label: "異常" },
  ];
  cardLayouts: CardLayouts = {};
  private cardLayoutSaves = 0;
  username = localStorage.getItem("edge-angular-last-username") ?? "";
  password = "";
  loginError = "";
  view: ViewKey = "overview";
  collapsed = localStorage.getItem("edge-angular-sidebar-collapsed") === "1";
  mobileOpen = false;
  showDashboardStatus =
    localStorage.getItem("edge-angular-show-status") !== "0";
  readonly cardSizes = CARD_SIZES;
  readonly defaultCardSize = DEFAULT_CARD_SIZE;
  cardSize = DEFAULT_CARD_SIZE;
  readonly cardHoverScales = CARD_HOVER_SCALES;
  readonly defaultCardHover = DEFAULT_CARD_HOVER;
  cardHover = DEFAULT_CARD_HOVER;
  readingColors: ReadingColors = { ...DEFAULT_READING_COLORS };
  /** Chromium's screen eyedropper; missing in other browsers. */
  readonly eyeDropperAvailable =
    typeof window !== "undefined" && "EyeDropper" in window;
  cardSizeSaving = false;
  cardSizeMessage = "";
  cardSizeFailed = false;
  readonly fontSizeAreas = FONT_SIZE_AREAS;
  fontSizes: FontSizes = { ...DEFAULT_FONT_SIZES };
  fontSizeSaving = false;
  fontSizeMessage = "";
  fontSizeFailed = false;
  readonly brandTitleMaxLength = BRAND_TITLE_MAX_LENGTH;
  readonly brandSubtitleMaxLength = BRAND_SUBTITLE_MAX_LENGTH;
  readonly imageFileTypes = IMAGE_FILE_TYPES.join(",");
  brandTitles: BrandTitles = { ...DEFAULT_BRAND_TITLES };
  brandTitlesDraft: BrandTitles = { ...DEFAULT_BRAND_TITLES };
  brandTitlesSaving = false;
  brandTitlesMessage = "";
  brandTitlesFailed = false;
  readonly brandImages: Record<BrandImageKey, BrandImage> = {
    logo: emptyBrandImage(),
    sidebar: emptyBrandImage(),
    background: emptyBrandImage(),
  };
  readonly logoStyles = LOGO_STYLES;
  logoStyle: LogoStyle = DEFAULT_LOGO_STYLE;
  readonly logoSizes = LOGO_SIZES;
  logoSize: LogoSize = DEFAULT_LOGO_SIZE;
  get sidebarLogoIsDefault(): boolean {
    return (
      !this.brandImages.sidebar.url &&
      this.logoStyle === DEFAULT_LOGO_STYLE &&
      this.logoSize === DEFAULT_LOGO_SIZE
    );
  }
  get sidebarLogoUrl(): string {
    return this.brandImages.sidebar.url || this.logoUrl;
  }
  get logoUrl(): string {
    return this.brandImages.logo.url || DEFAULT_LOGO_URL;
  }
  /** Null keeps the built-in image from dashboard.css. */
  loginBackground: string | null = null;
  clock = new Date();
  channels = createMockChannels();
  lastUpdated = new Date();
  /** Automatic refresh runs every 60 seconds; the dashboard counts down. */
  readonly refreshOptions = [60];
  readonly statsWindowOptions = [
    { minutes: 1, label: "每1分鐘 (平均值)" },
    { minutes: 5, label: "每5分鐘 (平均值)" },
    { minutes: 15, label: "每15分鐘 (平均值)" },
    { minutes: 60, label: "每小時 (平均值)" },
  ];

  /** Prefix for card MIN/AVG/MAX labels, e.g. "15分鐘" or "1小時". */
  /** Hover text explaining which readings Min / Avg / Max cover. */
  statsWindowHint(channel: SensorChannel): string {
    return `資料區間：最近 ${this.statsWindowLabel}（${channel.count} 筆讀值）的 Min／Avg／Max`;
  }
  get statsWindowLabel(): string {
    const minutes = Number(this.appSettings["report.stats_window_minutes"]);
    if (minutes === 60) return "1小時";
    return this.statsWindowOptions.some((option) => option.minutes === minutes)
      ? `${minutes}分鐘`
      : "15分鐘";
  }
  pollIntervalMs = 60000;
  soundEnabled = true;
  soundIntervalSeconds = 3;
  pendingSoundIntervalSeconds = 3;
  soundMessage = "";
  private alarmSnapshotReady = false;
  private alarmSoundTimer?: number;
  private alarmSoundTimerMs = 0;
  private audioGeneration = 0;
  private soundStarting = false;
  private readonly activeAlarmOscillators = new Set<OscillatorNode>();
  notificationsEnabled = true;
  alertSettingsSaving = false;
  alertMessage = "";
  lineSettings: LineSettings = {
    enabled: false,
    channelId: "",
    recipients: [],
    hasSecret: false,
  };
  lineDraft = { channelId: "", recipients: "", secret: "" };
  lineSaving = false;
  lineMessage = "";
  lineFailed = false;
  private readonly alarmTracker = new AlarmTracker();
  private alertAudio?: AudioContext;
  private refreshing = false;
  /** When the countdown reaches zero; restarts after every refresh. */
  nextRefreshAt = this.alignedRefreshAt(Date.now(), Date.now());
  private clockTimer = window.setInterval(() => {
    this.clock = new Date();
    if (!this.refreshing && this.clock.getTime() >= this.nextRefreshAt)
      void this.refreshData();
  }, 1000);

  overviewFilter: "all" | SensorState = "all";
  /** "all" or an API v1 channel type such as "temperature". */
  overviewType = "all";
  overviewQuery = "";
  overviewPage = 0;
  displayMode: "compact" | "detailed" | "fullscreen" = "compact";
  refreshDialogOpen = false;
  selectedSensor: SensorChannel | null = null;
  editLow: number | null = 0;
  editHigh: number | null = 0;
  channelLimits: Record<string, AlarmLimits> = {};
  /** Names given in the app, by channel id. */
  channelNames: Record<string, string> = {};
  renamingSensor = false;
  sensorNameDraft = "";
  sensorNameSaving = false;
  readonly sensorNameMaxLength = 40;
  @ViewChild("sensorNameInput")
  private sensorNameInput?: ElementRef<HTMLInputElement>;
  /** Type whose default limits the settings card is editing. */
  defaultLimitsType = "temperature";
  defaultLow: number | null = 2;
  defaultHigh: number | null = 8;
  limitsSaving = false;
  defaultLimitsMessage = "";
  defaultLimitsFailed = false;
  modalFailed = false;
  @ViewChild("sensorLowInput")
  private sensorLowInput?: ElementRef<HTMLInputElement>;
  @ViewChild("trendDetailDialog")
  private trendDetailDialog?: ElementRef<HTMLElement>;
  modalMessage = "";
  pendingLimitChange: PendingLimitChange | null = null;
  readonly releaseReasonOther = RELEASE_REASON_OTHER;
  readonly releaseReasonMaxLength = RELEASE_REASON_MAX_LENGTH;
  alarmReleases: Record<string, AlarmRelease> = {};
  /** Alarms cleared only by a limit edit; they stay until released. */
  alarmLatches: Record<string, AlarmLatch> = {};
  /** Release records per channel; drives the modal's download button. */
  alarmRecordCounts: Record<string, number> = {};
  /** Browser-preview only: release history kept in memory for export. */
  private localReleaseHistory: Record<
    string,
    Array<AlarmRelease & { alarmReason: string }>
  > = {};
  releaseTarget: SensorChannel | null = null;
  /** Release refused: the reading is still outside the saved limits. */
  releaseBlocked: SensorChannel | null = null;
  releaseChoice = RELEASE_REASON_OTHER;
  releaseCustomReason = "";
  releaseSaveAsOption = false;
  releaseSaving = false;
  releaseError = "";
  newReleaseReason = "";
  releaseReasonsSaving = false;
  releaseReasonsMessage = "";
  releaseReasonsFailed = false;
  releaseReasonUsage: Record<string, number> = {};
  renamingReleaseReason: string | null = null;
  renameReleaseReasonText = "";

  alarmFilter: AlarmFilter = "all";
  channelQuery = "";
  channelStatus: "all" | SensorState = "all";
  channelDateFrom = "";
  channelDateTo = "";
  channelPage = 1;
  channelPageSize = 25;
  reportRows: SensorChannel[] = [];
  reportTotal = 0;
  trendQuery = "";
  trendStatus: "all" | SensorState = "all";
  trendPointLimit = 120;
  selectedTrendIds = this.channels.slice(0, 4).map((channel) => channel.id);
  testMessage = "";
  permissionMessage = "";
  permissionFailed = false;
  accountDraft: LocalAccount | null = null;
  accountRoles: AccountRole[] = builtInRoles();
  accountEditorError = "";
  accountEditorLoading = false;
  accountSaving = false;
  private accountEditorElement?: HTMLDialogElement;
  accounts: LocalAccount[] = this.loadAccounts();

  constructor(
    private readonly db: DatabaseService,
    iconRegistry: MatIconRegistry,
    sanitizer: DomSanitizer,
  ) {
    registerDashboardMaterialIcons(iconRegistry, sanitizer);
  }

  async ngOnInit(): Promise<void> {
    this.applyDatabaseSettings();
    this.databaseTimer = window.setInterval(
      () => void this.checkDatabaseConnection(),
      10000,
    );
    void this.checkDatabaseConnection();
    try {
      const bootstrap = await this.db.bootstrap();
      if (bootstrap) {
        this.appSettings = bootstrap.settings;
        this.databasePath = bootstrap.databasePath;
        this.applyDatabaseSettings();
      }
    } catch (error) {
      this.databasePath = "資料庫資訊讀取失敗，請重新啟動桌面程式";
      this.databaseError =
        error instanceof Error ? error.message : "資料庫初始化失敗";
    }
  }

  ngOnDestroy(): void {
    this.stopAlarmSound();
    window.clearInterval(this.clockTimer);
    window.clearInterval(this.databaseTimer);
    if (this.alertAudio) void this.alertAudio.close().catch(() => {});
  }

  async login(): Promise<void> {
    if (this.db.desktopExpected && !this.db.available) {
      this.loginError =
        "桌面資料庫連線模組未載入，無法登入。請完整關閉所有 EdgeBox 視窗，重新建置並啟動桌面版。";
      return;
    }
    this.alarmSnapshotReady = false;
    this.stopAlarmSound();
    this.alarmTracker.reset();
    if (this.soundEnabled) void this.prepareAlertAudio().catch(() => {});
    if (this.db.available) {
      try {
        const result = await this.db.login(this.username, this.password);
        if (!result) throw new Error("SQLite Bridge 尚未就緒");
        this.session = result.session;
        this.navItems = result.menus
          .filter((menu) => menu.key !== "account")
          .map((menu: DatabaseMenu) => ({
            key: menu.key,
            label: menu.label,
            icon: menu.icon,
          }));
        this.appSettings = result.settings;
        this.channelLimits = result.channelLimits ?? {};
        this.channelNames = result.channelNames ?? {};
        this.alarmReleases = result.alarmReleases ?? {};
        this.alarmRecordCounts = result.alarmRecordCounts ?? {};
        this.alarmLatches = result.alarmLatches ?? {};
        this.applyDatabaseSettings();
        this.view = String(
          this.appSettings["ui.default_view"] ?? "overview",
        ) as ViewKey;
        if (this.view === "account") this.view = "settings";
        this.showPermittedView();
        this.loginError = "";
        localStorage.setItem(
          "edge-angular-last-username",
          result.session.username,
        );
        this.password = "";
        await this.refreshData();
        void this.loadReleaseReasonUsage();
        await this.loadDatabaseUsers();
        return;
      } catch (error) {
        this.loginError = error instanceof Error ? error.message : "登入失敗";
        return;
      }
    }
    const users: Record<
      string,
      { password: string; displayName: string; roleCode: string }
    > = {
      admin: {
        password: "SGS@1234",
        displayName: "系統管理員",
        roleCode: "administrator",
      },
      operator1: {
        password: "1234",
        displayName: "操作員 1",
        roleCode: "operator",
      },
      guest: { password: "", displayName: "訪客", roleCode: "guest" },
    };
    const account = users[this.username.trim().toLowerCase()];
    if (!account || account.password !== this.password) {
      this.loginError = "帳號或密碼錯誤";
      this.recordPreviewAudit(
        "登入",
        "登入失敗",
        "",
        "帳號或密碼錯誤",
        "failure",
        this.username.trim().toLowerCase(),
      );
      return;
    }
    const role = this.accountRoles.find(
      (item) => item.code === account.roleCode,
    );
    this.loginError = "";
    localStorage.setItem(
      "edge-angular-last-username",
      this.username.trim().toLowerCase(),
    );
    this.session = {
      token: "browser-demo",
      username: this.username.trim().toLowerCase(),
      displayName: account.displayName,
      role: role?.displayName ?? account.roleCode,
      roleCode: account.roleCode,
      permissions: role?.permissions.map((item) => item.code) ?? [],
    };
    this.navItems = this.previewMenus.filter(({ key }) => this.canView(key));
    this.recordPreviewAudit("登入", "登入", "", `角色：${this.session.role}`);
    this.showPermittedView();
    this.password = "";
    await this.refreshData();
  }

  logout(): void {
    this.helpTourSteps = [];
    this.helpTourReturn = null;
    if (this.helpTourSensor) this.selectedSensor = null;
    this.helpTourSensor = false;
    if (this.session && this.db.available)
      void this.db.logout(this.session.token);
    else if (this.session) this.recordPreviewAudit("登入", "登出");
    this.session = null;
    this.auditRows = [];
    this.auditTotal = 0;
    this.alarmReleases = {};
    this.alarmRecordCounts = {};
    this.alarmLatches = {};
    this.localReleaseHistory = {};
    this.releaseTarget = null;
    this.releaseBlocked = null;
    this.alarmSnapshotReady = false;
    this.stopAlarmSound();
    this.alarmTracker.reset();
    this.view = "overview";
  }
  can(code: string): boolean {
    return Boolean(this.session?.permissions.includes(code));
  }
  canView(view: ViewKey): boolean {
    // The manual is open to every signed-in account.
    if (view === "help") return Boolean(this.session);
    const code = this.viewPermissions[view];
    return Boolean(code && this.can(code));
  }
  get visibleSettingsTabs() {
    return this.settingsTabs.filter(({ key }) => this.can(`settings.${key}`));
  }
  get visiblePermissionTabs() {
    return this.permissionTabs.filter(({ key }) => this.can(`users.${key}`));
  }
  get visibleAlarmTabs() {
    return this.alarmTabs.filter(({ key }) => this.can(`alarms.tab.${key}`));
  }
  /** Falls back to the first menu, and the first tab of each, that is allowed. */
  private showPermittedView(): void {
    if (!this.navItems.some((item) => item.key === this.view))
      this.view = this.navItems[0]?.key ?? "overview";
    const pick = <T>(tabs: Array<{ key: T }>, current: T): T =>
      tabs.length && !tabs.some((tab) => tab.key === current)
        ? tabs[0].key
        : current;
    this.settingsTab = pick(this.visibleSettingsTabs, this.settingsTab);
    this.permissionTab = pick(this.visiblePermissionTabs, this.permissionTab);
    this.alarmFilter = pick(this.visibleAlarmTabs, this.alarmFilter);
  }
  navigate(view: ViewKey): void {
    this.mobileOpen = false;
    if (!this.canView(view)) return;
    this.view = view;
    this.showPermittedView();
    if (view === "channels") void this.runReportQuery();
    if (view === "audit") void this.runAuditQuery();
    if (view === "trends") {
      this.ensureTrendSelection();
      void this.refreshTrendNotices();
    }
    if (view === "permissions") this.selectPermissionTab(this.permissionTab);
    if (view === "settings") {
      void this.checkDatabaseConnection();
      void this.loadReleaseReasonUsage();
    }
  }
  /** Opens the manual at the chapter for `from` (the current page by default). */
  openHelp(from: ViewKey = this.view): void {
    this.helpChapter = HELP_CHAPTER_FOR_VIEW[from] ?? "start";
    this.navigate("help");
  }
  /**
   * The「？」button: guides through the current page in place. Falls back to
   * the manual chapter when this account has no tour steps on the page.
   */
  startPageTour(): void {
    const id = HELP_CHAPTER_FOR_VIEW[this.view] ?? "start";
    const chapter = HELP_CHAPTERS.find((item) => item.id === id);
    if (!chapter || !this.startHelpTour(chapter, false)) this.openHelp();
  }
  get helpViews(): ViewKey[] {
    return this.navItems.map((item) => item.key);
  }
  get helpNoAccess(): boolean {
    return !this.navItems.some((item) => item.key !== "help");
  }
  /** Returns false when the account can see none of the chapter's steps. */
  startHelpTour(chapter: HelpChapter, fromManual = true): boolean {
    const steps = (chapter.tour ?? []).filter(
      (step) =>
        (!step.permission || this.can(step.permission)) &&
        (!step.view || this.canView(step.view)),
    );
    if (!steps.length) return false;
    this.helpTourTitle = `${chapter.title}導覽`;
    this.helpTourReturn = fromManual
      ? { kind: "manual", chapter: chapter.id, scroll: window.scrollY }
      : {
          kind: "page",
          view: this.view,
          settingsTab: this.settingsTab,
          permissionTab: this.permissionTab,
          scroll: window.scrollY,
        };
    this.helpTourSteps = steps;
    return true;
  }
  /** Shows the page, tab or dialog a tour step points at. */
  prepareHelpStep(step: HelpTourStep): void {
    if (this.helpTourSensor && !step.openSensor) {
      this.selectedSensor = null;
      this.helpTourSensor = false;
    }
    if (step.view && this.view !== step.view) this.navigate(step.view);
    if (step.settingsTab) this.selectSettingsTab(step.settingsTab);
    if (step.permissionTab && this.permissionTab !== step.permissionTab)
      this.selectPermissionTab(step.permissionTab);
    if (step.openSensor && !this.selectedSensor) {
      const channel =
        this.channels.find((item) => this.state(item) === "alarm") ??
        this.channels[0];
      if (channel) {
        this.openSensor(channel);
        this.helpTourSensor = Boolean(this.selectedSensor);
      }
    }
  }
  /** Closes the tour and goes back to the chapter or page it started from. */
  endHelpTour(): void {
    this.helpTourSteps = [];
    if (this.helpTourSensor) this.selectedSensor = null;
    this.helpTourSensor = false;
    const back = this.helpTourReturn;
    this.helpTourReturn = null;
    if (!back || !this.session) return;
    if (back.kind === "manual") {
      this.helpChapter = back.chapter;
      if (this.view !== "help") this.navigate("help");
    } else {
      if (this.view !== back.view) this.navigate(back.view);
      this.selectSettingsTab(back.settingsTab);
      if (this.permissionTab !== back.permissionTab)
        this.selectPermissionTab(back.permissionTab);
    }
    // Wait for the page to render before restoring the scroll position.
    setTimeout(() => window.scrollTo({ top: back.scroll }));
  }
  selectPermissionTab(tab: PermissionTab): void {
    this.permissionTab = tab;
    this.permissionMessage = "";
    void this.loadDatabaseUsers().catch(() => {
      /* The lists loaded earlier stay on screen. */
    });
  }
  selectSettingsTab(tab: SettingsTab): void {
    if (this.settingsTab === tab) return;
    this.settingsTab = tab;
    // These report the last action on the tab being left.
    this.settingsMessage = "";
    this.testMessage = "";
    this.fontSizeMessage = "";
    this.cardSizeMessage = "";
    this.lineMessage = "";
    this.brandTitlesMessage = "";
    this.brandImages.logo.message = "";
    this.brandImages.sidebar.message = "";
    this.brandImages.background.message = "";
    this.defaultLimitsMessage = "";
    this.releaseReasonsMessage = "";
  }
  resetCardLayout(tab: SettingsTab): Promise<void> {
    return this.saveCardLayout(tab, undefined);
  }
  async saveCardLayout(
    tab: SettingsTab,
    columns: string[][] | undefined,
  ): Promise<void> {
    const layouts = { ...this.cardLayouts };
    const shown = new Set(columns?.flat());
    // Cards this role cannot see keep the column they were in.
    if (columns)
      layouts[tab] = columns.map((ids, index) => [
        ...ids,
        ...(this.cardLayouts[tab]?.[index] ?? []).filter(
          (id) => !shown.has(id),
        ),
      ]);
    else delete layouts[tab];
    this.cardLayouts = layouts;
    this.cardLayoutSaves++;
    const saved = await this.saveDatabaseSetting("ui.card_layouts", layouts);
    this.cardLayoutSaves--;
    if (saved) {
      // The cards already show the result; a banner would push them down.
      this.settingsMessage = "";
    } else this.settingsMessage ||= "卡片排列儲存失敗";
    this.applyCardLayouts();
  }
  private applyCardLayouts(): void {
    // Replies to earlier moves must not undo the ones still being saved.
    if (this.cardLayoutSaves) return;
    const stored = this.appSettings["ui.card_layouts"];
    const layouts: CardLayouts = {};
    for (const { key } of this.settingsTabs) {
      const columns = (stored as CardLayouts | null | undefined)?.[key];
      if (
        Array.isArray(columns) &&
        columns.every(
          (ids) =>
            Array.isArray(ids) && ids.every((id) => typeof id === "string"),
        )
      )
        layouts[key] = columns;
    }
    this.cardLayouts = layouts;
  }
  onSettingsTabKeydown(event: KeyboardEvent): void {
    const key = this.nextTab(event, this.visibleSettingsTabs, this.settingsTab);
    if (!key) return;
    this.selectSettingsTab(key);
    document.getElementById(`settings-tab-${key}`)?.focus();
  }
  onPermissionTabKeydown(event: KeyboardEvent): void {
    const key = this.nextTab(
      event,
      this.visiblePermissionTabs,
      this.permissionTab,
    );
    if (!key) return;
    this.selectPermissionTab(key);
    document.getElementById(`permission-tab-${key}`)?.focus();
  }
  private nextTab<T>(
    event: KeyboardEvent,
    tabs: ReadonlyArray<{ key: T }>,
    selected: T,
  ): T | undefined {
    const count = tabs.length;
    const current = tabs.findIndex((tab) => tab.key === selected);
    let next: number;
    if (event.key === "ArrowRight") next = (current + 1) % count;
    else if (event.key === "ArrowLeft") next = (current - 1 + count) % count;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = count - 1;
    else return undefined;
    event.preventDefault();
    return tabs[next]?.key;
  }
  /** Keeps background failures visible when their card is on another tab. */
  settingsTabIssue(tab: SettingsTab): string {
    if (tab === "database" && this.databaseState === "disconnected")
      return "資料庫連線異常";
    if (tab === "alarm") return this.soundMessage;
    if (tab === "notification") return this.alertMessage;
    return "";
  }
  toggleSidebar(): void {
    this.collapsed = !this.collapsed;
    localStorage.setItem(
      "edge-angular-sidebar-collapsed",
      this.collapsed ? "1" : "0",
    );
  }
  toggleDashboardStatus(): void {
    localStorage.setItem(
      "edge-angular-show-status",
      this.showDashboardStatus ? "1" : "0",
    );
  }

  async refreshData(persist = true): Promise<void> {
    if (this.databaseCleaning || this.refreshing) return;
    this.refreshing = true;
    const sessionToken = this.session?.token;
    const previous = new Map(
      this.channels.map((channel) => [channel.id, channel.history]),
    );
    try {
      if (
        this.session &&
        this.db.available &&
        this.isLiveMode
      ) {
        const synced = await this.db.syncApi(this.session.token, persist);
        if (synced) {
          this.channels = synced.snapshot.channels;
          this.apiStatus = synced.snapshot.status;
          this.apiStale = synced.snapshot.stale;
          this.apiAgeSeconds = synced.snapshot.age_seconds;
          this.apiCollectedAt = synced.snapshot.collected_at;
        }
      } else {
        const mockMode: MockMode =
          this.appSettings["data.mode"] === "mock-multi"
            ? "mock-multi"
            : "mock";
        // Each refresh adds its reading, so the trend keeps up to 500 points
        // like the desktop app does (the 保留點數 choice needs them).
        this.channels = createMockChannels(200, mockMode).map((channel) => {
          const kept = previous.get(channel.id);
          if (!kept) return channel;
          return {
            ...channel,
            history:
              channel.pv == null
                ? kept
                : [...kept, { time: channel.time, value: channel.pv }].slice(
                    -500,
                  ),
          };
        });
        if (this.session && this.db.available && persist) {
          await this.db.ingestSnapshot(
            this.session.token,
            { time: new Date().toISOString(), channels: this.channels },
            mockMode,
          );
        }
      }
      if (sessionToken !== this.session?.token) return;
      this.refreshLimitDisplay();
      this.syncError = "";
      this.alarmSnapshotReady = Boolean(this.session);
      this.syncAlarmSound();
      this.announceNewAlarms();
      void this.refreshTrendNotices();
    } catch (error) {
      if (sessionToken !== this.session?.token) return;
      this.syncError = error instanceof Error ? error.message : "資料同步失敗";
      this.alarmSnapshotReady = Boolean(this.session);
      this.syncAlarmSound();
      if (this.session && this.alarmTracker.fail())
        void this.emitAlarm("資料同步失敗，請檢查設備 API、網路及資料庫連線。");
    } finally {
      this.refreshing = false;
      // Counted from the end of a refresh, so a slow API never piles up calls.
      const now = Date.now();
      this.nextRefreshAt = this.alignedRefreshAt(
        now,
        this.clock?.getTime() ?? now,
      );
    }
    this.lastUpdated = new Date();
    if (this.selectedSensor)
      this.selectedSensor =
        this.channels.find((item) => item.id === this.selectedSensor?.id) ??
        null;
  }

  private announceNewAlarms(): void {
    if (!this.session) return;
    const changed = this.alarmTracker.collect(this.channels, (channel) =>
      this.state(channel),
    );
    if (!changed.length) return;
    const summary = changed
      .slice(0, 5)
      .map(
        (channel) => `CH${channel.id} ${this.statusLabel(this.state(channel))}`,
      )
      .join("、");
    void this.emitAlarm(
      `偵測到 ${changed.length} 點新異常：${summary}${changed.length > 5 ? "…" : ""}`,
      changed.map((channel) => ({ id: channel.id, state: this.state(channel) })),
    );
  }
  /** Both live modes read a device API; browser preview falls back to mock. */
  get isLiveMode(): boolean {
    return ["live", "live-multi"].includes(String(this.appSettings["data.mode"]));
  }
  apiV1Draft = { username: "", password: "" };
  get apiV1HasPassword(): boolean {
    return Boolean(
      (this.appSettings["api.v1_credentials"] as { hasPassword?: boolean })
        ?.hasPassword,
    );
  }
  async saveApiV1Credentials(): Promise<void> {
    const saved = await this.saveDatabaseSetting("api.v1_credentials", {
      username: this.apiV1Draft.username.trim(),
      password: this.apiV1Draft.password,
    });
    if (saved) this.apiV1Draft.password = "";
  }
  private applyDatabaseSettings(): void {
    const credentials = this.appSettings["api.v1_credentials"] as
      | { username?: string }
      | undefined;
    this.apiV1Draft = {
      username: String(credentials?.username ?? ""),
      password: this.apiV1Draft.password,
    };
    this.loadDefaultLimitsDraft();
    this.refreshLimitDisplay();
    const interval = Number(this.appSettings["api.poll_interval_ms"] ?? 60000);
    this.pollIntervalMs = this.refreshOptions.includes(interval / 1000)
      ? interval
      : 60000;
    this.appSettings["api.poll_interval_ms"] = this.pollIntervalMs;
    this.soundEnabled = this.appSettings["alarms.sound_enabled"] !== false;
    const soundInterval = Number(
      this.appSettings["alarms.sound_interval_seconds"] ?? 3,
    );
    this.soundIntervalSeconds =
      Number.isInteger(soundInterval) &&
      soundInterval >= 1 &&
      soundInterval <= 300
        ? soundInterval
        : 3;
    this.pendingSoundIntervalSeconds = this.soundIntervalSeconds;
    this.notificationsEnabled =
      this.appSettings["notifications.enabled"] !== false;
    this.applyLineSettings();
    this.showDashboardStatus =
      this.appSettings["dashboard.show_status"] !== false;
    this.fontSizes = parseFontSizes(this.appSettings["ui.font_sizes"]);
    applyFontSizes(this.fontSizes);
    this.cardSize = parseCardSize(this.appSettings["ui.card_size"]);
    applyCardSize(this.cardSize);
    this.cardHover = parseCardHover(this.appSettings["ui.card_hover"]);
    applyCardHover(this.cardHover);
    this.readingColors = parseReadingColors(
      this.appSettings["ui.reading_colors"],
    );
    applyReadingColors(this.readingColors);
    for (const key of ["logo", "sidebar", "background"] as const)
      this.brandImages[key].url = parseBrandImage(
        key,
        this.appSettings[BRAND_IMAGES[key].setting],
      );
    this.logoStyle = parseLogoStyle(this.appSettings["ui.logo_style"]);
    this.logoSize = parseLogoSize(this.appSettings["ui.logo_size"]);
    this.applyCardLayouts();
    const background = this.brandImages.background.url;
    this.loginBackground = background
      ? `linear-gradient(rgba(5,18,31,.4),rgba(5,18,31,.58)),url("${background}")`
      : null;
    const titles = parseBrandTitles(this.appSettings["ui.titles"]);
    // Saving another setting must not discard titles still being typed.
    if (
      titles.title !== this.brandTitles.title ||
      titles.subtitle !== this.brandTitles.subtitle
    )
      this.brandTitlesDraft = { ...titles };
    this.brandTitles = titles;
    document.title = titles.title;
    this.syncAlarmSound();
  }

  /** Dashboard channels of the selected type; the summary cards count these. */
  get typedChannels(): SensorChannel[] {
    return this.overviewType === "all"
      ? this.channels
      : this.channels.filter(
          (channel) => channelType(channel) === this.overviewType,
        );
  }
  get alarmCount(): number {
    return this.channels.filter((channel) => this.state(channel) === "alarm")
      .length;
  }
  get errorCount(): number {
    return this.channels.filter((channel) => this.state(channel) === "error")
      .length;
  }
  /** Summary-card count for the selected type; the header keeps all types. */
  typedCount(state: SensorState): number {
    return this.typedChannels.filter((channel) => this.state(channel) === state)
      .length;
  }
  /** Types seen in the current data, in first-seen order, with their units. */
  get channelTypeOptions(): { type: string; label: string }[] {
    const seen = new Map<string, Set<string>>();
    for (const channel of this.channels) {
      const type = channelType(channel);
      if (!seen.has(type)) seen.set(type, new Set());
      const unit = channelUnit(channel);
      if (unit) seen.get(type)!.add(unit);
    }
    return [...seen].map(([type, units]) => ({
      type,
      label: units.size
        ? `${channelTypeLabel(type)}（${[...units].join("、")}）`
        : channelTypeLabel(type),
    }));
  }
  unit(channel: SensorChannel): string {
    return channelUnit(channel);
  }
  selectOverviewType(type: string): void {
    this.overviewType = type;
    this.overviewPage = 0;
  }
  state(channel: SensorChannel): SensorState {
    return sensorState(channel);
  }
  reason(channel: SensorChannel): string | null {
    return sensorReason(channel);
  }
  reasonIcon(channel: SensorChannel): string {
    return sensorReasonIcon(channel);
  }
  statusLabel(state: SensorState): string {
    return { ok: "正常", alarm: "警報", error: "異常" }[state];
  }
  apiStatusLabel(status: string): string {
    return (
      (
        {
          disconnected: "未連線",
          connecting: "正在連線",
          connected: "已連線",
          reconnecting: "正在重新連線",
          no_com_port: "無可用 USB COM 埠",
          com_busy: "COM 被占用或拒絕存取",
          rtu_no_response: "USB 已開啟，但 RTU 無回應",
          io_error: "I/O 錯誤，將自動重連",
          connection_failed: "USB／COM 連線失敗",
          unknown: "狀態不明",
        } as Record<string, string>
      )[status] ?? `狀態不明 (${status})`
    );
  }
  formatValue(value: number | null): string {
    return value === null || !Number.isFinite(value) ? "--" : value.toFixed(1);
  }
  formatTime(value: string | Date): string {
    return new Date(value).toLocaleTimeString("zh-TW", { hour12: false });
  }
  formatRelativeTime(value: string | Date): string {
    const timestamp = new Date(value).getTime();
    if (!Number.isFinite(timestamp)) return this.formatTime(value);
    const seconds = Math.max(
      0,
      Math.floor((this.clock.getTime() - timestamp) / 1000),
    );
    return seconds <= 3 ? "剛剛" : `${seconds} 秒前`;
  }
  formatDateTime(value: string | Date): string {
    return new Date(value).toLocaleString("zh-TW", { hour12: false });
  }

  get filteredOverview(): SensorChannel[] {
    const text = this.overviewQuery.trim().toLocaleLowerCase("zh-TW");
    return this.typedChannels.filter(
      (channel) =>
        (!text ||
          `CH${channel.id} ${channel.name}`
            .toLocaleLowerCase("zh-TW")
            .includes(text)) &&
        (this.overviewFilter === "all" ||
          this.state(channel) === this.overviewFilter),
    );
  }
  get overviewPages(): number[] {
    return Array.from(
      { length: Math.max(1, Math.ceil(this.filteredOverview.length / 50)) },
      (_, index) => index,
    );
  }
  get visibleSensors(): SensorChannel[] {
    return this.filteredOverview.slice(
      this.overviewPage * 50,
      (this.overviewPage + 1) * 50,
    );
  }
  selectOverviewFilter(filter: "all" | SensorState): void {
    this.overviewFilter = filter;
    this.overviewPage = 0;
  }
  get dataRefreshing(): boolean {
    return this.refreshing;
  }
  showAlarms(filter: AlarmFilter): void {
    this.alarmFilter = filter;
    this.navigate("alarms");
  }
  openSensor(channel: SensorChannel): void {
    if (this.limitsSaving || !this.can("sensor.detail")) return;
    const current =
      this.channels.find((item) => item.id === channel.id) ?? channel;
    const limits =
      this.channelLimits[current.id] ?? this.defaultLimitsFor(current);
    this.selectedSensor = {
      ...current,
      web_lo: limits.low,
      web_hi: limits.high,
      limit_source: this.channelLimits[current.id] ? "custom" : "default",
    };
    this.editLow = limits.low;
    this.editHigh = limits.high;
    this.renamingSensor = false;
    this.modalMessage = "";
    this.modalFailed = false;
    this.focusSensorEditor();
  }
  onSensorBackdropMouseDown(event: MouseEvent): void {
    // Angular treats a false listener result as preventDefault(), which blocks
    // input focus and native number spinners on clicks inside the dialog.
    if (event.target === event.currentTarget && !this.limitsSaving)
      this.selectedSensor = null;
  }
  onRefreshBackdropMouseDown(event: MouseEvent): void {
    if (event.target === event.currentTarget) this.refreshDialogOpen = false;
  }
  private focusSensorEditor(): void {
    const id = this.selectedSensor?.id;
    window.setTimeout(async () => {
      if (!this.session || this.selectedSensor?.id !== id) return;
      // Do not take focus back if the user has already chosen an input.
      if (
        document.activeElement?.matches(
          'input, select, textarea, [contenteditable="true"]',
        )
      )
        return;
      await this.ensureEditorFocus();
      if (
        this.selectedSensor?.id !== id ||
        !this.canManageLimits ||
        this.limitsSaving
      )
        return;
      if (
        document.activeElement?.matches(
          'input, select, textarea, [contenteditable="true"]',
        )
      )
        return;
      this.sensorLowInput?.nativeElement.focus({ preventScroll: true });
    }, 0);
  }
  async ensureEditorFocus(): Promise<void> {
    // Called once when opening the editor, never by input clicks or polling.
    try {
      await this.db.focusEditor();
    } catch {
      /* Older desktop builds do not expose this optional helper. */
    }
  }
  get limitsAccessMessage(): string {
    if (!this.db.available)
      return this.db.desktopExpected
        ? "桌面連線模組未載入，請完整關閉程式後重新啟動。"
        : "瀏覽器預覽沒有桌面資料庫連線，請由 Electron 啟動。";
    if (!this.can("sensor.limits.edit"))
      return `目前帳號 ${this.session?.username ?? ""} 沒有編輯上下限的權限。`;
    if (this.limitsSaving) return "正在等待資料庫完成儲存…";
    return `可編輯 · ${this.session?.username} · 桌面連線模組已載入`;
  }
  get defaultLimits(): AlarmLimits {
    const limits = this.appSettings["alarms.default_limits"] as
      | AlarmLimits
      | undefined;
    return limits &&
      Number.isFinite(limits.low) &&
      Number.isFinite(limits.high) &&
      limits.low < limits.high
      ? limits
      : { low: 2, high: 8 };
  }
  /** Temperature uses the global default; other types have their own. */
  defaultLimitsFor(channel: SensorChannel): AlarmLimits {
    return this.defaultLimitsForType(channelType(channel));
  }
  /** The browser preview has no database, so it uses the seeded values. */
  get typeDefaultLimitSettings(): unknown {
    return (
      this.appSettings["alarms.type_default_limits"] ?? SEED_TYPE_DEFAULT_LIMITS
    );
  }
  defaultLimitsForType(type: string): AlarmLimits {
    return (
      typeDefaultLimits(this.typeDefaultLimitSettings, type) ??
      this.defaultLimits
    );
  }
  /** True when a non-temperature type has no default of its own yet. */
  defaultLimitsInherited(type: string): boolean {
    return (
      type !== "temperature" &&
      !typeDefaultLimits(this.typeDefaultLimitSettings, type)
    );
  }
  /** Built-in types, saved types and types seen in the data. */
  get defaultLimitTypes(): { type: string; label: string; unit: string }[] {
    const saved = this.typeDefaultLimitSettings;
    const types = new Set<string>([
      ...KNOWN_CHANNEL_TYPES,
      ...(saved && typeof saved === "object" ? Object.keys(saved) : []),
      ...this.channels.map((channel) => channelType(channel)),
    ]);
    return [...types].map((type) => {
      const unit = this.defaultLimitsUnit(type);
      return {
        type,
        unit,
        label: unit
          ? `${channelTypeLabel(type)}（${unit}）`
          : channelTypeLabel(type),
      };
    });
  }
  defaultLimitsUnit(type: string): string {
    const channel = this.channels.find((item) => channelType(item) === type);
    return channel ? channelUnit(channel) : typeUnit(type);
  }
  selectDefaultLimitsType(type: string): void {
    this.defaultLimitsType = type;
    this.defaultLimitsMessage = "";
    this.loadDefaultLimitsDraft();
  }
  private loadDefaultLimitsDraft(): void {
    const limits = this.defaultLimitsForType(this.defaultLimitsType);
    this.defaultLow = limits.low;
    this.defaultHigh = limits.high;
  }
  get canManageLimits(): boolean {
    return this.db.available && this.can("sensor.limits.edit");
  }
  get canManageDefaultLimits(): boolean {
    return (
      this.db.available && this.can("settings.alarm.default-limits.edit")
    );
  }
  get defaultLimitsAccessMessage(): string {
    if (!this.db.available)
      return this.db.desktopExpected
        ? "桌面連線模組未載入，請完整關閉程式後重新啟動。"
        : "瀏覽器預覽沒有桌面資料庫連線，請由 Electron 啟動。";
    if (!this.canManageDefaultLimits)
      return `目前帳號 ${this.session?.username ?? ""} 沒有編輯預設上下限的權限。`;
    if (this.limitsSaving) return "正在等待資料庫完成儲存…";
    return `可編輯 · ${this.session?.username}`;
  }
  private refreshLimitDisplay(): void {
    const releases = { ...this.alarmReleases };
    this.channels = this.channels.map((channel): SensorChannel => {
      const limits =
        this.channelLimits[channel.id] ?? this.defaultLimitsFor(channel);
      const deviceName = channel.device_name ?? channel.name;
      const next: SensorChannel = {
        ...channel,
        name: this.channelNames?.[channel.id] ?? deviceName,
        device_name: deviceName,
        web_lo: limits.low,
        web_hi: limits.high,
        limit_source: this.channelLimits[channel.id] ? "custom" : "default",
      };
      const latch = this.alarmLatches[channel.id] ?? null;
      const abnormal =
        sensorState({
          ...next,
          web_alarm_ack: false,
          alarm_release: null,
          alarm_latch: latch,
        }) !== "ok";
      // A release lasts while abnormal; recovery or a reading outside the
      // limits (a new alarm) ends it.
      if (!abnormal || outsideLimits(next)) delete releases[channel.id];
      const release = releases[channel.id];
      const deviceAck = channel.web_alarm_ack && !channel.alarm_release;
      return {
        ...next,
        web_alarm_ack: abnormal && (Boolean(release) || deviceAck),
        alarm_release: release ?? null,
        alarm_latch: release ? null : latch,
      };
    });
    this.alarmReleases = releases;
    if (this.releaseBlocked) {
      const id = this.releaseBlocked.id;
      const current = this.channels.find((channel) => channel.id === id);
      this.releaseBlocked = current && outsideLimits(current) ? current : null;
    }
    if (this.selectedSensor)
      this.selectedSensor =
        this.channels.find(
          (channel) => channel.id === this.selectedSensor?.id,
        ) ?? this.selectedSensor;
  }
  /** Channels in alarm (not released) right before a limit change. */
  private limitAlarmSnapshot(): Map<string, string> {
    return new Map(
      this.channels
        .filter(
          (channel) =>
            !channel.alarm_release && this.state(channel) === "alarm",
        )
        .map((channel) => [channel.id, this.reason(channel) ?? "警報"]),
    );
  }
  /** Editing limits never clears an alarm by itself; it must be released. */
  private async latchLimitRecoveries(
    before: Map<string, string>,
  ): Promise<void> {
    const latchedAt = new Date().toISOString();
    const added: Record<string, string> = {};
    for (const channel of this.channels) {
      const reason = before.get(channel.id);
      if (!reason || this.alarmLatches[channel.id]) continue;
      if (sensorState({ ...channel, web_alarm_ack: false }) !== "ok") continue;
      this.alarmLatches = {
        ...this.alarmLatches,
        [channel.id]: { reason, latchedAt },
      };
      added[channel.id] = reason;
    }
    const token = this.session?.token;
    if (!token || !Object.keys(added).length) return;
    this.refreshLimitDisplay();
    const saved = await this.db.saveAlarmLatches(token, added);
    if (!saved || this.session?.token !== token) return;
    this.alarmLatches = saved;
    this.refreshLimitDisplay();
  }
  private notifyLimitAlarms(): void {
    this.syncAlarmSound();
    if (!this.session || !this.alarmSnapshotReady) return;
    const changed = this.alarmTracker.collect(this.channels, (channel) =>
      this.state(channel),
    );
    if (changed.length)
      void this.emitAlarm(
        `警報範圍已更新，偵測到 ${changed.length} 點新異常。`,
        changed.map((channel) => ({ id: channel.id, state: this.state(channel) })),
      );
  }
  requestSaveSensorLimits(useDefault = false): void {
    if (!this.selectedSensor || this.limitsSaving) return;
    this.modalFailed = true;
    if (!this.canManageLimits || !this.session) {
      this.modalMessage = this.limitsAccessMessage;
      return;
    }
    if (
      !useDefault &&
      (typeof this.editLow !== "number" ||
        typeof this.editHigh !== "number" ||
        !Number.isFinite(this.editLow) ||
        !Number.isFinite(this.editHigh) ||
        this.editLow >= this.editHigh)
    ) {
      this.modalMessage = "請輸入有效數值，且下限必須小於上限";
      return;
    }
    const limits = useDefault
      ? this.defaultLimitsFor(this.selectedSensor)
      : { low: this.editLow!, high: this.editHigh! };
    const currentState = this.state(this.selectedSensor);
    const nextState = this.state({
      ...this.selectedSensor,
      web_lo: limits.low,
      web_hi: limits.high,
      limit_source: useDefault ? "default" : "custom",
      web_alarm_ack: false,
    });
    if (
      currentState !== nextState &&
      (currentState === "alarm" || nextState === "alarm")
    ) {
      this.pendingLimitChange = {
        useDefault,
        message:
          nextState === "alarm"
            ? "此範圍會讓目前讀值進入警報，是否儲存？"
            : "此範圍會讓目前讀值回到範圍內，但警報仍會保留；儲存後請按「解除警報」並填寫理由。是否儲存？",
      };
      this.modalFailed = false;
      return;
    }
    void this.saveSensorLimits(useDefault);
  }
  confirmLimitChange(): void {
    const change = this.pendingLimitChange;
    this.pendingLimitChange = null;
    if (change) void this.saveSensorLimits(change.useDefault);
  }
  cancelLimitChange(): void {
    this.pendingLimitChange = null;
  }
  get releaseReasons(): string[] {
    const value = this.appSettings["alarms.release_reasons"];
    return Array.isArray(value)
      ? value.filter((item): item is string => typeof item === "string")
      : [];
  }
  get canReleaseAlarm(): boolean {
    return this.can("alarms.ack");
  }
  get canManageReleaseReasons(): boolean {
    return this.can("settings.alarm.release-reasons.edit");
  }
  openReleaseDialog(channel: SensorChannel): void {
    if (!this.canReleaseAlarm || this.state(channel) === "ok") return;
    if (outsideLimits(channel)) {
      this.releaseBlocked = channel;
      return;
    }
    this.releaseTarget = channel;
    this.releaseChoice = this.releaseReasons[0] ?? RELEASE_REASON_OTHER;
    this.releaseCustomReason = "";
    this.releaseSaveAsOption = false;
    this.releaseError = "";
  }
  closeReleaseBlocked(): void {
    this.releaseBlocked = null;
    if (!this.canManageLimits) return;
    window.setTimeout(() =>
      document
        .querySelector<HTMLInputElement>(".sensor-modal .limit-inputs input")
        ?.select(),
    );
  }
  cancelReleaseDialog(): void {
    if (!this.releaseSaving) this.releaseTarget = null;
  }
  async confirmRelease(): Promise<void> {
    const target = this.releaseTarget;
    if (!target || !this.session || this.releaseSaving) return;
    const custom = this.releaseChoice === RELEASE_REASON_OTHER;
    const reason = (custom ? this.releaseCustomReason : this.releaseChoice)
      .trim()
      .replace(/\s+/g, " ");
    if (!reason) {
      this.releaseError = "請選擇或輸入解除理由";
      return;
    }
    if (reason.length > RELEASE_REASON_MAX_LENGTH) {
      this.releaseError = `解除理由不可超過 ${RELEASE_REASON_MAX_LENGTH} 個字`;
      return;
    }
    const saveAsOption =
      custom && this.releaseSaveAsOption && this.canManageReleaseReasons;
    const token = this.session.token;
    // A poll may have moved the reading while the dialog was open.
    const current =
      this.channels.find((channel) => channel.id === target.id) ?? target;
    if (outsideLimits(current)) {
      this.releaseTarget = null;
      this.releaseBlocked = current;
      return;
    }
    this.releaseSaving = true;
    this.releaseError = "";
    try {
      if (this.db.available) {
        const result = await this.db.releaseAlarm(
          token,
          target.id,
          reason,
          saveAsOption,
        );
        if (!result) throw new Error("未收到解除結果，請重新啟動桌面程式");
        if (this.session?.token !== token) return;
        this.alarmReleases = result.releases;
        if (result.recordCounts) this.alarmRecordCounts = result.recordCounts;
        if (result.latches) this.alarmLatches = result.latches;
        else delete this.alarmLatches[target.id];
        this.appSettings = result.settings;
        if (result.usage) this.releaseReasonUsage = result.usage;
        this.applyDatabaseSettings();
      } else {
        const record = {
          reason,
          username: this.session.username,
          displayName: this.session.displayName,
          releasedAt: new Date().toISOString(),
          alarmReason: this.reason({ ...target, alarm_release: null }) ?? "",
        };
        const latches = { ...this.alarmLatches };
        delete latches[target.id];
        this.alarmLatches = latches;
        this.localReleaseHistory = {
          ...this.localReleaseHistory,
          [target.id]: [record, ...(this.localReleaseHistory[target.id] ?? [])],
        };
        this.alarmRecordCounts = {
          ...this.alarmRecordCounts,
          [target.id]: this.localReleaseHistory[target.id].length,
        };
        this.releaseReasonUsage = {
          ...this.releaseReasonUsage,
          [reason]: (this.releaseReasonUsage[reason] ?? 0) + 1,
        };
        this.alarmReleases = {
          ...this.alarmReleases,
          [target.id]: {
            reason,
            username: this.session.username,
            displayName: this.session.displayName,
            releasedAt: new Date().toISOString(),
          },
        };
        if (saveAsOption && !this.releaseReasons.includes(reason))
          this.appSettings["alarms.release_reasons"] = [
            ...this.releaseReasons,
            reason,
          ];
      }
      this.refreshLimitDisplay();
      this.alarmTracker.collect(this.channels, (channel) =>
        this.state(channel),
      );
      this.syncAlarmSound();
      this.releaseTarget = null;
      if (this.selectedSensor?.id === target.id) {
        this.modalMessage = `已解除警報：${reason}`;
        this.modalFailed = false;
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : "解除警報失敗";
      if (message.includes("數值仍超出警報範圍")) {
        this.releaseTarget = null;
        this.releaseBlocked = current;
      }
      this.releaseError = message;
    } finally {
      this.releaseSaving = false;
    }
  }
  alarmRecordCount(channel: SensorChannel): number {
    return this.alarmRecordCounts[channel.id] ?? 0;
  }
  async exportAlarmReleases(channel: SensorChannel): Promise<void> {
    if (
      !this.session ||
      !this.can("sensor.records") ||
      !this.alarmRecordCount(channel)
    )
      return;
    try {
      if (this.db.available) {
        const result = await this.db.exportAlarmReleases(
          this.session.token,
          channel.id,
        );
        if (result && !result.canceled) {
          this.modalMessage = `已匯出 ${result.rowCount} 筆解除警報紀錄：${result.filePath}`;
          this.modalFailed = false;
        }
        return;
      }
      const records = this.localReleaseHistory[channel.id] ?? [];
      if (!records.length) return;
      const cell = (value: string) => `"${value.replace(/"/g, '""')}"`;
      const content = [
        ["通道", "名稱", "警報原因", "解除理由", "解除人員", "帳號", "解除時間"],
        ...records.map((release) => [
          `CH${channel.id}`,
          channel.name,
          release.alarmReason,
          release.reason,
          release.displayName ?? "",
          release.username,
          this.formatDateTime(release.releasedAt),
        ]),
      ]
        .map((row) => row.map(cell).join(","))
        .join("\r\n");
      const url = URL.createObjectURL(
        new Blob([`\ufeff${content}`], { type: "text/csv;charset=utf-8" }),
      );
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `CH${channel.id}_解除警報紀錄_${new Date().toISOString().slice(0, 10)}.csv`;
      anchor.click();
      URL.revokeObjectURL(url);
    } catch (error) {
      this.modalMessage =
        error instanceof Error ? error.message : "解除警報紀錄匯出失敗";
      this.modalFailed = true;
    }
  }
  async addReleaseReason(): Promise<void> {
    const reason = this.newReleaseReason.trim().replace(/\s+/g, " ");
    this.releaseReasonsFailed = true;
    if (!reason) {
      this.releaseReasonsMessage = "請輸入解除理由";
      return;
    }
    if (reason.length > RELEASE_REASON_MAX_LENGTH) {
      this.releaseReasonsMessage = `解除理由不可超過 ${RELEASE_REASON_MAX_LENGTH} 個字`;
      return;
    }
    if (this.releaseReasons.includes(reason)) {
      this.releaseReasonsMessage = "此理由已存在";
      return;
    }
    if (await this.saveReleaseReasons([...this.releaseReasons, reason])) {
      this.newReleaseReason = "";
      this.releaseReasonsMessage = `已新增「${reason}」`;
    }
  }
  releaseReasonUseCount(reason: string): number {
    return this.releaseReasonUsage[reason] ?? 0;
  }
  async loadReleaseReasonUsage(): Promise<void> {
    if (!this.session || !this.db.available) return;
    try {
      const usage = await this.db.releaseReasonUsage(this.session.token);
      if (usage) this.releaseReasonUsage = usage;
    } catch {
      /* Usage only locks delete buttons; the database still enforces it. */
    }
  }
  startRenameReleaseReason(reason: string): void {
    this.renamingReleaseReason = reason;
    this.renameReleaseReasonText = reason;
    this.releaseReasonsMessage = "";
    window.setTimeout(() =>
      document
        .querySelector<HTMLInputElement>(".release-reason-rename")
        ?.select(),
    );
  }
  cancelRenameReleaseReason(): void {
    this.renamingReleaseReason = null;
    this.renameReleaseReasonText = "";
  }
  async confirmRenameReleaseReason(): Promise<void> {
    const from = this.renamingReleaseReason;
    if (!from || !this.session || this.releaseReasonsSaving) return;
    const to = this.renameReleaseReasonText.trim().replace(/\s+/g, " ");
    this.releaseReasonsFailed = true;
    if (!to) {
      this.releaseReasonsMessage = "請輸入解除理由";
      return;
    }
    if (to.length > RELEASE_REASON_MAX_LENGTH) {
      this.releaseReasonsMessage = `解除理由不可超過 ${RELEASE_REASON_MAX_LENGTH} 個字`;
      return;
    }
    if (to === from) {
      this.cancelRenameReleaseReason();
      return;
    }
    if (this.releaseReasons.includes(to)) {
      this.releaseReasonsMessage = "此理由已存在";
      return;
    }
    const token = this.session.token;
    this.releaseReasonsSaving = true;
    try {
      if (this.db.available) {
        const result = await this.db.renameReleaseReason(token, from, to);
        if (!result) throw new Error("未收到儲存結果，請重新啟動桌面程式");
        if (this.session?.token !== token) return;
        this.appSettings = result.settings;
        this.alarmReleases = result.releases;
        if (result.usage) this.releaseReasonUsage = result.usage;
        this.applyDatabaseSettings();
      } else {
        this.appSettings["alarms.release_reasons"] = this.releaseReasons.map(
          (item) => (item === from ? to : item),
        );
        const { [from]: count, ...usage } = this.releaseReasonUsage;
        this.releaseReasonUsage = count ? { ...usage, [to]: count } : usage;
        this.alarmReleases = Object.fromEntries(
          Object.entries(this.alarmReleases).map(([id, release]) => [
            id,
            release.reason === from ? { ...release, reason: to } : release,
          ]),
        );
        this.refreshLimitDisplay();
      }
      this.cancelRenameReleaseReason();
      this.releaseReasonsFailed = false;
      this.releaseReasonsMessage = `已將「${from}」改名為「${to}」`;
    } catch (error) {
      this.releaseReasonsMessage =
        error instanceof Error ? error.message : "改名失敗";
    } finally {
      this.releaseReasonsSaving = false;
    }
  }
  async removeReleaseReason(reason: string): Promise<void> {
    if (this.releaseReasonUseCount(reason)) {
      this.releaseReasonsFailed = true;
      this.releaseReasonsMessage = `「${reason}」已有解除紀錄，不能刪除，可改名`;
      return;
    }
    if (
      await this.saveReleaseReasons(
        this.releaseReasons.filter((item) => item !== reason),
      )
    )
      this.releaseReasonsMessage = `已刪除「${reason}」`;
  }
  private async saveReleaseReasons(reasons: string[]): Promise<boolean> {
    if (this.releaseReasonsSaving) return false;
    this.releaseReasonsSaving = true;
    this.releaseReasonsFailed = true;
    this.releaseReasonsMessage = "";
    try {
      const saved = await this.saveDatabaseSetting(
        "alarms.release_reasons",
        reasons,
      );
      if (!saved) {
        this.releaseReasonsMessage =
          this.settingsMessage || "解除理由儲存失敗";
        return false;
      }
      this.releaseReasonsFailed = false;
      return true;
    } finally {
      this.releaseReasonsSaving = false;
    }
  }
  startRenameSensor(): void {
    if (!this.selectedSensor || !this.can("sensor.rename")) return;
    this.sensorNameDraft = this.selectedSensor.name;
    this.renamingSensor = true;
    window.setTimeout(() => this.sensorNameInput?.nativeElement.select());
  }
  cancelRenameSensor(): void {
    if (!this.sensorNameSaving) this.renamingSensor = false;
  }
  /** A blank name, or the device's own, goes back to the device name. */
  async saveSensorName(name = this.sensorNameDraft): Promise<void> {
    const sensor = this.selectedSensor;
    if (!sensor || !this.session || this.sensorNameSaving) return;
    const id = sensor.id;
    const deviceName = sensor.device_name ?? sensor.name;
    const text = name.trim().replace(/\s+/g, " ");
    const custom = text && text !== deviceName ? text : null;
    if (custom && custom.length > this.sensorNameMaxLength) {
      this.modalFailed = true;
      this.modalMessage = `感應器名稱不可超過 ${this.sensorNameMaxLength} 個字`;
      return;
    }
    this.sensorNameSaving = true;
    try {
      if (this.db.available) {
        const saved = await this.db.saveChannelName(
          this.session.token,
          id,
          custom,
        );
        if (!saved) throw new Error("未收到儲存結果，請重新啟動桌面程式");
        this.channelNames = saved;
      } else {
        const names = { ...this.channelNames };
        if (custom) names[id] = custom;
        else delete names[id];
        this.channelNames = names;
      }
      this.refreshLimitDisplay();
      if (this.selectedSensor?.id === id) {
        this.selectedSensor = {
          ...this.selectedSensor,
          name: custom ?? deviceName,
          device_name: deviceName,
        };
        this.renamingSensor = false;
        this.modalFailed = false;
        this.modalMessage = custom
          ? this.db.available
            ? "名稱已儲存，報表與匯出也會使用新名稱"
            : "名稱已套用（瀏覽器預覽，僅本次有效）"
          : "已恢復設備原本的名稱";
      }
    } catch (error) {
      this.modalFailed = true;
      this.modalMessage = (
        error instanceof Error ? error.message : "名稱儲存失敗"
      ).replace(/^Error invoking remote method '[^']*': Error: /, "");
    } finally {
      this.sensorNameSaving = false;
    }
  }
  private async saveSensorLimits(useDefault = false): Promise<void> {
    if (!this.selectedSensor || this.limitsSaving || !this.session) return;
    const token = this.session.token,
      id = this.selectedSensor.id;
    const limits = useDefault
      ? null
      : { low: this.editLow!, high: this.editHigh! };
    this.limitsSaving = true;
    this.modalMessage = "";
    try {
      const saved = await this.db.saveChannelLimits(token, id, limits);
      if (!saved) throw new Error("未收到儲存結果，請重新啟動桌面程式");
      if (this.session?.token !== token) return;
      const before = this.limitAlarmSnapshot();
      this.channelLimits = saved;
      this.refreshLimitDisplay();
      await this.latchLimitRecoveries(before);
      if (this.session?.token !== token) return;
      if (this.selectedSensor?.id === id) {
        const effective =
          saved[id] ?? this.defaultLimitsFor(this.selectedSensor);
        this.editLow = effective.low;
        this.editHigh = effective.high;
        this.modalMessage = useDefault
          ? "已恢復預設值，後續隨全域預設更新"
          : "個別上下限已儲存，刷新或重開後仍會保留";
        this.modalFailed = false;
      }
      this.notifyLimitAlarms();
    } catch (error) {
      this.modalMessage =
        error instanceof Error ? error.message : "上下限儲存失敗";
    } finally {
      this.limitsSaving = false;
    }
  }
  async saveDefaultLimits(): Promise<void> {
    if (this.limitsSaving) return;
    this.defaultLimitsFailed = true;
    if (!this.canManageDefaultLimits || !this.session) {
      this.defaultLimitsMessage = this.defaultLimitsAccessMessage;
      return;
    }
    if (
      typeof this.defaultLow !== "number" ||
      typeof this.defaultHigh !== "number" ||
      !Number.isFinite(this.defaultLow) ||
      !Number.isFinite(this.defaultHigh) ||
      this.defaultLow >= this.defaultHigh
    ) {
      this.defaultLimitsMessage = "請輸入有效數值，且下限必須小於上限";
      return;
    }
    const token = this.session.token;
    const type = this.defaultLimitsType;
    const limits = { low: this.defaultLow, high: this.defaultHigh };
    const saved = this.typeDefaultLimitSettings;
    this.limitsSaving = true;
    this.defaultLimitsMessage = "";
    try {
      const settings =
        type === "temperature"
          ? await this.db.saveSetting(token, "alarms.default_limits", limits)
          : await this.db.saveSetting(token, "alarms.type_default_limits", {
              ...(saved && typeof saved === "object" ? saved : {}),
              [type]: limits,
            });
      if (!settings) throw new Error("未收到儲存結果，請重新啟動桌面程式");
      if (this.session?.token !== token) return;
      const before = this.limitAlarmSnapshot();
      this.appSettings = settings;
      this.applyDatabaseSettings();
      await this.latchLimitRecoveries(before);
      if (this.session?.token !== token) return;
      this.defaultLimitsMessage = `${channelTypeLabel(type)}預設上下限已儲存，未個別設定的${channelTypeLabel(type)}通道已套用`;
      this.defaultLimitsFailed = false;
      this.notifyLimitAlarms();
    } catch (error) {
      this.defaultLimitsMessage =
        error instanceof Error ? error.message : "預設上下限儲存失敗";
    } finally {
      this.limitsSaving = false;
    }
  }
  async setDisplayMode(
    mode: "compact" | "detailed" | "fullscreen",
    stage?: HTMLElement,
  ): Promise<void> {
    if (mode === "fullscreen" && stage?.requestFullscreen) {
      await stage.requestFullscreen();
      this.displayMode = "fullscreen";
      return;
    }
    if (document.fullscreenElement) await document.exitFullscreen();
    this.displayMode = mode;
  }
  /**
   * One interval after a refresh ends, lined up half a second between the
   * once-a-second clock ticks. Timer ticks drift a few milliseconds either
   * way, so landing mid-second keeps the countdown stepping 60, 59, 58…
   * without skipping or repeating a number.
   */
  alignedRefreshAt(now: number, lastTick: number): number {
    const nextTick = lastTick + Math.ceil((now - lastTick) / 1000) * 1000;
    return nextTick + this.pollIntervalMs - 500;
  }
  /** Whole seconds until the next automatic refresh. */
  get refreshCountdown(): number {
    // The clock ticks once a second, so it can trail the moment a refresh
    // ended by almost a second; never show more than the interval itself.
    return Math.min(
      this.pollIntervalMs / 1000,
      Math.max(
        0,
        Math.ceil((this.nextRefreshAt - this.clock.getTime()) / 1000),
      ),
    );
  }
  /** 0 to 1: how much of the wait until the next refresh has passed. */
  get refreshProgress(): number {
    return 1 - this.refreshCountdown / (this.pollIntervalMs / 1000);
  }

  /** Tooltip text of a LINE badge. */
  lineTip(notice: LineNotice | null | undefined): string {
    if (!this.db.available) return "瀏覽器預覽不會發送 LINE 通知";
    if (!notice) return "沒有 LINE 通知紀錄";
    const time = this.formatTrendFullTime(notice.sentAt);
    if (notice.status === "sent")
      return `LINE 已通知（${time}）${notice.message ? `：${notice.message}` : ""}`;
    if (notice.status === "failed")
      return `LINE 通知失敗（${time}）：${notice.message}`;
    return `LINE 通知未開啟，未發送（${time}）`;
  }
  lineLabel(notice: LineNotice | null | undefined): string {
    if (notice?.status === "sent") return "已通知";
    if (notice?.status === "failed") return "失敗";
    return "未通知";
  }
  /** 目前警報 shows live channels; 歷史查詢 lists past events. */
  alarmMode: "current" | "history" = "current";
  alarmHistoryRange: TrendRange | "custom" = "24h";
  /** datetime-local values (local time). */
  alarmHistoryFrom = "";
  alarmHistoryTo = "";
  alarmHistoryQuery = "";
  alarmHistoryRows: AlarmHistoryRow[] = [];
  alarmHistoryTotal = 0;
  alarmHistoryCounts = { all: 0, alarm: 0, error: 0 };
  alarmHistoryPage = 1;
  alarmHistoryPageSize = 50;
  alarmHistoryLoading = false;
  alarmHistoryMessage = "";
  alarmHistoryFailed = false;
  get alarmHistoryPageCount(): number {
    return Math.max(1, Math.ceil(this.alarmHistoryTotal / this.alarmHistoryPageSize));
  }
  setAlarmMode(mode: "current" | "history"): void {
    if (this.alarmMode === mode) return;
    this.alarmMode = mode;
    if (mode === "history") {
      if (!this.alarmHistoryFrom)
        this.setAlarmHistoryRange(
          this.alarmHistoryRange === "custom" ? "24h" : this.alarmHistoryRange,
        );
      else this.searchAlarmHistory();
    }
  }
  /** Tabs filter the history list too. */
  selectAlarmTab(key: AlarmFilter): void {
    this.alarmFilter = key;
    if (this.alarmMode === "history") this.searchAlarmHistory();
  }
  alarmTabCount(key: AlarmFilter): number {
    if (this.alarmMode === "history") return this.alarmHistoryCounts[key];
    return key === "all"
      ? this.allAbnormalCount
      : key === "alarm"
        ? this.alarmCount
        : this.errorCount;
  }
  setAlarmHistoryRange(range: TrendRange): void {
    this.alarmHistoryRange = range;
    const hours = { "1h": 1, "6h": 6, "24h": 24, "7d": 168 }[range];
    const now = new Date();
    this.alarmHistoryTo = this.toLocalInput(now);
    this.alarmHistoryFrom = this.toLocalInput(
      new Date(now.getTime() - hours * 3600_000),
    );
    this.searchAlarmHistory();
  }
  onAlarmHistoryTimeChange(): void {
    this.alarmHistoryRange = "custom";
  }
  searchAlarmHistory(): void {
    this.alarmHistoryPage = 1;
    void this.runAlarmHistoryQuery();
  }
  async changeAlarmHistoryPage(page: number): Promise<void> {
    this.alarmHistoryPage = Math.max(1, Math.min(this.alarmHistoryPageCount, page));
    await this.runAlarmHistoryQuery();
  }
  async runAlarmHistoryQuery(): Promise<void> {
    if (!this.session || !this.can("alarms.history")) return;
    const from = new Date(this.alarmHistoryFrom),
      to = new Date(this.alarmHistoryTo);
    if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime())) {
      this.alarmHistoryFailed = true;
      this.alarmHistoryMessage = "請選擇開始與結束時間";
      return;
    }
    to.setSeconds(59, 999);
    const filter: AlarmHistoryFilter = {
      from: from.toISOString(),
      to: to.toISOString(),
      query: this.alarmHistoryQuery.trim(),
      state: this.alarmFilter,
      limit: this.alarmHistoryPageSize,
      offset: (this.alarmHistoryPage - 1) * this.alarmHistoryPageSize,
    };
    const startedAt = performance.now();
    this.alarmHistoryLoading = true;
    this.alarmHistoryMessage = "";
    this.alarmHistoryFailed = false;
    try {
      const result = this.db.available
        ? await this.db.queryAlarmHistory(this.session.token, filter)
        : this.previewAlarmHistory(filter);
      this.alarmHistoryRows = result.rows;
      this.alarmHistoryTotal = result.total;
      this.alarmHistoryCounts = result.counts;
      this.alarmHistoryMessage = `完成查詢，共 ${result.total} 筆，耗時 ${(performance.now() - startedAt).toFixed(1)} ms`;
    } catch (error) {
      this.alarmHistoryFailed = true;
      this.alarmHistoryMessage =
        error instanceof Error ? error.message : "警報紀錄查詢失敗";
    } finally {
      this.alarmHistoryLoading = false;
    }
  }
  /** Browser preview: events from the same sample data as the trend chart. */
  private previewAlarmHistory(filter: AlarmHistoryFilter): AlarmHistoryResult {
    const text = (filter.query ?? "").toLocaleLowerCase("zh-TW");
    const ids = this.channels
      .filter(
        (channel) =>
          !text ||
          `CH${channel.id} ${channel.name}`.toLocaleLowerCase("zh-TW").includes(text),
      )
      .map((channel) => channel.id);
    const history = ids.length
      ? this.previewTrendHistory({ ids, from: filter.from, to: filter.to })
      : { channels: [] };
    const events: AlarmHistoryRow[] = [];
    for (const series of history.channels) {
      const channel = this.channels.find((item) => item.id === series.id);
      let current = null as AlarmHistoryRow | null;
      let continues = false;
      for (const point of series.points) {
        if (point.state === "ok" || (current && current.state !== point.state)) {
          continues = current !== null && point.state !== "ok";
          current = null;
        }
        if (point.state === "ok") continue;
        if (!current) {
          current = {
            id: series.id,
            name: series.name,
            unit: channel ? this.unit(channel) : "",
            state: point.state,
            start: point.time,
            end: point.time,
            ongoing: false,
            count: 0,
            min: null,
            max: null,
            low: point.low ?? null,
            high: point.high ?? null,
            reason: point.reason ?? "",
            continued: continues,
            release: null,
          };
          events.push(current);
        }
        current.end = point.time;
        current.count += 1;
        if (point.value !== null) {
          current.min = current.min === null ? point.value : Math.min(current.min, point.value);
          current.max = current.max === null ? point.value : Math.max(current.max, point.value);
        }
      }
      const last = series.points.at(-1);
      const tail = events.at(-1);
      if (tail && last && tail.id === series.id && tail.end === last.time)
        tail.ongoing = true;
    }
    const counts = {
      all: events.length,
      alarm: events.filter((event) => event.state === "alarm").length,
      error: events.filter((event) => event.state === "error").length,
    };
    const matching = events
      .filter((event) => filter.state === "all" || event.state === filter.state)
      .sort((a, b) => b.start.localeCompare(a.start) || a.id.localeCompare(b.id));
    const offset = filter.offset ?? 0,
      limit = filter.limit ?? 50;
    return {
      from: filter.from,
      to: filter.to,
      rows: matching.slice(offset, offset + limit),
      total: matching.length,
      counts,
      limit,
      offset,
    };
  }
  /** e.g. "3 分 20 秒"; one reading has no measurable length. */
  alarmDuration(row: AlarmHistoryRow): string {
    const seconds = Math.round((Date.parse(row.end) - Date.parse(row.start)) / 1000);
    if (seconds <= 0) return "單筆";
    const days = Math.floor(seconds / 86400),
      hours = Math.floor((seconds % 86400) / 3600),
      minutes = Math.floor((seconds % 3600) / 60),
      rest = seconds % 60;
    return [
      days && `${days} 天`,
      hours && `${hours} 小時`,
      minutes && `${minutes} 分`,
      !days && !hours && rest && `${rest} 秒`,
    ]
      .filter(Boolean)
      .join(" ");
  }
  alarmValueRange(row: AlarmHistoryRow): string {
    if (row.min === null || row.max === null) return "無讀值";
    const unit = row.unit ? ` ${row.unit}` : "";
    return row.min === row.max
      ? `${row.min}${unit}`
      : `${row.min} ～ ${row.max}${unit}`;
  }
  get canOpenAlarmInTrend(): boolean {
    return this.canView("trends") && this.can("trends.chart");
  }
  /** From the sensor dialog: this channel alone, on the live chart. */
  openSensorTrend(channel: SensorChannel): void {
    if (!this.canOpenAlarmInTrend || this.limitsSaving) return;
    this.selectedSensor = null;
    this.chartChannelAlone(channel.id);
    this.trendMode = "live";
    this.trendMessage = "";
    this.navigate("trends");
  }
  get canOpenSensorFromTrend(): boolean {
    return this.canView("overview") && this.can("sensor.detail");
  }
  /** From the trend legend: the dashboard, with this channel's dialog open. */
  openSensorFromTrend(channel: SensorChannel): void {
    if (!this.canOpenSensorFromTrend) return;
    this.navigate("overview");
    this.openSensor(channel);
  }
  /** Shows the event on the trend chart, with half an hour around it. */
  openAlarmInTrend(row: AlarmHistoryRow): void {
    if (!this.canOpenAlarmInTrend) return;
    const margin = 30 * 60_000;
    this.chartChannelAlone(row.id);
    this.trendMode = "history";
    this.trendRange = "custom";
    this.trendFrom = this.toLocalInput(new Date(Date.parse(row.start) - margin));
    this.trendTo = this.toLocalInput(
      new Date(Math.min(Date.now(), Date.parse(row.end) + margin)),
    );
    this.navigate("trends");
    void this.runTrendQuery();
  }
  get alarms(): SensorChannel[] {
    return this.channels.filter(
      (channel) =>
        this.state(channel) !== "ok" &&
        (this.alarmFilter === "all" ||
          this.state(channel) === this.alarmFilter),
    );
  }
  get allAbnormalCount(): number {
    return this.alarmCount + this.errorCount;
  }

  get filteredChannelRows(): SensorChannel[] {
    if (this.db.available && this.session) return this.reportRows;
    const text = this.channelQuery.trim().toLocaleLowerCase("zh-TW");
    return this.channels.filter(
      (channel) =>
        (!text ||
          `CH${channel.id} ${channel.name}`
            .toLocaleLowerCase("zh-TW")
            .includes(text)) &&
        (this.channelStatus === "all" ||
          this.state(channel) === this.channelStatus),
    );
  }
  get channelPageCount(): number {
    return Math.max(
      1,
      Math.ceil(
        (this.db.available && this.session
          ? this.reportTotal
          : this.filteredChannelRows.length) / this.channelPageSize,
      ),
    );
  }
  get channelRows(): SensorChannel[] {
    if (this.db.available && this.session) return this.reportRows;
    const page = Math.min(this.channelPage, this.channelPageCount);
    return this.filteredChannelRows.slice(
      (page - 1) * this.channelPageSize,
      page * this.channelPageSize,
    );
  }
  refreshReport(): void {
    this.channelPage = 1;
    void this.runReportQuery();
  }
  private reportFilter(includePage = true): ReportFilter {
    return {
      query: this.channelQuery,
      state: this.channelStatus,
      from: this.channelDateFrom,
      to: this.channelDateTo,
      limit: includePage ? this.channelPageSize : undefined,
      offset: includePage
        ? (this.channelPage - 1) * this.channelPageSize
        : undefined,
    };
  }
  async runReportQuery(): Promise<void> {
    if (!this.session || !this.db.available || !this.can("reports.table"))
      return;
    const startedAt = performance.now();
    this.reportMessage = "";
    try {
      const result = await this.db.queryReport(
        this.session.token,
        this.reportFilter(),
      );
      if (!result) return;
      this.reportTotal = result.total;
      this.reportRows = result.rows.map((row: ReportRow) => ({
        id: row.id,
        name: row.name,
        pv: row.pv,
        sv: row.sv,
        st: row.state === "error" ? 2 : row.state === "alarm" ? 3 : 0,
        time: row.time,
        history: [],
        min: row.pv ?? 0,
        max: row.pv ?? 0,
        avg: row.pv ?? 0,
        count: 1,
        web_lo: row.web_lo ?? 0,
        web_hi: row.web_hi ?? 0,
        web_alarm: row.state === "alarm",
        web_alarm_ack: false,
        alarm_reason: row.reason,
      }));
      this.reportMessage = `完成查詢，共 ${result.total} 筆，耗時 ${(performance.now() - startedAt).toFixed(1)} ms`;
    } catch (error) {
      this.reportMessage =
        error instanceof Error ? error.message : "報表查詢失敗";
    }
  }
  async changeReportPage(page: number): Promise<void> {
    this.channelPage = Math.max(1, Math.min(this.channelPageCount, page));
    await this.runReportQuery();
  }
  async exportCsv(): Promise<void> {
    if (!this.can("reports.export")) return;
    if (this.session && this.db.available) {
      try {
        const result = await this.db.exportReport(
          this.session.token,
          this.reportFilter(false),
        );
        if (result && !result.canceled)
          this.reportMessage = `已匯出 ${result.rowCount} 筆：${result.filePath}`;
      } catch (error) {
        this.reportMessage =
          error instanceof Error ? error.message : "匯出失敗";
      }
      return;
    }
    const header = "通道,名稱,狀態,PV,SV,單位,MIN,MAX,更新時間";
    const rows = this.filteredChannelRows.map((channel) =>
      [
        `CH${channel.id}`,
        channel.name,
        this.statusLabel(this.state(channel)),
        channel.pv ?? "",
        channel.sv,
        channelUnit(channel),
        channel.min,
        channel.max,
        this.formatDateTime(channel.time),
      ]
        .map((value) => `"${String(value).replace(/"/g, '""')}"`)
        .join(","),
    );
    const metadata = [
      [
        "匯出人員",
        this.session
          ? `${this.session.displayName}（${this.session.username}）`
          : "",
      ],
      ["開始時間", this.reportTimeBoundary(this.channelDateFrom, false)],
      ["結束時間", this.reportTimeBoundary(this.channelDateTo, true)],
      ["報表時間", this.formatDateTime(new Date())],
    ].map((row) =>
      row.map((value) => `"${String(value).replace(/"/g, '""')}"`).join(","),
    );
    const url = URL.createObjectURL(
      new Blob(
        [
          `\ufeff${header}\r\n${rows.join("\r\n")}\r\n\r\n${metadata.join("\r\n")}`,
        ],
        {
          type: "text/csv;charset=utf-8",
        },
      ),
    );
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `報表資料_${new Date().toISOString().slice(0, 10)}.csv`;
    anchor.click();
    URL.revokeObjectURL(url);
  }
  // ---- 操作紀錄 ----
  readonly auditCategories = [
    "登入",
    "設定",
    "感應器",
    "警報",
    "報表",
    "帳號",
    "角色",
    "資料庫",
    "操作紀錄",
  ];
  readonly auditRanges: ReadonlyArray<{ key: AuditRange; label: string }> = [
    { key: "today", label: "今天" },
    { key: "7d", label: "近 7 天" },
    { key: "30d", label: "近 30 天" },
    { key: "all", label: "全部" },
  ];
  auditQuery = "";
  auditCategory = "all";
  auditResult = "all";
  /** datetime-local values (local time); blank means no limit. */
  auditFrom = "";
  auditTo = "";
  auditRange: AuditRange | "custom" = "all";
  auditRows: AuditRow[] = [];
  auditTotal = 0;
  auditPage = 1;
  auditPageSize = 50;
  auditMessage = "";
  auditFailed = false;
  auditLoading = false;
  auditExporting = false;
  /** Browser preview only; the desktop app keeps the log in SQLite. */
  private previewAuditLog: AuditRow[] = [];
  private recordPreviewAudit(
    category: string,
    action: string,
    target = "",
    detail = "",
    result: "success" | "failure" = "success",
    username = this.session?.username ?? "",
  ): void {
    if (this.db.available) return;
    this.previewAuditLog.unshift({
      id: this.previewAuditLog.length + 1,
      time: new Date().toISOString(),
      username,
      displayName:
        username === this.session?.username
          ? (this.session?.displayName ?? "")
          : "",
      category,
      action,
      target,
      detail,
      result,
    });
  }
  get auditPageCount(): number {
    return Math.max(1, Math.ceil(this.auditTotal / this.auditPageSize));
  }
  private toLocalInput(date: Date): string {
    const pad = (value: number) => String(value).padStart(2, "0");
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
  }
  /** Quick ranges fill the start / end fields, which stay editable. */
  setAuditRange(range: AuditRange): void {
    this.auditRange = range;
    const now = new Date();
    if (range === "all") {
      this.auditFrom = "";
      this.auditTo = "";
    } else {
      const start = new Date(now);
      start.setHours(0, 0, 0, 0);
      if (range === "7d") start.setDate(start.getDate() - 6);
      if (range === "30d") start.setDate(start.getDate() - 29);
      this.auditFrom = this.toLocalInput(start);
      this.auditTo = "";
    }
    this.searchAudit();
  }
  onAuditTimeChange(): void {
    this.auditRange = "custom";
    this.searchAudit();
  }
  resetAuditFilter(): void {
    this.auditQuery = "";
    this.auditCategory = "all";
    this.auditResult = "all";
    this.setAuditRange("all");
  }
  searchAudit(): void {
    this.auditPage = 1;
    void this.runAuditQuery();
  }
  private auditFilter(includePage = true): AuditFilter {
    // datetime-local has minute precision; the end minute is inclusive.
    const iso = (value: string, end: boolean) => {
      if (!value) return undefined;
      const date = new Date(value);
      if (Number.isNaN(date.getTime())) return undefined;
      if (end) date.setSeconds(59, 999);
      return date.toISOString();
    };
    return {
      query: this.auditQuery.trim(),
      category: this.auditCategory,
      result: this.auditResult,
      from: iso(this.auditFrom, false),
      to: iso(this.auditTo, true),
      limit: includePage ? this.auditPageSize : undefined,
      offset: includePage
        ? (this.auditPage - 1) * this.auditPageSize
        : undefined,
    };
  }
  private previewAuditMatches(filter: AuditFilter): AuditRow[] {
    const text = (filter.query ?? "").toLocaleLowerCase("zh-TW");
    return this.previewAuditLog.filter(
      (row) =>
        (!text ||
          [row.username, row.displayName, row.action, row.target, row.detail]
            .join(" ")
            .toLocaleLowerCase("zh-TW")
            .includes(text)) &&
        (filter.category === "all" || row.category === filter.category) &&
        (filter.result === "all" || row.result === filter.result) &&
        (!filter.from || row.time >= filter.from) &&
        (!filter.to || row.time <= filter.to),
    );
  }
  async runAuditQuery(): Promise<void> {
    if (!this.session || !this.can("audit.table")) return;
    if (this.auditFrom && this.auditTo && this.auditFrom > this.auditTo) {
      this.auditFailed = true;
      this.auditMessage = "開始時間不可晚於結束時間";
      return;
    }
    const startedAt = performance.now();
    this.auditLoading = true;
    this.auditMessage = "";
    this.auditFailed = false;
    try {
      const filter = this.auditFilter();
      if (this.db.available) {
        const result = await this.db.queryAuditLog(this.session.token, filter);
        this.auditRows = result.rows;
        this.auditTotal = result.total;
      } else {
        const rows = this.previewAuditMatches(filter);
        this.auditTotal = rows.length;
        this.auditRows = rows.slice(
          filter.offset ?? 0,
          (filter.offset ?? 0) + this.auditPageSize,
        );
      }
      this.auditMessage = `完成查詢，共 ${this.auditTotal} 筆，耗時 ${(performance.now() - startedAt).toFixed(1)} ms`;
    } catch (error) {
      this.auditFailed = true;
      this.auditMessage =
        error instanceof Error ? error.message : "操作紀錄查詢失敗";
    } finally {
      this.auditLoading = false;
    }
  }
  async changeAuditPage(page: number): Promise<void> {
    this.auditPage = Math.max(1, Math.min(this.auditPageCount, page));
    await this.runAuditQuery();
  }
  async exportAuditReport(): Promise<void> {
    if (!this.session || !this.can("audit.export") || this.auditExporting)
      return;
    this.auditExporting = true;
    this.auditFailed = false;
    try {
      const filter = this.auditFilter(false);
      if (this.db.available) {
        const result = await this.db.exportAuditLog(this.session.token, filter);
        if (result && !result.canceled) {
          this.auditMessage = `已匯出 ${result.rowCount} 筆：${result.filePath}`;
          await this.runAuditQuery();
          this.auditMessage = `已匯出 ${result.rowCount} 筆：${result.filePath}`;
        }
        return;
      }
      const rows = this.previewAuditMatches(filter);
      if (!rows.length) throw new Error("沒有符合條件的操作紀錄可匯出");
      const cell = (value: unknown) => {
        const text = String(value ?? "");
        return `"${(/^[=+\-@]/.test(text) ? `'${text}` : text).replace(/"/g, '""')}"`;
      };
      const header = ["時間", "帳號", "姓名", "類別", "操作", "對象", "內容", "結果"];
      const lines = rows.map((row) =>
        [
          this.formatDateTime(row.time),
          row.username,
          row.displayName,
          row.category,
          row.action,
          row.target,
          row.detail,
          row.result === "failure" ? "失敗" : "成功",
        ]
          .map(cell)
          .join(","),
      );
      const metadata = [
        ["開始時間", filter.from ? this.formatDateTime(filter.from) : "不限"],
        ["結束時間", filter.to ? this.formatDateTime(filter.to) : "不限"],
        ["筆數", rows.length],
        ["匯出人員", `${this.session.displayName}（${this.session.username}）`],
        ["匯出時間", this.formatDateTime(new Date())],
      ].map((row) => row.map(cell).join(","));
      const url = URL.createObjectURL(
        new Blob(
          [
            `\ufeff${header.map(cell).join(",")}\r\n${lines.join("\r\n")}\r\n\r\n${metadata.join("\r\n")}`,
          ],
          { type: "text/csv;charset=utf-8" },
        ),
      );
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `EdgeBox操作紀錄_${new Date().toISOString().slice(0, 10)}.csv`;
      anchor.click();
      URL.revokeObjectURL(url);
      this.recordPreviewAudit("操作紀錄", "匯出操作紀錄", "", `${rows.length} 筆`);
      await this.runAuditQuery();
      this.auditMessage = `已匯出 ${rows.length} 筆`;
    } catch (error) {
      this.auditFailed = true;
      this.auditMessage = error instanceof Error ? error.message : "匯出失敗";
    } finally {
      this.auditExporting = false;
    }
  }

  private reportTimeBoundary(date: string, isEnd: boolean): string {
    return date ? `${date} ${isEnd ? "23:59:59" : "00:00:00"}` : "";
  }

  /**
   * The chart shows one measurement type at a time (溫度, 濕度...), since each
   * has its own unit and scale. Each type keeps its own channel selection.
   */
  trendType = DEFAULT_CHANNEL_TYPE;
  private trendSelections: Record<string, string[]> = {};
  /** Types the channels report, in the order they first appear. */
  get trendTypes(): Array<{ type: string; label: string; count: number }> {
    const counts = new Map<string, number>();
    for (const channel of this.channels) {
      const type = channelType(channel);
      counts.set(type, (counts.get(type) ?? 0) + 1);
    }
    return [...counts].map(([type, count]) => ({
      type,
      label: channelTypeLabel(type),
      count,
    }));
  }
  /** The chosen type, or the first one present when it has no channels. */
  get activeTrendType(): string {
    const types = this.trendTypes;
    return types.some((item) => item.type === this.trendType)
      ? this.trendType
      : (types[0]?.type ?? DEFAULT_CHANNEL_TYPE);
  }
  get trendTypeLabel(): string {
    return channelTypeLabel(this.activeTrendType);
  }
  get trendUnit(): string {
    const first = this.selectedTrendChannels[0];
    return first ? this.unit(first) : typeUnit(this.activeTrendType);
  }
  setTrendType(type: string): void {
    if (type === this.activeTrendType) return;
    this.trendSelections[this.activeTrendType] = [...this.selectedTrendIds];
    this.trendType = type;
    this.selectedTrendIds = this.trendSelections[type] ?? [];
    this.ensureTrendSelection();
    this.onTrendSelectionChange();
  }
  /** Keeps only channels of the shown type; an empty choice gets the first 4. */
  private ensureTrendSelection(): void {
    const type = this.activeTrendType;
    const ofType = (id: string) =>
      this.channels.some((channel) => channel.id === id && channelType(channel) === type);
    this.selectedTrendIds = this.selectedTrendIds.filter(ofType);
    if (!this.selectedTrendIds.length)
      this.selectedTrendIds = this.channels
        .filter((channel) => channelType(channel) === type)
        .slice(0, 4)
        .map((channel) => channel.id);
  }
  /** Shows a channel's own type before charting it alone. */
  private chartChannelAlone(id: string): void {
    const channel = this.channels.find((item) => item.id === id);
    if (channel && channelType(channel) !== this.activeTrendType) {
      this.trendSelections[this.activeTrendType] = [...this.selectedTrendIds];
      this.trendType = channelType(channel);
    }
    this.selectedTrendIds = [id];
  }
  get trendChannels(): SensorChannel[] {
    const text = this.trendQuery.trim().toLocaleLowerCase("zh-TW");
    const type = this.activeTrendType;
    return this.channels.filter(
      (channel) =>
        channelType(channel) === type &&
        (!text ||
          `CH${channel.id} ${channel.name}`
            .toLocaleLowerCase("zh-TW")
            .includes(text)) &&
        (this.trendStatus === "all" ||
          this.state(channel) === this.trendStatus),
    );
  }
  get selectedTrendChannels(): SensorChannel[] {
    const type = this.activeTrendType;
    return this.selectedTrendIds
      .map((id) => this.channels.find((channel) => channel.id === id))
      .filter(
        (item): item is SensorChannel =>
          Boolean(item) && channelType(item as SensorChannel) === type,
      );
  }
  /** The 選擇通道 dropdown. */
  trendPickerOpen = false;
  @ViewChild("trendPickerSearch")
  private trendPickerSearch?: ElementRef<HTMLInputElement>;
  toggleTrendPicker(): void {
    this.trendPickerOpen = !this.trendPickerOpen;
    if (this.trendPickerOpen)
      setTimeout(() => this.trendPickerSearch?.nativeElement.focus());
  }
  /** Names of the selected channels, as one line in the dropdown header. */
  get trendPickerSummary(): string {
    const names = this.selectedTrendChannels.map(
      (channel) => `CH${channel.id} ${channel.name}`,
    );
    return names.length ? names.join("、") : "尚未選擇";
  }
  /** Channels that match the search, grouped by measurement type. */
  get trendChannelGroups(): Array<{ label: string; channels: SensorChannel[] }> {
    const groups = new Map<string, SensorChannel[]>();
    for (const channel of this.trendChannels) {
      const label = channelTypeLabel(channelType(channel));
      groups.set(label, [...(groups.get(label) ?? []), channel]);
    }
    return [...groups].map(([label, channels]) => ({ label, channels }));
  }
  /** LINE pushes and releases of the charted channels, by channel id. */
  trendNotices: Record<string, AlarmNotices> = {};
  /** A queried range follows the channel selection; live only needs notices. */
  private onTrendSelectionChange(): void {
    if (this.trendMode === "history") void this.runTrendQuery();
    else void this.refreshTrendNotices();
  }
  async refreshTrendNotices(): Promise<void> {
    if (this.view !== "trends" || !this.session || !this.db.available) return;
    const ids = [...this.selectedTrendIds];
    let from: number, to: number;
    if (this.trendMode === "history") {
      if (!this.trendHistory) return;
      from = Date.parse(this.trendHistory.from);
      to = Date.parse(this.trendHistory.to);
    } else {
      const times = this.selectedTrendChannels
        .flatMap((channel) => channel.history.slice(-this.trendPointLimit))
        .map((point) => Date.parse(point.time))
        .filter(Number.isFinite);
      from = times.length ? Math.min(...times) : Date.now() - 3600_000;
      to = Date.now();
    }
    const token = this.session.token;
    try {
      const notices = ids.length
        ? await this.db.queryAlarmNotices(token, {
            ids,
            from: new Date(from - 120_000).toISOString(),
            to: new Date(to + 120_000).toISOString(),
          })
        : {};
      if (this.session?.token === token) this.trendNotices = notices;
    } catch {
      // Badges stay as they were; the chart itself is unaffected.
    }
  }
  /** Browser preview has no records; it knows only the current release. */
  private trendNoticesFor(id: string): AlarmNotices {
    if (this.db.available) return this.trendNotices[id] ?? { lines: [], releases: [] };
    const release = this.alarmReleases[id];
    return { lines: [], releases: release ? [release as ReleaseNotice] : [] };
  }
  /** 已解除 / 未解除 (still abnormal) / 已恢復 (ended without a release). */
  releaseStatus(
    release: ReleaseNotice | null | undefined,
    ongoing: boolean,
  ): "released" | "open" | "recovered" {
    return release ? "released" : ongoing ? "open" : "recovered";
  }
  releaseLabel(release: ReleaseNotice | null | undefined, ongoing: boolean): string {
    return { released: "已解除", open: "未解除", recovered: "已恢復" }[
      this.releaseStatus(release, ongoing)
    ];
  }
  releaseIcon(release: ReleaseNotice | null | undefined, ongoing: boolean): string {
    return { released: "check_circle", open: "notifications_active", recovered: "restart_alt" }[
      this.releaseStatus(release, ongoing)
    ];
  }
  releaseTip(release: ReleaseNotice | null | undefined, ongoing: boolean): string {
    if (release)
      return `已解除：${release.reason}（${release.displayName || release.username}，${this.formatTrendFullTime(release.releasedAt)}）`;
    return ongoing
      ? "尚未解除，警報仍在持續"
      : "沒有人解除，讀值已自行恢復正常";
  }
  /** Released channels that are still abnormal (released until recovery). */
  get releasedAlarms(): SensorChannel[] {
    return this.channels.filter((channel) => {
      if (!channel.alarm_release) return false;
      const state = this.underlyingState(channel);
      return (
        state !== "ok" &&
        (this.alarmFilter === "all" || state === this.alarmFilter)
      );
    });
  }
  /** The state a released channel would have without its release. */
  underlyingState(channel: SensorChannel): SensorState {
    return sensorState({ ...channel, alarm_release: null, web_alarm_ack: false });
  }
  /** Alarm and fault channels first, then by number, up to 8. */
  autoSelectTrends(): void {
    const rank = (channel: SensorChannel) =>
      ({ alarm: 0, error: 1, ok: 2 })[this.state(channel)];
    const type = this.activeTrendType;
    this.selectedTrendIds = this.channels
      .filter((channel) => channelType(channel) === type)
      .sort((a, b) => rank(a) - rank(b))
      .slice(0, 8)
      .map((channel) => channel.id);
    this.onTrendSelectionChange();
  }
  clearTrends(): void {
    this.selectedTrendIds = [];
    this.onTrendSelectionChange();
  }
  /** Readings the live chart can draw now; the 保留點數 cap may be higher. */
  get trendAvailablePoints(): number {
    return Math.max(
      0,
      ...this.selectedTrendChannels.map((channel) => channel.history.length),
    );
  }
  toggleTrend(id: string): void {
    if (this.selectedTrendIds.includes(id))
      this.selectedTrendIds = this.selectedTrendIds.filter(
        (item) => item !== id,
      );
    else if (this.selectedTrendIds.length < 8)
      this.selectedTrendIds = [...this.selectedTrendIds, id];
    else return;
    // A queried range follows the channel selection.
    this.onTrendSelectionChange();
  }
  readonly trendRanges: ReadonlyArray<{ key: TrendRange; label: string }> = [
    { key: "1h", label: "近 1 小時" },
    { key: "6h", label: "近 6 小時" },
    { key: "24h", label: "近 24 小時" },
    { key: "7d", label: "近 7 天" },
  ];
  /** Live follows each refresh; history shows a queried time range. */
  trendMode: "live" | "history" = "live";
  trendRange: TrendRange | "custom" = "24h";
  /** datetime-local values (local time). */
  trendFrom = "";
  trendTo = "";
  trendHistory: TrendResult | null = null;
  trendLoading = false;
  trendMessage = "";
  trendFailed = false;
  /** Which abnormal points the chart marks and the event list shows. */
  trendMarks: "all" | "alarm" | "error" | "none" = "all";
  private trendCache: { key: unknown[]; value: TrendCache } | null = null;

  setTrendMode(mode: "live" | "history"): void {
    if (this.trendMode === mode) return;
    this.trendMode = mode;
    this.trendMessage = "";
    if (mode === "live") void this.refreshTrendNotices();
    if (mode === "history") {
      if (!this.trendFrom) this.setTrendRange(this.trendRange === "custom" ? "24h" : this.trendRange);
      else void this.runTrendQuery();
    }
  }
  setTrendRange(range: TrendRange): void {
    this.trendRange = range;
    const hours = { "1h": 1, "6h": 6, "24h": 24, "7d": 168 }[range];
    const now = new Date();
    this.trendTo = this.toLocalInput(now);
    this.trendFrom = this.toLocalInput(new Date(now.getTime() - hours * 3600_000));
    void this.runTrendQuery();
  }
  onTrendTimeChange(): void {
    this.trendRange = "custom";
  }
  async runTrendQuery(): Promise<void> {
    if (!this.session) return;
    const from = new Date(this.trendFrom),
      to = new Date(this.trendTo);
    if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime())) {
      this.trendFailed = true;
      this.trendMessage = "請選擇開始與結束時間";
      return;
    }
    to.setSeconds(59, 999);
    if (!this.selectedTrendIds.length) {
      this.trendHistory = null;
      this.trendFailed = true;
      this.trendMessage = "請至少選擇一個通道";
      return;
    }
    const filter = {
      ids: [...this.selectedTrendIds],
      from: from.toISOString(),
      to: to.toISOString(),
    };
    this.trendLoading = true;
    this.trendMessage = "";
    this.trendFailed = false;
    try {
      const result = this.db.available
        ? await this.db.queryTrendHistory(this.session.token, filter)
        : this.previewTrendHistory(filter);
      if (this.trendMode !== "history") return;
      this.trendHistory = result;
      void this.refreshTrendNotices();
      const points = result.channels.reduce((sum, item) => sum + item.total, 0);
      if (!points) {
        this.trendFailed = true;
        this.trendMessage = "這段時間沒有讀值資料";
      }
    } catch (error) {
      this.trendFailed = true;
      this.trendMessage = error instanceof Error ? error.message : "查詢歷史資料失敗";
    } finally {
      this.trendLoading = false;
    }
  }
  /** Browser preview has no database; it draws repeatable sample data. */
  private previewTrendHistory(filter: {
    ids: string[];
    from: string;
    to: string;
  }): TrendResult {
    const from = Date.parse(filter.from),
      to = Date.parse(filter.to);
    if (from > to) throw new Error("開始時間不可晚於結束時間");
    if (to - from > 31 * 24 * 3600_000)
      throw new Error("查詢區間最長 31 天，請縮短時間範圍");
    const end = Math.min(to, Date.now());
    const step = Math.max(10_000, Math.ceil((end - from) / 400 / 10_000) * 10_000);
    return {
      from: filter.from,
      to: filter.to,
      channels: filter.ids.map((id) => {
        const channel = this.channels.find((item) => item.id === id);
        const low = channel?.web_lo ?? 0,
          high = channel?.web_hi ?? 10,
          seed = Number(id) || 1;
        const base = Number.isFinite(channel?.pv) ? Number(channel?.pv) : (low + high) / 2;
        const points: TrendPoint[] = [];
        for (let time = from; time <= end; time += step) {
          const t = time / 600_000 + seed;
          const spike = Math.sin(t * 0.37 + seed) > 0.985;
          const fault = Math.sin(t * 0.21 + seed * 3) > 0.995;
          const value = fault
            ? null
            : Math.round(
                (base + Math.sin(t) * 0.6 + (spike ? (high - low) * 0.8 : 0)) * 10,
              ) / 10;
          const state: TrendPoint["state"] =
            value === null ? "error" : value < low || value > high ? "alarm" : "ok";
          points.push({
            time: new Date(time).toISOString(),
            value,
            state,
            reason:
              state === "error"
                ? "Sensor 異常"
                : state === "alarm"
                  ? value! > high
                    ? `高於警報上限 ${channel ? this.withUnitText(high, channel) : high}`
                    : `低於警報下限 ${channel ? this.withUnitText(low, channel) : low}`
                  : null,
            low,
            high,
          });
        }
        return {
          id,
          name: channel?.name ?? "",
          total: points.length,
          alarmCount: points.filter((point) => point.state === "alarm").length,
          errorCount: points.filter((point) => point.state === "error").length,
          points,
        };
      }),
    };
  }
  /** Points drawn for a channel: the queried range, or the live history. */
  private trendSeriesPoints(channel: SensorChannel): TrendPoint[] {
    if (this.trendMode === "history")
      return (
        this.trendHistory?.channels.find((item) => item.id === channel.id)
          ?.points ?? []
      );
    // The desktop app keeps each reading's recorded state and limits, so an
    // alarm stays marked after the limits change; the browser preview has
    // neither and compares with the current limits.
    return channel.history.slice(-this.trendPointLimit).map((point) => {
      const low = Number.isFinite(point.low) ? (point.low as number) : channel.web_lo,
        high = Number.isFinite(point.high) ? (point.high as number) : channel.web_hi;
      const outside =
        Number.isFinite(point.value) && (point.value < low || point.value > high);
      const state = point.state ?? (outside ? "alarm" : "ok");
      return {
        time: point.time,
        value: point.value,
        state,
        reason:
          state === "ok"
            ? null
            : outside
              ? point.value > high
                ? `高於警報上限 ${this.withUnitText(high, channel)}`
                : `低於警報下限 ${this.withUnitText(low, channel)}`
              : state === "error"
                ? "Sensor 異常"
                : "警報",
        low,
        high,
      };
    });
  }
  private withUnitText(value: number, channel: SensorChannel): string {
    const unit = this.unit(channel);
    return unit ? `${value} ${unit}` : String(value);
  }
  /** Everything the chart draws, computed once per change of its inputs. */
  private get trendData(): TrendCache {
    const key = [
      this.trendMode,
      this.trendHistory,
      this.channels,
      this.selectedTrendIds,
      this.trendPointLimit,
      this.fontSizes.trends,
      this.trendMarks,
      this.trendNotices,
      this.alarmReleases,
    ];
    if (
      this.trendCache &&
      this.trendCache.key.every((item, index) => item === key[index])
    )
      return this.trendCache.value;
    const series = this.selectedTrendChannels.map((channel) => ({
      channel,
      points: this.trendSeriesPoints(channel),
    }));
    const value = this.buildTrend(series);
    this.trendCache = { key, value };
    return value;
  }
  private buildTrend(
    series: Array<{ channel: SensorChannel; points: TrendPoint[] }>,
  ): TrendCache {
    const all = series.flatMap((item) => item.points);
    const values = all
      .map((point) => point.value)
      .filter((value): value is number => Number.isFinite(value));
    const times = all.map((point) => Date.parse(point.time)).filter(Number.isFinite);
    // With one channel the chart shows its alarm range; each reading keeps the
    // limits in force at the time (history), else the current ones (live).
    const single = series.length === 1 ? series[0] : null;
    const limitsAt = (point?: TrendPoint) => ({
      low: point?.low ?? single?.channel.web_lo ?? null,
      high: point?.high ?? single?.channel.web_hi ?? null,
    });
    const limitSteps = single
      ? (single.points.length ? single.points : [undefined]).map((point) => ({
          time: point?.time,
          ...limitsAt(point),
        }))
      : [];
    for (const step of limitSteps)
      for (const value of [step.low, step.high])
        if (Number.isFinite(value)) values.push(value as number);
    const valueMin = values.length ? Math.min(...values) : 0;
    const valueMax = values.length ? Math.max(...values) : 1;
    const padding = Math.max(0.5, (valueMax - valueMin) * 0.1);
    const now = Date.now();
    let minTime = times.length ? Math.min(...times) : now - 60000;
    let maxTime = times.length ? Math.max(...times) : now;
    if (this.trendMode === "history" && this.trendHistory) {
      minTime = Date.parse(this.trendHistory.from);
      maxTime = Math.min(Date.parse(this.trendHistory.to), Math.max(now, maxTime));
    }
    const bounds = {
      minValue: valueMin - padding,
      maxValue: valueMax + padding,
      minTime,
      maxTime: maxTime > minTime ? maxTime : minTime + 1000,
    };
    const limits = single ? this.buildTrendLimits(single.channel, limitSteps, bounds) : null;
    // Releases made within the chart's time span; a release after the latest
    // reading sits on the right edge.
    const releases: TrendReleaseLine[] = series.flatMap(({ channel }, seriesIndex) =>
      this.trendNoticesFor(channel.id)
        .releases.filter((release) => Date.parse(release.releasedAt) >= bounds.minTime)
        .map((release) => ({
          x: this.trendPointPosition(release.releasedAt, bounds.minValue, bounds).x,
          series: seriesIndex,
          channelId: channel.id,
          name: channel.name,
          release,
        })),
    );
    const marks = this.trendMarks;
    const shows = (state: TrendPoint["state"]) =>
      state !== "ok" && (marks === "all" || marks === state);
    const lines = series.map(({ channel, points }, seriesIndex) => {
      let path = "",
        pen = false;
      const markers: TrendMarker[] = [];
      for (const [pointIndex, point] of points.entries()) {
        const finite = Number.isFinite(point.value);
        const position = this.trendPointPosition(
          point.time,
          finite ? (point.value as number) : bounds.minValue,
          bounds,
        );
        if (finite) {
          path += `${pen ? "L" : "M"}${position.x.toFixed(1)},${position.y.toFixed(1)}`;
          pen = true;
        } else pen = false; // A fault leaves a gap in the line.
        if (shows(point.state))
          markers.push({
            x: position.x,
            y: finite ? position.y : 382,
            state: point.state,
            series: seriesIndex,
            point: pointIndex,
            channelId: channel.id,
            name: channel.name,
            unit: this.unit(channel),
            time: point.time,
            value: finite ? (point.value as number) : null,
            reason: point.reason ?? "",
            low: point.low ?? (Number.isFinite(channel.web_lo) ? channel.web_lo : null),
            high: point.high ?? (Number.isFinite(channel.web_hi) ? channel.web_hi : null),
            release: null,
          });
      }
      const last = [...points].reverse().find((point) => Number.isFinite(point.value));
      return {
        path,
        markers,
        latest: last
          ? {
              ...this.trendPointPosition(last.time, last.value as number, bounds),
              value: last.value as number,
              state: shows(last.state) ? last.state : "ok",
            }
          : null,
      };
    });
    const events: TrendEvent[] = [];
    for (const { channel, points } of series) {
      let current: TrendEvent | null = null;
      let continues = false;
      for (const point of points) {
        if (point.state === "ok" || (current && current.state !== point.state)) {
          // A change between 警報 and 異常 keeps the same alarm going.
          continues = current !== null && point.state !== "ok";
          if (current) events.push(current);
          current = null;
        }
        if (point.state === "ok") continue;
        if (!current)
          current = {
            id: channel.id,
            name: channel.name,
            unit: this.unit(channel),
            state: point.state,
            start: point.time,
            end: point.time,
            count: 0,
            reason: point.reason ?? "",
            peak: null,
            ongoing: false,
            continued: continues,
            alarmOngoing: false,
            line: null,
            release: null,
          };
        current.end = point.time;
        current.count += 1;
        if (Number.isFinite(point.value)) {
          const value = point.value as number;
          const mid = ((point.high ?? channel.web_hi) + (point.low ?? channel.web_lo)) / 2;
          if (current.peak === null || Math.abs(value - mid) > Math.abs(current.peak - mid)) {
            current.peak = value;
            if (point.reason) current.reason = point.reason;
          }
        }
      }
      if (current) events.push(current);
    }
    // LINE pushes and releases made while each event lasted.
    const recent =
      this.trendMode === "live" ||
      (this.trendHistory !== null &&
        Date.parse(this.trendHistory.to) >= Date.now() - 5 * 60_000);
    for (const event of events) {
      const item = series.find((entry) => entry.channel.id === event.id);
      const lastTime = item?.points.at(-1)?.time;
      event.ongoing =
        recent &&
        event.end === lastTime &&
        !!item &&
        this.underlyingState(item.channel) !== "ok";
    }
    // Group the parts of each alarm; events are in time order per channel.
    const alarms: TrendEvent[][] = [];
    for (const event of events) {
      const last = alarms.at(-1);
      if (event.continued && last && last[0].id === event.id) last.push(event);
      else alarms.push([event]);
    }
    for (const [alarmIndex, parts] of alarms.entries()) {
      const first = parts[0],
        final = parts[parts.length - 1];
      // The channel's next alarm closes this one's release window.
      const next = alarms
        .slice(alarmIndex + 1)
        .find((other) => other[0].id === first.id)?.[0];
      const ongoing = final.ongoing;
      const notices = this.trendNoticesFor(first.id);
      const start = Date.parse(first.start),
        end = ongoing ? Date.now() : Date.parse(final.end);
      const within = (time: string, before: number, after: number) => {
        const at = Date.parse(time);
        return at >= start - before && at <= end + after;
      };
      const pushes = notices.lines.filter((line) => within(line.sentAt, 120_000, 120_000));
      const line =
        (["sent", "failed", "off"] as const)
          .map((status) => pushes.filter((item) => item.status === status).at(-1))
          .find(Boolean) ?? null;
      // A release belongs to the latest alarm that began before it: made
      // while the alarm lasted, or later while it was kept (保留警報) after a
      // limit change made the readings look normal.
      const release =
        notices.releases.find((item) => {
          const at = Date.parse(item.releasedAt);
          return at >= start && (!next || at < Date.parse(next.start));
        }) ?? null;
      for (const part of parts) {
        part.line = line;
        part.release = release;
        part.alarmOngoing = ongoing;
      }
      if (release) {
        // Its abnormal points are drawn as released (white with a red ring).
        const from = Date.parse(first.start),
          to = Date.parse(final.end);
        for (const marker of lines.flatMap((item) => item.markers)) {
          const at = Date.parse(marker.time);
          if (marker.channelId === first.id && at >= from && at <= to)
            marker.release = release;
        }
      }
    }
    events.sort((a, b) => b.start.localeCompare(a.start));
    const markers = lines
      .flatMap((line) => line.markers)
      .sort(
        (a, b) =>
          Date.parse(a.time) - Date.parse(b.time) || a.series - b.series,
      );
    return {
      bounds,
      limits,
      releases,
      lines,
      events: events.filter((event) => shows(event.state)),
      allEvents: events,
      markers,
      points: series.map((item) => item.points),
      alarmPoints: all.filter((point) => point.state === "alarm").length,
      errorPoints: all.filter((point) => point.state === "error").length,
    };
  }
  /** The marker under the pointer, shown with a tooltip. */
  trendHover: TrendMarker | null = null;
  /** The marker the detail dialog shows, kept by channel and time. */
  private trendDetailKey: { channelId: string; time: string } | null = null;
  private trendSwipeX: number | null = null;

  /** Picks the nearest marker, so dense points are still easy to hit. */
  /** Pointer position in the chart's viewBox units, and a 14-pixel reach. */
  private trendPointer(
    event: MouseEvent,
  ): { x: number; y: number; reach: number } | null {
    const svg = event.currentTarget as SVGSVGElement | null;
    const rect = svg?.getBoundingClientRect();
    if (!rect || !rect.width || !rect.height) return null;
    return {
      x: ((event.clientX - rect.left) / rect.width) * 1000,
      y: ((event.clientY - rect.top) / rect.height) * this.trendPlot.height,
      reach: (14 / rect.width) * 1000,
    };
  }
  /** The release line under the pointer, when no abnormal point is closer. */
  trendHoverRelease: TrendReleaseLine | null = null;
  get trendReleaseLines(): TrendReleaseLine[] {
    return this.trendData.releases;
  }
  private trendReleaseAt(event: MouseEvent): TrendReleaseLine | null {
    const pointer = this.trendPointer(event);
    if (!pointer || pointer.y < 22 || pointer.y > 382) return null;
    let best: TrendReleaseLine | null = null,
      bestDistance = pointer.reach / 2;
    for (const line of this.trendData.releases) {
      const distance = Math.abs(line.x - pointer.x);
      if (distance <= bestDistance) {
        best = line;
        bestDistance = distance;
      }
    }
    return best;
  }
  trendReleaseTooltipStyle(line: TrendReleaseLine): Record<string, string> {
    const left = line.x / 10;
    const shiftX = left > 80 ? "calc(-100% - 10px)" : "10px";
    return { left: `${left}%`, top: "12%", transform: `translateX(${shiftX})` };
  }
  clearTrendHover(): void {
    this.trendHover = null;
    this.trendHoverRelease = null;
  }
  private trendMarkerAt(event: MouseEvent): TrendMarker | null {
    const pointer = this.trendPointer(event);
    if (!pointer) return null;
    const { x, y, reach } = pointer;
    let best: TrendMarker | null = null,
      bestDistance = reach * reach;
    for (const marker of this.trendData.markers) {
      const distance = (marker.x - x) ** 2 + (marker.y - y) ** 2;
      if (distance <= bestDistance) {
        best = marker;
        bestDistance = distance;
      }
    }
    return best;
  }
  onTrendPointerMove(event: MouseEvent): void {
    const marker = this.trendMarkerAt(event);
    if (marker !== this.trendHover) this.trendHover = marker;
    const release = marker ? null : this.trendReleaseAt(event);
    if (release !== this.trendHoverRelease) this.trendHoverRelease = release;
  }
  onTrendChartClick(event: MouseEvent): void {
    const marker = this.trendMarkerAt(event);
    if (marker) this.openTrendDetail(marker);
  }
  /** Tooltip position in percent of the chart, flipped near the edges. */
  trendTooltipStyle(marker: TrendMarker): Record<string, string> {
    const left = marker.x / 10,
      top = (marker.y / this.trendPlot.height) * 100;
    const shiftX = left > 80 ? "-100%" : left < 20 ? "0%" : "-50%";
    const below = top < 30;
    return {
      left: `${left}%`,
      top: `${top}%`,
      transform: `translate(${shiftX}, ${below ? "14px" : "calc(-100% - 14px)"})`,
    };
  }
  openTrendDetail(marker: TrendMarker): void {
    this.trendHover = null;
    this.trendDetailKey = { channelId: marker.channelId, time: marker.time };
    setTimeout(() => this.trendDetailDialog?.nativeElement.focus());
  }
  /** Opens the first reading of an event from the 異常事件 table. */
  openTrendEvent(event: TrendEvent): void {
    const marker = this.trendData.markers.find(
      (item) => item.channelId === event.id && item.time === event.start,
    );
    if (marker) this.openTrendDetail(marker);
  }
  /** Only a press on the dimmed backdrop itself closes the dialog. */
  onTrendBackdropMouseDown(event: MouseEvent): void {
    if (event.target === event.currentTarget) this.closeTrendDetail();
  }
  closeTrendDetail(): void {
    this.trendDetailKey = null;
  }
  /** Previous / next stay on the monitoring point being shown. */
  private get trendDetailList(): TrendMarker[] {
    const markers = this.trendData.markers;
    const key = this.trendDetailKey;
    return key
      ? markers.filter((marker) => marker.channelId === key.channelId)
      : [];
  }
  get trendDetailPosition(): { index: number; total: number } {
    const key = this.trendDetailKey;
    const list = this.trendDetailList;
    return {
      index: key
        ? list.findIndex(
            (marker) =>
              marker.channelId === key.channelId && marker.time === key.time,
          )
        : -1,
      total: list.length,
    };
  }
  get trendDetail(): TrendMarker | null {
    const { index } = this.trendDetailPosition;
    return index >= 0 ? this.trendDetailList[index] : null;
  }
  stepTrendDetail(delta: number): void {
    const { index, total } = this.trendDetailPosition;
    const next = this.trendDetailList[Math.max(0, Math.min(total - 1, index + delta))];
    if (next) this.trendDetailKey = { channelId: next.channelId, time: next.time };
  }
  onTrendDetailKey(event: KeyboardEvent): void {
    if (event.key === "ArrowLeft") this.stepTrendDetail(-1);
    else if (event.key === "ArrowRight") this.stepTrendDetail(1);
    else if (event.key === "Escape") this.closeTrendDetail();
    else return;
    event.preventDefault();
  }
  onTrendDetailTouchStart(event: TouchEvent): void {
    this.trendSwipeX = event.touches[0]?.clientX ?? null;
  }
  /** A sideways swipe moves to the previous or next point, like slides. */
  onTrendDetailTouchEnd(event: TouchEvent): void {
    const start = this.trendSwipeX,
      end = event.changedTouches[0]?.clientX;
    this.trendSwipeX = null;
    if (start === null || end === undefined || Math.abs(end - start) < 50) return;
    this.stepTrendDetail(end < start ? 1 : -1);
  }
  /** The run of abnormal readings this marker belongs to. */
  get trendDetailEvent(): TrendEvent | null {
    const marker = this.trendDetail;
    if (!marker) return null;
    return (
      this.trendData.allEvents.find(
        (event) =>
          event.id === marker.channelId &&
          event.state === marker.state &&
          Date.parse(event.start) <= Date.parse(marker.time) &&
          Date.parse(marker.time) <= Date.parse(event.end),
      ) ?? null
    );
  }
  /** How far the reading is past the limit, e.g. "高於上限 1.5 °C". */
  get trendDetailExcess(): string {
    const marker = this.trendDetail;
    if (!marker || marker.value === null) return "";
    const unit = marker.unit ? ` ${marker.unit}` : "";
    if (marker.high !== null && marker.value > marker.high)
      return `高於上限 ${(marker.value - marker.high).toFixed(1)}${unit}`;
    if (marker.low !== null && marker.value < marker.low)
      return `低於下限 ${(marker.low - marker.value).toFixed(1)}${unit}`;
    return "";
  }
  get trendDetailAdvice(): string {
    const marker = this.trendDetail;
    if (!marker) return "";
    if (marker.state === "error")
      return "感應器在這個時間沒有回傳可用的讀值，可能是斷線、電源或感應器故障。請檢查設備與接線；恢復後曲線會接續顯示。";
    if (marker.value !== null && marker.high !== null && marker.value > marker.high)
      return "讀值高於警報上限。請確認冷藏設備的門是否關好、壓縮機與溫控是否正常，必要時移轉存放物品。";
    if (marker.value !== null && marker.low !== null && marker.value < marker.low)
      return "讀值低於警報下限。請確認溫控設定是否過低、出風口是否直吹物品，避免物品結凍。";
    return "這筆讀值被判定為警報，請依原因檢查設備狀態。";
  }
  /** Up to 20 readings on each side of the marker, with its limits. */
  get trendDetailChart(): TrendDetailChart | null {
    const marker = this.trendDetail;
    const points = marker ? this.trendData.points[marker.series] : null;
    if (!marker || !points?.length) return null;
    const from = Math.max(0, marker.point - 20),
      slice = points.slice(from, marker.point + 21);
    const values = slice
      .map((point) => point.value)
      .filter((value): value is number => Number.isFinite(value));
    if (marker.low !== null) values.push(marker.low);
    if (marker.high !== null) values.push(marker.high);
    const min = Math.min(...values),
      max = Math.max(...values);
    const pad = Math.max(0.5, (max - min) * 0.12);
    const top = max + pad,
      bottom = min - pad;
    const x = (index: number) =>
      slice.length > 1 ? 10 + (index / (slice.length - 1)) * 380 : 200;
    const y = (value: number) => 8 + ((top - value) / (top - bottom)) * 94;
    let path = "",
      pen = false;
    const faults: number[] = [];
    slice.forEach((point, index) => {
      if (Number.isFinite(point.value)) {
        path += `${pen ? "L" : "M"}${x(index).toFixed(1)},${y(point.value as number).toFixed(1)}`;
        pen = true;
      } else {
        pen = false;
        faults.push(x(index));
      }
    });
    const at = marker.point - from;
    return {
      path,
      point: marker.value === null ? null : { x: x(at), y: y(marker.value) },
      faults,
      low: marker.low === null ? null : { y: y(marker.low), value: marker.low },
      high: marker.high === null ? null : { y: y(marker.high), value: marker.high },
      from: slice[0].time,
      to: slice[slice.length - 1].time,
    };
  }
  /** Full date and time, for the tooltip and the detail dialog. */
  formatTrendFullTime(value: string): string {
    const date = new Date(value);
    const pad = (item: number) => String(item).padStart(2, "0");
    return `${date.getFullYear()}/${pad(date.getMonth() + 1)}/${pad(date.getDate())} ${this.formatTime(date)}`;
  }
  /**
   * Step lines for the upper and lower limit across the plot, and the band
   * between them. A limit missing from a reading leaves no line.
   */
  private buildTrendLimits(
    channel: SensorChannel,
    steps: Array<{ time?: string; low: number | null; high: number | null }>,
    bounds: TrendBounds,
  ): TrendLimits | null {
    const { left, right } = this.trendPlot;
    const unit = this.unit(channel);
    const xAt = (time?: string) =>
      time ? this.trendPointPosition(time, bounds.minValue, bounds).x : left;
    const line = (key: "low" | "high") => {
      const usable = steps.filter((step) => Number.isFinite(step[key]));
      if (!usable.length) return null;
      let path = "";
      let lastY = 0;
      usable.forEach((step, index) => {
        const y = this.trendPointPosition(step.time ?? "", step[key] as number, bounds).y;
        const x = index === 0 ? left : xAt(step.time);
        path += index === 0 ? `M${x.toFixed(1)},${y.toFixed(1)}` : `H${x.toFixed(1)}V${y.toFixed(1)}`;
        lastY = y;
      });
      path += `H${right.toFixed(1)}`;
      const value = usable[usable.length - 1][key] as number;
      return {
        path,
        y: lastY,
        label: `${key === "high" ? "上限" : "下限"} ${value}${unit ? ` ${unit}` : ""}`,
      };
    };
    const high = line("high"),
      low = line("low");
    if (!high && !low) return null;
    // The band follows the high line forward and the low line back.
    const band =
      high && low
        ? `${high.path}V${low.y.toFixed(1)}${this.reverseStepPath(low.path)}Z`
        : "";
    return { band, high, low };
  }
  /** Walks an "M x,y H.. V.." step path backwards, for closing the band. */
  private reverseStepPath(path: string): string {
    const points: Array<[number, number]> = [];
    let x = 0,
      y = 0;
    for (const [, command, value] of path.matchAll(/([MHV])([-\d.,]+)/g)) {
      if (command === "M") [x, y] = value.split(",").map(Number) as [number, number];
      else if (command === "H") x = Number(value);
      else y = Number(value);
      points.push([x, y]);
    }
    return points
      .reverse()
      .map(([px, py]) => `L${px.toFixed(1)},${py.toFixed(1)}`)
      .join("");
  }
  get trendLimits(): TrendLimits | null {
    return this.trendData.limits;
  }
  trendPath(index: number): string {
    return this.trendData.lines[index]?.path ?? "";
  }
  trendMarkers(index: number): TrendMarker[] {
    return this.trendData.lines[index]?.markers ?? [];
  }
  get trendEvents(): TrendEvent[] {
    return this.trendData.events;
  }
  get trendAbnormalCounts(): { alarm: number; error: number } {
    const data = this.trendData;
    return { alarm: data.alarmPoints, error: data.errorPoints };
  }
  /** Spans longer than a day show the date as well. */
  formatTrendTime(value: string | number, withDate = false): string {
    const date = new Date(value);
    // With a date the chart is not needed, so buildTrend() may call this.
    if (!withDate) {
      const bounds = this.trendData.bounds;
      if (bounds.maxTime - bounds.minTime < 24 * 3600_000)
        return this.formatTime(date);
    }
    const pad = (item: number) => String(item).padStart(2, "0");
    return `${pad(date.getMonth() + 1)}/${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}${
      withDate ? `:${pad(date.getSeconds())}` : ""
    }`;
  }
  /** Plot area in viewBox units; margins grow with the chart font size. */
  get trendPlot(): {
    scale: number;
    left: number;
    right: number;
    height: number;
  } {
    const scale = this.fontSizes.trends / 100;
    return {
      scale,
      left: 20 + 48 * scale,
      right: 1000 - 28 * scale,
      height: 382 + 48 * scale,
    };
  }
  get trendBounds(): TrendBounds {
    return this.trendData.bounds;
  }
  get trendYTicks(): Array<{ y: number; value: number }> {
    const bounds = this.trendBounds;
    return Array.from({ length: 6 }, (_, index) => ({
      y: 22 + index * 72,
      value:
        bounds.maxValue - index * ((bounds.maxValue - bounds.minValue) / 5),
    }));
  }
  get trendXTicks(): Array<{ x: number; label: string }> {
    const bounds = this.trendBounds;
    const { left, right } = this.trendPlot;
    return Array.from({ length: 6 }, (_, index) => {
      const time =
        bounds.minTime + index * ((bounds.maxTime - bounds.minTime) / 5);
      return {
        x: left + index * ((right - left) / 5),
        label: this.formatTrendTime(time),
      };
    });
  }
  trendPointPosition(
    time: string,
    value: number,
    bounds: TrendBounds = this.trendBounds,
  ): { x: number; y: number } {
    const { left, right } = this.trendPlot;
    const timestamp = Date.parse(time);
    const x =
      left +
      (((Number.isFinite(timestamp) ? timestamp : bounds.maxTime) -
        bounds.minTime) /
        (bounds.maxTime - bounds.minTime)) *
        (right - left);
    const y =
      22 +
      ((bounds.maxValue - value) / (bounds.maxValue - bounds.minValue)) * 360;
    return {
      x: Math.max(left, Math.min(right, x)),
      y: Math.max(22, Math.min(382, y)),
    };
  }
  trendLatestPoint(index: number): TrendLatest | null {
    return this.trendData.lines[index]?.latest ?? null;
  }

  private async prepareAlertAudio(): Promise<AudioContext> {
    if (!this.alertAudio || this.alertAudio.state === "closed")
      this.alertAudio = new AudioContext();
    if (this.alertAudio.state === "suspended") await this.alertAudio.resume();
    if (this.alertAudio.state !== "running")
      throw new Error("音訊尚未啟用，請在設定按「測試聲音」");
    return this.alertAudio;
  }

  get hasActiveSoundAlarm(): boolean {
    // A device-side acknowledgement does not mean the physical condition
    // recovered, so it keeps sounding; a Dashboard release with a reason
    // (alarm_release) silences that channel for one minute or until it
    // recovers, whichever comes first.
    return Boolean(
      this.session &&
      this.alarmSnapshotReady &&
      (this.syncError ||
        this.channels.some(
          (channel) =>
            sensorState({ ...channel, web_alarm_ack: false }) !== "ok",
        )),
    );
  }

  private stopAlarmSound(): void {
    window.clearInterval(this.alarmSoundTimer);
    this.alarmSoundTimer = undefined;
    this.alarmSoundTimerMs = 0;
    this.audioGeneration++;
    for (const oscillator of this.activeAlarmOscillators) {
      try {
        oscillator.stop();
      } catch {
        /* Already stopped. */
      }
    }
    this.activeAlarmOscillators.clear();
  }

  private syncAlarmSound(): void {
    if (!this.soundEnabled || !this.hasActiveSoundAlarm) {
      this.stopAlarmSound();
      return;
    }
    const interval = this.soundIntervalSeconds * 1000;
    if (
      this.alarmSoundTimer !== undefined &&
      this.alarmSoundTimerMs === interval
    )
      return;
    const startImmediately = this.alarmSoundTimer === undefined;
    this.stopAlarmSound();
    const play = () => {
      if (!this.soundEnabled || !this.hasActiveSoundAlarm) {
        this.stopAlarmSound();
        return;
      }
      void this.playAlertSound(true)
        .then(() => {
          this.soundMessage = "";
        })
        .catch((error) => {
          this.soundMessage =
            error instanceof Error ? error.message : "警報聲播放失敗";
        });
    };
    this.alarmSoundTimerMs = interval;
    this.alarmSoundTimer = window.setInterval(play, interval);
    if (startImmediately) play();
  }

  private async playAlertSound(automatic = false): Promise<void> {
    if (
      !this.soundEnabled ||
      this.soundStarting ||
      this.activeAlarmOscillators.size ||
      (automatic && !this.hasActiveSoundAlarm)
    )
      return;
    const generation = this.audioGeneration;
    this.soundStarting = true;
    try {
      const context = await this.prepareAlertAudio();
      if (
        !this.soundEnabled ||
        generation !== this.audioGeneration ||
        (automatic && !this.hasActiveSoundAlarm)
      )
        return;
      for (const offset of [0, 0.3, 0.6]) {
        const oscillator = context.createOscillator(),
          gain = context.createGain();
        oscillator.connect(gain);
        gain.connect(context.destination);
        oscillator.frequency.value = 880;
        gain.gain.setValueAtTime(0.1, context.currentTime + offset);
        gain.gain.exponentialRampToValueAtTime(
          0.001,
          context.currentTime + offset + 0.18,
        );
        this.activeAlarmOscillators.add(oscillator);
        oscillator.onended = () => {
          this.activeAlarmOscillators.delete(oscillator);
          oscillator.disconnect();
          gain.disconnect();
        };
        oscillator.start(context.currentTime + offset);
        oscillator.stop(context.currentTime + offset + 0.2);
      }
    } finally {
      this.soundStarting = false;
    }
  }

  private async sendAlertNotification(
    body: string,
    test = false,
  ): Promise<void> {
    if (!this.notificationsEnabled || !this.session) return;
    if (this.db.available) {
      const result = await this.db.notify(this.session.token, body, test);
      if (!result?.sent)
        throw new Error(
          result?.message || "通知介面未就緒，請重新啟動桌面程式",
        );
      return;
    }
    if (!("Notification" in window)) throw new Error("此瀏覽器不支援桌面通知");
    const permission = test
      ? await Notification.requestPermission()
      : Notification.permission;
    if (permission !== "granted")
      throw new Error(
        "尚未允許通知，請在設定按「測試通知」授權，或使用 Electron 桌面版",
      );
    new Notification(test ? "EdgeBox 通知測試" : "EdgeBox 異常警報", {
      body,
      silent: true,
    });
  }

  private async sendLineNotification(
    body: string,
    test = false,
    channels: Array<{ id: string; state: string }> = [],
  ): Promise<string> {
    if (!this.session || !this.db.available) return "";
    // With LINE off, an alarm about channels is still sent through, so the
    // desktop app records "not notified" for them; nothing is pushed.
    if (!test && !this.lineSettings?.enabled && !channels.length) return "";
    const result = await this.db.notifyLine(
      this.session.token,
      body,
      test,
      channels,
    );
    if (result?.skipped) return "";
    if (!result?.sent)
      throw new Error(
        `LINE：${result?.message || "通知介面未就緒，請重新啟動桌面程式"}`,
      );
    return result.message;
  }

  private async emitAlarm(
    body: string,
    channels: Array<{ id: string; state: string }> = [],
  ): Promise<void> {
    const results = await Promise.allSettled([
      this.sendAlertNotification(body),
      this.sendLineNotification(body, false, channels),
    ]);
    this.alertMessage = results
      .filter((result) => result.status === "rejected")
      .map((result) =>
        result.reason instanceof Error
          ? result.reason.message
          : "異常提醒發送失敗",
      )
      .join("；");
  }

  async testSound(): Promise<void> {
    if (!this.soundEnabled) {
      this.testMessage = "請先啟用警報聲音";
      return;
    }
    try {
      await this.playAlertSound();
      this.testMessage = "已播放測試聲音，請確認喇叭音量";
    } catch (error) {
      this.testMessage =
        error instanceof Error ? error.message : "聲音測試失敗";
    }
  }
  async testNotification(): Promise<void> {
    if (!this.notificationsEnabled) {
      this.testMessage = "請先啟用桌面通知";
      return;
    }
    try {
      await this.sendAlertNotification(
        "桌面通知測試：收到此訊息表示通知可正常顯示。",
        true,
      );
      this.testMessage =
        "已送出測試通知；若未顯示，請檢查 Windows 通知與勿擾設定";
    } catch (error) {
      this.testMessage =
        error instanceof Error ? error.message : "通知測試失敗";
    }
  }

  async setAlertEnabled(
    key:
      | "alarms.sound_enabled"
      | "notifications.enabled"
      | "notifications.snapshot_stale_enabled",
    value: boolean,
  ): Promise<void> {
    if (this.alertSettingsSaving) return;
    this.alertSettingsSaving = true;
    this.testMessage = "";
    try {
      if (key === "alarms.sound_enabled" && value)
        void this.prepareAlertAudio().catch(() => {});
      if (await this.saveDatabaseSetting(key, value)) this.alertMessage = "";
    } finally {
      this.alertSettingsSaving = false;
    }
  }

  get canManageLine(): boolean {
    return this.db.available && this.can("settings.notification.line.edit");
  }
  private applyLineSettings(): void {
    const stored = this.appSettings["notifications.line"] as
      | Partial<LineSettings>
      | undefined;
    const next: LineSettings = {
      enabled: stored?.enabled === true,
      channelId: stored?.channelId ?? "",
      recipients: stored?.recipients ?? [],
      hasSecret: stored?.hasSecret === true,
    };
    // Saving another setting must not discard values still being typed.
    if (
      next.channelId !== this.lineSettings.channelId ||
      next.recipients.join() !== this.lineSettings.recipients.join()
    )
      this.lineDraft = {
        ...this.lineDraft,
        channelId: next.channelId,
        recipients: next.recipients.join("\n"),
      };
    this.lineSettings = next;
  }
  setLineEnabled(enabled: boolean): Promise<void> {
    const { channelId, recipients } = this.lineSettings;
    return this.storeLineSettings({
      enabled,
      channelId,
      recipients,
      secret: "",
    });
  }
  async saveLineSettings(): Promise<void> {
    await this.storeLineSettings({
      enabled: this.lineSettings.enabled,
      channelId: this.lineDraft.channelId.trim(),
      recipients: this.lineDraft.recipients.split(/[\s,，]+/).filter(Boolean),
      secret: this.lineDraft.secret.trim(),
    });
  }
  async clearLineSettings(): Promise<void> {
    await this.storeLineSettings({
      enabled: false,
      channelId: "",
      recipients: [],
      secret: "",
    });
  }
  private async storeLineSettings(input: {
    enabled: boolean;
    channelId: string;
    recipients: string[];
    secret: string;
  }): Promise<void> {
    if (!this.session || this.lineSaving) return;
    const previous = this.lineSettings;
    // Lets the switch snap back when the save is refused.
    this.lineSettings = { ...previous, enabled: input.enabled };
    this.lineSaving = true;
    this.lineMessage = "";
    try {
      const settings = await this.db.saveLineSettings(
        this.session.token,
        input,
      );
      if (!settings) throw new Error("LINE 設定介面未就緒，請重新啟動桌面程式");
      this.lineSettings = previous;
      this.appSettings = settings;
      this.applyDatabaseSettings();
      this.lineDraft = {
        channelId: this.lineSettings.channelId,
        recipients: this.lineSettings.recipients.join("\n"),
        secret: "",
      };
      this.lineFailed = false;
      this.lineMessage = input.channelId
        ? "LINE 設定已儲存"
        : "LINE 設定已清除";
    } catch (error) {
      this.lineSettings = previous;
      this.lineFailed = true;
      this.lineMessage = this.lineErrorText(error, "LINE 設定儲存失敗");
    } finally {
      this.lineSaving = false;
    }
  }
  async testLine(): Promise<void> {
    if (this.lineSaving) return;
    this.lineSaving = true;
    this.lineMessage = "";
    try {
      this.lineMessage = await this.sendLineNotification(
        "收到此訊息表示 LINE 通知可正常發送。",
        true,
      );
      this.lineFailed = false;
    } catch (error) {
      this.lineFailed = true;
      this.lineMessage = this.lineErrorText(error, "LINE 測試失敗");
    } finally {
      this.lineSaving = false;
    }
  }
  /** Drops Electron's "Error invoking remote method" prefix. */
  private lineErrorText(error: unknown, fallback: string): string {
    return error instanceof Error
      ? error.message.replace(/^Error invoking remote method '[^']*': Error: /, "")
      : fallback;
  }

  async saveSoundInterval(): Promise<void> {
    const seconds = Number(this.pendingSoundIntervalSeconds);
    if (!Number.isInteger(seconds) || seconds < 1 || seconds > 300) {
      this.soundMessage = "警報聲間隔需為 1～300 的整數秒";
      return;
    }
    if (this.alertSettingsSaving) return;
    this.alertSettingsSaving = true;
    try {
      if (
        await this.saveDatabaseSetting("alarms.sound_interval_seconds", seconds)
      )
        this.soundMessage = "";
    } finally {
      this.alertSettingsSaving = false;
    }
  }

  async addAccount(): Promise<void> {
    const index = this.accounts.length + 1;
    const account: LocalAccount = {
      username: `operator${index}`,
      displayName: `操作員 ${index}`,
      password: "1234",
      role: "Operator",
      roleCode: "operator",
      scope: "CH001-CH100",
      active: true,
    };
    this.permissionFailed = false;
    try {
      if (this.session && this.db.available) {
        const rows = await this.db.saveUser(this.session.token, account);
        if (rows) this.accounts = rows;
      } else {
        this.accounts = [...this.accounts, account];
        this.saveAccounts();
      }
      this.permissionMessage = this.db.available
        ? "帳號已新增"
        : "已新增展示帳號（僅限瀏覽器預覽）";
    } catch (error) {
      this.permissionFailed = true;
      this.permissionMessage =
        error instanceof Error ? error.message : "新增帳號失敗";
    }
  }
  async removeAccount(account: LocalAccount): Promise<void> {
    if (account.username === "admin") return;
    if (this.session && this.db.available && account.id) {
      const rows = await this.db.deleteUser(this.session.token, account.id);
      if (rows) this.accounts = rows;
    } else {
      this.accounts = this.accounts.filter(
        (item) => item.username !== account.username,
      );
      this.saveAccounts();
    }
    this.permissionMessage = `帳號 ${account.username} 已刪除`;
  }
  private async loadDatabaseUsers(): Promise<void> {
    if (!this.session || !this.db.available) return;
    const token = this.session.token;
    const accounts = this.can("users.accounts.list");
    const [rows, roles] = await Promise.all([
      accounts ? this.db.listUsers(token) : undefined,
      accounts || this.can("users.roles.list")
        ? this.db.listRoles(token)
        : undefined,
    ]);
    if (this.session?.token !== token) return;
    if (rows) this.accounts = rows;
    if (roles) this.accountRoles = roles;
  }

  get accountEditingAvailable(): boolean {
    return this.db.available && this.can("users.accounts.edit");
  }
  get accountAccessProtected(): boolean {
    return (
      this.accountDraft?.username === "admin" ||
      this.accountDraft?.username === this.session?.username
    );
  }
  get selectedRoleSummary() {
    return permissionSummary(
      this.accountRoles.find(
        (role) => role.code === this.accountDraft?.roleCode,
      ),
    );
  }
  accountPermissionSummary(account: LocalAccount): string {
    const role = this.accountRoles.find(
      (item) => item.code === account.roleCode,
    );
    if (!role) return "依角色授權";
    const granted = permissionSummary(role).reduce(
      (sum, item) => sum + item.granted,
      0,
    );
    return granted ? `${granted} / ${SELECTABLE_COUNT} 項權限` : "無授權功能";
  }

  async openAccountEditor(
    account: LocalAccount,
    dialog: HTMLDialogElement,
  ): Promise<void> {
    if (this.accountDraft || this.accountSaving) return;
    this.accountEditorElement = dialog;
    this.accountDraft = {
      ...account,
      password: undefined,
      active: account.active !== false && account.active !== 0,
    };
    this.accountEditorError = "";
    this.permissionMessage = "";
    this.accountEditorLoading = true;
    window.setTimeout(() => {
      if (this.accountDraft && !dialog.open) dialog.showModal();
    }, 0);
    try {
      if (!this.accountEditingAvailable || !this.session)
        throw new Error(
          "請使用 Electron 桌面版及具備帳號管理權限的帳號進行編輯。",
        );
      const roles = await this.db.listRoles(this.session.token);
      if (!roles?.length) throw new Error("角色資料讀取失敗，請關閉視窗後重試");
      this.accountRoles = roles;
    } catch (error) {
      this.accountEditorError =
        error instanceof Error ? error.message : "角色資料讀取失敗";
    } finally {
      this.accountEditorLoading = false;
    }
  }

  closeAccountEditor(): void {
    if (this.accountSaving) return;
    this.accountEditorElement?.close();
    this.accountDraft = null;
  }

  async saveAccountEdit(): Promise<void> {
    if (
      !this.accountDraft ||
      !this.session ||
      !this.accountEditingAvailable ||
      this.accountSaving ||
      this.accountEditorLoading
    )
      return;
    const input = {
      ...this.accountDraft,
      displayName: this.accountDraft.displayName.trim(),
      phone: this.accountDraft.phone?.trim() ?? "",
      email: this.accountDraft.email?.trim() ?? "",
      scope: this.accountDraft.scope.trim() || "all",
    };
    if (!input.displayName) {
      this.accountEditorError = "請輸入顯示名稱";
      return;
    }
    if (!this.accountRoles.some((role) => role.code === input.roleCode)) {
      this.accountEditorError = "請選擇有效角色";
      return;
    }
    this.accountSaving = true;
    this.accountEditorError = "";
    try {
      const rows = await this.db.saveUser(this.session.token, input);
      if (!rows) throw new Error("帳號儲存介面尚未就緒");
      this.accounts = rows;
      if (input.username === this.session.username)
        this.session.displayName = input.displayName;
      this.permissionFailed = false;
      this.permissionMessage = `已儲存 ${input.username} 的帳號設定`;
      this.accountSaving = false;
      this.closeAccountEditor();
    } catch (error) {
      this.accountEditorError =
        error instanceof Error ? error.message : "帳號儲存失敗";
    } finally {
      this.accountSaving = false;
    }
  }
  private loadAccounts(): LocalAccount[] {
    const defaults: LocalAccount[] = [
      {
        username: "admin",
        displayName: "系統管理員",
        password: "SGS@1234",
        role: "Administrator",
        roleCode: "administrator",
        scope: "全部通道",
      },
      {
        username: "operator1",
        displayName: "操作員 1",
        password: "1234",
        role: "Operator",
        roleCode: "operator",
        scope: "CH001-CH100",
      },
      {
        username: "guest",
        displayName: "訪客",
        password: "",
        role: "Guest",
        roleCode: "guest",
        scope: "唯讀",
      },
    ];
    try {
      return (
        (JSON.parse(
          localStorage.getItem("edge-angular-accounts") ?? "",
        ) as LocalAccount[]) || defaults
      );
    } catch {
      return defaults;
    }
  }
  private saveAccounts(): void {
    localStorage.setItem(
      "edge-angular-accounts",
      JSON.stringify(this.accounts),
    );
  }

  get databaseStatusLabel(): string {
    return {
      checking: "檢查中",
      connected: "已連線",
      disconnected: "連線異常",
      browser: "未連線（瀏覽器模式）",
    }[this.databaseState];
  }

  get canCleanupDatabase(): boolean {
    return (
      this.databaseState === "connected" &&
      !this.databaseCleaning &&
      this.can("settings.database.database.cleanup")
    );
  }

  async checkDatabaseConnection(): Promise<void> {
    if (!this.db.available) {
      this.databaseState = "browser";
      return;
    }
    if (this.databaseChecking || this.databaseCleaning) return;
    this.databaseChecking = true;
    let timeout: number | undefined;
    try {
      const status = await Promise.race([
        this.db.status(),
        new Promise<never>((_resolve, reject) => {
          timeout = window.setTimeout(
            () => reject(new Error("資料庫連線檢查逾時")),
            5000,
          );
        }),
      ]);
      if (!status) throw new Error("資料庫介面尚未就緒，請重新啟動桌面程式");
      this.databaseState = status.connected ? "connected" : "disconnected";
      this.databaseCheckedAt = status.checkedAt;
      this.databaseError = status.error ?? "";
    } catch (error) {
      this.databaseState = "disconnected";
      this.databaseCheckedAt = new Date().toISOString();
      this.databaseError =
        error instanceof Error ? error.message : "無法連線 SQLite";
    } finally {
      window.clearTimeout(timeout);
      this.databaseChecking = false;
    }
  }

  async cleanupDatabase(): Promise<void> {
    if (!this.canCleanupDatabase || !this.session) return;
    this.databaseCleaning = true;
    this.databaseCleanupMessage = "";
    this.databaseCleanupFailed = false;
    try {
      const result = await this.db.cleanupHistory(this.session.token);
      if (!result) throw new Error("資料庫清理介面尚未就緒");
      if (result.canceled) {
        this.databaseCleanupMessage = "已取消清理，資料未變更。";
        return;
      }
      this.channelPage = 1;
      this.reportRows = [];
      this.reportTotal = 0;
      this.reportMessage = "";
      this.databaseCleanupMessage = `已清理 ${result.readingsDeleted} 筆感測歷史、${result.logsDeleted} 筆同步紀錄。${result.warning || "已完成空間整理。"} 自動同步將繼續新增資料。`;
    } catch (error) {
      this.databaseCleanupFailed = true;
      this.databaseCleanupMessage =
        error instanceof Error ? error.message : "清理失敗，請稍後再試";
    } finally {
      this.databaseCleaning = false;
      await this.checkDatabaseConnection();
    }
  }

  async setCardSize(percent: number): Promise<void> {
    if (this.cardSizeSaving) return;
    const previous = this.cardSize;
    this.cardSize = percent;
    applyCardSize(percent);
    this.cardSizeSaving = true;
    this.cardSizeMessage = "";
    this.cardSizeFailed = !(await this.saveDatabaseSetting(
      "ui.card_size",
      percent,
    ));
    this.cardSizeSaving = false;
    if (this.cardSizeFailed) {
      this.cardSize = previous;
      applyCardSize(previous);
    }
    this.cardSizeMessage = this.settingsMessage || "卡片大小儲存失敗";
  }
  async setCardHover(percent: number): Promise<void> {
    if (this.cardSizeSaving) return;
    const previous = this.cardHover;
    this.cardHover = percent;
    applyCardHover(percent);
    this.cardSizeSaving = true;
    this.cardSizeMessage = "";
    this.cardSizeFailed = !(await this.saveDatabaseSetting(
      "ui.card_hover",
      percent,
    ));
    this.cardSizeSaving = false;
    if (this.cardSizeFailed) {
      this.cardHover = previous;
      applyCardHover(previous);
    }
    this.cardSizeMessage = this.settingsMessage || "滑鼠移入效果儲存失敗";
  }
  /** Live preview while dragging in the color picker; saved on change. */
  previewReadingColor(kind: ReadingColorKind, color: string): void {
    applyReadingColors({ ...this.readingColors, [kind]: color });
  }
  async setReadingColors(colors: ReadingColors): Promise<void> {
    if (this.cardSizeSaving) return;
    const previous = this.readingColors;
    this.readingColors = colors;
    applyReadingColors(colors);
    this.cardSizeSaving = true;
    this.cardSizeMessage = "";
    this.cardSizeFailed = !(await this.saveDatabaseSetting(
      "ui.reading_colors",
      colors,
    ));
    this.cardSizeSaving = false;
    if (this.cardSizeFailed) {
      this.readingColors = previous;
      applyReadingColors(previous);
    }
    this.cardSizeMessage = this.settingsMessage || "讀值顏色儲存失敗";
  }
  setReadingColor(kind: ReadingColorKind, color: string): Promise<void> {
    return this.setReadingColors(
      parseReadingColors({ ...this.readingColors, [kind]: color }),
    );
  }
  /** Pick a color from anywhere on screen. */
  async pickReadingColor(kind: ReadingColorKind): Promise<void> {
    const EyeDropper = (
      window as unknown as {
        EyeDropper?: new () => { open(): Promise<{ sRGBHex: string }> };
      }
    ).EyeDropper;
    if (!EyeDropper || this.cardSizeSaving) return;
    try {
      const { sRGBHex } = await new EyeDropper().open();
      await this.setReadingColor(kind, sRGBHex);
    } catch {
      // Esc closes the eyedropper without a color.
    }
  }
  get readingColorsAreDefault(): boolean {
    return (
      this.readingColors.normal === DEFAULT_READING_COLORS.normal &&
      this.readingColors.alarm === DEFAULT_READING_COLORS.alarm
    );
  }
  /** One save at a time: each setter ignores clicks while saving. */
  async resetCardDisplay(): Promise<void> {
    if (this.cardSize !== DEFAULT_CARD_SIZE)
      await this.setCardSize(DEFAULT_CARD_SIZE);
    if (!this.cardSizeFailed && this.cardHover !== DEFAULT_CARD_HOVER)
      await this.setCardHover(DEFAULT_CARD_HOVER);
    if (!this.cardSizeFailed && !this.readingColorsAreDefault)
      await this.setReadingColors({ ...DEFAULT_READING_COLORS });
  }
  get fontSizesAreDefault(): boolean {
    return FONT_SIZE_AREAS.every(
      ({ key }) => this.fontSizes[key] === DEFAULT_FONT_SIZES[key],
    );
  }
  setFontSize(area: FontSizeArea, percent: number): Promise<void> {
    return this.saveFontSizes({ ...this.fontSizes, [area]: percent });
  }
  resetFontSizes(): Promise<void> {
    return this.saveFontSizes({ ...DEFAULT_FONT_SIZES });
  }
  private async saveFontSizes(sizes: FontSizes): Promise<void> {
    if (this.fontSizeSaving) return;
    const previous = this.fontSizes;
    this.fontSizes = sizes;
    applyFontSizes(sizes);
    this.fontSizeSaving = true;
    this.fontSizeMessage = "";
    this.fontSizeFailed = !(await this.saveDatabaseSetting(
      "ui.font_sizes",
      sizes,
    ));
    this.fontSizeSaving = false;
    if (this.fontSizeFailed) {
      this.fontSizes = previous;
      applyFontSizes(previous);
    }
    this.fontSizeMessage = this.settingsMessage || "字級儲存失敗";
  }

  get brandTitlesAreDefault(): boolean {
    return [this.brandTitles, this.brandTitlesDraft].every(
      ({ title, subtitle }) =>
        title === DEFAULT_BRAND_TITLES.title &&
        subtitle === DEFAULT_BRAND_TITLES.subtitle,
    );
  }
  resetBrandTitles(): Promise<void> {
    this.brandTitlesDraft = { ...DEFAULT_BRAND_TITLES };
    return this.saveBrandTitles();
  }
  async saveBrandTitles(): Promise<void> {
    if (this.brandTitlesSaving) return;
    const clean = (text: string) => text.trim().replace(/\s+/g, " ");
    const titles = {
      title: clean(this.brandTitlesDraft.title),
      subtitle: clean(this.brandTitlesDraft.subtitle),
    };
    if (!titles.title) {
      this.brandTitlesFailed = true;
      this.brandTitlesMessage = "請輸入專案名稱";
      return;
    }
    this.brandTitlesSaving = true;
    this.brandTitlesMessage = "";
    this.brandTitlesFailed = !(await this.saveDatabaseSetting(
      "ui.titles",
      titles,
    ));
    this.brandTitlesSaving = false;
    if (!this.brandTitlesFailed) this.brandTitlesDraft = { ...titles };
    this.brandTitlesMessage = this.settingsMessage || "標題儲存失敗";
  }
  async selectBrandImage(key: BrandImageKey, event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    // Lets the same file be picked again after a failure.
    input.value = "";
    if (file) await this.saveBrandImage(key, () => readBrandImage(key, file));
  }
  resetBrandImage(key: BrandImageKey): Promise<void> {
    return this.saveBrandImage(key, async () => ({ url: "", opaque: false }));
  }
  async setLogoStyle(style: LogoStyle): Promise<void> {
    const previous = this.logoStyle;
    this.logoStyle = style;
    if (!(await this.saveLogoOption("ui.logo_style", style)))
      this.logoStyle = previous;
  }
  async setLogoSize(size: LogoSize): Promise<void> {
    const previous = this.logoSize;
    this.logoSize = size;
    if (!(await this.saveLogoOption("ui.logo_size", size)))
      this.logoSize = previous;
  }
  private async saveLogoOption(key: string, value: string): Promise<boolean> {
    const image = this.brandImages.sidebar;
    if (image.saving) return false;
    image.saving = true;
    image.message = "";
    image.failed = !(await this.saveDatabaseSetting(key, value));
    image.saving = false;
    image.message = this.settingsMessage || "Logo 設定儲存失敗";
    return !image.failed;
  }
  /** Picks a style that keeps the sidebar logo visible after an image change. */
  private async sidebarStyleAfter(
    key: "logo" | "sidebar",
    url: string,
    opaque: boolean,
  ): Promise<LogoStyle> {
    if (key === "sidebar") {
      if (url) return opaque ? "light" : "original";
      const followed = this.brandImages.logo.url;
      return followed && (await isOpaqueImage(followed))
        ? "light"
        : DEFAULT_LOGO_STYLE;
    }
    if (this.brandImages.sidebar.url) return this.logoStyle;
    if (!url) return DEFAULT_LOGO_STYLE;
    return opaque && this.logoStyle === "inverse" ? "light" : this.logoStyle;
  }
  private async saveBrandImage(
    key: BrandImageKey,
    read: () => Promise<{ url: string; opaque: boolean }>,
  ): Promise<void> {
    const image = this.brandImages[key];
    const { setting, label } = BRAND_IMAGES[key];
    if (image.saving) return;
    image.saving = true;
    image.message = "";
    try {
      const { url, opaque } = await read();
      image.failed = !(await this.saveDatabaseSetting(setting, url));
      let note = "";
      if (key !== "background" && !image.failed) {
        const style = await this.sidebarStyleAfter(key, url, opaque);
        if (style !== this.logoStyle) {
          image.failed = !(await this.saveDatabaseSetting(
            "ui.logo_style",
            style,
          ));
          if (opaque) note = "；此圖沒有透明背景，側邊選單改用白底";
        }
        if (
          key === "sidebar" &&
          !url &&
          !image.failed &&
          this.logoSize !== DEFAULT_LOGO_SIZE
        )
          image.failed = !(await this.saveDatabaseSetting(
            "ui.logo_size",
            DEFAULT_LOGO_SIZE,
          ));
      }
      image.message = this.settingsMessage
        ? this.settingsMessage + (image.failed ? "" : note)
        : `${label}儲存失敗`;
    } catch (error) {
      image.failed = true;
      image.message =
        error instanceof Error ? error.message : `${label}儲存失敗`;
    } finally {
      image.saving = false;
    }
  }

  async saveDatabaseSetting(key: string, value: unknown): Promise<boolean> {
    if (!this.session) return false;
    if (!this.db.available) {
      if (
        ![
          "alarms.sound_enabled",
          "alarms.sound_interval_seconds",
          "notifications.enabled",
          "notifications.snapshot_stale_enabled",
          "api.poll_interval_ms",
          "alarms.release_reasons",
          "ui.font_sizes",
          "ui.titles",
          "ui.logo",
          "ui.sidebar_logo",
          "ui.logo_size",
          "ui.logo_style",
          "ui.login_background",
          "ui.card_layouts",
          "ui.card_size",
          "ui.card_hover",
          "ui.reading_colors",
        ].includes(key)
      )
        return false;
      this.appSettings[key] = value;
      this.applyDatabaseSettings();
      this.settingsMessage = "設定已套用（瀏覽器預覽，僅本次有效）";
      return true;
    }
    this.settingsMessage = "";
    try {
      const settings = await this.db.saveSetting(
        this.session.token,
        key,
        value,
      );
      if (settings) {
        this.appSettings = settings;
        this.applyDatabaseSettings();
        this.settingsMessage = "設定已儲存";
        // Recompute the card MIN/AVG/MAX now instead of at the next sync.
        if (key === "report.stats_window_minutes") void this.refreshData(false);
        return true;
      }
    } catch (error) {
      this.settingsMessage =
        error instanceof Error ? error.message : "設定儲存失敗";
    }
    return false;
  }
}
