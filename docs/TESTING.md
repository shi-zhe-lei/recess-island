# 本地验证 / Local verification

[中文主页](../README.md) · [English overview](../README.en.md)

## 运行测试

普通玩家只需 HTML 文件。以下步骤供开发者复查构建使用。测试环境使用 Node.js 24、Python 3.12 和 Playwright 的 Python 版本。

```sh
node --test tests/core.test.cjs
python tools/package.py
python -m pip install playwright
python -m playwright install chromium
python tests/browser.py
python tests/spatial.py
```

如已有本机 Chromium 系浏览器，可跳过浏览器下载。通过 `python tests/browser.py --browser "<浏览器可执行文件路径>"` 指向它。末尾可指定待测 HTML 文件，默认测试源码入口及单文件版。测试独立创建浏览器环境，全程断网，不使用日常浏览器配置。

如有 v1.0.0 的离线 HTML，可运行 `python tests/upgrade.py "<旧版 HTML 路径>"`。脚本只会复制文件到临时目录，在隔离的浏览器配置里测试原路径替换、重启浏览器、保留设置及恢复旧成绩。测试均可通过环境变量 `BROWSER_EXE` 指定浏览器。

## 检查范围

- 规则测试覆盖四则题目、迷宫连通性、电路旋转、五子棋和四连棋的边界与电脑落子、数独唯一解、搬箱路线、积木计数、分数排序、历史上限和备份格式。
- 浏览器测试对中英文各检查 10 种窗口尺寸，覆盖 360 × 740 到 3840 × 2160。还检查 4K 双人长算式、深浅色主题、底部菜单、全屏、静音与无人操作返回。
- 同时发送两个触点，验证闪算与数字寻踪两侧都能记分、气垫球两侧的触点过中线后仍各自控制原球拍。键鼠与轮流触摸都参与测试。
- 按游戏、人数和难度遍历 99 种组合。通过真实游戏逻辑跑完 42 局，覆盖全部 24 款游戏。测试时钟只在测试页中使用。路线包括三张浮岛、全部高尔夫球道、穿过全部 16 个圆环和复现 15 轮节奏。
- `tests/spatial.py` 分别以默认图形设置和禁用 WebGL 启动。六款游戏逐一测试三档画质，包括场景绘制、前后遮挡、坐标换算、触摸出球和暂停取消手势。若支持 `WEBGL_lose_context`，再检查对局中丢失图形上下文后能否切换到 CPU 绘制。
- 在 30、60、120 Hz 模拟回调下复用同一操作序列，比较游戏时间、得分和绘制次数。模拟连续低帧率，检查自动画质是否下调。这是逻辑验证，不能用来推算某台设备的实际帧率。
- 验证刷新后成绩保留、导出、取消清空、确认清空、恢复备份、损坏数据和存储不可用的处理。测试若检测到运行时网络请求或脚本错误就会失败。

## 到校后可快速复查的项目

1. 在准备长期放置游戏的目录里断网打开 HTML。切换全屏和夜间模式，确认实际观看距离下文字清楚。
2. 用两根手指分别操作气垫球，检查触控驱动是否能持续识别两个触点。若设备只能单点触摸，可用共用键盘或轮流游戏。
3. 完成一局，关闭浏览器并重新打开，检查成绩。若学校启用了系统还原，请确认重启后是否保留浏览器数据，并保存导出的备份。
4. 若画面卡顿，用省电画质复查。若浏览器策略禁用了本地脚本，请联系管理该一体机的老师。

## Running the checks

Players only need the HTML file. Developers can use the commands above with Node.js 24, Python 3.12 and Playwright for Python. To use an existing Chromium-based browser, skip the browser download and run `python tests/browser.py --browser "<executable path>"`. Optionally append specific HTML paths. The default checks both the source entry and the standalone build. The test creates its own browser context with networking disabled.

To check migration, run `python tests/upgrade.py "<path to v1.0.0 HTML>"`. This copies both builds into a temporary directory and verifies preferences, old and new scores, cold restarts and importing a legacy backup. Set `BROWSER_EXE` to select a browser for all three scripts.

- Rule tests cover arithmetic, connected maps, solvable circuits and crate layouts, unique Sudoku solutions, cube counts, board boundaries, computer moves, score ordering, history limits and backup validation.
- Browser checks cover both locales at ten sizes from 360 × 740 through 3840 × 2160, long two-player equations, themes, bottom menus, fullscreen, sound controls and the inactivity timeout.
- Two independent touch points answer together in Math Dash and Number Rush, then cross the center line in Air Hockey. Keyboard, mouse and turn-based touch are also exercised.
- The driver opens all 99 combinations of game, mode and difficulty. It completes 42 rounds across all 24 games. A test-only clock advances real game logic. The routes include every marble course and golf hole, a perfect run through 16 hoops and all 15 rounds of Echo Keys.
- `tests/spatial.py` runs once with normal graphics and once with WebGL disabled. It exercises six games at three settings, checks depth order and camera projections, rolls a ball by touch and cancels a drag by pausing. If `WEBGL_lose_context` is available, it also checks in-game recovery using the CPU renderer.
- The same input sequence runs at simulated 30, 60 and 120 Hz callbacks. The driver checks elapsed time, scores, draw limits and automatic quality reduction. These are logic checks, not hardware benchmarks.
- Tests exercise persistence after reload, export, cancellation, clearing, restoring, malformed data and blocked storage. A remote runtime request or a script error fails the test.

On the classroom panel, check readability in fullscreen and dark mode. Try two simultaneous touches in Air Hockey. Test persistence in the intended folder and keep an exported backup if school software resets the browser. Try Low graphics if frames stutter. If local scripts are disabled by policy, consult the device administrator.
