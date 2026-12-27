"use strict";

// desktop/roam/main.mjs
var import_electron = require("electron");
var import_node_fs = require("node:fs");
var import_node_path = require("node:path");
var import_node_child_process = require("node:child_process");
var apiModule = require("./api-server.cjs");
var llmModule = require("./llm-client.cjs");
var settingsModule = require("./settings.cjs");
var profileModule = require("./dialogue-profile.cjs");
var proactiveModule = require("./proactive.cjs");

// tools/fan/directions.mjs
var legs = [
  ["07-Walk-Right", 1, 0, "R"],
  ["08-Walk-Left", -1, 0, "L"],
  ["09-Walk-Down", 0, 1, "F"],
  ["10-Walk-Up", 0, -1, "B"],
  ["11-Walk-DownRight", 1, 1, "R"],
  ["12-Walk-DownLeft", -1, 1, "L"],
  ["13-Walk-UpRight", 1, -1, "R"],
  ["14-Walk-UpLeft", -1, -1, "L"]
].map(([name, h, v, view]) => ({ name, h, v, view, stride: v ? h ? 226 : 172 : 328 }));
var ground = 1315;
var size = 1440;
function bound(x, y, box, w2) {
  const clamp = (a, lo, hi) => Math.round(Math.max(lo, Math.min(hi, a)));
  return {
    x: clamp(x, box.x + 0.49 * w2, box.x + box.width - 0.49 * w2),
    y: clamp(y, box.y + 0.89 * w2, box.y + box.height)
  };
}

// desktop/roam/perform.mjs
var cues = {
  entry: [40, "greet_01_B"],
  more: [20, "touch_02"],
  jealous: [30, "jealous_01"],
  hesitate: [22, "jealous_02"],
  bye: [15, "bye_01"],
  pat: [22, "touch_01_A", "touch_01_B"],
  lift: [5, "drag_01_A", "drag_01_B"],
  sip: [76, "sip_01"],
  tipsy: [62, "tipsy_01_A", "tipsy_01_B", "tipsy_01_C"],
  look: [13, "look_01"],
  call: [17, "idle_01"],
  yawn: [11, "sleep_01"],
  wake: [5, "call_01"],
  heart: [72, "praise_01"]
};
var voiceFiles = Object.values(cues).flatMap((v) => v.slice(1));

// desktop/roam/gestures.json（官方 0.2.9 小梵剧场 / 桌面把戏 / 奇遇时刻动作）
var gestureCatalog = {
  smile: { stem: "36-Smile", start: 480, x: 631, foot: 686, in: 28, out: 194, cue: 66, label: "\u88AB\u5938\u540E\u5077\u7B11" },
  point: { stem: "37-Point", start: 240, x: 631, foot: 686, in: 12, out: 184, cue: 41, label: "\u770B\u90A3\u8FB9" },
  wave: { stem: "38-Wave", start: 0, x: 631, foot: 686, in: 0, out: 212, cue: 15, label: "\u660E\u5929\u89C1" },
  shush: { stem: "39-Shush", start: 720, x: 631, foot: 686, in: 9, out: 184, cue: 37, label: "\u5618\uFF0C\u66FF\u6211\u4FDD\u5BC6" },
  toast: { stem: "44-Toast", start: 0, x: 635, foot: 695, in: 10, out: 190, cue: 28, impact: 120, open: 24, until: 126, label: "\u548C\u4F60\u78B0\u676F" },
  poke: { stem: "41-Poke", start: 696, x: 631, foot: 686, in: 78, out: 234, cue: 12, label: "\u6233\u6233\u8138\u988A" },
  offer: { stem: "42-Offer", in: 0, out: 221, cue: 49, label: "\u6B6A\u5934\u656C\u4F60\u4E00\u676F", album: true },
  savor: { stem: "45-Savor", in: 0, out: 118, cue: 32, label: "\u95ED\u773C\u56DE\u5473", album: true },
  startle: { stem: "46-Startle", in: 0, out: 122, cue: 58, label: "\u5413\u4E00\u8DF3", album: true },
  balance: { stem: "47-Balance", in: 0, out: 98, cue: 17, label: "\u5355\u811A\u7AD9\u7A33", album: true },
  sober: { stem: "48-Sober", in: 0, out: 131, cue: 63, label: "\u7A81\u7136\u56DE\u795E", album: true },
  piano: { stem: "49-Piano", in: 0, out: 156, cue: 19, label: "\u94A2\u7434\u72EC\u594F", album: true },
  greet: { stem: "50-Greet", in: 0, out: 42, cue: 8, label: "\u7231\u5FC3\u62DB\u624B", album: true },
  paint: { stem: "51-Paint", in: 0, out: 121, cue: 18, label: "\u753B\u4E00\u7247\u661F\u7A7A", album: true },
  glare: { stem: "52-Glare", in: 0, out: 158, cue: 33, label: "\u8F6C\u8EAB\u8D4C\u6C14", album: true },
  wink: { stem: "53-Wink", in: 0, out: 68, cue: 16, label: "\u7728\u773C\u6697\u53F7", album: true },
  snuggle: { stem: "54-Snuggle", in: 0, out: 71, cue: 8, label: "\u8E6D\u8E6D\u5192\u5FC3", album: true },
  dash: { stem: "55-Dash", in: 0, out: 93, cue: 33, label: "\u5C0F\u8DF3\u6025\u5239", album: true },
  catch: { stem: "56-Catch", in: 0, out: 67, cue: 14, label: "\u6293\u4F4F\u5C0F\u7BAD\u5934", album: true },
  peek: { stem: "57-Peek", in: 0, out: 142, cue: 40, label: "\u6342\u8138\u5077\u770b", album: true, section: "tricks" },
  pointerHug: { stem: "58-PointerHug", in: 0, out: 150, cue: 32, label: "\u62b1\u4f4f\u5149\u6807", album: true, section: "tricks" },
  stretch: { stem: "59-Stretch", in: 0, out: 123, cue: 36, label: "\u8db4\u7740\u4f38\u61d2\u8170", album: true, section: "tricks" },
  powerHug: { stem: "60-PowerHug", in: 0, out: 174, cue: 15, label: "\u62b1\u7d27\u5173\u673a\u952e", album: true, section: "tricks" },
  pawPrint: { stem: "61-PawPrint", in: 0, out: 170, cue: 32, label: "\u76d6\u4e2a\u722a\u5370", album: true, section: "tricks" },
  magicKey: { stem: "62-MagicKey", in: 0, out: 160, cue: 40, label: "\u53d8\u51fa\u91d1\u94a5\u5319", album: true, section: "tricks" },
  glassTrick: { stem: "63-GlassTrick", in: 0, out: 171, cue: 41, label: "\u5012\u6263\u73bb\u7483\u676f", album: true, section: "tricks" },
  joystick: { stem: "64-Joystick", in: 0, out: 155, cue: 40, label: "\u6447\u6746\u5939\u5a03\u5a03", album: true, section: "tricks" },
  catEars: { stem: "65-CatEars", in: 0, out: 94, cue: 14, label: "\u53d8\u51fa\u732b\u8033", album: true, section: "moments" },
  rabbit: { stem: "66-Rabbit", in: 0, out: 132, cue: 34, label: "\u957f\u51fa\u5154\u8033", album: true, section: "moments" },
  popcorn: { stem: "67-Popcorn", in: 0, out: 75, cue: 4, label: "\u5077\u5403\u7206\u7c73\u82b1", album: true, section: "moments" },
  diary: { stem: "68-Diary", in: 0, out: 178, cue: 42, label: "\u5077\u7ffb\u65e5\u8bb0", album: true, section: "moments" },
  popUp: { stem: "69-PopUp", in: 0, out: 125, cue: 27, label: "\u63a2\u5934\u767b\u573a", album: true, section: "moments" },
  starPick: { stem: "70-StarPick", in: 0, out: 164, cue: 38, label: "\u6458\u661f\u9001\u4f60", album: true, section: "moments" },
  cheerJump: { stem: "71-CheerJump", in: 0, out: 91, cue: 23, label: "\u8df3\u8d77\u6765\u6b22\u547c", album: true, section: "moments" },
  snowWish: { stem: "72-SnowWish", in: 0, out: 141, cue: 39, label: "\u5723\u8bde\u661f\u613f", album: true, section: "moments" }
};

// desktop/roam/dialogue.mjs
var margin = 420;

