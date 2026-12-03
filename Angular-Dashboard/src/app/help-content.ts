/**
 * 「使用說明」選單的手冊內容與互動導覽。
 *
 * 維護規則：新增、調整或移除任何畫面功能時，請同步更新本檔：
 *  1. 修改對應章節的說明文字（sections）。
 *  2. 若畫面元素的 class／data-card 改名，更新導覽步驟的 target；
 *     tests/help-content.test.cjs 會檢查 target 是否仍存在於畫面範本。
 *  3. 在 HELP_CHANGELOG 最上方加一筆更新紀錄，並更新 HELP_UPDATED。
 */
import type { ViewKey } from "./dashboard.model";

export type HelpSettingsTab =
  | "theme"
  | "data"
  | "database"
  | "alarm"
  | "notification";
export type HelpPermissionTab = "accounts" | "roles";

export interface HelpTourStep {
  /** CSS selector of the element to highlight. */
  target: string;
  title: string;
  text: string;
  /** Page to show before highlighting. */
  view?: ViewKey;
  settingsTab?: HelpSettingsTab;
  permissionTab?: HelpPermissionTab;
  /** Opens a sensor's detail dialog first (the first alarm when there is one). */
  openSensor?: boolean;
  /** Skipped for accounts without this permission. */
  permission?: string;
}

export interface HelpSection {
  heading: string;
  text?: string;
  /** Numbered how-to steps. */
  steps?: string[];
  bullets?: string[];
  tip?: string;
}

export interface HelpChapter {
  id: string;
  title: string;
  icon: string;
  summary: string;
  /** Page the chapter explains; offers「前往此功能」. */
  view?: ViewKey;
  /** Shown as「未開放」when the account lacks it. */
  permission?: string;
  sections: HelpSection[];
  tour?: HelpTourStep[];
}

export interface HelpChange {
  date: string;
  items: string[];
}

export const HELP_UPDATED = "2026-12-03";

