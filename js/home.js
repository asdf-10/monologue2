/* 独白 · 首页 */
(function () {
  "use strict";

  const SY = window.ShiYe;
  const { icon, todayKey, countWords, formatMonthDay, weekdayCN } = SY.utils;

  function renderHome() {
    const entries = SY.store.entries();
    const ideas = SY.store.ideas();
    const today = todayKey();
    const todayEntries = entries.filter((entry) => entry.date === today);
    const todayWords = todayEntries.reduce((sum, entry) => sum + countWords(entry.content), 0);
    const dateLabel = `${formatMonthDay(today, false)} · ${weekdayCN(today, true)}`;

    return `
      <section class="home">
        <div class="home-intro">
          <div class="eyebrow">A QUIET PLACE FOR WORDS</div>
          <h1 class="home-title home-title-long">把心事，<br><span class="accent">写成一场独白。</span></h1>
          <p class="home-lede">
            这里没有观众，也不必写得完整。<br>
            <span class="muted">日记留给时间，灵感留给未来的自己。</span>
          </p>

          <div class="home-tally" aria-label="今日概览">
            <div class="tally-item">
              <strong>${String(todayEntries.length).padStart(2, "0")}</strong>
              <span>今日记录</span>
            </div>
            <div class="tally-item">
              <strong>${todayWords.toLocaleString("zh-CN")}</strong>
              <span>今日字数</span>
            </div>
            <div class="tally-item">
              <strong>${String(ideas.length).padStart(2, "0")}</strong>
              <span>灵感卡片</span>
            </div>
          </div>

          <div class="home-hint">
            <span class="hand-line" aria-hidden="true"></span>
            ${dateLabel}，想从哪里开始？
          </div>
        </div>

        <div class="home-gallery">
          <a class="portal portal-diary" href="#/diary/live" data-character="记" aria-label="进入日记">
            <div class="portal-top">
              <span class="portal-index">01 / DIARY</span>
              <span class="portal-icon">${icon("book")}</span>
            </div>
            <div class="portal-content">
              <h2>写日记</h2>
              <p>打开就写，让此刻的时间替你留下一行小小的锚点。</p>
            </div>
            <div class="portal-foot">
              <div class="portal-tags">
                <span class="portal-tag">实时记录</span>
                <span class="portal-tag">回顾</span>
                <span class="portal-tag">统计</span>
              </div>
              <span class="portal-go">${icon("arrow-up-right")}</span>
            </div>
          </a>

          <a class="portal portal-idea" href="#/ideas" data-character="灵" aria-label="进入灵感卡片">
            <div class="portal-top">
              <span class="portal-index">02 / IDEAS</span>
              <span class="portal-icon">${icon("spark")}</span>
            </div>
            <div class="portal-content">
              <h2>记灵感</h2>
              <p>接住一闪而过的念头，贴上标签，钉在属于你的灵感墙上。</p>
            </div>
            <div class="portal-foot">
              <div class="portal-tags">
                <span class="portal-tag">卡片</span>
                <span class="portal-tag">标签</span>
                <span class="portal-tag">随手拖动</span>
              </div>
              <span class="portal-go">${icon("arrow-up-right")}</span>
            </div>
          </a>
        </div>
      </section>`;
  }

  SY.pages = SY.pages || {};
  SY.pages.home = renderHome;
})();
