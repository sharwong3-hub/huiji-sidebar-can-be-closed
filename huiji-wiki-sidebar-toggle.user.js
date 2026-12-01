// ==UserScript==
// @name         灰机 Wiki 侧边栏关闭按钮
// @name:en      Huiji Wiki Sidebar Close Button
// @namespace    https://huijiwiki.com/
// @version      1.2.0
// @description  让灰机 Wiki 在宽屏（>997px）也能用侧栏右上角的 × 关闭左侧栏，收起后正文自动铺满
// @author       you
// @match        *://*.huijiwiki.com/*
// @match        *://huijiwiki.com/*
// @run-at       document-start
// @grant        none
// @noframes
// @license      MIT
// ==/UserScript==

(function () {
  'use strict';

  /* ================= 配置 ================= */

  var STORE_KEY = 'hj:sidebarCollapsed';   // localStorage 键（每个 wiki 域名各自记忆）
  var HTML_CLASS = 'hj-sb-collapsed';      // 加在 <html> 上，触发隐藏样式
  var DRAWER_FLAG = 'hj-sb-drawer';        // 标记「左侧栏抽屉」容器
  var BTN_ID = 'hj-sb-toggle';
  var CLOSE_CLASS = 'hj-sb-close';
  var DESKTOP_MIN = 998;                   // 灰机在 ≤997px 原生提供 ×；≥998px 由本脚本补上

  var doc = document;
  var root = doc.documentElement;

  var collapsed = false;
  try {
    collapsed = localStorage.getItem(STORE_KEY) === '1';
  } catch (e) {
    collapsed = false;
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

    /* 抽屉右上角的 ×（仿手机端，仅宽屏显示） */
    '.' + CLOSE_CLASS + ' {',
    '  display: none;',
    '  position: absolute;',
    '  top: 8px;',
    '  right: 8px;',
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
    '.' + CLOSE_CLASS + ':hover {',
    '  background: rgba(255, 255, 255, .1);',
    '  color: #fff;',
    '}',
    '.' + CLOSE_CLASS + ':focus-visible {',
    '  outline: 2px solid #4c9ffe;',
    '  outline-offset: 1px;',
    '}',
    '.' + CLOSE_CLASS + ' svg { width: 18px; height: 18px; display: block; }',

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

    /* 宽屏才启用本脚本的按钮 */
    '@media (min-width: ' + DESKTOP_MIN + 'px) {',
    '  html.hj-sb-has-drawer .drawer-left-container .n-drawer-header { position: relative !important; }',
    '  html.hj-sb-has-drawer .' + CLOSE_CLASS + ' { display: flex; }',
    '  html.' + HTML_CLASS + '.hj-sb-has-drawer #' + BTN_ID + ' { display: flex; }',
    '}',

    /* 窄屏保持灰机原生行为，不显示自绘按钮 */
    '@media (max-width: ' + (DESKTOP_MIN - 1) + 'px) {',
    '  .' + CLOSE_CLASS + ', #' + BTN_ID + ' { display: none !important; }',
    '}',

    '@media (prefers-reduced-motion: reduce) {',
    '  .' + CLOSE_CLASS + ', #' + BTN_ID + ' { transition: none !important; }',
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
    try {
      localStorage.setItem(STORE_KEY, collapsed ? '1' : '0');
    } catch (e) { /* 隐私模式忽略 */ }
    sync();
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

  // 宽屏下灰机不渲染 .n-drawer-header 里的关闭按钮（DOM 里只有注释占位），
  // 这里补一个同样外观的 ×，点击效果与手机端一致：收起侧栏。
  function ensureCloseButton() {
    var header = doc.querySelector('.drawer-left-container .n-drawer-header');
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

    doc.body.appendChild(btn);
  }

  /* ================= 事件 ================= */

  function onKeyDown(e) {
    if (!e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    if (e.key !== 'b' && e.key !== 'B') return;

    var t = e.target;
    var tag = t && t.tagName ? t.tagName.toLowerCase() : '';
    if (tag === 'input' || tag === 'textarea' || tag === 'select' || (t && t.isContentEditable)) return;

    e.preventDefault();
    setCollapsed(!collapsed);
  }

  // 点顶栏自带的「站点面板 / 编辑面板」切换时，若侧栏是收起的则自动展开，避免「点了没反应」
  function onDocClick(e) {
    if (!collapsed) return;
    var t = e.target;
    if (t && t.closest && t.closest('.skin-panel-switch')) {
      setCollapsed(false);
    }
  }

  /* ================= 启动 ================= */

  var observer = null;
  var scheduled = false;

  function refresh() {
    ensureHandle();
    ensureCloseButton();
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
