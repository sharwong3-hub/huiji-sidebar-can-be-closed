// ==UserScript==
// @name         灰机 Wiki 侧边栏关闭按钮
// @name:en      Huiji Wiki Sidebar Close Button
// @namespace    https://github.com/sharwong3-hub/huiji-sidebar-can-be-closed
// @version      1.4.0
// @description  让灰机 Wiki 在宽屏（>997px）也能用侧栏右上角的 × 关闭左侧栏，收起后正文自动铺满；可设置默认展开/收起，设置全站共享
// @description:en  Add a close (×) button to the Huiji Wiki left sidebar on wide screens (≥998px); the article then reflows to full width. Sidebar default state is configurable and shared across all Huiji wikis.
// @author       sharwong3-hub
// @homepageURL  https://github.com/sharwong3-hub/huiji-sidebar-can-be-closed
// @supportURL   https://github.com/sharwong3-hub/huiji-sidebar-can-be-closed/issues
// @match        *://*.huijiwiki.com/*
// @match        *://huijiwiki.com/*
// @run-at       document-start
// @grant        GM_getValue
// @grant        GM_setValue
// @noframes
// @license      MIT
// ==/UserScript==

(function () {
  'use strict';

  /* ================= 配置 ================= */

  // 1.4.0 起所有设置都走 GM 存储，所有 *.huijiwiki.com 子站共用同一份
  var SHARED_DEFAULT = 'default';     // open / closed
  var SHARED_REMEMBER = 'remember';   // 1 / 0
  var SHARED_COLLAPSED = 'collapsed'; // 1 / 0 / 空
  var HTML_CLASS = 'hj-sb-collapsed';      // 加在 <html> 上，触发隐藏样式
  var DRAWER_FLAG = 'hj-sb-drawer';        // 标记「左侧栏抽屉」容器
  var BTN_ID = 'hj-sb-toggle';
  var CLOSE_CLASS = 'hj-sb-close';
  var GEAR_CLASS = 'hj-sb-gear';
  var SETTINGS_ID = 'hj-sb-settings';
  var DESKTOP_MIN = 998;                   // 灰机在 ≤997px 原生提供 ×；≥998px 由本脚本补上

  var doc = document;
  var root = doc.documentElement;

  var HAS_GM = (typeof GM_getValue === 'function') && (typeof GM_setValue === 'function');
  var NS = 'hj-shared:';

  function storeGet(key) {
    try { return localStorage.getItem(key); } catch (e) { return null; }
  }
  function storeSet(key, value) {
    try { localStorage.setItem(key, value); } catch (e) { /* 隐私模式忽略 */ }
  }
  function storeDel(key) {
    try { localStorage.removeItem(key); } catch (e) { /* ignore */ }
  }

  // GM 存储按脚本共享，不受域名限制；没有 GM API 时退回 localStorage（此时只能按域名生效）
  function sharedGet(name, fallback) {
    var key = NS + name;
    try {
      if (HAS_GM) {
        var v = GM_getValue(key);
        return (v === undefined || v === null) ? fallback : v;
      }
    } catch (e) { /* ignore */ }
    var s = storeGet(key);
    return s === null ? fallback : s;
  }
  function sharedSet(name, value) {
    var key = NS + name;
    try {
      if (HAS_GM) { GM_setValue(key, value); return; }
    } catch (e) { /* ignore */ }
    storeSet(key, value);
  }
  function sharedDel(name) {
    var key = NS + name;
    try {
      if (HAS_GM) { GM_setValue(key, ''); return; } // GM 没有删除 API，置空视为未设置
    } catch (e) { /* ignore */ }
    storeDel(key);
  }

  // 旧版 1.3.x 的设置存在各域名的 localStorage 里，首次运行时迁移到全站共享存储
  function migrateLegacy() {
    if (sharedGet(SHARED_DEFAULT, null) === null) {
      var d = storeGet('hj:sidebarDefault');
      sharedSet(SHARED_DEFAULT, d === 'closed' ? 'closed' : 'open');
    }
    if (sharedGet(SHARED_REMEMBER, null) === null) {
      sharedSet(SHARED_REMEMBER, storeGet('hj:remember') === '0' ? '0' : '1');
    }
    if (sharedGet(SHARED_COLLAPSED, null) === null) {
      var c = storeGet('hj:sidebarCollapsed');
      sharedSet(SHARED_COLLAPSED, (c === '0' || c === '1') ? c : '');
    }
  }

  migrateLegacy();

  var defaultState = sharedGet(SHARED_DEFAULT, 'open') === 'closed' ? 'closed' : 'open';
  var remember = sharedGet(SHARED_REMEMBER, '1') !== '0';
  var collapsed = resolveCollapsed();

  function resolveCollapsed() {
    var saved = sharedGet(SHARED_COLLAPSED, '');
    if (remember && (saved === '0' || saved === '1')) return saved === '1';
    return defaultState === 'closed';
  }

  function isDesktop() {
    return window.innerWidth >= DESKTOP_MIN;
  }

  function isOn() {
    return collapsed && isDesktop();
  }

  /* ================= 样式 ================= */

  var CSS = [
    /* 只隐藏含 .drawer-left-container 的抽屉，搜索等其它弹层不受影响 */
    'html.' + HTML_CLASS + ' .n-drawer-container:has(.drawer-left-container),',
    'html.' + HTML_CLASS + ' .n-drawer-container.' + DRAWER_FLAG + ' {',
    '  display: none !important;',
    '}',

    /* 二级导航条展开时被固定在 left:250px，收起后铺满 */
    'html.' + HTML_CLASS + ' .skin-subnav {',
    '  left: 0 !important;',
    '  right: 0 !important;',
    '  width: auto !important;',
    '}',

    /* 侧栏展开时 #wrapper 会被加上 padding-left:250px，收起后必须清掉，
       否则正文左边会留下一条空白（这就是「点了 × 文字还在右边」的原因） */
    'html.' + HTML_CLASS + ' #wrapper {',
    '  padding-left: 0 !important;',
    '}',
    'html.' + HTML_CLASS + ' body { padding-left: 0 !important; }',

    /* 抽屉头部两个小按钮：× 和齿轮 */
    '.' + CLOSE_CLASS + ', .' + GEAR_CLASS + ' {',
    '  display: none;',
    '  position: absolute;',
    '  top: 8px;',
    '  width: 28px;',
    '  height: 28px;',
    '  margin: 0;',
    '  padding: 0;',
    '  border: 0;',
    '  border-radius: 6px;',
    '  background: transparent;',
    '  color: #b6b6bf;',
    '  cursor: pointer;',
    '  align-items: center;',
    '  justify-content: center;',
    '  z-index: 5;',
    '  transition: background .15s ease, color .15s ease;',
    '}',
    '.' + CLOSE_CLASS + ' { right: 8px; }',
    '.' + GEAR_CLASS + ' { right: 42px; }',
    '.' + CLOSE_CLASS + ':hover, .' + GEAR_CLASS + ':hover {',
    '  background: rgba(255, 255, 255, .1);',
    '  color: #fff;',
    '}',
    '.' + CLOSE_CLASS + ':focus-visible, .' + GEAR_CLASS + ':focus-visible {',
    '  outline: 2px solid #4c9ffe;',
    '  outline-offset: 1px;',
    '}',
    '.' + CLOSE_CLASS + ' svg { width: 18px; height: 18px; display: block; }',
    '.' + GEAR_CLASS + ' svg { width: 17px; height: 17px; display: block; }',

    /* 收起后的展开把手（贴在屏幕左边） */
    '#' + BTN_ID + ' {',
    '  position: fixed;',
    '  left: 0;',
    '  top: 50%;',
    '  transform: translateY(-50%);',
    '  z-index: 2147483000;',
    '  display: none;',
    '  align-items: center;',
    '  justify-content: center;',
    '  width: 22px;',
    '  height: 68px;',
    '  margin: 0;',
    '  padding: 0;',
    '  border: 1px solid #2c2d32;',
    '  border-left: 0;',
    '  border-radius: 0 10px 10px 0;',
    '  background: #18181c;',
    '  color: #e8e8ea;',
    '  box-shadow: 2px 0 10px rgba(0, 0, 0, .28);',
    '  cursor: pointer;',
    '  opacity: .78;',
    '  transition: opacity .18s ease, width .18s ease, background .18s ease;',
    '  -webkit-user-select: none;',
    '  user-select: none;',
    '}',
    '#' + BTN_ID + ':hover { opacity: 1; width: 26px; background: #232329; }',
    '#' + BTN_ID + ':focus-visible { outline: 2px solid #4c9ffe; outline-offset: 2px; opacity: 1; }',
    '#' + BTN_ID + ' svg { width: 16px; height: 16px; display: block; transform: rotate(180deg); }',

    /* ===== 设置面板 ===== */
    '#' + SETTINGS_ID + ' {',
    '  position: fixed;',
    '  inset: 0;',
    '  z-index: 2147483600;',
    '  display: none;',
    '  align-items: center;',
    '  justify-content: center;',
    '  background: rgba(0, 0, 0, .55);',
    '  direction: ltr;',
    '  text-align: left;',
    '}',
    '#' + SETTINGS_ID + '.is-open { display: flex; }',
    '#' + SETTINGS_ID + ' .hj-sb-set-box {',
    '  width: 330px;',
    '  max-width: calc(100vw - 32px);',
    '  background: #1b1b21;',
    '  color: #e9e9ee;',
    '  border: 1px solid #34343c;',
    '  border-radius: 12px;',
    '  box-shadow: 0 18px 50px rgba(0, 0, 0, .55);',
    '  font: 14px/1.5 system-ui, -apple-system, "Segoe UI", "Microsoft YaHei", sans-serif;',
    '  overflow: hidden;',
    '}',
    '#' + SETTINGS_ID + ' .hj-sb-set-head {',
    '  display: flex;',
    '  align-items: center;',
    '  justify-content: space-between;',
    '  padding: 12px 14px;',
    '  border-bottom: 1px solid #2e2e36;',
    '  font-weight: 600;',
    '}',
    '#' + SETTINGS_ID + ' .hj-sb-set-x {',
    '  width: 24px; height: 24px; padding: 0; border: 0; border-radius: 6px;',
    '  background: transparent; color: #a8a8b3; font-size: 16px; line-height: 1; cursor: pointer;',
    '}',
    '#' + SETTINGS_ID + ' .hj-sb-set-x:hover { background: #2c2c35; color: #fff; }',
    '#' + SETTINGS_ID + ' .hj-sb-set-body { padding: 12px 14px 4px; }',
    '#' + SETTINGS_ID + ' .hj-sb-set-group {',
    '  margin: 0 0 4px;',
    '  font-size: 12px;',
    '  color: #8f8f9c;',
    '  letter-spacing: .02em;',
    '}',
    '#' + SETTINGS_ID + ' .hj-sb-set-row {',
    '  display: flex;',
    '  align-items: center;',
    '  gap: 8px;',
    '  padding: 6px 0;',
    '  cursor: pointer;',
    '  font-size: 14px;',
    '}',
    '#' + SETTINGS_ID + ' .hj-sb-set-row input {',
    '  margin: 0;',
    '  accent-color: #4c9ffe;',
    '  cursor: pointer;',
    '}',
    '#' + SETTINGS_ID + ' .hj-sb-set-note {',
    '  margin: 2px 0 10px 22px;',
    '  font-size: 12px;',
    '  color: #8b8b97;',
    '}',
    '#' + SETTINGS_ID + ' .hj-sb-set-status {',
    '  margin: 6px 0 10px;',
    '  padding: 8px 10px;',
    '  border-radius: 8px;',
    '  background: #24242c;',
    '  font-size: 12px;',
    '  color: #b9b9c6;',
    '}',
    '#' + SETTINGS_ID + ' .hj-sb-set-actions {',
    '  display: flex;',
    '  gap: 8px;',
    '  justify-content: flex-end;',
    '  padding: 12px 14px;',
    '  border-top: 1px solid #2e2e36;',
    '}',
    '#' + SETTINGS_ID + ' .hj-sb-set-actions button {',
    '  padding: 6px 12px;',
    '  border: 1px solid #3a3a44;',
    '  border-radius: 7px;',
    '  background: #26262e;',
    '  color: #e9e9ee;',
    '  font-size: 13px;',
    '  cursor: pointer;',
    '}',
    '#' + SETTINGS_ID + ' .hj-sb-set-actions button:hover { background: #32323c; }',
    '#' + SETTINGS_ID + ' .hj-sb-set-done {',
    '  background: #3a6df0;',
    '  border-color: #3a6df0;',
    '  color: #fff;',
    '}',
    '#' + SETTINGS_ID + ' .hj-sb-set-done:hover { background: #4b7bf5; }',
    '#' + SETTINGS_ID + ' .hj-sb-set-foot {',
    '  padding: 0 14px 12px;',
    '  font-size: 11px;',
    '  color: #74747f;',
    '}',

    /* 宽屏才启用本脚本的按钮 */
    '@media (min-width: ' + DESKTOP_MIN + 'px) {',
    '  html.hj-sb-has-drawer .drawer-left-container .n-drawer-header { position: relative !important; }',
    '  html.hj-sb-has-drawer .' + CLOSE_CLASS + ' { display: flex; }',
    '  html.hj-sb-has-drawer .' + GEAR_CLASS + ' { display: flex; }',
    '  html.' + HTML_CLASS + '.hj-sb-has-drawer #' + BTN_ID + ' { display: flex; }',
    '}',

    /* 窄屏保持灰机原生行为，不显示自绘按钮 */
    '@media (max-width: ' + (DESKTOP_MIN - 1) + 'px) {',
    '  .' + CLOSE_CLASS + ', .' + GEAR_CLASS + ', #' + BTN_ID + ' { display: none !important; }',
    '}',

    '@media (prefers-reduced-motion: reduce) {',
    '  .' + CLOSE_CLASS + ', .' + GEAR_CLASS + ', #' + BTN_ID + ' { transition: none !important; }',
    '}'
  ].join('\n');

  function injectCss() {
    if (doc.getElementById('hj-sb-style')) return;
    var style = doc.createElement('style');
    style.id = 'hj-sb-style';
    style.textContent = CSS;
    (doc.head || doc.documentElement || root).appendChild(style);
  }

  /* ================= 状态同步 ================= */

  function sync() {
    var on = isOn();
    var r = doc.documentElement || root;
    if (!r) return;
    r.classList.toggle(HTML_CLASS, on);
    markDrawers();

    var btn = doc.getElementById(BTN_ID);
    if (btn) {
      btn.title = '展开左侧栏（Alt+B）';
      btn.setAttribute('aria-label', '展开左侧栏');
      btn.setAttribute('aria-expanded', on ? 'false' : 'true');
    }
  }

  function setCollapsed(value) {
    collapsed = !!value;
    if (remember) sharedSet(SHARED_COLLAPSED, collapsed ? '1' : '0');
    sync();
  }

  function recomputeCollapsed() {
    collapsed = resolveCollapsed();
    sync();
    renderSettings();
  }

  /* ================= 抽屉标记 / 结构补齐 ================= */

  function markDrawers() {
    var panels = doc.querySelectorAll('.drawer-left-container');
    for (var i = 0; i < panels.length; i++) {
      var box = panels[i].closest ? panels[i].closest('.n-drawer-container') : null;
      if (box && !box.classList.contains(DRAWER_FLAG)) {
        box.classList.add(DRAWER_FLAG);
      }
    }
    var r = doc.documentElement || root;
    if (r) r.classList.toggle('hj-sb-has-drawer', panels.length > 0 || isOn());
  }

  function drawerHeader() {
    return doc.querySelector('.drawer-left-container .n-drawer-header');
  }

  // 宽屏下灰机不渲染 .n-drawer-header 里的关闭按钮（DOM 里只有注释占位），
  // 这里补一个同样外观的 ×，点击效果与手机端一致：收起侧栏。
  function ensureCloseButton() {
    var header = drawerHeader();
    if (!header || header.querySelector('.' + CLOSE_CLASS)) return;

    var btn = doc.createElement('button');
    btn.type = 'button';
    btn.className = CLOSE_CLASS;
    btn.title = '收起侧边栏（Alt+B）';
    btn.setAttribute('aria-label', '收起侧边栏');
    btn.innerHTML =
      '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">' +
      '<path d="M6 6 L18 18 M18 6 L6 18" fill="none" stroke="currentColor" ' +
      'stroke-width="2" stroke-linecap="round"/>' +
      '</svg>';

    btn.addEventListener('click', function (e) {
      e.preventDefault();
      e.stopPropagation();
      setCollapsed(true);
    });

    header.appendChild(btn);
  }

  // 齿轮：打开默认状态设置
  function ensureGearButton() {
    var header = drawerHeader();
    if (!header || header.querySelector('.' + GEAR_CLASS)) return;

    var btn = doc.createElement('button');
    btn.type = 'button';
    btn.className = GEAR_CLASS;
    btn.title = '侧边栏设置';
    btn.setAttribute('aria-label', '侧边栏设置');
    btn.innerHTML =
      '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" ' +
      'stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' +
      '<circle cx="12" cy="12" r="3"/>' +
      '<path d="M19.4 15a1.7 1.7 0 0 0 .34 1.87l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.7 1.7 0 0 0-1.87-.34 1.7 1.7 0 0 0-1 1.55V21a2 2 0 1 1-4 0v-.09a1.7 1.7 0 0 0-1.1-1.55 1.7 1.7 0 0 0-1.87.34l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.7 1.7 0 0 0 4.6 15a1.7 1.7 0 0 0-1.55-1H3a2 2 0 1 1 0-4h.09A1.7 1.7 0 0 0 4.6 9a1.7 1.7 0 0 0-.34-1.87l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.7 1.7 0 0 0 9 4.6a1.7 1.7 0 0 0 1-1.55V3a2 2 0 1 1 4 0v.09a1.7 1.7 0 0 0 1 1.55 1.7 1.7 0 0 0 1.87-.34l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.7 1.7 0 0 0 19.4 9c.2.6.77 1 1.55 1H21a2 2 0 1 1 0 4h-.09a1.7 1.7 0 0 0-1.51 1z"/>' +
      '</svg>';

    btn.addEventListener('click', function (e) {
      e.preventDefault();
      e.stopPropagation();
      openSettings();
    });

    header.appendChild(btn);
  }

  /* ================= 设置面板 ================= */

  function ensureSettings() {
    var panel = doc.getElementById(SETTINGS_ID);
    if (panel) return panel;
    if (!doc.body) return null;

    panel = doc.createElement('div');
    panel.id = SETTINGS_ID;
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-modal', 'true');
    panel.setAttribute('aria-label', '灰机侧边栏设置');
    panel.innerHTML =
      '<div class="hj-sb-set-box" role="document">' +
      '  <div class="hj-sb-set-head">' +
      '    <span>灰机侧边栏设置</span>' +
      '    <button type="button" class="hj-sb-set-x" aria-label="关闭">✕</button>' +
      '  </div>' +
      '  <div class="hj-sb-set-body">' +
      '    <div class="hj-sb-set-group">默认状态（全站共享）</div>' +
      '    <label class="hj-sb-set-row"><input type="radio" name="hj-def" value="open"><span>默认展开侧边栏</span></label>' +
      '    <label class="hj-sb-set-row"><input type="radio" name="hj-def" value="closed"><span>默认收起侧边栏</span></label>' +
      '    <div class="hj-sb-set-note">所有灰机 wiki 共用这份设置；首次访问、或关闭「记住选择」时按它显示。</div>' +
      '    <label class="hj-sb-set-row"><input type="checkbox" class="hj-remember"><span>记住我手动切换的选择</span></label>' +
      '    <div class="hj-sb-set-note">勾选后，全站记住你上次点 × 或把手的状态。</div>' +
      '    <div class="hj-sb-set-status"></div>' +
      '  </div>' +
      '  <div class="hj-sb-set-actions">' +
      '    <button type="button" class="hj-sb-set-clear">清除记忆</button>' +
      '    <button type="button" class="hj-sb-set-done">完成</button>' +
      '  </div>' +
      '  <div class="hj-sb-set-foot">提示：右键左侧把手，或按 Alt + , 也能打开此面板。</div>' +
      '</div>';

    doc.body.appendChild(panel);

    panel.addEventListener('click', function (e) {
      if (e.target === panel) closeSettings();
    });
    panel.querySelector('.hj-sb-set-x').addEventListener('click', closeSettings);
    panel.querySelector('.hj-sb-set-done').addEventListener('click', closeSettings);

    panel.querySelector('.hj-sb-set-clear').addEventListener('click', function () {
      sharedDel(SHARED_COLLAPSED);
      recomputeCollapsed();
    });

    var radios = panel.querySelectorAll('input[name="hj-def"]');
    for (var i = 0; i < radios.length; i++) {
      radios[i].addEventListener('change', function (e) {
        if (!e.target.checked) return;
        defaultState = e.target.value === 'closed' ? 'closed' : 'open';
        sharedSet(SHARED_DEFAULT, defaultState);
        recomputeCollapsed();
      });
    }

    panel.querySelector('.hj-remember').addEventListener('change', function (e) {
      remember = !!e.target.checked;
      sharedSet(SHARED_REMEMBER, remember ? '1' : '0');
      if (!remember) sharedDel(SHARED_COLLAPSED);
      recomputeCollapsed();
    });

    return panel;
  }

  function renderSettings() {
    var panel = doc.getElementById(SETTINGS_ID);
    if (!panel) return;

    panel.querySelectorAll('input[name="hj-def"]').forEach(function (radio) {
      radio.checked = radio.value === defaultState;
    });
    panel.querySelector('.hj-remember').checked = remember;

    var saved = sharedGet(SHARED_COLLAPSED, '');
    var text;
    if (remember && (saved === '0' || saved === '1')) {
      text = '已记住你的选择：' + (saved === '1' ? '收起' : '展开') + '（全站共享）。点「清除记忆」可重新跟随默认状态。';
    } else {
      text = '当前跟随默认状态：' + (defaultState === 'closed' ? '收起' : '展开') + '（全站共享）。';
    }
    panel.querySelector('.hj-sb-set-status').textContent = text;
  }

  function openSettings() {
    var panel = ensureSettings();
    if (!panel) return;
    renderSettings();
    panel.classList.add('is-open');
    var done = panel.querySelector('.hj-sb-set-done');
    if (done) done.focus();
  }

  function closeSettings() {
    var panel = doc.getElementById(SETTINGS_ID);
    if (panel) panel.classList.remove('is-open');
  }

  function settingsOpen() {
    var panel = doc.getElementById(SETTINGS_ID);
    return !!(panel && panel.classList.contains('is-open'));
  }

  /* ================= 展开把手 ================= */

  function ensureHandle() {
    if (!doc.body) return;
    if (doc.getElementById(BTN_ID)) return;

    var btn = doc.createElement('button');
    btn.id = BTN_ID;
    btn.type = 'button';
    btn.title = '展开左侧栏（Alt+B）';
    btn.setAttribute('aria-label', '展开左侧栏');
    btn.innerHTML =
      '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">' +
      '<path d="M15 5 L8 12 L15 19" fill="none" stroke="currentColor" ' +
      'stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>' +
      '</svg>';

    btn.addEventListener('click', function (e) {
      e.preventDefault();
      e.stopPropagation();
      setCollapsed(false);
    });

    // 侧栏收起时，齿轮在抽屉里看不到：右键把手打开设置
    btn.addEventListener('contextmenu', function (e) {
      e.preventDefault();
      openSettings();
    });

    doc.body.appendChild(btn);
  }

  /* ================= 事件 ================= */

  function onKeyDown(e) {
    if (settingsOpen() && e.key === 'Escape') {
      closeSettings();
      return;
    }

    if (!e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;

    // Alt + , 打开设置
    if (e.key === ',' || e.code === 'Comma') {
      e.preventDefault();
      openSettings();
      return;
    }

    if (e.key !== 'b' && e.key !== 'B') return;

    var t = e.target;
    var tag = t && t.tagName ? t.tagName.toLowerCase() : '';
    if (tag === 'input' || tag === 'textarea' || tag === 'select' || (t && t.isContentEditable)) return;

    e.preventDefault();
    setCollapsed(!collapsed);
  }

  // 侧栏收起时点顶栏自带的「站点面板 / 编辑面板」切换键：
  // 只把侧栏原样打开，不触发它原本的「切换面板」动作（否则会被顺手切到编辑面板）
  function onDocClick(e) {
    if (!isOn()) return;
    var t = e.target;
    if (t && t.closest && t.closest('.skin-panel-switch')) {
      e.preventDefault();
      e.stopPropagation();
      setCollapsed(false);
    }
  }

  /* ================= 启动 ================= */

  var observer = null;
  var scheduled = false;

  function refresh() {
    ensureHandle();
    ensureCloseButton();
    ensureGearButton();
    markDrawers();
    sync();
  }

  function scheduleRefresh() {
    if (scheduled) return;
    scheduled = true;
    setTimeout(function () {
      scheduled = false;
      refresh();
    }, 60);
  }

  function init() {
    injectCss();
    refresh();

    if (!observer && window.MutationObserver) {
      observer = new MutationObserver(scheduleRefresh);
      observer.observe(doc.documentElement || root, { childList: true, subtree: true });
    }

    doc.addEventListener('keydown', onKeyDown, true);
    doc.addEventListener('click', onDocClick, true);
    window.addEventListener('resize', sync, { passive: true });
  }

  // 尽早先藏住（避免刷新时侧栏闪一下）
  if (root && isOn()) root.classList.add(HTML_CLASS);

  if (doc.readyState === 'loading') {
    doc.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
})();
