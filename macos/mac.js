"use strict";
const $ = (s) => document.querySelector(s),
  all = (s) => [...document.querySelectorAll(s)],
  root = document.documentElement;
const post = (op, value = "") =>
  window.webkit.messageHandlers.leaf.postMessage({ op, value });
window.onerror = (m, f, l) => post("error", String(m) + " @ " + l);
const ring =
  '<svg viewBox="0 0 310 144" fill="none" stroke="currentColor" stroke-width="28">' +
  rhineLoops()
    .map((d) => '<path d="' + d + '"/>')
    .join("") +
  '<path stroke-width="12" d="M44 71h51M69 45v52M218 71h45"/></svg>';
$("#seal").innerHTML = ring;
$("#loader").innerHTML = ring + "RHINE LAB　/　09";
let p,
  ed,
  pr,
  dial,
  entry,
  night,
  clientMode,
  active = false,
  tab = 0,
  layoutRoot,
  src,
  customURL,
  lastSync = "",
  forecast,
  solarKey,
  measurements = {},
  lastTick = 0,
  total = 0,
  left,
  bag = [],
  portraitBag = [],
  entered = 0,
  usageNode,
  quotaGroup,
  quotaItems,
  quotaDial,
  quotaTime,
  speedBox,
  speedRate,
  speedAvg,
  clockBox,
  clockVal,
  clockNext;
const shade = $("#shade"),
  box = $("#cinema"),
  video = $("video"),
  caption = $("#caption"),
  capFirst = $("#capFirst"),
  capSecond = $("#capSecond");

const LANG_LABELS = { zh: "中配", ja: "日配", en: "英配" };
const SCENE_LIST = [
  ["portrait", "点击立绘"],
  ["rest", "休息提醒"],
  ["complete", "任务完成"],
  ["approval", "等待审批"],
];
const WHISPER_FACES = {
  散步: 9,
  喝水: 3,
  休息: 2,
  糖果: 6,
  歇脚: 4,
  撑伞: 10,
  烦恼: 8,
  放松: 9,
};
const PORTRAIT_REPLIES = [
  [7, "咦？博士，你叫我呀？"],
  [3, "让我猜猜……", "你在试我是不是水分身？"],
  [11, "轻一点嘛。", "水分身也是会怕痒的哦。"],
  [10, "噗……骗你的！", "怕痒的当然是我本人啦。"],
  [9, "好啦，轮到我了。", "博士，手指借我一下？"],
  [6, "……戳！", "嘿嘿，这下扯平啦。"],
  [5, "还来？那我叫帮手喽。"],
  [6, "杯子里的那位，", "快，帮我按住博士的手！"],
  [4, "……博士。", "你把我的帮手喝掉啦？"],
  [9, "嗯，算啦。", "至少你有好好喝水。"],
];

const opts = {
  voice: "ja",
  openingVoice: "ja",
  portraitVoice: "follow",
  restVoice: "follow",
  completeVoice: "follow",
  approvalVoice: "follow",
  portraitTap: true,
  mode: "short",
  frame: "auto",
  wave: true,
  sound: false,
  volume: 45,
  remind: false,
  interval: 50,
  whisperVolume: 40,
  spoken: true,
  task: false,
  threshold: 15,
  bg: true,
  taskVolume: 40,
  dnd: false,
  start: "22:00",
  end: "08:00",
  pause: 0,
  quota: false,
  gauge: "cells",
  speed: false,
  timer: false,
  online: false,
  pacing: true,
  hide: false,
  side: 278,
  bar: 88,
  appearance: "follow",
  sync: false,
  city: "北京",
  lat: 39.9,
  lon: 116.41,
  left: false,
  hover: true,
  sweep: true,
  custom: false,
  chosen: 0,
  autoOpen: false,
  landing: "resume",
  fontEnabled: false,
  uiFont: "keep",
  codeFont: "keep",
};

const note = (s) => ($("#note").textContent = s),
  btn = (k, v) => '<button data-action="' + k + '">' + v + "</button>",
  row = (label, ctrl) =>
    '<div class="row"><span>' + label + "</span>" + ctrl + "</div>",
  toggle = (k, name, extra = "") =>
    row(
      name,
      extra +
        '<input aria-label="' +
        name +
        '" data-k="' +
        k +
        '" type="checkbox">',
    ),
  field = (k, type = "number", extra = "") =>
    '<input data-k="' + k + '" type="' + type + '" ' + extra + ">",
  range = (k, title, max = 100) =>
    row(
      title,
      field(k, "range", 'min="0" max="' + max + '"') +
        '<output id="' +
        k +
        'Value"></output>',
    ),
  group = (k, d) =>
    '<div class="group">' +
    Object.entries(d)
      .map(
        ([v, t]) =>
          '<button data-opt="' + k + '" data-v="' + v + '">' + t + "</button>",
      )
      .join("") +
    "</div>",
  actions = (...a) => '<div class="actions">' + a.join("") + "</div>",
  h = (t) => "<h3>" + t + "</h3>",
  tip = (t) => "<p>" + t + "</p>";
const time = (t) =>
    new Date(t).toLocaleTimeString("zh-CN", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }),
  clock = (s) =>
    [Math.floor(s / 3600), Math.floor(s / 60) % 60, Math.floor(s % 60)]
      .map((i) => ("0" + Math.max(0, i)).slice(-2))
      .join(":");
const cities = leafCities();
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

function sceneVoice(scene) {
  const daily = Object.hasOwn(LANG_LABELS, p?.voice) ? p.voice : "ja";
  if (scene === "opening") {
    return Object.hasOwn(LANG_LABELS, p?.openingVoice) ? p.openingVoice : daily;
  }
  const v = p?.[scene + "Voice"];
  return Object.hasOwn(LANG_LABELS, v) ? v : daily;
}

// Portrait expression & zero-ghosting speaking highlight layer (v0.5.2).
let speakingLayer = null,
  speakingLit = false,
  speakingFade = null,
  whisperSpeaking = false,
  alertSpeakingNow = false,
  activeFaceId = null,
  audioSeq = 0,
  activeAudioToken = 0;

function finishSpeakingFade() {
  speakingFade?.cancel();
  speakingFade = null;
  if (!speakingLit) speakingLayer?.remove();
}

