(function (R) {
  'use strict';
  const paths = {
    cube: '<path d="M12 2 2.8 7v10L12 22l9.2-5V7ZM3 7l9 5 9-5M12 12v10M7.5 4.5l9.2 5.1"/>',
    play: '<path fill="currentColor" d="M6 4.5Q6 2 8.3 3.3L20 10.5Q22 12 20 13.5L8.3 20.7Q6 22 6 19.5Z"/>',
    pause: '<path d="M8 5v14M16 5v14" stroke-width="4"/>',
    close: '<path d="M6 6l12 12M18 6L6 18"/>',
    back: '<path d="M20 12H4m7-7-7 7 7 7"/>',
    home: '<path d="M3 10l9-7 9 7v9a2 2 0 0 1-2 2h-4v-7H9v7H5a2 2 0 0 1-2-2Z"/>',
    joystick: '<path d="M9 6h6c4 0 5 3 6.5 10.5.7 3.8-2.1 5-4.3 2L15 16H9l-2.2 2.5c-2.2 3-5 1.8-4.3-2C4 9 5 6 9 6Z"/><path d="M6 11h4m-2-2v4m7-1h.2M18 10h.2"/>',
    heart: '<path d="M12 21S2 15 2 8.5C2 3 8.5 1 12 6c3.5-5 10-3 10 2.5C22 15 12 21 12 21Z"/>',
    trophy: '<path d="M6 3h12v5c0 5-2.7 8-6 8s-6-3-6-8Zm0 2H2c0 4 1 7 5 7M18 5h4c0 4-1 7-5 7M12 16v4m-4 1h8"/>',
    speaker: '<path d="M3 9h4l5-5v16l-5-5H3Z"/><path d="M16 8q4 4 0 8m3-11q7 7 0 14"/>',
    mute: '<path d="M3 9h4l5-5v16l-5-5H3ZM16 9l6 6m0-6-6 6"/>',
    sun: '<circle cx="12" cy="12" r="4.5"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.4 1.4m11.2 11.2L19 19M5 19l1.4-1.4M17.6 6.4 19 5"/>',
    moon: '<path d="M21.5 14.4A9.5 9.5 0 1 1 9.6 2.5a8.4 8.4 0 0 0 11.9 11.9Z"/>',
    system: '<rect x="2" y="4" width="20" height="14" rx="3"/><path d="M8 21h8m-4-3v3"/>',
    full: '<path d="M3 9V4q0-1 1-1h5m6 0h5q1 0 1 1v5m0 6v5q0 1-1 1h-5m-6 0H4q-1 0-1-1v-5"/>',
    shrink: '<path d="M3 9h6V3m6 0v6h6m0 6h-6v6M9 21v-6H3"/>',
    language: '<circle cx="12" cy="12" r="9.5"/><ellipse cx="12" cy="12" rx="4" ry="9.5"/><path d="M3 12h18"/>',
    settings: '<path d="m10 2-.7 2.2-2.6 1.5-2.2-.5-2 3.5 1.6 1.8v3l-1.6 1.8 2 3.5 2.2-.5 2.6 1.5L10 22h4l.7-2.2 2.6-1.5 2.2.5 2-3.5-1.6-1.8v-3l1.6-1.8-2-3.5-2.2.5-2.6-1.5L14 2Z"/><circle cx="12" cy="12" r="3.5"/>',
    filter: '<path d="M3 7h6m4 0h8M3 17h10m4 0h4"/><circle cx="10" cy="7" r="2.5"/><circle cx="15" cy="17" r="2.5"/>',
    random: '<path d="M3 6h2c6 0 7 12 13 12h3m-3-3 3 3-3 3M3 18h2q2 0 4.5-3.5m5-5C16 7 17 6 19 6h2m-3-3 3 3-3 3"/>',
    grid: '<rect x="3" y="3" width="7" height="7" rx="1.6"/><rect x="14" y="3" width="7" height="7" rx="1.6"/><rect x="3" y="14" width="7" height="7" rx="1.6"/><rect x="14" y="14" width="7" height="7" rx="1.6"/>',
    solo: '<circle cx="12" cy="7" r="4"/><path d="M4 21v-1a8 6 0 0 1 16 0v1"/>',
    duo: '<circle cx="9" cy="7" r="3.5"/><path d="M2 20v-1a7 5 0 0 1 14 0v1M16 4a3.5 3.5 0 1 1 0 7m2 4q4 1 4 5"/>',
    puzzle: '<path d="M4 4h5a3 3 0 1 1 6 0h5v5a3 3 0 0 0 0 6v5h-5a3 3 0 0 0-6 0H4v-5a3 3 0 1 1 0-6Z"/>',
    bolt: '<path d="M14 2 4 14h7l-1 8 10-12h-7Z"/>',
    arcade: '<path d="M5 14h14l3 6H2Zm7 0V9m4 2h2"/><circle cx="12" cy="5.5" r="3.5"/>',
    down: '<path d="m6 9 6 6 6-6"/>',
    next: '<path d="m9 6 6 6-6 6"/>',
    check: '<path d="m4 12 5 5L20 6"/>',
    reload: '<path d="M3 11a9 9 0 1 1 2 7M3 5v6h6"/>',
    time: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    lock: '<rect x="4" y="10" width="16" height="12" rx="3"/><path d="M7 10V7a5 5 0 0 1 10 0v3M12 15v2"/>',
    info: '<circle cx="12" cy="12" r="10"/><path d="M12 8v.2m-1 3.8h1v5m-1 0h2"/>',
    alert: '<path d="M10 4q2-3 4 0l8 15q0 2-2 2H4q-2 0-2-2ZM12 9v4m0 4v.1"/>',
    crown: '<path d="m3 6 5 5 4-7 4 7 5-5-2 13H5Zm2 10h14"/>',
    download: '<path d="M12 3v12m-5-5 5 5 5-5M3 16v3a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-3"/>',
    upload: '<path d="M12 15V3m-5 5 5-5 5 5M3 16v3a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-3"/>',
    trash: '<path d="M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15m-8 5v5m4-5v5"/>',
    hand: '<path d="M7 13V5a2 2 0 1 1 4 0v6-2a2 2 0 1 1 4 0v2a2 2 0 1 1 4 0v1a2 2 0 0 1 3 2v2q-1 6-7 6h-3q-4 0-7-5l-3-5q0-3 3-1Z"/>',
    star: '<path d="M12 2l3 6.5 7 .9-5 5 1.2 7-6.2-3.3-6.2 3.3 1.2-7-5-5 7-.9Z"/>'
  };
  function icon(id, size = 22, solid = false) {
    return `<svg aria-hidden="true" class="ico ico-${id}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="${solid ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${paths[id] || ''}</svg>`;
  }
  function bars(tier) {
    return `<span class="bars bars-${tier}" aria-hidden="true"><i></i><i></i><i></i></span>`;
  }
  Object.assign(R, { icon, bars });
})(window.Island);
