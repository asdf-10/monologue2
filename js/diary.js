/* 独白 · 日记 */
(function () {
  "use strict";

  const SY = window.ShiYe;
  const {
    icon,
    escapeHTML,
    todayKey,
    nowTime,
    addDays,
    parseDateKey,
    dateKey,
    weekdayCN,
    formatMonthDay,
    formatMonthDayShort,
    formatDateVerbose,
    formatDateTime,
    formatClockTime,
    formatRange,
    countWords,
    timelineEntriesForDate,
    entriesByDate,
    calendarHTML,
    calendarMonthState,
    shiftMonth,
    pad,
    relativeDay,
    formatCompactNumber,
    uid,
  } = SY.utils;

  const DRAFT_KEY = "duibai.drafts.v1";
  const LEGACY_DRAFT_KEY = "shiye.drafts.v1";
  const liveState = {
    date: todayKey(),
    editingId: null,
  };
  const archiveState = {
    mode: "date",
    start: addDays(todayKey(), -29),
    end: todayKey(),
    yearStart: null,
    yearEnd: null,
    query: "",
    viewYear: null,
    viewMonth: null,
    initialized: false,
  };
  const statsState = {
    view: "week",
    calendarMonth: todayKey().slice(0, 7) + "-01",
  };

  function diarySubnav(active) {
    return `
      <nav class="subnav" aria-label="日记导航">
        <a class="subnav-link${active === "live" ? " is-active" : ""}" href="#/diary/live"${active === "live" ? ' aria-current="page"' : ""}>${icon("clock")}实时记录</a>
        <a class="subnav-link${active === "archive" ? " is-active" : ""}" href="#/diary/archive"${active === "archive" ? ' aria-current="page"' : ""}>${icon("layers")}日记概览</a>
        <a class="subnav-link${active === "stats" ? " is-active" : ""}" href="#/diary/stats"${active === "stats" ? ' aria-current="page"' : ""}>${icon("chart")}数据统计</a>
      </nav>`;
  }

  /* ── 草稿 ───────────────────────────────── */
  function readDrafts() {
    try {
      const current = window.localStorage.getItem(DRAFT_KEY);
      if (current) return JSON.parse(current) || {};
      const legacy = window.localStorage.getItem(LEGACY_DRAFT_KEY);
      if (!legacy) return {};
      window.localStorage.setItem(DRAFT_KEY, legacy);
      return JSON.parse(legacy) || {};
    } catch (error) {
      return {};
    }
  }

  function getDraft(date) {
    const drafts = readDrafts();
    return drafts[date] || null;
  }

  function saveDraft(date, content, time) {
    try {
      const drafts = readDrafts();
      if (!content.trim()) {
        delete drafts[date];
      } else {
        drafts[date] = { content, time, savedAt: new Date().toISOString() };
      }
      window.localStorage.setItem(DRAFT_KEY, JSON.stringify(drafts));
      return true;
    } catch (error) {
      return false;
    }
  }

  function clearDraft(date) {
    try {
      const drafts = readDrafts();
      delete drafts[date];
      window.localStorage.setItem(DRAFT_KEY, JSON.stringify(drafts));
    } catch (error) {
      /* noop */
    }
  }

  /* ── 实时记录 ───────────────────────────── */
  function liveHeader(date) {
    const dayEntries = timelineEntriesForDate(SY.store.entries(), date);
    const words = dayEntries.reduce((sum, entry) => sum + countWords(entry.content), 0);
    const rel = relativeDay(date);
    const isCurrent = date === todayKey();
    return `
      <div class="page-head diary-head">
        <div class="page-head-copy">
          <div class="eyebrow">DIARY · LIVE</div>
          <div class="date-title">
            <h1 class="page-title">${formatMonthDay(date, false)}</h1>
            <span class="weekday">${weekdayCN(date)}${rel ? " · " + rel : ""}</span>
          </div>
          <div class="date-summary">
            <span>${isCurrent ? "今天" : "这一天"}已经留下 <strong>${dayEntries.length}</strong> 条记录</span>
            <span class="sep"></span>
            <span>共 ${words.toLocaleString("zh-CN")} 字</span>
          </div>
        </div>
        <div class="page-head-actions">
          <a class="btn btn-ghost btn-sm" href="#/windows/day/${date}">${icon("window")}查看窗格</a>
          <div class="date-nav" aria-label="切换日期">
            <button type="button" class="icon-btn" data-day-prev aria-label="前一天">${icon("chevron-left")}</button>
            <label class="today-btn" style="position:relative;display:inline-flex;align-items:center;gap:5px;overflow:hidden">
              ${icon("calendar")}<span>${formatMonthDay(date, false)}</span>
              <input type="date" data-day-picker value="${date}" max="${todayKey()}" aria-label="选择日期" style="position:absolute;inset:0;opacity:0;cursor:pointer">
            </label>
            <button type="button" class="icon-btn" data-day-next aria-label="后一天" ${date >= todayKey() ? "disabled" : ""}>${icon("chevron-right")}</button>
          </div>
          <button type="button" class="btn btn-ghost btn-sm" data-today ${isCurrent ? "disabled" : ""}>回到今天</button>
        </div>
      </div>`;
  }

  function timelineHTML(date, editingId) {
    const entries = timelineEntriesForDate(SY.store.entries(), date);
    if (!entries.length) {
      return `<div class="timeline-empty">
        <span class="ring">${icon("pen")}</span>
        <p>这一页还没有字。<br>从右边写下第一句吧。</p>
      </div>`;
    }
    return `<div class="timeline-list">
      ${entries
        .map((entry) => {
          const words = countWords(entry.content);
          const edited = new Date(entry.updatedAt) - new Date(entry.createdAt) > 60000;
          const preview = entry.content.replace(/\s+/g, " ").trim();
          return `<button type="button" class="timeline-item${entry.id === editingId ? " is-active" : ""}" data-entry-id="${escapeHTML(entry.id)}">
            <span class="timeline-time">${entry.time}</span>
            <span class="timeline-dot" aria-hidden="true"></span>
            <span class="timeline-body">
              <span class="timeline-snippet">${escapeHTML(preview)}</span>
              <span class="timeline-meta"><span>${words} 字</span>${edited ? '<span class="edited">· 已修改</span>' : ""}</span>
            </span>
          </button>`;
        })
        .join("")}
    </div>`;
  }

  function composerHTML(date, options = {}) {
    const editing = options.editing || null;
    const draft = options.draft || { content: "", time: nowTime() };
    const content = editing ? editing.content : draft.content;
    const time = editing ? editing.time : draft.time || nowTime();
    const words = countWords(content);
    const isToday = date === todayKey();
    return `
      <section class="composer${editing ? " is-editing" : ""}" id="composer">
        <div class="composer-top">
          <div class="composer-now">
            <span class="live-dot"></span>
            <span id="composer-mode">${editing ? "正在修改" : "此刻"} · <strong id="composer-clock">${editing ? editing.time : nowTime()}</strong></span>
            ${editing ? `<span class="editing-badge">${icon("edit")}修改模式</span>` : ""}
          </div>
          <div class="composer-top-tools">
            <button type="button" class="composer-window-btn" data-live-window-quick>${icon("window")}${date === todayKey() ? "今日窗格" : "这一天的窗格"}</button>
            <div class="composer-meta" id="composer-meta">${editing ? `创建于 ${formatDateTime(editing.createdAt)}` : "草稿会在本机自动保存"}</div>
          </div>
        </div>
        <div class="composer-body">
          <div class="composer-time-row">
            <label class="time-input-wrap" for="entry-time">${icon("clock")}<input class="time-input" type="time" id="entry-time" value="${time}" aria-label="记录时间"></label>
            <span class="composer-date-label">${formatMonthDay(date, true)} · ${weekdayCN(date)}</span>
          </div>
          <textarea class="composer-textarea" id="composer-text" maxlength="12000" placeholder="${isToday ? "此刻，你在想什么？" : "补记这一天……"}">${escapeHTML(content)}</textarea>
        </div>
        <div class="composer-bottom">
          <span class="composer-status" id="composer-status">${icon(editing ? "edit" : "check")}<span>${editing ? "修改尚未保存" : "可以直接开始写"}</span></span>
          <span class="composer-count"><strong id="word-count">${words}</strong> 字</span>
          <div class="composer-actions">
            <span class="kbd-hint"><kbd>Ctrl</kbd> + <kbd>Enter</kbd> 记下</span>
            <button type="button" class="icon-btn is-small is-danger${editing ? "" : " is-hidden"}" id="delete-editing" aria-label="删除这条记录" title="删除这条记录">${icon("trash")}</button>
            <button type="button" class="btn btn-ghost btn-sm${editing ? "" : " is-hidden"}" id="cancel-edit">取消修改</button>
            <button type="button" class="btn btn-clay" id="save-entry">${icon("check")}<span id="save-label">${editing ? "保存修改" : "记下这一刻"}</span></button>
          </div>
        </div>
      </section>`;
  }

  function renderLive(context) {
    try {
      const pendingDate = window.sessionStorage.getItem("duibai.open-date");
      if (pendingDate && /^\d{4}-\d{2}-\d{2}$/.test(pendingDate)) {
        liveState.date = pendingDate;
        liveState.editingId = null;
        window.sessionStorage.removeItem("duibai.open-date");
      }
    } catch (error) {
      /* noop */
    }
    const date = liveState.date || todayKey();
    let editing = liveState.editingId ? SY.store.getEntry(liveState.editingId) : null;
    if (liveState.editingId && !editing) liveState.editingId = null;
    let draft = { content: "", time: nowTime() };
    if (!editing) {
      const stored = getDraft(date);
      if (stored) draft = { content: stored.content || "", time: stored.time || nowTime() };
    }
    const entries = timelineEntriesForDate(SY.store.entries(), date);
    const html = `
      <div class="page">
        ${liveHeader(date)}
        ${diarySubnav("live")}
        <div class="diary-layout">
          <aside class="timeline-panel">
            <div class="timeline-head">
              <h2>${icon("clock")}${date === todayKey() ? "今日时间线" : "这一天"}</h2>
              <span class="timeline-count">${entries.length}</span>
            </div>
            <div class="timeline-scroll" id="timeline-scroll">${timelineHTML(date, editing ? editing.id : null)}</div>
            <div class="timeline-foot">新的记录会按时间排在最上面。点击任意一条，可以在右侧继续修改。</div>
          </aside>
          <div id="composer-container">${composerHTML(date, { editing, draft })}${SY.liveWindow ? SY.liveWindow.cardHTML(date) : ""}</div>
        </div>
      </div>`;

    return {
      html,
      mount(view) {
        bindLive(view, date);
      },
      cleanup() {
        if (liveState.clockTimer) {
          window.clearInterval(liveState.clockTimer);
          liveState.clockTimer = null;
        }
      },
    };
  }

  function bindLive(view, date) {
    const entries = () => timelineEntriesForDate(SY.store.entries(), date);
    const composer = view.querySelector("#composer");
    const textarea = view.querySelector("#composer-text");
    const timeInput = view.querySelector("#entry-time");
    const wordCount = view.querySelector("#word-count");
    const status = view.querySelector("#composer-status");
    const mode = view.querySelector("#composer-mode");
    const meta = view.querySelector("#composer-meta");
    const saveLabel = view.querySelector("#save-label");
    const deleteButton = view.querySelector("#delete-editing");
    const cancelButton = view.querySelector("#cancel-edit");
    const saveButton = view.querySelector("#save-entry");
    if (!composer || !textarea) return;

    let editing = liveState.editingId ? SY.store.getEntry(liveState.editingId) : null;
    let typingTimer = 0;

    function paintStatus(text, variant = "") {
      status.className = `composer-status${variant ? " " + variant : ""}`;
      status.innerHTML = `${icon(variant === "is-saved" ? "check" : variant === "is-draft" ? "edit" : "pen")}<span>${escapeHTML(text)}</span>`;
    }

    function updateCount() {
      wordCount.textContent = String(countWords(textarea.value));
    }

    function updateDraft() {
      if (editing) return;
      const saved = saveDraft(date, textarea.value, timeInput.value || nowTime());
      if (saved) {
        paintStatus("草稿已自动保存", "is-draft");
      }
    }

    function setEditing(nextEntry) {
      editing = nextEntry;
      liveState.editingId = nextEntry ? nextEntry.id : null;
      if (!nextEntry) {
        const stored = getDraft(date);
        textarea.value = stored ? stored.content || "" : "";
        timeInput.value = stored ? stored.time || nowTime() : nowTime();
        mode.innerHTML = `此刻 · <strong id="composer-clock">${nowTime()}</strong>`;
        composer.classList.remove("is-editing");
        saveLabel.textContent = "记下这一刻";
        deleteButton.classList.add("is-hidden");
        cancelButton.classList.add("is-hidden");
        meta.textContent = "草稿会在本机自动保存";
        view.querySelectorAll(".timeline-item").forEach((item) => item.classList.remove("is-active"));
        paintStatus("可以直接开始写");
      } else {
        textarea.value = nextEntry.content;
        timeInput.value = nextEntry.time;
        mode.innerHTML = `正在修改 · <strong id="composer-clock">${nextEntry.time}</strong>`;
        composer.classList.add("is-editing");
        saveLabel.textContent = "保存修改";
        deleteButton.classList.remove("is-hidden");
        cancelButton.classList.remove("is-hidden");
        meta.textContent = `创建于 ${formatDateTime(nextEntry.createdAt)}`;
        view.querySelectorAll(".timeline-item").forEach((item) => item.classList.toggle("is-active", item.dataset.entryId === nextEntry.id));
        paintStatus("修改尚未保存");
      }
      updateCount();
      textarea.focus({ preventScroll: true });
      const scroll = view.querySelector("#timeline-scroll");
      const active = view.querySelector(".timeline-item.is-active");
      if (scroll && active) {
        scroll.scrollTo({ top: Math.max(0, active.offsetTop - 40), behavior: "smooth" });
      }
    }

    function goToDate(next) {
      if (!next || next > todayKey()) return;
      if (!editing) {
        saveDraft(date, textarea.value, timeInput.value || nowTime());
      }
      liveState.date = next;
      liveState.editingId = null;
      SY.renderRoute({ preserveScroll: false });
    }

    view.querySelector("[data-day-prev]")?.addEventListener("click", () => goToDate(addDays(date, -1)));
    view.querySelector("[data-day-next]")?.addEventListener("click", () => goToDate(addDays(date, 1)));
    view.querySelector("[data-today]")?.addEventListener("click", () => goToDate(todayKey()));
    view.querySelector("[data-day-picker]")?.addEventListener("change", (event) => {
      if (event.target.value) goToDate(event.target.value);
    });

    view.querySelectorAll(".timeline-item").forEach((item) => {
      item.addEventListener("click", () => {
        if (!editing) saveDraft(date, textarea.value, timeInput.value || nowTime());
        const entry = SY.store.getEntry(item.dataset.entryId);
        if (entry) setEditing(entry);
      });
    });

    textarea.addEventListener("input", () => {
      updateCount();
      paintStatus(editing ? "修改尚未保存" : "正在写…", editing ? "" : "is-draft");
      window.clearTimeout(typingTimer);
      typingTimer = window.setTimeout(updateDraft, 350);
    });

    timeInput.addEventListener("change", () => {
      if (editing) {
        paintStatus("修改尚未保存");
      } else {
        updateDraft();
      }
    });

    textarea.addEventListener("keydown", (event) => {
      if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
        event.preventDefault();
        saveButton.click();
      }
    });

    cancelButton.addEventListener("click", () => {
      if (editing) {
        liveState.editingId = null;
        SY.renderRoute({ preserveScroll: true });
      }
    });

    saveButton.addEventListener("click", () => {
      const content = textarea.value.trim();
      if (!content) {
        SY.toast("先写一点什么，再记下来", "error");
        textarea.focus();
        return;
      }
      const time = timeInput.value || nowTime();
      if (editing) {
        SY.store.updateEntry(editing.id, { content, time, date });
        liveState.editingId = null;
        SY.renderRoute({ preserveScroll: true });
        SY.toast("修改已保存");
      } else {
        SY.store.addEntry({ date, time, content });
        clearDraft(date);
        liveState.editingId = null;
        SY.renderRoute({ preserveScroll: false });
        SY.toast("这一刻，已经收好了");
      }
    });

    deleteButton.addEventListener("click", async () => {
      if (!editing) return;
      const confirmed = await SY.confirmDialog({
        title: "删除这条记录？",
        message: `将删除 <strong>${escapeHTML(editing.time)}</strong> 写下的这段日记，删除后无法恢复。`,
        confirmText: "删除记录",
      });
      if (!confirmed) return;
      SY.store.deleteEntry(editing.id);
      liveState.editingId = null;
      SY.renderRoute({ preserveScroll: true });
      SY.toast("记录已删除");
    });

    function refreshWindowCard() {
      const current = view.querySelector("#live-window-panel");
      if (!current || !SY.liveWindow) return;
      const holder = document.createElement("div");
      holder.innerHTML = SY.liveWindow.cardHTML(date);
      const next = holder.firstElementChild;
      if (next) current.replaceWith(next);
      bindWindowCard();
    }

    function openWindowEditor() {
      if (!SY.liveWindow) return;
      SY.liveWindow.openGenerator(date, refreshWindowCard);
    }

    function bindWindowCard() {
      const panel = view.querySelector("#live-window-panel");
      panel?.querySelector("[data-live-window-open]")?.addEventListener("click", openWindowEditor);
    }
    bindWindowCard();
    view.querySelector("[data-live-window-quick]")?.addEventListener("click", openWindowEditor);

    liveState.clockTimer = window.setInterval(() => {
      const clock = view.querySelector("#composer-clock");
      if (clock && !liveState.editingId) clock.textContent = nowTime();
    }, 30000);

    // 若从别处返回编辑状态，聚焦文本域中的末尾
    if (editing) {
      textarea.setSelectionRange(textarea.value.length, textarea.value.length);
    } else if (!getDraft(date)) {
      textarea.focus({ preventScroll: true });
    }
  }

  /* ── 日记概览 ───────────────────────────── */
  function availableYears(entries) {
    const current = new Date().getFullYear();
    let min = current - 2;
    let max = current;
    entries.forEach((entry) => {
      const year = Number(entry.date.slice(0, 4));
      if (year) {
        min = Math.min(min, year);
        max = Math.max(max, year);
      }
    });
    min = Math.min(min, current - 4);
    return { min, max, current };
  }

  function ensureArchiveState() {
    const { min, max, current } = availableYears(SY.store.entries());
    if (archiveState.yearStart == null) archiveState.yearStart = Math.min(min, current - 2);
    if (archiveState.yearEnd == null) archiveState.yearEnd = current;
    if (archiveState.yearStart < min) archiveState.yearStart = min;
    if (archiveState.yearEnd > max) archiveState.yearEnd = max;
    if (archiveState.yearStart > archiveState.yearEnd) archiveState.yearStart = archiveState.yearEnd;
    if (!archiveState.viewYear) {
      const anchor = archiveState.end || archiveState.start || todayKey();
      const { viewYear, viewMonth } = calendarMonthState(anchor);
      archiveState.viewYear = viewYear;
      archiveState.viewMonth = viewMonth;
    }
    archiveState.initialized = true;
  }

  function filteredEntries() {
    ensureArchiveState();
    const entries = SY.store.entries();
    const query = archiveState.query.trim().toLowerCase();
    let start = archiveState.start;
    let end = archiveState.end;
    if (archiveState.mode === "date") {
      if (start && !end) end = todayKey();
      if (!start && end) start = "0000-01-01";
    }
    return entries
      .filter((entry) => {
        if (archiveState.mode === "date") {
          if (!start && !end) return true;
          const from = start || "0000-01-01";
          const to = end || "9999-12-31";
          return entry.date >= from && entry.date <= to;
        }
        const year = Number(entry.date.slice(0, 4));
        return year >= archiveState.yearStart && year <= archiveState.yearEnd;
      })
      .filter((entry) => {
        if (!query) return true;
        return entry.content.toLowerCase().includes(query);
      })
      .sort((a, b) => b.date.localeCompare(a.date) || a.time.localeCompare(b.time));
  }

  function filterSummaryHTML(result) {
    const totalWords = result.reduce((sum, entry) => sum + countWords(entry.content), 0);
    const activeDays = new Set(result.map((entry) => entry.date)).size;
    if (archiveState.mode === "date") {
      return `共 <strong>${result.length}</strong> 条 · <strong>${activeDays}</strong> 天 · <strong>${totalWords.toLocaleString("zh-CN")}</strong> 字`;
    }
    return `${archiveState.yearStart} — ${archiveState.yearEnd} 年<br>共 <strong>${result.length}</strong> 条 · <strong>${activeDays}</strong> 天 · <strong>${totalWords.toLocaleString("zh-CN")}</strong> 字`;
  }

  function calendarForArchive() {
    const entries = SY.store.entries();
    const marked = new Set(entries.map((entry) => entry.date));
    return calendarHTML(
      {
        viewYear: archiveState.viewYear,
        viewMonth: archiveState.viewMonth,
        start: archiveState.start,
        end: archiveState.end,
      },
      { markedDates: marked }
    );
  }

  function filterCardHTML() {
    const entries = SY.store.entries();
    const result = filteredEntries();
    const { min, max, current } = availableYears(entries);
    const yearList = [];
    for (let y = min; y <= max; y += 1) yearList.push(y);
    const datePresets = [
      { label: "近 7 天", start: addDays(todayKey(), -6), end: todayKey() },
      { label: "近 30 天", start: addDays(todayKey(), -29), end: todayKey() },
      { label: "本月", start: todayKey().slice(0, 7) + "-01", end: todayKey() },
      { label: "全部", start: null, end: null },
    ];
    return `
      <aside class="filter-card">
        <div class="filter-card-head">
          <h2>${icon("layers")}筛选</h2>
          <button type="button" class="text-button" data-archive-reset>重置</button>
        </div>
        <div class="segmented" data-archive-mode role="tablist" aria-label="筛选方式">
          <button type="button" class="${archiveState.mode === "date" ? "is-active" : ""}" data-mode="date" role="tab" aria-selected="${archiveState.mode === "date"}">按日期</button>
          <button type="button" class="${archiveState.mode === "year" ? "is-active" : ""}" data-mode="year" role="tab" aria-selected="${archiveState.mode === "year"}">按年份</button>
        </div>

        <div class="filter-card-content">
          <div class="filter-section">
            ${
              archiveState.mode === "date"
                ? `<div id="archive-calendar">${calendarForArchive()}</div>
                   <div class="year-quick">
                     ${datePresets.map((preset) => `<button type="button" class="quick-chip" data-date-preset="${preset.label}" data-start="${preset.start || ""}" data-end="${preset.end || ""}">${preset.label}</button>`).join("")}
                   </div>`
                : `<div class="filter-label">年份范围 <span class="value">${archiveState.yearStart} — ${archiveState.yearEnd}</span></div>
                   <div class="year-range">
                     <div class="select-wrap">
                       <select class="select" data-year-start aria-label="起始年份">
                         ${yearList.map((year) => `<option value="${year}"${year === archiveState.yearStart ? " selected" : ""}>${year} 年</option>`).join("")}
                       </select>
                       ${icon("chevron-down")}
                     </div>
                     <span class="to">至</span>
                     <div class="select-wrap">
                       <select class="select" data-year-end aria-label="结束年份">
                         ${yearList.map((year) => `<option value="${year}"${year === archiveState.yearEnd ? " selected" : ""}>${year} 年</option>`).join("")}
                       </select>
                       ${icon("chevron-down")}
                     </div>
                   </div>
                   <div class="year-quick">
                     <button type="button" class="quick-chip" data-year-preset="recent">近三年</button>
                     <button type="button" class="quick-chip" data-year-preset="all">全部年份</button>
                   </div>
                   <div style="margin-top:15px;padding:12px;border:1px dashed var(--line);border-radius:11px;color:var(--faint);font-size:9px;line-height:1.8">
                     按年份筛选适合回看更长的时间跨度。选中区间内的日记会按日期倒序排列。
                   </div>`
            }
          </div>

          <div class="filter-section">
            <div class="filter-label">搜索内容 <span class="value">${archiveState.query ? "筛选中" : ""}</span></div>
            <div class="filter-search">
              ${icon("search")}
              <input class="input" type="search" id="archive-search" value="${escapeHTML(archiveState.query)}" placeholder="搜索日记内容..." autocomplete="off">
            </div>
          </div>

          <div class="filter-summary" id="filter-summary">${filterSummaryHTML(result)}</div>
        </div>
      </aside>`;
  }

  function resultsHTML(result) {
    if (!result.length) {
      return `<div class="empty-state results-empty">
        <span class="empty-glyph">${icon("book")}</span>
        <h3>这一段时间还没有日记</h3>
        <p>${archiveState.query ? "换个关键词，或清除筛选条件再看看。" : "可以换一个日期范围，或者去写下今天的第一句。"}</p>
        <div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:center">
          ${archiveState.query ? '<button type="button" class="btn btn-ghost btn-sm" data-clear-query>清除搜索</button>' : ""}
          <a class="btn btn-clay btn-sm" href="#/diary/live">去写日记</a>
        </div>
      </div>`;
    }
    const groups = entriesByDate(result);
    const sortedDates = [...groups.keys()].sort((a, b) => b.localeCompare(a));
    return sortedDates
      .map((date) => {
        const dayEntries = groups.get(date);
        const words = dayEntries.reduce((sum, entry) => sum + countWords(entry.content), 0);
        const rel = relativeDay(date);
        return `<section class="result-group">
          <div class="result-date">
            <strong>${pad(Number(date.slice(5, 7)))}.${pad(Number(date.slice(8, 10)))}</strong>
            <span>${weekdayCN(date, true)}</span>
            ${rel ? `<em>${rel} · ${words} 字</em>` : `<em>${words} 字</em>`}
          </div>
          <div class="result-entries">
            ${dayEntries
              .map((entry) => {
                const entryWords = countWords(entry.content);
                const edited = new Date(entry.updatedAt) - new Date(entry.createdAt) > 60000;
                return `<article class="entry-card" data-entry-card="${escapeHTML(entry.id)}" tabindex="0" role="button" aria-label="查看 ${entry.time} 的日记">
                  <div class="entry-card-head">
                    <span class="entry-time">${entry.time}</span>
                    <span class="entry-words">${entryWords} 字</span>
                    <span class="entry-card-actions">
                      <button type="button" class="icon-btn is-small" data-edit-entry="${escapeHTML(entry.id)}" aria-label="修改这条日记" title="修改">${icon("edit")}</button>
                      <button type="button" class="icon-btn is-small is-danger" data-delete-entry="${escapeHTML(entry.id)}" aria-label="删除这条日记" title="删除">${icon("trash")}</button>
                    </span>
                  </div>
                  <p class="entry-preview">${escapeHTML(entry.content)}</p>
                  <div class="entry-card-foot">
                    <span>${formatMonthDay(date, true)}</span>
                    ${edited ? `<span class="edited">${icon("edit")}修改于 ${formatDateTime(entry.updatedAt, { year: false })}</span>` : ""}
                  </div>
                </article>`;
              })
              .join("")}
          </div>
        </section>`;
      })
      .join("");
  }

  function resultsSummaryHTML(result) {
    const words = result.reduce((sum, entry) => sum + countWords(entry.content), 0);
    return `共 <strong>${result.length}</strong> 条记录<span style="margin:0 6px;color:var(--line-strong)">/</span><strong>${words.toLocaleString("zh-CN")}</strong> 字`;
  }

  function renderArchive(context) {
    ensureArchiveState();
    const result = filteredEntries();
    const html = `
      <div class="page">
        <div class="page-head">
          <div class="page-head-copy">
            <div class="eyebrow">DIARY · ARCHIVE</div>
            <h1 class="page-title">日记<em>概览</em></h1>
            <p class="page-desc">在日历上圈出一段时间，或按年份回看。那些写下过的日子，会在这里重新亮起来。</p>
          </div>
          <div class="page-head-actions">
            <a class="btn btn-clay" href="#/diary/live">${icon("pen")}写今天的日记</a>
          </div>
        </div>
        ${diarySubnav("archive")}
        <div class="archive-layout">
          ${filterCardHTML()}
          <section>
            <div class="results-head">
              <h2>这段时间 <small>CHRONICLE</small></h2>
              <div class="results-summary" id="results-summary">${resultsSummaryHTML(result)}</div>
            </div>
            <div id="archive-results">${resultsHTML(result)}</div>
          </section>
        </div>
      </div>`;
    return {
      html,
      mount(view) {
        bindArchive(view);
      },
      cleanup() {
        if (archiveState.searchTimer) {
          window.clearTimeout(archiveState.searchTimer);
          archiveState.searchTimer = null;
        }
      },
    };
  }

  function updateArchiveResults(view) {
    const result = filteredEntries();
    view.querySelector("#archive-results").innerHTML = resultsHTML(result);
    view.querySelector("#results-summary").innerHTML = resultsSummaryHTML(result);
    const summary = view.querySelector("#filter-summary");
    if (summary) summary.innerHTML = filterSummaryHTML(result);
  }

  function rerenderArchive() {
    SY.renderRoute({ preserveScroll: true });
  }

  function bindArchive(view) {
    const calendar = view.querySelector("#archive-calendar");
    calendar?.addEventListener("click", (event) => {
      const prev = event.target.closest("[data-cal-prev]");
      const next = event.target.closest("[data-cal-next]");
      const day = event.target.closest("[data-date]");
      const clear = event.target.closest("[data-cal-clear]");
      if (clear) {
        archiveState.start = null;
        archiveState.end = null;
        rerenderArchive();
        return;
      }
      if (prev || next) {
        Object.assign(archiveState, shiftMonth({ viewYear: archiveState.viewYear, viewMonth: archiveState.viewMonth }, prev ? -1 : 1));
        rerenderArchive();
        return;
      }
      if (!day) return;
      const key = day.dataset.date;
      if (!archiveState.start || (archiveState.start && archiveState.end)) {
        archiveState.start = key;
        archiveState.end = null;
      } else if (key < archiveState.start) {
        archiveState.end = archiveState.start;
        archiveState.start = key;
      } else {
        archiveState.end = key;
      }
      const parsed = parseDateKey(key);
      archiveState.viewYear = parsed.getFullYear();
      archiveState.viewMonth = parsed.getMonth();
      rerenderArchive();
    });

    calendar?.addEventListener("change", (event) => {
      const yearSelect = event.target.closest("[data-cal-year]");
      const monthSelect = event.target.closest("[data-cal-month]");
      if (yearSelect) {
        archiveState.viewYear = Number(yearSelect.value);
        rerenderArchive();
      } else if (monthSelect) {
        archiveState.viewMonth = Number(monthSelect.value);
        rerenderArchive();
      }
    });

    view.querySelectorAll("[data-mode]").forEach((button) => {
      button.addEventListener("click", () => {
        if (archiveState.mode === button.dataset.mode) return;
        archiveState.mode = button.dataset.mode;
        rerenderArchive();
      });
    });

    view.querySelector("[data-archive-reset]")?.addEventListener("click", () => {
      archiveState.mode = "date";
      archiveState.start = addDays(todayKey(), -29);
      archiveState.end = todayKey();
      archiveState.query = "";
      const month = calendarMonthState(todayKey());
      archiveState.viewYear = month.viewYear;
      archiveState.viewMonth = month.viewMonth;
      rerenderArchive();
    });

    view.querySelectorAll("[data-date-preset]").forEach((button) => {
      button.addEventListener("click", () => {
        archiveState.start = button.dataset.start || null;
        archiveState.end = button.dataset.end || null;
        const anchor = archiveState.end || archiveState.start || todayKey();
        const month = calendarMonthState(anchor);
        archiveState.viewYear = month.viewYear;
        archiveState.viewMonth = month.viewMonth;
        rerenderArchive();
      });
    });

    view.querySelector("[data-year-start]")?.addEventListener("change", (event) => {
      archiveState.yearStart = Number(event.target.value);
      if (archiveState.yearStart > archiveState.yearEnd) archiveState.yearEnd = archiveState.yearStart;
      rerenderArchive();
    });
    view.querySelector("[data-year-end]")?.addEventListener("change", (event) => {
      archiveState.yearEnd = Number(event.target.value);
      if (archiveState.yearEnd < archiveState.yearStart) archiveState.yearStart = archiveState.yearEnd;
      rerenderArchive();
    });
    view.querySelectorAll("[data-year-preset]").forEach((button) => {
      button.addEventListener("click", () => {
        const { min, max } = availableYears(SY.store.entries());
        if (button.dataset.yearPreset === "all") {
          archiveState.yearStart = min;
          archiveState.yearEnd = max;
        } else {
          archiveState.yearStart = Math.max(min, new Date().getFullYear() - 2);
          archiveState.yearEnd = new Date().getFullYear();
        }
        rerenderArchive();
      });
    });

    const search = view.querySelector("#archive-search");
    search?.addEventListener("input", () => {
      window.clearTimeout(archiveState.searchTimer);
      archiveState.searchTimer = window.setTimeout(() => {
        archiveState.query = search.value;
        if (!view.querySelector("#archive-results")) return;
        updateArchiveResults(view);
      }, 180);
    });

    bindResultActions(view);
  }

  function bindResultActions(view) {
    const results = view.querySelector("#archive-results");
    if (!results) return;
    results.addEventListener("click", (event) => {
      const edit = event.target.closest("[data-edit-entry]");
      const del = event.target.closest("[data-delete-entry]");
      const clearQuery = event.target.closest("[data-clear-query]");
      if (clearQuery) {
        archiveState.query = "";
        const search = document.querySelector("#archive-search");
        if (search) search.value = "";
        updateArchiveResults(view);
        return;
      }
      if (edit) {
        event.stopPropagation();
        openEntryEditor(edit.dataset.editEntry, () => rerenderArchive());
        return;
      }
      if (del) {
        event.stopPropagation();
        deleteEntryWithConfirm(del.dataset.deleteEntry, () => rerenderArchive());
        return;
      }
      const card = event.target.closest("[data-entry-card]");
      if (card) openEntryEditor(card.dataset.entryCard, () => rerenderArchive());
    });
    results.addEventListener("keydown", (event) => {
      if (event.key !== "Enter" && event.key !== " ") return;
      const card = event.target.closest("[data-entry-card]");
      if (!card) return;
      event.preventDefault();
      openEntryEditor(card.dataset.entryCard, () => rerenderArchive());
    });
    // 防止键盘事件与按钮冲突
    results.querySelectorAll("button").forEach((button) => {
      button.addEventListener("keydown", (event) => event.stopPropagation());
    });
  }

  function deleteEntryWithConfirm(id, onChange) {
    const entry = SY.store.getEntry(id);
    if (!entry) return;
    SY.confirmDialog({
      title: "删除这条日记？",
      message: `将删除 <strong>${formatMonthDay(entry.date, true)} ${entry.time}</strong> 写下的内容，删除后无法恢复。`,
      confirmText: "删除记录",
    }).then((confirmed) => {
      if (!confirmed) return;
      SY.store.deleteEntry(id);
      if (onChange) onChange();
      SY.toast("记录已删除");
    });
  }

  function openEntryEditor(id, onChange) {
    const entry = SY.store.getEntry(id);
    if (!entry) return;
    const modal = SY.openModal({
      labelledBy: "entry-modal-title",
      html: `
        <div class="modal-head">
          <div>
            <div class="modal-kicker">EDIT DIARY</div>
            <h2 class="modal-title" id="entry-modal-title">修改这一天</h2>
            <p class="modal-sub">写在 ${formatMonthDay(entry.date, true)} · ${weekdayCN(entry.date)} 的 ${entry.time}</p>
          </div>
          <button type="button" class="modal-close" data-modal-close aria-label="关闭">${icon("x")}</button>
        </div>
        <div class="field-row">
          <div class="field">
            <label class="field-label" for="edit-entry-date">日期</label>
            <input class="input" type="date" id="edit-entry-date" value="${entry.date}" max="${todayKey()}">
          </div>
          <div class="field">
            <label class="field-label" for="edit-entry-time">时间</label>
            <input class="input" type="time" id="edit-entry-time" value="${entry.time}">
          </div>
        </div>
        <div class="field">
          <label class="field-label" for="edit-entry-content">内容 <span class="optional"><span id="edit-entry-words">${countWords(entry.content)}</span> 字</span></label>
          <textarea id="edit-entry-content" maxlength="12000">${escapeHTML(entry.content)}</textarea>
        </div>
        <div class="modal-timestamps">
          <span>${icon("clock")}创建于 ${formatDateTime(entry.createdAt)}</span>
          <span>${icon("edit")}最近修改 ${formatDateTime(entry.updatedAt)}</span>
        </div>
        <div class="modal-foot">
          <div class="left-actions">
            <button type="button" class="btn btn-ghost btn-sm danger-link" data-delete-entry-modal>${icon("trash")}删除</button>
          </div>
          <div class="right-actions">
            <button type="button" class="btn btn-ghost" data-modal-close>取消</button>
            <button type="button" class="btn btn-primary" data-save-entry>${icon("check")}保存修改</button>
          </div>
        </div>`,
      onMount(panel, close) {
        const textarea = panel.querySelector("#edit-entry-content");
        const dateInput = panel.querySelector("#edit-entry-date");
        const timeInput = panel.querySelector("#edit-entry-time");
        const wordOutput = panel.querySelector("#edit-entry-words");
        textarea.addEventListener("input", () => {
          wordOutput.textContent = String(countWords(textarea.value));
        });
        textarea.addEventListener("keydown", (event) => {
          if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
            event.preventDefault();
            panel.querySelector("[data-save-entry]").click();
          }
        });
        panel.querySelector("[data-save-entry]").addEventListener("click", () => {
          const content = textarea.value.trim();
          if (!content) {
            SY.toast("日记内容不能为空", "error");
            textarea.focus();
            return;
          }
          SY.store.updateEntry(entry.id, { content, date: dateInput.value || entry.date, time: timeInput.value || entry.time });
          close();
          if (onChange) onChange();
          SY.toast("修改已保存");
        });
        panel.querySelector("[data-delete-entry-modal]").addEventListener("click", async () => {
          const confirmed = await SY.confirmDialog({
            title: "删除这条日记？",
            message: `将删除 <strong>${formatMonthDay(entry.date, true)} ${entry.time}</strong> 写下的内容，删除后无法恢复。`,
            confirmText: "删除记录",
          });
          if (!confirmed) return;
          SY.store.deleteEntry(entry.id);
          close();
          if (onChange) onChange();
          SY.toast("记录已删除");
        });
      },
    });
    return modal;
  }

  /* ── 数据统计 ───────────────────────────── */
  function computeStreak(byDate) {
    let cursor = todayKey();
    if (!byDate.has(cursor)) cursor = addDays(cursor, -1);
    let count = 0;
    while (byDate.has(cursor)) {
      count += 1;
      cursor = addDays(cursor, -1);
    }
    return count;
  }

  function seriesFor(view) {
    const byDate = SY.store.stats().byDate;
    const today = todayKey();
    const series = [];
    if (view === "week") {
      const thisWeek = SY.utils.startOfWeekKey(today);
      for (let i = 11; i >= 0; i -= 1) {
        const weekStart = addDays(thisWeek, -i * 7);
        let value = 0;
        for (let d = 0; d < 7; d += 1) {
          const day = addDays(weekStart, d);
          value += byDate.get(day)?.words || 0;
        }
        series.push({
          label: i === 0 ? "本周" : formatMonthDayShort(weekStart),
          value,
          current: i === 0,
          title: `${formatMonthDay(weekStart, false)} — ${formatMonthDay(addDays(weekStart, 6), false)} · ${value} 字`,
        });
      }
    } else if (view === "month") {
      const now = parseDateKey(today);
      for (let i = 11; i >= 0; i -= 1) {
        const date = new Date(now.getFullYear(), now.getMonth() - i, 1);
        const key = dateKey(date);
        const prefix = key.slice(0, 7);
        let value = 0;
        byDate.forEach((item, day) => {
          if (day.startsWith(prefix)) value += item.words;
        });
        series.push({
          label: `${date.getMonth() + 1}月`,
          value,
          current: i === 0,
          title: `${date.getFullYear()} 年 ${date.getMonth() + 1} 月 · ${value} 字`,
        });
      }
    } else {
      const stats = SY.store.stats();
      const years = [...new Set(SY.store.entries().map((entry) => Number(entry.date.slice(0, 4))))].filter(Boolean);
      const current = new Date().getFullYear();
      const min = Math.min(current - 4, ...years, current);
      const max = Math.max(current, ...years);
      for (let year = min; year <= max; year += 1) {
        let value = 0;
        for (let month = 0; month < 12; month += 1) {
          const prefix = `${year}-${pad(month + 1)}`;
          byDate.forEach((item, day) => {
            if (day.startsWith(prefix)) value += item.words;
          });
        }
        series.push({ label: `${year}`, value, current: year === current, title: `${year} 年 · ${value} 字` });
      }
      // 只保底至少 3 根柱子，避免数据很少时过于空旷
      while (series.length < 3) {
        const year = Number(series[0].label) - 1;
        series.unshift({ label: String(year), value: 0, current: false, title: `${year} 年 · 0 字` });
      }
    }
    return series;
  }

  function niceMax(value) {
    if (value <= 0) return 100;
    if (value <= 100) return 100;
    const exponent = Math.floor(Math.log10(value));
    const base = 10 ** exponent;
    const normalized = value / base;
    const step = normalized <= 1 ? 1 : normalized <= 2 ? 2 : normalized <= 5 ? 5 : 10;
    return step * base;
  }

  function chartHTML(series) {
    const total = series.reduce((sum, item) => sum + item.value, 0);
    const maxValue = Math.max(...series.map((item) => item.value), 0);
    const top = niceMax(maxValue);
    const gridValues = [top, top * 0.75, top * 0.5, top * 0.25, 0];
    const per = total / series.length;
    return `<div class="chart-inner">
      <div class="chart-legend"><span><i class="legend-swatch"></i>每${statsState.view === "week" ? "周" : statsState.view === "month" ? "月" : "年"}字数</span><span><i class="legend-swatch is-average"></i>平均 ${Math.round(per).toLocaleString("zh-CN")} 字</span></div>
      <div class="chart-scroll">
        <div class="chart">
          <div class="chart-grid">
            ${gridValues.map((value) => `<div class="chart-gridline"><span>${value >= 10000 ? (value / 10000).toFixed(value % 10000 === 0 ? 0 : 1) + "万" : Math.round(value)}</span></div>`).join("")}
          </div>
          <div class="chart-bars">
            ${per > 0 ? `<div class="chart-average" style="bottom:${Math.min(100, (per / top) * 100)}%"><span>平均</span></div>` : ""}
            ${series
              .map((item, index) => {
                const height = item.value > 0 ? Math.max(3, (item.value / top) * 100) : 0.8;
                return `<div class="bar-col${item.current ? " is-current" : ""}" tabindex="0" aria-label="${escapeHTML(item.title)}">
                  <div class="bar${item.value ? "" : " is-zero"}" style="height:${height}%;animation-delay:${index * 28}ms">
                    <span class="bar-value">${item.value > 0 ? formatCompactNumber(item.value) : "0"}</span>
                  </div>
                  <span class="bar-label">${escapeHTML(item.label)}</span>
                </div>`;
              })
              .join("")}
          </div>
        </div>
      </div>
      <div class="chart-foot"><span>${statsState.view === "week" ? "最近 12 周" : statsState.view === "month" ? "最近 12 个月" : "全部年份"} · 悬停柱形查看具体字数</span><span class="chart-total">共 <strong>${formatCompactNumber(total)}</strong> 字</span></div>
    </div>`;
  }

  function buildStatsCalendar(monthKey, byDate) {
    const anchor = parseDateKey(monthKey) || new Date();
    const year = anchor.getFullYear();
    const month = anchor.getMonth();
    const first = new Date(year, month, 1);
    const firstWeekday = first.getDay() || 7;
    const start = new Date(year, month, 1 - (firstWeekday - 1));
    const cells = [];
    for (let i = 0; i < 42; i += 1) {
      const date = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
      const key = dateKey(date);
      const data = byDate.get(key);
      const words = data ? data.words : 0;
      let level = 0;
      if (words > 0) level = words < 200 ? 1 : words < 500 ? 2 : words < 1000 ? 3 : 4;
      cells.push(`<button type="button" class="calendar-day${date.getMonth() !== month ? " is-outside" : ""}${key === todayKey() ? " is-today" : ""}${words ? " has-word" : ""}" data-level="${level}" data-date="${key}" title="${formatMonthDay(key, true)} · ${words} 字" aria-label="${formatMonthDay(key, true)}，${words} 字"><span class="day-number">${date.getDate()}</span>${words ? `<span class="day-words">${words}</span>` : ""}</button>`);
    }
    const monthData = [...byDate.entries()].filter(([key]) => key.startsWith(monthKey.slice(0, 7)));
    const monthWords = monthData.reduce((sum, [, value]) => sum + value.words, 0);
    const monthDays = monthData.length;
    const currentYear = new Date().getFullYear();
    const yearOptions = [];
    for (let optionYear = 1990; optionYear <= currentYear + 1; optionYear += 1) yearOptions.push(optionYear);
    if (!yearOptions.includes(year)) {
      yearOptions.push(year);
      yearOptions.sort((a, b) => a - b);
    }
    return `<div class="calendar">
      <div class="calendar-head">
        <button type="button" class="calendar-nav" data-stats-prev aria-label="上个月">${icon("chevron-left")}</button>
        <div class="calendar-title">
          <select class="calendar-select" data-stats-year aria-label="选择年份" title="选择年份">
            ${yearOptions.map((optionYear) => `<option value="${optionYear}"${optionYear === year ? " selected" : ""}>${optionYear}</option>`).join("")}
          </select><span>年</span>
          <select class="calendar-select" data-stats-month aria-label="选择月份" title="选择月份">
            ${Array.from({ length: 12 }, (_, index) => `<option value="${index}"${index === month ? " selected" : ""}>${pad(index + 1)}</option>`).join("")}
          </select><span>月</span>
        </div>
        <button type="button" class="calendar-nav" data-stats-next aria-label="下个月">${icon("chevron-right")}</button>
      </div>
      <div class="calendar-weekdays"><span>一</span><span>二</span><span>三</span><span>四</span><span>五</span><span>六</span><span>日</span></div>
      <div class="calendar-days">${cells.join("")}</div>
      <div class="calendar-foot-stats">
        <span><strong>${monthWords.toLocaleString("zh-CN")}</strong> 字 · <strong>${monthDays}</strong> 天有记录</span>
        <span class="heat-legend"><span>少</span><i></i><i></i><i></i><i></i><span>多</span></span>
      </div>
    </div>`;
  }

  function insightsHTML(byDate) {
    let bestDay = null;
    byDate.forEach((value) => {
      if (!bestDay || value.words > bestDay.words) bestDay = value;
    });
    const counts = { 早晨: 0, 午后: 0, 夜晚: 0 };
    SY.store.entries().forEach((entry) => {
      const hour = Number((entry.time || "12:00").slice(0, 2));
      if (hour < 11) counts["早晨"] += 1;
      else if (hour < 17) counts["午后"] += 1;
      else counts["夜晚"] += 1;
    });
    const favorite = Object.entries(counts).sort((a, b) => b[1] - a[1])[0];
    return `<div class="insights">
      <div class="insight"><div class="insight-label">${icon("spark")}写得最多的一天</div><div class="insight-value">${bestDay ? `${formatMonthDay(bestDay.date, false)} · <strong>${bestDay.words.toLocaleString("zh-CN")}</strong> 字` : "还没有记录"}</div></div>
      <div class="insight"><div class="insight-label">${icon("clock")}最常动笔的时段</div><div class="insight-value">${favorite && favorite[1] > 0 ? `<strong>${favorite[0]}</strong> · ${favorite[1]} 条记录` : "还没有记录"}</div></div>
    </div>`;
  }

  function renderStats(context) {
    const stats = SY.store.stats();
    const byDate = stats.byDate;
    const today = todayKey();
    const streak = computeStreak(byDate);
    const todayData = byDate.get(today);
    const monthPrefix = today.slice(0, 7);
    let monthWords = 0;
    let monthDays = 0;
    byDate.forEach((value, key) => {
      if (key.startsWith(monthPrefix)) {
        monthWords += value.words;
        monthDays += 1;
      }
    });
    const avg = stats.activeDays ? Math.round(stats.totalWords / stats.activeDays) : 0;
    const series = seriesFor(statsState.view);
    const html = `
      <div class="page">
        <div class="page-head">
          <div class="page-head-copy">
            <div class="eyebrow">DIARY · NUMBERS</div>
            <h1 class="page-title">写下过的，<em>都算数</em></h1>
            <p class="page-desc">字数不是目标，只是时间留下的刻度。看看哪些日子被你认真对待过。</p>
          </div>
          <div class="page-head-actions">
            <a class="btn btn-ghost" href="#/diary/archive">${icon("layers")}翻看日记</a>
          </div>
        </div>
        ${diarySubnav("stats")}

        <div class="stats-cards">
          <div class="stat-card">
            <div class="stat-icon">${icon("pen")}</div>
            <div class="stat-label">累计字数</div>
            <div class="stat-value">${formatCompactNumber(stats.totalWords)}<small>字</small></div>
            <div class="stat-note">从第一页到现在</div>
          </div>
          <div class="stat-card">
            <div class="stat-icon">${icon("calendar")}</div>
            <div class="stat-label">记录天数</div>
            <div class="stat-value">${stats.activeDays}<small>天</small></div>
            <div class="stat-note">${stats.totalEntries} 条日记片段</div>
          </div>
          <div class="stat-card">
            <div class="stat-icon">${icon("flame")}</div>
            <div class="stat-label">当前连续</div>
            <div class="stat-value">${streak}<small>天</small></div>
            <div class="stat-note">${todayData ? "今天也已经写下了" : "今天写一句，就能续上"}</div>
          </div>
          <div class="stat-card">
            <div class="stat-icon">${icon("mood")}</div>
            <div class="stat-label">平均每天</div>
            <div class="stat-value">${formatCompactNumber(avg)}<small>字</small></div>
            <div class="stat-note">本月已写 ${monthWords.toLocaleString("zh-CN")} 字</div>
          </div>
        </div>

        <div class="stats-main">
          <section class="chart-card">
            <div class="panel-head">
              <div>
                <h2 class="panel-title">${icon("chart")}写作节奏</h2>
                <p class="panel-sub">按${statsState.view === "week" ? "周" : statsState.view === "month" ? "月" : "年"}统计字数，看看灵感在哪里聚集</p>
              </div>
              <div class="segmented chart-tabs" role="tablist" aria-label="统计周期">
                <button type="button" class="${statsState.view === "week" ? "is-active" : ""}" data-chart-view="week" role="tab" aria-selected="${statsState.view === "week"}">周</button>
                <button type="button" class="${statsState.view === "month" ? "is-active" : ""}" data-chart-view="month" role="tab" aria-selected="${statsState.view === "month"}">月</button>
                <button type="button" class="${statsState.view === "year" ? "is-active" : ""}" data-chart-view="year" role="tab" aria-selected="${statsState.view === "year"}">年</button>
              </div>
            </div>
            ${chartHTML(series)}
          </section>

          <aside class="calendar-card">
            <div class="panel-head">
              <div>
                <h2 class="panel-title">${icon("calendar")}记录日历</h2>
                <p class="panel-sub">数字是当天字数，颜色越深写得越多</p>
              </div>
            </div>
            ${buildStatsCalendar(statsState.calendarMonth, byDate)}
            <div class="insight" style="margin-top:14px;padding:11px 13px;border-style:solid">
              <div class="insight-label">${icon("leaf")}这个月</div>
              <div class="insight-value" style="font-size:12px">${monthDays} 天有记录 · <strong>${monthWords.toLocaleString("zh-CN")}</strong> 字<br><span style="color:var(--faint);font-family:var(--sans);font-size:9px">${monthDays ? "每一次坐下，都算一次认真生活。" : "新的一个月，从今天开始。"}</span></div>
            </div>
            ${insightsHTML(byDate)}
          </aside>
        </div>
      </div>`;
    return {
      html,
      mount(view) {
        view.querySelectorAll("[data-chart-view]").forEach((button) => {
          button.addEventListener("click", () => {
            if (statsState.view === button.dataset.chartView) return;
            statsState.view = button.dataset.chartView;
            SY.renderRoute({ preserveScroll: true });
          });
        });
        view.querySelector("[data-stats-prev]")?.addEventListener("click", () => {
          statsState.calendarMonth = SY.utils.addMonths(statsState.calendarMonth, -1);
          SY.renderRoute({ preserveScroll: true });
        });
        view.querySelector("[data-stats-next]")?.addEventListener("click", () => {
          statsState.calendarMonth = SY.utils.addMonths(statsState.calendarMonth, 1);
          SY.renderRoute({ preserveScroll: true });
        });
        view.querySelector("[data-stats-year]")?.addEventListener("change", (event) => {
          const date = parseDateKey(statsState.calendarMonth) || new Date();
          statsState.calendarMonth = dateKey(new Date(Number(event.target.value), date.getMonth(), 1));
          SY.renderRoute({ preserveScroll: true });
        });
        view.querySelector("[data-stats-month]")?.addEventListener("change", (event) => {
          const date = parseDateKey(statsState.calendarMonth) || new Date();
          statsState.calendarMonth = dateKey(new Date(date.getFullYear(), Number(event.target.value), 1));
          SY.renderRoute({ preserveScroll: true });
        });
        view.querySelectorAll(".calendar-card [data-date]").forEach((button) => {
          button.addEventListener("click", () => {
            archiveState.mode = "date";
            archiveState.start = button.dataset.date;
            archiveState.end = button.dataset.date;
            const month = calendarMonthState(button.dataset.date);
            archiveState.viewYear = month.viewYear;
            archiveState.viewMonth = month.viewMonth;
            window.location.hash = "#/diary/archive";
          });
        });
      },
    };
  }

  SY.drafts = {
    clearAll() {
      try {
        window.localStorage.removeItem(DRAFT_KEY);
        window.localStorage.removeItem(LEGACY_DRAFT_KEY);
      } catch (error) {
        /* noop */
      }
    },
  };

  SY.pages = SY.pages || {};
  SY.pages.diaryLive = renderLive;
  SY.pages.diaryArchive = renderArchive;
  SY.pages.diaryStats = renderStats;
  SY.pages.openEntryEditor = openEntryEditor;
  SY.pages.diarySubnav = diarySubnav;
})();