function lightPortrait(on, immediate = false) {
  if (!speakingLayer) return;
  const changed = speakingLit !== on;
  speakingLit = on;
  if (on && speakingLayer.parentNode !== pr) pr.append(speakingLayer);
  if (immediate || reducedMotion.matches || !speakingLayer.animate) {
    finishSpeakingFade();
    return;
  }
  if (!changed) return;
  const from = speakingFade
    ? Number(getComputedStyle(speakingLayer).opacity)
    : Number(!on);
  const to = Number(on);
  if (from === to) {
    finishSpeakingFade();
    return;
  }
  speakingFade?.cancel();
  const motion = (speakingFade = speakingLayer.animate(
    [{ opacity: from }, { opacity: to }],
    {
      duration: (on ? 240 : 360) * Math.sqrt(Math.abs(to - from)),
      easing: on ? "cubic-bezier(.32,0,.25,1)" : "ease-in-out",
      fill: "both",
    },
  ));
  motion.onfinish = () => {
    if (speakingFade === motion) finishSpeakingFade();
  };
}
reducedMotion.addEventListener("change", () => {
  if (reducedMotion.matches) finishSpeakingFade();
});

function showSpeaker() {
  if (!pr || p?.custom || !portraitPack?.hasSpeaking) return;
  const shown = !!(
    window.boxes?.portrait?.show &&
    !window.boxes.portrait.missing &&
    window.boxes.portrait.opacity > 0
  );
  if (!shown || p.hide || dial?.open || playing) {
    lightPortrait(false, true);
    return;
  }
  if (!whisperSpeaking && !alertSpeakingNow) {
    lightPortrait(false);
    return;
  }
  if (!speakingLayer) {
    speakingLayer = document.createElement("div");
    speakingLayer.className = "lv-speaking";
    speakingLayer.setAttribute("aria-hidden", "true");
    speakingLayer.style.backgroundImage =
      'url("expressions/speaking-body.png")';
  }
  lightPortrait(true);
}

function face(id) {
  const key = id != null ? String(id) : null;
  if (!key || !portraitPack?.expressions?.includes(key) || p?.custom) {
    activeFaceId = null;
    if (pr?.hasAttribute("data-lv-expression")) {
      pr.removeAttribute("data-lv-expression");
      pr.style.removeProperty("--lv-speaking-face");
      pr.style.removeProperty("--lv-expression-day");
      pr.style.removeProperty("--lv-expression-night");
    }
    return;
  }
  // Update resting & speaking layers simultaneously to prevent ghosting.
  activeFaceId = key;
  pr.style.setProperty(
    "--lv-expression-day",
    'url("expressions/' + key + '-day.png")',
  );
  pr.style.setProperty(
    "--lv-expression-night",
    'url("expressions/' + key + '-night.png")',
  );
  if (portraitPack?.speakingFaces?.includes(key)) {
    pr.style.setProperty(
      "--lv-speaking-face",
      'url("expressions/speaking-' + key + '.png")',
    );
  } else {
    pr.style.removeProperty("--lv-speaking-face");
  }
  pr.setAttribute("data-lv-expression", key);
}

function alertVoice(on) {
  alertSpeakingNow = !!on;
  showSpeaker();
}

function audioDone(tok) {
  if (tok && tok !== activeAudioToken) return;
  whisperSpeaking = false;
  showSpeaker();
}

// Portrait tap state machine & exact silhouette hit-testing (v0.5.1 + v0.5.2).
const portraitRecent = [];
let eggStep = -1,
  heldEgg = null,
  portraitOutline = null,
  portraitPen = null;

function resetPortrait(clearFace = true) {
  portraitRecent.length = 0;
  eggStep = -1;
  heldEgg = null;
  if (clearFace) {
    face(null);
    caption.hidden = true;
  }
}

function insidePortrait(x, y) {
  const geo = window.geo,
    b = window.boxes?.portrait;
  if (!geo || !b?.show || b.missing || !b.opacity || !b.width) return false;
  const s = geo.scale || 1;
  const u = (x - geo.left) / s,
    v = (y - geo.top) / s;
  if (
    u < 0 ||
    v < 0 ||
    u >= geo.w ||
    v >= geo.h ||
    u < b.left ||
    u > b.left + b.width ||
    v < b.top ||
    v > b.top + b.height
  )
    return false;
  const factor = (384 * 0.96) / b.width;
  const px = (u - b.left - b.width / 2) * factor + 192;
  const cy = geo.compact ? 287 + (1080 - 574) * 0.5178 - 108 : 432;
  const py = (v - b.top - b.height / 2) * factor + cy;
  if (!portraitOutline) {
    portraitOutline = new Path2D(
      "M150 207L160 224Q178 195 205 211L205 195L233 248L241 258L233 269L246 329" +
        "L263 327L298 288L290 267L306 274Q304 262 324 274L323 290" +
        "L340 281L324 304L335 366L317 338L310 315L283 368L302 417L298 461" +
        "L315 550L280 520L263 565L266 598L106 598L91 555L96 500" +
        "L75 544L55 522L63 465L112 375L80 347L54 334L52 302L77 282L124 274L150 247Z " +
        "M77 337L58 365L49 365L56 392L23 508L12 646L36 518L71 399L88 368Z",
    );
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 1;
    portraitPen = canvas.getContext("2d");
  }
  return portraitPen?.isPointInPath(portraitOutline, px, py) === true;
}

function nextShuffled(pool) {
  if (!pool.length) {
    for (let i = 0; i < 8; i++) pool.push(i);
    for (let j = 7; j > 0; j--) {
      const r = Math.floor(Math.random() * (j + 1));
      [pool[r], pool[j]] = [pool[j], pool[r]];
    }
  }
  return pool.pop();
}

