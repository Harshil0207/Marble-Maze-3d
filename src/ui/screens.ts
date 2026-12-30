import { button, icon } from './icons.ts';
import { modes, clock, totals, today, achievementInfo, prices } from '../game/save.ts';
import type { Award, Mode, Settings, Save, Category, Result } from '../game/save.ts';
import type { Maze } from '../maze/generate.ts';
import { worlds } from '../maze/math.ts';
import { skins, colors, finishNames, finishes } from '../art/Materials.ts';

export function action(id: string, label: string, primary = false, art = '') {
  return (
    '<button class="bar ' +
    (primary ? 'primary' : '') +
    '" data-act="' +
    id +
    '">' +
    (art ? icon(art) : '') +
    label +
    '</button>'
  );
}
export function header(title: string, sub = '', close = 'back') {
  return (
    '<div class="heading">' +
    button(close, 'Back', 'back') +
    '<h2>' +
    title +
    '</h2><span></span></div>' +
    (sub ? '<p class="sub">' + sub + '</p>' : '')
  );
}
export function panel(content: string, cls = '') {
  return (
    '<div class="overlay"><section class="dialog ' +
    cls +
    '" role="dialog" aria-modal="true">' +
    content +
    '</section></div>'
  );
}
export function stars(count: number, animated = false) {
  return (
    '<span class="stars ' +
    (animated ? 'pop' : '') +
    '">' +
    [0, 1, 2].map((i) => '<i class="' + (i < count ? 'on' : '') + '">' + icon('star') + '</i>').join('') +
    '</span>'
  );
}
export const coin = (n: number) =>
  '<span class="coins"><i class="token">' + icon('star') + '</i>' + n + '</span>';