// desktop/roam/main.mjs
var base = __dirname;
var selftest = process.argv.includes("--roam-check");
if (process.platform === "win32" && !process.argv.includes("--fan-gpu")) import_electron.app.disableHardwareAcceleration();
import_electron.app.setName("\u5C0F\u68B5\u684C\u5BA0 \xB7 \u78B0\u676F");
import_electron.app.setPath(
  "userData",
  (0, import_node_path.join)(import_electron.app.getPath("appData"), selftest ? "xiaofan-nocturne-check" : "xiaofan-nocturne")
);
if (!import_electron.app.requestSingleInstanceLock()) import_electron.app.exit(0);
var w = 254;
var win;
var at;
var display;
var tray;
var mode = "off";
var panel;
var interval;
var timer;
var label = "";
var canHit = false;
var prefsFile = (0, import_node_path.join)(import_electron.app.getPath("userData"), "preferences.json");
var banks = ["v3"];
var bank = banks[0];
var volume = 0;
var dialogues = true;
var react = true;
var autoSleep = true;
var intro = false;
var onTop = true;
var rendererReady = false;
var lastSpeech = null;
var apiServer = null;
var apiDocFile = "";
var store = null;
var profile = null;
var proactive = null;
var editWin = null;
var chatWin = null;
var editInitialView = "api";
var menuWin = null;
var menuActions = new Map();
var menuData = null;
var menuActionSeq = 0;
var proactiveNotice = "";
var proactiveNoticeTimer = null;
var profileFile = () => (0, import_node_path.join)(import_electron.app.getPath("userData"), "dialogue-profile.json");
var chatPending = false;
var modelCache = [];
var interactionQueue = Promise.resolve();
var realInteractionError = "";
var apiInfo = {
  enabled: true,
  listening: false,
  host: "127.0.0.1",
  port: 17827,
  url: "http://127.0.0.1:17827",
  tokenRequired: false,
  insecure: false,
  error: "正在启动…",
  warnings: []
};
if (!selftest) {
  try {
    const saved = JSON.parse((0, import_node_fs.readFileSync)(prefsFile, "utf8"));
    if ([192, 254, 344].includes(saved.w)) w = saved.w;
    if (["off", "free", "rail"].includes(saved.mode)) mode = saved.mode;
    if ([0, 35, 65, 100].includes(saved.voiceVolume)) volume = saved.voiceVolume;
    if (banks.includes(saved.bank)) bank = saved.bank;
    dialogues = saved.dialogues !== false;
    autoSleep = saved.autoSleep !== false;
    intro = saved.intro === true;
    react = saved.react !== false;
    onTop = saved.onTop !== false;
    if (Number.isFinite(saved.at?.x) && Number.isFinite(saved.at?.y)) at = { x: saved.at.x, y: saved.at.y };
  } catch {
  }
}
function remember() {
  if (selftest || !at || !win || win.isDestroyed()) return;
  try {
    (0, import_node_fs.mkdirSync)(import_electron.app.getPath("userData"), { recursive: true });
    (0, import_node_fs.writeFileSync)(
      prefsFile + ".tmp",
      JSON.stringify({ w, bank, volume, voiceVolume: volume, dialogues, react, autoSleep, intro, onTop, mode, at })
    );
    (0, import_node_fs.renameSync)(prefsFile + ".tmp", prefsFile);
  } catch (err) {
    console.warn("\u65E0\u6CD5\u4FDD\u5B58\u8BBE\u7F6E", err.code);
  }
}
function recall() {
  if (!win || win.isDestroyed()) return;
  const box = import_electron.screen.getPrimaryDisplay().workArea;
  at = { x: box.x + box.width / 2, y: box.y + box.height };
  configure();
  win.showInactive();
}
import_electron.app.on("second-instance", recall);
var prefs = (name) => ({
  preload: (0, import_node_path.join)(base, name + ".cjs"),
  backgroundThrottling: !selftest,
  sandbox: true,
  nodeIntegration: false,
  contextIsolation: true,
  autoplayPolicy: "no-user-gesture-required",
  devTools: false
});
function send(k, p) {
  if (win && !win.isDestroyed()) win.webContents.send("roam", k, p);
}
function overlayOpen() {
  return !!(panel || invitation || editWin || chatWin);
}
function apiSnapshot() {
  return {
    ready: rendererReady && !!win && !win.isDestroyed(),
    dialogues,
    overlayOpen: overlayOpen(),
    petState: label || "启动中",
    lastSpeech,
    proactive: proactive ? proactive.status() : null
  };
}
function apiSpeak(payload) {
  if (!win || win.isDestroyed() || !rendererReady) {
    return { ok: false, statusCode: 503, code: "not_ready", message: "桌宠界面还在启动，请稍后再试。" };
  }
  if (overlayOpen()) {
    return { ok: false, statusCode: 409, code: "busy", message: "当前有面板打开，请关闭后再发送。" };
  }
  if (!dialogues) {
    return { ok: false, statusCode: 409, code: "bubble_disabled", message: "「让她冒出小台词」在桌宠右键菜单里关着。" };
  }
  send("speak", { text: payload.text, mood: payload.mood, durationMs: payload.durationMs });
  lastSpeech = {
    id: payload.id,
    text: payload.text,
    mood: payload.mood,
    duration_ms: payload.durationMs,
    at: new Date().toISOString()
  };
  return { ok: true };
}
function sayBubble(text, durationMs, mood) {
  if (!win || win.isDestroyed() || !rendererReady) {
    return { ok: false, statusCode: 503, inline: true, code: "not_ready", message: "桌宠界面还在启动，请稍后再试。" };
  }
  if (!dialogues) {
    return { ok: false, statusCode: 409, inline: true, code: "bubble_disabled", message: "「让她冒出小台词」在右键菜单里关着。" };
  }
  let cleaned = String(text || "").replace(/\s+/g, " ").trim();
  if (!cleaned) return { ok: false, statusCode: 400, inline: true, message: "台词为空，无法显示。" };
  if (Array.from(cleaned).length > 600) cleaned = Array.from(cleaned).slice(0, 600).join("").trim();
  send("speak", { text: cleaned, mood: mood || "normal", durationMs: durationMs || null });
  lastSpeech = {
    id: "llm-" + Date.now(),
    text: cleaned,
    mood: mood || "normal",
    duration_ms: durationMs || null,
    at: new Date().toISOString()
  };
  return { ok: true, text: cleaned };
}
function publicSettings() {
  return { ...store.getSettings() };
}
function apiReady(settings) {
  const s = settings || store.getSettings();
  if (!llmModule.validateBaseUrl(s.baseUrl).ok) return "还没有设置 API 地址。请右键托盘头像 →「小梵的 AI 小窝」→「连接她的 AI」。";
  if (!s.apiKey) return "还没有填写 API Key。请右键托盘头像 →「小梵的 AI 小窝」→「连接她的 AI」。";
  if (!s.model) return "还没有选择模型。请右键托盘头像 →「小梵的 AI 小窝」→「连接她的 AI」。";
  return "";
}
function messageForError(err) {
  const message = llmModule.friendlyError(err);
  if (/HTTP 401|HTTP 403|unauthorized|invalid api key|incorrect api key|authentication/i.test(message)) {
    return "API Key 无效或没有权限：" + message + " 请到「连接她的 AI」检查 Key 和模型。";
  }
  if (/HTTP 404/.test(message)) return "接口地址或模型不存在：" + message + " 请到「连接她的 AI」检查 Base URL 和模型。";
  if (/HTTP 429/.test(message)) return "请求太频繁或额度不足：" + message;
  return message;
}
function buildChatHistory(messages) {
  const out = [];
  for (const message of messages) {
    if (message.role === "user" || message.role === "assistant") out.push(message);
  }
  return out.slice(-24);
}
function chatNotice() {
  const problem = apiReady();
  return problem || "";
}
function chatPayload() {
  const problem = apiReady();
  return {
    name: profile.name,
    configured: !problem,
    history: store.getHistory(),
    pending: chatPending,
    notice: problem || ""
  };
}
function broadcastChat() {
  if (!chatWin || chatWin.isDestroyed()) return;
  chatWin.webContents.send("chat-update", chatPayload());
  if (!chatWin.isFocused()) chatWin.flashFrame(true);
}
function refreshModels(payload) {
  const s = store.getSettings();
  const api = payload && typeof payload === "object" ? payload : {};
  const opts = {
    baseUrl: api.baseUrl || s.baseUrl,
    apiKey: api.apiKey || s.apiKey,
    headers: s.headers,
    fetchImpl: fetch
  };
  return llmModule.listModels(opts).then((models) => {
    modelCache = models.slice(0, 500);
    return models;
  });
}
function centerOnWorkArea(parent, width, height) {
  const area = parent && !parent.isDestroyed() ? import_electron.screen.getDisplayMatching(parent.getBounds()).workArea : import_electron.screen.getPrimaryDisplay().workArea;
  const x = Math.round(area.x + Math.max(0, (area.width - width) / 2));
  const y = Math.round(area.y + Math.max(0, (area.height - height) / 2));
  return { x: Math.max(area.x, Math.min(x, area.x + area.width - width)), y: Math.max(area.y, Math.min(y, area.y + area.height - height)) };
}
function dialogWindow(title, file, preload, width, height, extra) {
  const pos = centerOnWorkArea(editWin || chatWin || null, width, height);
  const bw = new import_electron.BrowserWindow({
    width,
    height,
    x: pos.x,
    y: pos.y,
    title,
    resizable: true,
    minimizable: false,
    maximizable: false,
    show: false,
    autoHideMenuBar: true,
    backgroundColor: "#fff6f8",
    webPreferences: {
      ...prefs(preload),
      preload: (0, import_node_path.join)(base, preload + ".cjs"),
      ...(extra || {})
    }
  });
  bw.setMenuBarVisibility(false);
  bw.once("ready-to-show", () => {
    if (!selftest && !bw.isDestroyed()) {
      bw.show();
      bw.focus();
    }
  });
  bw.loadFile((0, import_node_path.join)(base, file));
  return bw;
}
function activateDialog(bw) {
  if (!bw || bw.isDestroyed()) return;
  if (bw.isMinimized()) bw.restore();
  bw.show();
  bw.focus();
}
function openEdit(view) {
  closeAppMenu();
  const target = view === "dialogue" ? "dialogue" : "api";
  editInitialView = target;
  if (editWin && !editWin.isDestroyed()) {
    editWin.webContents.send("edit-set-view", target);
    activateDialog(editWin);
    return;
  }
  const bw = dialogWindow("小梵 · 小窝设置", "edit.html", "edit", 860, 760);
  editWin = bw;
  bw.on("closed", () => {
    if (editWin === bw) editWin = null;
    if (chatWin && !chatWin.isDestroyed()) chatWin.webContents.send("chat-update", chatPayload());
  });
  bw.on("maximize", () => bw.unmaximize());
  return bw;
}
function openChat() {
  closeAppMenu();
  if (chatWin && !chatWin.isDestroyed()) {
    activateDialog(chatWin);
    return;
  }
  const width = 480;
  const height = 640;
  const area = import_electron.screen.getPrimaryDisplay().workArea;
  const fitWidth = Math.max(360, Math.min(width, area.width - 24));
  const fitHeight = Math.max(420, Math.min(height, area.height - 24));
  const onLeft = at && at.x > area.x + area.width / 2;
  const preferredX = onLeft ? area.x + 24 : area.x + area.width - fitWidth - 24;
  const pos = {
    x: Math.round(Math.max(area.x, Math.min(preferredX, area.x + area.width - fitWidth))),
    y: Math.round(area.y + Math.max(0, (area.height - fitHeight) / 2))
  };
  const bw = new import_electron.BrowserWindow({
    width: fitWidth,
    height: fitHeight,
    x: pos.x,
    y: pos.y,
    title: "小梵 · 聊两句",
    frame: false,
    transparent: true,
    backgroundColor: "#00000000",
    roundedCorners: true,
    resizable: false,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    skipTaskbar: false,
    show: false,
    hasShadow: false,
    webPreferences: { ...prefs("chat"), preload: (0, import_node_path.join)(base, "chat.cjs") }
  });
  chatWin = bw;
  bw.once("ready-to-show", () => {
    if (chatWin === bw && !bw.isDestroyed()) {
      bw.show();
      bw.focus();
    }
  });
  bw.on("closed", () => {
    if (chatWin === bw) chatWin = null;
  });
  bw.webContents.on("render-process-gone", () => {
    if (chatWin === bw) bw.close();
  });
  bw.loadFile((0, import_node_path.join)(base, "chat.html"));
  return bw;
}
async function callModel(messages, overrides) {
  const s = store.getSettings();
  const model = (overrides && overrides.model) || s.model;
  if (!model) throw new Error("还没有选择模型。");
  const data = await llmModule.chatCompletion({
    baseUrl: s.baseUrl,
    apiKey: s.apiKey,
    model,
    messages,
    temperature: s.temperature,
    maxTokens: s.maxTokens,
    timeoutMs: 60000
  });
  return data;
}
var interactionMeta = {
  look: "用户叫了你一声，你歪头看向用户",
  toast: "用户举起杯子和你碰杯，你也举杯回应",
  yawn: "你打了个哈欠",
  nap: "你打了个盹",
  sleep: "你困了，躺下准备睡觉",
  wake: "用户轻声叫醒你",
  entry: "你又一次从屏幕上方登场",
  lift: "用户把你从桌面上提了起来",
  tipsy: "你喝了酒，有点醉却嘴硬说自己没醉",
  heart: "你给用户送出了一颗爱心",
  call: "你撒娇招呼用户过来",
  smile: "用户夸了你，你有点害羞",
  poke: "用户戳了戳你的脸颊",
  shush: "用户让你替她保密",
  jealous: "你吃醋了，有点不高兴",
  bye: "你挥手和用户道别",
  sip: "你喝了一口酒",
  pat: "用户伸手摸了摸你的头",
  offer: "用户凑近杯沿，你歪头敬了用户一杯",
  savor: "用户递来一杯酒，你闭上眼睛回味",
  startle: "用户突然出现，你吓了一跳",
  balance: "用户让你单脚站稳，你努力保持平衡",
  sober: "用户叫了你一声，你突然回过神来",
  piano: "用户请你弹奏一段钢琴",
  greet: "用户向你招手，你挥手送出爱心",
  paint: "用户请你画一片星空",
  glare: "用户逗了你一下，你转身赌气",
  wink: "用户和你对了一个眨眼暗号",
  snuggle: "用户靠近你，你蹭蹭撒娇并冒出爱心",
  dash: "用户朝你伸手，你小跳着迎过去",
  catch: "用户朝你抛出一个小箭头，你把它接住",
  peek: "\u7528\u6237\u53d1\u73b0\u4f60\u6b63\u6342\u7740\u8138\u5077\u770b\uff0c\u4f60\u6709\u70b9\u4e0d\u597d\u610f\u601d",
  pointerHug: "\u7528\u6237\u628a\u5149\u6807\u51d1\u8fc7\u6765\uff0c\u4f60\u4e00\u628a\u62b1\u4f4f\u4e86\u5149\u6807",
  stretch: "\u7528\u6237\u4f38\u4e86\u4e2a\u61d2\u8170\uff0c\u4f60\u4e5f\u8db4\u5728\u684c\u4e0a\u8ddf\u7740\u4f38\u61d2\u8170",
  powerHug: "\u7528\u6237\u60f3\u5173\u6389\u7535\u8111\uff0c\u4f60\u62b1\u7d27\u5173\u673a\u952e\u4e0d\u60f3\u677e\u624b",
  pawPrint: "\u7528\u6237\u8bf7\u4f60\u76d6\u4e2a\u722a\u5370\uff0c\u4f60\u5728\u7b7e\u540d\u680f\u7559\u4e0b\u4e86\u5370\u8bb0",
  magicKey: "\u7528\u6237\u627e\u4e0d\u5230\u94a5\u5319\uff0c\u4f60\u53d8\u51fa\u4e86\u4e00\u628a\u91d1\u94a5\u5319",
  glassTrick: "\u7528\u6237\u51d1\u8fd1\u73bb\u7483\u676f\uff0c\u4f60\u5012\u6263\u676f\u5b50\u53d8\u4e86\u4e2a\u5c0f\u628a\u620f",
  joystick: "\u7528\u6237\u62ff\u6765\u6447\u6746\uff0c\u4f60\u5939\u4f4f\u4e86\u6447\u6746\u4e0a\u7684\u5a03\u5a03",
  catEars: "\u7528\u6237\u8ba9\u4f60\u53d8\u51fa\u732b\u8033\uff0c\u4f60\u5b66\u4e86\u4e00\u58f0\u732b\u53eb",
  rabbit: "\u7528\u6237\u5938\u4f60\u53ef\u7231\uff0c\u4f60\u5934\u4e0a\u957f\u51fa\u4e86\u5154\u8033",
  popcorn: "\u7528\u6237\u5728\u770b\u7535\u5f71\uff0c\u4f60\u5077\u5077\u5403\u8d77\u4e86\u7206\u7c73\u82b1",
  diary: "\u7528\u6237\u5077\u5077\u7ffb\u4f60\u7684\u65e5\u8bb0\uff0c\u88ab\u4f60\u53d1\u73b0\u4e86",
  popUp: "\u7528\u6237\u627e\u4e0d\u5230\u4f60\uff0c\u4f60\u4ece\u5c4f\u5e55\u8fb9\u63a2\u51fa\u5934\u6765",
  starPick: "\u7528\u6237\u8ba9\u4f60\u6458\u4e00\u9897\u661f\u661f\uff0c\u4f60\u628a\u6700\u4eae\u7684\u90a3\u9897\u9001\u7ed9\u4e86\u4ed6",
  cheerJump: "\u7528\u6237\u9009\u62e9\u4e86\u4f60\uff0c\u4f60\u5f00\u5fc3\u5730\u8df3\u8d77\u6765\u6b22\u547c",
  snowWish: "\u4e0b\u96ea\u4e86\uff0c\u7528\u6237\u4e5f\u8bb8\u4e86\u4e00\u4e2a\u6709\u4f60\u7684\u613f\u671b",
  point: "用户让你看那边，抬起手示意，想请你点一下指尖帮用户挑个地方",
  tour: "用户让你拐个小弯走过去",
  demo: "用户让你来回走动，把散步的样子给用户看",
  turn: "用户让你完整地走一段可灵小漫步"
};

