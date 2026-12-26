# Recess Island · 课间岛

[简体中文](README.md) · **[Download the offline ZIP](../../releases/latest/download/Recess-Island-offline.zip)** · [Get the single HTML file](../../releases/latest/download/Recess-Island.html) · [Releases](../../releases)

**12 offline games for classroom touchscreens.** All support touch, mouse and keyboard. Six let two people play on one screen. No installation, account, internet connection or local server is required.

![All 12 games in the English lobby with the night theme](docs/lobby-en.png)

## Start playing

1. Extract the ZIP and keep `Recess-Island.html` in a permanent folder. The standalone HTML download works on its own.
2. Open the file in Edge or Chrome. Select **EN** for English and the fullscreen icon for classroom use. Sound is muted by default. Use the speaker to turn it on and the moon to enter dark mode.
3. Pick a game, read its controls, select a mode and press **Play**. Pause or return to the lobby from the bottom bar. Switching windows pauses the game.

For a high wall display, enable **Settings → Place menus at the bottom**. On a shared screen, an optional 3, 5 or 10 minute inactivity timeout returns to the lobby. It is off by default. Unfinished rounds do not count toward scores.

If you have the source tree, keep `art` and `src` alongside `index.html` and open the latter directly.

## Two players, one screen

On a multi-touch panel, each player can answer, drag a paddle or catch fruit independently. Math Dash shares questions and choices across lanes. Fruit Catch gives both sides identical drops. With single-touch hardware, try turn-based play or share the keyboard.

| Math Dash | Air Hockey |
| --- | --- |
| ![Two independent sets of answers to the same question](docs/math.png) | ![Blue and red paddles on a shared rink](docs/hockey.png) |

| Game | Players | Tier | Controls and objective |
| --- | --- | --- | --- |
| Math Dash | 1–2 | Light | Answer for 45 seconds. Left `1 2 3 4`, right `7 8 9 0` |
| Reef Pairs | 1–2 | Light | Tap cards to match pairs. Minimize turns alone or take turns with a friend |
| Five in a Row | 1–2 | Light | Tap intersections. Play a friend or the computer and review the final board |
| Quick Signal | 1–2 | Light | Wait for GO. Press Space solo or use `F` and `J` in a duel |
| Light the Beacon | 1 | Light | Rotate tiles to connect every wire to the power source |
| Treasure Maze | 1 | Standard | Swipe or use the pad, arrows or `WASD`. Collect the keys and open the chest |
| Bubble Trails | 1 | Standard | Connect three or more matching symbols. Use arrows, Space and Enter on a keyboard |
| Cloud Stacker | 1 | Standard | Tap or press Space to drop. A precise landing restores some width |
| Fruit Catch | 1–2 | Standard | Drag to catch fruit and dodge spiky pods. Left `A D`, right `← →` |
| Air Hockey | 1–2 | Enhanced | Drag your paddle. First to five wins. Left `WASD`, right arrows |
| Star Skipper | 1 | Enhanced | Drag or use `A D` or `← →` to dodge rocks and collect stars |
| Prism Bounce | 1 | Enhanced | Drag or use `A D` or `← →`. Aim with the edge of the paddle |

Use `Tab` and `Enter` in menus. In Reef Pairs, Five in a Row and Light the Beacon, move with the arrows and confirm with Space. Press `P` or `Esc` to pause. Your browser may use `Esc` to leave fullscreen first.

## Choose a performance tier

**Performance** filters games by their typical workload. Light covers mostly static boards and quizzes, Standard includes movement and path drawing, and Enhanced adds fast collisions and effects. Difficulty, board size and computer strength are separate gameplay choices.

**Settings → Graphics quality** adjusts rendering. For an older panel, start with Light games and Low graphics.

| Setting | Animation cap | Behavior |
| --- | --- | --- |
| Auto (default) | 30 or 60 fps | Uses the reported logical processor count to start and steps down on sustained slow frames |
| Low | 30 fps | Lower canvas resolution, no particles or decorative motion |
| Mid | 60 fps | Standard resolution and fewer effects |
| High | 60 fps | Higher resolution cap and full effects |

Rendering quality leaves the physics step and scoring rules unchanged. The three turn-based boards stop requesting frames while waiting for input. **Reduce motion** is available separately.

## Scores and privacy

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