function triggerPortraitTap(nowMs = performance.now()) {
  if (
    !p?.portraitTap ||
    p.custom ||
    p.hide ||
    playing ||
    !shade.hidden ||
    dial?.open ||
    quiet()
  )
    return null;
  if (eggStep < 0) {
    while (portraitRecent.length && nowMs - portraitRecent[0] >= 10000)
      portraitRecent.shift();
    portraitRecent.push(nowMs);
    if (portraitRecent.length < 3) {
      const idx = nextShuffled(portraitBag);
      whisper(idx, false, { scene: "portrait", fromPortrait: true });
      return { kind: "ordinary", index: idx };
    }
    portraitRecent.length = 0;
  }
  eggStep = (eggStep + 1) % (2 * PORTRAIT_REPLIES.length);
  if (eggStep % 2) return { kind: "hold", step: eggStep };
  const lineIndex = eggStep / 2;
  const [faceId, first, second] = PORTRAIT_REPLIES[lineIndex];
  heldEgg = { faceId, first, second, lineIndex };
  speakLine(
    { name: "立绘彩蛋", first, second: second || "", cue: 1700 },
    false,
    {
      scene: "portrait",
      fromPortrait: true,
      faceId,
      eggIndex: lineIndex,
      holdCaption: true,
    },
  );
  return { kind: "egg", index: lineIndex, faceId, first, second: second || "" };
}

function portraitTap(x, y) {
  if (!insidePortrait(x, y)) return false;
  return !!triggerPortraitTap();
}

function buildUsageDOM() {
  const node = document.createElement("div");
  node.className = "rl09-usage";
  node.setAttribute("role", "group");
  node.setAttribute("aria-label", "Codex 剩余额度");
  const statsBox = document.createElement("div");
  statsBox.className = "rl09-stats";
  node.appendChild(statsBox);

  quotaGroup = document.createElement("div");
  quotaGroup.className = "rl09-quota";
  statsBox.appendChild(quotaGroup);

  quotaItems = [
    ["five", "300", "5 小时剩余", "5H"],
    ["week", "10080", "每周剩余", "7D"],
  ].map(([key, win, title, abbr]) => {
    const r = document.createElement("div");
    r.className = "rl09-row";
    const line = document.createElement("div");
    line.className = "rl09-line";
    const cap = document.createElement("span");
    cap.className = "rl09-caption";
    cap.textContent = title;
    const ab = document.createElement("span");
    ab.className = "rl09-abbr";
    ab.textContent = abbr;
    const val = document.createElement("span");
    val.className = "rl09-number";
    val.textContent = "—";
    line.append(cap, ab, val);
    const track = document.createElement("div");
    track.className = "rl09-track";
    const fill = document.createElement("div");
    fill.className = "rl09-fill";
    track.appendChild(fill);
    const resetEl = document.createElement("div");
    resetEl.className = "rl09-reset";
    resetEl.textContent = "暂无可用记录";
    r.append(line, track, resetEl);
    quotaGroup.appendChild(r);
    return {
      key,
      win,
      row: r,
      value: val,
      fill,
      note: resetEl,
      amount: null,
    };
  });
  quotaDial = leafQuotaDial(node, quotaGroup, quotaItems);
  quotaTime = document.createElement("div");
  quotaTime.className = "rl09-time";
  quotaGroup.appendChild(quotaTime);

  speedBox = document.createElement("div");
  speedBox.className = "rl09-speed";
  speedBox.hidden = true;
  const sLine = document.createElement("div");
  sLine.className = "rl09-line";
  const sCap = document.createElement("span");
  sCap.className = "rl09-caption";
  sCap.textContent = "输出速度";
  const sAbbr = document.createElement("span");
  sAbbr.className = "rl09-abbr";
  sAbbr.textContent = "≈";
  speedRate = document.createElement("span");
  speedRate.className = "rl09-number";
  speedRate.textContent = "—";
  sLine.append(sCap, sAbbr, speedRate);
  speedAvg = document.createElement("div");
  speedAvg.className = "rl09-reset";
  speedAvg.hidden = true;
  speedBox.append(sLine, speedAvg);
  statsBox.appendChild(speedBox);

  clockBox = document.createElement("div");
  clockBox.className = "rl09-clock";
  clockBox.hidden = true;
  const cLine = document.createElement("div");
  cLine.className = "rl09-line";
  const cCap = document.createElement("span");
  cCap.className = "rl09-caption";
  cCap.textContent = "前台累计";
  const cAbbr = document.createElement("span");
  cAbbr.className = "rl09-abbr";
  cAbbr.textContent = "◷";
  clockVal = document.createElement("span");
  clockVal.className = "rl09-number";
  clockVal.textContent = "00:00:00";
  cLine.append(cCap, cAbbr, clockVal);
  const cFoot = document.createElement("div");
  cFoot.className = "rl09-line rl09-reset";
  const cFootLabel = document.createElement("span");
  cFootLabel.textContent = "下次提醒";
  clockNext = document.createElement("span");
  clockNext.textContent = "已关闭";
  cFoot.append(cFootLabel, clockNext);
  clockBox.append(cLine, cFoot);
  statsBox.appendChild(clockBox);

  usageNode = node;
  pr.replaceChildren(node);
}