var touchMeta = {
  pat: "伸手摸了摸你的头",
  more: "又伸手摸了摸你的头，想让你撒娇",
  sip: "点了一下你的裙摆，让你喝了一口酒",
  poke: "戳了戳你红眼下的脸颊",
  heart: "点了点你胸前的铃铛，让你送出一颗爱心",
  toast: "碰了碰你手里的杯子，和你碰杯",
  cheers: "看准时机和你碰了杯",
  wake: "轻轻点了点正在打盹的你，把你叫醒",
  reverse: "轻轻点了你一下，让你准备回头",
  hover: "把鼠标停在你身上，安安静静地等着你回应",
  lift: "按住鼠标把你从桌面上提起来，拖着你在半空中走"
};
var ambientMeta = {
  entry: "你重新回到桌面，向用户露面打了个招呼",
  look: "你把视线转向用户，安静地留意着用户的动静",
  wake: "你从打盹里慢慢醒来，还有点迷糊",
  yawn: "你打了个哈欠，眼睛有点睁不开了",
  lift: "你被提起来悬在半空，随着鼠标轻轻晃着",
  tipsy: "你刚才多喝了几口酒，有点醉，却还嘴硬说自己没醉",
  heart: "你开心地给用户送出一颗爱心",
  jealous: "你心里有点酸，忍不住闹起了小情绪",
  bye: "你挥挥手，准备和用户道别",
  call: "你轻声招呼用户过来",
  smile: "你有点害羞地笑了",
  more: "用户又伸手摸了摸你的头，你有点想撒娇",
  hesitate: "你刚才发出邀请，用户犹豫了很久没有回应，你有点失落",
  ignored: "用户好一会儿没理你，你的小情绪有点上来了",
  point: "你朝某个方向看过去，并抬手指了指",
  pointPreview: "你抬起手指向某个方向，等着用户点一下指尖挑个地方",
  cheers: "用户看准时机和你碰了杯，你心里美滋滋的",
  missed: "你举着杯子想和用户碰杯，却一直没等到，有点失落",
  go: "你正迈步朝目的地走去",
  reverse: "你转过身，准备回头看看",
  home: "你走回任务栏，想在那儿歇一会儿",
  turn: "你转过身，慢慢走了一段弯弯的路",
  wander: "你在待机时自己起身，在桌面上悠闲地走来走去",
  demo: "你来回走动，把散步的样子给用户看",
  tour: "你拐了个小弯，慢慢走过去",
  invitation: "你向用户发出邀请，期待用户回应"
};
async function callModelInCharacter(messages, fallbackText, allowedAppTerms) {
  const first = await callModel(messages);
  const firstText = profileModule.normalizeAssistantText(first.text);
  if (firstText && !profileModule.looksOutOfCharacter(firstText, allowedAppTerms)) return firstText;
  try {
    const retry = await callModel([
      ...messages,
      { role: "assistant", content: firstText || "……" },
      { role: "user", content: profileModule.buildCharacterCorrection(profile.name) }
    ]);
    const fixed = profileModule.normalizeAssistantText(retry.text);
    if (fixed && !profileModule.looksOutOfCharacter(fixed, allowedAppTerms)) return fixed;
  } catch (err) {
    console.warn("[xiaofan] 角色校验重试失败", err?.message || err);
  }
  return fallbackText || "";
}
function buildAmbientMessages(description) {
  const p = profileModule.normalizeProfile(profile);
  return [
    { role: "system", content: profileModule.buildSystemPrompt(p) },
    {
      role: "user",
      content:
        "【主动气泡】现在轮到你自然地说一句话。当前的情境是：" +
        String(description || "你在桌面上待机") +
        "。请以「" +
        p.name +
        "」的身份，用一两句简短的台词回应这个当下，说出你此刻真实的反应和心情，要贴合你正在做的事情和当时的氛围。" +
        "不要写旁白、括号动作或解释，不要提到角色扮演或规则。"
    }
  ];
}
function requestRealInteraction(description, kind) {
  if (!description) return;
  if (!store || !store.getSettings().realInteraction) return;
  const problem = apiReady();
  if (problem) {
    realInteractionError = problem;
    return;
  }
  if (!dialogues) {
    realInteractionError = "「让她冒出小台词」已关闭，无法显示互动回应。请先在右键菜单「她的样子和小习惯」里开启。";
    return;
  }
  interactionQueue = interactionQueue
    .catch(() => {})
    .then(async () => {
      if (!store.getSettings().realInteraction) return;
      try {
        const messages =
          kind === "touch"
            ? profileModule.buildTouchMessages(profile, description)
            : kind === "ambient"
              ? buildAmbientMessages(description)
              : profileModule.buildInteractionMessages(profile, description);
        const text = profileModule.sanitizeProactiveLine(
          await callModelInCharacter(
            messages,
            kind === "ambient" ? "嗯……我刚刚在想事情。" : "嗯……你刚才那一下，我可都记着呢。"
          ),
          profile.name
        );
        if (!text) return;
        const said = sayBubble(text, null, "normal");
        realInteractionError = said.ok ? "" : said.message || "无法显示气泡。";
      } catch (err) {
        realInteractionError = messageForError(err);
        console.warn("[xiaofan] 真实互动感请求失败", realInteractionError);
      }
    });
}
function interact(action) {
  send("act", action);
  requestRealInteraction(interactionMeta[action], "menu");
}
function touchInteraction(action) {
  requestRealInteraction(touchMeta[action], "touch");
}
function ambientInteraction(action) {
  const description = ambientMeta[action] || interactionMeta[action];
  if (!description) return;
  requestRealInteraction(description, "ambient");
}
async function askChatModel(priorHistory, userText) {
  const messages = profileModule.buildChatMessages(profile, buildChatHistory(priorHistory), userText);
  const reply = String(await callModelInCharacter(messages, "嗯……我刚才有点走神，你再说一遍嘛。")).trim().slice(0, 4000);
  if (!reply) throw new Error("模型没有返回内容。");
  return reply;
}
function chatFailure(err) {
  const message = messageForError(err);
  const clean = store.getHistory().filter((item) => item.role !== "error");
  store.saveHistory(clean);
  store.appendHistory([{ role: "error", content: message, pending: true }]);
  chatPending = false;
  broadcastChat();
  return { ok: false, message, error: "chat_failed", ...chatPayload() };
}
async function sendChat(text) {
  const userText = String(text || "").trim();
  if (!userText) return { ok: false, message: "请输入内容。", ...chatPayload() };
  if (chatPending) return { ok: false, message: "上一条还在回复中，请稍等。", ...chatPayload() };
  const problem = apiReady();
  if (problem) {
    broadcastChat();
    return { ok: false, message: problem, needSettings: true, ...chatPayload() };
  }
  const existing = store.getHistory();
  const priorHistory = existing.filter((item) => item.role !== "error");
  if (priorHistory.length !== existing.length) store.saveHistory(priorHistory);
  store.appendHistory([{ role: "user", content: userText.slice(0, 4000) }]);
  chatPending = true;
  broadcastChat();
  try {
    const reply = await askChatModel(priorHistory, userText);
    store.appendHistory([{ role: "assistant", content: reply }]);
    const said = sayBubble(reply, null, "normal");
    chatPending = false;
    broadcastChat();
    return { ok: true, reply, said, ...chatPayload() };
  } catch (err) {
    return chatFailure(err);
  }
}
async function retryChat() {
  if (chatPending) return { ok: false, message: "上一条还在回复中，请稍等。", ...chatPayload() };
  const problem = apiReady();
  if (problem) {
    broadcastChat();
    return { ok: false, message: problem, needSettings: true, ...chatPayload() };
  }
  const existing = store.getHistory();
  const clean = existing.filter((item) => item.role !== "error");
  const last = clean.at(-1);
  if (!last || last.role !== "user") {
    return { ok: false, message: "没有可以重试的消息。", ...chatPayload() };
  }
  const priorHistory = clean.slice(0, -1);
  chatPending = true;
  broadcastChat();
  try {
    const reply = await askChatModel(priorHistory, last.content);
    store.saveHistory(clean);
    store.appendHistory([{ role: "assistant", content: reply }]);
    const said = sayBubble(reply, null, "normal");
    chatPending = false;
    broadcastChat();
    return { ok: true, reply, said, ...chatPayload() };
  } catch (err) {
    return chatFailure(err);
  }
}
var foregroundProgramAliases = {
  cs2: "Counter-Strike 2",
  "counter-strike 2": "Counter-Strike 2",
  csgo: "Counter-Strike: Global Offensive",
  dota2: "Dota 2",
  "league of legends": "League of Legends",
  leagueclient: "League Client",
  valorant: "VALORANT",
  "valorant-win64-shipping": "VALORANT",
  gta5: "Grand Theft Auto V",
  rdr2: "Red Dead Redemption 2",
  eldenring: "ELDEN RING",
  "stardew valley": "Stardew Valley",
  valheim: "Valheim",
  genshinimpact: "原神",
  starrail: "崩坏：星穹铁道",
  weixin: "微信",
  wechat: "微信",
  wegame: "WeGame",
  steam: "Steam",
  steamwebhelper: "Steam",
  epicgameslauncher: "Epic Games Launcher",
  "battle.net": "Battle.net",
  riotclient: "Riot Client",
  uplay: "Ubisoft Connect",
  ubisoftconnect: "Ubisoft Connect",
  eaapp: "EA app",
  origin: "Origin"
};
var foregroundProbeScript = `
$ProgressPreference = "SilentlyContinue"
$ErrorActionPreference = "Stop"
$own = [uint32]__OWN_PID__
$code = @'
using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;
using System.Text;
public static class ForegroundReader {
  public delegate bool EnumWindowsProc(IntPtr hWnd, IntPtr lParam);
  [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] static extern bool EnumWindows(EnumWindowsProc cb, IntPtr lParam);
  [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr hWnd);
  [DllImport("user32.dll")] static extern bool IsIconic(IntPtr hWnd);
  [DllImport("user32.dll", CharSet=CharSet.Unicode)] static extern int GetClassName(IntPtr hWnd, StringBuilder text, int count);
  [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint pid);
  [DllImport("user32.dll")] static extern int GetWindowLong(IntPtr hWnd, int nIndex);
  [DllImport("user32.dll")] static extern IntPtr GetWindow(IntPtr hWnd, uint uCmd);
  public class Entry { public long Handle; public uint Pid; public string ClassName; public bool Minimized; public bool Visible; public bool ToolWindow; public bool Owned; }
  public static List<Entry> Windows() {
    var list = new List<Entry>();
    EnumWindows(delegate(IntPtr h, IntPtr l) {
      uint pid = 0;
      GetWindowThreadProcessId(h, out pid);
      if (pid == 0) return true;
      var e = new Entry();
      e.Handle = h.ToInt64();
      e.Pid = pid;
      var cls = new StringBuilder(256);
      GetClassName(h, cls, cls.Capacity);
      e.ClassName = cls.ToString();
      e.Minimized = IsIconic(h);
      e.Visible = IsWindowVisible(h);
      e.ToolWindow = (GetWindowLong(h, -20) & 0x80) != 0;
      e.Owned = GetWindow(h, 4) != IntPtr.Zero;
      list.Add(e);
      return true;
    }, IntPtr.Zero);
    return list;
  }
  public static IntPtr Foreground() { return GetForegroundWindow(); }
  public static uint PidOf(IntPtr h) { uint pid; GetWindowThreadProcessId(h, out pid); return pid; }
  public static string ClassOf(IntPtr h) { var sb = new StringBuilder(256); GetClassName(h, sb, sb.Capacity); return sb.ToString(); }
}
'@
Add-Type -TypeDefinition $code
$fgHandle = [IntPtr][ForegroundReader]::Foreground()
$fgPid = [uint32]0
$fgClass = ""
if ($fgHandle -ne [IntPtr]::Zero) {
  $fgPid = [ForegroundReader]::PidOf($fgHandle)
  $fgClass = [ForegroundReader]::ClassOf($fgHandle)
}
$shellClasses = @("Shell_TrayWnd","Shell_SecondaryTrayWnd","Progman","WorkerW")
$selectedPid = [uint32]0
if ($fgPid -ne 0 -and $fgPid -ne $own -and ($shellClasses -notcontains $fgClass)) {
  $selectedPid = $fgPid
} else {
  $entries = [ForegroundReader]::Windows()
  foreach ($e in $entries) {
    if (-not $e.Visible -or $e.Minimized) { continue }
    if ($e.Pid -eq $own) { continue }
    if ($shellClasses -contains $e.ClassName) { continue }
    if ($e.ToolWindow -or $e.Owned) { continue }
    $selectedPid = $e.Pid
    break
  }
}
if ($selectedPid -eq 0) { exit 0 }
$p = Get-Process -Id $selectedPid -ErrorAction SilentlyContinue
if (-not $p) { exit 0 }
$desc = ""
$product = ""
try { $desc = [string]$p.FileVersionInfo.FileDescription } catch {}
try { $product = [string]$p.FileVersionInfo.ProductName } catch {}
$name = $desc.Trim()
if ([string]::IsNullOrWhiteSpace($name)) { $name = $product.Trim() }
if ([string]::IsNullOrWhiteSpace($name) -or $name -match '^(Application Frame Host|Electron)$') { $name = $p.ProcessName }
if ([string]::IsNullOrWhiteSpace($name)) { exit 0 }
$info = [ordered]@{ name = $name; process = $p.ProcessName }
$json = $info | ConvertTo-Json -Compress
$b64 = [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes($json))
Write-Output ("XIAOFAN_FG:" + $b64)
`;
function cleanForegroundText(value, maxLength) {
  return String(value || "")
    .replace(/[\u0000-\u001f\u007f]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLength);
}
function normalizeForegroundProgram(info) {
  if (!info || typeof info !== "object") return null;
  const processName = cleanForegroundText(info.process, 80).replace(/\.exe$/i, "");
  const rawName = cleanForegroundText(info.name, 80);
  const alias = processName ? foregroundProgramAliases[processName.toLowerCase()] : "";
  const name = cleanForegroundText(alias || rawName || processName, 80);
  if (!name) return null;
  return { name, process: processName || name };
}
function detectForegroundProgram() {
  if (process.platform !== "win32") return Promise.resolve(null);
  const script = foregroundProbeScript.replace("__OWN_PID__", String(process.pid));
  const encoded = Buffer.from(script, "utf16le").toString("base64");
  const powershell = (0, import_node_path.join)(
    process.env.SystemRoot || "C:\\Windows",
    "System32",
    "WindowsPowerShell",
    "v1.0",
    "powershell.exe"
  );
  return new Promise((resolve) => {
    try {
      import_node_child_process.execFile(
        powershell,
        ["-NoLogo", "-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-EncodedCommand", encoded],
        { timeout: 5000, windowsHide: true, maxBuffer: 1024 * 1024, encoding: "utf8" },
        (error, stdout) => {
          if (error) return resolve(null);
          try {
            const found = String(stdout || "").match(/XIAOFAN_FG:([A-Za-z0-9+/=]+)/);
            if (!found) return resolve(null);
            const info = JSON.parse(Buffer.from(found[1], "base64").toString("utf8"));
            resolve(normalizeForegroundProgram(info));
          } catch {
            resolve(null);
          }
        }
      );
    } catch {
      resolve(null);
    }
  });
}
function startProactive() {
  const s = store.getSettings();
  proactive = proactiveModule.createProactiveScheduler({
    getProfile: () => profile,
    persistLines: (lines) => store.saveProactiveLines(lines),
    generateLine: async ({ recentLines, trigger }) => {
      if (!dialogues) throw new Error("「让她冒出小台词」关着，我没法主动开口。");
      const problem = apiReady();
      if (problem) throw new Error(problem);
      const foregroundProgram = await detectForegroundProgram();
      const allowedAppTerms = foregroundProgram
        ? [...new Set([foregroundProgram.name, foregroundProgram.process].filter(Boolean))]
        : [];
      const messages = profileModule.buildProactiveMessages(profile, recentLines, { ...trigger, app: foregroundProgram });
      const text = await callModelInCharacter(messages, "喂，别只顾着忙，偶尔也看看我嘛。", allowedAppTerms);
      return profileModule.sanitizeProactiveLine(text, profile.name);
    },
    speak: (payload) => {
      const result = sayBubble(payload.text, payload.durationMs, "normal");
      if (result.ok && chatWin && !chatWin.isDestroyed()) {
        chatWin.webContents.send("proactive-speech", { text: result.text, at: new Date().toISOString() });
      }
      return result;
    },
    logger: console
  });
  proactive.seedRecent(store.getProactiveLines());
  if (s.proactiveMinutes > 0) proactive.setIntervalMinutes(s.proactiveMinutes);
}
function settingsForRenderer() {
  const s = store.getSettings();
  return {
    api: {
      baseUrl: s.baseUrl,
      apiKey: s.apiKey,
      model: s.model,
      temperature: s.temperature,
      maxTokens: s.maxTokens
    },
    profile,
    models: modelCache.slice(),
    proactive: proactive ? proactive.status() : { interval_minutes: 0, enabled: false }
  };
}
function registerAuxHandlers() {
  import_electron.ipcMain.handle("app-menu-data", (e) => {
    if (!menuWin || e.sender !== menuWin.webContents) return null;
    return menuData;
  });
  import_electron.ipcMain.on("app-menu-select", (e, id) => {
    if (!menuWin || e.sender !== menuWin.webContents) return;
    const item = menuActions.get(id);
    if (!item || typeof item.click !== "function") return;
    let arg;
    if (item.type === "checkbox") {
      item.checked = !item.checked;
      arg = { checked: item.checked, type: item.type, label: item.label };
    } else if (item.type === "radio") {
      item.checked = true;
      arg = { checked: true, type: item.type, label: item.label };
    } else {
      arg = { type: item.type || "normal", label: item.label };
    }
    setImmediate(() => {
      try {
        item.click(arg);
      } catch (err) {
        console.warn("[xiaofan] menu action failed", err);
      }
      refreshAppMenu();
    });
  });
  import_electron.ipcMain.on("app-menu-close", (e) => {
    if (menuWin && e.sender === menuWin.webContents) closeAppMenu();
  });
  import_electron.ipcMain.on("edit-set-view", (e, view) => {
    if (editWin && e.sender === editWin.webContents) editWin.webContents.send("edit-set-view", view || "api");
  });
  import_electron.ipcMain.on("dialog-resize", (e, size) => {
    const bw = [editWin, chatWin].find((w) => w && !w.isDestroyed() && w.webContents === e.sender);
    if (!bw || !size || !Number.isFinite(size.width) || !Number.isFinite(size.height)) return;
    const width = Math.max(360, Math.min(1000, Math.round(size.width)));
    const height = Math.max(360, Math.min(860, Math.round(size.height)));
    const [cw, ch] = bw.getContentSize();
    if (Math.abs(cw - width) > 8 || Math.abs(ch - height) > 8) bw.setContentSize(width, height);
  });
  import_electron.ipcMain.handle("edit-load", (e, view) => {
    if (!editWin || e.sender !== editWin.webContents) throw new Error("无权访问");
    return { ...settingsForRenderer(), view: view || editInitialView || "api" };
  });
  import_electron.ipcMain.handle("edit-save", (e, data) => {
    if (!editWin || e.sender !== editWin.webContents) return { ok: false, message: "无权访问" };
    try {
      if (data && data.profile) profile = profileModule.saveProfile(profileFile(), data.profile);
      if (data && data.api) store.saveSettings(data.api);
      if (chatWin && !chatWin.isDestroyed()) chatWin.webContents.send("chat-update", chatPayload());
      return { ok: true };
    } catch (err) {
      return { ok: false, message: "保存失败：" + (err?.message || err) };
    }
  });
  import_electron.ipcMain.handle("edit-models", async (e, payload) => {
    if (!editWin || e.sender !== editWin.webContents) return { ok: false, error: "无权访问" };
    try {
      const models = await refreshModels(payload);
      return { ok: true, models };
    } catch (err) {
      return { ok: false, error: messageForError(err) };
    }
  });
  import_electron.ipcMain.handle("edit-test", async (e, payload) => {
    if (!editWin || e.sender !== editWin.webContents) return { ok: false, error: "无权访问" };
    if (payload && payload.api) store.saveSettings(payload.api);
    const mode = payload?.mode === "speech" ? "speech" : "chat";
    try {
      const messages = profileModule.buildTestMessages(profile);
      const text = await callModelInCharacter(messages, "你好呀，我是" + profile.name + "。");
      if (!text) throw new Error("模型没有返回内容。");
      if (mode === "speech") {
        const said = sayBubble(text, 4200, "normal");
        if (!said.ok) return { ok: false, error: said.message || "无法显示气泡" };
      }
      return { ok: true, text, mode };
    } catch (err) {
      return { ok: false, error: messageForError(err) };
    }
  });
  import_electron.ipcMain.on("edit-close", (e) => {
    if (editWin && e.sender === editWin.webContents) editWin.close();
  });
  import_electron.ipcMain.on("chat-close", (e) => {
    if (chatWin && e.sender === chatWin.webContents) chatWin.close();
  });
  import_electron.ipcMain.on("chat-settings", (e, view) => {
    if (chatWin && e.sender === chatWin.webContents) openEdit(view || "api");
  });

  import_electron.ipcMain.handle("chat-load", (e) => {
    if (!chatWin || e.sender !== chatWin.webContents) throw new Error("无权访问");
    return chatPayload();
  });
  import_electron.ipcMain.handle("chat-send", async (e, text) => {
    if (!chatWin || e.sender !== chatWin.webContents) return { ok: false, message: "无权访问" };
    return await sendChat(text);
  });
  import_electron.ipcMain.handle("chat-retry", async (e) => {
    if (!chatWin || e.sender !== chatWin.webContents) return { ok: false, message: "无权访问" };
    return await retryChat();
  });
  import_electron.ipcMain.handle("chat-clear", (e) => {
    if (!chatWin || e.sender !== chatWin.webContents) return { ok: false };
    if (chatPending) return { ok: false, message: "请等待当前回复完成。" };
    store.clearHistory();
    broadcastChat();
    return { ok: true, history: [], pending: false, notice: chatNotice() };
  });
}
function applyProactiveMinutes(minutes) {
  const n = proactiveModule.VALID_MINUTES.includes(Number(minutes)) ? Number(minutes) : 0;
  clearProactiveNotice();
  store.saveSettings({ proactiveMinutes: n, proactiveEnabled: n > 0 });
  proactive.setIntervalMinutes(n);
  return n;
}
function proactiveBlocker() {
  const problem = apiReady();
  if (problem) return problem;
  if (!dialogues) return "「让她冒出小台词」已关闭，无法显示气泡文字。请先在右键菜单「她的样子和小习惯」里开启。";
  return "";
}
function showInfo(message) {
  closeAppMenu();
  import_electron.dialog.showMessageBox({ type: "info", title: "小梵", message, buttons: ["知道了"] });
}
function proactiveMenuTemplate() {
  const s = store.getSettings();
  const st = proactive ? proactive.status() : { next_at: null, last_error: null, last_line: "", running: false };
  const intervalItems = proactiveModule.VALID_MINUTES.filter((n) => n > 0).map((minutes) => ({
    label: "每 " + minutes + " 分钟",
    type: "radio",
    checked: s.proactiveMinutes === minutes,
    click: () => {
      const problem = proactiveBlocker();
      if (problem) {
        showInfo(problem);
        return;
      }
      applyProactiveMinutes(minutes);
    }
  }));
  const stateLabel = proactiveNotice
    ? proactiveNotice
    : st.running
      ? "她正在想词…"
      : s.proactiveMinutes > 0
        ? "她每 " + s.proactiveMinutes + " 分钟会来找你一次" + (st.next_at ? "，下次约 " + new Date(st.next_at).toLocaleTimeString() : "")
        : "她还在等你先开口";
  return [
    { label: stateLabel, enabled: false },
    { label: "会结合当前时间和你在用的程序来搭话", enabled: false },
    {
      label: "现在就来找你",
      click: () => {
        const problem = proactiveBlocker();
        if (problem) {
          showInfo(problem);
          return;
        }
        clearProactiveNotice();
        proactive.triggerNow().catch((err) => console.warn("[xiaofan-proactive]", err));
      }
    },
    { type: "separator" },
    {
      label: "先别主动来找我",
      enabled: s.proactiveMinutes > 0,
      click: () => {
        applyProactiveMinutes(0);
        setProactiveNotice("好，先不主动来找你了。");
      }
    },
    { type: "separator" },
    { type: "grid", columns: 3, items: intervalItems },
    ...(st.last_error
      ? [{ type: "separator" }, { label: "刚才没说出来：" + String(st.last_error).slice(0, 60), enabled: false }]
      : [])
  ];
}
function startApiServer() {
  const dir = (0, import_node_path.dirname)(import_electron.app.getPath("exe"));
  apiDocFile = (0, import_node_path.join)(dir, "API接口说明.txt");
  const loaded = apiModule.loadConfig({
    file: (0, import_node_path.join)(dir, "api-config.json"),
    env: process.env
  });
  apiServer = apiModule.createApiServer({
    ...loaded.config,
    version: import_electron.app.getVersion(),
    warnings: loaded.warnings,
    speak: apiSpeak,
    status: apiSnapshot
  });
  apiInfo = { ...apiServer.getInfo(), warnings: loaded.warnings, error: "正在启动…" };
  apiServer.start().then((info) => {
    apiInfo = info;
  }).catch((err) => {
    apiInfo = { ...apiInfo, listening: false, error: "API 启动失败：" + (err?.message || err) };
  });
}
var napping = () => label === "\u6253\u54C8\u6B20" || label === "\u7761\u7740\u4E86" || label === "\u6253\u76F9\u4E2D";
function actionMenuTemplate(section) {
  return Object.entries(gestureCatalog)
    .filter(([, item]) => item.album && (item.section ?? "theatre") === section)
    .map(([action, item]) => ({
      label: item.label,
      click: () => interact(action)
    }));
}
function theaterMenuTemplate() {
  return actionMenuTemplate("theatre");
}
function tricksMenuTemplate() {
  return actionMenuTemplate("tricks");
}
function momentsMenuTemplate() {
  return actionMenuTemplate("moments");
}
function moreActionsMenuTemplate() {
  return [
    { label: "再登场一次", click: () => interact("entry") },
    { label: "提起来看看 · 也能拖着走", click: () => interact("lift") },
    { label: "我才没醉", click: () => interact("tipsy") },
    { label: "送你一颗心", click: () => interact("heart") },
    { label: "跟你撒个娇", click: () => interact("call") },
    { label: "夸夸她", click: () => interact("smile") },
    { label: "戳戳脸颊", click: () => interact("poke") },
    { label: "嘘，替我保密", click: () => interact("shush") },
    { label: "吃醋了", click: () => interact("jealous") },
    { label: "看那边 · 点指尖挑个地方", click: () => { closeAppMenu(); interact("point"); } },
    { label: "明天见 · 挥挥手", click: () => interact("bye") },
    { type: "separator" },
    { label: "拐个小弯走过去", click: () => interact("tour") },
    { label: "来来回回溜达给你看", click: () => interact("demo") },
    { label: "可灵小漫步 · 完整版", click: () => interact("turn") }
  ];
}
function sleepMenuTemplate() {
  return [
    { label: "先打个哈欠", click: () => interact("yawn") },
    { label: "眯一会儿 · 等下会醒", click: () => interact("nap") },
    { label: "哄她睡着", click: () => interact("sleep") },
    { label: "轻轻叫醒", enabled: napping(), click: () => interact("wake") },
    { type: "separator" },
    {
      label: "电脑空着 3 分钟，她就打个盹",
      type: "checkbox",
      checked: autoSleep,
      click: (item) => {
        autoSleep = item.checked;
        if (!autoSleep) send("idleTime", 0);
        remember();
      }
    }
  ];
}
function interactionMenuTemplate() {
  return [
    { label: napping() ? "轻轻叫醒" : "叫她一声 · 看她歪头", click: () => interact("look") },
    { label: "碰个杯吧", click: () => { closeAppMenu(); interact("toast"); } },
    { label: "爱心小邀请", click: invite },
    { label: "抿一小口", click: () => interact("sip") },
    { label: "摸摸脑袋", click: () => interact("pat") },
    { type: "separator" },
    { label: "桌面把戏", submenu: tricksMenuTemplate() },
    { label: "奇遇时刻", submenu: momentsMenuTemplate() },
    { label: "小梵剧场", submenu: theaterMenuTemplate() },
    { label: "还有这些小动作", submenu: moreActionsMenuTemplate() },
    { label: "困了，想眯一会儿", submenu: sleepMenuTemplate() }
  ];
}
function aiSettingsMenuTemplate() {
  return [
    { label: "连接她的 AI", click: () => openEdit("api") },
    { label: "她是谁 · 性格小纸条", click: () => openEdit("dialogue") },
    { type: "separator" },
    { label: "让她偶尔主动来找你", submenu: proactiveMenuTemplate() },
    {
      label: "每次互动，都让她说心里话",
      type: "checkbox",
      checked: store.getSettings().realInteraction,
      click: (item) => {
        if (item.checked) {
          const problem = proactiveBlocker();
          if (problem) {
            showInfo(problem);
            return;
          }
        }
        store.saveSettings({ realInteraction: item.checked });
        realInteractionError = "";
        syncBuiltinSpeech();
      }
    },
    ...(store.getSettings().realInteraction && realInteractionError
      ? [{ label: "刚才没接上话：" + String(realInteractionError).slice(0, 50), enabled: false }]
      : []),
    { type: "separator" },
    { label: "小提醒：这两项会用一点 API 额度", enabled: false }
  ];
}
function appearanceMenuTemplate() {
  return [
    {
      label: "让她冒出小台词",
      type: "checkbox",
      checked: dialogues,
      click: (item) => {
        dialogues = item.checked;
        send("dialogues", dialogues);
        if (!dialogues && label === "待机") send("act", "shush");
        remember();
      }
    },
    {
      label: "鼠标停一停，她会理你",
      type: "checkbox",
      checked: react,
      click: (item) => {
        react = item.checked;
        send("react", react);
        remember();
      }
    },
    {
      label: "开机时来一次爱心邀请",
      type: "checkbox",
      checked: intro,
      click: (item) => {
        intro = item.checked;
        remember();
      }
    },
    {
      label: "让她一直在最前面",
      type: "checkbox",
      checked: onTop,
      click: (item) => {
        onTop = item.checked;
        win.setAlwaysOnTop(onTop);
        remember();
      }
    },
    {
      label: "听她说日语",
      submenu: [0, 35, 65, 100].map((v) => ({
        label: v ? (v === 35 ? "小声 · 35%" : v === 65 ? "平常 · 65%" : "大声 · 100%") : "不出声",
        type: "radio",
        checked: volume === v,
        click: () => {
          volume = v;
          send("level", volume);
          remember();
        }
      }))
    },
    { type: "separator" },
    {
      label: "她的个头",
      submenu: [192, 254, 344].map((n) => ({
        label: n === 192 ? "小小只" : n === 254 ? "刚刚好" : "大一点",
        type: "radio",
        checked: n === w,
        click: () => {
          w = n;
          configure();
        }
      }))
    }
  ];
}
function movementMenuTemplate() {
  return [
    {
      label: "回头看看我",
      enabled: label.startsWith("步行 ·") || ["可灵漫步", "可灵 · 转身起步", "可灵 · 向右走"].includes(label),
      click: () => {
        requestRealInteraction("叫你转身回头看看他", "menu");
        send("turnNow");
      }
    },
    { type: "separator" },
    { label: "指个地方落脚…   Shift + 单击", click: select },
    {
      label: "回任务栏歇会儿",
      click: () => {
        requestRealInteraction("让你回任务栏歇一会儿", "menu");
        send("home");
      }
    },
    ...[
      ["rail", "沿任务栏溜达"],
      ["free", "在桌面上随便逛"],
      ["off", "先不走了"]
    ].map(([key, text]) => ({
      label: text,
      type: "radio",
      checked: mode === key,
      click: () => {
        mode = key;
        send("mode", key);
        remember();
      }
    })),
    { type: "separator" },
    { label: "回主屏中间", click: recall }
  ];
}
function menuTemplate() {
  return [
    { label: "聊两句", click: openChat },
    { type: "separator" },
    { label: "陪她玩", submenu: interactionMenuTemplate() },
    { label: "小梵的 AI 小窝", submenu: aiSettingsMenuTemplate() },
    { label: "她的样子和小习惯", submenu: appearanceMenuTemplate() },
    { label: "带她走走", submenu: movementMenuTemplate() },
    { type: "separator" },
    { label: "没什么，只是看看", click: () => closeAppMenu() },
    { label: "让小梵休息（退出）", click: () => import_electron.app.quit() }
  ];
}
function serializeMenuTemplate(items) {
  const actions = new Map();
  const walk = (list) =>
    (Array.isArray(list) ? list : [])
      .map((item) => {
        if (!item || item.visible === false) return null;
        if (item.type === "separator") return { type: "separator" };
        if (item.type === "grid") {
          return {
            type: "grid",
            columns: Math.max(1, Math.min(4, Number(item.columns) || 3)),
            items: walk(item.items)
          };
        }
        const hasSubmenu = Array.isArray(item.submenu);
        const type = hasSubmenu
          ? "submenu"
          : item.type === "checkbox" || item.type === "radio"
            ? item.type
            : "normal";
        const out = {
          type,
          label: item.label == null ? "" : String(item.label),
          enabled: item.enabled !== false,
          checked: item.checked === true
        };
        if (hasSubmenu) {
          out.submenu = walk(item.submenu);
          return out;
        }
        if (typeof item.click === "function") {
          out.id = ++menuActionSeq;
          actions.set(out.id, item);
        } else {
          out.enabled = false;
        }
        return out;
      })
      .filter(Boolean);
  return { items: walk(items), actions };
}
function refreshAppMenu() {
  if (!menuWin || menuWin.isDestroyed() || !menuData) return;
  const serialized = serializeMenuTemplate(menuTemplate());
  menuActions = serialized.actions;
  menuData = { ...menuData, items: serialized.items };
  try {
    menuWin.webContents.send("app-menu-update", menuData);
  } catch (err) {
    console.warn("[xiaofan] menu refresh failed", err);
  }
}
function clearProactiveNotice() {
  proactiveNotice = "";
  if (proactiveNoticeTimer) {
    clearTimeout(proactiveNoticeTimer);
    proactiveNoticeTimer = null;
  }
}
function setProactiveNotice(text) {
  proactiveNotice = String(text || "");
  if (proactiveNoticeTimer) clearTimeout(proactiveNoticeTimer);
  proactiveNoticeTimer = setTimeout(() => {
    proactiveNoticeTimer = null;
    proactiveNotice = "";
    refreshAppMenu();
  }, 3000);
}
function closeAppMenu() {
  clearProactiveNotice();
  const current = menuWin;
  menuWin = null;
  menuData = null;
  menuActions = new Map();
  if (current && !current.isDestroyed()) current.destroy();
}
function showAppMenu() {
  if (!store) return;
  closeAppMenu();
  const point = import_electron.screen.getCursorScreenPoint();
  const display = import_electron.screen.getDisplayNearestPoint(point);
  const serialized = serializeMenuTemplate(menuTemplate());
  menuActions = serialized.actions;
  menuData = {
    items: serialized.items,
    anchor: {
      x: Math.round(point.x - display.bounds.x),
      y: Math.round(point.y - display.bounds.y)
    }
  };
  const bw = new import_electron.BrowserWindow({
    x: display.bounds.x,
    y: display.bounds.y,
    width: display.bounds.width,
    height: display.bounds.height,
    frame: false,
    transparent: true,
    backgroundColor: "#00000000",
    resizable: false,
    movable: false,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    alwaysOnTop: true,
    hasShadow: false,
    show: false,
    webPreferences: { ...prefs("menu"), backgroundThrottling: false }
  });
  menuWin = bw;
  let menuShownAt = 0;
  bw.setAlwaysOnTop(true, "pop-up-menu");
  bw.once("ready-to-show", () => {
    if (menuWin === bw && !bw.isDestroyed()) {
      bw.show();
      bw.focus();
      menuShownAt = Date.now();
    }
  });
  bw.on("blur", () => {
    if (menuWin === bw && Date.now() - menuShownAt > 120) closeAppMenu();
  });
  bw.on("closed", () => {
    if (menuWin === bw) {
      menuWin = null;
      menuData = null;
      menuActions = new Map();
    }
  });
  bw.webContents.on("render-process-gone", () => {
    if (menuWin === bw) closeAppMenu();
  });
  bw.loadFile((0, import_node_path.join)(base, "menu.html")).catch(() => {
    if (menuWin === bw) closeAppMenu();
  });
}
var invitation;
var idlePoll;
function invite() {
  closeAppMenu();
  if (panel || invitation || !display) return;
  const area = display.workArea;
  const width = Math.min(1170, Math.round(area.width * 0.96), Math.round(area.height * 1.34));
  const height = Math.ceil(width / 1.44);
  const board = new import_electron.BrowserWindow({
    width,
    height,
    x: Math.round(area.x + (area.width - width) / 2),
    y: Math.round(area.y + (area.height - height) / 2),
    frame: false,
    transparent: true,
    resizable: false,
    skipTaskbar: true,
    alwaysOnTop: true,
    show: false,
    hasShadow: false,
    webPreferences: prefs("invite")
  });
  invitation = board;
  send("choose");
  let answer = "cancel";
  const dismiss = () => {
    if (!board.isDestroyed()) board.close();
  };
  const dismissOnAnswer = (e, v) => {
    if (e.sender !== board.webContents || !["yes", "no", "hesitated", "cancel"].includes(v)) return;
    answer = v;
    dismiss();
  };
  import_electron.ipcMain.on("answer", dismissOnAnswer);
  board.once("ready-to-show", () => {
    if (!selftest && !board.isDestroyed()) {
      board.setAlwaysOnTop(true, "pop-up-menu");
      board.show();
      board.focus();
    }
  });
  board.on("closed", () => {
    import_electron.ipcMain.off("answer", dismissOnAnswer);
    invitation = null;
    send("resume");
    send("answer", answer);
  });
  board.once("blur", dismiss);
  board.webContents.once("render-process-gone", dismiss);
  board.loadFile((0, import_node_path.join)(base, "invite.html")).catch(dismiss);
}
function select() {
  closeAppMenu();
  if (panel || invitation) return;
  send("choose");
  const box = display.workArea;
  const picker = new import_electron.BrowserWindow({
    ...box,
    transparent: true,
    frame: false,
    resizable: false,
    alwaysOnTop: true,
    skipTaskbar: true,
    hasShadow: false,
    show: false,
    webPreferences: prefs("choose")
  });
  panel = picker;
  picker.setAlwaysOnTop(true, "pop-up-menu");
  picker.on("closed", () => {
    panel = null;
    clearTimeout(timer);
    send("resume");
  });
  picker.once("ready-to-show", () => {
    if (!selftest && !picker.isDestroyed()) {
      picker.show();
      picker.focus();
    }
  });
  picker.on("blur", () => {
    if (!picker.isDestroyed()) picker.close();
  });
  picker.loadFile((0, import_node_path.join)(base, "choose.html"));
  timer = setTimeout(() => {
    if (!picker.isDestroyed()) picker.close();
  }, 15e3);
}
function placeWindow(x, y) {
  win.setBounds({ x, y, width: w, height: w + 2 * margin });
}
function placeAtAnchor() {
  placeWindow(Math.round(at.x - w / 2), Math.round(at.y - w * ground / size) - margin);
}
function syncBuiltinSpeech() {
  if (store) send("builtinSpeech", !store.getSettings().realInteraction);
}
function configure(arrive = false) {
  display = import_electron.screen.getPrimaryDisplay();
  const area = display.workArea;
  w = Math.min(w, area.width, area.height);
  at = at || {
    x: area.x + area.width * (selftest ? 0.38 : 0.29),
    y: area.y + area.height
  };
  at = bound(at.x, at.y, area, w);
  placeAtAnchor();
  syncBuiltinSpeech();
  send("config", { area, w, at, arrive, settings: { mode, react: react && !selftest, bank, volume, dialogues } });
}
function lock(nav) {
  nav.setWindowOpenHandler(() => ({ action: "deny" }));
  nav.on("will-navigate", (e) => e.preventDefault());
}
import_electron.app.on("web-contents-created", (_, nav) => lock(nav));
import_electron.app.whenReady().then(async () => {
  store = settingsModule.createStore(import_electron.app.getPath("userData"));
  profile = profileModule.loadProfile(profileFile());
  startApiServer();
  startProactive();
  registerAuxHandlers();
  win = new import_electron.BrowserWindow({
    show: false,
    frame: false,
    transparent: true,
    resizable: false,
    skipTaskbar: true,
    focusable: false,
    alwaysOnTop: onTop,
    hasShadow: false,
    backgroundColor: "#00000000",
    webPreferences: prefs("preload")
  });
  if (selftest) {
    win.webContents.setAudioMuted(true);
    win.setOpacity(0);
    win.webContents.on("console-message", (event) => console.log("renderer", event.message));
  }
  win.once("ready-to-show", () => win.showInactive());
  win.setIgnoreMouseEvents(true, { forward: true });
  const icon = import_electron.nativeImage.createFromPath((0, import_node_path.join)(base, "icon.png"));
  tray = new import_electron.Tray(icon.resize({ width: 32, height: 32 }));
  tray.setToolTip("\u5C0F\u68B5\u684C\u5BA0 \u00B7 \u78B0\u676F\u3000\u53F3\u952E\uFF0C\u770B\u770B\u5979");
  tray.on("right-click", () => showAppMenu());
  tray.on("click", recall);
  import_electron.ipcMain.on("init", () => configure(!intro));
  import_electron.ipcMain.on("pick", (e) => {
    if (e.sender === win.webContents) select();
  });
  import_electron.ipcMain.on("invite", (e) => {
    if (e.sender === win.webContents) invite();
  });
  import_electron.ipcMain.on("picked", (e, p) => {
    if (!panel || e.sender !== panel.webContents) return;
    if (p && Number.isFinite(p.x) && Number.isFinite(p.y)) {
      const bounds = panel.getContentBounds();
      if (selftest) console.log("Picker", bounds, p);
      requestRealInteraction("在桌面上给你指了一个落脚点，让你走过去", "touch");
      send("go", { x: p.x + bounds.x, y: p.y + bounds.y });
    }
    panel.close();
  });
  import_electron.ipcMain.on("place", (e, p) => {
    if (e.sender !== win.webContents || !Number.isFinite(p.x) || !Number.isFinite(p.y)) return;
    at = bound(p.x, p.y, display.workArea, w);
    placeAtAnchor();
  });
  import_electron.ipcMain.on("status", (_, s) => {
    label = s;
    if (s === "\u5F85\u673A") remember();
    if (selftest && /失败/.test(s)) throw Error(s);
    if (selftest) console.log(s);
  });
  import_electron.ipcMain.on("hit", (_, v) => {
    canHit = !!v;
    win.setIgnoreMouseEvents(!canHit, canHit ? void 0 : { forward: true });
  });
  import_electron.ipcMain.on("menu", () => showAppMenu());
  import_electron.ipcMain.on("touch", (e, action) => {
    if (!win || win.isDestroyed() || e.sender !== win.webContents) return;
    touchInteraction(action);
  });
  import_electron.ipcMain.on("ambient", (e, action) => {
    if (!win || win.isDestroyed() || e.sender !== win.webContents) return;
    ambientInteraction(action);
  });
  import_electron.ipcMain.once("ready", () => {
    rendererReady = true;
    if (intro) invite();
    if (!selftest)
      idlePoll = setInterval(() => {
        if (!autoSleep || panel || invitation || win.isDestroyed()) return;
        const seconds = import_electron.powerMonitor.getSystemIdleTime();
        if (seconds >= 180 || seconds < 4) send("idleTime", seconds);
      }, 1600);
    interval = setInterval(() => {
      if (win.isDestroyed()) return;
      const [x, y] = win.getPosition(), p = import_electron.screen.getCursorScreenPoint();
      if (!selftest && (canHit || p.x >= x && p.x < x + w && p.y >= y + margin && p.y < y + margin + w))
        send("hit", { x: p.x - x, y: p.y - y - margin });
    }, 36);
    if (selftest)
      test().then(() => {
        console.log("ROAM PASS");
        import_electron.app.exit(0);
      }).catch((err) => {
        console.error(err);
        import_electron.app.exit(1);
      });
  });
  for (const e of ["display-metrics-changed", "display-removed", "display-added"])
    import_electron.screen.on(e, () => {
      closeAppMenu();
      panel?.close();
      invitation?.close();
      configure();
    });
  await win.loadFile((0, import_node_path.join)(base, "pet.html"));
});
import_electron.app.on("before-quit", () => {
  if (label !== "\u843D\u5730\u95EE\u5019") remember();
  clearInterval(interval);
  clearInterval(idlePoll);
  clearTimeout(timer);
  rendererReady = false;
  proactive?.stop();
  closeAppMenu();
  apiServer?.stop();
  tray?.destroy();
});
import_electron.app.on("window-all-closed", () => import_electron.app.quit());
if (selftest)
  setTimeout(() => {
    console.error("Playback timeout", label);
    import_electron.app.exit(1);
  }, 135e3);
