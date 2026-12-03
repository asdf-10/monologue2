/* 今日窗格 · 独立手账原型 */
(function () {
  "use strict";

  const STORAGE_KEY = "duibai.window-panes.proto.v1";
  const state = {
    mode: "month",
    cursor: "",
    dayFormMode: null,
  };

  /* ── 日期与文本工具 ─────────────────────── */
  const pad = (n) => String(n).padStart(2, "0");

  function dateKey(date = new Date()) {
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  }

  function parseDateKey(key) {
    const parts = String(key || "").split("-").map(Number);
    if (parts.length !== 3 || parts.some(Number.isNaN)) return null;
    return new Date(parts[0], parts[1] - 1, parts[2]);
  }

  function todayKey() {
    return dateKey(new Date());
  }

  function addDays(key, amount) {
    const date = parseDateKey(key) || new Date();
    date.setDate(date.getDate() + amount);
    return dateKey(date);
  }

  function addMonths(key, amount) {
    const date = parseDateKey(key) || new Date();
    date.setDate(1);
    date.setMonth(date.getMonth() + amount);
    return dateKey(date);
  }

  function startOfWeek(key) {
    const date = parseDateKey(key) || new Date();
    const weekday = date.getDay() || 7;
    date.setDate(date.getDate() - (weekday - 1));
    return dateKey(date);
  }

  function weekdayCN(key, short = false) {
    const date = parseDateKey(key);
    if (!date) return "";
    const full = ["星期日", "星期一", "星期二", "星期三", "星期四", "星期五", "星期六"];
    const shortList = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"];
    return short ? shortList[date.getDay()] : full[date.getDay()];
  }

  function weekdayEN(key) {
    const date = parseDateKey(key);
    if (!date) return "";
    return ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"][date.getDay()];
  }

  function formatMonthDay(key, withYear = false) {
    const date = parseDateKey(key);
    if (!date) return "";
    return withYear ? `${date.getFullYear()}年${date.getMonth() + 1}月${date.getDate()}日` : `${date.getMonth() + 1}月${date.getDate()}日`;
  }

  function formatMonthDayDot(key) {
    const date = parseDateKey(key);
    if (!date) return "";
    return `${pad(date.getMonth() + 1)}.${pad(date.getDate())}`;
  }

  function formatMonthTitle(key) {
    const date = parseDateKey(key) || new Date();
    return `${date.getFullYear()}年${date.getMonth() + 1}月`;
  }

  function formatMonthEN(key) {
    const date = parseDateKey(key) || new Date();
    const months = ["JANUARY", "FEBRUARY", "MARCH", "APRIL", "MAY", "JUNE", "JULY", "AUGUST", "SEPTEMBER", "OCTOBER", "NOVEMBER", "DECEMBER"];
    return `${months[date.getMonth()]} ${date.getFullYear()}`;
  }

  function formatWeekTitle(startKey) {
    const endKey = addDays(startKey, 6);
    const start = parseDateKey(startKey);
    const end = parseDateKey(endKey);
    if (!start || !end) return "";
    if (start.getFullYear() === end.getFullYear()) {
      return `${start.getMonth() + 1}月${start.getDate()}日 — ${end.getMonth() + 1}月${end.getDate()}日`;
    }
    return `${formatMonthDay(startKey, true)} — ${formatMonthDay(endKey, true)}`;
  }

  function formatWeekEN(startKey) {
    const date = parseDateKey(startKey) || new Date();
    const first = new Date(date.getFullYear(), 0, 1);
    const week = Math.ceil(((date - first) / 86400000 + first.getDay() + 1) / 7);
    return `WEEK ${pad(week)} · ${date.getFullYear()}`;
  }

  function formatDateTime(iso) {
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return "";
    return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
  }

  function countWords(text) {
    const value = String(text || "");
    const cjk = (value.match(/[\u3400-\u9fff]/g) || []).length;
    const rest = value.replace(/[\u3400-\u9fff]/g, " ");
    const words = (rest.match(/[A-Za-z0-9]+/g) || []).length;
    return cjk + words;
  }

  function escapeHTML(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function icon(name, extra = "") {
    return `<svg class="icon ${extra}" aria-hidden="true"><use href="#p-${name}"></use></svg>`;
  }

  function hashString(value) {
    let hash = 2166136261;
    const text = String(value);
    for (let i = 0; i < text.length; i += 1) {
      hash ^= text.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    return Math.abs(hash >>> 0);
  }

  function monthMatrix(year, month) {
    const first = new Date(year, month, 1);
    const weekday = first.getDay() || 7;
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const weekCount = Math.ceil((weekday - 1 + daysInMonth) / 7);
    const start = new Date(year, month, 1 - (weekday - 1));
    return Array.from({ length: weekCount * 7 }, (_, index) => {
      const date = new Date(start.getFullYear(), start.getMonth(), start.getDate() + index);
      return {
        key: dateKey(date),
        day: date.getDate(),
        month: date.getMonth(),
        outside: date.getMonth() !== month,
      };
    });
  }

  /* ── 手绘图案 ───────────────────────────── */
  const DOODLES = {
    tea: `<path class="fill-hl" d="M25 44h43v25c0 9-7 15-17 15H42c-10 0-17-6-17-15V44Z"/><path d="M25 44h43v25c0 9-7 15-17 15H42c-10 0-17-6-17-15V44Z"/><path d="M68 49h7c8 0 12 4 12 10s-4 10-12 10h-7"/><path d="M34 34c-4-6 5-8 1-14M48 34c-4-6 5-8 1-14M62 34c-4-6 5-8 1-14"/><path d="M37 56h18" opacity=".45"/><path d="M26 88h56" opacity=".35"/>`,
    coffee: `<path class="fill-hl2" d="M23 43h45v26c0 8-7 14-16 14H39c-9 0-16-6-16-14V43Z"/><path d="M23 43h45v26c0 8-7 14-16 14H39c-9 0-16-6-16-14V43Z"/><path d="M68 48h7c7 0 11 4 11 9s-4 9-11 9h-7"/><path d="M35 32c-4-5 5-7 1-12M49 32c-4-5 5-7 1-12"/><path d="M18 88h66" opacity=".45"/>`,
    lollipop: `<circle class="fill-hl" cx="50" cy="40" r="22"/><circle cx="50" cy="40" r="22"/><path d="M50 40c0-8 10-9 12-2 2 8-6 13-14 10-9-4-10-17-1-22 10-6 23 2 22 14"/><path d="M50 62v25"/><path d="M42 87h17" opacity=".4"/>`,
    sun: `<circle class="fill-hl" cx="50" cy="49" r="18"/><circle cx="50" cy="49" r="18"/><path d="M50 16v10M50 73v10M17 49h10M73 49h10M26 25l7 7M67 66l7 7M74 25l-7 7M33 66l-7 7"/><path d="M43 48c2-2 4-2 6 0M56 48c2-2 4-2 6 0M44 57c4 3 9 3 13 0"/>`,
    cloud: `<path class="fill-hl2" d="M25 64c-10 0-15-8-11-15 3-6 10-8 15-4 2-10 13-15 23-10 6-9 20-6 23 5 10 0 14 9 11 16-2 5-8 8-14 8H25Z"/><path d="M25 64c-10 0-15-8-11-15 3-6 10-8 15-4 2-10 13-15 23-10 6-9 20-6 23 5 10 0 14 9 11 16-2 5-8 8-14 8H25Z"/><path d="M33 75l-3 8M49 75l-3 8M65 75l-3 8"/>`,
    book: `<path class="fill-hl2" d="M13 30c12-7 25-5 37 3 12-8 25-10 37-3v42c-12-7-25-5-37 3-12-8-25-10-37-3V30Z"/><path d="M13 30c12-7 25-5 37 3 12-8 25-10 37-3v42c-12-7-25-5-37 3-12-8-25-10-37-3V30Z"/><path d="M50 33v42M21 42c8-2 15-1 22 3M21 53c8-2 15-1 22 3M57 45c7-4 14-5 22-3M57 56c7-4 14-5 22-3"/>`,
    exam: `<path class="fill-paper" d="M27 19h33l14 14v48H27z"/><path d="M27 19h33l14 14v48H27zM60 19v14h14"/><path d="M36 43h28M36 52h23M36 61h16"/><path class="fill-hl" d="m34 80 7-2 23-24 5 5-23 24-7 2 1-5Z"/><path d="m63 55 6 6"/>`,
    confetti: `<path d="M50 12v15M50 72v16M13 49h15M72 49h15M25 24l11 11M64 64l11 11M75 24 64 35M36 64 25 75"/><path class="fill-hl" d="m43 39 14-5-4 14z"/><path class="fill-hl2" d="M72 29h7v7h-7z"/><circle cx="31" cy="35" r="3"/><path d="M22 61c5-4 9-3 12 1M69 77c3-5 7-6 12-3"/><path d="m58 19 3 5 5 1-4 4 1 5-5-2-5 2 1-5-4-4 5-1 3-5Z" class="fill-hl2"/>`,
    smile: `<circle class="fill-hl" cx="50" cy="50" r="27"/><circle cx="50" cy="50" r="27"/><path d="M37 43c2-2 5-2 7 0M58 43c2-2 5-2 7 0M37 58c4 7 9 10 13 10s9-3 13-10"/><path d="M32 53c-2 3-2 5 1 6M68 53c2 3 2 5-1 6"/><path d="M46 52c2 1 5 1 8 0" opacity=".4"/>`,
    leaf: `<path class="fill-hl" d="M55 82C31 69 30 41 47 21c13 7 27 29 8 61Z"/><path d="M55 82C31 69 30 41 47 21c13 7 27 29 8 61Z"/><path d="M53 80c-1-17 1-31 8-44M50 61l-13-6M52 48l12-4M46 70l-11-2"/><path d="M24 83c8-2 13-1 19 1" opacity=".4"/>`,
    flower: `<path class="fill-hl" d="M50 48c-10-2-16-10-11-18 5-8 13-6 16 1 3-7 11-9 16-1 5 8-1 16-11 18Z"/><path d="M50 48c-10-2-16-10-11-18 5-8 13-6 16 1 3-7 11-9 16-1 5 8-1 16-11 18Z"/><circle cx="50" cy="43" r="7" class="fill-hl2"/><circle cx="50" cy="43" r="7"/><path d="M50 50v34M50 65c-8-5-14-4-18 3M50 72c8-5 14-4 18 3"/><path d="M31 85c6-3 12-2 18 1M51 86c7-3 13-2 18 1" opacity=".35"/>`,
    cake: `<path class="fill-hl" d="M26 45h48v35H26z"/><path d="M26 45h48v35H26zM26 45c0-8 6-12 12-12s12 4 12 12c0-8 6-12 12-12s12 4 12 12"/><path d="M48 33V20M56 33V25"/><path d="M48 18c-3-3 3-5 0-8M56 22c-3-3 3-5 0-8"/><path d="M33 57h34"/><circle cx="36" cy="68" r="2" class="fill-hl2"/><circle cx="50" cy="70" r="2" class="fill-hl2"/><circle cx="64" cy="67" r="2" class="fill-hl2"/>`,
    cat: `<path class="fill-hl" d="M27 39 22 20l17 9c7-3 15-3 22 0l17-9-5 19v22c0 11-9 19-23 19S27 72 27 61V39Z"/><path d="M27 39 22 20l17 9c7-3 15-3 22 0l17-9-5 19v22c0 11-9 19-23 19S27 72 27 61V39Z"/><path d="M38 48h.01M62 48h.01M46 55c3 2 5 2 8 0M50 55v4M38 58l-12-2M38 63l-12 4M62 58l12-2M62 63l12 4"/>`,
    music: `<path d="M41 67V29l29-7v35"/><circle class="fill-hl2" cx="34" cy="70" r="8"/><circle class="fill-hl" cx="63" cy="64" r="8"/><path d="M41 38l29-7M41 48l29-7"/><path d="M76 24v10M76 24h7M76 34h7" opacity=".55"/>`,
    moon: `<path class="fill-hl" d="M62 16c-18 5-27 25-17 40 6 9 16 13 26 10-10 13-30 13-40-1-11-15-5-37 13-45 6-3 12-5 18-4Z"/><path d="M62 16c-18 5-27 25-17 40 6 9 16 13 26 10-10 13-30 13-40-1-11-15-5-37 13-45 6-3 12-5 18-4Z"/><path d="m74 26 2 5 5 2-5 2-2 5-2-5-5-2 5-2 2-5Z" class="ink-fill"/><circle cx="81" cy="54" r="1.5" class="ink-fill"/><circle cx="66" cy="78" r="1.2" class="ink-fill"/>`,
    heart: `<path class="fill-hl" d="M50 82C25 65 17 48 26 36c6-9 18-9 24 1 6-10 18-10 24-1 9 12 1 29-24 46Z"/><path d="M50 82C25 65 17 48 26 36c6-9 18-9 24 1 6-10 18-10 24-1 9 12 1 29-24 46Z"/><path d="M32 42c2-5 6-7 10-6" opacity=".5"/>`,
    gift: `<rect class="fill-hl2" x="24" y="40" width="52" height="37" rx="2"/><rect x="24" y="40" width="52" height="37" rx="2"/><path d="M24 51h52M50 40v37"/><path d="M50 40c-12 0-18-4-18-10 0-5 6-8 10-5 5 3 8 8 8 15Zm0 0c12 0 18-4 18-10 0-5-6-8-10-5-5 3-8 8-8 15Z"/><path d="M33 60h8M33 68h8" opacity=".4"/>`,
    travel: `<path class="fill-hl" d="M13 56 84 28l-9 25-20 6-9 20-7-2 3-19-19-3-4 12-6-2 6-14Z"/><path d="M13 56 84 28l-9 25-20 6-9 20-7-2 3-19-19-3-4 12-6-2 6-14Z"/><path d="M44 50 68 35" opacity=".45"/>`,
    sea: `<path d="M14 60c8-8 15-8 23 0s15 8 23 0 15-8 24 0M14 73c8-8 15-8 23 0s15 8 23 0 15-8 24 0"/><circle class="fill-hl" cx="69" cy="29" r="10"/><circle cx="69" cy="29" r="10"/><path d="M69 12v5M69 41v5M52 29h5M81 29h5M57 17l4 4M77 37l4 4M81 17l-4 4M61 37l-4 4"/><path d="M21 85h58" opacity=".35"/>`,
    camera: `<rect class="fill-hl2" x="20" y="33" width="60" height="42" rx="5"/><rect x="20" y="33" width="60" height="42" rx="5"/><circle cx="50" cy="54" r="13"/><circle cx="50" cy="54" r="7"/><path d="m36 33 5-8h18l5 8M69 42h.01"/><path d="M28 80h44" opacity=".35"/>`,
    wind: `<path d="M16 38c16-6 21 4 34 0s19-9 33 0M20 55c14-6 24 4 36 0s17-5 27 1M29 72c12-5 20 3 31 0"/><path d="M75 68c5-1 8 1 9 5" opacity=".45"/>`,
    sparkle: `<path class="fill-hl" d="M50 17c2 16 9 23 25 25-16 2-23 9-25 25-2-16-9-23-25-25 16-2 23-9 25-25Z"/><path d="M50 17c2 16 9 23 25 25-16 2-23 9-25 25-2-16-9-23-25-25 16-2 23-9 25-25Z"/><path d="m77 62 2 5 5 2-5 2-2 5-2-5-5-2 5-2 2-5Z" class="ink-fill"/><circle cx="74" cy="26" r="2" class="ink-fill"/>`,
    icecream: `<path class="fill-hl2" d="M36 43h28L50 82Z"/><path d="M36 43h28L50 82Z"/><path class="fill-hl" d="M36 43c-8-6-6-17 3-20 2-9 15-10 20-3 9 2 9 15 1 19-5 4-19 4-24 4Z"/><path d="M36 43c-8-6-6-17 3-20 2-9 15-10 20-3 9 2 9 15 1 19-5 4-19 4-24 4Z"/><path d="M41 51h18M45 61h10M47 71h5"/>`,
    bag: `<path class="fill-hl2" d="M25 37h50l-4 45H29l-4-45Z"/><path d="M25 37h50l-4 45H29l-4-45Z"/><path d="M37 37V28c0-8 6-14 13-14s13 6 13 14v9M22 47h56"/><path d="M40 62h8M40 72h8" opacity=".4"/>`,
    window: `<rect class="fill-hl2" x="25" y="20" width="50" height="56" rx="2"/><rect x="25" y="20" width="50" height="56" rx="2"/><path d="M50 20v56M25 49h50M18 84h64"/><path d="M33 34h6M59 34h6M33 61h6" opacity=".45"/>`,
  };

  const DOODLE_LABELS = {
    tea: "热饮",
    coffee: "咖啡",
    lollipop: "棒棒糖",
    sun: "太阳",
    cloud: "云和雨",
    book: "书",
    exam: "考试",
    confetti: "庆祝",
    smile: "笑脸",
    leaf: "叶子",
    flower: "花",
    cake: "蛋糕",
    cat: "猫",
    music: "音乐",
    moon: "月亮",
    heart: "心动",
    gift: "礼物",
    travel: "出发",
    sea: "海",
    camera: "相机",
    wind: "风",
    sparkle: "闪光",
    icecream: "冰淇淋",
    bag: "购物",
    window: "窗",
  };

  const RULES = [
    { id: "tea", keys: ["奶茶", "热茶", "热饮", "可可", "拿铁", "茶"] },
    { id: "coffee", keys: ["咖啡"] },
    { id: "lollipop", keys: ["棒棒糖", "糖果", "糖", "甜"] },
    { id: "cake", keys: ["蛋糕", "生日"] },
    { id: "icecream", keys: ["冰淇淋", "雪糕"] },
    { id: "sun", keys: ["太阳", "阳光", "晴天", "日出"] },
    { id: "cloud", keys: ["下雨", "雨天", "雨", "云", "阴天", "雨伞"] },
    { id: "window", keys: ["窗", "窗边"] },
    { id: "leaf", keys: ["秋天", "秋", "落叶", "银杏", "树叶"] },
    { id: "flower", keys: ["花", "春天", "花店"] },
    { id: "book", keys: ["书", "阅读", "看书", "日记"] },
    { id: "exam", keys: ["考试", "考完", "试卷", "复习", "作业", "学习", "上课"] },
    { id: "cat", keys: ["猫咪", "小猫", "猫"] },
    { id: "music", keys: ["音乐", "耳机", "播客", "歌"] },
    { id: "moon", keys: ["晚安", "月亮", "深夜", "晚上", "夜", "睡"] },
    { id: "heart", keys: ["喜欢", "心动", "爱"] },
    { id: "smile", keys: ["开心", "快乐", "幸福", "笑"] },
    { id: "confetti", keys: ["解放", "庆祝", "放假", "毕业", "自由", "成功", "终于"] },
    { id: "gift", keys: ["礼物", "惊喜"] },
    { id: "travel", keys: ["旅行", "出发", "飞机", "远方"] },
    { id: "sea", keys: ["海边", "海", "浪", "游泳"] },
    { id: "camera", keys: ["照片", "拍照", "相机"] },
    { id: "wind", keys: ["风", "秋风"] },
    { id: "bag", keys: ["购物", "逛街", "买"] },
  ];

  const PALETTES = [
    { name: "黄油与湖蓝", hl: "#f1d46b", hl2: "#b8dce4" },
    { name: "蜜桃与鼠尾草", hl: "#eec6b5", hl2: "#c5d6b7" },
    { name: "湖蓝与奶油", hl: "#c4dfe8", hl2: "#f0d889" },
    { name: "丁香与杏", hl: "#ddd2e6", hl2: "#f2c9a8" },
    { name: "苔绿与粉", hl: "#c9d7b7", hl2: "#eec7cc" },
  ];

  const STYLE_NAMES = {
    highlight: "高亮",
    brush: "手写",
    bubble: "气泡字",
    stamp: "印章",
    bloom: "花体",
  };

  const STYLES = ["highlight", "brush", "bubble", "stamp", "bloom"];

  const WORD_CANDIDATES = ["解放", "开心", "快乐", "自由", "满足", "期待", "安静", "疲惫", "放松", "加油", "幸福", "心动", "毕业", "放假", "充实", "温柔", "浪漫", "很累", "孤单", "想你"];

  /* ── 数据 ───────────────────────────────── */
  function generatePane(input, seed) {
    const safeSeed = Number(seed) || 1;
    let patternLabels = [];
    let doodles = [];
    let artWords = [];

    if (input.mode === "sentence") {
      const sentence = String(input.sentence || "").trim();
      const matches = [];
      RULES.forEach((rule) => {
        let pos = -1;
        let hitKey = "";
        rule.keys.forEach((key) => {
          const index = sentence.indexOf(key);
          if (index >= 0 && (pos === -1 || index < pos)) {
            pos = index;
            hitKey = key;
          }
        });
        if (pos >= 0) matches.push({ id: rule.id, pos, key: hitKey, label: DOODLE_LABELS[rule.id] });
      });
      matches.sort((a, b) => a.pos - b.pos);
      const unique = [];
      matches.forEach((match) => {
        if (!unique.some((item) => item.id === match.id)) unique.push(match);
      });
      doodles = unique.slice(0, 3).map((item) => item.id);
      patternLabels = unique.slice(0, 3).map((item) => item.key);

      const directWord = WORD_CANDIDATES.find((word) => sentence.includes(word));
      if (directWord) {
        artWords = [directWord];
      } else {
        const clauses = sentence.split(/[，。！？!?；;、\s]+/).map((item) => item.trim()).filter(Boolean);
        let phrase = clauses[clauses.length - 1] || sentence;
        phrase = phrase
          .replace(/^(今天|终于|真的|我|我们|感觉|觉得|有点|好像|已经|喝到|吃到|去了|买了|做了|看到|遇到|收到)/, "")
          .replace(/[了呀啊呢吧！!。，,]+$/g, "")
          .trim();
        if (Array.from(phrase).length > 4 && unique.length) {
          const longestKey = [...unique].sort((a, b) => Array.from(b.key).length - Array.from(a.key).length)[0];
          phrase = longestKey.key;
        }
        artWords = [Array.from(phrase).slice(0, 6).join("") || "今日"];
      }
    } else {
      const patterns = (input.patterns || []).map((item) => String(item).trim()).filter(Boolean);
      const words = (input.words || []).map((item) => String(item).trim()).filter(Boolean);
      const matched = [];
      patterns.forEach((keyword) => {
        const rule = RULES.find((item) => item.keys.some((key) => keyword.includes(key)));
        if (rule && !matched.includes(rule.id)) matched.push(rule.id);
      });
      doodles = matched.slice(0, 3);
      patternLabels = patterns.slice(0, 3);
      artWords = words.slice(0, 2);
      if (!artWords.length) artWords = patterns.slice(0, 1);
    }

    if (!doodles.length) {
      const fallback = ["sparkle", "flower", "leaf", "sun", "cloud"];
      doodles.push(fallback[safeSeed % fallback.length]);
    }
    if (doodles.length < 2) {
      const extras = ["sparkle", "leaf", "flower", "sun"].filter((id) => !doodles.includes(id));
      doodles.push(extras[safeSeed % extras.length]);
    }
    if (!artWords.length) artWords = ["一日"];

    const style = STYLES[Math.floor(safeSeed / 7) % STYLES.length];
    const paletteIndex = safeSeed % PALETTES.length;
    const caption =
      input.mode === "sentence"
        ? `“${String(input.sentence || "").slice(0, 28)}${String(input.sentence || "").length > 28 ? "…" : ""}”`
        : patternLabels.map((label) => `#${label}`).join("  ");

    return {
      doodles: doodles.slice(0, 3),
      artWords: artWords.map((word) => Array.from(word).slice(0, 7).join("")).filter(Boolean),
      style,
      palette: paletteIndex,
      seed: safeSeed,
      caption,
      patternLabels,
      mode: input.mode,
      source: input.mode === "sentence" ? input.sentence : "",
      rotation: ((safeSeed % 9) - 4) * 0.8,
    };
  }

  function makeRecord(date, diary, input, seed) {
    return {
      date,
      diary,
      input,
      pane: generatePane(input, seed),
      updatedAt: new Date().toISOString(),
    };
  }

  function seedRecords() {
    const today = todayKey();
    const seeds = [
      {
        offset: 0,
        diary: "最后一门考试终于结束。走出教学楼的时候天已经黑了，风有点凉，但心里很轻。和室友去买了热奶茶，庆祝这学期最重的一块石头落地。",
        input: { mode: "sentence", sentence: "今天考完试了，解放！" },
      },
      {
        offset: -1,
        diary: "下午绕路去了一家小店，点了一杯热奶茶，还买了一支草莓棒棒糖。什么正事也没做，但今天有一点点甜。",
        input: { mode: "keywords", patterns: ["热奶茶", "棒棒糖"], words: ["开心", "甜"] },
      },
      {
        offset: -2,
        diary: "阳光很好，把搁置几天的书读完了。没有急着做下一件事，就在窗边坐了一会儿。",
        input: { mode: "keywords", patterns: ["太阳", "书"], words: ["慢慢"] },
      },
      {
        offset: -3,
        diary: "风把银杏叶吹了一地。秋天好像总在最普通的一个下午突然变得很具体。",
        input: { mode: "keywords", patterns: ["落叶", "风"], words: ["秋"] },
      },
      {
        offset: -6,
        diary: "给朋友过生日，蛋糕上的蜡烛灭掉之前，我们认真地许了一个有点奢侈的愿望。",
        input: { mode: "keywords", patterns: ["蛋糕", "咖啡"], words: ["生日"] },
      },
      {
        offset: -9,
        diary: "下了一整天的雨。没有出门，听着窗边的雨声把房间收拾干净，心里也安静下来。",
        input: { mode: "keywords", patterns: ["雨", "窗"], words: ["安静"] },
      },
      {
        offset: -13,
        diary: "路过花店的时候遇到一只橘猫，蹲在门口晒太阳。买了一小束花，算是把春天提前带回家。",
        input: { mode: "keywords", patterns: ["花", "猫"], words: ["午后"] },
      },
      {
        offset: -18,
        diary: "坐上很早的一班车去海边。没有安排，坐在岸上看浪，把手机放进口袋，很久没有这样发呆了。",
        input: { mode: "keywords", patterns: ["海边", "飞机"], words: ["出发"] },
      },
      {
        offset: -25,
        diary: "复习到深夜，台灯下只剩翻页的声音。给自己冲了一杯咖啡，再坚持一下。",
        input: { mode: "keywords", patterns: ["考试", "咖啡"], words: ["加油"] },
      },
      {
        offset: -32,
        diary: "收到一份没有署名的礼物，拆开的时候笑了很久。原来被记住是这么具体的一件事。",
        input: { mode: "keywords", patterns: ["礼物", "蛋糕"], words: ["惊喜"] },
      },
      {
        offset: -40,
        diary: "夜里听了很久的歌。月亮很亮，耳机里的鼓点一下一下，像有人在替我说晚安。",
        input: { mode: "keywords", patterns: ["音乐", "月亮"], words: ["晚安"] },
      },
      {
        offset: -47,
        diary: "带着相机去看银杏。叶子还没有全黄，但光落在树上的时候，已经很像一封秋天的信。",
        input: { mode: "keywords", patterns: ["银杏", "相机"], words: ["秋天"] },
      },
      {
        offset: -55,
        diary: "周末逛了很久的街，买了一条很喜欢的裤子。回家路上天已经黑了，心情却像被晒过一样松软。",
        input: { mode: "keywords", patterns: ["购物", "太阳"], words: ["满足"] },
      },
    ];
    const records = {};
    seeds.forEach((item, index) => {
      const date = addDays(today, item.offset);
      const seed = 120 + ((hashString(`${date}-${index}`) % 8000) + index * 17);
      records[date] = makeRecord(date, item.diary, item.input, seed);
    });
    return { version: 1, records };
  }

  let data = null;

  function loadData() {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.records && typeof parsed.records === "object") return parsed;
      }
    } catch (error) {
      /* noop */
    }
    return seedRecords();
  }

  function saveData() {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
      return true;
    } catch (error) {
      toast("浏览器存储空间不足，请先导出数据");
      return false;
    }
  }

  function recordFor(date) {
    return data.records[date] || null;
  }

  function hasVisiblePane(record) {
    return Boolean(record && record.pane && String(record.diary || "").trim());
  }

  function ensureRecord(date) {
    if (!data.records[date]) {
      data.records[date] = {
        date,
        diary: "",
        input: { mode: "keywords", patterns: [], words: [], sentence: "" },
        pane: null,
        updatedAt: new Date().toISOString(),
      };
    }
    return data.records[date];
  }

  /* ── 手绘 SVG 组件 ───────────────────────── */
  function renderDoodle(id, rough = true) {
    const paths = DOODLES[id] || DOODLES.sparkle;
    return `<svg class="doodle doodle-${escapeHTML(id)}" viewBox="0 0 100 100" aria-hidden="true"><g${rough ? ' filter="url(#roughInk)"' : ""}>${paths}</g></svg>`;
  }

  function washMarkup(seed) {
    const shift = seed % 21;
    return `<svg class="pane-wash" viewBox="0 0 300 220" preserveAspectRatio="none" aria-hidden="true">
      <path class="wash-a" d="M181 -18C238 -30 298 10 306 68C315 132 274 171 221 172C164 173 129 132 135 76C140 28 147 8 181 -18Z" transform="translate(${shift - 10} 0)"/>
      <path class="wash-b" d="M-12 172C18 133 70 121 108 147C140 168 147 204 122 226H-18V172Z" transform="translate(${shift} 0)"/>
      <path class="wash-line" d="M22 38c29-20 53-18 73 6M224 187c18-13 35-12 54 2"/>
    </svg>`;
  }

  function artwordHTML(pane, variant) {
    const primary = pane.artWords[0] || "一日";
    const secondary = pane.artWords[1] || "";
    const length = Array.from(primary).length;
    let size;
    if (variant === "large") {
      size = length <= 1 ? 88 : length <= 2 ? 72 : length <= 4 ? 56 : 42;
    } else if (variant === "week") {
      size = length <= 1 ? 48 : length <= 2 ? 40 : length <= 4 ? 32 : 26;
    } else {
      size = length <= 1 ? 28 : length <= 2 ? 23 : length <= 4 ? 18 : 15;
    }
    return `<div class="artword-wrap aw-${escapeHTML(pane.style)}" style="--aw-size:${size}px;--aw-rot:${pane.rotation || 0}deg">
      <span class="artword-spark" aria-hidden="true">✳</span>
      <span class="artword-main">${escapeHTML(primary)}</span>
      ${secondary ? `<span class="artword-sub">${escapeHTML(secondary)}</span>` : ""}
    </div>`;
  }

  function renderPane(pane, options = {}) {
    if (!pane) return "";
    const variant = options.variant || "large";
    const palette = PALETTES[pane.palette] || PALETTES[0];
    const date = options.date || "";
    const dateObj = parseDateKey(date);
    const doodleCount = (pane.doodles || []).length;
    const dateLabel = dateObj
      ? `${["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"][dateObj.getMonth()]} ${pad(dateObj.getDate())} <span>${weekdayEN(date)}</span>`
      : "";
    const rough = variant !== "mini";
    return `<div class="pane is-${variant}" style="--hl:${palette.hl};--hl2:${palette.hl2};--pane-bg:#fffdf5" data-pane-style="${escapeHTML(pane.style)}">
      ${washMarkup(pane.seed)}
      <div class="pane-tape" aria-hidden="true"></div>
      <div class="pane-head">
        <span class="pane-date">${dateLabel}</span>
        <span class="pane-no">NO. ${String((pane.seed % 89) + 10).padStart(2, "0")}</span>
      </div>
      <div class="pane-stage">
        <div class="pane-artword">${artwordHTML(pane, variant)}</div>
        <div class="pane-doodles doodle-count-${doodleCount}">${(pane.doodles || []).map((id) => renderDoodle(id, rough)).join("")}</div>
      </div>
      <div class="pane-caption"><span class="caption-text">${escapeHTML(pane.caption || "")}</span><span class="caption-mark">今日窗格</span></div>
    </div>`;
  }

  /* ── 日历视图 ───────────────────────────── */
  function calendarHeader() {
    return `<div class="proto-page">
      <section class="calendar-hero">
        <div class="calendar-hero-copy">
          <div class="calendar-kicker"><span class="dash"></span>A DAY IN A WINDOW</div>
          <h1 class="calendar-title">今日<span class="brush">窗格</span></h1>
          <p class="calendar-subtitle">把一天写进一扇小窗。输入几个词、一种心情，或一句今天最想记住的话，让图案和艺术字替你收藏这一天。</p>
        </div>
        <div class="calendar-actions">
          <div class="view-tabs" role="tablist" aria-label="浏览方式">
            <button type="button" class="${state.mode === "month" ? "is-active" : ""}" data-view="month" role="tab" aria-selected="${state.mode === "month"}">月</button>
            <button type="button" class="${state.mode === "week" ? "is-active" : ""}" data-view="week" role="tab" aria-selected="${state.mode === "week"}">周</button>
          </div>
          <div class="calendar-nav">
            <button type="button" class="round-btn" data-period="prev" aria-label="上一个${state.mode === "month" ? "月" : "周"}">${icon("chevron-left", "icon-sm")}</button>
            <button type="button" class="round-btn" data-period="next" aria-label="下一个${state.mode === "month" ? "月" : "周"}">${icon("chevron-right", "icon-sm")}</button>
          </div>
          <button type="button" class="primary-btn" data-write-today>${icon("plus")}写今天的窗格</button>
        </div>
      </section>`;
  }

  function renderCalendar() {
    const mode = state.mode;
    const cursor = state.cursor;
    const cursorDate = parseDateKey(cursor) || new Date();
    const title = mode === "month" ? formatMonthTitle(cursor) : formatWeekTitle(startOfWeek(cursor));
    const sub = mode === "month" ? formatMonthEN(cursor) : formatWeekEN(startOfWeek(cursor));
    let count = 0;

    if (mode === "month") {
      count = Object.keys(data.records).filter((key) => {
        const date = parseDateKey(key);
        return date && date.getFullYear() === cursorDate.getFullYear() && date.getMonth() === cursorDate.getMonth() && hasVisiblePane(data.records[key]);
      }).length;
    } else {
      const weekStart = startOfWeek(cursor);
      for (let i = 0; i < 7; i += 1) {
        if (hasVisiblePane(recordFor(addDays(weekStart, i)))) count += 1;
      }
    }

    const main = mode === "month" ? monthMarkup(cursorDate) : weekMarkup(cursorDate);

    document.getElementById("proto-view").innerHTML = `${calendarHeader()}
      <div class="period-heading">
        <h2>${title}</h2>
        <span class="period-sub">${sub}</span>
        <span class="period-count">已收进 <strong>${count}</strong> 扇窗</span>
      </div>
      ${main}
      <div class="calendar-legend">
        <span class="legend-item"><i class="legend-dot is-filled"></i>有日记和窗格</span>
        <span class="legend-item"><i class="legend-dot"></i>只显示日期</span>
        <span>点击任意一天，进入当天的日记</span>
      </div>
    </div>`;

    document.title = "今日窗格 · 独白";
    bindCalendar();
  }

  function monthMarkup(cursorDate) {
    const year = cursorDate.getFullYear();
    const month = cursorDate.getMonth();
    const cells = monthMatrix(year, month);
    const weekdays = [
      { cn: "一", en: "MON" },
      { cn: "二", en: "TUE" },
      { cn: "三", en: "WED" },
      { cn: "四", en: "THU" },
      { cn: "五", en: "FRI" },
      { cn: "六", en: "SAT" },
      { cn: "日", en: "SUN" },
    ];
    return `<div class="month-scroll">
      <section class="month-frame" aria-label="${formatMonthTitle(state.cursor)}">
        <div class="month-weekdays">
          ${weekdays.map((item, index) => `<div class="weekday${index > 4 ? " is-weekend" : ""}">${item.cn}<small>${item.en}</small></div>`).join("")}
        </div>
        <div class="month-grid">
          ${cells
            .map((cell) => {
              const record = recordFor(cell.key);
              const filled = !cell.outside && hasVisiblePane(record);
              const index = parseDateKey(cell.key).getDay();
              return `<button type="button" class="day-cell${cell.outside ? " is-outside" : ""}${index === 0 || index === 6 ? " is-weekend" : ""}${cell.key === todayKey() ? " is-today" : ""}${filled ? " has-pane" : ""}" data-date="${cell.key}" aria-label="${formatMonthDay(cell.key, true)}${filled ? "，有今日窗格" : "，只有日期"}">
                <span class="cell-head"><span class="cell-number">${pad(cell.day)}</span></span>
                ${filled ? renderPane(record.pane, { variant: "mini", date: cell.key }) : '<span class="cell-blank-hint">＋ 写下这一天</span>'}
              </button>`;
            })
            .join("")}
        </div>
      </section>
    </div>`;
  }

  function weekMarkup(cursorDate) {
    const start = startOfWeek(dateKey(cursorDate));
    const days = Array.from({ length: 7 }, (_, index) => addDays(start, index));
    return `<div class="week-scroll">
      <section class="week-frame" aria-label="${formatWeekTitle(start)}">
        <div class="week-grid">
          ${days
            .map((key) => {
              const record = recordFor(key);
              const filled = hasVisiblePane(record);
              const index = parseDateKey(key).getDay();
              return `<button type="button" class="week-day${index === 0 || index === 6 ? " is-weekend" : ""}${key === todayKey() ? " is-today" : ""}${filled ? " has-pane" : ""}" data-date="${key}" aria-label="${formatMonthDay(key, true)}${filled ? "，有今日窗格" : "，只有日期"}">
                <span class="week-day-head">
                  <span class="week-day-date">${formatMonthDayDot(key)}</span>
                  <span class="week-day-name">${weekdayEN(key)}</span>
                </span>
                ${filled ? renderPane(record.pane, { variant: "week", date: key }) : '<span class="week-blank"><span>＋ 写下这一天</span></span>'}
              </button>`;
            })
            .join("")}
        </div>
      </section>
    </div>`;
  }

  function bindCalendar() {
    const view = document.getElementById("proto-view");
    view.querySelectorAll("[data-view]").forEach((button) => {
      button.addEventListener("click", () => {
        if (state.mode === button.dataset.view) return;
        state.mode = button.dataset.view;
        renderCalendar();
      });
    });
    view.querySelectorAll("[data-period]").forEach((button) => {
      button.addEventListener("click", () => {
        const direction = button.dataset.period === "next" ? 1 : -1;
        state.cursor = state.mode === "month" ? addMonths(state.cursor, direction) : addDays(state.cursor, direction * 7);
        renderCalendar();
      });
    });
    view.querySelector("[data-today]")?.addEventListener("click", () => {
      state.cursor = todayKey();
      renderCalendar();
    });
    view.querySelector("[data-write-today]")?.addEventListener("click", () => goDay(todayKey()));
    view.querySelectorAll("[data-date]").forEach((button) => {
      button.addEventListener("click", () => goDay(button.dataset.date));
    });
  }

  /* ── 当日页 ─────────────────────────────── */
  function dayMarkup(date) {
    const record = recordFor(date);
    const pane = record?.pane;
    const input = record?.input || { mode: state.dayFormMode || "keywords", patterns: [], words: [], sentence: "" };
    const mode = input.mode || "keywords";
    const isToday = date === todayKey();
    const prev = addDays(date, -1);
    const next = addDays(date, 1);
    const updated = record?.updatedAt ? `上次保存 ${formatDateTime(record.updatedAt)}` : "还没有写";
    const patterns = (input.patterns || []).join("、");
    const words = (input.words || []).join("、");
    const sentence = input.sentence || "";

    return `<div class="day-page">
      <div class="day-topline">
        <a class="back-link" href="#/calendar">${icon("arrow-left", "icon-sm")}回到${state.mode === "month" ? "月历" : "周历"}</a>
        ${isToday ? '<span class="day-today-tag">今天</span>' : ""}
        <div class="day-mini-nav">
          <button type="button" class="round-btn" data-day-nav="${prev}" aria-label="前一天">${icon("chevron-left", "icon-sm")}</button>
          <button type="button" class="round-btn" data-day-nav="${next}" aria-label="后一天">${icon("chevron-right", "icon-sm")}</button>
        </div>
      </div>

      <header class="day-heading">
        <div>
          <div class="calendar-kicker">${formatMonthEN(date)} · ${weekdayEN(date)}</div>
          <h1>${formatMonthDay(date)}<small>${weekdayCN(date)} · ${parseDateKey(date).getFullYear()}</small></h1>
        </div>
        <p>先把今天写下来，再给它一扇小窗。示例数据只保存在这台设备里。</p>
      </header>

      <div class="day-spread">
        <section class="diary-sheet">
          <div class="diary-sheet-head">
            <h2>${icon("pen")}这一天的日记</h2>
            <span class="diary-status${record?.diary ? " is-saved" : ""}" id="diary-status">${record?.diary ? updated : "写一点什么吧"}</span>
          </div>
          <textarea class="diary-textarea" id="diary-input" maxlength="12000" placeholder="今天发生了什么？">${escapeHTML(record?.diary || "")}</textarea>
          <div class="diary-sheet-foot">
            <span>日记会自动保存</span>
            <span class="diary-word-count"><strong id="diary-words">${countWords(record?.diary || "")}</strong> 字</span>
          </div>
        </section>

        <section class="pane-sheet" id="pane-sheet">
          ${pane ? renderPane(pane, { variant: "large", date }) : paneEmptyMarkup()}
        </section>
      </div>

      <section class="generator" id="generator">
        <div class="generator-head">
          <div>
            <h2>做一扇今日窗格</h2>
            <p>写下图案关键词和想留下的艺术字；也可以直接输入一句话，让本地词库替你组合图案、文字和配色。</p>
          </div>
          <div class="gen-tabs" role="tablist" aria-label="生成方式">
            <button type="button" class="${mode === "keywords" ? "is-active" : ""}" data-gen-mode="keywords" role="tab" aria-selected="${mode === "keywords"}">关键词生成</button>
            <button type="button" class="${mode === "sentence" ? "is-active" : ""}" data-gen-mode="sentence" role="tab" aria-selected="${mode === "sentence"}">一句话生成</button>
          </div>
        </div>

        <div class="gen-panel${mode === "keywords" ? "" : " hidden"}" id="gen-keywords">
          <div class="gen-grid">
            <div class="gen-field">
              <label for="pattern-input">生成图案 <small>用顿号或逗号分隔</small></label>
              <input class="gen-input" id="pattern-input" type="text" value="${escapeHTML(patterns)}" placeholder="热奶茶、棒棒糖" maxlength="60">
              <div class="gen-quick">
                <button type="button" data-pattern-quick="热奶茶、棒棒糖">热奶茶 + 棒棒糖</button>
                <button type="button" data-pattern-quick="落叶、猫">落叶 + 猫</button>
                <button type="button" data-pattern-quick="太阳、书">太阳 + 书</button>
              </div>
            </div>
            <div class="gen-field">
              <label for="words-input">生成艺术字 <small>最多两个词</small></label>
              <input class="gen-input" id="words-input" type="text" value="${escapeHTML(words)}" placeholder="开心、秋" maxlength="40">
              <div class="gen-quick">
                <button type="button" data-words-quick="开心、甜">开心 + 甜</button>
                <button type="button" data-words-quick="秋">秋</button>
                <button type="button" data-words-quick="慢慢">慢慢</button>
              </div>
            </div>
          </div>
        </div>

        <div class="gen-panel${mode === "sentence" ? "" : " hidden"}" id="gen-sentence">
          <label class="gen-sentence-label" for="sentence-input">输入今天的一句话 <small>会尝试识别场景和情绪</small></label>
          <textarea class="gen-sentence" id="sentence-input" maxlength="180" placeholder="今天考完试了，解放！">${escapeHTML(sentence)}</textarea>
          <div class="gen-quick">
            <button type="button" data-sentence-quick="今天考完试了，解放！">考完试，解放</button>
            <button type="button" data-sentence-quick="雨停了，想出去走走">雨停了，想出去走走</button>
            <button type="button" data-sentence-quick="喝到一杯很甜的热奶茶">很甜的热奶茶</button>
          </div>
        </div>

        <div class="gen-feedback" id="gen-feedback" aria-live="polite">${feedbackMarkup(pane)}</div>

        <div class="gen-actions">
          <button type="button" class="primary-btn" id="generate-pane">${icon("spark")}生成今日窗格</button>
          <button type="button" class="ghost-btn${pane ? "" : " hidden"}" id="shuffle-pane">${icon("shuffle")}换一种组合</button>
          <span class="gen-note">生成后会保存到 <strong>${formatMonthDay(date)}</strong>。月历只在日记和窗格都有时显示窗格。</span>
        </div>
      </section>
    </div>`;
  }

  function paneEmptyMarkup() {
    return `<div class="pane-empty">
      <svg class="empty-sun" viewBox="0 0 100 100" aria-hidden="true"><g filter="url(#roughInk)" stroke="currentColor" fill="none" stroke-width="2" stroke-linecap="round"><circle cx="50" cy="49" r="17"/><path d="M50 16v10M50 72v10M17 49h10M73 49h10M26 25l7 7M67 66l7 7M74 25l-7 7M33 66l-7 7"/></g></svg>
      <h3>这一天的窗格还空着</h3>
      <p>先在下方输入关键词或一句话，生成一扇只属于今天的窗格。</p>
    </div>`;
  }

  function feedbackMarkup(pane) {
    if (!pane) return "还没有生成窗格。试着输入「热奶茶、棒棒糖」和「开心、秋」。";
    const tags = (pane.patternLabels || []).map((label) => `<span class="tag">${escapeHTML(label)}</span>`).join("");
    return `${tags}<span>风格：${STYLE_NAMES[pane.style] || pane.style}</span><span>·</span><span>配色：${PALETTES[pane.palette]?.name || ""}</span>`;
  }

  function renderDay(date) {
    state.cursor = date;
    const record = recordFor(date);
    const input = record?.input;
    if (input?.mode && !state.dayFormMode) state.dayFormMode = input.mode;
    document.getElementById("proto-view").innerHTML = dayMarkup(date);
    document.title = `${formatMonthDay(date)} · 今日窗格 · 独白`;
    bindDay(date);
    if (!record) window.setTimeout(() => document.getElementById("diary-input")?.focus({ preventScroll: true }), 40);
  }

  function bindDay(date) {
    const view = document.getElementById("proto-view");
    const diaryInput = view.querySelector("#diary-input");
    const diaryStatus = view.querySelector("#diary-status");
    const diaryWords = view.querySelector("#diary-words");
    const paneSheet = view.querySelector("#pane-sheet");
    const feedback = view.querySelector("#gen-feedback");
    const shuffleButton = view.querySelector("#shuffle-pane");

    view.querySelectorAll("[data-day-nav]").forEach((button) => {
      button.addEventListener("click", () => goDay(button.dataset.dayNav));
    });

    let currentMode = recordFor(date)?.input?.mode || state.dayFormMode || "keywords";
    view.querySelectorAll("[data-gen-mode]").forEach((button) => {
      button.addEventListener("click", () => {
        currentMode = button.dataset.genMode;
        state.dayFormMode = currentMode;
        view.querySelectorAll("[data-gen-mode]").forEach((item) => {
          const active = item === button;
          item.classList.toggle("is-active", active);
          item.setAttribute("aria-selected", String(active));
        });
        view.querySelector("#gen-keywords").classList.toggle("hidden", currentMode !== "keywords");
        view.querySelector("#gen-sentence").classList.toggle("hidden", currentMode !== "sentence");
      });
    });

    view.querySelectorAll("[data-pattern-quick]").forEach((button) => {
      button.addEventListener("click", () => {
        const input = view.querySelector("#pattern-input");
        input.value = button.dataset.patternQuick;
        input.focus();
      });
    });
    view.querySelectorAll("[data-words-quick]").forEach((button) => {
      button.addEventListener("click", () => {
        const input = view.querySelector("#words-input");
        input.value = button.dataset.wordsQuick;
        input.focus();
      });
    });
    view.querySelectorAll("[data-sentence-quick]").forEach((button) => {
      button.addEventListener("click", () => {
        const input = view.querySelector("#sentence-input");
        input.value = button.dataset.sentenceQuick;
        input.focus();
      });
    });

    diaryInput.addEventListener("input", () => {
      const value = diaryInput.value;
      diaryWords.textContent = String(countWords(value));
      diaryStatus.textContent = "已自动保存";
      diaryStatus.classList.remove("is-writing");
      diaryStatus.classList.add("is-saved");
      const existing = recordFor(date);
      if (!value.trim() && !existing?.pane) {
        if (existing) delete data.records[date];
        saveData();
        return;
      }
      const record = ensureRecord(date);
      record.diary = value;
      record.updatedAt = new Date().toISOString();
      saveData();
    });

    function readInput() {
      if (currentMode === "sentence") {
        const sentence = view.querySelector("#sentence-input").value.trim();
        if (sentence.length < 2) {
          toast("写一句完整一点的话再生成");
          return null;
        }
        return { mode: "sentence", patterns: [], words: [], sentence };
      }
      const patterns = splitKeywords(view.querySelector("#pattern-input").value);
      const words = splitKeywords(view.querySelector("#words-input").value).slice(0, 2);
      if (!patterns.length && !words.length) {
        toast("先写一个图案关键词或艺术字");
        return null;
      }
      return { mode: "keywords", patterns, words, sentence: "" };
    }

    function applyGenerated(input, seed, shouldScroll = false) {
      const record = ensureRecord(date);
      const pane = generatePane(input, seed);
      record.input = input;
      record.pane = pane;
      record.diary = diaryInput.value;
      record.updatedAt = new Date().toISOString();
      saveData();
      paneSheet.innerHTML = renderPane(pane, { variant: "large", date });
      const newPane = paneSheet.querySelector(".pane");
      newPane.animate(
        [
          { opacity: 0, transform: "rotate(-0.35deg) translateY(8px)" },
          { opacity: 1, transform: "rotate(-0.35deg) translateY(0)" },
        ],
        { duration: 420, easing: "cubic-bezier(.22,.68,0,1)" }
      );
      feedback.innerHTML = feedbackMarkup(pane);
      if (shuffleButton) shuffleButton.classList.remove("hidden");
      diaryStatus.textContent = "已保存";
      diaryStatus.classList.add("is-saved");
      toast(`今日窗格已收好 · ${STYLE_NAMES[pane.style] || ""}`);
      if (shouldScroll && window.innerWidth < 900) {
        window.setTimeout(() => paneSheet.scrollIntoView({ behavior: "smooth", block: "center" }), 80);
      }
    }

    view.querySelector("#generate-pane")?.addEventListener("click", () => {
      const input = readInput();
      if (!input) return;
      applyGenerated(input, 200 + (Date.now() % 9000), true);
    });

    shuffleButton?.addEventListener("click", () => {
      const input = readInput();
      if (!input) return;
      const currentSeed = recordFor(date)?.pane?.seed || 100;
      applyGenerated(input, currentSeed + 7, true);
    });
  }

  function splitKeywords(value) {
    return String(value || "")
      .split(/[，,、;；\s]+/)
      .map((item) => item.trim())
      .filter(Boolean)
      .slice(0, 5);
  }

  /* ── 路由与提示 ─────────────────────────── */
  function toast(message) {
    const root = document.getElementById("proto-toast");
    const item = document.createElement("div");
    item.className = "proto-toast";
    item.innerHTML = `${icon("check")}<span>${escapeHTML(message)}</span>`;
    root.appendChild(item);
    window.setTimeout(() => {
      item.classList.add("is-leaving");
      window.setTimeout(() => item.remove(), 240);
    }, 2600);
  }

  function goDay(date) {
    state.cursor = date;
    window.location.hash = `#/day/${date}`;
  }

  function route() {
    const hash = window.location.hash || "#/calendar";
    const dayMatch = hash.match(/^#\/day\/(\d{4}-\d{2}-\d{2})/);
    if (dayMatch) {
      renderDay(dayMatch[1]);
    } else {
      renderCalendar();
    }
    document.getElementById("proto-view").focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: "auto" });
  }

  function init() {
    if (!document.getElementById("proto-view")) return;
    if (!state.cursor) state.cursor = todayKey();
    data = loadData();
    saveData();
    if (!window.location.hash) {
      window.history.replaceState(null, "", "#/calendar");
    }
    const headerToday = document.getElementById("proto-today");
    headerToday.addEventListener("click", () => {
      const inDay = /^#\/day\//.test(window.location.hash);
      if (inDay) goDay(todayKey());
      else {
        state.cursor = todayKey();
        renderCalendar();
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    });
    window.addEventListener("hashchange", route);
    route();
  }

  window.PaneArt = {
    generatePane,
    renderPane,
    splitKeywords,
    styles: STYLES,
    styleNames: STYLE_NAMES,
    palettes: PALETTES,
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