function settings() {
  const [work, tone, opening, alerts, tools] = all("article");
  work.innerHTML =
    h("工作区") +
    actions(btn("layout", "窗口布局　↗"), btn("studio", "离线工坊　↗")) +
    toggle("hide", "专注模式") +
    toggle("hover", "鼠标靠近时避让") +
    toggle("left", "双环移到左下角") +
    range("side", "侧栏留白", 520) +
    tip("把留白调到侧栏的实际宽度。布局编辑器里可单独移动档案、标志和数据。") +
    h("用量与计时") +
    toggle("quota", "剩余额度") +
    '<div class="gauge-choices" id="gaugeChoices" role="group" aria-label="额度样式"></div>' +
    toggle("pacing", "额度消耗进度标记") +
    toggle("online", "允许通过本机 Codex CLI 查询") +
    tip(
      "环心优先显示 5 小时剩余，缺少该周期时显示每周剩余。默认读取近期活跃主会话快照，开启在线查询后每 5 分钟读取一次 CLI 额度。",
    ) +
    toggle("speed", "输出速度估算") +
    tip("按相邻两次用量记录估算，可能包含工具与推理输出。") +
    toggle("timer", "显示前台计时") +
    row("前台累计", '<output id="elapsed"></output>' + btn("reset", "清零")) +
    h("切换动效") +
    toggle("sweep", "检测到活跃会话变化时显示细线", btn("sweep", "试播"));

  const gc = $("#gaugeChoices");
  for (const [style, label] of [
    ["cells", "分格环"],
    ["dial", "连续环"],
    ["bar", "原版条形"],
  ]) {
    const b = document.createElement("button");
    b.dataset.opt = "gauge";
    b.dataset.v = style;
    b.textContent = label;
    leafQuotaPreview(b, style);
    gc.appendChild(b);
  }

  tone.innerHTML =
    h("外观") +
    group("appearance", {
      follow: "跟随 Codex",
      light: "浅色",
      dark: "深色",
      sun: "日出日落",
    }) +
    toggle("sync", "同步 Codex 明暗偏好") +
    tip(
      "同步会改动客户端外观设置。关闭后恢复此前选择。客户端未即时刷新时，需重开 ChatGPT。",
    ) +
    '<section id="sun">' +
    h("日照位置") +
    row(
      "城市搜索",
      '<input id="search" type="search" placeholder="城市名或拼音">',
    ) +
    row("选择城市", '<select id="cities"></select>') +
    row(
      "纬度 / 经度",
      field("lat", "number", 'min="-90" max="90" step="0.01"') +
        field("lon", "number", 'min="-180" max="180" step="0.01"'),
    ) +
    actions(btn("locate", "单次定位"), btn("clear", "清除位置")) +
    '<p id="forecast"></p></section>' +
    h("数据底板与壁纸") +
    range("bar", "数据底板") +
    actions(btn("import", "导入工坊 PNG"), btn("default", "内置明暗壁纸")) +
    '<p id="artInfo"></p>' +
    tip(
      "使用工坊导出的 16:9 PNG。导入时读取图片中保存的布局，恢复内置壁纸会找回原布局。",
    ) +
    h("阅读排版") +
    toggle("fontEnabled", "字体替换") +
    '<p id="fontHint"></p>' +
    '<section id="fontControls">' +
    row(
      "界面字体",
      '<select data-k="uiFont"><option value="keep">保持原样</option><option>PingFang SC</option><option>Songti SC</option><option>Hiragino Sans GB</option></select>',
    ) +
    row(
      "代码字体",
      '<select data-k="codeFont"><option value="keep">保持原样</option><option>SFMono-Regular</option><option>Menlo</option><option>Monaco</option></select>',
    ) +
    row("界面字号", field("uiSize", "number", 'min="11" max="16"')) +
    row("代码字号", field("codeSize", "number", 'min="8" max="24"')) +
    actions(btn("font", "应用字体和字号"), btn("undoFont", "恢复原设置")) +
    tip("需先在「工具」或菜单栏应用 Codex 配色。关闭字体替换会保留此处选择并恢复原生字体。") +
    "</section>";

  opening.innerHTML =
    h("开屏动效") +
    group("mode", {
      off: "关闭",
      trace: "双环",
      short: "6 秒",
      full: "14 秒",
    }) +
    row("开屏配音", group("openingVoice", LANG_LABELS)) +
    row(
      "画幅",
      group("frame", { auto: "自适应", contain: "完整", cover: "铺满" }),
    ) +
    toggle("wave", "水波展开当前工作区") +
    toggle("sound", "播放开屏声音") +
    range("volume", "音量") +
    actions(btn("play", "▷　预览开屏")) +
    tip("按 M 临时切换声音，Esc 跳过。开屏配音可独立于日常配音。") +
    h("启动方式") +
    toggle("autoOpen", "打开叶脉时启动 ChatGPT") +
    row("冷启动时", group("landing", { resume: "上次页面", new: "新聊天" })) +
    tip("新聊天仅在由叶脉启动已退出的 ChatGPT 时生效。");

  const sceneRows = SCENE_LIST.map(
    ([id, label]) =>
      '<div class="scene-row"><span>' +
      label +
      "</span>" +
      group(id + "Voice", { follow: "跟随", zh: "中", ja: "日", en: "英" }) +
      '<button class="play-btn" data-action="scene-' +
      id +
      '" title="试听' +
      label +
      '">▷</button></div>',
  ).join("");

  alerts.innerHTML =
    h("配音语言") +
    row("日常配音", group("voice", LANG_LABELS)) +
    '<details id="sceneBox"><summary>按场景设置　<span id="sceneSummary"></span></summary>' +
    sceneRows +
    '<p id="sceneHint"></p></details>' +
    h("互动与提醒") +
    toggle("portraitTap", "点击立绘播放语音", btn("scene-portrait", "▷ 试听")) +
    '<p id="eggHint"></p>' +
    toggle("dnd", "免打扰时段", btn("pause", "延后 15 分")) +
    row("本地时间", field("start", "time") + field("end", "time")) +
    toggle("remind", "缪缪的悄悄话", btn("try", "▷ 试听")) +
    "<details><summary>休息设置与八段语音</summary>" +
    row("间隔（分钟）", field("interval", "number", 'min="15" max="180"')) +
    toggle("spoken", "播放休息语音") +
    range("whisperVolume", "音量") +
    row(
      "邀约",
      '<select data-k="chosen">' +
        voices.ja
          .map((i, n) => '<option value="' + n + '">' + i.name + "</option>")
          .join("") +
        "</select>",
    ) +
    actions(btn("next", "换一句"), btn("walk", "窗内播放")) +
    '<p id="remaining"></p></details>' +
    toggle("task", "任务完成提醒", btn("complete", "▷ 试听")) +
    "<details><summary>完成与审批语音</summary>" +
    toggle("bg", "完成语音仅在后台播放") +
    row("最小耗时（秒）", field("threshold", "number", 'min="0" max="3600"')) +
    range("taskVolume", "音量") +
    actions(btn("approval", "试听审批"), btn("complete", "试听完成")) +
    tip(
      "想在当前窗口听到短任务提醒，可关闭「仅在后台播放」并将最小耗时设为 0 秒。未提供审批事件的客户端不会自动播放审批语音。",
    ) +
    "</details>";

  tools.innerHTML =
    h("启动入口") +
    actions(
      btn("shortcut", "创建桌面入口"),
      btn("removeShortcut", "移除入口"),
    ) +
    tip("桌面入口为指向本应用的符号链接，便于与 ChatGPT 一起启动。") +
    h("Codex 配色") +
    actions(
      btn("themeApply", "应用暖白/石墨配色"),
      btn("themeRestore", "恢复原外观"),
    ) +
    tip("应用配色前自动备份原主题；恢复操作会还原受管理的配色与字体。") +
    h("诊断与反馈") +
    actions(btn("diagnostics", "复制脱敏诊断摘要")) +
    tip(
      "LeafVein Mac 0.5.2 · 仅包含版本、系统、资源状态、非敏感设置和最近通知诊断，不含对话内容、账号或会话 ID。",
    );

  $("#search").oninput = search;
  $("#cities").onchange = (e) => {
    const v = cities[Number(e.target.value)];
    if (v) loc(v[0], v[3], v[4]);
  };
  search();
  all("nav button").forEach((n, i) => (n.onclick = () => selectTab(i)));
  shade.onclick = (e) => {
    const b = e.target.closest("button");
    if (e.target === shade || b?.id === "exit" || b?.id === "done") closeMenu();
    else if (b?.dataset.opt) set(b.dataset.opt, b.dataset.v);
    else if (b?.dataset.action) act(b.dataset.action);
  };
  shade.oninput = (e) => {
    const k = e.target.dataset.k;
    if (k && e.target.type === "range") {
      p[k] = +e.target.value;
      render();
    }
  };
  shade.onchange = (e) => {
    const n = e.target,
      k = n.dataset.k;
    if (!k) return;
    let v =
      n.type === "checkbox"
        ? n.checked
        : n.type === "number" || n.type === "range" || k === "chosen"
          ? +n.value
          : n.value;
    if (n.type === "number") {
      if (!n.value) return render();
      v = Math.max(+n.min, Math.min(+n.max, v));
      if (k !== "lat" && k !== "lon") v = Math.round(v);
    }
    if (k === "lat" || k === "lon") p.city = "坐标";
    set(k, v);
  };
}

