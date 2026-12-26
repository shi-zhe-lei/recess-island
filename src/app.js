(function (R) {
  'use strict';
  const { catalog, t, game, name, local, hint, sideName, icon, bars, points, tierName,
    modeName, levelName, scoreKey, isMatch, readBook, emptyBook } = R;
  const $ = selector => document.querySelector(selector);
  const app = $('#app'), layer = $('#layer'), notice = $('#notice');
  const prefKey = 'recess-island:preferences:1', scoreStore = 'recess-island:scores:1';
  const defaults = { lang: 'zh', sound: false, theme: 'auto', quality: 0, reduced: false, lowMenu: false, idle: 0, hearts: [] };
  const nightMedia = matchMedia('(prefers-color-scheme: dark)');
  const motionMedia = matchMedia('(prefers-reduced-motion: reduce)');
  const state = { tab: 'home', filter: 'all', tier: 0, list: 'best', pick: null };
  let onDismiss = null, previousFocus, toastTimer, audio;
  let persistent = true, damaged = false, pendingImport = null;
  R.pref = { ...defaults };
  R.book = emptyBook();

  function load() {
    try {
      const json = localStorage.getItem(prefKey);
      if (json) {
        const saved = JSON.parse(json);
        if (saved.lang === 'en') R.pref.lang = 'en';
        if (['light', 'dark'].includes(saved.theme)) R.pref.theme = saved.theme;
        if ([0, 1, 2, 3].includes(saved.quality)) R.pref.quality = saved.quality;
        if ([0, 3, 5, 10].includes(saved.idle)) R.pref.idle = saved.idle;
        for (const k of ['sound', 'reduced', 'lowMenu']) R.pref[k] = saved[k] === true;
        if (Array.isArray(saved.hearts)) R.pref.hearts = catalog.map(m => m.id).filter(id => saved.hearts.includes(id));
      }
    } catch (_) { /* Defaults remain usable with blocked or damaged storage. */ }
    try {
      const saved = localStorage.getItem(scoreStore);
      if (saved) {
        try { R.book = readBook(JSON.parse(saved), catalog); }
        catch (_) { damaged = true; } // Preserve the original until an explicit restore or reset.
      }
      localStorage.setItem(prefKey, JSON.stringify(R.pref));
    } catch (_) { persistent = false; }
  }
  function save(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (_) {
      persistent = false;
      return false;
    }
  }
  function savePref() { save(prefKey, R.pref); }
  function storageWarning() {
    if (!persistent) return t('浏览器无法写入本机存储。请在关闭前导出成绩。', 'Storage is unavailable. Export results before closing this page.');
    if (damaged) return t('原有成绩无法读取，新成绩暂存在此页面。请导出后再恢复或清空。', 'Saved data is unreadable. New scores are temporary. Export before restoring or clearing.');
    return '';
  }
  function warning() {
    const message = storageWarning();
    return message ? `<p class="warning">${icon('alert', 20)}${message}</p>` : '';
  }
  function record(meta, mode, level, a, b) {
    // A second tab may have completed a round since this one opened.
    if (persistent && !damaged) {
      try {
        const current = localStorage.getItem(scoreStore);
        try { R.book = current ? readBook(JSON.parse(current), catalog) : emptyBook(); }
        catch (_) { damaged = true; }
      } catch (_) { persistent = false; }
    }
    const best = R.addResult(R.book, meta, mode, level, a, b);
    if (persistent && !damaged) save(scoreStore, R.book);
    return best;
  }
  function layoutScale() {
    // Large interactive panels can report their full 4K resolution at 100% scaling.
    const scale = Math.max(1, Math.min(2.5, window.innerWidth / 1800, window.innerHeight / 940));
    document.documentElement.style.setProperty('--panel-scale', String(Math.round(scale * 100) / 100));
  }
  function applyPrefs() {
    R.dark = R.pref.theme === 'dark' || (R.pref.theme === 'auto' && nightMedia.matches);
    R.reduced = R.pref.reduced || motionMedia.matches;
    const html = document.documentElement;
    html.lang = t('zh-CN', 'en');
    html.dataset.theme = R.dark ? 'dark' : 'light';
    html.dataset.menu = R.pref.lowMenu ? 'bottom' : 'top';
    html.dataset.motion = R.reduced || R.pref.quality === 1 ? 'less' : 'full';
    document.title = t('课间岛 · 本地游戏大厅', 'Recess Island · Offline games');
    $('meta[name="theme-color"]').content = R.dark ? '#101d31' : '#f6fafb';
  }
  function toast(message) {
    clearTimeout(toastTimer);
    notice.textContent = message;
    notice.hidden = false;
    toastTimer = setTimeout(() => { notice.hidden = true; }, 2700);
  }
  function enableAudio() {
    if (!R.pref.sound) return;
    try {
      const Context = window.AudioContext || window.webkitAudioContext;
      if (!audio && Context) audio = new Context();
      if (audio && audio.state === 'suspended') audio.resume().catch(() => {});
    } catch (_) { /* Muted browsers can still play. */ }
  }
  function tone(kind = 'tap') {
    if (!R.pref.sound || !audio || audio.state !== 'running') return;
    const notes = { tap: [480], good: [590, 880], bad: [210, 155], win: [523, 659, 784, 1046], bounce: [330], ready: [720],
      note0: [392], note1: [494], note2: [587], note3: [784] };
    (notes[kind] || notes.tap).forEach((freq, i) => {
      const oscillator = audio.createOscillator(), gain = audio.createGain();
      const start = audio.currentTime + i * 0.085;
      oscillator.type = 'sine';
      oscillator.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.06, start + 0.009);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.16);
      oscillator.connect(gain); gain.connect(audio.destination);
      oscillator.start(start); oscillator.stop(start + 0.18);
    });
  }
  const asset = id => R.art[id] || `art/${id}.svg`;
  const label = (text) => `aria-label="${text}" title="${text}"`;
  const tool = (action, symbol, text, cls = '') =>
    `<button class="tool ${cls}" data-do="${action}" ${label(text)}>${icon(symbol, 23)}</button>`;
  const button = (action, text, symbol, cls = '', value = '') =>
    `<button class="btn ${cls}" data-do="${action}" data-value="${value}">${symbol ? icon(symbol) : ''}${text}</button>`;
  const checkFull = () => Boolean(document.fullscreenElement || document.webkitFullscreenElement);
  const soundButton = () => tool('sound', R.pref.sound ? 'speaker' : 'mute', R.pref.sound ? t('关闭声音', 'Mute') : t('开启声音', 'Enable sound'));
  const fullButton = () => tool('full', checkFull() ? 'shrink' : 'full', checkFull() ? t('退出全屏', 'Exit fullscreen') : t('全屏', 'Fullscreen'));
  const themeButton = () => tool('theme', R.dark ? 'sun' : 'moon', R.dark ? t('切换到浅色', 'Use light mode') : t('切换到夜间模式', 'Use dark mode'));
  const closeButton = () => tool('close', 'close', t('关闭', 'Close'), 'modal-close');
  const tierTag = tier => `<span class="tier tier-${tier}">${bars(tier)}${tierName(tier)}</span>`;
  const focusable = () => Array.from(layer.querySelectorAll('button:not(:disabled), a[href], input:not([hidden])'));
  function dialog(html, cls = '', close = dismiss, initial = '') {
    if (layer.hidden) previousFocus = document.activeElement;
    onDismiss = close;
    layer.hidden = false;
    document.body.classList.add('overlay');
    const behind = R.round ? $('#play') : app;
    layer.innerHTML = `<section class="modal ${cls}" role="dialog" aria-modal="true" aria-labelledby="dialog-title" tabindex="-1">${html}</section>`;
    const target = (initial && layer.querySelector(initial)) || layer.firstElementChild;
    target.focus({ preventScroll: true });
    behind.setAttribute('aria-hidden', 'true');
  }
  function dismiss() {
    if (layer.hidden) return;
    layer.hidden = true;
    layer.innerHTML = '';
    document.body.classList.remove('overlay');
    app.removeAttribute('aria-hidden');
    $('#play').removeAttribute('aria-hidden');
    onDismiss = null;
    if (previousFocus && previousFocus.isConnected) previousFocus.focus({ preventScroll: true });
    else if (!R.round) {
      const fallback = app.querySelector('[data-do="settings"]');
      if (fallback) fallback.focus({ preventScroll: true });
    }
  }
  function requestClose() { if (onDismiss) onDismiss(); }
  function leaveTab(tab) {
    state.tab = tab;
    state.filter = 'all';
    state.tier = 0;
    state.list = 'best';
    render();
    window.scrollTo(0, 0);
  }
  function header() {
    const tabs = [['home', 'joystick', t('游戏大厅', 'Games')], ['hearts', 'heart', t('我的收藏', 'Favorites')], ['scores', 'trophy', t('成绩簿', 'Scores')]];
    return `<header class="mast"><div class="wrap mast-inner">
      <button data-do="tab" data-value="home" class="brand">
        <img src="${asset('island')}" alt="" width="56" height="56">
        <span>${t('课间岛', 'Recess Island')}</span>
      </button>
      <nav aria-label="${t('主菜单', 'Main menu')}">${tabs.map(([id, ico, text]) =>
        `<button data-do="tab" data-value="${id}" aria-current="${state.tab === id ? 'page' : 'false'}">${icon(ico, 23)}${text}</button>`).join('')}</nav>
      <div class="tools">
        <button class="tool language" data-do="lang" lang="${t('en', 'zh-CN')}" ${label(t('Switch to English', '切换到中文'))}>${icon('language', 21)}${t('EN', '中文')}</button>
        <span class="divider"></span>${soundButton()}${themeButton()}${fullButton()}${tool('settings', 'settings', t('设置', 'Settings'))}
      </div>
    </div></header>`;
  }
  const categories = () => [
    ['all', 'grid', t('全部游戏', 'All games')], ['space', 'cube', '3D'], ['duo', 'duo', t('双人同屏', 'Two players')],
    ['puzzle', 'puzzle', t('益智', 'Puzzles')], ['speed', 'bolt', t('反应', 'Reflexes')], ['arcade', 'arcade', t('街机', 'Arcade')]
  ];
  function visibleGames() {
    return catalog.filter(m =>
      (state.tab !== 'hearts' || R.pref.hearts.includes(m.id)) &&
      (state.tier === 0 || m.tier === state.tier) &&
      (state.filter === 'all' || m.cat === state.filter || (state.filter === 'duo' && m.duo) ||
        (state.filter === 'space' && m.spatial)));
  }
  function banner(games) {
    const count = games.length, duo = games.filter(m => m.duo).length;
    const summary = count === catalog.length ?
      t(`${count} 款小游戏，单人闯关或双人同屏。`, `${count} games to play solo or with a classmate.`) :
      t(`已筛选 ${count} 款，其中 ${duo} 款支持双人同屏。`,
        `${count} ${count === 1 ? 'game' : 'games'} selected · ${duo} for two players.`);
    return `<section class="banner">
      <img src="${asset('bay')}${R.dark ? '#night' : ''}" alt="" class="bay">
      <div class="welcome">
        <h1>${t('今天玩点什么？', 'What shall we play?')}</h1>
        <p>${summary}</p>
        ${button('random', t('随机选一个', 'Surprise me'), 'random', 'shuffle')}
      </div>
    </section>`;
  }
  function filters() {
    return `<div class="filters">
      <div class="filter-list" role="group" aria-label="${t('游戏分类', 'Game categories')}">${categories().map(([id, symbol, text]) =>
        `<button data-do="category" data-value="${id}" aria-pressed="${state.filter === id}">${icon(symbol, 21)}${text}</button>`).join('')}
      </div>
      <button class="tier-button ${state.tier ? 'selected' : ''}" data-do="tiers">
        ${bars(state.tier)}${state.tier ? tierName(state.tier) : t('性能分级', 'Performance')}${icon('down', 17)}
      </button>
    </div>`;
  }
  function heart(id, active) {
    return `<button class="favorite" data-do="heart" data-value="${id}" aria-pressed="${active}" ${label((active ? t('取消收藏', 'Unfavorite ') : t('收藏', 'Favorite ')) + name(id))}>${icon('heart', 22, active)}</button>`;
  }
  function card(meta) {
    const { id, tier, duo } = meta;
    const category = categories().find(c => c[0] === meta.cat)[2];
    return `<article class="card">
      <button class="launch" data-do="pick" data-value="${id}">
        <span class="thumb"><img alt="" draggable="false" src="${asset(id)}">${meta.spatial ? `<span class="spatial-tag">${icon('cube', 16)}3D</span>` : ''}</span>
        <span class="card-content">
          <span class="card-name">${name(id)}</span>
          <span class="meta" data-small="${duo ? t('1–2 人', '1–2P') : t('1 人', '1P')}">${icon(duo ? 'duo' : 'solo', 18)}${duo ? t('1–2 人', '1–2 players') : t('1 人', '1 player')}<i></i>${category}</span>
          ${tierTag(tier)}
        </span>
      </button>
      ${heart(id, R.pref.hearts.includes(id))}
    </article>`;
  }
  function blank(symbol, title, desc, action) {
    return `<section class="empty">${icon(symbol, 50)}<h2>${title}</h2><p>${desc}</p>${action}</section>`;
  }
  function gallery() {
    const games = visibleGames();
    const favorites = state.tab === 'hearts';
    let list = games.map(card).join('');
    if (!list && favorites && !R.pref.hearts.length) {
      list = blank('heart', t('还没有收藏', 'No favorites yet'), t('点游戏封面上的爱心，把喜欢的游戏放在这里。', 'Tap the heart on a game to save it here.'),
        button('tab', t('去选游戏', 'Browse games'), 'joystick', 'primary', 'home'));
    } else if (!list) {
      list = blank('filter', t('没有符合条件的游戏', 'No games match'), t('换个分类或性能分级试试。', 'Try a different category or performance tier.'),
        button('resetFilter', t('清除筛选', 'Clear filters'), 'reload', 'primary'));
    }
    return `${favorites ? `<h1 class="page-title">${t('我的收藏', 'Favorites')}<span>${R.pref.hearts.length}</span></h1>` : banner(games)}
      ${filters()}<div class="shelf">${list}</div>`;
  }
  function render() {
    applyPrefs();
    app.innerHTML = `${header()}<main class="wrap">${warning()}${state.tab === 'scores' ? scores() : gallery()}</main>
      <footer class="wrap">${icon('lock', 16)}<span>${t('离线可玩 · 成绩仅保存在本机', 'Works offline · Scores stay on this device')} · v${R.release} · Gary_6Stones</span></footer>`;
  }

  function options(action, values, selected, group) {
    return `<div class="options" role="group" aria-label="${group}">${values.map(([key, text]) =>
      `<button data-do="${action}" data-value="${key}" aria-pressed="${key === selected}">${text}</button>`).join('')}</div>`;
  }
  const title = (text, symbol) => `<h2 id="dialog-title">${icon(symbol, 27)}${text}</h2>`;
  const tierNotes = () => [
    t('显示所有游戏', 'Show every game'),
    t('棋盘和答题为主，适合较旧的一体机。', 'Mostly static boards and quizzes. Best on older displays.'),
    t('移动、连线和静态 3D 观察，适合一般一体机。', 'Motion, paths and static 3D puzzles for everyday hardware.'),
    t('3D 场景或高速碰撞，适合较新的一体机。', 'Detailed 3D scenes or fast collisions for newer hardware.')
  ];
  function tiers() {
    dialog(`${closeButton()}${title(t('性能分级', 'Performance tiers'), 'filter')}
      <p class="muted">${t('按游戏的运算量筛选。运行不流畅时，可在设置里调低画质。', 'Filter by workload. Lower the graphics quality in Settings if play feels slow.')}</p>
      <div class="tier-options">${tierNotes().map((note, i) => `<button data-do="tier" data-value="${i}" aria-pressed="${i === state.tier}">
        ${i ? tierTag(i) : icon('grid', 24)}<span>${note}</span>${state.tier === i ? icon('check') : ''}</button>`).join('')}</div>`);
  }
  function settings(focus = '') {
    const pref = R.pref;
    const appearance = t('外观', 'Theme'), quality = t('运行画质', 'Graphics quality');
    const idle = t('无人操作时返回大厅', 'Return to lobby after inactivity');
    const help = [
      t('根据设备情况和实际帧率选择，卡顿时自动降档。', 'Adjusts to device capability and lowers quality on slow frames.'),
      t('最高 30 帧，降低画布分辨率，关闭粒子和装饰动画。', 'Up to 30 fps. Lower resolution, no particles or decorative motion.'),
      t('最高 60 帧，标准分辨率和少量粒子。', 'Up to 60 fps at standard resolution with fewer particles.'),
      t('最高 60 帧，更细腻的画面和完整特效。', 'Up to 60 fps with sharper graphics and full effects.')
    ];
    dialog(`${closeButton()}${title(t('设置', 'Settings'), 'settings')}
      <div class="section"><h3>${appearance}</h3>
        ${options('appearance', [['auto', t('跟随系统', 'System')], ['light', t('浅色', 'Light')], ['dark', t('夜间', 'Dark')]], pref.theme, appearance)}
      </div><div class="section"><h3>${quality}</h3>
        ${options('quality', [[0, t('自动', 'Auto')], [1, t('省电', 'Low')], [2, t('均衡', 'Mid')], [3, t('精细', 'High')]], pref.quality, quality)}
        <p class="muted">${help[pref.quality]}</p>
      </div>
      <button class="switch" data-do="reduced" role="switch" aria-checked="${pref.reduced}">${t('减少动态效果', 'Reduce motion')}<i></i></button>
      <button class="switch" data-do="lowMenu" role="switch" aria-checked="${pref.lowMenu}">${t('菜单放在屏幕下方', 'Place menus at the bottom')}<i></i></button>
      <div class="section"><h3>${idle}</h3>
        ${options('idle', [[0, t('关闭', 'Off')], ...[3, 5, 10].map(n => [n, n + t(' 分钟', ' min')])], pref.idle, idle)}
        <p class="muted">${t('适合共用屏幕。超时将结束当前游戏，未完成的对局不计分。', 'For shared screens. Inactive rounds will close without recording a score.')}</p>
      </div>
      ${button('close', t('完成', 'Done'), 'check', 'primary wide')}`, 'preferences', dismiss, focus);
  }
  function statText(meta, mode, rec) {
    if (!rec) return t('暂无记录', 'No results yet');
    if (!isMatch(meta, mode)) return points(meta, rec.best);
    const ties = rec.plays - rec.left - rec.right;
    if (mode === 1) return t(`${rec.left} 胜 ${ties} 平 ${rec.right} 负`, `${rec.left} W · ${ties} D · ${rec.right} L`);
    return t(`${sideName(0, meta, mode)} ${rec.left} 胜 · ${sideName(1, meta, mode)} ${rec.right} 胜 · ${ties} 平`,
      `${sideName(0, meta, mode)} ${rec.left} · ${sideName(1, meta, mode)} ${rec.right} · ${ties} tied`);
  }
  function resultText(meta, mode, a, b) {
    if (!isMatch(meta, mode)) return points(meta, a);
    let verdict = t('平局', 'Draw');
    if (a !== b) {
      if (mode === 1) verdict = a > b ? t('胜利', 'Win') : t('惜败', 'Loss');
      else verdict = sideName(a > b ? 0 : 1, meta, mode) + t('胜', ' wins');
    }
    return meta.boardMatch ? verdict : `${a} – ${b} · ${verdict}`;
  }
  function pick(update = '') {
    const { id, mode } = state.pick;
    const meta = game(id);
    const fixed = mode === 2 && meta.fixedDuo;
    const level = fixed ? 0 : state.pick.level;
    const record = R.book.records[scoreKey(id, mode, level)];
    const players = t('游戏人数', 'Players'), difficulty = meta.levels ? t('挑战', 'Challenge') : t('难度', 'Difficulty');
    const solo = meta.unit === 'match' ? t('人机对战', 'Vs computer') : t('单人挑战', 'Solo');
    const result = isMatch(meta, mode) ? t('本机战绩', 'Record') : t('本机最佳', 'Best');
    dialog(`<div class="pick-cover"><img src="${asset(id)}" alt="">${closeButton()}</div>
      <div class="pick-body">
        <div class="pick-heading"><h2 id="dialog-title">${name(id)}</h2>${tierTag(meta.tier)}</div>
        <p class="rules">${local(meta.detail)}</p>
        <p class="hint">${icon('hand', 19)}${hint(meta, mode)}</p>
        ${meta.duo ? `<div class="section">${options('mode', [[1, icon('solo', 20) + solo], [2, icon('duo', 20) + t('双人同屏', 'Two players')]], mode, players)}</div>` : ''}
        ${fixed ? '' : `<div class="section"><h3>${difficulty}</h3>${options('level', [0, 1, 2].map(n => [n, levelName(meta, mode, n)]), level, difficulty)}</div>`}
        <p class="record">${icon('trophy', 19)}${result}<strong>${statText(meta, mode, record)}</strong></p>
        ${button('begin', t('开始游戏', 'Play'), 'play', 'primary wide')}
      </div>`, 'picker', dismiss, update || '[data-do="begin"]');
  }
  function openPick(id, mode, level) {
    state.pick = { id, mode: mode || (state.filter === 'duo' ? 2 : 1), level: level === undefined ? 0 : level };
    pick();
  }
  function scores() {
    const all = Object.keys(R.book.records);
    const best = state.list === 'best';
    const rows = best ? all.map(key => ({ key })).reverse() : R.book.recent;
    const count = all.reduce((sum, key) => R.book.records[key].plays + sum, 0);
    const playCount = n => n + t(' 局', n === 1 ? ' game' : ' games');
    const rowsHtml = rows.map(({ key, a, b }) => {
      const [id, m, d] = key.split('.');
      const meta = game(id), mode = Number(m), rec = R.book.records[key];
      return `<li class="result-row">
        <img alt="" src="${asset(id)}">
        <div><strong>${name(id)}</strong><small>${modeName(mode)} · ${levelName(meta, mode, +d)}${best ? ' · ' + playCount(rec.plays) : ''}</small></div>
        <b>${best ? statText(meta, mode, rec) : resultText(meta, mode, a, b)}</b>
        <button class="tool" data-do="replayScore" data-value="${key}" ${label(t('再玩', 'Replay ') + name(id))}>${icon('play', 19)}</button>
      </li>`;
    }).join('');
    const historyName = t(`最近 ${R.recentCount} 局`, `Last ${R.recentCount}`);
    return `<div class="records-head"><h1 class="page-title">${t('成绩簿', 'Scores')}<span>${playCount(count)}</span></h1>
      <div class="file-tools">${count ? button('export', t('导出', 'Export'), 'download') : ''}
        ${button('import', t('恢复', 'Restore'), 'upload')}
        ${count || damaged ? button('erase', t('清空', 'Clear'), 'trash', 'danger-text') : ''}
        <input type="file" accept=".json,application/json" id="import-file" hidden>
      </div></div>
      <div class="privacy">${icon('lock', 21)}<span>${t('成绩匿名保存在当前浏览器。换电脑、移动文件或清理浏览器前，请先导出备份。',
        'Anonymous results stay in this browser. Export a backup before moving the file, switching devices or clearing browser data.')}</span></div>
      ${count ? `<div class="score-filters">${options('list', [['best', t('最佳与战绩', 'Best & records')], ['recent', historyName]], state.list, t('成绩分类', 'Results'))}</div>
        <ul class="results">${rowsHtml}</ul>` : blank('trophy', t('等你来创纪录', 'Your first score awaits'), t('完成一局游戏，成绩就会出现在这里。', 'Finish a round to see your result here.'), button('tab', t('去选游戏', 'Browse games'), 'joystick', 'primary', 'home'))}`;
  }
  function confirmBook(restore) {
    const text = restore ? t('恢复备份？', 'Restore backup?') : t('清空成绩？', 'Clear scores?');
    const desc = restore ? t('备份会覆盖当前的全部成绩，收藏和设置不变。', 'The backup will replace all current results. Favorites and preferences will stay.')
      : t('将删除本机保存的全部成绩，无法撤销。收藏和设置会保留。', 'This permanently removes all scores from this browser. Favorites and preferences will stay.');
    dialog(`${closeButton()}${title(text, restore ? 'upload' : 'trash')}<p class="rules">${desc}</p>
      <div class="actions">${button('close', t('取消', 'Cancel'), '')}${button(restore ? 'restore' : 'clear', restore ? t('确认恢复', 'Restore') : t('确认清空', 'Clear scores'), '', 'danger')}</div>`, 'compact', dismiss, '.actions button');
  }
  function exportBook() {
    const file = new Blob([JSON.stringify(R.book, null, 2)], { type: 'application/json' });
    const anchor = document.createElement('a');
    anchor.href = URL.createObjectURL(file);
    anchor.download = 'recess-island-scores.json';
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(anchor.href), 30000);
  }
  function importBook(input) {
    const file = input.files[0];
    input.value = '';
    if (!file) return;
    const invalid = () => toast(t('无法读取，请选择课间岛导出的成绩文件。', 'Choose a valid Recess Island score backup.'));
    if (file.size > 131072) { invalid(); return; }
    const reader = new FileReader();
    reader.onerror = invalid;
    reader.onload = () => {
      if (state.tab !== 'scores' || R.round || !layer.hidden) return;
      try { pendingImport = readBook(JSON.parse(reader.result), catalog); }
      catch (_) { invalid(); return; }
      confirmBook(true);
    };
    reader.readAsText(file);
  }

  async function toggleFull() {
    try {
      if (checkFull()) await (document.exitFullscreen || document.webkitExitFullscreen).call(document);
      else {
        const html = document.documentElement;
        await (html.requestFullscreen || html.webkitRequestFullscreen).call(html);
      }
    } catch (_) { toast(t('此浏览器不支持全屏，可尝试 F11。', 'Fullscreen is unavailable. Try F11.')); }
  }
  function refreshButton(action, build) {
    document.querySelectorAll(`[data-do="${action}"]`).forEach(el => {
      const focused = document.activeElement === el, holder = document.createElement('div');
      holder.innerHTML = build();
      const next = holder.firstElementChild;
      el.replaceWith(next);
      if (focused) next.focus({ preventScroll: true });
    });
  }
  function redraw(action, value) {
    render();
    if (!action) return;
    if (action === 'category' || action === 'tiers') {
      // Changing filters from the bottom of a long shelf should reveal the first match.
      const bar = app.querySelector('.filters').getBoundingClientRect();
      const shelf = app.querySelector('.shelf').getBoundingClientRect();
      if (shelf.top < bar.bottom) window.scrollBy(0,shelf.top-bar.bottom-20);
    }
    const item = app.querySelector(`[data-do="${action}"]${value ? `[data-value="${value}"]` : ''}`);
    if (item) item.focus({ preventScroll: true });
  }
  let lastRandom = null;
  function actionHandler(action, value, el) {
    const pref = R.pref;
    switch (action) {
      case 'close': requestClose(); break;
      case 'tab': leaveTab(value); break;
      case 'lang':
        pref.lang = t('en', 'zh');
        savePref(); redraw(action); break;
      case 'theme':
        pref.theme = R.dark ? 'light' : 'dark';
        savePref(); redraw(action); break;
      case 'sound':
        pref.sound = !pref.sound; savePref(); enableAudio(); tone('good');
        refreshButton('sound', soundButton); break;
      case 'full': toggleFull(); break;
      case 'category': state.filter = value; redraw(action, value); break;
      case 'tiers': tiers(); break;
      case 'tier': state.tier = +value; dismiss(); redraw('tiers'); break;
      case 'resetFilter': state.tier = 0; state.filter = 'all'; render(); break;
      case 'heart': {
        const add = !pref.hearts.includes(value);
        pref.hearts = add ? pref.hearts.concat(value) : pref.hearts.filter(id => id !== value);
        savePref();
        if (state.tab === 'hearts') render();
        else {
          el.setAttribute('aria-pressed', String(add));
          el.innerHTML = icon('heart', 22, add);
          el.title = (add ? t('取消收藏', 'Unfavorite ') : t('收藏', 'Favorite ')) + name(value);
          el.setAttribute('aria-label', el.title);
        }
        toast(add ? t('已加入收藏', 'Added to favorites') : t('已取消收藏', 'Removed from favorites'));
        break;
      }
      case 'settings': settings(); break;
      case 'appearance': case 'quality': case 'reduced': case 'lowMenu': case 'idle':
        if (action === 'appearance') pref.theme = value;
        else if (action === 'reduced' || action === 'lowMenu') pref[action] = !pref[action];
        else pref[action] = +value;
        if (action === 'lowMenu') previousFocus = null;
        savePref(); render();
        settings(`[data-do="${action}"]${value ? `[data-value="${value}"]` : ''}`);
        break;
      case 'pick': openPick(value); break;
      case 'random': {
        let choices = visibleGames();
        if (!choices.length) { toast(t('请先清除筛选条件。', 'Clear the filters first.')); break; }
        if (choices.length > 1) choices = choices.filter(m => m.id !== lastRandom);
        lastRandom = choices[R.rand(choices.length)].id;
        openPick(lastRandom);
        break;
      }
      case 'mode': case 'level':
        state.pick[action] = +value;
        pick(`[data-do="${action}"][data-value="${value}"]`); break;
      case 'begin': {
        const { id, mode, level } = state.pick, meta = game(id);
        enableAudio(); dismiss();
        R.launch(meta, mode, mode === 2 && meta.fixedDuo ? 0 : level);
        break;
      }
      case 'list': state.list = value; redraw('list', value); break;
      case 'replayScore': {
        const [id, mode, level] = value.split('.');
        openPick(id, +mode, +level);
        break;
      }
      case 'export': exportBook(); break;
      case 'import': $('#import-file').click(); break;
      case 'erase': confirmBook(false); break;
      case 'restore': case 'clear': {
        const next = action === 'restore' ? pendingImport : emptyBook();
        if (!next) break;
        const success = save(scoreStore, next);
        R.book = next; pendingImport = null; damaged = false;
        if (success) persistent = true;
        dismiss(); render();
        toast(success ? (action === 'restore' ? t('成绩已恢复', 'Scores restored') : t('成绩已清空', 'Scores cleared')) : storageWarning());
        break;
      }
      default:
        if (R.round) R.round.action(action);
    }
  }
  document.addEventListener('click', e => {
    if (e.target === layer) { requestClose(); return; }
    const el = e.target.closest('[data-do]');
    if (!el || (!layer.hidden && !layer.contains(el))) return;
    actionHandler(el.dataset.do, el.dataset.value, el);
  });
  document.addEventListener('change', e => {
    if (e.target.id === 'import-file') importBook(e.target);
  });
  document.addEventListener('keydown', e => {
    if (layer.hidden) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      if (!e.repeat) requestClose();
      return;
    }
    if (e.key === 'Tab') {
      const items = focusable(), first = items[0], last = items[items.length - 1];
      if (e.shiftKey && (document.activeElement === first || !items.includes(document.activeElement))) {
        e.preventDefault(); last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault(); first.focus();
      }
    }
  });
  ['fullscreenchange', 'webkitfullscreenchange'].forEach(event => {
    document.addEventListener(event, () => refreshButton('full', fullButton));
  });
  function followSystem() {
    applyPrefs();
    if (!R.round) render();
    else R.round.redraw();
  }
  nightMedia.addListener(followSystem);
  motionMedia.addListener(followSystem);
  window.addEventListener('storage', event => {
    if ((event.key !== scoreStore && event.key !== null) || !persistent || damaged) return;
    try { R.book = event.newValue ? readBook(JSON.parse(event.newValue), catalog) : emptyBook(); }
    catch (_) { damaged = true; }
    if (state.tab === 'scores' && !R.round) render();
  });
  Object.assign(R, {
    asset, label, tool, button, soundButton, fullButton, closeButton, title, dialog, dismiss, toast, record, statText,
    resultText, warning, render, tone, openPick, inLobby: () => state.tab === 'home', goHome: () => leaveTab('home')
  });
  window.addEventListener('resize', layoutScale);
  layoutScale();
  load();
  render();
})(window.Island);
