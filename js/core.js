/* 独白 · 核心工具、数据与浮层 */
(function () {
  "use strict";

  const SY = (window.ShiYe = window.ShiYe || {});
  const STORAGE_KEY = "duibai.blotter.v1";
  const LEGACY_STORAGE_KEY = "shiye.blotter.v1";
  const SCHEMA_VERSION = 1;

  /* ── 基础工具 ───────────────────────────── */
  const pad = (n) => String(n).padStart(2, "0");

  function uid(prefix = "id") {
    const random = Math.random().toString(36).slice(2, 8);
    return `${prefix}_${Date.now().toString(36)}_${random}`;
  }

  function escapeHTML(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function icon(name, className = "") {
    return `<svg class="icon${className ? " " + className : ""}" aria-hidden="true"><use href="#i-${name}"></use></svg>`;
  }

  function debounce(fn, delay = 220) {
    let timer = 0;
    return function debounced(...args) {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => fn.apply(this, args), delay);
    };
  }

  function clamp(n, min, max) {
    return Math.min(max, Math.max(min, n));
  }

  function countWords(text) {
    const value = String(text || "");
    const cjk = (value.match(/[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff]/g) || []).length;
    const rest = value.replace(/[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff]/g, " ");
    const words = (rest.match(/[A-Za-z0-9]+(?:['’-][A-Za-z0-9]+)*/g) || []).length;
    return cjk + words;
  }

  function dateKey(date = new Date()) {
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  }

  function parseDateKey(key) {
    if (!key) return null;
    const parts = String(key).split("-").map(Number);
    if (parts.length !== 3 || parts.some(Number.isNaN)) return null;
    return new Date(parts[0], parts[1] - 1, parts[2]);
  }

  function todayKey() {
    return dateKey(new Date());
  }

  function nowTime() {
    const now = new Date();
    return `${pad(now.getHours())}:${pad(now.getMinutes())}`;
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

  function compareKeys(a, b) {
    return String(a).localeCompare(String(b));
  }

  function daysBetween(a, b) {
    const start = parseDateKey(a);
    const end = parseDateKey(b);
    if (!start || !end) return 0;
    return Math.round((end - start) / 86400000);
  }

  function startOfWeekKey(key) {
    const date = parseDateKey(key) || new Date();
    const day = date.getDay() || 7;
    date.setDate(date.getDate() - (day - 1));
    return dateKey(date);
  }

  function weekdayCN(key, short = false) {
    const date = parseDateKey(key);
    if (!date) return "";
    const list = short ? ["日", "一", "二", "三", "四", "五", "六"] : ["星期日", "星期一", "星期二", "星期三", "星期四", "星期五", "星期六"];
    return short ? `周${list[date.getDay()]}` : list[date.getDay()];
  }

  function formatMonthDay(key, withYear = false) {
    const date = parseDateKey(key);
    if (!date) return "";
    if (withYear) return `${date.getFullYear()}年${date.getMonth() + 1}月${date.getDate()}日`;
    return `${date.getMonth() + 1}月${date.getDate()}日`;
  }

  function formatMonthDayShort(key) {
    const date = parseDateKey(key);
    if (!date) return "";
    return `${pad(date.getMonth() + 1)}.${pad(date.getDate())}`;
  }

  function formatDateVerbose(key) {
    const date = parseDateKey(key);
    if (!date) return "";
    return `${date.getFullYear()}年${date.getMonth() + 1}月${date.getDate()}日 · ${weekdayCN(key)}`;
  }

  function relativeDay(key) {
    const diff = daysBetween(todayKey(), key);
    if (diff === 0) return "今天";
    if (diff === -1) return "昨天";
    if (diff === -2) return "前天";
    if (diff === 1) return "明天";
    return "";
  }

  function toISO(dateKey, time) {
    const date = parseDateKey(dateKey);
    if (!date) return new Date().toISOString();
    const parts = String(time || "00:00").split(":").map(Number);
    date.setHours(parts[0] || 0, parts[1] || 0, 0, 0);
    return date.toISOString();
  }

  function localTimeFromISO(iso) {
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return "00:00";
    return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
  }

  function formatDateTime(iso, { short = false, year = true } = {}) {
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return "—";
    const datePart = year ? `${date.getFullYear()}.${pad(date.getMonth() + 1)}.${pad(date.getDate())}` : `${pad(date.getMonth() + 1)}.${pad(date.getDate())}`;
    return `${datePart} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
  }

  function formatClockTime(iso) {
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return "—";
    return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
  }

  function formatRange(start, end, { allLabel = "全部时间", withYear = true } = {}) {
    if (!start && !end) return allLabel;
    if (start && !end) return `${formatMonthDay(start, withYear)} 起`;
    if (!start && end) return `截至 ${formatMonthDay(end, withYear)}`;
    if (start === end) return formatMonthDay(start, withYear);
    const sameYear = start.slice(0, 4) === end.slice(0, 4);
    if (withYear) {
      return sameYear
        ? `${formatMonthDay(start, true)} — ${formatMonthDay(end, false)}`
        : `${formatMonthDay(start, true)} — ${formatMonthDay(end, true)}`;
    }
    return `${formatMonthDayShort(start)} — ${formatMonthDayShort(end)}`;
  }

  function formatCompactNumber(n) {
    const value = Number(n) || 0;
    if (value >= 100000) return `${(value / 10000).toFixed(1)}万`;
    if (value >= 10000) return `${(value / 10000).toFixed(2).replace(/\.?0+$/, "")}万`;
    return value.toLocaleString("zh-CN");
  }

  function isToday(key) {
    return key === todayKey();
  }

  function downloadFile(filename, content, type) {
    const blob = new Blob([content], { type });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 500);
  }

  /* ── 日历 ───────────────────────────────── */
  function buildMonthCells(year, month) {
    const first = new Date(year, month, 1);
    const firstWeekday = first.getDay() || 7;
    const start = new Date(year, month, 1 - (firstWeekday - 1));
    const cells = [];
    for (let i = 0; i < 42; i += 1) {
      const date = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
      cells.push({
        key: dateKey(date),
        day: date.getDate(),
        month: date.getMonth(),
        year: date.getFullYear(),
        outside: date.getMonth() !== month,
      });
    }
    return cells;
  }

  function calendarHTML(state, options = {}) {
    const today = options.today || todayKey();
    const marked = options.markedDates || new Set();
    const start = state.start || null;
    const end = state.end || null;
    const viewYear = state.viewYear;
    const viewMonth = state.viewMonth;
    const cells = buildMonthCells(viewYear, viewMonth);
    const weekdays = ["一", "二", "三", "四", "五", "六", "日"];
    const currentYear = (parseDateKey(today) || new Date()).getFullYear();
    const yearOptions = [];
    for (let year = 1990; year <= currentYear + 1; year += 1) yearOptions.push(year);
    if (!yearOptions.includes(viewYear)) {
      yearOptions.push(viewYear);
      yearOptions.sort((a, b) => a - b);
    }
    const days = cells
      .map((cell) => {
        const classes = ["calendar-day"];
        if (cell.outside) classes.push("is-outside");
        if (cell.key === today) classes.push("is-today");
        if (marked.has(cell.key)) classes.push("has-entry");
        if (start && cell.key === start) classes.push("is-start");
        if (end && cell.key === end) classes.push("is-end");
        if (start && end && cell.key > start && cell.key < end) classes.push("is-in-range");
        const hasBoth = start && end && start !== end && cell.key === start;
        return `<button type="button" class="${classes.join(" ")}" data-date="${cell.key}" aria-label="${formatMonthDay(cell.key, true)}"${cell.outside ? ' data-outside="1"' : ""}>${cell.day}</button>`;
      })
      .join("");
    return `
      <div class="calendar" data-calendar>
        <div class="calendar-head">
          <button type="button" class="calendar-nav" data-cal-prev aria-label="上个月">${icon("chevron-left")}</button>
          <div class="calendar-title">
            <select class="calendar-select" data-cal-year aria-label="选择年份" title="选择年份">
              ${yearOptions.map((year) => `<option value="${year}"${year === viewYear ? " selected" : ""}>${year}</option>`).join("")}
            </select><span>年</span>
            <select class="calendar-select" data-cal-month aria-label="选择月份" title="选择月份">
              ${Array.from({ length: 12 }, (_, index) => `<option value="${index}"${index === viewMonth ? " selected" : ""}>${pad(index + 1)}</option>`).join("")}
            </select><span>月</span>
          </div>
          <button type="button" class="calendar-nav" data-cal-next aria-label="下个月">${icon("chevron-right")}</button>
        </div>
        <div class="calendar-weekdays">${weekdays.map((w) => `<span>${w}</span>`).join("")}</div>
        <div class="calendar-days">${days}</div>
        ${options.footer === false ? "" : `<div class="calendar-foot"><span class="range-display">${calendarRangeText(start, end)}</span><button type="button" class="range-clear" data-cal-clear>清除</button></div>`}
      </div>`;
  }

  function calendarRangeText(start, end) {
    if (!start && !end) return "选择开始日期";
    if (start && !end) return `${formatMonthDayShort(start)} · 请选择结束日期`;
    if (start === end) return formatMonthDay(start, false);
    return `${formatMonthDayShort(start)} <span class="dash"></span> ${formatMonthDayShort(end)}`;
  }

  function calendarMonthState(key) {
    const date = parseDateKey(key) || new Date();
    return { viewYear: date.getFullYear(), viewMonth: date.getMonth() };
  }

  function normalizeRange(start, end) {
    if (!start) return { start: null, end: end || null };
    if (!end) return { start, end: null };
    return start <= end ? { start, end } : { start: end, end: start };
  }

  function shiftMonth(state, amount) {
    const date = new Date(state.viewYear, state.viewMonth + amount, 1);
    return { viewYear: date.getFullYear(), viewMonth: date.getMonth() };
  }

  /* ── 示例数据与持久化 ───────────────────── */
  function makeEntry(day, time, content, options = {}) {
    const createdAt = options.createdAt || toISO(day, time);
    return {
      id: options.id || uid("entry"),
      date: day,
      time,
      content,
      createdAt,
      updatedAt: options.updatedAt || createdAt,
      demo: options.demo !== false,
    };
  }

  function makeIdea(title, content, tags, color, createdOffset, modifiedOffset, options = {}) {
    const created = new Date();
    created.setDate(created.getDate() + createdOffset);
    created.setHours(10 + ((Math.abs(createdOffset) * 3) % 11), (Math.abs(createdOffset) * 7) % 60, 0, 0);
    const modified = new Date();
    modified.setDate(modified.getDate() + modifiedOffset);
    modified.setHours(Math.min(22, 11 + (Math.abs(modifiedOffset) % 9)), (Math.abs(modifiedOffset) * 11) % 60, 0, 0);
    if (modified <= created) modified.setTime(created.getTime() + 45 * 60000);
    return {
      id: options.id || uid("idea"),
      title,
      content,
      tags,
      color,
      createdAt: created.toISOString(),
      updatedAt: modified.toISOString(),
      x: null,
      y: null,
      z: 0,
      demo: options.demo !== false,
    };
  }

  function createSeedData() {
    const today = todayKey();
    const entries = [
      makeEntry(today, "08:42", "清晨的风有点凉。窗外的银杏落了满地，像有人悄悄把金色铺开。泡了一杯热茶，决定今天慢一点。"),
      makeEntry(today, "12:18", "午饭后沿着河边走了二十分钟。阳光落在肩上，突然觉得那些没做完的事，也没那么急了。"),
      makeEntry(addDays(today, -1), "22:10", "把手机放到客厅，读完了搁置很久的十几页书。夜里很安静，能听见楼下偶尔经过的车声。原来不被打断的半小时，已经足够让一天重新变得完整。"),
      makeEntry(addDays(today, -1), "09:20", "早起给自己煎了蛋，吐司烤得有点过，但配着窗边的光，还是很好吃。"),
      makeEntry(addDays(today, -2), "21:40", "整理旧照片的时候，翻到三年前在海边拍的一张。那天风很大，我的头发乱得不像话，却笑得很开心。有些瞬间当时只觉得普通，回头看才知道它一直在发光。"),
      makeEntry(addDays(today, -4), "19:05", "下班路上买了一小束雏菊，插在厨房的玻璃瓶里。房间忽然有了季节。"),
      makeEntry(addDays(today, -7), "23:02", "这周终于把一直拖着的事情做完了。没有想象中那么难，难的是一开始坐下来。记下来提醒自己：先开始，再慢慢变好。"),
      makeEntry(addDays(today, -12), "07:55", "周末的早晨没有设闹钟，醒来时阳光已经落在被角上。煮了咖啡，把窗户推开，风里有桂花的味道。"),
      makeEntry(addDays(today, -19), "20:36", "和很久没见的朋友通了电话。我们聊工作，也聊那些没什么用的小事，好像时间从来没有走远。"),
      makeEntry(addDays(today, -31), "22:18", "这个月过得很快。翻看月初写下的计划，完成了一半，也丢下了一半。没关系，十一月还有新的页。"),
      makeEntry(addDays(today, -42), "08:11", "一场秋雨之后，天气突然凉了。找出去年的针织衫，口袋里居然有一张忘了拿出来的电影票。"),
      makeEntry(addDays(today, -58), "21:26", "一个人吃了火锅，点了最喜欢的菌菇锅底。原来独自吃饭并不孤单，反而可以慢慢咀嚼每一口。"),
      makeEntry(addDays(today, -73), "18:48", "傍晚的天空是很淡的粉紫色，站在天桥上看了很久。城市在脚下亮起来，像一条缓慢发光的河。"),
      makeEntry(addDays(today, -96), "23:12", "最近总觉得时间不够用。今晚把要做的事写在纸上，划掉一半，忽然轻松了。"),
      makeEntry(addDays(today, -124), "07:38", "夏天的清晨来得太早。鸟叫，蝉鸣，远处有人在扫地。新的一天就这样不由分说地开始了。"),
      makeEntry(addDays(today, -151), "20:15", "开始学着不急着解释自己。有些事，懂的人自然懂；不懂的人，说再多也只是噪音。"),
      makeEntry(addDays(today, -183), "22:04", "半年过去，再看到年初的自己，像在看一个不太熟悉的人。变化是悄悄发生的。"),
      makeEntry(addDays(today, -215), "09:44", "把阳台的绿植重新换了盆，手上全是泥土。植物比想象中坚韧，给一点水和光就认真生长。"),
      makeEntry(addDays(today, -247), "21:33", "春天的第一场雨。楼下的树一夜之间绿了，好像有人趁我们睡着，偷偷换了布景。"),
      makeEntry(addDays(today, -285), "19:27", "给自己做了一顿很慢的晚饭。切菜，等水开，听锅里的声音。照顾自己这件事，也需要练习。"),
      makeEntry(addDays(today, -332), "23:18", "年底了。没有宏大的总结，只想记住那些具体的时刻：热汤、晚风、好天气，还有愿意陪我说话的人。"),
      makeEntry(addDays(today, -390), "10:12", "整理书架时翻到一本旧笔记，里面夹着几片干掉的叶子。曾经郑重其事收藏的东西，现在看起来轻得像一阵风。"),
      makeEntry(addDays(today, -470), "21:08", "今天没有什么特别的事发生。认真吃饭，按时睡觉，也是一种值得记录的生活。"),
      makeEntry(addDays(today, -560), "16:22", "下午在公园的长椅上坐了很久。看小孩追鸽子，看老人下棋。时间在这里好像走得很慢。"),
      makeEntry(addDays(today, -650), "22:40", "给自己写一封很短的信：别怕，你已经在路上了。明年这个时候，希望能更喜欢自己一点。"),
      makeEntry(addDays(today, -790), "08:37", "新年的第一天，阳光很好。把去年的日历收起来，在空白的桌上放了一枝花。"),
    ];

    const ideas = [
      makeIdea("在阳台留一把可以发呆的椅子", "不需要很大，一把旧木椅、一个小边几，再放一盆会开花的植物。天气好的时候，把手机留在屋里，坐十分钟也好。", ["生活", "家"], "peach", -6, -2),
      makeIdea("做一档关于「普通一天」的播客", "不采访成功人士，只记录普通人的一天：几点起床，吃什么，为什么笑。每个人都在过着别人写不出来的故事。", ["创作", "播客"], "sage", -15, -4),
      makeIdea("把日记做成一本可以撕下页面的小册子", "每一页只印一个日期，留很多空白。写完之后可以撕下来折成纸船，或者夹进书里送给朋友。", ["创作", "设计"], "butter", -24, -1),
      makeIdea("周末去海边，什么都不做", "带一块布、一本薄薄的书，坐最早的一班车。不赶景点，不拍很多照片，只把潮汐声录回来。", ["旅行", "生活"], "sky", -2, -1),
      makeIdea("给每一个季节留一种味道", "春天是雨后的青草，夏天是冰过的西瓜，秋天是热乎乎的栗子，冬天是刚出炉的面包。以后闻见这些味道，就能一秒回到某一天。", ["灵感", "生活"], "rose", -33, -8),
      makeIdea("用旧票根和车票做一张时间地图", "把看过的展览、坐过的夜车、收到的明信片都钉在一张很大的纸上。不是为了展示，只是想看见自己走过的地方。", ["创作", "回忆"], "lavender", -52, -21),
    ];

    return {
      version: SCHEMA_VERSION,
      entries,
      ideas,
      meta: {
        demo: true,
        demoDismissed: false,
        createdAt: new Date().toISOString(),
      },
    };
  }

  function seedWindowPanes(entries) {
    const dates = [...new Set(entries.map((entry) => entry.date))].sort((a, b) => b.localeCompare(a)).slice(0, 10);
    if (!dates.length) return {};
    const seeds = [
      {
        doodles: ["tea", "leaf", "sun"],
        artWords: ["慢一点"],
        style: "brush",
        palette: 0,
        seed: 217,
        caption: "#晨风  #热茶",
        patternLabels: ["热茶", "银杏"],
        input: { mode: "keywords", patterns: ["热茶", "银杏"], words: ["慢一点"], sentence: "" },
      },
      {
        doodles: ["book", "moon"],
        artWords: ["夜读"],
        style: "highlight",
        palette: 2,
        seed: 439,
        caption: "#书  #晚安",
        patternLabels: ["书", "月亮"],
        input: { mode: "keywords", patterns: ["书", "月亮"], words: ["夜读"], sentence: "" },
      },
      {
        doodles: ["camera", "sea"],
        artWords: ["旧时光"],
        style: "bubble",
        palette: 4,
        seed: 663,
        caption: "#旧照片  #海边",
        patternLabels: ["照片", "海"],
        input: { mode: "keywords", patterns: ["照片", "海"], words: ["旧时光"], sentence: "" },
      },
      {
        doodles: ["flower", "sparkle"],
        artWords: ["小确幸"],
        style: "stamp",
        palette: 3,
        seed: 852,
        caption: "#花  #一点点高兴",
        patternLabels: ["花", "小确幸"],
        input: { mode: "keywords", patterns: ["花", "闪光"], words: ["小确幸"], sentence: "" },
      },
      {
        doodles: ["book", "smile"],
        artWords: ["完成"],
        style: "highlight",
        palette: 1,
        seed: 1041,
        caption: "#书  #做完啦",
        patternLabels: ["书", "开心"],
        input: { mode: "keywords", patterns: ["书", "开心"], words: ["完成"], sentence: "" },
      },
      {
        doodles: ["coffee", "leaf"],
        artWords: ["秋日"],
        style: "brush",
        palette: 4,
        seed: 1258,
        caption: "#咖啡  #银杏",
        patternLabels: ["咖啡", "银杏"],
        input: { mode: "keywords", patterns: ["咖啡", "银杏"], words: ["秋日"], sentence: "" },
      },
      {
        doodles: ["music", "heart"],
        artWords: ["重逢"],
        style: "bloom",
        palette: 3,
        seed: 1476,
        caption: "#音乐  #旧朋友",
        patternLabels: ["音乐", "心动"],
        input: { mode: "keywords", patterns: ["音乐", "喜欢"], words: ["重逢"], sentence: "" },
      },
      {
        doodles: ["moon", "leaf"],
        artWords: ["翻页"],
        style: "brush",
        palette: 0,
        seed: 1684,
        caption: "#月亮  #落叶",
        patternLabels: ["月亮", "落叶"],
        input: { mode: "keywords", patterns: ["月亮", "落叶"], words: ["翻页"], sentence: "" },
      },
      {
        doodles: ["cloud", "book"],
        artWords: ["秋雨"],
        style: "bubble",
        palette: 2,
        seed: 1902,
        caption: "#雨  #旧笔记",
        patternLabels: ["雨", "书"],
        input: { mode: "keywords", patterns: ["雨", "书"], words: ["秋雨"], sentence: "" },
      },
    ];
    const panes = {};
    dates.forEach((date, index) => {
      const seed = seeds[index];
      if (!seed) return;
      panes[date] = {
        date,
        input: seed.input,
        pane: {
          doodles: seed.doodles,
          artWords: seed.artWords,
          style: seed.style,
          palette: seed.palette,
          seed: seed.seed,
          caption: seed.caption,
          patternLabels: seed.patternLabels,
          mode: seed.input.mode,
          source: seed.input.mode === "sentence" ? seed.input.sentence : "",
          rotation: ((seed.seed % 9) - 4) * 0.8,
        },
        updatedAt: new Date().toISOString(),
      };
    });
    return panes;
  }

  let data = null;

  function normalizeData(raw) {
    const next = raw && typeof raw === "object" ? raw : {};
    const allowedColors = ["peach", "sage", "butter", "rose", "sky", "lavender"];
    const validDate = (value) => {
      const parsed = parseDateKey(value);
      return parsed && dateKey(parsed) === value;
    };
    const safeISO = (value, fallback) => {
      const parsed = new Date(value);
      return Number.isNaN(parsed.getTime()) ? fallback : parsed.toISOString();
    };
    const entries = Array.isArray(next.entries)
      ? next.entries
          .filter((entry) => entry && validDate(String(entry.date || "").slice(0, 10)))
          .map((entry) => {
            const day = String(entry.date).slice(0, 10);
            const time = /^\d{2}:\d{2}$/.test(String(entry.time || "")) ? String(entry.time) : localTimeFromISO(entry.createdAt);
            const createdAt = safeISO(entry.createdAt, toISO(day, time));
            return {
              id: entry.id || uid("entry"),
              date: day,
              time,
              content: String(entry.content || ""),
              createdAt,
              updatedAt: safeISO(entry.updatedAt, createdAt),
              demo: Boolean(entry.demo),
            };
          })
          .filter((entry) => entry.content)
      : [];
    const ideas = Array.isArray(next.ideas)
      ? next.ideas
          .filter((idea) => idea && (idea.title || idea.content))
          .map((idea) => {
            const createdAt = safeISO(idea.createdAt, new Date().toISOString());
            return {
              id: idea.id || uid("idea"),
              title: String(idea.title || ""),
              content: String(idea.content || ""),
              tags: Array.isArray(idea.tags)
                ? [...new Set(idea.tags.map((tag) => String(tag).trim().replace(/^#/, "")).filter(Boolean))].slice(0, 8)
                : [],
              color: allowedColors.includes(idea.color) ? idea.color : "peach",
              createdAt,
              updatedAt: safeISO(idea.updatedAt, createdAt),
              x: Number.isFinite(idea.x) ? idea.x : null,
              y: Number.isFinite(idea.y) ? idea.y : null,
              z: Number.isFinite(idea.z) ? idea.z : 0,
              demo: Boolean(idea.demo),
            };
          })
      : [];
    const allowedPaneStyles = ["highlight", "brush", "bubble", "stamp", "bloom"];
    const panes = {};
    if (next.panes && typeof next.panes === "object") {
      Object.entries(next.panes).forEach(([date, record]) => {
        if (!validDate(date) || !record || !record.pane) return;
        const pane = record.pane;
        if (!Array.isArray(pane.doodles) || !Array.isArray(pane.artWords)) return;
        const artWords = pane.artWords.map((word) => String(word || "").trim()).filter(Boolean).slice(0, 2);
        if (!artWords.length) return;
        const input = record.input && typeof record.input === "object" ? record.input : {};
        panes[date] = {
          date,
          input: {
            mode: input.mode === "sentence" ? "sentence" : "keywords",
            patterns: Array.isArray(input.patterns) ? input.patterns.map((item) => String(item)).slice(0, 5) : [],
            words: Array.isArray(input.words) ? input.words.map((item) => String(item)).slice(0, 2) : [],
            sentence: String(input.sentence || ""),
          },
          pane: {
            doodles: pane.doodles.map((item) => String(item)).slice(0, 3),
            artWords,
            style: allowedPaneStyles.includes(pane.style) ? pane.style : "highlight",
            palette: Number.isFinite(pane.palette) ? Math.max(0, Math.min(4, Math.round(pane.palette))) : 0,
            seed: Number.isFinite(pane.seed) ? pane.seed : 1,
            caption: String(pane.caption || ""),
            patternLabels: Array.isArray(pane.patternLabels) ? pane.patternLabels.map((item) => String(item)).slice(0, 3) : [],
            mode: pane.mode === "sentence" ? "sentence" : "keywords",
            source: String(pane.source || ""),
            rotation: Number.isFinite(pane.rotation) ? pane.rotation : 0,
          },
          updatedAt: safeISO(record.updatedAt, new Date().toISOString()),
        };
      });
    }
    return {
      version: SCHEMA_VERSION,
      entries,
      ideas,
      panes,
      meta: {
        demo: Boolean(next.meta && next.meta.demo),
        demoDismissed: Boolean(next.meta && next.meta.demoDismissed),
        panesSeeded: Boolean(next.meta && next.meta.panesSeeded),
        createdAt: (next.meta && next.meta.createdAt) || new Date().toISOString(),
      },
    };
  }

  function persist() {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
      return true;
    } catch (error) {
      if (SY.toast) SY.toast("浏览器存储空间不足，请先导出备份", "error");
      return false;
    }
  }

  const store = {
    init() {
      let raw = null;
      try {
        raw = window.localStorage.getItem(STORAGE_KEY);
        if (!raw) {
          const legacy = window.localStorage.getItem(LEGACY_STORAGE_KEY);
          if (legacy) {
            raw = legacy;
            window.localStorage.setItem(STORAGE_KEY, legacy);
          }
        }
      } catch (error) {
        raw = null;
      }
      if (raw) {
        try {
          data = normalizeData(JSON.parse(raw));
        } catch (error) {
          data = createSeedData();
        }
      } else {
        data = createSeedData();
      }
      if (!data.panes || typeof data.panes !== "object") data.panes = {};
      if (!data.meta.panesSeeded) {
        if (data.meta.demo) {
          data.panes = { ...seedWindowPanes(data.entries), ...data.panes };
        }
        data.meta.panesSeeded = true;
      }
      persist();
      return data;
    },
    all() {
      return data;
    },
    entries() {
      return data.entries;
    },
    ideas() {
      return data.ideas;
    },
    meta() {
      return data.meta;
    },
    addEntry({ date, time, content, createdAt }) {
      const now = new Date().toISOString();
      const entry = {
        id: uid("entry"),
        date: date || todayKey(),
        time: time || nowTime(),
        content: String(content || "").trim(),
        createdAt: createdAt || toISO(date || todayKey(), time || nowTime()),
        updatedAt: now,
      };
      data.entries.push(entry);
      persist();
      return entry;
    },
    updateEntry(id, patch) {
      const entry = data.entries.find((item) => item.id === id);
      if (!entry) return null;
      const date = patch.date || entry.date;
      const time = patch.time || entry.time;
      Object.assign(entry, patch, {
        date,
        time,
        content: String(patch.content != null ? patch.content : entry.content).trim(),
        createdAt: patch.date || patch.time ? toISO(date, time) : entry.createdAt,
        updatedAt: new Date().toISOString(),
        demo: false,
      });
      persist();
      return entry;
    },
    deleteEntry(id) {
      const index = data.entries.findIndex((item) => item.id === id);
      if (index === -1) return false;
      data.entries.splice(index, 1);
      persist();
      return true;
    },
    getEntry(id) {
      return data.entries.find((item) => item.id === id) || null;
    },
    addIdea(payload) {
      const now = new Date().toISOString();
      const idea = {
        id: uid("idea"),
        title: String(payload.title || "").trim(),
        content: String(payload.content || "").trim(),
        tags: Array.isArray(payload.tags) ? payload.tags.map((tag) => String(tag).trim()).filter(Boolean) : [],
        color: payload.color || "peach",
        createdAt: now,
        updatedAt: now,
        x: null,
        y: null,
        z: 0,
      };
      data.ideas.push(idea);
      persist();
      return idea;
    },
    updateIdea(id, patch) {
      const idea = data.ideas.find((item) => item.id === id);
      if (!idea) return null;
      Object.assign(idea, {
        ...patch,
        title: String(patch.title != null ? patch.title : idea.title).trim(),
        content: String(patch.content != null ? patch.content : idea.content).trim(),
        tags: Array.isArray(patch.tags) ? patch.tags.map((tag) => String(tag).trim()).filter(Boolean) : idea.tags,
        updatedAt: new Date().toISOString(),
        demo: false,
      });
      persist();
      return idea;
    },
    deleteIdea(id) {
      const index = data.ideas.findIndex((item) => item.id === id);
      if (index === -1) return false;
      data.ideas.splice(index, 1);
      persist();
      return true;
    },
    getIdea(id) {
      return data.ideas.find((item) => item.id === id) || null;
    },
    panes() {
      return data.panes;
    },
    getPane(date) {
      return data.panes[date] || null;
    },
    savePane(date, record) {
      if (!date) return null;
      data.panes[date] = {
        ...record,
        date,
        updatedAt: new Date().toISOString(),
      };
      data.meta.panesSeeded = true;
      persist();
      return data.panes[date];
    },
    deletePane(date) {
      if (!data.panes[date]) return false;
      delete data.panes[date];
      persist();
      return true;
    },
    updateIdeaPosition(id, x, y, z) {
      const idea = data.ideas.find((item) => item.id === id);
      if (!idea) return;
      idea.x = Math.round(x);
      idea.y = Math.round(y);
      if (z != null) idea.z = z;
      persist();
    },
    updateIdeaPositions(items) {
      items.forEach(({ id, x, y, z }) => {
        const idea = data.ideas.find((item) => item.id === id);
        if (!idea) return;
        idea.x = Math.round(x);
        idea.y = Math.round(y);
        if (z != null) idea.z = z;
      });
      persist();
    },
    dismissDemo() {
      data.meta.demoDismissed = true;
      persist();
    },
    clearDemo() {
      data.entries = data.entries.filter((entry) => !entry.demo);
      data.ideas = data.ideas.filter((idea) => !idea.demo);
      const remainingDates = new Set(data.entries.map((entry) => entry.date));
      Object.keys(data.panes).forEach((date) => {
        if (!remainingDates.has(date)) delete data.panes[date];
      });
      data.meta.demo = false;
      data.meta.demoDismissed = true;
      data.meta.panesSeeded = true;
      persist();
    },
    clearAll() {
      data.entries = [];
      data.ideas = [];
      data.panes = {};
      data.meta.demo = false;
      data.meta.demoDismissed = true;
      data.meta.panesSeeded = true;
      persist();
    },
    exportJSON() {
      return JSON.stringify(
        {
          app: "独白",
          version: SCHEMA_VERSION,
          exportedAt: new Date().toISOString(),
          entries: data.entries,
          ideas: data.ideas,
          panes: data.panes,
        },
        null,
        2
      );
    },
    importJSON(payload) {
      if (!payload || (!Array.isArray(payload.entries) && !Array.isArray(payload.ideas) && !payload.panes)) {
        throw new Error("文件格式不正确");
      }
      const imported = normalizeData(payload);
      data.entries = imported.entries.map((entry) => ({ ...entry, id: entry.id || uid("entry"), demo: false }));
      data.ideas = imported.ideas.map((idea) => ({
        ...idea,
        id: idea.id || uid("idea"),
        x: null,
        y: null,
        z: 0,
        demo: false,
      }));
      data.panes = imported.panes || {};
      data.meta.demo = false;
      data.meta.demoDismissed = true;
      data.meta.panesSeeded = true;
      persist();
      return { entries: data.entries.length, ideas: data.ideas.length, panes: Object.keys(data.panes).length };
    },
    stats() {
      const byDate = new Map();
      let totalWords = 0;
      data.entries.forEach((entry) => {
        const words = countWords(entry.content);
        totalWords += words;
        if (!byDate.has(entry.date)) {
          byDate.set(entry.date, { date: entry.date, words: 0, entries: 0 });
        }
        const day = byDate.get(entry.date);
        day.words += words;
        day.entries += 1;
      });
      return { byDate, totalWords, totalEntries: data.entries.length, activeDays: byDate.size };
    },
  };

  /* ── 弹窗 / 吐司 / 浮层 ─────────────────── */
  const modalRoot = () => document.getElementById("modal-root");
  const popoverRoot = () => document.getElementById("popover-root");
  const toastRoot = () => document.getElementById("toast-root");
  const modalStack = [];
  let popoverState = null;
  let modalId = 0;

  function syncBodyLock() {
    document.body.classList.toggle("modal-open", modalStack.length > 0);
  }

  function openModal({ html, className = "", onMount, onClose, closeOnBackdrop = true, labelledBy = "" }) {
    const root = modalRoot();
    if (!root) return null;
    const id = `modal-${++modalId}`;
    const previousFocus = document.activeElement;
    const overlay = document.createElement("div");
    overlay.className = "modal-backdrop";
    overlay.style.zIndex = String(200 + modalStack.length * 2);
    overlay.innerHTML = `<section class="modal ${className}" role="dialog" aria-modal="true" ${labelledBy ? `aria-labelledby="${labelledBy}"` : ""} data-modal-panel>${html}</section>`;
    root.appendChild(overlay);
    const panel = overlay.querySelector("[data-modal-panel]");
    panel.style.zIndex = String(201 + modalStack.length * 2);

    const record = { id, overlay, panel, onClose, closeOnBackdrop, previousFocus };
    modalStack.push(record);
    syncBodyLock();

    const close = () => {
      const index = modalStack.findIndex((item) => item.id === id);
      if (index === -1) return;
      modalStack.splice(index, 1);
      overlay.remove();
      syncBodyLock();
      if (typeof onClose === "function") onClose();
      if (!modalStack.length && previousFocus && previousFocus.isConnected) {
        previousFocus.focus({ preventScroll: true });
      }
    };

    overlay.addEventListener("mousedown", (event) => {
      if (event.target === overlay && closeOnBackdrop) close();
    });
    overlay.querySelectorAll("[data-modal-close]").forEach((button) => button.addEventListener("click", close));

    panel.addEventListener("keydown", (event) => {
      if (event.key !== "Tab") return;
      const focusable = [...panel.querySelectorAll('a[href], button:not([disabled]), input:not([type="hidden"]), textarea, select, [tabindex]:not([tabindex="-1"])')].filter(
        (element) => element.getClientRects().length > 0
      );
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && (document.activeElement === first || document.activeElement === panel)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    });

    if (typeof onMount === "function") onMount(panel, close);
    window.requestAnimationFrame(() => {
      const focusTarget = panel.querySelector("[autofocus]") || panel.querySelector("input:not([type='hidden']), textarea, button");
      if (focusTarget) focusTarget.focus({ preventScroll: true });
    });
    return { panel, overlay, close };
  }

  function closeTopModal() {
    const top = modalStack[modalStack.length - 1];
    if (!top) return;
    top.overlay.remove();
    modalStack.pop();
    syncBodyLock();
    if (typeof top.onClose === "function") top.onClose();
    if (!modalStack.length && top.previousFocus && top.previousFocus.isConnected) {
      top.previousFocus.focus({ preventScroll: true });
    }
  }

  function closeAllModals() {
    if (!modalStack.length) return;
    const records = modalStack.splice(0, modalStack.length);
    const lastFocus = records[records.length - 1].previousFocus;
    records.reverse().forEach((record) => {
      record.overlay.remove();
      if (typeof record.onClose === "function") record.onClose();
    });
    syncBodyLock();
    if (lastFocus && lastFocus.isConnected) lastFocus.focus({ preventScroll: true });
  }

  function confirmDialog({ title = "确认删除？", message = "删除后将无法恢复。", confirmText = "删除", cancelText = "取消", danger = true }) {
    return new Promise((resolve) => {
      let settled = false;
      const finish = (value, close) => {
        if (settled) return;
        settled = true;
        resolve(value);
        if (close) close();
      };
      const modal = openModal({
        className: "is-small",
        closeOnBackdrop: true,
        labelledBy: "confirm-title",
        html: `
          <div class="modal-head">
            <div>
              <div class="modal-kicker">PLEASE CONFIRM</div>
              <h2 class="modal-title" id="confirm-title">${escapeHTML(title)}</h2>
            </div>
            <button type="button" class="modal-close" data-modal-close aria-label="关闭">${icon("x")}</button>
          </div>
          <div class="confirm-message">${message}</div>
          <div class="modal-foot">
            <div class="right-actions">
              <button type="button" class="btn btn-ghost" data-cancel>${escapeHTML(cancelText)}</button>
              <button type="button" class="btn ${danger ? "btn-danger" : "btn-primary"}" data-confirm>${escapeHTML(confirmText)}</button>
            </div>
          </div>`,
        onClose: () => finish(false, false),
        onMount(panel, close) {
          panel.querySelector("[data-cancel]").addEventListener("click", () => finish(false, close));
          panel.querySelector("[data-confirm]").addEventListener("click", () => finish(true, close));
        },
      });
      if (!modal) resolve(false);
    });
  }

  function toast(message, type = "success") {
    const root = toastRoot();
    if (!root) return;
    const element = document.createElement("div");
    element.className = `toast${type === "error" ? " is-error" : ""}`;
    element.innerHTML = `${icon(type === "error" ? "x" : "check")}<span>${escapeHTML(message)}</span>`;
    root.appendChild(element);
    window.setTimeout(() => {
      element.classList.add("is-leaving");
      window.setTimeout(() => element.remove(), 260);
    }, 2800);
  }

  function closePopover() {
    if (!popoverState) return;
    const state = popoverState;
    popoverState = null;
    state.element.remove();
    if (state.onOutside) document.removeEventListener("pointerdown", state.onOutside, true);
    window.removeEventListener("resize", state.close);
    window.removeEventListener("scroll", state.close, true);
  }

  function openPopover(anchor, html, options = {}) {
    closePopover();
    const root = popoverRoot();
    if (!root || !anchor) return null;
    const element = document.createElement("div");
    element.className = `popover ${options.className || ""}`.trim();
    element.innerHTML = html;
    root.appendChild(element);

    const position = () => {
      if (!anchor.isConnected) return closePopover();
      const rect = anchor.getBoundingClientRect();
      const width = element.offsetWidth;
      const height = element.offsetHeight;
      let left = options.align === "right" ? rect.right - width : rect.left;
      left = clamp(left, 10, window.innerWidth - width - 10);
      let top = rect.bottom + 8;
      if (top + height > window.innerHeight - 10) {
        top = rect.top - height - 8;
      }
      top = clamp(top, 10, Math.max(10, window.innerHeight - height - 10));
      element.style.left = `${Math.round(left)}px`;
      element.style.top = `${Math.round(top)}px`;
    };

    const close = () => closePopover();
    const onOutside = (event) => {
      if (!popoverState) return;
      if (element.contains(event.target) || anchor.contains(event.target)) return;
      closePopover();
    };
    popoverState = { element, close, onOutside };
    window.addEventListener("resize", close);
    window.addEventListener("scroll", close, true);
    document.addEventListener("pointerdown", onOutside, true);
    if (typeof options.onMount === "function") options.onMount(element, close);
    position();
    return { element, close, position };
  }

  function openRangePopover(anchor, { start, end, onApply, markedDates = new Set(), align = "left", allLabel = "全部时间" }) {
    const initial = normalizeRange(start, end);
    const state = {
      start: initial.start,
      end: initial.end,
      ...calendarMonthState(initial.end || initial.start || todayKey()),
    };
    const quickPresets = [
      { label: "今天", days: 0 },
      { label: "近 7 天", days: 6 },
      { label: "近 30 天", days: 29 },
      { label: "本月", month: true },
    ];

    const render = (element) => {
      element.innerHTML = `
        ${calendarHTML(state, { markedDates })}
        <div class="quick-row">
          ${quickPresets.map((preset, index) => `<button type="button" class="quick-chip" data-preset="${index}">${preset.label}</button>`).join("")}
        </div>
        <div class="popover-actions">
          <button type="button" class="text-button" data-clear>清除</button>
          <div class="right">
            <button type="button" class="btn btn-ghost btn-sm" data-cancel>取消</button>
            <button type="button" class="btn btn-primary btn-sm" data-apply>应用</button>
          </div>
        </div>`;
      bind(element);
    };

    const bind = (element) => {
      element.querySelectorAll("[data-cal-prev]").forEach((button) =>
        button.addEventListener("click", () => {
          Object.assign(state, shiftMonth(state, -1));
          render(element);
        })
      );
      element.querySelectorAll("[data-cal-next]").forEach((button) =>
        button.addEventListener("click", () => {
          Object.assign(state, shiftMonth(state, 1));
          render(element);
        })
      );
      element.querySelector("[data-cal-year]")?.addEventListener("change", (event) => {
        state.viewYear = Number(event.target.value);
        render(element);
      });
      element.querySelector("[data-cal-month]")?.addEventListener("change", (event) => {
        state.viewMonth = Number(event.target.value);
        render(element);
      });
      element.querySelectorAll("[data-date]").forEach((button) =>
        button.addEventListener("click", () => {
          const key = button.dataset.date;
          if (!state.start || (state.start && state.end)) {
            state.start = key;
            state.end = null;
          } else if (key < state.start) {
            state.end = state.start;
            state.start = key;
          } else {
            state.end = key;
          }
          const cell = parseDateKey(key);
          if (cell) {
            state.viewYear = cell.getFullYear();
            state.viewMonth = cell.getMonth();
          }
          render(element);
        })
      );
      element.querySelector("[data-cal-clear]")?.addEventListener("click", () => {
        state.start = null;
        state.end = null;
        render(element);
      });
      element.querySelector("[data-clear]")?.addEventListener("click", () => {
        state.start = null;
        state.end = null;
        render(element);
      });
      element.querySelectorAll("[data-preset]").forEach((button) =>
        button.addEventListener("click", () => {
          const preset = quickPresets[Number(button.dataset.preset)];
          const today = todayKey();
          if (preset.month) {
            const date = parseDateKey(today);
            state.start = dateKey(new Date(date.getFullYear(), date.getMonth(), 1));
            state.end = today;
            state.viewYear = date.getFullYear();
            state.viewMonth = date.getMonth();
          } else {
            state.start = addDays(today, -preset.days);
            state.end = today;
            Object.assign(state, calendarMonthState(today));
          }
          render(element);
        })
      );
      element.querySelector("[data-cancel]")?.addEventListener("click", () => closePopover());
      element.querySelector("[data-apply]")?.addEventListener("click", () => {
        if (typeof onApply === "function") onApply(state.start, state.end);
        closePopover();
      });
    };

    return openPopover(anchor, "", {
      align,
      onMount(element) {
        render(element);
      },
    });
  }

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      if (popoverState) {
        closePopover();
        return;
      }
      if (modalStack.length) closeTopModal();
    }
  });

  /* ── 通用渲染片段 ───────────────────────── */
  function timelineEntriesForDate(entries, date) {
    return entries
      .filter((entry) => entry.date === date)
      .sort((a, b) => b.time.localeCompare(a.time) || new Date(b.createdAt) - new Date(a.createdAt));
  }

  function entriesByDate(entries) {
    const map = new Map();
    entries.forEach((entry) => {
      if (!map.has(entry.date)) map.set(entry.date, []);
      map.get(entry.date).push(entry);
    });
    map.forEach((items) => items.sort((a, b) => a.time.localeCompare(b.time) || new Date(a.createdAt) - new Date(b.createdAt)));
    return map;
  }

  function tagCounts(ideas) {
    const map = new Map();
    ideas.forEach((idea) => {
      (idea.tags || []).forEach((tag) => map.set(tag, (map.get(tag) || 0) + 1));
    });
    return [...map.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "zh-CN"));
  }

  SY.utils = {
    pad,
    uid,
    escapeHTML,
    icon,
    debounce,
    clamp,
    countWords,
    dateKey,
    parseDateKey,
    todayKey,
    nowTime,
    addDays,
    addMonths,
    compareKeys,
    daysBetween,
    startOfWeekKey,
    weekdayCN,
    formatMonthDay,
    formatMonthDayShort,
    formatDateVerbose,
    relativeDay,
    toISO,
    localTimeFromISO,
    formatDateTime,
    formatClockTime,
    formatRange,
    formatCompactNumber,
    isToday,
    downloadFile,
    calendarHTML,
    calendarMonthState,
    shiftMonth,
    normalizeRange,
    timelineEntriesForDate,
    entriesByDate,
    tagCounts,
  };

  SY.store = store;
  SY.openModal = openModal;
  SY.closeTopModal = closeTopModal;
  SY.closeAllModals = closeAllModals;
  SY.confirmDialog = confirmDialog;
  SY.toast = toast;
  SY.openPopover = openPopover;
  SY.openRangePopover = openRangePopover;
  SY.closePopover = closePopover;
})();