function loc(name, lat, lon) {
  p.city = name;
  p.lat = lat;
  p.lon = lon;
  set("appearance", "sun");
}
function search() {
  const q = $("#search").value.trim().toLowerCase();
  $("#cities").replaceChildren(
    new Option("请选择…", "-1"),
    ...cities.flatMap(([n, s, a], i) =>
      (n + s + a).includes(q) ? [new Option(n + " · " + s, i)] : [],
    ),
  );
}
function save() {
  post("save", p);
  note("偏好已保存在本机");
}
function set(k, v) {
  p[k] = v;
  if (k === "interval" || k === "remind") left = p.interval * 60;
  if (k === "appearance" && v === "follow") p.sync = false;
  if (k === "sync" && v && p.appearance === "follow") {
    p.sync = false;
    note("请先选择浅色、深色或日出日落");
    render();
    return;
  }
  if (k === "voice" || k === "portraitVoice" || k === "restVoice") {
    post("stop");
    whisperSpeaking = false;
    showSpeaker();
    if (k === "voice" || k === "portraitVoice") resetPortrait();
  }
  if (k === "portraitTap" && !v) resetPortrait();
  if (k === "quota" && !v) p.online = false;
  if (k === "online" && v) p.quota = true;
  if (k === "fontEnabled" && !v) {
    // Preserve chosen font/size options while restoring native ChatGPT typography.
    post("font", []);
  }
  save();
  render();
}
function render() {
  for (const n of all("[data-k]")) {
    const k = n.dataset.k;
    if (n.type === "checkbox") n.checked = !!p[k];
    else n.value = p[k];
    if (n.type === "range")
      $("#" + k + "Value").innerText = p[k] + (k === "side" ? " px" : "%");
  }
  all("[data-opt]").forEach((n) =>
    n.classList.toggle("active", p[n.dataset.opt] === n.dataset.v),
  );
  $("#sun").hidden = p.appearance !== "sun";
  $("#fontControls").hidden = !p.fontEnabled;
  $("#fontHint").textContent = p.fontEnabled
    ? "已开启字体替换，调整后点击「应用字体和字号」生效。"
    : "默认沿用 ChatGPT 原生正文、代码字体和字号。关闭时保留下方选项。";
  $("#artInfo").innerText = p.custom
    ? "正在使用工坊 PNG"
    : "内置 · 缪尔赛思　/　叶脉 42%";

  const customCount = SCENE_LIST.filter(
    ([id]) => p[id + "Voice"] && p[id + "Voice"] !== "follow",
  ).length;
  $("#sceneSummary").textContent = customCount
    ? customCount + " 项单独设置"
    : "全部跟随日常";
  $("#sceneHint").textContent =
    "选择「跟随」即使用日常配音（" + LANG_LABELS[sceneVoice("rest")] + "）。";
  const pv = sceneVoice("portrait");
  $("#eggHint").textContent = p.custom
    ? "使用自定义工坊壁纸时不可触发内置立绘点击。"
    : (pv === "ja"
        ? "单击右侧立绘听悄悄话，10 秒内连点三次触发十句日配彩蛋（之后每两下换一句）。开启时鼠标悬停不隐藏立绘。"
        : "单击右侧立绘听悄悄话，10 秒内连点三次触发彩蛋；连点彩蛋仅有日配，当前仅显示字幕。");

  root.style.setProperty(
    "--sidebar",
    Math.min(p.side, Math.max(0, innerWidth - 500)) + "px",
  );
  root.style.setProperty("--paperAlpha", p.bar + "%");
  document.body.classList.toggle("focus", p.hide && !dial.open);
  $("#shade").style.justifyContent = p.left ? "flex-start" : "flex-end";
  if (quotaDial) quotaDial.set(p.gauge || "cells");
  appearance();
  stats();
  showSpeaker();
  ed.refresh();
}
function appearance() {
  const key = [p.lat, p.lon, Math.floor(Date.now() / 60000)].join();
  if (key !== solarKey) {
    solarKey = key;
    forecast = leafSolar(Date.now(), p.lat, p.lon);
  }
  $("#forecast").textContent =
    p.city +
    "　" +
    forecast.today
      .map((x) => (x.tone === "light" ? "日出 " : "日落 ") + time(x.at))
      .join("　") +
    "（设备时区）";
  let tone =
    p.appearance === "follow"
      ? clientMode
      : p.appearance === "sun"
        ? forecast.tone
        : p.appearance;
  if (!["light", "dark"].includes(tone))
    tone = matchMedia("(prefers-color-scheme:dark)").matches ? "dark" : "light";
  if (p.sync && p.appearance !== "follow") {
    if (lastSync !== tone) {
      lastSync = tone;
      post("mode", tone);
    }
  } else if (lastSync) {
    lastSync = "";
    post("mode", "restore");
  }
  night = tone === "dark";
  root.dataset.dreamShell = tone;
  root.dataset.dreamAppearance = tone;
  src =
    p.custom && customURL
      ? customURL
      : "themes/" + (night ? "dark/" : "") + "background.png";
  root.style.setProperty("--dream-skin-art", 'url("' + src + '")');
  ed.syncAppearance();
  post("tone", night);
}
function selectTab(i) {
  tab = i;
  all("nav button").forEach((n, j) => n.classList.toggle("active", i === j));
  all("article").forEach((n, j) => (n.hidden = i !== j));
  $("#panes").scrollTop = 0;
}
function menu(i = tab) {
  if (!box.hidden || dial.open) return;
  resetPortrait();
  shade.hidden = false;
  selectTab(i);
  render();
  post("input", true);
}
function closeMenu() {
  shade.hidden = true;
  post("input", false);
}
function layout() {
  resetPortrait();
  shade.hidden = true;
  document.body.classList.remove("focus");
  document.body.classList.add("edit");
  clearAway();
  post("input", true);
  ed.open();
}
function act(a) {
  switch (a) {
    case "layout":
      layout();
      break;
    case "studio":
      closeMenu();
      post("studio");
      break;
    case "shortcut":
    case "removeShortcut":
    case "locate":
    case "import":
    case "themeApply":
    case "themeRestore":
    case "diagnostics":
      post(a);
      break;
    case "font":
      if (!p.fontEnabled) {
        p.fontEnabled = true;
        save();
        render();
      }
      post("font", [p.uiSize, p.codeSize, p.uiFont, p.codeFont]);
      break;
    case "undoFont":
      p.fontEnabled = false;
      p.uiFont = p.codeFont = "keep";
      post("font", []);
      save();
      render();
      break;
    case "clear":
      Object.assign(p, { lat: 0, lon: 0, city: "" });
      set("appearance", "follow");
      break;
    case "default":
      if (p.custom) {
        p.custom = false;
        ed.load(p.originalLayout);
        p.layout = ed.snapshot();
        save();
        render();
      }
      break;
    case "sweep":
      sweep();
      break;
    case "pause":
      p.pause = p.pause > Date.now() ? 0 : Date.now() + 900000;
      save();
      updateTimes();
      break;
    case "reset":
      total = 0;
      left = p.interval * 60;
      stats();
      break;
    case "next":
      set("chosen", (p.chosen + 1) % 8);
      break;
    case "walk":
      shade.hidden = true;
      post("input", false);
      whisper(p.chosen, false, { scene: "rest" });
      break;
    case "try":
    case "scene-rest":
      whisper(p.chosen, true, { scene: "rest" });
      break;
    case "scene-portrait":
      whisper(p.chosen, true, { scene: "portrait" });
      break;
    case "complete":
    case "scene-complete":
      task("complete");
      note("正在试听 · " + LANG_LABELS[sceneVoice("complete")] + " · 任务完成");
      break;
    case "approval":
    case "scene-approval":
      task("approval");
      note("正在试听 · " + LANG_LABELS[sceneVoice("approval")] + " · 等待审批");
      break;
    case "play":
      if (p.mode === "off") {
        note("先选择双环或短片");
        return;
      }
      shade.hidden = true;
      play(true);
      break;
  }
}
function custom(data, restore = false) {
  const bytes = Uint8Array.from(atob(data), (x) => x.charCodeAt(0)),
    layout = leafLayoutModel().parse(leafReadPng(bytes));
  if (customURL) URL.revokeObjectURL(customURL);
  customURL = URL.createObjectURL(new Blob([bytes], { type: "image/png" }));
  if (!restore) {
    if (!p.custom) p.originalLayout = ed.snapshot();
    if (layout) ed.load(layout);
    p.layout = ed.snapshot();
    p.custom = true;
    resetPortrait();
    save();
  }
  render();
}
function sweep() {
  if (!p.hide && !reducedMotion.matches)
    $("#line").animate(
      [
        { opacity: 0, transform: "translateX(-80%)" },
        { opacity: 1, offset: 0.5 },
        { opacity: 0, transform: "translateX(80%)" },
      ],
      560,
    );
}
function updateTimes() {
  $("#elapsed").innerText = clock(total);
  $("#remaining").textContent = p.remind
    ? "下次提醒　" + clock(left)
    : "休息提醒已关闭";
  $("[data-action=pause]").textContent =
    p.pause > Date.now() ? "取消延后" : "延后 15 分";
}
function stats() {
  updateTimes();
  if (!usageNode) return;
  const data = measurements;
  const now = Date.now();
  quotaGroup.hidden = !p.quota;
  if (p.quota) {
    for (const item of quotaItems) {
      let v = data[item.win];
      const reset = (v?.[1] || 0) * 1000;
      if (reset && reset < now) v = null;
      const ok = !!(v && Number.isFinite(v[0]) && v[0] >= 0 && v[0] <= 100);
      item.amount = ok ? v[0] : null;
      item.row.dataset.tone = !ok ? "none" : v[0] <= 20 ? "low" : "normal";
      if (ok && p.pacing) {
        const pace = computeQuotaPacing({
          remainingPercent: v[0],
          resetsAt: reset,
          windowMs: +item.win * 60000,
          nowMs: now,
        }).status;
        item.row.dataset.alert = classifyQuotaAlert(v[0]);
        item.row.dataset.pacing = pace;
      } else {
        item.row.removeAttribute("data-alert");
        item.row.removeAttribute("data-pacing");
      }
      item.value.textContent = ok ? leafQuotaLabel(v[0]) : "—";
      item.fill.style.width = (ok ? v[0] : 0) + "%";
      item.note.textContent =
        ok && reset
          ? (item.win === "10080"
              ? new Date(reset).toLocaleDateString("zh-CN", {
                  month: "numeric",
                  day: "numeric",
                }) + " "
              : "") +
            time(reset) +
            " 重置"
          : "暂无可用记录";
    }
    quotaTime.textContent = data.stamp
      ? (data.cli ? "CLI " : "快照 ") + time(data.stamp * 1000)
      : "";
    quotaDial.draw();
  }

  speedBox.hidden = !p.speed;
  if (p.speed) {
    const speed =
      data.speed != null && now - data.at * 1000 < 45000 ? data.speed : null;
    speedRate.innerHTML =
      speed == null
        ? "—"
        : "≈" + speed + '<small class="rl09-unit">t/s</small>';
    speedAvg.hidden = !data.average;
    if (data.average) speedAvg.textContent = "分段均速　" + data.average + " t/s";
  }

  clockBox.hidden = !p.timer;
  if (p.timer) {
    clockVal.textContent = clock(total);
    clockNext.textContent = p.remind ? clock(left) : "已关闭";
  }

  const wasHidden = usageNode.hidden;
  usageNode.hidden = !p.timer && !p.quota && !p.speed;
  if (wasHidden !== usageNode.hidden) ed.refresh();
}
function quiet() {
  const t = time(Date.now());
  return (
    p.pause > Date.now() ||
    (p.dnd &&
      (p.start <= p.end
        ? t >= p.start && t < p.end
        : t >= p.start || t < p.end))
  );
}
function task(type) {
  post("previewAlert", type);
}
function updateData(d) {
  if (d.changed && p.sweep && active) sweep();
  measurements = d;
  stats();
}