export function hud(m: Maze, s: Settings, mode: Mode, run: number, turn: number) {
  const label =
    mode === 'endless'
      ? 'Maze ' + run
      : mode === 'daily'
        ? 'Daily'
        : mode === 'local'
          ? 'Player ' + turn
          : 'Level ' + m.level;
  const clockLabel =
    mode === 'zen' ? '' : '<div class="watch" id="watch">' + icon('clock') + '<span>00:00</span></div>';
  return (
    '<header class="tools">' +
    button('pause', 'Pause') +
    '<div class="status"><div><strong>' +
    label +
    '<small class="rank">' +
    (m.level === 500
      ? 'Final'
      : m.level <= 25
        ? 'Hard'
        : m.level <= 50
          ? 'Very Hard'
          : [
              '',
              'Expert',
              'Extreme',
              'Insane',
              'Nightmare',
              'Master',
              'Grandmaster',
              'Legendary',
              'Impossible+',
              'Ultimate',
            ][m.w]) +
    '</small></strong><div id="stars">' +
    stars(0) +
    '</div></div>' +
    clockLabel +
    '</div>' +
    button('restart', 'Restart') +
    '</header>' +
    '<div class="tip" id="tip"></div><div class="controls">' +
    (mode === 'hardcore' ? '' : button('hint', 'Hint')) +
    button('camera', 'Camera') +
    button('controls', 'Controls') +
    (s.controls === 2 ? button('calibrate', 'Calibrate', 'aim') : '') +
    '</div>' +
    '<div id="stick" class="' +
    (s.controls === 1 ? 'fixed ' + (s.left ? 'left' : 'right') : '') +
    '" ' +
    (s.controls !== 1 ? 'hidden' : '') +
    '><i></i></div>'
  );
}
export function pause(m: Maze, mode: Mode) {
  return panel(
    header('Paused', modes[mode][0] + ' · ' + worlds[m.w] + ' · ' + m.level, 'resume') +
      action('resume', 'Resume', true, 'play') +
      '<div class="pairs">' +
      action('restart', 'Restart', false, 'restart') +
      action('controls', 'Controls', false, 'controls') +
      action('settings', 'Settings', false, 'settings') +
      action('levels', 'Levels', false, 'levels') +
      '</div>' +
      action('home', 'Main menu', false, 'home'),
  );
}
export function modesList(save: Save) {
  return panel(
    header('Game modes') +
      '<div class="list">' +
      Object.entries(modes)
        .map(
          ([id, [name, desc]]) =>
            '<button class="row" data-act="' +
            (id === 'daily' ? 'daily' : 'mode:' + id) +
            '"><span><strong>' +
            name +
            '</strong><small>' +
            desc +
            (id === 'endless' ? ' Best ' + save.longest + '.' : '') +
            '</small></span>' +
            icon('next') +
            '</button>',
        )
        .join('') +
      '</div>',
  );
}
export function daily(save: Save) {
  const day = today(),
    best = save.records['daily:' + day];
  const date = new Date(day * 86400000).toLocaleDateString('en', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    timeZone: 'UTC',
  });
  return panel(
    header('Daily Challenge', date) +
      '<div class="daily">' +
      icon('daily') +
      '<strong>' +
      (best ? 'Challenge complete' : 'Today’s reward ' + coin(100)) +
      '</strong>' +
      (best
        ? stars(best.stars) + '<p>Best ' + clock(best.time, true) + '</p>'
        : '<p>Collect three stars or head straight for the flag.</p>') +
      '<p>Daily streak · ' +
      (save.lastDate >= day - 1 ? save.streak : 0) +
      ' days</p></div>' +
      action('mode:daily', best ? 'Play again' : 'Start challenge', true, 'play') +
      '<small>New maze at midnight UTC</small>',
  );
}
export function levelList(save: Save, world: number, selected: number, mode: Mode) {
  const first = world * 50 + 1,
    { wins, stars: count } = totals(save, first, first + 49);
  return panel(
    header('Level select', modes[mode][0]) +
      '<div class="world">' +
      (world ? button('prev', 'Previous world', 'prev') : '<span></span>') +
      '<div class="preview"><canvas id="preview" width="240" height="176"></canvas><div><small>WORLD ' +
      (world + 1) +
      '</small><h3>' +
      worlds[world] +
      '</h3><p>' +
      wins * 2 +
      '% &nbsp; · &nbsp; ' +
      icon('star') +
      ' ' +
      count +
      '/150</p></div></div>' +
      (world < 9 ? button('next', 'Next world', 'next') : '<span></span>') +
      '</div>' +
      '<div class="progress"><div style="width:' +
      wins * 2 +
      '%"></div></div>' +
      (save.unlocked < first
        ? '<small>Clear level ' + (first - 1) + ' to unlock this world.</small>'
        : '') +
      '<div class="tiles">' +
      Array.from({ length: 50 }, (_, j) => {
        const n = first + j,
          best = save.records['classic:' + n],
          locked = n > save.unlocked;
        return (
          '<button data-act="level:' +
          n +
          '" aria-label="Level ' +
          n +
          (locked ? ', locked' : best ? ', ' + best.stars + ' stars' : '') +
          '" class="' +
          (n === selected ? 'current ' : '') +
          (best?.stars === 3 ? 'perfect' : '') +
          '" ' +
          (locked ? 'disabled' : '') +
          '>' +
          n +
          (locked ? icon('lock') : best ? stars(best.stars) : '') +
          '</button>'
        );
      }).join('') +
      '</div>',
    'levels',
  );
}
export function medals(save: Save) {
  const { wins, stars } = totals(save);
  return panel(
    header('Achievements', wins + ' / 500 cleared · ' + stars + ' stars') +
      '<div class="list">' +
      achievementInfo
        .map(
          ([name, desc], i) =>
            '<div class="row ' +
            (save.achievements.includes(i) ? 'earned' : '') +
            '">' +
            icon(save.achievements.includes(i) ? 'medal' : 'lock') +
            '<span><strong>' +
            name +
            '</strong><small>' +
            desc +
            '</small></span></div>',
        )
        .join('') +
      '</div>',
  );
}
export const catalog: Record<Category, [string, string[]]> = {
  skin: ['Marbles', skins],
  finish: ['Boards', finishNames],
  table: ['Tables', ['Espresso', 'Mahogany', 'Slate', 'Midnight']],
  trail: ['Trails', ['None', 'Honey', 'Mint']],
  burst: ['Sparks', ['Champagne', 'Rose gold', 'Aurora']],
};
const hex = (v: number) => '#' + v.toString(16).padStart(6, '0');
export function collection(save: Save, cat: Category) {
  const tabs = Object.entries(catalog)
    .map(
      ([id, [name]]) =>
        '<button class="' +
        (cat === id ? 'chosen' : '') +
        '" data-act="cat:' +
        id +
        '">' +
        name +
        '</button>',
    )
    .join('');
  return panel(
    header('Collection') +
      '<div class="balance">' +
      coin(save.coins) +
      '</div><div class="tabs">' +
      tabs +
      '</div>' +
      (cat === 'finish'
        ? action(
            'autoTheme',
            save.customFinish ? 'Use world finishes' : 'World finishes selected',
            !save.customFinish,
          )
        : '') +
      '<div class="goods">' +
      catalog[cat][1]
        .map((name, i) => {
          const price = prices[cat][i],
            own = save.owned.includes(cat + i),
            active = save.selected[cat] === i && (cat !== 'finish' || save.customFinish);
          const color =
            cat === 'skin'
              ? hex(colors[i])
              : cat === 'finish'
                ? hex(finishes[i][1])
                : cat === 'table'
                  ? ['#815034', '#9f452d', '#674f46', '#252235'][i]
                  : cat === 'burst'
                    ? ['#ffdc79', '#fd9783', '#88fff4'][i]
                    : ['#614032', '#ffae29', '#62ffd7'][i];
          return (
            '<button data-act="buy:' +
            i +
            '" class="' +
            (active ? 'chosen' : '') +
            '" ' +
            (!own && price > save.coins ? 'disabled' : '') +
            '><i class="item ' +
            cat +
            '" style="--swatch:' +
            color +
            '"></i><strong>' +
            name +
            '</strong><small>' +
            (active ? 'Selected' : own ? 'Select' : coin(price)) +
            '</small></button>'
          );
        })
        .join('') +
      '</div><small>Cosmetics leave physics unchanged.</small>',
    'shop',
  );
}
function setting(
  s: Settings,
  key: keyof Settings,
  label: string,
  options?: string[],
  range?: [number, number, number],
) {
  const val = s[key],
    name = 'data-key="' + key + '" aria-label="' + label + '"';
  let input = '<input type="checkbox" ' + name + (val ? ' checked' : '') + '>';
  if (options)
    input =
      '<select ' +
      name +
      '>' +
      options
        .map((v, i) => '<option value="' + i + '"' + (val === i ? ' selected' : '') + '>' + v + '</option>')
        .join('') +
      '</select>';
  if (range)
    input =
      '<input type="range" ' +
      name +
      ' min="' +
      range[0] +
      '" max="' +
      range[1] +
      '" step="' +
      range[2] +
      '" value="' +
      val +
      '">';
  return '<label class="field">' + label + input + '</label>';
}
export const cameras = ['Classic', 'Top view', 'Follow'];
export function settings(s: Settings, controls: boolean, music: boolean) {
  const controlFields =
    setting(s, 'controls', 'Control mode', ['Drag', 'Joystick', 'Motion']) +
    (s.controls === 2
      ? action('calibrate', 'Calibrate here', false, 'aim') +
        setting(s, 'motion', 'Motion sensitivity', undefined, [0.4, 2, 0.05])
      : setting(s, 'touch', 'Touch sensitivity', undefined, [0.4, 2, 0.05]) +
        (s.controls === 1
          ? setting(s, 'left', 'Left-handed joystick')
          : setting(s, 'hold', 'Hold tilt on release'))) +
    setting(s, 'precision', 'Precision tilt') +
    setting(s, 'angle', 'Maximum tilt · ' + s.angle + '°', undefined, [10, 18, 1]) +
    setting(s, 'flipX', 'Invert left / right') +
    setting(s, 'flipZ', 'Invert up / down') +
    setting(s, 'camera', 'Camera', cameras);
  return panel(
    header(controls ? 'Controls' : 'Settings') +
      '<div class="list">' +
      (controls
        ? '<p class="explain">' +
          [
            'Drag anywhere to tilt. A longer drag tilts further.',
            'Drag the circular stick. Release to level the board.',
            'Choose Motion to enable sensors. Hold your device comfortably, then calibrate.',
          ][s.controls] +
          '</p>'
        : setting(s, 'mute', 'Mute all') +
          setting(s, 'sfx', 'Sound effects', undefined, [0, 1, 0.01]) +
          setting(s, 'music', 'Music volume', undefined, [0, 1, 0.01]) +
          action(music ? 'clearMusic' : 'music', music ? 'Remove music' : 'Choose local music') +
          setting(s, 'vibrate', 'Haptic feedback')) +
      controlFields +
      (controls
        ? '<p class="explain">Use WASD, arrow keys, mouse drag or a gamepad. Space levels the board. R restarts, H hints, C changes camera, Esc pauses, M toggles sound and F toggles fullscreen.</p>'
        : setting(s, 'quality', 'Graphics', ['Low', 'Medium', 'High']) +
          setting(s, 'adaptive', 'Automatic performance') +
          setting(s, 'reduced', 'Reduced motion') +
          setting(s, 'contrast', 'High contrast') +
          (document.fullscreenEnabled ? action('fullscreen', 'Toggle fullscreen', false, 'full') : '') +
          '<div class="pairs">' +
          action('export', 'Export save') +
          action('import', 'Import save') +
          '</div>' +
          action('reset', 'Reset progress')) +
      '</div>' +
      action('back', 'Done', true),
    'settings',
  );
}
export function confirmDialog(title: string, detail: string, yes: string) {
  return panel(
    '<h2>' +
      title +
      '</h2><p class="explain">' +
      detail +
      '</p>' +
      action(yes, 'Confirm', true) +
      action('back', 'Cancel'),
  );
}
export function results(
  mode: Mode,
  m: Maze,
  score: Result,
  award: Award | undefined,
  first: Result | undefined,
  run: number,
  save: Save,
  failed: boolean,
) {
  const local = mode === 'local',
    end = mode === 'endless',
    daily = mode === 'daily',
    time = mode === 'time';
  const title = failed
    ? end
      ? 'Run ended'
      : mode === 'perfect' || mode === 'expert'
        ? 'Objective missed'
        : 'Time’s up'
    : local
      ? first
        ? 'Challenge results'
        : 'Player 1 finished'
      : daily
        ? 'Daily complete'
        : m.level === 500 && !end
          ? 'World complete'
          : 'Level complete';
  const compare = (s: Result) => clock(s.time, true) + ' · ' + s.stars + ' stars · ' + s.falls + ' falls';
  const winner =
    first && Math.floor(first.time * 10) === Math.floor(score.time * 10)
      ? score.stars === first.stars
        ? first.falls - score.falls
        : score.stars - first.stars
      : first
        ? first.time - score.time
        : 0;
  const row = (a: string, b: string) => '<div><span>' + a + '</span><b>' + b + '</b></div>';
  return panel(
    '<h2>' +
      title +
      '</h2>' +
      stars(score.stars, true) +
      (first
        ? '<strong class="record">' +
          (winner === 0 ? 'Draw' : winner > 0 ? 'Player 2 wins' : 'Player 1 wins') +
          '</strong>'
        : award?.record
          ? '<strong class="record">New personal best</strong>'
          : '') +
      '<div class="summary">' +
      (first
        ? row('Player 1', compare(first)) + row('Player 2', compare(score))
        : row('Time', clock(score.time, true)) +
          row('Falls', String(score.falls)) +
          (time ? row('Time left', clock(score.remaining, true)) : '') +
          (award?.best
            ? row(
                time ? 'Best left' : 'Personal best',
                clock(time ? award.best.remaining : award.best.time, true),
              )
            : '') +
          (end
            ? row('Sequence', String(failed ? run - 1 : run)) + row('Longest', String(save.longest))
            : '') +
          (daily ? row('Streak', save.streak + ' days') : '') +
          (award?.coins ? row('Coins', coin(award.coins)) : '')) +
      '</div>' +
      (award?.coins ? '<small>' + award.bonus.join(' · ') + '</small>' : '') +
      (award && !failed && mode === 'classic' && award.best?.stars < 3
        ? '<small>Find all three stars for 30 bonus coins.</small>'
        : '') +
      (local && !first
        ? action('pass', 'Pass to Player 2', true)
        : failed
          ? action('restart', 'Try again', true)
          : daily || local || (m.level === 500 && !end)
            ? action('home', 'Main menu', true)
            : action('continue', end ? 'Next maze' : 'Next level', true, 'play')) +
      '<div class="pairs">' +
      (!failed ? action('restart', 'Replay', false, 'restart') : '') +
      action('levels', 'Levels', false, 'levels') +
      '</div>' +
      (!failed && (daily || first || (m.level === 500 && !end))
        ? ''
        : action('home', 'Home', false, 'home')),
    'results',
  );
}
