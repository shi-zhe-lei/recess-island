# Recess Island · 课间岛

[简体中文](README.md) · **[Download the offline ZIP](../../releases/latest/download/Recess-Island-offline.zip)** · [Get the single HTML file](../../releases/latest/download/Recess-Island.html) · [Releases](../../releases)

**24 offline games for classroom touchscreens**, including **6 games in 3D** and **11 with local two-player modes**. All support touch, mouse and keyboard, English and Chinese, and light and dark themes. No installation, account, internet connection or local server is required.

![English lobby in dark mode, with the 3D filter and first eight games](docs/lobby-en.png)

## Start playing

1. Extract the ZIP and keep `Recess-Island.html` in a permanent folder. The standalone HTML download works on its own.
2. Open the file in Edge or Chrome. Select **EN** for English and the fullscreen icon for classroom use. Sound is muted by default. Use the speaker to turn it on and the moon to enter dark mode.
3. Pick a game, read its controls, select a mode and press **Play**. Pause or return to the lobby from the bottom bar. Switching windows pauses the game.

For a high wall display, enable **Settings → Place menus at the bottom**. On a shared screen, an optional 3, 5 or 10 minute inactivity timeout returns to the lobby. It is off by default. Unfinished rounds do not count toward scores.

If you have the source tree, keep `art` and `src` alongside `index.html` and open the latter directly.

## Try the 3D games

Select **3D** in the lobby for all six. Start with Cube Count on an older panel. Rotate the model and check the height of each stack from above after answering. Try Coast Rally for speed, Cloud Pilot for steering in three dimensions, or Marble Isles for precise turns.

| Coast Rally | Cloud Pilot |
| --- | --- |
| ![Collect coins and dodge barriers on a coastal road](docs/coast.png) | ![Fly through a hoop at night over the islands](docs/flight.png) |
| **Island Golf** | **Star Bowling** |
| ![Aim a bank shot and set its power](docs/golf.png) | ![Line up a shot before the camera follows the bowling ball](docs/bowl.png) |

## Two players, one screen

Select **Two players** to show all 11 games and start the game picker in Duo mode.

- **Multi-touch** lets players answer, steer paddles, catch fruit, find numbers, jump or react at the same time. Both lanes get the same questions, grids, drops or hurdles.
- **Single-touch** works for Reef Pairs, Five in a Row, Reef Four, Island Golf and Star Bowling. Switch players after each hole or frame. A shared keyboard works too.

| Math Dash | Air Hockey |
| --- | --- |
| ![Two independent sets of answers to the same question](docs/math.png) | ![Blue and red paddles on a shared rink](docs/hockey.png) |

## All 24 games

| Game | Players | Tier | Controls and objective |
| --- | --- | --- | --- |
| Math Dash | 1–2 | Light | Answer for 45 seconds. Left `1 2 3 4`, right `7 8 9 0` |
| Reef Pairs | 1–2 | Light | Tap cards to match pairs. Minimize turns alone or take turns with a friend |
| Five in a Row | 1–2 | Light | Tap intersections. Play a friend or the computer and review the final board |
| Quick Signal | 1–2 | Light | Wait for GO. Press Space solo or use `F` and `J` in a duel |
| Light the Beacon | 1 | Light | Rotate tiles to connect every wire to the power source |
| Reef Four | 1–2 | Light | Tap a column or press `1–7`. Connect four pieces and review the final position |
| Pocket Sudoku | 1 | Light | Tap a cell and digit on a 4×4, 6×6 or 9×9 board. Mistakes add 5 seconds, hints add 30 |
| Number Rush | 1–2 | Light | Tap numbers in order. Left `WASD` and `F`, right arrows and Enter |
| Dock Crates | 1 | Light | Swipe or press the arrows to push crates. `Z` undoes a step and `R` resets |
| Echo Keys | 1 | Light | Repeat the pattern with taps or `1–4`. Works on mute |
| Treasure Maze | 1 | Standard | Swipe or use the pad, arrows or `WASD`. Collect the keys and open the chest |
| Bubble Trails | 1 | Standard | Connect three or more matching symbols. Use arrows, Space and Enter on a keyboard |
| Cloud Stacker | 1 | Standard | Tap or press Space to drop. A precise landing restores some width |
| Fruit Catch | 1–2 | Standard | Drag to catch fruit and dodge spiky pods. Left `A D`, right `← →` |
| Beach Hurdles | 1–2 | Standard | Tap to jump. Each player taps their own side or uses `F` or `J` |
| Cube Count · 3D | 1 | Standard | Rotate by dragging or using arrows. Count all cubes and tap the answer or press `1–4` |
| Air Hockey | 1–2 | Enhanced | Drag your paddle. First to five wins. Left `WASD`, right arrows |
| Star Skipper | 1 | Enhanced | Drag or use `A D` or `← →` to dodge rocks and collect stars |
| Prism Bounce | 1 | Enhanced | Drag or use `A D` or `← →`. Aim with the edge of the paddle |
| Coast Rally · 3D | 1 | Enhanced | Tap a lane or use `A D` or `← →` to collect coins and dodge traffic |
| Cloud Pilot · 3D | 1 | Enhanced | Drag or use `WASD` or arrows to steer and fly through 16 hoops |
| Marble Isles · 3D | 1 | Enhanced | Drag the virtual stick or use arrows. Collect every gem and reach the flag. Falls add 3 seconds |
| Island Golf · 3D | 1–2 | Enhanced | Drag toward the target and release. `← →` to aim, `↑ ↓` for power, Space to shoot. Three holes |
| Star Bowling · 3D | 1–2 | Enhanced | Aim sideways and release, or use `← →` and Space. Three frames with up to two rolls each |