let c1, c2;
function positionCaption(fromPortrait) {
  const geo = window.geo,
    v = window.boxes?.portrait;
  if (
    fromPortrait &&
    !p.custom &&
    geo &&
    !geo.compact &&
    v?.show &&
    !v.missing &&
    v.opacity > 0
  ) {
    const w = v.width / 0.96,
      h = v.height / 0.92;
    const x = v.left + v.width / 2 - 0.3924 * w,
      y = v.top + v.height / 2 + 0.3062 * h;
    if (w >= 210 && x >= geo.w / 2 + 378 && x + w * 0.788 <= geo.w && y > 32) {
      const s = geo.scale || 1;
      caption.classList.add("portrait-anchor");
      caption.style.left = geo.left + x * s + "px";
      caption.style.top = geo.top + y * s + "px";
      caption.style.maxWidth = Math.max(180, w * 0.788 * s) + "px";
      return;
    }
  }
  caption.classList.remove("portrait-anchor");
  caption.style.left = "";
  caption.style.top = "";
  caption.style.maxWidth = "";
}

function speakLine(
  line,
  preview,
  {
    scene = "rest",
    fromPortrait = false,
    faceId = null,
    audioClip = null,
    eggIndex = null,
    holdCaption = false,
  } = {},
) {
  clearTimeout(c1);
  clearTimeout(c2);
  post("stop");
  whisperSpeaking = false;
  const lang = sceneVoice(scene);
  if (fromPortrait) {
    face(faceId ?? WHISPER_FACES[line.name] ?? null);
  }
  let clipToPlay = null;
  if (p.spoken && p.whisperVolume > 0) {
    if (eggIndex !== null) {
      // Upstream v0.5.2 rule: Easter Egg plays 10 Japanese voice lines only when portrait scene is Japanese.
      if (lang === "ja" && portraitPack?.hasPortraitJa) {
        clipToPlay = "portrait/ja-" + eggIndex;
      }
    } else if (audioClip) {
      clipToPlay = audioClip;
    }
  }
  if (clipToPlay) {
    activeAudioToken = ++audioSeq;
    whisperSpeaking = true;
    showSpeaker();
    post("audio", [clipToPlay, p.whisperVolume, activeAudioToken]);
  } else {
    showSpeaker();
  }
  if (preview) {
    note(
      LANG_LABELS[lang] +
        " · " +
        line.first +
        (line.second || ""),
    );
    return;
  }
  positionCaption(fromPortrait);
  caption.hidden = false;
  capFirst.textContent = line.first;
  capSecond.textContent = line.second || "";
  capSecond.hidden = !line.second;
  if (line.second && line.cue) {
    capSecond.style.visibility = "hidden";
    c1 = setTimeout(() => {
      capSecond.style.visibility = "visible";
    }, line.cue);
  } else {
    capSecond.style.visibility = "visible";
  }
  if (!holdCaption) {
    c2 = setTimeout(() => {
      caption.hidden = true;
      if (fromPortrait && !heldEgg) face(null);
    }, Math.max(5500, (line.cue || 0) + 3700));
  }
}