export const HELP_CHAPTERS: HelpChapter[] = [
  {
    id: "start",
    title: "快速開始",
    icon: "explore",
    summary: "第一次使用？先認識畫面配置、選單與登入登出。",
    sections: [
      {
        heading: "登入",
        steps: [
          "輸入帳號（不分大小寫）與密碼（區分大小寫）。",
          "按「登入系統」。系統會依您的角色，只顯示被授權的選單與按鈕。",
          "若顯示「帳號或密碼錯誤」，請確認大小寫；帳號被停用時也無法登入，請聯絡管理員。",
        ],
      },
      {
        heading: "畫面配置",
        bullets: [
          "左側選單：切換儀錶板、趨勢圖、報表資料、警報紀錄、帳號權限、操作紀錄、設定與使用說明。",
          "頂部標題列：顯示目前頁面名稱；儀錶板會另外顯示警報狀態列與即時時鐘。",
          "右上角「？」：在目前頁面直接開始導覽，逐一介紹這一頁的功能。",
          "左側「使用說明」：完整操作手冊、搜尋與常見問題。",
          "左下角：目前登入的人員與角色，旁邊是登出按鈕。",
        ],
      },
      {
        heading: "互動導覽怎麼用",
        text: "有兩種開始方式：在任何頁面按右上角「？」，會直接在這一頁逐一框出功能並說明；或在使用說明各章節按「開始互動導覽」。",
        bullets: [
          "按「下一步」或鍵盤 → 繼續；按「上一步」或 ← 返回。",
          "從「？」開始的導覽，結束後會回到原本的頁面與分頁，可以直接接著操作。",
          "從使用說明開始的導覽，結束後會回到剛才閱讀的章節與位置，可以接著往下看。",
          "看完想直接操作，請按章節上方的「前往此功能」。",
          "您的帳號沒有開放的功能會自動略過。",
        ],
      },
      {
        heading: "登出",
        text: "按左下角的登出圖示。登出後警報聲會停止；離開座位前建議登出，避免他人用您的權限操作。",
      },
    ],
    tour: [
      {
        target: ".sidebar-nav",
        title: "主選單",
        text: "從這裡切換各功能頁。只會出現您的角色被授權的選單。",
      },
      {
        target: ".topbar-help",
        title: "本頁導覽",
        text: "不確定怎麼操作時，在任何頁面按這裡，就會像現在這樣逐一介紹這一頁的功能。",
      },
      {
        target: ".sidebar-user",
        title: "登入人員與登出",
        text: "顯示目前登入的人員與角色；右邊的按鈕可以登出。",
      },
    ],
  },
  {
    id: "overview",
    title: "儀錶板",
    icon: "speed",
    view: "overview",
    permission: "dashboard.view",
    summary: "所有監測點的即時讀值與狀態，一眼看出哪裡異常。",
    sections: [
      {
        heading: "看懂狀態顏色",
        bullets: [
          "綠色「正常」：讀值在警報範圍內。",
          "紅色「警報」：讀值超出上限或低於下限，卡片會寫出原因。",
          "灰色「異常」：感應器斷線或讀不到值。",
        ],
      },
      {
        heading: "頂部警報狀態列與統計卡",
        text: "有警報時頂部會出現紅色狀態列；下方四張卡片分別是正常、警報、Sensor 異常的數量，以及自動更新倒數。",
        steps: [
          "點狀態列或任一張數量卡片，下方感應器會立即篩選成該狀態。",
          "資料每 60 秒自動更新一次，「自動更新」卡片會倒數剩餘秒數，倒數到 0 自動取得最新數值。",
        ],
      },
      {
        heading: "搜尋與篩選",
        steps: [
          "在搜尋框輸入編號或名稱，例如「CH012」或「冷凍」。",
          "用「全部類型」選單只看溫度或濕度等特定類型的監測點。",
          "用「全部狀態」選單只看正常、警報或異常。",
          "監測點超過 50 個時，用左側的「1–50、51–100…」切換分頁。",
          "資料每 60 秒自動更新，不需要手動刷新。",
        ],
      },
      {
        heading: "三種展示模式",
        bullets: [
          "精簡：一次看最多點位，適合巡檢總覽。",
          "詳細：卡片多顯示 Min、Avg、Max（資料區間內的最低、平均、最高）；滑鼠移到時鐘圖示可看目前的資料區間。",
          "全螢幕：投放到大螢幕或監控牆，按 Esc 離開。",
        ],
        tip: "卡片大小、字級與讀值顏色可在「設定 → 主題設定」調整，讓監控牆遠看也清楚。",
      },
      {
        heading: "查看單一監測點",
        text: "點卡片上的名稱即可開啟「通道詳細視窗」，請參考下一章。",
      },
    ],
    tour: [
      {
        view: "overview",
        target: ".topbar-status-slot",
        title: "警報狀態列",
        text: "有警報時整條變紅並顯示數量，點一下就篩出警報監測點。",
        permission: "dashboard.status-bar",
      },
      {
        view: "overview",
        target: ".summary-grid",
        title: "狀態統計卡",
        text: "正常／警報／異常數量與自動更新倒數。點數量卡片即可篩選；倒數卡片顯示距離下次自動更新的秒數。",
      },
      {
        view: "overview",
        target: ".sensor-filters",
        title: "搜尋與篩選",
        text: "依編號或名稱搜尋，也可依類型、狀態篩選。",
        permission: "dashboard.toolbar",
      },
      {
        view: "overview",
        target: ".range-tabs",
        title: "分頁",
        text: "每頁顯示 50 個監測點，點這裡切換。",
        permission: "dashboard.toolbar",
      },
      {
        view: "overview",
        target: ".display-mode-picker",
        title: "展示模式",
        text: "切換精簡、詳細或全螢幕。",
        permission: "dashboard.sensors",
      },
      {
        view: "overview",
        target: ".sensor-grid .sensor-card",
        title: "感應器卡片",
        text: "上方顏色代表狀態，中間是即時讀值，下方是正常值範圍；點卡片任一處即可開啟通道設定。",
        permission: "dashboard.sensors",
      },
    ],
  },
  {
    id: "sensor",
    title: "通道詳細視窗",
    icon: "monitor_heart",
    view: "overview",
    permission: "sensor.detail",
    summary:
      "查看單一監測點的統計、更改名稱、設定個別上下限、解除警報與下載紀錄。",
    sections: [
      {
        heading: "開啟方式",
        text: "在儀錶板點感應器卡片（滑鼠移上去會變成手指），或在報表資料點表格中的通道編號、名稱。",
      },
      {
        heading: "視窗內容",
        bullets: [
          "即時讀值與狀態，警報時會說明超出上限或低於下限。",
          "區間統計：資料區間內的最低（MIN）、平均（AVG）、最高（MAX），區間可在「設定 → 資料設定 → 資料區間」調整。",
          "警報範圍：顯示目前使用「預設值」或「個別設定」。",
          "右上角下載按鈕：匯出這個監測點的解除警報紀錄。",
          "右上角趨勢圖按鈕：直接切到趨勢圖的即時畫面，只顯示這個監測點的曲線、異常點與上下限；要看過去可再按「歷史查詢」。",
        ],
      },
      {
        heading: "更改感應器名稱",
        steps: [
          "在儀錶板點感應器卡片，開啟通道詳細視窗。",
          "按名稱旁的鉛筆圖示，輸入新名稱（最多 40 個字）。",
          "按打勾或 Enter 儲存；按 X 或 Esc 取消。",
          "改過名稱後，標題下方會顯示「設備原名」；按「恢復原名」即可改回設備原本的名稱。",
        ],
        tip: "新名稱會用在儀錶板、趨勢圖、報表與匯出，設備同步也不會覆蓋。需要「更改感應器名稱」權限，預設只有管理員有；管理員可在「帳號權限 → 角色 → 通道詳細視窗」勾選開放給其他角色。",
      },
      {
        heading: "設定個別上下限",
        steps: [
          "在「下限」「上限」輸入數值（下限必須小於上限）。",
          "按「儲存個別設定」。之後刷新、同步或重新開機都不會被覆蓋。",
          "若儲存後警報狀態會改變，系統會先跳出「警報狀態將變更」請您確認。",
          "想回到所屬類型的預設範圍，按「恢復預設值」。",
        ],
        tip: "冷凍、冷藏、常溫的合理範圍不同，建議依實際用途個別設定。",
      },
    ],
    tour: [
      {
        view: "overview",
        openSensor: true,
        target: ".sensor-rename-button",
        title: "更改名稱",
        text: "按鉛筆圖示即可替這個感應器取名，例如「冷藏櫃 A」；儲存後各頁面都會使用新名稱。",
        permission: "sensor.rename",
      },
      {
        view: "overview",
        openSensor: true,
        target: ".sensor-modal-reading",
        title: "即時讀值",
        text: "大字顯示目前讀值與狀態；警報時會寫出原因。",
        permission: "sensor.reading",
      },
      {
        view: "overview",
        openSensor: true,
        target: ".sensor-stats",
        title: "區間統計",
        text: "資料區間內（預設最近 15 分鐘）的最低、平均與最高值。",
        permission: "sensor.stats",
      },
      {
        view: "overview",
        openSensor: true,
        target: ".sensor-settings-form",
        title: "警報範圍",
        text: "輸入下限、上限後按「儲存個別設定」；「恢復預設值」回到類型預設範圍。警報時這裡也有「解除警報」按鈕。",
        permission: "sensor.limits",
      },
    ],
  },
  {
    id: "trends",
    title: "趨勢圖",
    icon: "trending_up",
    view: "trends",
    permission: "trends.view",
    summary: "同時比較多個監測點的即時曲線，也能查詢過去一段時間的曲線並標示警報、異常點。",
    sections: [
      {
        heading: "比較多個監測點",
        steps: [
          "有溫度、濕度等多種類型時，圖表右上角（或通道清單上方）會出現「溫度／濕度」切換鈕；圖表一次只顯示一種類型，標題、縱軸單位與上下限都會跟著換。",
          "每種類型各自記住選了哪些通道，切換回來時還在。",
          "按圖表上方的「選擇通道」下拉框，開啟通道清單。",
          "清單只列出目前類型的通道；可輸入編號或名稱搜尋，或依狀態篩選，勾選要比較的通道，最多 8 個（選滿後其他通道會暫時無法勾選）。",
          "按「自動選取」會在目前類型中優先選警報、異常的通道，再依編號補滿 8 個；按「全部取消」清除已選。",
          "按 ×、按 Esc 或點清單外面即可關閉；已選的通道會以彩色標籤顯示在下拉框中，圖表以相同顏色顯示，線尾標示最新值。",
          "點圖例上的 × 可移除該監測點；點名稱前的心電圖示，會切到儀錶板並開啟該監測點的通道詳細視窗。",
          "有人解除警報時，圖上會在解除的時間畫一條藍色虛線，上方標「解除」；滑鼠移到線上可看監測點、解除理由、解除人與時間。",
          "只選一個監測點時，圖上會以紅色虛線標出警報上限、下限，並把中間的正常範圍淡淡標色；歷史查詢會依當時的上下限畫出（期間改過上下限，線會跟著變）。",
        ],
      },
      {
        heading: "控制列",
        bullets: [
          "即時：圖表跟著每次更新移動，標題顯示「即時資料」；可在左側下拉選單選擇保留點數（30～500 點），圖上最多顯示最近這麼多筆讀值。剛開始累積的資料不足時，旁邊的黃色標籤會顯示「已累積 幾點 / 保留點數」。",
          "即時模式右側的自動更新倒數和儀錶板一樣倒數到下次更新（滑鼠停在上面可看更新間隔）：圓環走滿一圈就會取得新資料，旁邊顯示上次更新時間；點一下可查看自動更新說明。",
          "歷史查詢：查看過去一段時間的曲線，標題顯示「歷史資料」，畫面不會被即時更新打斷。",
          "標示異常點：用右側的下拉選單選擇圖上要標出「警報與異常」、只標警報、只標異常，或不標示。",
        ],
      },
      {
        heading: "查詢過去一段時間",
        steps: [
          "在控制列按「歷史查詢」。",
          "按「近 1 小時」「近 6 小時」「近 24 小時」「近 7 天」快速查詢；或自行填入開始、結束時間後按「查詢」。",
          "在「選擇通道」勾選或取消監測點時，圖表會自動重新查詢。",
          "要回到即時畫面，按「即時」。",
        ],
        bullets: [
          "查詢區間最長 31 天；時間超過一天時，時間軸會顯示日期。",
          "資料點很多時，圖表會自動精簡，但警報與異常點一定會保留顯示。",
        ],
      },
      {
        heading: "看懂異常點與異常事件",
        bullets: [
          "紅色圓點：讀值超出警報上下限（警報）；最新一筆讀值若是警報，線尾的點與數值也會變成紅色（異常則為灰色三角形）。",
          "灰色三角形：感應器異常或沒有讀值，標在圖表底部，曲線在這段會中斷。",
          "白點紅框（或白色三角形）：已經有人解除的警報（異常）點；滑鼠移上會多顯示解除理由、解除人與時間。",
          "滑鼠移到標記附近，會出現黑底提示框，顯示監測點、時間、讀值與原因；點很密集時，會自動選最靠近滑鼠的那一點。",
          "點一下標記，開啟「異常點詳細說明」：顯示讀值、超出上下限多少、前後讀值小圖、所屬異常事件、LINE 通知與解除狀態，以及處理建議。",
          "在詳細說明視窗按「上一個」「下一個」（或鍵盤左右鍵、手機左右滑動）依時間切換同一個監測點的上一個或下一個異常點；中間的數字表示目前是這個監測點的第幾個異常點。",
          "圖表右上角顯示警報點與異常點的數量。",
          "圖表下方的「異常事件」把連續的警報或異常合併成一筆，列出開始、結束時間、筆數、最高（最低）值、原因、LINE 通知與解除狀態；點任一列可開啟該事件第一筆的詳細說明。",
          "警報點依讀值當時記錄的狀態判斷：之後即使調寬上下限，原本的警報點仍會標示（瀏覽器預覽沒有紀錄，改用目前的上下限判斷）。",
          "修改上下限後才解除的警報，解除會算在修改前那一次警報上，那些點也會改成白點紅框。",
        ],
      },
    ],
    tour: [
      {
        view: "trends",
        target: ".trend-toolbar",
        title: "時間查詢列",
        text: "切換「即時」或「歷史查詢」；歷史查詢可選快速時段或自訂開始、結束時間，並選擇要標示的異常點。",
        permission: "trends.toolbar",
      },
      {
        view: "trends",
        target: ".trend-channel-panel",
        title: "選擇通道",
        text: "按下拉框開啟通道清單：可搜尋、依狀態篩選、按「自動選取」，勾選要比較的監測點，最多 8 個。",
        permission: "trends.channels",
      },
      {
        view: "trends",
        target: ".trend-chart-panel",
        title: "曲線與異常點",
        text: "每條線一種顏色，線尾顯示最新值；紅點是警報、灰色三角形是異常，下方「異常事件」列出每段異常的時間與原因。",
        permission: "trends.chart",
      },
    ],
  },
  {
    id: "reports",
    title: "報表資料",
    icon: "table_view",
    view: "channels",
    permission: "reports.view",
    summary: "查詢歷史紀錄，並匯出 Excel 可直接開啟的 CSV 檔。",
    sections: [
      {
        heading: "查詢歷史資料",
        steps: [
          "輸入通道或名稱關鍵字後按 Enter。",
          "選擇狀態（全部／正常／警報／異常）。",
          "選擇起始日期與結束日期。",
          "按「刷新」會保留條件、回到第一頁重新查詢。",
        ],
      },
      {
        heading: "匯出報表",
        steps: [
          "先設定好查詢條件。",
          "按「匯出 CSV」並選擇存檔位置。",
        ],
        tip: "匯出的是所有符合條件的資料，不只目前這一頁；Excel 開啟中文不會亂碼。",
      },
      {
        heading: "瀏覽結果",
        text: "表格下方可切換每頁 25／50／100 筆與上一頁、下一頁。點通道編號或名稱可開啟通道詳細視窗。",
      },
    ],
    tour: [
      {
        view: "channels",
        target: ".channel-filters",
        title: "查詢條件",
        text: "關鍵字、狀態、起訖日期；右側是「刷新」與「匯出 CSV」。",
        permission: "reports.filter",
      },
      {
        view: "channels",
        target: ".table-panel .table-scroll",
        title: "歷史資料表",
        text: "每筆紀錄的讀值、狀態與異常原因；點通道可開啟詳細視窗。",
        permission: "reports.table",
      },
      {
        view: "channels",
        target: ".table-pagination",
        title: "分頁",
        text: "切換每頁筆數與上一頁、下一頁。",
        permission: "reports.table",
      },
    ],
  },
  {
    id: "alarms",
    title: "警報紀錄與解除警報",
    icon: "notifications_active",
    view: "alarms",
    permission: "alarms.view",
    summary: "集中處理目前的警報與異常，也能查詢過去一段時間發生過的警報，並依規則解除警報、留下紀錄。",
    sections: [
      {
        heading: "警報紀錄頁面",
        bullets: [
          "上方可切換「目前警報」與「歷史查詢」。",
          "分頁可切換「全部／警報／異常」，並顯示各自數量；歷史查詢時，分頁也會篩選查詢結果。",
          "「目前警報」列出現在正在警報或異常的監測點、原因與時間；沒有異常時顯示「目前沒有異常」。",
        ],
      },
      {
        heading: "LINE 通知與解除標記",
        bullets: [
          "警報紀錄、趨勢圖的「異常事件」與「異常點詳細說明」都會顯示這兩種標記。",
          "每一次警報只在第一次出現時推播 LINE；同一次警報期間（包含警報、異常互相轉換）不會重複推播，恢復正常後再次發生才會重新通知。重新開啟程式時，當下仍在警報中的監測點會再通知一次。",
          "「歷史查詢」、趨勢圖「異常事件」與「異常點詳細說明」的「LINE」標記顯示這次警報有沒有推播到 LINE：綠色「已通知」、紅色「失敗」、灰色「未通知」。",
          "同一次警報如果由警報轉成異常（或反過來），趨勢圖與歷史查詢會分成兩段列出；後面那段標示「同一次警報（延續）」，LINE 與解除狀態只顯示在第一段。",
          "滑鼠移到標記上，會顯示發送時間與結果，例如送出幾個對象，或失敗原因（帳號密碼錯誤、額度用完等）。",
          "灰色「未通知」可能是 LINE 通知沒有開啟，或當時沒有人登入系統而沒有發送；LINE 設定在「設定 → 通知設定」。",
          "「歷史查詢」的結果也有「LINE」欄，可查過去每次警報是否有通知。",
          "解除標記：藍色「已解除」表示有人填寫理由解除；橘色「未解除」表示警報還在持續、尚未有人處理；灰色「已恢復」表示沒有人解除，但讀值已自行恢復正常。",
          "滑鼠移到「已解除」上，會顯示解除理由、解除人與時間。",
          "「目前警報」中，已解除但讀值仍異常的監測點會以「已解除」列在清單後方，方便確認已有人處理。",
        ],
      },
      {
        heading: "查詢過去的警報",
        steps: [
          "按「歷史查詢」。",
          "按「近 1 小時」「近 6 小時」「近 24 小時」「近 7 天」快速查詢；或自行填入開始、結束時間後按「查詢」（最長 31 天）。",
          "要只看某個監測點，在「通道」輸入編號或名稱後按 Enter。",
          "按「全部／警報／異常」分頁篩選結果。",
        ],
        bullets: [
          "同一個監測點連續的警報（或異常）合併成一筆事件，列出開始、結束、持續時間、筆數、讀值範圍與原因。",
          "到目前都還沒恢復的事件，結束欄顯示「持續中」。",
          "事件期間有人解除警報時，「解除紀錄」欄會顯示解除理由、解除人與時間。",
          "按「看趨勢」會切到趨勢圖，顯示這個監測點在事件前後半小時的曲線與異常點。",
        ],
      },
      {
        heading: "解除警報的步驟",
        steps: [
          "開啟該監測點的通道詳細視窗，按「解除警報」。",
          "從下拉選單選擇解除理由；沒有合適的選「其他」自行輸入。",
          "可勾選「同時加入解除理由選項」，下次直接選用。",
          "按「確認解除」。系統會記錄解除人、時間與理由。",
        ],
      },
      {
        heading: "解除規則",
        bullets: [
          "讀值仍超出警報範圍時不能解除，會顯示「無法解除警報」與目前讀值、範圍；請先處理現場或調整上下限。",
          "因修改上下限而「看起來恢復」的警報會保留，仍需填寫理由解除，避免異常被悄悄帶過。",
          "解除後會一直維持到該監測點恢復正常為止，期間不再提醒；之後再次發生警報時，才需要重新解除，也會重新通知。",
          "解除後讀值若超出警報上下限，視為新的警報，會再次提醒並需要重新解除。",
          "每個監測點的解除紀錄可在通道詳細視窗右上角下載。",
        ],
        tip: "常用的解除理由（例如「設備維修中」「除霜作業」）可由管理員在「設定 → 警報設定 → 解除理由設定」預先建立。",
      },
    ],
    tour: [
      {
        view: "alarms",
        target: ".alarm-filter-tabs",
        title: "分類切換",
        text: "全部、警報（超出範圍）、異常（斷線或讀取失敗），並顯示數量。",
      },
      {
        view: "alarms",
        target: ".alarm-toolbar",
        title: "目前警報與歷史查詢",
        text: "切換「歷史查詢」可選時段或自訂時間，查看過去發生過的警報與解除紀錄。",
        permission: "alarms.history",
      },
      {
        view: "alarms",
        target: ".alarm-list",
        title: "異常清單",
        text: "點任一筆即開啟通道詳細視窗，查看原因或解除警報。",
      },
    ],
  },
  {
    id: "notify",
    title: "警報提醒方式",
    icon: "volume_up",
    summary: "畫面、聲音、桌面通知、LINE 推播，多管道確保不漏接。",
    sections: [
      {
        heading: "發生異常時",
        steps: [
          "畫面變色：卡片轉紅或灰，儀錶板頂部出現警報列。",
          "警報聲：每次響三聲，異常期間持續重複（間隔可設定）。",
          "桌面通知：Windows 右下角跳出通知，程式最小化也收得到。",
          "LINE 推播：啟用後推送到指定的 LINE 人員或群組。",
          "處理完成後依規則解除警報，或待讀值恢復正常。",
        ],
      },
      {
        heading: "不會一直重複轟炸",
        bullets: [
          "同一個異常不會每次刷新都重複通知；恢復後再發生才會再提醒。",
          "全部恢復正常、關閉聲音、登出或結束程式時，警報聲會停止。",
          "Windows 勿擾模式或系統靜音可能讓提醒看不到、聽不到，請一併確認。",
        ],
      },
      {
        heading: "在哪裡開關",
        text: "警報聲在「設定 → 警報設定」，桌面通知、快照提醒與 LINE 在「設定 → 通知設定」。每項都有「測試」按鈕可確認是否正常。",
      },
    ],
  },
  {
    id: "permissions",
    title: "帳號權限",
    icon: "verified_user",
    view: "permissions",
    permission: "users.manage",
    summary: "建立人員帳號，並用角色決定每個人能看什麼、能改什麼。",
    sections: [
      {
        heading: "新增或編輯帳號（帳號分頁）",
        steps: [
          "按「新增帳號」，或在清單中按「編輯」。",
          "填寫顯示名稱、手機、信箱（選填）。",
          "選擇角色，並填寫負責的通道範圍（例如 all 或 CH001-CH100）。",
          "勾選「啟用帳號」後按「儲存變更」。",
        ],
        bullets: [
          "不再使用的帳號可停用或刪除。",
          "內建管理員與目前登入的帳號不能停用或變更角色。",
          "變更角色或停用後，該帳號其他已登入的畫面需要重新登入。",
        ],
      },
      {
        heading: "自訂角色（角色分頁）",
        steps: [
          "按「新增角色」，或按現有角色旁的複製圖示，從相近角色開始修改。",
          "輸入角色名稱與說明，例如「夜班值班」。",
          "勾選權限：依「選單 → 分頁 → 卡片 → 操作」逐層勾選；勾操作會一併開放所屬卡片。",
          "可用「全選」「全部僅檢視」「全部清除」或各選單的「僅檢視」快速設定。",
          "按「儲存角色」。使用此角色的帳號需重新登入才會套用。",
        ],
        bullets: [
          "管理員（Administrator）固定擁有全部權限。",
          "操作員、訪客為內建角色，可以調整權限但不能刪除。",
          "仍有帳號使用的角色不能刪除；也不能修改自己所屬的角色。",
        ],
      },
    ],
    tour: [
      {
        view: "permissions",
        permissionTab: "accounts",
        target: ".settings-tabs",
        title: "帳號／角色分頁",
        text: "人員帳號與角色權限分開管理。",
      },
      {
        view: "permissions",
        permissionTab: "accounts",
        target: ".permission-table",
        title: "帳號清單",
        text: "每個帳號的角色、通道範圍與權限數量；右側可編輯或刪除。",
        permission: "users.accounts.list",
      },
      {
        view: "permissions",
        permissionTab: "accounts",
        target: ".page-inline-actions",
        title: "新增帳號",
        text: "建立新的人員帳號。",
        permission: "users.accounts.create",
      },
      {
        view: "permissions",
        permissionTab: "roles",
        target: ".role-list",
        title: "角色清單",
        text: "顯示每個角色的帳號數與權限數；可新增或複製角色。",
        permission: "users.roles.list",
      },
      {
        view: "permissions",
        permissionTab: "roles",
        target: ".role-editor",
        title: "權限勾選",
        text: "逐項勾選此角色能使用的選單、卡片與操作，完成後按「儲存角色」。",
        permission: "users.roles.list",
      },
    ],
  },
  {
    id: "audit",
    title: "操作紀錄",
    icon: "history",
    view: "audit",
    permission: "audit.view",
    summary: "查詢誰在什麼時間做了哪些操作，並匯出成報告。",
    sections: [
      {
        heading: "會記錄哪些操作",
        bullets: [
          "登入、登出，以及帳號或密碼錯誤的登入失敗。",
          "修改系統設定（含主題、資料、警報、通知各卡片與卡片排列）、LINE 通知、解除理由改名、測試桌面通知與 LINE 通知。",
          "更改感應器名稱、修改個別警報上下限、解除警報，以及修改上下限後被保留的警報。",
          "匯出報表、下載解除警報紀錄、匯出操作紀錄。",
          "新增、編輯、刪除帳號與角色，以及清理資料庫歷史資料。",
          "修改類的操作會寫出「原本 → 修改後」，例如「開啟 → 關閉」、「下限 2、上限 8 → 下限 1、上限 9」；帳號與角色只列出有變動的欄位與增減的權限。",
          "權限不足、輸入錯誤等沒有成功的操作也會留下紀錄，結果顯示「失敗」並寫出原因。",
          "密碼、Token 等機密內容不會寫入紀錄，只註明「已更新」。",
          "自動同步讀值與自動發出的警報通知屬於系統動作，不列入操作紀錄；警報發生與解除請看「警報紀錄」。",
        ],
      },
      {
        heading: "依時間段與關鍵字搜尋",
        steps: [
          "按「今天」「近 7 天」「近 30 天」或「全部」快速選擇時間段。",
          "也可以自行填寫「開始時間」「結束時間」（精確到分鐘，可只填其中一個）。",
          "在搜尋框輸入關鍵字（帳號、姓名、操作、感應器名稱或內容），按 Enter 或「搜尋」。",
          "需要時再用「類別」「結果」縮小範圍，例如只看「登入」類別的「失敗」紀錄。",
          "按「清除」可恢復全部條件。",
        ],
      },
      {
        heading: "匯出報告",
        steps: [
          "先設定好時間段與搜尋條件。",
          "按右上方「匯出報告」，選擇存檔位置。",
          "匯出的 CSV 可用 Excel 開啟，包含所有符合條件的紀錄（不只目前這一頁），檔案最後附上查詢條件、匯出人員與匯出時間。",
        ],
        tip: "匯出本身也會留下一筆「匯出操作紀錄」，方便日後追查。",
      },
      {
        heading: "權限",
        text: "預設只有管理員能看到「操作紀錄」。需要開放給其他角色時，到「帳號權限 → 角色」勾選「操作紀錄」的查詢條件、操作紀錄表或匯出報告。",
      },
    ],
    tour: [
      {
        view: "audit",
        target: ".audit-ranges",
        title: "快速時間段",
        text: "一鍵切換今天、近 7 天、近 30 天或全部紀錄。",
        permission: "audit.filter",
      },
      {
        view: "audit",
        target: ".audit-filters",
        title: "搜尋條件",
        text: "輸入關鍵字、選擇類別與結果，或自訂開始／結束時間。",
        permission: "audit.filter",
      },
      {
        view: "audit",
        target: ".audit-table",
        title: "操作紀錄表",
        text: "由新到舊列出操作時間、帳號、操作對象與內容；失敗的操作以紅色標示。",
        permission: "audit.table",
      },
      {
        view: "audit",
        target: ".excel-export",
        title: "匯出報告",
        text: "把符合目前條件的全部紀錄匯出成 CSV 報告。",
        permission: "audit.export",
      },
    ],
  },
  {
    id: "settings",
    title: "系統設定",
    icon: "settings",
    view: "settings",
    permission: "settings.manage",
    summary: "外觀、資料來源、資料庫、警報與通知，依分頁分類設定。",
    sections: [
      {
        heading: "通用操作",
        bullets: [
          "設定依「主題設定、資料設定、資料庫維護、警報設定、通知設定」分頁；分頁出現紅色驚嘆號代表該頁有問題需要處理。",
          "卡片可拖拉左上角圖示調整位置（或點圖示後用方向鍵），排列會自動儲存；按「恢復預設排列」可還原。",
          "只開放檢視的卡片會標示「唯讀」，無法修改。",
        ],
      },
      {
        heading: "主題設定",
        bullets: [
          "登入頁 Logo、側邊選單 Logo：上傳 PNG／JPG／WebP，可選大小與顏色樣式，隨時恢復預設。",
          "登入背景設定：換成工廠、倉儲等現場照片。",
          "標題設定：系統名稱（同時是視窗標題）與副標題。",
          "儀錶板卡片大小與顏色：卡片 85%～200%、滑鼠移入放大，正常／警報讀值顏色可選色或用滴管吸取。",
          "字級設定：頂部時間列、儀錶板卡片、趨勢圖、一般介面可分開調整。",
        ],
      },
      {
        heading: "資料設定",
        bullets: [
          "資料模式：MOCK 模擬資料、模擬多態（溫度／濕度）、LIVE 正式 API、正式 API 多態（API v1）。",
          "更新頻率：固定每 60 秒背景自動更新。",
          "資料區間：卡片上的最低、平均、最高值要統計最近多久的讀值，可選每 1 分鐘、5 分鐘、15 分鐘或每小時，預設每 15 分鐘。",
          "API 資料端點與 EC62 API Token：連線現場設備的位址與驗證碼。",
          "API v1 網址與帳密：使用正式 API 多態時填寫，密碼加密存在本機。",
          "報表保留天數：超過天數的舊資料會自動清除。",
        ],
      },
      {
        heading: "資料庫維護",
        text: "綠燈表示資料庫正常（每 10 秒自動檢查）。「清理歷史資料」會刪除所有歷史讀值且無法復原，執行前請先備份。",
      },
      {
        heading: "警報設定",
        bullets: [
          "預設上下限：依監測類型（溫度、濕度…）分別設定；未個別設定的監測點都跟隨這裡。",
          "解除理由設定：新增常用理由；已使用過的理由只能改名、不能刪除。",
          "異常警報聲音：開關、測試，並設定每幾秒響一次（1～300 秒）。",
          "儀錶板警報狀態列：控制頂部警報列是否顯示。",
        ],
      },
      {
        heading: "通知設定",
        bullets: [
          "桌面異常通知：Windows 通知開關與測試。",
          "快照提醒：設備資料過期時提示（預設關閉）。",
          "LINE 通知：填入公司 LINE 官方帳號的 Channel ID、Channel Secret 與接收對象 ID，儲存後按「測試 LINE」確認；不是個人 LINE 帳密。",
        ],
      },
    ],
    tour: [
      {
        view: "settings",
        target: ".settings-tabs",
        title: "設定分頁",
        text: "依類別切換設定；出現紅色驚嘆號代表該頁有問題。",
      },
      {
        view: "settings",
        settingsTab: "theme",
        target: '[data-card="login-logo"]',
        title: "主題：Logo",
        text: "上傳客戶 Logo，登入頁與側邊選單可分開設定。",
        permission: "settings.theme.login-logo",
      },
      {
        view: "settings",
        settingsTab: "theme",
        target: '[data-card="card-size"]',
        title: "主題：卡片大小與顏色",
        text: "調整儀錶板卡片大小與讀值顏色，下方有即時預覽。",
        permission: "settings.theme.card-size",
      },
      {
        view: "settings",
        settingsTab: "data",
        target: '[data-card="data-mode"]',
        title: "資料：資料模式",
        text: "切換模擬資料或正式設備，儲存後立即生效。",
        permission: "settings.data.data-mode",
      },
      {
        view: "settings",
        settingsTab: "database",
        target: '[data-card="database"]',
        title: "資料庫維護",
        text: "確認資料庫連線燈號；清理歷史資料前請先備份。",
        permission: "settings.database.database",
      },
      {
        view: "settings",
        settingsTab: "alarm",
        target: '[data-card="default-limits"]',
        title: "警報：預設上下限",
        text: "依類型設定預設警報範圍。",
        permission: "settings.alarm.default-limits",
      },
      {
        view: "settings",
        settingsTab: "alarm",
        target: '[data-card="alarm-sound"]',
        title: "警報：警報聲音",
        text: "開關警報聲、設定間隔，並可測試喇叭。",
        permission: "settings.alarm.alarm-sound",
      },
      {
        view: "settings",
        settingsTab: "notification",
        target: '[data-card="line"]',
        title: "通知：LINE",
        text: "設定 LINE 官方帳號推播；儲存後可測試。",
        permission: "settings.notification.line",
      },
    ],
  },
  {
    id: "faq",
    title: "常見問題",
    icon: "help_outline",
    summary: "遇到狀況時先看這裡。",
    sections: [
      {
        heading: "畫面出現「資料同步失敗」或「設備 API」紅字",
        text: "代表無法從設備取得資料。請確認網路、設備電源，以及「設定 → 資料設定」中的端點與驗證碼；仍無法排除請聯絡管理員。",
      },
      {
        heading: "按「解除警報」卻顯示「無法解除警報」",
        text: "讀值仍超出警報範圍時不能解除。請先處理現場狀況；若範圍設定不合理，可在通道詳細視窗調整上下限。",
      },
      {
        heading: "聽不到警報聲或沒收到桌面通知",
        text: "到「設定 → 警報設定／通知設定」確認開關已開啟並按「測試」；也請確認電腦音量與 Windows 勿擾模式。",
      },
      {
        heading: "看不到某個選單或按鈕",
        text: "您的角色沒有開放這項功能。請管理員在「帳號權限 → 角色」調整，調整後需重新登入。",
      },
      {
        heading: "匯出的報表用 Excel 開啟亂碼",
        text: "請直接用 Excel 開啟匯出的 CSV 檔；若用其他軟體轉存過，請重新匯出。",
      },
      {
        heading: "忘記密碼",
        text: "請聯絡管理員重設；系統不會保存明文密碼，無法查回原密碼。",
      },
    ],
  },
];

