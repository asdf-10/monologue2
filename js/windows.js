/* 独白 · 今日窗格（融入正式版） */
(function () {
  "use strict";

  const SY = window.ShiYe;
  const {
    icon,
    escapeHTML,
    todayKey,
    addDays,
    addMonths,
    dateKey,
    parseDateKey,
    weekdayCN,
    formatMonthDay,
    countWords,
    startOfWeekKey,
  } = SY.utils;
  const store = SY.store;

  function weekdayEN(key) {
    const date = parseDateKey(key);
    if (!date) return "";
    return ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"][date.getDay()];
  }

  function formatMonthDayDot(key) {
    const date = parseDateKey(key);
    if (!date) return "";
    return `${String(date.getMonth() + 1).padStart(2, "0")}.${String(date.getDate()).padStart(2, "0")}`;
  }

  function monthMatrix(year, month) {
    const first = new Date(year, month, 1);
    const weekday = first.getDay() || 7;
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const weekCount = Math.ceil((weekday - 1 + daysInMonth) / 7);
    const start = new Date(year, month, 1 - (weekday - 1));
    return Array.from({ length: weekCount * 7 }, (_, index) => {
      const date = new Date(start.getFullYear(), start.getMonth(), start.getDate() + index);
      return { key: dateKey(date), date, outside: date.getMonth() !== month };
    });
  }
  const winState = {
    mode: "month",
    cursor: todayKey(),
  };

  const ART_DEFS = `<svg class="svg-defs" aria-hidden="true"><defs><filter id="roughInk" x="-20%" y="-20%" width="140%" height="140%"><feTurbulence type="fractalNoise" baseFrequency="0.045" numOctaves="2" seed="7" result="noise"/><feDisplacementMap in="SourceGraphic" in2="noise" scale="1.6" xChannelSelector="R" yChannelSelector="G"/></filter></defs></svg>`;

  function entriesForDate(date) {
    return store
      .entries()
      .filter((entry) => entry.date === date)
      .sort((a, b) => a.time.localeCompare(b.time) || new Date(a.createdAt) - new Date(b.createdAt));
  }

  function paneRecordFor(date) {
    return store.getPane(date);
  }

  function hasWindow(date) {
    return Boolean(paneRecordFor(date) && entriesForDate(date).length);
  }

  function monthTitle(key) {
    const date = parseDateKey(key) || new Date();
    return `${date.getFullYear()}年${date.getMonth() + 1}月`;
  }

  function monthTitleEN(key) {
    const date = parseDateKey(key) || new Date();
    const months = ["JANUARY", "FEBRUARY", "MARCH", "APRIL", "MAY", "JUNE", "JULY", "AUGUST", "SEPTEMBER", "OCTOBER", "NOVEMBER", "DECEMBER"];
    return `${months[date.getMonth()]} ${date.getFullYear()}`;
  }

  function weekTitle(key) {
    const start = startOfWeekKey(key);
    const end = addDays(start, 6);
    const s = parseDateKey(start);
    const e = parseDateKey(end);
    if (s.getFullYear() === e.getFullYear()) return `${s.getMonth() + 1}月${s.getDate()}日 — ${e.getMonth() + 1}月${e.getDate()}日`;
    return `${formatMonthDay(start, true)} — ${formatMonthDay(end, true)}`;
  }

  function weekTitleEN(key) {
    const date = parseDateKey(startOfWeekKey(key)) || new Date();
    const first = new Date(date.getFullYear(), 0, 1);
    const week = Math.ceil(((date - first) / 86400000 + first.getDay() + 1) / 7);
    return `WEEK ${String(week).padStart(2, "0")} · ${date.getFullYear()}`;
  }

  function pageHTML(inner) {
    return `<div class="win-app">${ART_DEFS}<div class="proto-page">${inner}</div></div>`;
  }

  function countWindowsInMonth(cursor) {
    const date = parseDateKey(cursor) || new Date();
    return Object.keys(store.panes()).filter((key) => {
      const d = parseDateKey(key);
      return d && d.getFullYear() === date.getFullYear() && d.getMonth() === date.getMonth() && hasWindow(key);
    }).length;
  }

  function countWindowsInWeek(cursor) {
    const start = startOfWeekKey(cursor);
    let count = 0;
    for (let i = 0; i < 7; i += 1) if (hasWindow(addDays(start, i))) count += 1;
    return count;
  }

  function calendarHeader() {
    return `<section class="calendar-hero">
      <div class="calendar-hero-copy">
        <div class="calendar-kicker"><span class="dash"></span>A DAY IN A WINDOW</div>
        <h1 class="calendar-title">今日<em class="brush">窗格</em></h1>
        <p class="calendar-subtitle">把一天写进一扇小窗。输入图案关键词、艺术字，或一句今天最想记住的话，把当天的日记收进一个手账窗格。</p>
      </div>
      <div class="calendar-actions">
        <div class="view-tabs" role="tablist" aria-label="浏览方式">
          <button type="button" class="${winState.mode === "month" ? "is-active" : ""}" data-win-view="month" role="tab" aria-selected="${winState.mode === "month"}">月</button>
          <button type="button" class="${winState.mode === "week" ? "is-active" : ""}" data-win-view="week" role="tab" aria-selected="${winState.mode === "week"}">周</button>
        </div>
        <label class="win-date-jump">
          ${icon("calendar")}<span>${formatMonthDay(winState.cursor, false)}</span>
          <input type="date" value="${winState.cursor}" data-win-date-picker aria-label="选择要浏览的日期">
        </label>
        <div class="calendar-nav">
          <button type="button" class="round-btn" data-win-prev aria-label="上一个${winState.mode === "month" ? "月" : "周"}">${icon("chevron-left", "icon-sm")}</button>
          <button type="button" class="round-btn" data-win-next aria-label="下一个${winState.mode === "month" ? "月" : "周"}">${icon("chevron-right", "icon-sm")}</button>
        </div>
        <button type="button" class="ghost-btn" data-win-today>回到今天</button>
        <button type="button" class="primary-btn" data-win-write-today>${icon("pen")}写今天的日记</button>
      </div>
    </section>`;
  }

  function monthView(cursor) {
    const date = parseDateKey(cursor) || new Date();
    const cells = monthMatrix(date.getFullYear(), date.getMonth());
    const weekdays = [
      ["一", "MON"],
      ["二", "TUE"],
      ["三", "WED"],
      ["四", "THU"],
      ["五", "FRI"],
      ["六", "SAT"],
      ["日", "SUN"],
    ];
    return `<div class="month-scroll">
      <section class="month-frame" aria-label="${monthTitle(cursor)}">
        <div class="month-weekdays">
          ${weekdays.map(([cn, en], index) => `<div class="weekday${index > 4 ? " is-weekend" : ""}">${cn}<small>${en}</small></div>`).join("")}
        </div>
        <div class="month-grid">
          ${cells
            .map((cell) => {
              const paneRecord = paneRecordFor(cell.key);
              const filled = !cell.outside && paneRecord && entriesForDate(cell.key).length;
              const day = parseDateKey(cell.key).getDay();
              return `<button type="button" class="day-cell${cell.outside ? " is-outside" : ""}${day === 0 || day === 6 ? " is-weekend" : ""}${cell.key === todayKey() ? " is-today" : ""}${filled ? " has-pane" : ""}" data-win-day="${cell.key}" aria-label="${formatMonthDay(cell.key, true)}${filled ? "，有今日窗格" : "，只有日期"}">
                <span class="cell-head"><span class="cell-number">${String(parseDateKey(cell.key).getDate()).padStart(2, "0")}</span></span>
                ${filled ? window.PaneArt.renderPane(paneRecord.pane, { variant: "mini", date: cell.key }) : '<span class="cell-blank-hint">＋ 写下这一天</span>'}
              </button>`;
            })
            .join("")}
        </div>
      </section>
    </div>`;
  }

  function weekView(cursor) {
    const start = startOfWeekKey(cursor);
    const days = Array.from({ length: 7 }, (_, i) => addDays(start, i));
    return `<div class="week-scroll">
      <section class="week-frame" aria-label="${weekTitle(cursor)}">
        <div class="week-grid">
          ${days
            .map((key) => {
              const paneRecord = paneRecordFor(key);
              const filled = paneRecord && entriesForDate(key).length;
              const day = parseDateKey(key).getDay();
              return `<button type="button" class="week-day${day === 0 || day === 6 ? " is-weekend" : ""}${key === todayKey() ? " is-today" : ""}${filled ? " has-pane" : ""}" data-win-day="${key}" aria-label="${formatMonthDay(key, true)}${filled ? "，有今日窗格" : "，只有日期"}">
                <span class="week-day-head"><span class="week-day-date">${formatMonthDayDot(key)}</span><span class="week-day-name">${weekdayEN(key)}</span></span>
                ${filled ? window.PaneArt.renderPane(paneRecord.pane, { variant: "week", date: key }) : '<span class="week-blank"><span>＋ 写下这一天</span></span>'}
              </button>`;
            })
            .join("")}
        </div>
      </section>
    </div>`;
  }

  function renderCalendar() {
    const cursor = winState.cursor;
    const title = winState.mode === "month" ? monthTitle(cursor) : weekTitle(cursor);
    const sub = winState.mode === "month" ? monthTitleEN(cursor) : weekTitleEN(cursor);
    const count = winState.mode === "month" ? countWindowsInMonth(cursor) : countWindowsInWeek(cursor);
    const html = pageHTML(`${calendarHeader()}
      <div class="period-heading">
        <h2>${title}</h2>
        <span class="period-sub">${sub}</span>
        <span class="period-count">已收进 <strong>${count}</strong> 扇窗</span>
      </div>
      ${winState.mode === "month" ? monthView(cursor) : weekView(cursor)}
      <div class="calendar-legend">
        <span class="legend-item"><i class="legend-dot is-filled"></i>日记和窗格都有</span>
        <span class="legend-item"><i class="legend-dot"></i>只显示日期</span>
        <span>点击任意一天，进入当天的日记与窗格</span>
      </div>
      <p class="win-calendar-note">窗格数据与日记一起保存在本机。一天只有在「写了日记」并且「生成了窗格」时，才会出现在这里。</p>
    </div>`);
    return {
      html,
      mount(view) {
        const root = view.querySelector(".win-app");
        root.querySelectorAll("[data-win-view]").forEach((button) => {
          button.addEventListener("click", () => {
            if (winState.mode === button.dataset.winView) return;
            winState.mode = button.dataset.winView;
            SY.renderRoute({ preserveScroll: true });
          });
        });
        root.querySelector("[data-win-prev]")?.addEventListener("click", () => {
          winState.cursor = winState.mode === "month" ? addMonths(winState.cursor, -1) : addDays(winState.cursor, -7);
          SY.renderRoute({ preserveScroll: true });
        });
        root.querySelector("[data-win-next]")?.addEventListener("click", () => {
          winState.cursor = winState.mode === "month" ? addMonths(winState.cursor, 1) : addDays(winState.cursor, 7);
          SY.renderRoute({ preserveScroll: true });
        });
        root.querySelector("[data-win-today]")?.addEventListener("click", () => {
          winState.cursor = todayKey();
          SY.renderRoute({ preserveScroll: true });
        });
        root.querySelector("[data-win-date-picker]")?.addEventListener("change", (event) => {
          const value = event.target.value;
          const parsed = value ? parseDateKey(value) : null;
          if (!parsed || dateKey(parsed) !== value) return;
          winState.cursor = value;
          SY.renderRoute({ preserveScroll: true });
        });
        root.querySelector("[data-win-write-today]")?.addEventListener("click", () => {
          try {
            window.sessionStorage.setItem("duibai.open-date", todayKey());
          } catch (error) {
            /* noop */
          }
          window.location.hash = "#/diary/live";
        });
        root.querySelectorAll("[data-win-day]").forEach((button) => {
          button.addEventListener("click", () => {
            window.location.hash = `#/windows/day/${button.dataset.winDay}`;
          });
        });
      },
    };
  }

  function dayHTML(date) {
    const entries = entriesForDate(date);
    const paneRecord = paneRecordFor(date);
    const input = paneRecord?.input || { mode: "keywords", patterns: [], words: [], sentence: "" };
    const mode = input.mode || "keywords";
    const isToday = date === todayKey();
    const totalWords = entries.reduce((sum, entry) => sum + countWords(entry.content), 0);
    const prev = addDays(date, -1);
    const next = addDays(date, 1);
    const patterns = (input.patterns || []).join("、");
    const words = (input.words || []).join("、");
    const sentence = input.sentence || "";
    const diaryMarkup = entries.length
      ? `<div class="win-diary-list">${entries
          .map(
            (entry) => `<article class="win-entry"><span class="win-entry-time">${entry.time}</span><div class="win-entry-body">${escapeHTML(entry.content)}</div></article>`
          )
          .join("")}</div>`
      : `<div class="win-entry-empty">
          <strong>这一天还没有日记</strong>
          <p>先写下几句今天的事，窗格才会出现在月历里。</p>
          <button type="button" class="ghost-btn" data-win-open-live>${icon("pen")}去写这一天</button>
        </div>`;

    return pageHTML(`<div class="day-page">
      <div class="day-topline">
        <a class="back-link" href="#/windows">${icon("chevron-left", "icon-sm")}回到${winState.mode === "month" ? "月历" : "周历"}</a>
        ${isToday ? '<span class="day-today-tag">今天</span>' : ""}
        <div class="day-mini-nav">
          <a class="round-btn" href="#/windows/day/${prev}" aria-label="前一天">${icon("chevron-left", "icon-sm")}</a>
          <a class="round-btn" href="#/windows/day/${next}" aria-label="后一天">${icon("chevron-right", "icon-sm")}</a>
        </div>
      </div>
      <header class="day-heading">
        <div>
          <div class="calendar-kicker">${monthTitleEN(date)} · ${weekdayEN(date)}</div>
          <h1>${formatMonthDay(date)}<small>${weekdayCN(date)} · ${parseDateKey(date).getFullYear()}</small></h1>
        </div>
        <div class="day-heading-actions">
          <button type="button" class="ghost-btn" data-win-open-live>${icon("pen")}去写 / 修改日记</button>
        </div>
      </header>
      <div class="day-spread">
        <section class="diary-sheet">
          <div class="diary-sheet-head">
            <h2>${icon("pen")}这一天的日记</h2>
            <span class="diary-status${entries.length ? " is-saved" : ""}">${entries.length ? `${entries.length} 条记录` : "还没有记录"}</span>
          </div>
          ${diaryMarkup}
          <div class="win-diary-foot">
            <span>${totalWords} 字 · ${entries.length} 条记录</span>
            ${entries.length ? '<button type="button" class="text-button" data-win-open-live>继续写这一天</button>' : ""}
          </div>
        </section>
        <section class="pane-sheet" id="win-pane-sheet">
          ${paneRecord ? window.PaneArt.renderPane(paneRecord.pane, { variant: "large", date }) : paneEmptyMarkup()}
        </section>
      </div>
      <section class="generator" id="win-generator">
        <div class="generator-head">
          <div>
            <h2>做一扇今日窗格</h2>
            <p>输入图案关键词和艺术字；也可以直接写一句话，让本地图案库组合出当天的窗格。</p>
          </div>
          <div class="gen-tabs" role="tablist" aria-label="生成方式">
            <button type="button" class="${mode === "keywords" ? "is-active" : ""}" data-win-gen-mode="keywords" role="tab" aria-selected="${mode === "keywords"}">关键词生成</button>
            <button type="button" class="${mode === "sentence" ? "is-active" : ""}" data-win-gen-mode="sentence" role="tab" aria-selected="${mode === "sentence"}">一句话生成</button>
          </div>
        </div>
        <div class="gen-panel${mode === "keywords" ? "" : " hidden"}" id="win-gen-keywords">
          <div class="gen-grid">
            <div class="gen-field">
              <label for="win-pattern-input">生成图案 <small>用顿号或逗号分隔</small></label>
              <input class="gen-input" id="win-pattern-input" type="text" value="${escapeHTML(patterns)}" placeholder="热奶茶、棒棒糖" maxlength="60">
              <div class="gen-quick">
                <button type="button" data-win-pattern="热奶茶、棒棒糖">热奶茶 + 棒棒糖</button>
                <button type="button" data-win-pattern="落叶、猫">落叶 + 猫</button>
                <button type="button" data-win-pattern="太阳、书">太阳 + 书</button>
              </div>
            </div>
            <div class="gen-field">
              <label for="win-words-input">生成艺术字 <small>最多两个词</small></label>
              <input class="gen-input" id="win-words-input" type="text" value="${escapeHTML(words)}" placeholder="开心、秋" maxlength="40">
              <div class="gen-quick">
                <button type="button" data-win-words="开心、甜">开心 + 甜</button>
                <button type="button" data-win-words="秋">秋</button>
                <button type="button" data-win-words="慢慢">慢慢</button>
              </div>
            </div>
          </div>
        </div>
        <div class="gen-panel${mode === "sentence" ? "" : " hidden"}" id="win-gen-sentence">
          <label class="gen-sentence-label" for="win-sentence-input">输入今天的一句话 <small>会尝试识别场景和情绪</small></label>
          <textarea class="gen-sentence" id="win-sentence-input" maxlength="180" placeholder="今天考完试了，解放！">${escapeHTML(sentence)}</textarea>
          <div class="gen-quick">
            <button type="button" data-win-sentence="今天考完试了，解放！">考完试，解放</button>
            <button type="button" data-win-sentence="雨停了，想出去走走">雨停了，想出去走走</button>
            <button type="button" data-win-sentence="喝到一杯很甜的热奶茶">很甜的热奶茶</button>
          </div>
        </div>
        <div class="gen-feedback" id="win-gen-feedback" aria-live="polite">${feedbackMarkup(paneRecord?.pane)}</div>
        <div class="gen-actions">
          <button type="button" class="primary-btn" id="win-generate">${icon("spark")}生成今日窗格</button>
          <button type="button" class="ghost-btn${paneRecord ? "" : " hidden"}" id="win-shuffle">${icon("shuffle")}换一种组合</button>
          <span class="gen-note">生成后自动保存到 <strong>${formatMonthDay(date)}</strong>。一天要同时有日记和窗格，才会出现在月历里。</span>
        </div>
      </section>
    </div>`);
  }

  function paneEmptyMarkup() {
    return `<div class="pane-empty">
      <svg class="empty-sun" viewBox="0 0 100 100" aria-hidden="true"><g filter="url(#roughInk)" stroke="currentColor" fill="none" stroke-width="2" stroke-linecap="round"><circle cx="50" cy="49" r="17"/><path d="M50 16v10M50 72v10M17 49h10M73 49h10M26 25l7 7M67 66l7 7M74 25l-7 7M33 66l-7 7"/></g></svg>
      <h3>这一天的窗格还空着</h3>
      <p>在下方输入关键词或一句话，生成当天的手账窗格。</p>
      <a class="ghost-btn" href="#/windows">先去看月历</a>
    </div>`;
  }

  function feedbackMarkup(pane) {
    if (!pane) return "还没有生成窗格。试着输入「热奶茶、棒棒糖」和「开心、秋」。";
    const tags = (pane.patternLabels || []).map((label) => `<span class="tag">${escapeHTML(label)}</span>`).join("");
    return `${tags}<span>风格：${window.PaneArt.styleNames[pane.style] || pane.style}</span><span>·</span><span>配色：${window.PaneArt.palettes[pane.palette]?.name || ""}</span>`;
  }

  function renderDay(date) {
    winState.cursor = date;
    return {
      html: dayHTML(date),
      mount(view) {
        const root = view.querySelector(".win-app");
        const paneSheet = root.querySelector("#win-pane-sheet");
        const feedback = root.querySelector("#win-gen-feedback");
        const shuffle = root.querySelector("#win-shuffle");
        const currentRecord = () => paneRecordFor(date);
        let mode = currentRecord()?.input?.mode || "keywords";

        root.querySelectorAll("[data-win-open-live]").forEach((button) => {
          button.addEventListener("click", () => {
            try {
              window.sessionStorage.setItem("duibai.open-date", date);
            } catch (error) {
              /* noop */
            }
            window.location.hash = "#/diary/live";
          });
        });

        root.querySelectorAll("[data-win-gen-mode]").forEach((button) => {
          button.addEventListener("click", () => {
            mode = button.dataset.winGenMode;
            root.querySelectorAll("[data-win-gen-mode]").forEach((item) => {
              const active = item === button;
              item.classList.toggle("is-active", active);
              item.setAttribute("aria-selected", String(active));
            });
            root.querySelector("#win-gen-keywords").classList.toggle("hidden", mode !== "keywords");
            root.querySelector("#win-gen-sentence").classList.toggle("hidden", mode !== "sentence");
          });
        });

        root.querySelectorAll("[data-win-pattern]").forEach((button) => {
          button.addEventListener("click", () => {
            const input = root.querySelector("#win-pattern-input");
            input.value = button.dataset.winPattern;
            input.focus();
          });
        });
        root.querySelectorAll("[data-win-words]").forEach((button) => {
          button.addEventListener("click", () => {
            const input = root.querySelector("#win-words-input");
            input.value = button.dataset.winWords;
            input.focus();
          });
        });
        root.querySelectorAll("[data-win-sentence]").forEach((button) => {
          button.addEventListener("click", () => {
            const input = root.querySelector("#win-sentence-input");
            input.value = button.dataset.winSentence;
            input.focus();
          });
        });

        function readInput() {
          if (mode === "sentence") {
            const sentence = root.querySelector("#win-sentence-input").value.trim();
            if (sentence.length < 2) {
              SY.toast("写一句完整一点的话再生成", "error");
              return null;
            }
            return { mode: "sentence", patterns: [], words: [], sentence };
          }
          const patterns = window.PaneArt.splitKeywords(root.querySelector("#win-pattern-input").value);
          const words = window.PaneArt.splitKeywords(root.querySelector("#win-words-input").value).slice(0, 2);
          if (!patterns.length && !words.length) {
            SY.toast("先写一个图案关键词或艺术字", "error");
            return null;
          }
          return { mode: "keywords", patterns, words, sentence: "" };
        }

        function apply(input, seed) {
          const pane = window.PaneArt.generatePane(input, seed);
          store.savePane(date, { date, input, pane });
          paneSheet.innerHTML = window.PaneArt.renderPane(pane, { variant: "large", date });
          const paneElement = paneSheet.querySelector(".pane");
          if (paneElement) {
            paneElement.animate(
              [
                { opacity: 0, transform: "rotate(-0.35deg) translateY(8px)" },
                { opacity: 1, transform: "rotate(-0.35deg) translateY(0)" },
              ],
              { duration: 400, easing: "cubic-bezier(.22,.68,0,1)" }
            );
          }
          feedback.innerHTML = feedbackMarkup(pane);
          if (shuffle) shuffle.classList.remove("hidden");
          SY.toast(`今日窗格已收好 · ${window.PaneArt.styleNames[pane.style] || ""}`);
          if (window.innerWidth < 900) {
            window.setTimeout(() => paneSheet.scrollIntoView({ behavior: "smooth", block: "center" }), 60);
          }
        }

        root.querySelector("#win-generate")?.addEventListener("click", () => {
          const input = readInput();
          if (!input) return;
          apply(input, 200 + (Date.now() % 9000));
        });
        shuffle?.addEventListener("click", () => {
          const input = readInput();
          if (!input) return;
          apply(input, (currentRecord()?.pane?.seed || 100) + 7);
        });
      },
    };
  }

  function liveWindowCardHTML(date) {
    const record = paneRecordFor(date);
    const pane = record?.pane;
    const isToday = date === todayKey();
    const title = isToday ? "今日窗格" : "这一天的窗格";
    const paneMarkup = pane
      ? `<div class="win-app">${window.PaneArt.renderPane(pane, { variant: "week", date })}</div>`
      : `<div class="live-window-empty">${icon("window")}<span>还没有窗格</span></div>`;
    const meta = pane
      ? `<div class="live-window-meta">${(pane.patternLabels || []).map((label) => `<span class="tag">${escapeHTML(label)}</span>`).join("")}<span class="tag">${escapeHTML(window.PaneArt.styleNames[pane.style] || "手账")}</span></div>`
      : "";
    return `<section class="live-window-panel" id="live-window-panel">
      <div class="live-window-head">
        <div>
          <div class="live-window-kicker">${icon("window")}${title}</div>
          <h2>${pane ? "这一页，已经有了一扇小窗" : "把这一天，收进一扇小窗"}</h2>
        </div>
        <a class="live-window-link" href="#/windows/day/${date}">在月历里看 →</a>
      </div>
      <div class="live-window-content">
        <div class="live-window-preview">${paneMarkup}</div>
        <div class="live-window-copy">
          <h3>${pane ? "图案、艺术字和这一天的日记在一起" : "关键词、一句话，都可以变成窗格"}</h3>
          <p>${pane ? "窗格已自动保存。你可以继续修改，直到它刚好是今天的样子。" : "输入「热奶茶、棒棒糖」和「开心、秋」，或直接写一句今天最想记住的话。"}</p>
          ${meta}
          <div class="live-window-actions">
            <button type="button" class="primary-btn" data-live-window-open>${icon(pane ? "edit" : "spark")}${pane ? "修改窗格" : "制作窗格"}</button>
            <a class="ghost-btn" href="#/windows/day/${date}">查看大图</a>
          </div>
        </div>
      </div>
    </section>`;
  }

  function openWindowGenerator(date, onSaved) {
    const existing = paneRecordFor(date);
    const input = existing?.input || { mode: "keywords", patterns: [], words: [], sentence: "" };
    let mode = input.mode || "keywords";
    let saved = false;
    let didSave = false;
    let currentPane = existing?.pane || null;
    const modal = SY.openModal({
      className: "live-window-modal",
      labelledBy: "live-window-modal-title",
      onClose() {
        if (didSave && typeof onSaved === "function") onSaved(store.getPane(date)?.pane || null);
      },
      html: `
        <div class="modal-head">
          <div>
            <div class="modal-kicker">A WINDOW FOR THIS DAY</div>
            <h2 class="modal-title" id="live-window-modal-title">做一扇今日窗格</h2>
            <p class="modal-sub">${formatMonthDay(date, true)} · ${weekdayCN(date)}　生成后会保存到这一天的日记里。</p>
          </div>
          <button type="button" class="modal-close" data-modal-close aria-label="关闭">${icon("x")}</button>
        </div>
        <div class="win-app live-window-generator">
          <div class="live-window-generator-grid">
            <div>
              <div class="gen-tabs" role="tablist" aria-label="生成方式">
                <button type="button" class="${mode === "keywords" ? "is-active" : ""}" data-modal-mode="keywords" role="tab" aria-selected="${mode === "keywords"}">关键词生成</button>
                <button type="button" class="${mode === "sentence" ? "is-active" : ""}" data-modal-mode="sentence" role="tab" aria-selected="${mode === "sentence"}">一句话生成</button>
              </div>
              <div class="gen-panel${mode === "keywords" ? "" : " hidden"}" id="modal-gen-keywords">
                <div class="gen-grid">
                  <div class="gen-field">
                    <label for="modal-pattern-input">生成图案 <small>用顿号或逗号分隔</small></label>
                    <input class="gen-input" id="modal-pattern-input" type="text" value="${escapeHTML((input.patterns || []).join("、"))}" placeholder="热奶茶、棒棒糖" maxlength="60">
                    <div class="gen-quick">
                      <button type="button" data-modal-pattern="热奶茶、棒棒糖">热奶茶 + 棒棒糖</button>
                      <button type="button" data-modal-pattern="落叶、猫">落叶 + 猫</button>
                      <button type="button" data-modal-pattern="太阳、书">太阳 + 书</button>
                    </div>
                  </div>
                  <div class="gen-field">
                    <label for="modal-words-input">生成艺术字 <small>最多两个词</small></label>
                    <input class="gen-input" id="modal-words-input" type="text" value="${escapeHTML((input.words || []).join("、"))}" placeholder="开心、秋" maxlength="40">
                    <div class="gen-quick">
                      <button type="button" data-modal-words="开心、甜">开心 + 甜</button>
                      <button type="button" data-modal-words="秋">秋</button>
                      <button type="button" data-modal-words="慢慢">慢慢</button>
                    </div>
                  </div>
                </div>
              </div>
              <div class="gen-panel${mode === "sentence" ? "" : " hidden"}" id="modal-gen-sentence">
                <label class="gen-sentence-label" for="modal-sentence-input">输入今天的一句话 <small>会尝试识别场景和情绪</small></label>
                <textarea class="gen-sentence" id="modal-sentence-input" maxlength="180" placeholder="今天考完试了，解放！">${escapeHTML(input.sentence || "")}</textarea>
                <div class="gen-quick">
                  <button type="button" data-modal-sentence="今天考完试了，解放！">考完试，解放</button>
                  <button type="button" data-modal-sentence="雨停了，想出去走走">雨停了，想出去走走</button>
                  <button type="button" data-modal-sentence="喝到一杯很甜的热奶茶">很甜的热奶茶</button>
                </div>
              </div>
              <div class="gen-feedback" id="modal-feedback" aria-live="polite">${feedbackMarkup(currentPane)}</div>
            </div>
            <div class="live-window-preview-box" id="modal-window-preview">
              ${currentPane ? `<div class="win-app">${window.PaneArt.renderPane(currentPane, { variant: "week", date })}</div>` : `<div class="live-window-preview-empty">${icon("window")}<span>生成后在这里预览</span></div>`}
            </div>
          </div>
        </div>
        <div class="modal-foot">
          <div class="left-actions">
            <button type="button" class="btn btn-ghost btn-sm${currentPane ? "" : " is-hidden"}" data-modal-shuffle>${icon("shuffle")}换一种组合</button>
          </div>
          <div class="right-actions">
            <button type="button" class="btn btn-ghost" data-modal-close>关闭</button>
            <button type="button" class="btn btn-clay" data-modal-save>${icon("spark")}生成并保存</button>
          </div>
        </div>`,
      onMount(panel, close) {
        const preview = panel.querySelector("#modal-window-preview");
        const previewTarget = panel.querySelector("#modal-feedback");
        const shuffle = panel.querySelector("[data-modal-shuffle]");
        const saveButton = panel.querySelector("[data-modal-save]");

        const renderPreview = (pane) => {
          if (!pane) {
            preview.innerHTML = `<div class="live-window-preview-empty">${icon("window")}<span>生成后在这里预览</span></div>`;
            return;
          }
          preview.innerHTML = `<div class="win-app">${window.PaneArt.renderPane(pane, { variant: "week", date })}</div>`;
        };

        const read = () => {
          if (mode === "sentence") {
            const sentence = panel.querySelector("#modal-sentence-input").value.trim();
            if (sentence.length < 2) {
              SY.toast("写一句完整一点的话再生成", "error");
              return null;
            }
            return { mode: "sentence", patterns: [], words: [], sentence };
          }
          const patterns = window.PaneArt.splitKeywords(panel.querySelector("#modal-pattern-input").value);
          const words = window.PaneArt.splitKeywords(panel.querySelector("#modal-words-input").value).slice(0, 2);
          if (!patterns.length && !words.length) {
            SY.toast("先写一个图案关键词或艺术字", "error");
            return null;
          }
          return { mode: "keywords", patterns, words, sentence: "" };
        };

        const generate = (seed) => {
          const nextInput = read();
          if (!nextInput) return false;
          const pane = window.PaneArt.generatePane(nextInput, seed);
          store.savePane(date, { date, input: nextInput, pane });
          currentPane = pane;
          saved = true;
          didSave = true;
          renderPreview(pane);
          previewTarget.innerHTML = feedbackMarkup(pane);
          if (shuffle) shuffle.classList.remove("is-hidden");
          saveButton.innerHTML = `${icon("check")}完成`;
          SY.toast(`今日窗格已保存 · ${window.PaneArt.styleNames[pane.style] || ""}`);
          return true;
        };

        panel.querySelectorAll("[data-modal-mode]").forEach((button) => {
          button.addEventListener("click", () => {
            mode = button.dataset.modalMode;
            panel.querySelectorAll("[data-modal-mode]").forEach((item) => {
              const active = item === button;
              item.classList.toggle("is-active", active);
              item.setAttribute("aria-selected", String(active));
            });
            panel.querySelector("#modal-gen-keywords").classList.toggle("hidden", mode !== "keywords");
            panel.querySelector("#modal-gen-sentence").classList.toggle("hidden", mode !== "sentence");
          });
        });
        panel.querySelectorAll("[data-modal-pattern]").forEach((button) => {
          button.addEventListener("click", () => {
            const inputElement = panel.querySelector("#modal-pattern-input");
            inputElement.value = button.dataset.modalPattern;
            inputElement.dispatchEvent(new Event("input", { bubbles: true }));
            inputElement.focus();
          });
        });
        panel.querySelectorAll("[data-modal-words]").forEach((button) => {
          button.addEventListener("click", () => {
            const inputElement = panel.querySelector("#modal-words-input");
            inputElement.value = button.dataset.modalWords;
            inputElement.dispatchEvent(new Event("input", { bubbles: true }));
            inputElement.focus();
          });
        });
        panel.querySelectorAll("[data-modal-sentence]").forEach((button) => {
          button.addEventListener("click", () => {
            const inputElement = panel.querySelector("#modal-sentence-input");
            inputElement.value = button.dataset.modalSentence;
            inputElement.dispatchEvent(new Event("input", { bubbles: true }));
            inputElement.focus();
          });
        });
        panel.querySelectorAll("input, textarea").forEach((element) => {
          element.addEventListener("input", () => {
            if (!saved) return;
            saved = false;
            saveButton.innerHTML = `${icon("spark")}生成并保存`;
          });
        });
        shuffle?.addEventListener("click", () => {
          if (!currentPane) return;
          generate((currentPane.seed || 100) + 7);
        });
        saveButton.addEventListener("click", () => {
          if (saved) {
            close();
            return;
          }
          generate(200 + (Date.now() % 9000));
        });
      },
    });
    return modal;
  }

  SY.liveWindow = {
    cardHTML: liveWindowCardHTML,
    openGenerator: openWindowGenerator,
  };

  function renderWindows(context = {}) {
    const candidate = context.date && /^\d{4}-\d{2}-\d{2}$/.test(context.date) ? context.date : null;
    const parsed = candidate ? parseDateKey(candidate) : null;
    const date = parsed && dateKey(parsed) === candidate ? candidate : null;
    if (date) return renderDay(date);
    return renderCalendar();
  }

  SY.pages = SY.pages || {};
  SY.pages.windows = renderWindows;
})();