function whisper(n, preview, { scene = "rest", fromPortrait = false } = {}) {
  const lang = sceneVoice(scene);
  const a = voices[lang][n];
  speakLine(a, preview, {
    scene,
    fromPortrait,
    faceId: fromPortrait ? WHISPER_FACES[a.name] : null,
    audioClip: lang + "-" + n,
  });
}

function clearAway() {
  pr.classList.remove("awayP", "awayM", "awayL");
}

function tick(fg, idle, x, y, mode) {
  active = fg;
  if (p.sync && lastSync && clientMode === lastSync && mode !== clientMode) {
    p.sync = false;
    lastSync = "";
    post("mode", "restore");
    save();
  }
  if (
    clientMode !== mode ||
    solarKey !== [p.lat, p.lon, Math.floor(Date.now() / 60000)].join()
  ) {
    clientMode = mode;
    appearance();
  }
  if (
    active &&
    p.hover &&
    box.hidden &&
    shade.hidden &&
    !dial.open &&
    window.boxes
  ) {
    const keepPortraitVisible =
      (p.portraitTap && !p.custom) ||
      whisperSpeaking ||
      alertSpeakingNow ||
      !!heldEgg;
    for (const [k, c] of [
      ["portrait", "awayP"],
      ["logo", "awayL"],
      ["meter", "awayM"],
    ]) {
      if (k === "portrait" && keepPortraitVisible) {
        pr.classList.remove("awayP");
        continue;
      }
      const b = window.boxes[k],
        px = x - pr.getBoundingClientRect().left;
      pr.classList.toggle(
        c,
        px > b.left - 10 &&
          px < b.left + b.width + 10 &&
          y > b.top - 8 &&
          y < b.top + b.height + 8,
      );
    }
  } else clearAway();
  const now = Date.now(),
    dt = (now - lastTick) / 1000;
  lastTick = now;
  if (!active || p.hide || !box.hidden) return;
  if (idle >= 600) left = p.interval * 60;
  if ((p.timer || p.remind) && idle < 180 && dt > 0 && dt < 1.8) {
    total += dt;
    if (p.remind) left = Math.max(0, left - dt);
  }
  if (
    p.remind &&
    left <= 0 &&
    !quiet() &&
    shade.hidden &&
    !dial.open &&
    idle > 1.4 &&
    idle < 180
  ) {
    whisper(nextShuffled(bag), false, { scene: "rest" });
    left = p.interval * 60;
  }
  if (now - entered > 1000) {
    stats();
    entered = now;
  }
}

