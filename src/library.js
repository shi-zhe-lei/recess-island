(function (R) {
  'use strict';
  // Category filters and CPU/GPU cost are separate from game difficulty.
  const catalog = [
    {
      id: 'math', cat: 'puzzle', tier: 1, duo: true, unit: 'points', timed: true,
      name: ['闪算对决', 'Math Dash'],
      detail: ['45 秒内选出正确答案。答对得 10 分，答错会停顿一下。双人用同一套题，各自作答。',
        'Choose the right answer in 45 seconds. Earn 10 points per hit. Mistakes cost time. Both sides get the same questions at their own pace.'],
      hint: ['点选答案 · 1 2 3 4', 'Tap an answer · 1 2 3 4'],
      versus: ['各点一侧 · 左 1 2 3 4  /  右 7 8 9 0', 'Tap your side · Left 1 2 3 4  /  Right 7 8 9 0'],
      levels: [['20 以内', '四则运算', '混合运算'], ['Up to 20', 'All operations', 'Two steps']]
    },
    {
      id: 'hockey', cat: 'arcade', tier: 3, duo: true, unit: 'match', timed: true, fixedDuo: true,
      name: ['海风气垫球', 'Air Hockey'],
      detail: ['用球拍把球打进对方的球门，先得 5 分获胜。单人守左侧，双人可同时拖动各自的球拍。',
        'Knock the puck through the other goal. First to 5 wins. Defend the left side in solo play. Two players can drag at the same time.'],
      hint: ['拖动左侧球拍 · WASD 或方向键', 'Drag on the left · WASD or arrows'],
      versus: ['各拖一侧 · 左 WASD  /  右 方向键', 'Drag on your side · Left WASD  /  Right arrows']
    },
    {
      id: 'pairs', cat: 'puzzle', tier: 1, duo: true, unit: 'moves', lower: true,
      name: ['海洋翻翻乐', 'Reef Pairs'],
      detail: ['每次翻两张牌，找出所有相同的图案。单人比谁用的次数少。双人轮流翻，配对得 1 分并继续，失误换人。',
        'Flip two cards to find each matching pair. In solo play, use as few turns as possible. With two players, score a point and go again on a match. Otherwise, switch turns.'],
      hint: ['点按翻牌 · 方向键移动，空格翻牌', 'Tap a card · Arrows to move, Space to flip'],
      levels: [['6 对', '10 对', '14 对'], ['6 pairs', '10 pairs', '14 pairs']]
    },
    {
      id: 'orbit', cat: 'arcade', tier: 3, unit: 'points', timed: true,
      name: ['星际穿梭', 'Star Skipper'],
      detail: ['左右驾驶飞船，避开陨石，收集星星。每颗星得 10 分，每飞行一秒得 1 分。护盾能承受 3 次撞击。',
        'Steer past asteroids and collect stars. Earn 10 points per star and 1 point per second in flight. Your shield can take three hits.'],
      hint: ['按住左右拖动 · A D 或 ← →', 'Drag sideways · A D or ← →']
    },
    {
      id: 'five', cat: 'puzzle', tier: 1, duo: true, unit: 'match', fixedDuo: true,
      name: ['五子棋', 'Five in a Row'],
      detail: ['黑棋先手。横、竖或斜向连成至少五子即获胜。单人与电脑对弈，双人轮流落子。棋盘下满未分胜负则和棋。',
        'Black starts. Connect at least five stones horizontally, vertically or diagonally. Play the computer or take turns with a friend. A full board without a win is a draw.'],
      hint: ['点交叉点落子 · 方向键移动，空格落子', 'Tap an intersection · Arrows to move, Space to place']
    },
    {
      id: 'fruit', cat: 'speed', tier: 2, duo: true, unit: 'points', timed: true,
      name: ['果园接力', 'Fruit Catch'],
      detail: ['45 秒内用篮子接水果。每个水果得 5 分，碰到刺球扣 5 分，最低 0 分。双人两边掉落的物品相同。',
        'Catch fruit for 45 seconds. Gain 5 points per fruit and lose 5 per spiky pod, down to zero. Both lanes get the same drops.'],
      hint: ['左右拖动篮子 · A D 或 ← →', 'Drag the basket · A D or ← →'],
      versus: ['各拖一侧 · 左 A D  /  右 ← →', 'Drag your basket · Left A D  /  Right ← →']
    },
    {
      id: 'trails', cat: 'puzzle', tier: 2, unit: 'points', timed: true,
      name: ['泡泡连线', 'Bubble Trails'],
      detail: ['60 秒内，划过至少 3 个相同图案的相邻泡泡，再松开消除。可斜连，原路返回可撤回。每条线得分为泡泡数的平方。',
        'In 60 seconds, trace 3 or more matching bubbles and release. Diagonals count. Backtrack to undo. A chain of 4 earns 4 × 4 points.'],
      hint: ['划线后松开 · 方向键移动，空格选取，回车消除', 'Drag and release · Arrows to move, Space to link, Enter to clear']
    },
    {
      id: 'signal', cat: 'speed', tier: 1, duo: true, unit: 'ms', lower: true, timed: true,
      name: ['闪电反应', 'Quick Signal'],
      detail: ['看到「点！」才按下。单人比平均反应时间，抢按或超时记 3 秒。双人抢先点到得 1 分，抢按则对方得 1 分。',
        'Wait for “GO!” before tapping. Solo play measures your average reaction. A false start or timeout counts as 3 seconds. In a duel, the first tap wins a point. An early tap gives it away.'],
      hint: ['点按信号区 · 空格键', 'Tap the signal area · Space'],
      versus: ['各点一侧 · 左 F  /  右 J', 'Tap your side · Left F  /  Right J'],
      levels: [['3 轮', '5 轮', '9 轮'], ['3 rounds', '5 rounds', '9 rounds']]
    },
    {
      id: 'maze', cat: 'puzzle', tier: 2, unit: 'time', lower: true,
      name: ['寻宝迷宫', 'Treasure Maze'],
      detail: ['从左上角出发，收齐所有钥匙，再走到右下角打开宝箱。尽快完成，走过的路会留下足迹。',
        'Start at the top left, collect every key, then reach the chest at the bottom right. Finish as fast as you can. Footprints mark the paths you have explored.'],
      hint: ['按住方向盘或在迷宫内滑动 · WASD 或方向键', 'Hold the pad or swipe in the maze · WASD or arrows']
    },
    {
      id: 'tower', cat: 'speed', tier: 2, unit: 'floors', timed: true,
      name: ['云端叠塔', 'Cloud Stacker'],
      detail: ['在方块对齐时落下，超出下层的部分会被切掉。精准对齐能恢复一点宽度。完全错开时本局结束。',
        'Drop each block onto the one below. Overhanging edges fall away. A precise drop restores a little width. Miss the stack and the round ends.'],
      hint: ['点按任意游戏区域落下 · 空格键', 'Tap the play area to drop · Space']
    },
    {
      id: 'circuit', cat: 'puzzle', tier: 1, unit: 'moves', lower: true,
      name: ['点亮灯塔', 'Light the Beacon'],
      detail: ['点按格子让线路顺时针旋转。从左上角的电源出发，让每个格子都亮起来。尝试用最少的步数完成。',
        'Tap a tile to rotate it clockwise. Route power from the top left to light up every tile. Aim for the fewest turns.'],
      hint: ['点按旋转 · 方向键移动，空格旋转', 'Tap to rotate · Arrows to move, Space to turn'],
      levels: [['4 × 4', '5 × 5', '6 × 6'], ['4 × 4', '5 × 5', '6 × 6']]
    },
    {
      id: 'prism', cat: 'arcade', tier: 3, unit: 'points', timed: true,
      name: ['彩砖弹射', 'Prism Bounce'],
      detail: ['移动挡板接住弹球，击碎彩砖。每块得 10 分，清空一屏进入下一关。用挡板边缘调整反弹方向，漏接 3 次结束。',
        'Keep the ball in play to break bricks for 10 points each. Clear a wave to start the next. Aim with the edges of your paddle. Three misses end the game.'],
      hint: ['左右拖动挡板 · A D 或 ← →', 'Drag your paddle · A D or ← →']
    }
  ];
  const t = (zh, en) => R.pref.lang === 'en' ? en : zh;
  const local = pair => t(pair[0], pair[1]);
  const game = id => catalog.find(m => m.id === id);
  const name = id => local(game(id).name);
  const levelName = (meta, mode, level) => meta.fixedDuo && mode === 2
    ? t('同屏', 'Local') : meta.levels ? local(meta.levels)[level] : t(['简单', '普通', '困难'], ['Easy', 'Normal', 'Hard'])[level];
  const tierName = tier => t(['全部性能', '轻量', '标准', '增强'], ['All tiers', 'Light', 'Standard', 'Enhanced'])[tier];
  const modeName = mode => mode === 1 ? t('单人', 'Solo') : t('双人', 'Duo');
  const hint = (meta, mode) => local(mode === 2 && meta.versus ? meta.versus : meta.hint);
  const sideName = (index, meta, mode) => {
    if (mode === 1 && index === 1) return t('电脑', 'CPU');
    if (meta.id === 'five') return index ? t('白棋', 'White') : t('黑棋', 'Black');
    return index ? t('红队', 'Red') : t('蓝队', 'Blue');
  };
  function points(meta, value) {
    if (meta.unit === 'ms') return value + ' ms';
    if (meta.unit === 'time') return (value / 10).toFixed(1) + t(' 秒', ' s');
    if (meta.unit === 'moves') return value + t(meta.id === 'pairs' ? ' 次' : ' 步', value === 1 ? ' turn' : ' turns');
    if (meta.unit === 'floors') return value + t(' 层', value === 1 ? ' floor' : ' floors');
    return value + t(' 分', value === 1 ? ' pt' : ' pts');
  }
  Object.assign(R, { catalog, game, t, local, name, levelName, tierName, modeName, hint, sideName, points });
})(globalThis.Island);
