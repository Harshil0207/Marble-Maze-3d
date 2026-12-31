import {display} from './showcase.ts';
import { button, icon } from './icons.ts';
import {rules} from '../maze/worldRules.ts';
import {livingCount} from '../maze/living.ts';
import {dailyLevel} from '../game/session.ts';
import { career, modes, clock, totals, today, achievementInfo, prices, progress, modeLevel, activeStreak, dailyDates } from '../game/save.ts';
import type { Award, Mode, Settings, Save, Category, Result } from '../game/save.ts';
import type { Maze } from '../maze/generate.ts';
import { worlds } from '../maze/math.ts';
import { skins, finishNames, finishes } from '../art/Materials.ts';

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
    (m.dials?'Living':m.level === 500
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
    '<div class="vitals">' + clockLabel + '<div id="lives" role="img"></div></div>' +
    '</div>' +
    button('restart', 'Restart') +
    '</header>' +
    '<div class="tip" id="tip"></div><div class="controls">' +
    (mode === 'hardcore' ? '' : button('hint', 'Hint')) +
    button('camera', 'Hold for full board') +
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
function vaultButton(m:Maze,s:Save,vault:boolean){
  const time=s.vaults[m.level];
  return '<button class="bar vault" data-act="vault">'+(vault?'Restart in Classic':
    'Star Vault · '+(time?'Best '+clock(time,true):'3 stars · +'+(40+m.w*5)+' coins'))+'</button>';
}
export function pause(m: Maze, mode: Mode,vault:boolean,save:Save) {
  return panel(
    header('Paused', modes[mode][0] + ' · ' + worlds[m.w] + ' · ' + m.level, 'resume') +
      (mode==='classic'?'<div class="mechanic" style="--ink:'+rules[m.w][2]+'"><strong>'+rules[m.w][0]+'</strong><small>'+rules[m.w][1]+'</small></div>':'')+
      action('resume', 'Resume', true, 'play') + (mode==='classic'?vaultButton(m,save,vault):'')+
      '<div class="pairs">' +
      action('restart', 'Restart', false, 'restart') +
      action('controls', 'Controls', false, 'controls') +
      action('settings', 'Settings', false, 'settings') +
      (mode==='living'?action('living','Labyrinths'):mode==='daily' ? action('daily','Daily history',false,'daily') : action('levels', 'Levels', false, 'levels')) +
      '</div>' +
      action('home', 'Main menu', false, 'home'),
  );
}
export function labyrinths(save:Save){
  const next=modeLevel(save,'living');
  const wins=totals(save,1,livingCount,'living').wins;
  const rows=Array.from({length:livingCount},(_,i)=>{
    const n=i+1,r=save.records['living:'+n];
    return '<button class="row" data-act="lab:'+n+'" '+(n>next?'disabled':'')+'><b>'+String(n).padStart(2,'0')+'</b>'+
      '<span><strong>'+worlds[i]+'</strong><small>'+(r?'Best '+clock(r.time,true)+' · Replay':n===next?'First clear · 50 coins':'Complete labyrinth '+i)+'</small></span>'+
      icon(n>next?'lock':r?'star':'play')+'</button>';
  }).join('');
  return panel(header('Living Labyrinth',wins+' / '+livingCount+' aligned')+
    '<div class="dial-help"><svg viewBox="0 0 80 80" aria-hidden="true">'+
    [33,24,15].map((r,i)=>'<circle cx="40" cy="40" r="'+r+'" fill="none" stroke="'+(i===1?'#83e2ca':'#ffd483')+'" stroke-width="5" stroke-linecap="round" stroke-dasharray="'+(2*Math.PI*r-19)+' 22" transform="rotate('+(i*115+40)+' 40 40)"/>').join('')+
    '<circle cx="40" cy="40" r="5" fill="#83e2ca"/></svg><span><strong>Turn the rings</strong>Roll to each star. Your marble waits while the ring turns. Follow the opening inward to the flag.</span></div>'+
    '<small>Three lives · Return to your last star after a fall.</small>'+
    '<div class="list">'+rows+'</div>','labyrinths');
}
function modeStats(s:Save,mode:Mode) {
  if(mode==='living')return totals(s,1,livingCount,'living').wins+' / '+livingCount+' aligned · 50 coins per first clear';
  if(mode==='daily')return (s.records['daily:'+today()]?'Reward claimed':'100 coins available')+' · '+activeStreak(s)+'-day streak';
  if(mode==='local')return s.duels+(s.duels===1?' match':' matches')+' completed';
  if(mode==='endless')return 'Best sequence · '+s.longest;
  const {wins,stars}=totals(s,1,500,mode);
  return 'Level '+modeLevel(s,mode)+' · '+wins+' cleared · '+stars+' stars';
}
export function modesList(save: Save) {
  return panel(
    header('Game modes') +
      '<div class="list">' +
      Object.entries(modes)
        .map(
          ([id, [name, desc]]) =>
            '<button class="row" data-act="' +
            (id === 'living'?'living':id === 'daily' ? 'daily' : 'mode:' + id) +
            '"><span><strong>' +
            name +
            '</strong><small>' +
            desc +
            '</small><b class="mode-stat">'+modeStats(save,id as Mode)+'</b></span>' +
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
  const week=Array.from({length:7},(_,i)=>{
    const d=day-6+i, win=!!save.records['daily:'+d];
    const date=new Date(d*86400000);
    return '<span class="'+(win?'won':'')+'" aria-label="'+date.toISOString().slice(0,10)+(win?' completed':' not completed')+'">'+
      date.toLocaleDateString('en',{weekday:'short',timeZone:'UTC'})+'<b>'+ (win?'✓':date.getUTCDate())+'</b></span>';
  }).join('');
  const level=dailyLevel(day);
  return panel(
    header('Daily Challenge', date+' · UTC') +
      '<div class="daily">' +
      '<b>'+worlds[Math.floor((level-1)/50)]+' · Level '+level+'</b>' +
      '<strong>' +
      (best ? '100 coins claimed' : 'Today’s reward ' + coin(100)) +
      '</strong>' +
      (best
        ? stars(best.stars) + '<p>Best ' + clock(best.time, true) + ' · Replay for a better score</p>'
        : '<p>Collect three stars or head straight for the flag.</p>') +
      '<div class="week">'+week+'</div><p>Streak · '+activeStreak(save,day)+(activeStreak(save,day)===1?' day':' days')+' · Best '+save.bestStreak+
      '</p><small>'+dailyDates(save).length+(dailyDates(save).length===1?' challenge':' challenges')+' won · One reward per UTC day</small></div>' +
      action('mode:daily', best ? 'Play again' : 'Start challenge', true, 'play') +
      '<small>Next maze in <time id="reset-clock"></time> · Midnight UTC</small>',
  );
}
export function levelList(mode: Mode) {
  return panel(
    header('Level select', modes[mode][0]) +
      '<div class="world">' + button('prev', 'Previous world') +
      '<div class="preview" aria-live="polite"><span class="world-art"></span><div class="world-info"></div></div>' +
      button('next', 'Next world') + '</div>' +
      '<div class="progress"><div></div></div><small class="world-note"></small>' +
      '<div class="map-tools"><select class="atlas-select" aria-label="Choose world"></select><button data-act="layout:map">Map</button><button data-act="layout:grid">Grid</button></div><div class="atlas" tabindex="0" aria-label="World map" role="region"></div><div class="tile-window"><div class="tiles"></div></div>', 'levels');
}

// This dialog stays mounted while browsing. Only the current world's data changes.
export function updateWorld(root: HTMLElement, save: Save, world: number, direction: number, top?: number, mode:Mode='classic') {
  const first = world * 50 + 1, selected = modeLevel(save,mode);
  const available=Math.max(selected,save.unlocked);
  const { wins, stars: count } = totals(save, first, first + 49, mode);
  const preview = root.querySelector<HTMLElement>('.preview')!;
  const art = preview.querySelector<HTMLElement>('.world-art')!;
  const grid = root.querySelector<HTMLElement>('.tiles')!;
  root.querySelector<HTMLButtonElement>('[data-act="prev"]')!.disabled = world === 0;
  root.querySelector<HTMLButtonElement>('[data-act="next"]')!.disabled = world === worlds.length - 1;
  art.style.backgroundPosition = (world % 5) * 25 + '% ' + Math.floor(world / 5) * 100 + '%';
  preview.querySelector('.world-info')!.innerHTML = '<small>WORLD ' + (world + 1) +
    '</small><h3>' + worlds[world] + '</h3><p>' + wins * 2 + '% &nbsp; · &nbsp; ' +
    icon('star') + ' ' + count + '/150</p>';
  root.querySelector<HTMLElement>('.progress div')!.style.transform = 'scaleX(' + wins / 50 + ')';
  root.querySelector('.world-note')!.textContent = available < first
    ? 'Clear level ' + (first - 1) + ' to unlock this world.'
    : wins + ' of 50 levels cleared';
  grid.innerHTML = Array.from({ length: 50 }, (_, j) => {
        const n = first + j,
          best = save.records[mode+':' + n],
          locked = n > available;
        return (
          '<button data-act="level:' +
          n +
          '" aria-label="Level ' +
          n +
          (locked ? ', locked' : best ? ', ' + best.stars + ' stars' : '') + (mode==='classic' && save.vaults[n]?', Star Vault open':'')+
          '" class="' +
          (mode==='classic' && save.vaults[n]?'vaulted ':'')+ (n === selected ? 'current ' : '') +
          (best?.stars === 3 ? 'perfect' : '') +
          '" ' +
          (locked ? 'disabled' : '') +
          '>' +
          n +
          (locked ? icon('lock') : best ? stars(best.stars) : '') +
          '</button>'
        );
      }).join('');
  const current = grid.querySelector<HTMLElement>('.current');
  grid.scrollTop = top ?? (current ? current.offsetTop - (grid.clientHeight - current.offsetHeight) / 2 : 0);
  for (const part of [preview, grid]) {
    part.getAnimations().forEach(animation => animation.cancel());
    if (direction) part.animate([
      { transform: 'translateX(' + direction * (part === grid ? 22 : 12) + 'px)', opacity: .78 },
      { transform: 'none', opacity: 1 }
    ], {duration: 240, easing:'cubic-bezier(.2,.75,.24,1)'});
  }
}
export function medals(save: Save, pending=false) {
  const stats=progress(save);
  const c=career(save);
  const rank='<div class="career"><div><b>Rank '+c.rank+'</b><span>'+c.xp+' XP</span></div>'+
    '<progress aria-label="Rank progress" value="'+c.progress+'" max="250"></progress><small>'+
    c.vaults+(c.vaults===1?' vault · ':' vaults · ')+(c.xp<500?(500-c.xp)+' XP to Prism trail':(250-c.progress)+' XP to next rank')+'</small></div>';
  const {wins,stars}=totals(save);
  const rows=achievementInfo.map(([name,desc],i)=>{
    const earned=save.achievements.includes(i);
    if(pending && earned)return '';
    const {value,goal}=stats[i];
    if(i===1||i===2)desc+=' Unlocks '+(i===1?'Crystal':'Lava')+' in Marbles.';
    const status=earned?'Earned':value+' / '+goal+(i===3?'%':'');
    return '<div class="row '+(earned?'earned':'')+'">'+icon(earned?'medal':'lock')+
      '<span><strong>'+name+'</strong><small>'+desc+'</small><b class="mode-stat">'+status+
      '</b><progress aria-label="'+name+'" value="'+value+'" max="'+goal+'"></progress></span></div>';
  }).join('');
  return panel(header('Achievements',save.achievements.length+' / '+achievementInfo.length+' earned · '+wins+' levels · '+stars+' stars')+
    rank+action('filterMedals',pending?'Show all':'Show unfinished')+
    '<div class="list medals">'+(rows||'<strong>All achievements earned!</strong>')+'</div>');
}
export const catalog: Record<Category, [string, string[]]> = {
  skin: ['Marbles', skins],
  finish: ['Boards', finishNames],
  table: ['Tables', ['Espresso', 'Mahogany', 'Slate', 'Midnight']],
  trail: ['Trails', ['None', 'Honey', 'Mint', 'Orchid', 'Prism','Signature','Comet']],
  burst: ['Sparks', ['Champagne', 'Rose gold', 'Aurora']],
};
const hex = (v: number) => '#' + v.toString(16).padStart(6, '0');
export function collection(save: Save, cat: Category,viewing=save.selected.skin) {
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
      (cat==='skin'?display(save,viewing):(cat === 'finish'
        ? action(
            'autoTheme',
            save.customFinish ? 'Use world finishes' : 'World finishes selected',
            !save.customFinish,
          )
        : '') +
      '<div class="goods">' +
      catalog[cat][1]
        .map((name, i) => {
          const locked=cat==='trail' && (i===6||i===4 && career(save).xp<500);
          const price = prices[cat][i],
            own = save.owned.includes(cat + i),
            active = save.selected[cat] === i && (cat !== 'finish' || save.customFinish);
          const color =
            cat === 'finish'
                ? hex(finishes[i][1])
                : cat === 'table'
                  ? ['#815034', '#9f452d', '#674f46', '#252235'][i]
                  : cat === 'burst'
                    ? ['#ffdc79', '#fd9783', '#88fff4'][i]
                    : ['#614032', '#ffae29', '#62ffd7','#dd92ff','#a0dcff','#f79b38','#55dfff'][i];
          return (
            '<button data-act="buy:' +
            i +
            '" class="' +
            (active ? 'chosen' : '') +
            '" ' +
            (!own && (locked || price > save.coins) ? 'disabled' : '') +
            '><i class="item ' +
            cat +
            '" style="--swatch:' +
            color +
            '"></i><strong>' +
            name +
            '</strong><small>' +
            (active ? 'Selected' : own ? 'Select' : locked?(i===6?'3 missions this week':'500 XP'):!price?'Claim':coin(price)) +
            '</small></button>'
          );
        })
        .join('') +
      '</div><small>Cosmetics leave physics unchanged.</small>'),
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
export function settings(s: Settings, controls: boolean, music: boolean, fallback = false) {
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
        ? '<p class="explain">Pinch or hold the camera to see the whole board. Release to follow the marble. Each hole costs one heart. The third fall restarts the level. Use WASD, arrow keys, mouse drag or a gamepad. Space levels the board. R restarts, H hints, hold C or the camera button to preview the board, Esc pauses, M toggles sound and F toggles fullscreen.</p>'
        : (fallback ? '<p class="explain">Canvas mode is active. Retrying 3D reloads the game and ends the current attempt.</p>' + action('retry3d','Retry 3D') : '') +
          setting(s, 'quality', 'Graphics', ['Low', 'Medium', 'High']) +
          setting(s, 'adaptive', 'Automatic performance') +
          setting(s, 'reduced', 'Reduced motion') + setting(s,'ghost','Classic ghost race') +
          setting(s, 'contrast', 'High contrast') +
          (document.fullscreenEnabled ? action('fullscreen', 'Toggle fullscreen', false, 'full') : '') +
          '<div class="pairs">' +
          action('guide', 'How to play') + action('export', 'Export save') +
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
  vault=false,
) {
  const local = mode === 'local',
    end = mode === 'endless',
    daily = mode === 'daily',
    time = mode === 'time';
  const last=mode==='living'?m.level===livingCount:m.level===500 && !end;
  const title = mode==='living'?(last?'All rings mastered':'Labyrinth aligned'):vault?'Star Vault open':failed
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
                time ? 'Best left' : vault?'Vault best':'Personal best',
                clock(time ? award.best.remaining : vault?save.vaults[m.level]:award.best.time, true),
              )
            : '') +
          (end
            ? row('Sequence', String(failed ? run - 1 : run)) + row('Longest', String(save.longest))
            : '') +
          (daily ? row('Streak', save.streak + (save.streak===1?' day':' days')) + (!award?.coins ? row('Reward','Already claimed') : '') : '') +
          (award?.coins ? row('Coins', coin(award.coins)) : '')) +
      '</div>' +
      (award?.xp ? '<div class="xp-reward">'+(award.unlock?'Prism unlocked · ':award.rankUp?'Rank up · ':'')+'Rank '+award.rank+' · +'+award.xp+' XP</div>':'')+
      (award?.coins ? '<small>' + award.bonus.join(' · ') + '</small>' : '') +
      (award && !failed && mode === 'classic' && award.best?.stars < 3
        ? '<small>Find all three stars for 30 bonus coins.</small>'
        : '') +
      (local && !first
        ? action('pass', 'Pass to Player 2', true)
        : failed
          ? action('restart', 'Try again', true)
          : daily || local || last
            ? action('home', 'Main menu', true)
            : action('continue', end ? 'Next maze' : 'Next level', true, 'play')) +
      '<div class="pairs">' +
      (!failed ? action('restart', 'Replay', false, 'restart') : '') +
      (mode==='living'?action('living','Labyrinths'):daily ? action('daily','Daily history',false,'daily') : action('levels', 'Levels', false, 'levels')) +
      '</div>' +
      (mode==='classic'&&!vault?vaultButton(m,save,false):'')+
      (!failed && (daily || first || last)
        ? ''
        : action('home', 'Home', false, 'home')),
    'results',
  );
}