let anim,
  guard,
  previewing,
  frame,
  playing = false;
function trace() {
  entry?.finish();
  entry = rhineEntry(src, true);
  entry?.start();
}
function finish(skipped = false) {
  if (!playing) return;
  playing = false;
  cancelAnimationFrame(anim);
  clearTimeout(guard);
  box.hidden = true;
  video.pause();
  video.removeAttribute("src");
  video.load();
  box.style.maskImage = "";
  box.style.opacity = 1;
  if (!skipped) trace();
  if (previewing && active) menu(2);
  else post("input", false);
}
function resizeFilm() {
  frame = leafFrame(innerWidth, innerHeight, p.frame, p.mode, 3840, 2160);
  for (const k of ["width", "height", "left", "top"])
    video.style[k] = frame[k] + "px";
}
function ripple() {
  if (!playing) return;
  const f = frame,
    t = video.currentTime;
  if (p.wave && t >= f.start) {
    const u = Math.min(1, (t - f.start) / (f.end - f.start)),
      radius = (f.diameter / 2) * (u * u * (3 - 2 * u));
    box.style.maskImage =
      "radial-gradient(circle at " +
      f.x +
      "px " +
      f.y +
      "px,transparent " +
      radius * f.core +
      "px,black " +
      (radius + 1) +
      "px)";
    if (u === 1) box.style.opacity = 0;
  } else if (!p.wave && video.duration - t < 0.28)
    box.style.opacity = Math.max(0, (video.duration - t) / 0.28);
  anim = requestAnimationFrame(ripple);
}
function mute() {
  video.muted = !video.muted;
  $("#mute").textContent = video.muted ? "开启声音　M" : "静音　M";
}
function play(preview = false) {
  if (playing) return;
  if (
    p.mode === "off" ||
    (!preview && (p.hide || reducedMotion.matches))
  )
    return;
  if (p.mode === "trace") {
    post("input", false);
    trace();
    return;
  }
  resetPortrait();
  post("stop");
  post("input", true);
  playing = true;
  previewing = preview;
  box.hidden = false;
  $("#loader").hidden = false;
  video.style.visibility = "hidden";
  video.volume = p.volume / 100;
  video.muted = p.sound;
  mute();
  resizeFilm();
  const ov = sceneVoice("opening");
  video.src = "cinema/" + p.mode + (ov === "ja" ? "" : "-" + ov) + ".mp4";
  video.onplaying = () => {
    if (!playing) return;
    $("#loader").hidden = true;
    video.style.visibility = "visible";
    cancelAnimationFrame(anim);
    ripple();
  };
  video.onended = () => finish();
  guard = setTimeout(() => finish(true), p.mode === "short" ? 13000 : 21500);
  video.play().catch((e) => {
    if (playing) {
      post("error", String(e));
      finish(true);
      note("短片无法播放，请检查本地资源");
    }
  });
}
$("#skip").onclick = () => finish(true);
$("#mute").onclick = mute;
window.addEventListener(
  "keydown",
  (e) => {
    if (playing) {
      if (e.code === "KeyM") mute();
      if (e.key === "Escape") finish(true);
      e.preventDefault();
      return;
    }
    if (e.key === "Escape" && !dial.open) closeMenu();
    if (
      !dial.open &&
      e.altKey &&
      e.code === "KeyL" &&
      (e.ctrlKey || e.metaKey)
    ) {
      e.preventDefault();
      layout();
    }
  },
  true,
);
window.onresize = () => {
  if (p) {
    render();
    if (playing) resizeFilm();
  }
};
function init(config, mode, sizes) {
  p = Object.assign({}, opts, { uiSize: sizes[0], codeSize: sizes[1] }, config);
  if (!config?.openingVoice && config?.voice) p.openingVoice = config.voice;
  left = p.interval * 60;
  clientMode = mode;
  const seed = p.layout || leafLayoutModel().defaults();
  if (!p.layout && p.alpha) {
    seed.portrait.opacity = p.alpha;
    seed.portrait.show = !p.noart;
  }
  ed = leafWindowLayout({
    css: editorCSS,
    seed: JSON.stringify(seed),
    onSave: () => {
      p.layout = ed.snapshot();
      save();
    },
  });
  pr = ed.print;
  buildUsageDOM();
  ed.mount();
  layoutRoot = $("#leafvein-layout").shadowRoot;
  dial = layoutRoot.querySelector("dialog");
  dial.addEventListener("close", () => {
    document.body.classList.remove("edit");
    render();
    post("input", false);
  });
  settings();
  render();
  post("ready");
}
function suspend() {
  active = false;
  post("stop");
  whisperSpeaking = false;
  resetPortrait();
  lightPortrait(false, true);
  if (playing) finish(true);
  if (!shade.hidden) closeMenu();
  if (dial.open) layoutRoot.getElementById("lv-cancel").click();
  caption.hidden = true;
}
function result(ok, msg) {
  if (!ok && p.sync) {
    p.sync = false;
    lastSync = "";
    save();
    render();
  }
  note(msg);
}
