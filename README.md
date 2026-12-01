# 灰机 Wiki 侧边栏关闭按钮（油猴脚本）

d老师一个人完成。

灰机 Wiki 在手机 / 窄屏（≤ 997px）下，侧边栏右上角自带一个 **×**，点它就能收起侧栏；但在宽屏（≥ 998px）上，侧栏是固定展开的，**没有这个 ×**。

这个脚本把那个 × 补回宽屏，并且点它时行为和手机端一致：收起侧栏、正文重新铺满；还可以在设置里选择**默认展开还是默认收起**。

## 功能

- **宽屏补上侧栏右上角的 ×**（位置、样式对齐手机端），点一下收起侧栏。
- **收起后正文真正回填**：灰机给 `#wrapper` 加了 `padding-left: 250px` 来给侧栏让位，脚本在收起状态把它清掉，正文重新居中铺满，不会在左边留下空白条。
- 收起后二级导航条（`.skin-subnav`）也回到最左边并铺满。
- 收起后屏幕左边缘出现一个细长把手，点它（或按 `Alt + B`）重新展开。
- **可设置默认状态**：默认展开 / 默认收起；还能选择是否「记住手动切换」。
- 点顶栏自带的「站点面板 / 编辑面板」切换键时，如果侧栏是收起的会自动展开，避免「点了没反应」。
- 状态记在 `localStorage`，**每个 wiki 域名各自记忆**，刷新、跳页都保持。
- **≤ 997px 完全不干预**：不显示自绘按钮，交给灰机原生逻辑（原生 × 和汉堡菜单照常工作）。

## 安装

1. 浏览器安装 [Tampermonkey](https://www.tampermonkey.net/)（脚本猫、Violentmonkey 也可以）。
2. 打开 `huiji-wiki-sidebar-toggle.user.js`：
   - 直接把文件拖进浏览器窗口，Tampermonkey 会弹出安装页；
   - 或复制全部内容 → Tampermonkey 面板「添加新脚本」→ 粘贴覆盖 → `Ctrl + S` 保存。
3. 打开任意 `*.huijiwiki.com` 页面，宽屏下侧栏右上角出现 × 即生效。

## 使用

- **点侧栏右上角的 ×**：收起侧栏，正文自动铺满（和手机端一致）。
- **点左边缘把手 / `Alt + B`**：重新展开。
- **打开设置**（三种方式）：
  - 侧栏右上角的**齿轮**按钮；
  - **右键**左侧边缘的展开把手；
  - 快捷键 `Alt + ,`。
- 设置里可以选 **默认展开 / 默认收起**，以及是否 **记住我手动切换的选择**：
  - 勾选「记住」时：每个 wiki 记住你上次点 × 或把手的结果；默认状态只对还没记住的站点生效；
  - 取消「记住」时：每次打开页面都按默认状态显示；
  - 「清除本站记忆」：让当前站点重新跟随默认状态。

## 原理（2026 版 HuijiDragonhide 皮肤）

- 侧栏是 Naive UI 抽屉：`.n-drawer-container > … > .drawer-left-container`；宽屏下 `.n-drawer-header` 里的关闭按钮被 `v-if` 去掉，DOM 中只剩注释占位，所以纯 CSS 无法恢复。
- 脚本在抽屉头部注入一个外观一致的 `.hj-sb-close` 按钮，点击后给 `<html>` 加 `hj-sb-collapsed`：
  - 用 `.n-drawer-container:has(.drawer-left-container)` 只隐藏站点面板抽屉（搜索等弹层不受影响），并兜底加 `hj-sb-drawer` 类，兼容不支持 `:has()` 的浏览器；
  - 侧栏展开时 `#wrapper` 带 `padding-left: 250px`、`.skin-subnav` 固定 `left: 250px`，收起时都用 `!important` 归零，正文和导航条才会真正铺满。
- 设置存在 `localStorage`：`hj:sidebarDefault`（默认状态）、`hj:remember`（是否记住）、`hj:sidebarCollapsed`（本站手动状态）。
- 用 `MutationObserver` 监听，页面路由切换、抽屉重建后 × 和齿轮会自动补回。
- 断点与灰机一致：脚本只在 `min-width: 998px` 生效，`max-width: 997px` 一律隐藏自绘按钮。

## 已知限制

- 只针对 2026 年新版皮肤（`skin-huiji-dragonhide`）；旧版 HuijiBootstrap 皮肤不会生效，也不会乱改页面。
- 收起状态按域名保存：在 `dnd.huijiwiki.com` 收起，不影响 `www.huijiwiki.com`。
- 默认状态对「已经记住手动选择」的站点不生效，需要点「清除本站记忆」。
- 如果灰机以后改了抽屉或 `#wrapper` 的 DOM/CSS，可能需要更新选择器。

## 卸载

Tampermonkey 中删除该脚本即可，`localStorage` 里的 `hj:*` 键可留可删。

## 仓库地址

https://github.com/sharwong3-hub/huiji-sidebar-can-be-closed.git