/** Newest first. */
export const HELP_CHANGELOG: HelpChange[] = [
  {
    date: "2026-12-03",
    items: [
      "趨勢圖最新一筆讀值為警報或異常時，線尾的點與數值改以紅色（異常為灰色三角形）標示。",
      "趨勢圖即時模式新增自動更新倒數，和儀錶板一樣倒數到下次更新；「保留點數」的累積提示改為標籤樣式，更新時間字體放大。",
      "趨勢圖標題改為「即時資料」「歷史資料」。",
    ],
  },
  {
    date: "2026-12-01",
    items: [
      "通道詳細視窗右上角新增「趨勢圖」按鈕，一鍵查看該感應器的即時趨勢；趨勢圖圖例新增心電圖示，可跳回儀錶板開啟該感應器的通道詳細視窗。",
      "趨勢圖已解除的警報點改以白點紅框標示，滑過可看解除理由；調寬上下限後，原本的警報點仍會保留標示。",
      "趨勢圖只選一個監測點時，圖上標出警報上下限與正常範圍；圖上也會標出解除警報的時間線。",
      "趨勢圖新增「溫度／濕度」類型切換：圖表一次只顯示一種類型，標題、縱軸單位跟著切換，各類型分開記住已選通道。",
      "「目前警報」不再顯示 LINE 標記（LINE 通知狀態請看「歷史查詢」），以免資料量大時拖慢程式。",
      "調整解除與通知規則：解除後維持到恢復正常為止（不再 1 分鐘後重新警報）；LINE 每次警報只在第一次出現時通知，同一次警報的延續段落不再重複顯示 LINE 與解除狀態。",
      "趨勢圖「異常事件」與「異常點詳細說明」新增 LINE 通知與解除狀態；警報紀錄、趨勢圖都新增解除標記（已解除／未解除／已恢復）。",
      "「警報紀錄」每筆警報新增 LINE 標記，顯示是否已推播到 LINE（已通知／失敗／未通知），滑鼠移上可看發送時間與原因；歷史查詢也新增 LINE 欄。",
      "「警報紀錄」新增「歷史查詢」：可查詢近 1 小時～7 天或自訂時間段發生過的警報與異常，列出開始、結束、持續時間、讀值範圍、原因與解除紀錄，並可一鍵切到趨勢圖查看。",
      "報表資料移除「申請人、手機、信箱、場域」填寫欄；匯出檔改為自動記錄匯出人員、查詢起訖時間與報表時間。",
      "趨勢圖「選擇通道」改為下拉式清單，依類型分組，並新增「自動選取」「全部取消」；修正「保留點數」切換後圖表沒有變化的問題。",
      "趨勢圖異常點：滑過顯示黑底提示框，點擊開啟詳細說明視窗，可用「上一個／下一個」或左右滑動切換同一個監測點的異常點。",
      "趨勢圖新增「歷史查詢」：可查詢近 1 小時～7 天或自訂時間段的曲線；圖上以紅點標示警報、灰色三角形標示異常，下方列出異常事件。移除「暫停更新」按鈕（改用歷史查詢查看固定時段）。",
      "「警報中心」選單改名為「警報紀錄」，功能不變。",
      "操作紀錄更完整：修改類的操作會顯示「原本 → 修改後」；權限不足或輸入錯誤而失敗的操作、測試通知、修改上下限後保留的警報也都會記錄。",
      "新增「操作紀錄」選單：自動記錄登入登出、設定修改、感應器與警報操作、帳號角色異動及各種匯出；可依時間段、關鍵字、類別與結果搜尋，並匯出成 CSV 報告。預設只有管理員可使用，可在「帳號權限 → 角色」開放給其他角色。",
      "儀錶板卡片精簡：範圍標示改為「正常值範圍」（個別設定時加註「個別」），移除 SV 數值；詳細模式改顯示 Min／Avg／Max，筆數改在時鐘圖示的提示中，並說明目前的資料區間。",
      "感應器名稱不再是連結；直接點卡片任一處即可開啟通道設定。",
    ],
  },
  {
    date: "2026-11-30",
    items: [
      "自動更新固定為每 60 秒，不再提供 10、30 秒；儀錶板「自動更新」卡片改為倒數剩餘秒數，倒數到 0 自動更新；儀錶板不再提供手動刷新按鈕。",
      "通道詳細視窗可更改感應器名稱：按名稱旁的鉛筆圖示即可，儀錶板、趨勢圖、報表與匯出都會使用新名稱，也能恢復設備原名。預設只有管理員可改，可在「帳號權限 → 角色」的「通道詳細視窗」勾選「更改感應器名稱」開放給其他角色。",
      "資料設定新增「資料區間」：卡片的最低、平均、最高值改為統計最近 1、5、15 分鐘或 1 小時，長時間運作後刷新也不會變慢。",
      "右上角「？」改為直接在目前頁面導覽本頁功能，結束後回到原本的頁面與分頁；完整手冊請由左側「使用說明」開啟。",
    ],
  },
  {
    date: "2026-11-27",
    items: [
      "新增「使用說明」選單：操作手冊、互動導覽與常見問題。",
      "互動導覽結束後會回到使用說明原本的章節與閱讀位置。",
      "儀錶板可依監測類型（溫度／濕度）篩選；各類型可設定預設上下限。",
      "主題設定新增讀值顏色（可用滴管選色）與滑鼠移入放大。",
      "資料模式新增模擬多態與正式 API 多態（API v1）。",
    ],
  },
  {
    date: "2026-11-25",
    items: [
      "帳號權限新增「角色」分頁，可自訂角色並逐項勾選權限。",
      "新增 LINE 通知、主題設定（Logo、背景、標題、卡片大小、字級）。",
      "設定改為分頁並可拖拉調整卡片排列。",
      "解除警報新增規則：讀值仍超出範圍時不能解除。",
    ],
  },
];

/** Chapter whose tour the「？」button runs on each page. */
export const HELP_CHAPTER_FOR_VIEW: Partial<Record<ViewKey, string>> = {
  overview: "overview",
  trends: "trends",
  channels: "reports",
  alarms: "alarms",
  permissions: "permissions",
  audit: "audit",
  settings: "settings",
  help: "start",
};
