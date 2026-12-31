const line: Record<string, string> = {
  settings:
    '<path d="M10 3l1-2h3l1 3 2 1 3-.6 2 3-2 2 .5 3 2.5 1-1 4-3 .2-2 2-.3 3h-4l-1-2-3-.5-2 1-3-3 1.2-2-.7-2-2.2-1v-4L4 8l1-2-.4-2 3-2z"/><circle cx="12" cy="12" r="4.1"/>',
  sound: '<path d="M3 9h4l6-5v16l-6-5H3z" fill="currentColor"/><path d="M16 8q3 4 0 8M19 5q6 7 0 14"/>',
  mute: '<path d="M2 9h4l6-5v16l-6-5H2z" fill="currentColor"/><path d="M16 9l6 6m0-6-6 6"/>',
  play: '<path d="M6 4Q6 1 9 3L21 10.5Q23 12 21 13.5L9 21Q6 23 6 20Z" fill="currentColor"/>',
  pause: '<path d="M8 5v14M16 5v14" stroke-width="5"/>',
  home: '<path d="M2 11L12 2l10 9m-18-1v11h6v-7h4v7h6V10"/>',
  restart: '<path d="M4 8A9 9 0 1 1 4 16M4 3v6h6"/>',
  back: '<path d="M20 12H4m7-7-7 7 7 7"/>',
  next: '<path d="M8 5l7 7-7 7"/>',
  prev: '<path d="M16 5l-7 7 7 7"/>',
  close: '<path d="M5 5l14 14M19 5L5 19"/>',
  lock: '<rect x="5" y="10" width="14" height="11" rx="3"/><path d="M8 10V7a4 4 0 1 1 8 0v3m-4 5v2"/>',
  hint: '<path d="M9 17c0-3-4-4-4-9a7 7 0 0 1 14 0c0 5-4 6-4 9zM10 21h4M12 17v-6"/>',
  camera: '<path d="M3 7h4l2-3h6l2 3h4v13H3z"/><circle cx="12" cy="13" r="4"/>',
  controls:
    '<path d="M8 12V5a2 2 0 1 1 4 0v7-3a2 2 0 1 1 4 0v4-2a2 2 0 1 1 4 0v5l-2 5H9L3 13q-1-3 2-2l3 3z"/>',
  aim: '<circle cx="12" cy="12" r="8"/><path d="M12 1v5m0 12v5M1 12h5m12 0h5"/>',
  full: '<path d="M3 9V3h6m6 0h6v6M3 15v6h6m6 0h6v-6"/>',
  check: '<path d="M3 13l6 6L21 5" stroke-width="3"/>',
  clock: '<circle cx="12" cy="13" r="8.5"/><path d="M12 8v5l4 2M10 1h4"/>',
  star: '<path fill="currentColor" d="M12 2l3 6.5 7 1-5 5 1.2 7-6.2-3.3-6.2 3.3L7 14.5l-5-5 7-1z"/>',
  medal:
    '<path fill="currentColor" d="M7 3h10v4q0 8-5 8T7 7z"/><path d="M7 5H2q0 7 6 7M17 5h5q0 7-6 7m-4 3v5m-5 1h10"/>',
  theme:
    '<path d="M12 2a10 10 0 1 0 0 20q3 0 1-4t4-4Q27 14 20 6q-3-4-8-4Z"/><path stroke-width="3" d="M7 14h.1M8 9h.1M13 6.5h.1M17 9h.1"/>',
  levels:
    '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  coin: '<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/>',
};
const colorful: Record<string, string> = {
  levels:
    '<g fill="#ffc45b" stroke="#ffe5a1" stroke-width="1.4">' +
    [0, 1, 2, 3]
      .map(
        (i) =>
          '<rect x="' + (i % 2 ? 27 : 5) + '" y="' + (i > 1 ? 27 : 5) + '" width="16" height="16" rx="4"/>'
      )
      .join('') +
    '</g>',
  missions:'<path fill="#e59832" stroke="#6b310e" stroke-width="3" d="M5 22Q5 9 14 9h20q9 0 9 13v17H5z"/><path stroke="#783410" stroke-width="5" d="M5 23h38"/><path stroke="#fff391" stroke-width="4" d="M13 11v27m22 0V11"/><rect x="19" y="19" width="10" height="11" rx="2" fill="#ffea6d"/><circle cx="24" cy="24" r="2" fill="#783410"/>',
  daily:
    '<rect x="5" y="8" width="38" height="35" rx="7" fill="#ffc884"/><rect x="5" y="7" width="38" height="33" rx="7" fill="#fff2cf"/><path fill="#ef6652" d="M5 18v-5q0-6 6-6h26q6 0 6 6v5z"/><path d="M15 5v6M33 5v6" stroke-width="5" stroke="#ffe8be" stroke-linecap="round"/><path d="M24 19l3 6 7 1-5 5 1 6-6-3-6 3 1-6-5-5 7-1z" fill="#f4a621"/>',
  modes:
    '<path fill="#87c9c2" stroke="#d8fff3" stroke-width="1.7" d="M4 28Q6 8 15 10q10 2 18 0 9-2 12 22 1 12-9 5l-6-6H18l-7 7q-11 7-7-10Z"/><path d="M10 21h10m-5-5v10" stroke="#24504d" stroke-width="4" stroke-linecap="round"/><circle fill="#eb6755" cx="36" cy="18" r="3.4"/><circle fill="#ffda62" cx="30" cy="24" r="3.4"/>',
};
export function icon(key: string) {
  return (
    '<svg aria-hidden="true" viewBox="0 0 ' +
    (colorful[key]
      ? '48 48">' + colorful[key]
      : '24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">' +
        line[key]) +
    '</svg>'
  );
}
export function button(action: string, label: string, art = action, cls = 'round') {
  return (
    '<button data-act="' +
    action +
    '" title="' +
    label +
    '" aria-label="' +
    label +
    '" class="' +
    cls +
    '">' +
    (art ? icon(art) : '') +
    '</button>'
  );
}
export function home(level: number, coins: number, sound: boolean) {
  return (
    '<header class="tools"><div>' +
    button('settings', 'Settings') +
    button('mute', 'Toggle sound', sound ? 'sound' : 'mute') +
    '</div><div><button class="wallet" data-act="skins" aria-label="Coin balance and collection"><i class="token">' +
    icon('star') +
    '</i>' +
    coins +
    '</button><button data-act="skins" class="round" aria-label="Marble collection" title="Marble collection"><i class="steel"></i></button></div></header>' +
    '<div class="menu"><div class="brand"><h1><span data-text="MARBLE">MARBLE</span><span data-text="MAZE">MAZE</span><b>3D</b><i></i><i></i></h1><p>Tilt. Navigate. Master the Maze.</p></div>' +
    '<div class="actions"><button data-act="start" class="play">' +
    icon('play') +
    '<strong>PLAY</strong><small>Level ' +
    level +
    '</small></button><nav>' +
    [
      ['levels', 'Levels'],
      ['daily', 'Daily'],
      ['missions','Missions'],
      ['modes', 'Modes'],
    ]
      .map(([id, label]) => '<button data-act="' + id + '">' + icon(id) + label + '</button>')
      .join('') +
    '</nav></div></div><footer>' +
    button('medals', 'Achievements', 'medal') +
    button('themes', 'Themes', 'theme') +
    '</footer>'
  );
}