Use `Tab` and `Enter` in menus. In Reef Pairs, Five in a Row and Light the Beacon, move with the arrows and confirm with Space. Press `P` or `Esc` to pause. Your browser may use `Esc` to leave fullscreen first.

## Choose a performance tier

Combine a category with **Performance** to filter by workload. The 10 Light games are mostly boards and quizzes. The 6 Standard games include motion, path drawing and a static 3D puzzle. The 8 Enhanced games feature fast collisions or moving 3D scenes. Difficulty, board size and computer strength are separate gameplay choices.

The 3D games use built-in models, perspective and depth testing. They use WebGL when available. If it is disabled, fails to start or loses its context during a game, a CPU renderer draws the same scene at reduced resolution and detail. Actual performance depends on the device.

**Settings → Graphics quality** adjusts rendering. For an older panel, start with Light games and Low graphics.

| Setting | Animation cap | Behavior |
| --- | --- | --- |
| Auto (default) | 30 or 60 fps | Uses the reported logical processor count to start and steps down on sustained slow frames |
| Low | 30 fps | Lower canvas resolution, no particles or decorative motion |
| Mid | 60 fps | Standard resolution and fewer effects |
| High | 60 fps | Higher resolution cap and full effects |

Rendering quality leaves the physics step and scoring rules unchanged. Five in a Row, Reef Four, Reef Pairs, Light the Beacon, Dock Crates and Cube Count stop requesting frames while waiting for input. **Reduce motion** is available separately.

## Scores and privacy

To upgrade from v1.0, export a backup from **Scores**, close the old page, keep the same `Recess-Island.html` filename and folder, and open it in the same browser. The new version reads existing records.

- Completed rounds save automatically. Personal bests or win/draw/loss totals are grouped by game, mode and difficulty. The most recent 60 results are kept without names, student IDs or timestamps.
- Results, settings and favorites stay in this browser's `localStorage`. Anyone sharing the browser can view or clear scores. The page uses local resources and does not upload data.
- **Export a JSON backup from Scores before moving the file, updating or switching browsers.** On the new copy, choose Restore and confirm. This replaces existing results and leaves preferences and favorites intact.
- Storage for local files varies by browser. Private windows, school reset software and cleared browser data can remove results. If storage is blocked, look for the warning and export before closing the page.

## Development and verification

There are no runtime packages to install. Edit the source and refresh `index.html`. Only developers building downloads or running tests need these commands.

```sh
node --test tests/core.test.cjs
node tools/build.cjs
python tools/package.py
```

The build embeds all SVGs, CSS and scripts in one HTML file with a content security policy for the bundled script. Packaging rebuilds it and writes the HTML file, a ZIP with a bilingual guide and `SHA256SUMS.txt` to `dist`.

[Browser test instructions](docs/TESTING.md) · [Chinese lobby preview](docs/lobby-zh.png)

Gary_6Stones