async function test() {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const initial = { x: at.x, y: display.workArea.y + display.workArea.height };
  const verifySize = () => {
    const [width, height] = win.getContentSize();
    if (Math.abs(width - w) > 2 || Math.abs(height - w - 2 * margin) > 2)
      throw Error("Window grew after movement " + JSON.stringify({ width, height, w, margin }));
  };
  const until = async (cond, ms) => {
    for (let i = 0; i < ms; i += 50) {
      if (cond()) return;
      await sleep(50);
    }
    throw Error("Expected motion not observed " + JSON.stringify({ label, at }));
  };
  await until(() => label === "\u843D\u5730\u95EE\u5019" && at.y < initial.y - w * 0.45, 2500);
  const caption = () => win.webContents.executeJavaScript(`(() => {
    const b=document.querySelector('#fan-dialogue'),r=b.getBoundingClientRect()
    return b.hidden ? null : {text:b.textContent,action:b.dataset.action,top:r.top,bottom:r.bottom,through:getComputedStyle(b).pointerEvents}
  })()`);
  await sleep(2150);
  const introLine = await caption();
  if (introLine?.action !== "entry" || introLine.top < 0 || introLine.bottom > margin || introLine.through !== "none")
    throw Error("Entry bubble " + JSON.stringify(introLine));
  console.log("DIALOGUE PASS", introLine);
  await until(() => label === "\u5F85\u673A" && at.y === initial.y, 6500);
  send("dialogues", false);
  send("act", "look");
  await until(() => label === "\u6B6A\u5934\u56DE\u5E94", 2500);
  await until(() => label === "\u5F85\u673A", 5400);
  if (await caption()) throw Error("Disabled dialogue visible");
  send("dialogues", true);
  send("act", "demo");
  await until(() => label.includes("\u5411\u53F3 \xB7 \u8D70\u52A8") && at.x > initial.x + 62, 4500);
  send("turnNow");
  await until(() => label.includes("\u5411\u5DE6 \xB7 \u8D70\u52A8"), 4e3);
  await until(() => label === "\u5F85\u673A", 5600);
  if (at.x >= initial.x || at.y !== initial.y) throw Error("Reverse did not travel to the left");
  verifySize();
  at = null;
  configure();
  await sleep(200);
  send("act", "turn");
  await sleep(1060);
  send("turnNow");
  await sleep(3400);
  if (label !== "\u5F85\u673A" || at.x - initial.x < 55 || at.x - initial.x > 110)
    throw Error("Early turn failed " + JSON.stringify({ at, initial, label }));
  at = null;
  configure();
  await sleep(300);
  const check = async (goal) => {
    send("go", goal);
    for (let i = 0; i < 168; i++) {
      await sleep(50);
      if (Math.hypot(goal.x - at.x, goal.y - at.y) <= 1.5 && label === "\u5F85\u673A") {
        const [x, y] = win.getPosition();
        if (Math.hypot(x + w / 2 - goal.x, y + margin + w * ground / size - goal.y) > 2)
          throw Error("Window/anchor mismatch");
        return;
      }
    }
    throw Error(JSON.stringify({ at, goal, label }));
  };
  await check({ x: at.x + 54, y: at.y });
  await check({ x: at.x, y: at.y - 43 });
  await check({ x: at.x - 38, y: at.y - 38 });
  send("go", { x: at.x - 120, y: at.y + 50 });
  await sleep(420);
  send("act", "sip");
  await sleep(360);
  let spot = { ...at };
  await sleep(560);
  if (label !== "\u5C0F\u914C\u4E00\u53E3" || at.x !== spot.x || at.y !== spot.y)
    throw Error("Movement survived interruption");
  await check(initial);
  send("hit", { x: w * 0.5, y: w * 0.4 });
  await sleep(330);
  if (!canHit) throw Error("Face hit lost");
  send("hit", { x: 0, y: 0 });
  await sleep(190);
  if (canHit) throw Error("Transparent corner blocked");
  const mouse = (type, x, y, mods = []) => {
    const [left, top] = win.getPosition();
    win.webContents.sendInputEvent({
      type,
      x,
      y: y + margin,
      globalX: left + x,
      globalY: top + y + margin,
      button: "left",
      clickCount: 1,
      modifiers: type === "mouseMove" ? ["leftButtonDown"] : mods
    });
  };
  mouse("mouseDown", 127, 103);
  await until(() => label === "\u88AB\u63D0\u8D77\u6765\u4E86", 2e3);
  await until(() => label === "\u60AC\u7A7A\u8E6C\u817F", 2600);
  if ((await caption())?.action !== "lift") throw Error("Missing lift bubble");
  mouse("mouseMove", 172, 67);
  await until(() => at.x > initial.x + 28 && at.y < initial.y - 18, 1200);
  mouse("mouseUp", 127, 103);
  await until(() => label === "\u7AD9\u7A33\u5566", 2300);
  await until(() => label === "\u5F85\u673A", 2400);
  await check(initial);
  send("act", "tipsy");
  await until(() => label === "\u6211\u624D\u6CA1\u9189", 1200);
  await until(() => label === "\u5F85\u673A", 6700);
  select();
  await new Promise((resolve) => panel.webContents.once("did-finish-load", resolve));
  panel.webContents.sendInputEvent({ type: "keyDown", keyCode: "Escape" });
  await sleep(420);
  if (panel) throw Error("Could not cancel picker");
  select();
  await new Promise((resolve) => panel.webContents.once("did-finish-load", resolve));
  const local = {
    x: initial.x - display.workArea.x - 18,
    y: initial.y - display.workArea.y - 19
  };
  panel.webContents.sendInputEvent({
    type: "mouseDown",
    button: "left",
    ...local,
    clickCount: 1
  });
  await until(() => label === "\u5F85\u673A" && Math.abs(at.x - initial.x + 18) < 2, 6200);
  if (panel || Math.abs(at.x - initial.x + 18) > 2 || Math.abs(at.y - initial.y + 19) > 2)
    throw Error("Picker mismatch " + JSON.stringify({ at, initial, panel: !!panel }));
  const anchor = { ...at };
  send("idleTime", 179);
  await sleep(110);
  if (label !== "\u5F85\u673A") throw Error("Early auto-nap");
  send("idleTime", 181);
  await until(() => label === "\u6253\u54C8\u6B20", 1500);
  await until(() => label === "\u7761\u7740\u4E86", 6750);
  send("idleTime", 1);
  await until(() => label === "\u7761\u773C\u60FA\u5FEA", 1300);
  await until(() => label === "\u5F85\u673A", 3500);
  send("act", "sleep");
  await until(() => label === "\u6253\u54C8\u6B20", 1e3);
  await until(() => label === "\u7761\u7740\u4E86", 6500);
  send("idleTime", 0);
  await sleep(350);
  if (label !== "\u7761\u7740\u4E86") throw Error("Manual sleep interrupted by unrelated input");
  mouse("mouseDown", 127, 100);
  mouse("mouseUp", 127, 100);
  await until(() => label === "\u7761\u773C\u60FA\u5FEA", 1400);
  await until(() => label === "\u5F85\u673A", 3400);
  mouse("mouseDown", 127, 133);
  mouse("mouseUp", 127, 133);
  await until(() => label === "\u9001\u4F60\u4E00\u9897\u5FC3", 1800);
  await sleep(3960);
  mouse("mouseDown", 182, 72);
  mouse("mouseUp", 182, 72);
  await until(() => invitation && !invitation.webContents.isLoading(), 2200);
  await sleep(850);
  if (await caption()) throw Error("Bubble during invitation");
  invitation.webContents.sendInputEvent({ type: "keyDown", keyCode: "Escape" });
  await until(() => !invitation, 1700);
  invite();
  await new Promise((resolve) => invitation.webContents.once("did-finish-load", resolve));
  await sleep(920);
  const [iw, ih] = invitation.getContentSize();
  const clickInvite = (type, x, y) => invitation.webContents.sendInputEvent({
    type,
    button: "left",
    x: Math.round(iw * x),
    y: Math.round(ih * y),
    clickCount: 1
  });
  clickInvite("mouseMove", 0.62, 0.59);
  await sleep(630);
  clickInvite("mouseMove", 0.39, 0.59);
  clickInvite("mouseDown", 0.39, 0.59);
  clickInvite("mouseUp", 0.39, 0.59);
  await until(() => !invitation && label === "\u843D\u5730\u95EE\u5019", 2400);
  await until(() => label === "\u5403\u918B\u4E86", 6900);
  if (Math.hypot(at.x - anchor.x, at.y - anchor.y) > 1.5)
    throw Error("Changed the resting point during invite");
  console.log("NATIVE NIGHT PASS");
  send("act", "yawn");
  await until(() => label === "\u6253\u54C8\u6B20", 1100);
  await until(() => label === "\u5F85\u673A", 5e3);
  send("act", "tour");
  await until(() => label.includes("\u8D70\u52A8"), 3200);
  mouse("mouseDown", 127, 104, ["shift"]);
  mouse("mouseUp", 127, 104, ["shift"]);
  await until(() => panel && !panel.webContents.isLoading(), 2200);
  await sleep(130);
  const frozen = { ...at };
  await sleep(370);
  if (at.x !== frozen.x || at.y !== frozen.y) throw Error("The route moved during selection");
  panel.webContents.sendInputEvent({ type: "keyDown", keyCode: "Escape" });
  await until(() => !panel && label.includes("\u8F6C\u8EAB"), 5500);
  await until(() => label === "\u5F85\u673A", 15e3);
  if (Math.hypot(at.x - anchor.x, at.y - anchor.y) > 1.5) throw Error("A demo did not return home");
  verifySize();
  console.log("NATIVE TOUR PASS");
}
