/* 独白 · 应用壳、路由与数据管理 */
(function () {
  "use strict";

  const SY = window.ShiYe;
  const { icon, escapeHTML, formatMonthDay, weekdayCN, todayKey, countWords, formatCompactNumber, downloadFile } = SY.utils;
  const { store } = SY;

  const routeTable = {
    "/": { title: "独白 · 日记与灵感", active: "home", render: () => SY.pages.home() },
    "/diary": { title: "实时记录 · 独白", active: "diary", render: (context) => SY.pages.diaryLive(context) },
    "/diary/live": { title: "实时记录 · 独白", active: "diary", render: (context) => SY.pages.diaryLive(context) },
    "/diary/archive": { title: "日记概览 · 独白", active: "diary", render: (context) => SY.pages.diaryArchive(context) },
    "/diary/stats": { title: "数据统计 · 独白", active: "diary", render: (context) => SY.pages.diaryStats(context) },
    "/windows": { title: "今日窗格 · 独白", active: "windows", render: (context) => SY.pages.windows(context) },
    "/ideas": { title: "灵感墙 · 独白", active: "ideas", render: (context) => SY.pages.ideas(context) },
  };

  const THEME_KEY = "duibai.theme.v1";
  const THEMES = [
    { id: "warm", name: "暖茶", desc: "奶油纸与陶土", colors: ["#f3eee3", "#c3704b", "#7b8a6c"] },
    { id: "mist", name: "雾蓝", desc: "清冷的海雾", colors: ["#e8eef0", "#5d7f88", "#7d8d84"] },
    { id: "moss", name: "苔绿", desc: "雨后的植物园", colors: ["#edf0e6", "#7b8a5b", "#a37755"] },
    { id: "blush", name: "烟粉", desc: "旧信纸与玫瑰", colors: ["#f5ebe9", "#b46770", "#8d7b66"] },
  ];

  let currentCleanup = null;

  function getTheme() {
    try {
      const saved = window.localStorage.getItem(THEME_KEY);
      if (THEMES.some((theme) => theme.id === saved)) return saved;
    } catch (error) {
      /* noop */
    }
    const current = document.documentElement.dataset.theme;
    return THEMES.some((theme) => theme.id === current) ? current : "warm";
  }

  function applyTheme(id, announce = false) {
    const theme = THEMES.find((item) => item.id === id) || THEMES[0];
    document.documentElement.dataset.theme = theme.id;
    try {
      window.localStorage.setItem(THEME_KEY, theme.id);
    } catch (error) {
      /* noop */
    }
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", theme.colors[0]);
    if (announce) SY.toast(`已切换为「${theme.name}」色系`);
  }

  function openThemePicker(anchor) {
    const active = getTheme();
    const html = `
      <div class="theme-popover-head">
        <div><strong>选择色系</strong><span>换一种纸面的温度</span></div>
        <button type="button" class="theme-close" data-theme-close aria-label="关闭">${icon("x")}</button>
      </div>
      <div class="theme-list" role="radiogroup" aria-label="网页色系">
        ${THEMES.map(
          (theme) => `<button type="button" class="theme-option${theme.id === active ? " is-active" : ""}" data-theme-choice="${theme.id}" role="radio" aria-checked="${theme.id === active}">
            <span class="theme-swatch" aria-hidden="true" style="--sw1:${theme.colors[0]};--sw2:${theme.colors[1]};--sw3:${theme.colors[2]}"></span>
            <span class="theme-option-copy"><strong>${theme.name}</strong><small>${theme.desc}</small></span>
            <span class="theme-check">${icon("check")}</span>
          </button>`
        ).join("")}
      </div>`;
    SY.openPopover(anchor, html, {
      align: "right",
      className: "theme-popover",
      onMount(element, close) {
        element.addEventListener("click", (event) => {
          if (event.target.closest("[data-theme-close]")) {
            close();
            return;
          }
          const choice = event.target.closest("[data-theme-choice]");
          if (!choice) return;
          applyTheme(choice.dataset.themeChoice, true);
          close();
        });
      },
    });
  }

  function parseRoute() {
    const raw = window.location.hash.replace(/^#/, "");
    if (!raw) return "/";
    const path = raw.split("?")[0];
    return path.startsWith("/") ? path : `/${path}`;
  }

  function resolveRoute(path) {
    const windowDay = path.match(/^\/windows\/day\/(\d{4}-\d{2}-\d{2})$/);
    if (windowDay) {
      return {
        title: `${formatMonthDay(windowDay[1], false)} · 今日窗格 · 独白`,
        active: "windows",
        render: (context) => SY.pages.windows({ ...context, date: windowDay[1] }),
      };
    }
    return routeTable[path] || routeTable["/"];
  }

  function headerHTML(active) {
    const today = todayKey();
    return `
      <div class="header-inner">
        <a class="brand" href="#/" aria-label="独白首页">
          <span class="brand-mark" aria-hidden="true">独</span>
          <span class="brand-name"><strong>独白</strong><span>MONOLOGUE · PRIVATE NOTES</span></span>
        </a>
        <nav class="header-nav" aria-label="主导航">
          <a class="nav-link${active === "diary" ? " is-active" : ""}" href="#/diary/live"${active === "diary" ? ' aria-current="page"' : ""}>${icon("book")}<span>日记</span></a>
          <a class="nav-link${active === "windows" ? " is-active" : ""}" href="#/windows"${active === "windows" ? ' aria-current="page"' : ""}>${icon("window")}<span>窗格</span></a>
          <a class="nav-link${active === "ideas" ? " is-active" : ""}" href="#/ideas"${active === "ideas" ? ' aria-current="page"' : ""}>${icon("spark")}<span>灵感</span></a>
        </nav>
        <span class="header-spacer"></span>
        <div class="header-date"><span class="dot"></span><strong>${formatMonthDay(today, false)}</strong><span>${weekdayCN(today, true)}</span></div>
        <div class="header-tools">
          <button type="button" class="icon-btn" id="theme-button" data-theme-toggle aria-label="切换色系" title="切换色系" aria-haspopup="dialog">${icon("palette")}</button>
          <button type="button" class="icon-btn" id="header-data-button" data-open-data aria-label="数据与备份" title="数据与备份">${icon("layers")}</button>
        </div>
      </div>`;
  }

  function syncHeaderScroll() {
    const header = document.getElementById("site-header");
    if (!header) return;
    header.classList.toggle("is-scrolled", window.scrollY > 5);
  }

  function demoBannerHTML() {
    const meta = store.meta();
    const hasDemo = store.entries().some((entry) => entry.demo) || store.ideas().some((idea) => idea.demo);
    if (!meta.demo || meta.demoDismissed || !hasDemo) return "";
    return `<div class="demo-banner" id="demo-banner" role="note">
      <span>当前含示例记录，帮你快速了解独白 ·</span>
      <button type="button" data-clear-demo>清除示例</button>
      <button type="button" class="close" data-dismiss-demo aria-label="隐藏提示">${icon("x")}</button>
    </div>`;
  }

  function syncDemoPill() {
    const existing = document.getElementById("demo-banner");
    if (existing) existing.remove();
    const html = demoBannerHTML();
    if (!html) return;
    const header = document.getElementById("site-header");
    if (header) header.insertAdjacentHTML("afterend", html);
  }

  function renderRoute(options = {}) {
    const preserveScroll = Boolean(options && options.preserveScroll);
    const previousScroll = window.scrollY;
    const path = parseRoute();
    const route = resolveRoute(path);
    const header = document.getElementById("site-header");
    const view = document.getElementById("view");
    if (!header || !view) return;

    if (typeof currentCleanup === "function") {
      try {
        currentCleanup();
      } catch (error) {
        /* noop */
      }
      currentCleanup = null;
    }
    SY.closePopover();
    if (typeof SY.closeAllModals === "function") SY.closeAllModals();

    document.title = route.title;
    header.innerHTML = headerHTML(route.active);
    const result = route.render({ path });
    if (typeof result === "string") {
      view.innerHTML = result;
    } else if (result && typeof result.html === "string") {
      view.innerHTML = result.html;
      if (typeof result.mount === "function") {
        result.mount(view);
      }
      currentCleanup = result.cleanup || null;
    } else {
      view.innerHTML = `<div class="page"><div class="empty-state"><h3>页面走丢了</h3><p>返回首页，重新选择一个入口。</p><a class="btn btn-primary" href="#/">回到首页</a></div></div>`;
    }

    syncDemoPill();
    syncHeaderScroll();
    if (preserveScroll) {
      window.scrollTo({ top: previousScroll, behavior: "auto" });
    } else {
      window.scrollTo({ top: 0, behavior: "auto" });
    }
    if (!view.contains(document.activeElement)) {
      view.focus({ preventScroll: true });
    }
  }

  function openDataModal() {
    const entries = store.entries();
    const ideas = store.ideas();
    const totalWords = entries.reduce((sum, entry) => sum + countWords(entry.content), 0);
    const windowCount = Object.keys(store.panes()).length;
    const hasDemo = entries.some((entry) => entry.demo) || ideas.some((idea) => idea.demo);

    const modal = SY.openModal({
      className: "",
      labelledBy: "data-title",
      html: `
        <div class="modal-head">
          <div>
            <div class="modal-kicker">YOUR LITTLE ARCHIVE</div>
            <h2 class="modal-title" id="data-title">数据与备份</h2>
            <p class="modal-sub">所有内容只保存在这台设备的浏览器里。定期导出一份备份，会让记录更安心。</p>
          </div>
          <button type="button" class="modal-close" data-modal-close aria-label="关闭">${icon("x")}</button>
        </div>

        <div class="data-stats">
          <div class="data-stat"><strong>${entries.length}</strong><span>日记片段</span></div>
          <div class="data-stat"><strong>${formatCompactNumber(totalWords)}</strong><span>累计字数</span></div>
          <div class="data-stat"><strong>${ideas.length}</strong><span>灵感卡片</span></div>
          <div class="data-stat"><strong>${windowCount}</strong><span>今日窗格</span></div>
        </div>

        <div class="data-action">
          <span class="data-action-icon">${icon("download")}</span>
          <div class="data-action-copy"><strong>导出全部数据</strong><span>生成一份 JSON 备份文件，可随时恢复</span></div>
          <button type="button" class="btn btn-soft btn-sm" data-export>导出备份</button>
        </div>
        <div class="data-action">
          <span class="data-action-icon">${icon("upload")}</span>
          <div class="data-action-copy"><strong>从备份导入</strong><span>导入会替换当前所有日记与灵感</span></div>
          <button type="button" class="btn btn-soft btn-sm" data-import>选择文件</button>
          <input type="file" accept="application/json,.json" data-import-file hidden>
        </div>
        ${hasDemo ? `<div class="data-action">
          <span class="data-action-icon">${icon("leaf")}</span>
          <div class="data-action-copy"><strong>清除示例内容</strong><span>只删除最初载入的示例，保留你写下的内容</span></div>
          <button type="button" class="btn btn-soft btn-sm" data-clear-demo>清除示例</button>
        </div>` : ""}
        <div class="data-action">
          <span class="data-action-icon" style="color:#a44c39;background:#f5e3dc">${icon("trash")}</span>
          <div class="data-action-copy"><strong>清空所有数据</strong><span>不可撤销，建议先导出备份</span></div>
          <button type="button" class="btn btn-ghost btn-sm danger-link" data-clear-all>清空</button>
        </div>
        <p class="modal-sub" style="margin-top:16px;color:var(--faint);font-size:9px">独白 · v1.0　数据格式 ${store.all().version || 1}　记录即存在</p>`,
      onMount(panel, close) {
        panel.querySelector("[data-export]").addEventListener("click", () => {
          const now = new Date();
          const stamp = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, "0")}${String(now.getDate()).padStart(2, "0")}-${String(now.getHours()).padStart(2, "0")}${String(now.getMinutes()).padStart(2, "0")}`;
          downloadFile(`独白备份-${stamp}.json`, store.exportJSON(), "application/json;charset=utf-8");
          SY.toast("备份已导出");
        });

        const fileInput = panel.querySelector("[data-import-file]");
        panel.querySelector("[data-import]").addEventListener("click", () => fileInput.click());
        fileInput.addEventListener("change", () => {
          const file = fileInput.files && fileInput.files[0];
          if (!file) return;
          const reader = new FileReader();
          window.setTimeout(() => {
            fileInput.value = "";
          }, 0);
          reader.onload = async () => {
            try {
              const payload = JSON.parse(String(reader.result || "{}"));
              const confirmed = await SY.confirmDialog({
                title: "用备份替换现在的内容？",
                message: "导入后将变成备份文件里的日记与灵感，当前内容会被覆盖。此操作无法撤销。",
                confirmText: "导入并替换",
                danger: false,
              });
              if (!confirmed) return;
              const counts = store.importJSON(payload);
              if (SY.drafts) SY.drafts.clearAll();
              close();
              renderRoute();
              SY.toast(`已导入 ${counts.entries} 条日记、${counts.ideas} 张灵感、${counts.panes || 0} 扇窗格`);
            } catch (error) {
              SY.toast("无法读取这份备份，请检查文件格式", "error");
            }
          };
          reader.readAsText(file, "utf-8");
        });

        panel.querySelectorAll("[data-clear-demo]").forEach((button) => {
          button.addEventListener("click", async () => {
            const confirmed = await SY.confirmDialog({
              title: "清除示例记录？",
              message: "只会删除最初载入的示例日记和灵感卡片，你自己写下的内容不受影响。",
              confirmText: "清除示例",
            });
            if (!confirmed) return;
            store.clearDemo();
            close();
            renderRoute();
            SY.toast("示例内容已清除，可以开始写自己的了");
          });
        });

        panel.querySelector("[data-clear-all]").addEventListener("click", async () => {
          const confirmed = await SY.confirmDialog({
            title: "清空所有记录？",
            message: "所有日记和灵感卡片都会被永久删除，无法恢复。如果还想留住它们，请先导出备份。",
            confirmText: "全部清空",
          });
          if (!confirmed) return;
          store.clearAll();
          if (SY.drafts) SY.drafts.clearAll();
          close();
          renderRoute();
          SY.toast("已清空所有记录");
        });
      },
    });
    if (!modal) return;
  }

  function handleGlobalClick(event) {
    const themeButton = event.target.closest("[data-theme-toggle]");
    if (themeButton) {
      event.preventDefault();
      openThemePicker(themeButton);
      return;
    }

    const dataButton = event.target.closest("[data-open-data]");
    if (dataButton) {
      event.preventDefault();
      openDataModal();
      return;
    }

    if (event.target.closest("[data-dismiss-demo]")) {
      store.dismissDemo();
      syncDemoPill();
      return;
    }

    if (event.target.closest("#demo-banner [data-clear-demo]")) {
      const demoEntries = store.entries().filter((entry) => entry.demo).length;
      const demoIdeas = store.ideas().filter((idea) => idea.demo).length;
      SY.confirmDialog({
        title: "清除示例记录？",
        message: `将删除 <strong>${demoEntries} 条示例日记</strong>和 <strong>${demoIdeas} 张示例灵感</strong>，你之后写下的内容会保留。`,
        confirmText: "清除示例",
      }).then((confirmed) => {
        if (!confirmed) return;
        store.clearDemo();
        renderRoute();
        SY.toast("示例内容已清除");
      });
    }
  }

  function init() {
    store.init();
    applyTheme(getTheme());
    const footerButton = document.getElementById("open-data");
    if (footerButton) footerButton.addEventListener("click", openDataModal);
    document.addEventListener("click", handleGlobalClick);
    window.addEventListener("scroll", syncHeaderScroll, { passive: true });
    window.addEventListener("hashchange", () => renderRoute());

    if (!window.location.hash) {
      window.history.replaceState(null, "", "#/");
    }
    renderRoute();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }

  SY.renderRoute = renderRoute;
  SY.openDataModal = openDataModal;
})();
