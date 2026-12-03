/* 独白 · 灵感卡片墙 */
(function () {
  "use strict";

  const SY = window.ShiYe;
  const {
    icon,
    escapeHTML,
    todayKey,
    addDays,
    formatMonthDay,
    formatDateTime,
    formatRange,
    tagCounts,
    countWords,
    parseDateKey,
  } = SY.utils;

  const COLORS = ["peach", "sage", "butter", "rose", "sky", "lavender"];
  const state = {
    query: "",
    tag: null,
    timeBasis: "updated",
    start: null,
    end: null,
    searchTimer: 0,
  };
  let boardObserver = null;
  let resizeTimer = 0;

  function ideaMatches(idea) {
    if (state.tag && !(idea.tags || []).includes(state.tag)) return false;
    if (state.query) {
      const haystack = [idea.title, idea.content, ...(idea.tags || [])].join(" ").toLowerCase();
      if (!haystack.includes(state.query.trim().toLowerCase())) return false;
    }
    if (state.start || state.end) {
      const dateValue = state.timeBasis === "created" ? idea.createdAt : idea.updatedAt;
      const key = SY.utils.dateKey(new Date(dateValue));
      if (state.start && key < state.start) return false;
      if (state.end && key > state.end) return false;
    }
    return true;
  }

  function visibleIdeas() {
    return SY.store.ideas().filter(ideaMatches);
  }

  function hasFilters() {
    return Boolean(state.query || state.tag || state.start || state.end);
  }

  function rotationFor(id) {
    let hash = 0;
    for (let i = 0; i < id.length; i += 1) hash = (hash * 31 + id.charCodeAt(i)) % 1000;
    return ((hash % 17) - 8) / 10;
  }

  function compactDateTime(iso) {
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return "—";
    const u = SY.utils;
    return `${String(date.getFullYear()).slice(2)}.${u.pad(date.getMonth() + 1)}.${u.pad(date.getDate())} ${u.pad(date.getHours())}:${u.pad(date.getMinutes())}`;
  }

  function cardHTML(idea, index) {
    const hasPosition = Number.isFinite(idea.x) && Number.isFinite(idea.y);
    const rotation = rotationFor(idea.id);
    const tags = (idea.tags || [])
      .slice(0, 4)
      .map((tag) => `<span class="tag">${escapeHTML(tag)}</span>`)
      .join("");
    const moreTags = (idea.tags || []).length > 4 ? `<span class="tag">+${idea.tags.length - 4}</span>` : "";
    return `<article class="idea-card${hasPosition ? "" : " is-unpositioned"}" data-idea-id="${escapeHTML(idea.id)}" data-color="${escapeHTML(idea.color || "peach")}" style="left:${hasPosition ? Math.round(idea.x) : 0}px;top:${hasPosition ? Math.round(idea.y) : 0}px;--rotation:${rotation}deg;${hasPosition ? "" : "visibility:hidden"}" tabindex="0" role="button" aria-label="编辑灵感：${escapeHTML(idea.title || "未命名灵感")}">
      <span class="idea-tape" aria-hidden="true"></span>
      <div class="idea-top">
        <span class="idea-number">NO. ${String(index + 1).padStart(2, "0")}</span>
        <div class="idea-tools">
          <button type="button" class="icon-btn" data-idea-edit aria-label="编辑这张卡片" title="编辑">${icon("edit")}</button>
          <button type="button" class="icon-btn is-danger" data-idea-delete aria-label="删除这张卡片" title="删除">${icon("trash")}</button>
          <button type="button" class="icon-btn idea-grip" data-idea-grip aria-label="拖动卡片" title="拖动">${icon("grip")}</button>
        </div>
      </div>
      <h3 class="${idea.title ? "" : "is-untitled"}">${escapeHTML(idea.title || "未命名灵感")}</h3>
      ${idea.content ? `<p class="idea-preview">${escapeHTML(idea.content)}</p>` : ""}
      ${tags || moreTags ? `<div class="idea-tags">${tags}${moreTags}</div>` : ""}
      <div class="idea-card-foot">
        <span>${icon("clock")}创建 ${compactDateTime(idea.createdAt)}</span>
        <span class="modified">${icon("edit")}修改 ${compactDateTime(idea.updatedAt)}</span>
      </div>
    </article>`;
  }

  function emptyBoardHTML() {
    if (!SY.store.ideas().length) {
      return `<div class="empty-state ideas-empty">
        <span class="empty-glyph">${icon("spark")}</span>
        <h3>灵感墙还空着</h3>
        <p>一个念头、一句歌词、某个还没成形的计划，都可以先钉在这里。</p>
        <button type="button" class="btn btn-clay" data-new-idea>${icon("plus")}写下第一个灵感</button>
      </div>`;
    }
    return `<div class="empty-state ideas-empty">
      <span class="empty-glyph">${icon("search")}</span>
      <h3>没有找到符合条件的卡片</h3>
      <p>可以换一个关键词、标签，或把时间范围放宽一点。</p>
      <button type="button" class="btn btn-ghost" data-clear-idea-filters>清除所有筛选</button>
    </div>`;
  }

  function toolbarHTML(ideas) {
    return `<div class="toolbar">
      <div class="toolbar-search">
        ${icon("search")}
        <input class="input" type="search" id="ideas-search" value="${escapeHTML(state.query)}" placeholder="搜索标题、内容或标签..." autocomplete="off" aria-label="搜索灵感">
      </div>
      <span class="toolbar-divider" aria-hidden="true"></span>
      <div class="segmented" role="group" aria-label="按哪种时间筛选">
        <button type="button" class="${state.timeBasis === "updated" ? "is-active" : ""}" data-time-basis="updated" title="按最近修改时间筛选">修改时间</button>
        <button type="button" class="${state.timeBasis === "created" ? "is-active" : ""}" data-time-basis="created" title="按最初创建时间筛选">创建时间</button>
      </div>
      <button type="button" class="toolbar-btn${state.start || state.end ? " is-active" : ""}" id="idea-time-filter" data-time-filter>${icon("calendar")}<span id="idea-time-label">${state.start || state.end ? formatRange(state.start, state.end, { withYear: false }) : "全部时间"}</span></button>
      <button type="button" class="toolbar-btn" data-clear-idea-filters${hasFilters() ? "" : ' style="display:none"'}>${icon("x")}清除筛选</button>
      <span class="toolbar-count">共 <strong id="ideas-count">${ideas.length}</strong> 张</span>
    </div>`;
  }

  function tagsHTML() {
    const allIdeas = SY.store.ideas();
    const counts = tagCounts(allIdeas);
    if (!counts.length) {
      return `<div class="tag-bar"><span class="tag-bar-label">标签</span><span style="color:var(--faint);font-size:10px">给灵感加上标签，就能在这里按主题找到它们。</span></div>`;
    }
    return `<div class="tag-bar" aria-label="按标签筛选">
      <span class="tag-bar-label">标签</span>
      <button type="button" class="tag tag-button is-all${state.tag ? "" : " is-active"}" data-tag-filter="">全部<span class="count">${allIdeas.length}</span></button>
      ${counts
        .map(([tag, count]) => `<button type="button" class="tag tag-button${state.tag === tag ? " is-active" : ""}" data-tag-filter="${escapeHTML(tag)}">${escapeHTML(tag)}<span class="count">${count}</span></button>`)
        .join("")}
    </div>`;
  }

  function renderIdeas() {
    const ideas = visibleIdeas();
    const html = `
      <div class="page">
        <div class="page-head ideas-page-head">
          <div class="page-head-copy">
            <div class="eyebrow">IDEAS · PINBOARD</div>
            <h1 class="page-title">灵感<em>墙</em></h1>
            <p class="page-desc">把还没想清楚的事先钉在这里。按标签或时间，随时找回那些一闪而过的念头。</p>
          </div>
          <div class="page-head-actions">
            <button type="button" class="btn btn-clay" data-new-idea aria-label="新建灵感" title="新建灵感">${icon("plus")}<span>新灵感</span></button>
          </div>
        </div>

        ${toolbarHTML(ideas)}
        ${tagsHTML()}

        <div class="ideas-toolbar-meta">
          <span class="ideas-hint">${icon("grip")}按住卡片右上角的手柄可拖动 · 点击卡片可修改</span>
          <span class="ideas-actions">
            <button type="button" class="text-button" data-arrange-ideas>${icon("shuffle")}自动整理</button>
          </span>
        </div>

        <div class="ideas-board-wrap">
          <div class="ideas-board" id="ideas-board">
            ${ideas.length ? ideas.map((idea, index) => cardHTML(idea, index)).join("") : emptyBoardHTML()}
          </div>
        </div>
      </div>`;
    return {
      html,
      mount(view) {
        bindIdeas(view);
      },
      cleanup() {
        if (boardObserver) {
          boardObserver.disconnect();
          boardObserver = null;
        }
        if (resizeTimer) window.clearTimeout(resizeTimer);
        if (state.searchTimer) {
          window.clearTimeout(state.searchTimer);
          state.searchTimer = 0;
        }
      },
    };
  }

  function updateToolbarState(view) {
    const count = view.querySelector("#ideas-count");
    const ideas = visibleIdeas();
    if (count) count.textContent = String(ideas.length);
    const clearButton = view.querySelector(".toolbar [data-clear-idea-filters]");
    if (clearButton) clearButton.style.display = hasFilters() ? "" : "none";
    view.querySelectorAll("[data-tag-filter]").forEach((button) => {
      const tag = button.dataset.tagFilter || null;
      button.classList.toggle("is-active", tag === state.tag || (!tag && !state.tag));
    });
    const timeButton = view.querySelector("#idea-time-filter");
    const timeLabel = view.querySelector("#idea-time-label");
    if (timeButton) timeButton.classList.toggle("is-active", Boolean(state.start || state.end));
    if (timeLabel) timeLabel.textContent = state.start || state.end ? formatRange(state.start, state.end, { withYear: false }) : "全部时间";
    const basisButtons = view.querySelectorAll("[data-time-basis]");
    basisButtons.forEach((button) => button.classList.toggle("is-active", button.dataset.timeBasis === state.timeBasis));
  }

  function updateBoard(view) {
    const board = view.querySelector("#ideas-board");
    if (!board) return;
    const ideas = visibleIdeas();
    board.innerHTML = ideas.length ? ideas.map((idea, index) => cardHTML(idea, index)).join("") : emptyBoardHTML();
    updateToolbarState(view);
    bindCards(view);
    syncTagBar(view);
    window.requestAnimationFrame(() => layoutBoard(view, false));
  }

  function syncTagBar(view) {
    const bar = view.querySelector(".tag-bar");
    if (!bar) return;
    bar.outerHTML = tagsHTML();
  }

  function layoutBoard(view, animate = false) {
    const board = view.querySelector("#ideas-board");
    if (!board) return;
    const cards = [...board.querySelectorAll(".idea-card")];
    if (!cards.length) {
      board.style.height = "";
      return;
    }
    const width = board.clientWidth;
    if (window.innerWidth <= 840) {
      cards.forEach((card) => {
        card.style.visibility = "visible";
        card.classList.remove("is-unpositioned");
      });
      board.style.height = "";
      return;
    }
    const cardWidth = cards[0].offsetWidth || 300;
    const gapX = 22;
    const gapY = 22;
    const columns = Math.max(1, Math.floor((width + gapX) / (cardWidth + gapX)));
    const totalWidth = columns * cardWidth + (columns - 1) * gapX;
    const offsetX = Math.max(0, (width - totalWidth) / 2);
    const columnHeights = new Array(columns).fill(0);
    const updates = [];
    let height = 0;

    const records = cards
      .map((card) => {
        const stored = SY.store.getIdea(card.dataset.ideaId);
        if (!stored) return null;
        return {
          card,
          stored,
          cardHeight: card.offsetHeight || 210,
          positioned: Number.isFinite(stored.x) && Number.isFinite(stored.y),
        };
      })
      .filter(Boolean);

    const needsReflow = records.some(
      (record) => record.positioned && (record.stored.x < 0 || record.stored.x + cardWidth > width + 2)
    );
    if (needsReflow) {
      arrangeIdeas(view);
      return;
    }

    // 先把已有卡片占用的列高算进来，新卡片才不会叠在旧卡片上面。
    records.forEach((record) => {
      if (!record.positioned) return;
      const maxX = Math.max(0, width - cardWidth);
      if (record.stored.x > maxX || record.stored.x < 0) {
        record.stored.x = Math.min(maxX, Math.max(0, record.stored.x));
        record.card.style.left = `${Math.round(record.stored.x)}px`;
        record.card.style.top = `${Math.round(record.stored.y)}px`;
        updates.push({ id: record.stored.id, x: record.stored.x, y: record.stored.y, z: record.stored.z || 0 });
      }
      const nearestColumn = Math.max(
        0,
        Math.min(columns - 1, Math.round((record.stored.x - offsetX) / (cardWidth + gapX)))
      );
      columnHeights[nearestColumn] = Math.max(
        columnHeights[nearestColumn],
        record.stored.y + record.cardHeight + gapY
      );
      height = Math.max(height, record.stored.y + record.cardHeight);
      record.card.style.visibility = "visible";
      record.card.classList.remove("is-unpositioned");
      if (animate) {
        record.card.classList.add("no-drag-move");
        record.card.style.left = `${Math.round(record.stored.x)}px`;
        record.card.style.top = `${Math.round(record.stored.y)}px`;
        window.setTimeout(() => record.card.classList.remove("no-drag-move"), 320);
      }
    });

    records.forEach((record) => {
      if (record.positioned) return;
      let column = 0;
      for (let c = 1; c < columns; c += 1) {
        if (columnHeights[c] < columnHeights[column]) column = c;
      }
      const x = Math.round(offsetX + column * (cardWidth + gapX));
      const y = Math.round(columnHeights[column]);
      columnHeights[column] += record.cardHeight + gapY;
      record.card.style.left = `${x}px`;
      record.card.style.top = `${y}px`;
      record.card.style.visibility = "visible";
      record.card.classList.remove("is-unpositioned");
      record.stored.x = x;
      record.stored.y = y;
      updates.push({ id: record.stored.id, x, y, z: record.stored.z || 0 });
      height = Math.max(height, y + record.cardHeight);
    });

    if (updates.length) SY.store.updateIdeaPositions(updates);
    board.style.height = `${Math.max(420, Math.ceil(height + 34))}px`;
  }

  function arrangeIdeas(view, { persist = true } = {}) {
    const board = view.querySelector("#ideas-board");
    if (!board) return;
    const cards = [...board.querySelectorAll(".idea-card")];
    if (!cards.length || window.innerWidth <= 840) return;
    const width = board.clientWidth;
    const cardWidth = cards[0].offsetWidth || 300;
    const gapX = 22;
    const gapY = 22;
    const columns = Math.max(1, Math.floor((width + gapX) / (cardWidth + gapX)));
    const totalWidth = columns * cardWidth + (columns - 1) * gapX;
    const offsetX = Math.max(0, (width - totalWidth) / 2);
    const columnHeights = new Array(columns).fill(0);
    const sorted = [...cards].sort((a, b) => {
      const ideaA = SY.store.getIdea(a.dataset.ideaId);
      const ideaB = SY.store.getIdea(b.dataset.ideaId);
      return new Date(ideaB.updatedAt) - new Date(ideaA.updatedAt);
    });
    const updates = [];
    let height = 0;
    sorted.forEach((card) => {
      let column = 0;
      for (let c = 1; c < columns; c += 1) {
        if (columnHeights[c] < columnHeights[column]) column = c;
      }
      const cardHeight = card.offsetHeight || 210;
      const x = Math.round(offsetX + column * (cardWidth + gapX));
      const y = Math.round(columnHeights[column]);
      columnHeights[column] += cardHeight + gapY;
      card.classList.add("no-drag-move");
      card.style.left = `${x}px`;
      card.style.top = `${y}px`;
      card.style.visibility = "visible";
      updates.push({ id: card.dataset.ideaId, x, y });
      height = Math.max(height, y + cardHeight);
      window.setTimeout(() => card.classList.remove("no-drag-move"), 340);
    });
    board.style.height = `${Math.max(420, Math.ceil(height + 34))}px`;
    if (persist) SY.store.updateIdeaPositions(updates);
  }

  function bindCards(view) {
    const board = view.querySelector("#ideas-board");
    if (!board) return;
    board.querySelectorAll(".idea-card").forEach((card) => {
      const grip = card.querySelector("[data-idea-grip]");
      if (!grip) return;
      grip.addEventListener("pointerdown", (event) => {
        if (window.innerWidth <= 840 || event.button !== 0) return;
        event.preventDefault();
        event.stopPropagation();
        const id = card.dataset.ideaId;
        const startX = event.clientX;
        const startY = event.clientY;
        const startLeft = parseFloat(card.style.left) || 0;
        const startTop = parseFloat(card.style.top) || 0;
        const boardWidth = board.clientWidth;
        const cardWidth = card.offsetWidth;
        let moved = false;
        card.classList.add("is-dragging");
        card.style.visibility = "visible";
        const previousZ = card.style.zIndex;
        card.style.zIndex = "999";
        grip.setPointerCapture(event.pointerId);

        const onMove = (moveEvent) => {
          const dx = moveEvent.clientX - startX;
          const dy = moveEvent.clientY - startY;
          if (Math.abs(dx) + Math.abs(dy) > 3) moved = true;
          const maxX = Math.max(0, boardWidth - cardWidth);
          const nextX = Math.min(maxX, Math.max(0, startLeft + dx));
          const nextTop = Math.max(0, startTop + dy);
          card.style.left = `${Math.round(nextX)}px`;
          card.style.top = `${Math.round(nextTop)}px`;
          board.style.height = `${Math.max(420, Math.round(nextTop + card.offsetHeight + 34))}px`;
        };

        const onUp = (upEvent) => {
          grip.removeEventListener("pointermove", onMove);
          grip.removeEventListener("pointerup", onUp);
          grip.removeEventListener("pointercancel", onUp);
          card.classList.remove("is-dragging");
          card.style.zIndex = previousZ;
          const x = parseFloat(card.style.left) || 0;
          const y = parseFloat(card.style.top) || 0;
          SY.store.updateIdeaPosition(id, x, y);
          let maxBottom = 0;
          board.querySelectorAll(".idea-card").forEach((item) => {
            const top = parseFloat(item.style.top) || 0;
            maxBottom = Math.max(maxBottom, top + item.offsetHeight);
          });
          board.style.height = `${Math.max(420, Math.ceil(maxBottom + 34))}px`;
          if (moved) upEvent.preventDefault();
        };

        grip.addEventListener("pointermove", onMove);
        grip.addEventListener("pointerup", onUp);
        grip.addEventListener("pointercancel", onUp);
      });

      grip.addEventListener("click", (event) => {
        event.preventDefault();
        event.stopPropagation();
      });
    });
  }

  function clearFilters(view) {
    state.query = "";
    state.tag = null;
    state.start = null;
    state.end = null;
    const search = view.querySelector("#ideas-search");
    if (search) search.value = "";
    updateBoard(view);
  }

  function bindIdeas(view) {
    const pageRoot = view.querySelector(".page") || view;
    pageRoot.addEventListener("click", (event) => {
      if (event.target.closest("[data-new-idea]")) {
        openIdeaModal(null);
        return;
      }
      const tagButton = event.target.closest("[data-tag-filter]");
      if (tagButton) {
        state.tag = tagButton.dataset.tagFilter || null;
        updateBoard(view);
        return;
      }
      if (event.target.closest("[data-clear-idea-filters]")) {
        clearFilters(view);
      }
    });

    const search = view.querySelector("#ideas-search");
    if (search) {
      search.addEventListener("input", () => {
        window.clearTimeout(state.searchTimer);
        state.searchTimer = window.setTimeout(() => {
          state.query = search.value;
          updateBoard(view);
        }, 160);
      });
    }

    view.querySelectorAll("[data-time-basis]").forEach((button) => {
      button.addEventListener("click", () => {
        state.timeBasis = button.dataset.timeBasis;
        updateBoard(view);
      });
    });

    view.querySelector("[data-time-filter]")?.addEventListener("click", (event) => {
      event.stopPropagation();
      const anchor = event.currentTarget;
      const marked = new Set(SY.store.ideas().map((idea) => SY.utils.dateKey(new Date(state.timeBasis === "created" ? idea.createdAt : idea.updatedAt))));
      SY.openRangePopover(anchor, {
        start: state.start,
        end: state.end,
        markedDates: marked,
        onApply(start, end) {
          state.start = start;
          state.end = end;
          updateBoard(view);
        },
      });
    });

    view.querySelector("[data-arrange-ideas]")?.addEventListener("click", () => {
      arrangeIdeas(view);
      SY.toast("卡片已按修改时间重新整理");
    });

    view.querySelector("#ideas-board")?.addEventListener("click", (event) => {
      const edit = event.target.closest("[data-idea-edit]");
      const del = event.target.closest("[data-idea-delete]");
      if (edit) {
        event.stopPropagation();
        openIdeaModal(edit.closest(".idea-card").dataset.ideaId);
        return;
      }
      if (del) {
        event.stopPropagation();
        deleteIdeaWithConfirm(del.closest(".idea-card").dataset.ideaId, () => SY.renderRoute({ preserveScroll: true }));
        return;
      }
      if (event.target.closest("[data-idea-grip]")) return;
      const card = event.target.closest(".idea-card");
      if (card) openIdeaModal(card.dataset.ideaId);
    });

    view.querySelector("#ideas-board")?.addEventListener("keydown", (event) => {
      if (event.key !== "Enter" && event.key !== " ") return;
      if (event.target.closest("button")) return;
      const card = event.target.closest(".idea-card");
      if (!card) return;
      event.preventDefault();
      openIdeaModal(card.dataset.ideaId);
    });

    bindCards(view);
    window.requestAnimationFrame(() => layoutBoard(view, false));
    boardObserver = new ResizeObserver(
      SY.utils.debounce(() => {
        if (window.innerWidth <= 840) return;
        layoutBoard(view, false);
      }, 180)
    );
    boardObserver.observe(view.querySelector("#ideas-board"));
  }

  function deleteIdeaWithConfirm(id, onChange) {
    const idea = SY.store.getIdea(id);
    if (!idea) return;
    SY.confirmDialog({
      title: "从墙上取下这张卡片？",
      message: `将删除灵感<strong>「${escapeHTML(idea.title || "未命名灵感")}」</strong>，删除后无法恢复。`,
      confirmText: "删除卡片",
    }).then((confirmed) => {
      if (!confirmed) return;
      SY.store.deleteIdea(id);
      if (onChange) onChange();
      SY.toast("灵感卡片已删除");
    });
  }

  function openIdeaModal(id) {
    const existing = id ? SY.store.getIdea(id) : null;
    if (id && !existing) return;
    let selectedTags = [...(existing?.tags || [])];
    let selectedColor = existing?.color || "peach";
    const allTags = tagCounts(SY.store.ideas()).map(([tag]) => tag);

    const modal = SY.openModal({
      labelledBy: "idea-modal-title",
      html: `
        <div class="modal-head">
          <div>
            <div class="modal-kicker">${existing ? "EDIT AN IDEA" : "A NEW SPARK"}</div>
            <h2 class="modal-title" id="idea-modal-title">${existing ? "修改这张灵感" : "接住一个念头"}</h2>
            <p class="modal-sub">${existing ? "不必写得完整，让它保持此刻的样子就好。" : "一句话就够。先记下来，之后再慢慢长大。"}</p>
          </div>
          <button type="button" class="modal-close" data-modal-close aria-label="关闭">${icon("x")}</button>
        </div>
        <div class="field">
          <label class="field-label" for="idea-title">标题 <span class="optional">可以留空</span></label>
          <input class="input is-title" type="text" id="idea-title" maxlength="80" value="${escapeHTML(existing?.title || "")}" placeholder="给这个念头起一个名字" autofocus>
        </div>
        <div class="field">
          <label class="field-label" for="idea-content">内容 <span class="optional"><span id="idea-word-count">${countWords(existing?.content || "")}</span> 字</span></label>
          <textarea id="idea-content" maxlength="12000" placeholder="它可能是……">${escapeHTML(existing?.content || "")}</textarea>
        </div>
        <div class="field">
          <label class="field-label">标签 <span class="optional">按 Enter 添加</span></label>
          <div class="tag-editor" id="idea-tag-editor">
            <span class="tag-list" id="idea-tag-list" style="display:contents"></span>
            <input class="tag-input" id="idea-tag-input" type="text" maxlength="18" placeholder="输入标签，按 Enter..." aria-label="添加标签">
          </div>
          <div class="tag-suggestions" id="idea-tag-suggestions">
            <span class="label">常用：</span>
          </div>
        </div>
        <div class="field-row">
          <div class="field">
            <label class="field-label">卡片颜色</label>
            <div class="color-picker" id="idea-colors">
              ${COLORS.map((color) => `<button type="button" class="color-swatch${color === selectedColor ? " is-active" : ""}" data-color="${color}" aria-label="${color}" title="${color}"></button>`).join("")}
            </div>
          </div>
          <div class="field">
            ${existing ? `<label class="field-label">时间</label><div class="modal-timestamps" style="margin-top:5px"><span>${icon("clock")}创建 ${formatDateTime(existing.createdAt)}</span><span>${icon("edit")}修改 ${formatDateTime(existing.updatedAt)}</span></div>` : `<label class="field-label">会被记住</label><div style="color:var(--faint);font-size:10px;line-height:1.8">创建时间与最近修改时间<br>都会自动显示在卡片底部</div>`}
          </div>
        </div>
        <div class="modal-foot">
          <div class="left-actions">
            ${existing ? `<button type="button" class="btn btn-ghost btn-sm danger-link" data-delete-idea-modal>${icon("trash")}删除</button>` : ""}
          </div>
          <div class="right-actions">
            <button type="button" class="btn btn-ghost" data-modal-close>取消</button>
            <button type="button" class="btn btn-clay" data-save-idea>${icon(existing ? "check" : "plus")}${existing ? "保存修改" : "钉上灵感墙"}</button>
          </div>
        </div>`,
      onMount(panel, close) {
        const titleInput = panel.querySelector("#idea-title");
        const contentInput = panel.querySelector("#idea-content");
        const tagInput = panel.querySelector("#idea-tag-input");
        const tagList = panel.querySelector("#idea-tag-list");
        const suggestions = panel.querySelector("#idea-tag-suggestions");
        const wordCount = panel.querySelector("#idea-word-count");

        const renderTags = () => {
          tagList.innerHTML = selectedTags
            .map(
              (tag) => `<span class="tag">${escapeHTML(tag)}<button type="button" data-remove-tag="${escapeHTML(tag)}" aria-label="移除标签 ${escapeHTML(tag)}">${icon("x")}</button></span>`
            )
            .join("");
          const available = allTags.filter((tag) => !selectedTags.includes(tag)).slice(0, 6);
          suggestions.innerHTML = `<span class="label">常用：</span>${available.map((tag) => `<button type="button" data-suggest-tag="${escapeHTML(tag)}">${escapeHTML(tag)}</button>`).join("") || '<span class="label">还没有其他标签</span>'}`;
        };

        const addTag = (raw) => {
          const tag = String(raw || "").trim().replace(/^#/, "");
          if (!tag) return;
          if (!selectedTags.includes(tag) && selectedTags.length < 8) selectedTags.push(tag);
          tagInput.value = "";
          renderTags();
        };

        tagList.addEventListener("click", (event) => {
          const remove = event.target.closest("[data-remove-tag]");
          if (!remove) return;
          selectedTags = selectedTags.filter((tag) => tag !== remove.dataset.removeTag);
          renderTags();
        });
        tagInput.addEventListener("keydown", (event) => {
          if (event.key === "Enter" || event.key === "," || event.key === "，") {
            event.preventDefault();
            addTag(tagInput.value);
          } else if (event.key === "Backspace" && !tagInput.value && selectedTags.length) {
            selectedTags.pop();
            renderTags();
          }
        });
        tagInput.addEventListener("blur", () => {
          if (tagInput.value.trim()) addTag(tagInput.value);
        });
        suggestions.addEventListener("click", (event) => {
          const button = event.target.closest("[data-suggest-tag]");
          if (button) addTag(button.dataset.suggestTag);
        });
        contentInput.addEventListener("input", () => {
          wordCount.textContent = String(countWords(contentInput.value));
        });

        panel.querySelector("#idea-colors").addEventListener("click", (event) => {
          const swatch = event.target.closest("[data-color]");
          if (!swatch) return;
          selectedColor = swatch.dataset.color;
          panel.querySelectorAll(".color-swatch").forEach((item) => item.classList.toggle("is-active", item === swatch));
        });

        panel.querySelector("[data-save-idea]").addEventListener("click", () => {
          const title = titleInput.value.trim();
          const content = contentInput.value.trim();
          if (!title && !content) {
            SY.toast("写下一句话，再把它钉上墙", "error");
            titleInput.focus();
            return;
          }
          const payload = { title, content, tags: selectedTags, color: selectedColor };
          if (existing) {
            SY.store.updateIdea(existing.id, payload);
            close();
            SY.renderRoute({ preserveScroll: true });
            SY.toast("灵感已更新");
          } else {
            const created = SY.store.addIdea(payload);
            const matches = ideaMatches(created);
            if (!matches) {
              state.query = "";
              state.tag = null;
              state.start = null;
              state.end = null;
            }
            close();
            SY.renderRoute({ preserveScroll: true });
            SY.toast("新灵感已经钉上墙");
            window.setTimeout(() => {
              const card = document.querySelector(`[data-idea-id="${created.id}"]`);
              if (!card) return;
              card.scrollIntoView({ behavior: "smooth", block: "center" });
              card.animate(
                [
                  { boxShadow: "0 0 0 0 rgba(195, 112, 75, 0.32), 0 16px 27px -24px rgba(55, 43, 25, 0.6)" },
                  { boxShadow: "0 0 0 5px rgba(195, 112, 75, 0.18), 0 24px 45px -30px rgba(55, 43, 25, 0.7)" },
                  { boxShadow: "0 0 0 0 rgba(195, 112, 75, 0), 0 16px 27px -24px rgba(55, 43, 25, 0.6)" },
                ],
                { duration: 1400, easing: "ease-out" }
              );
            }, 180);
          }
        });

        if (existing) {
          panel.querySelector("[data-delete-idea-modal]")?.addEventListener("click", async () => {
            const confirmed = await SY.confirmDialog({
              title: "从墙上取下这张卡片？",
              message: `将删除灵感<strong>「${escapeHTML(existing.title || "未命名灵感")}」</strong>，删除后无法恢复。`,
              confirmText: "删除卡片",
            });
            if (!confirmed) return;
            SY.store.deleteIdea(existing.id);
            close();
            SY.renderRoute({ preserveScroll: true });
            SY.toast("灵感卡片已删除");
          });
        }

        renderTags();
        window.setTimeout(() => {
          if (!existing?.title) contentInput.focus();
        }, 10);
      },
    });
    return modal;
  }

  SY.pages = SY.pages || {};
  SY.pages.ideas = renderIdeas;
  SY.pages.openIdeaModal = openIdeaModal;
})();
