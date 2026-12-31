import {fresh,journal} from './missions.ts';
import {livingCount} from '../maze/living.ts';
import { clamp, generatorVersion } from '../maze/math.ts';
import { levelSeed } from '../maze/generate.ts';
export type Mode =
  'classic' | 'time' | 'zen' | 'daily' | 'endless' | 'local' | 'expert' | 'hardcore' | 'perfect' | 'living';
export const modes: Record<Mode, [string, string]> = {
  living: ['Living Labyrinth', 'Collect three stars to turn the rings and open the center.'],
  expert: ['Expert', 'All three stars required. No checkpoints.'],
  hardcore: ['Hardcore', 'Three lives. No hints or checkpoints.'],
  perfect: ['Perfect Run', 'Collect all stars within par. Three lives, no checkpoints.'],
  classic: ['Classic Hard', 'Master 500 handcrafted and seeded puzzles.'],
  time: ['Time Attack', 'Beat the clock. Each star adds 5 seconds.'],
  zen: ['Zen', 'Roll at your own pace with a hidden clock.'],
  daily: ['Daily Challenge', 'One shared maze each day. Win 100 coins.'],
  endless: ['Endless', 'Three lives per maze. Restart the same maze on the third fall.'],
  local: ['Local Challenge', 'Pass the device. Fastest adjusted time wins.'],
};
export const defaults = {
  controls: 0,
  camera: 0,
  quality: 1,
  adaptive: true,
  touch: 1,
  motion: 1,
  angle: 14,
  precision: false,
  hold: false,
  flipX: false,
  flipZ: false,
  left: false,
  vibrate: true,
  reduced: false,
  contrast: false,
  ghost: true,
  mute: false,
  sfx: 0.64,
  music: 0.32,
  neutralX: 0,
  neutralZ: 0,
  calibrated: false,
  orientation: 0,
};
export type Settings = typeof defaults;
export type Result = { stars: number; time: number; falls: number; remaining: number };
export type Personal = Result & { seed: number; version: number };
export const categories = ['skin', 'finish', 'table', 'trail', 'burst'] as const;
export type Category = (typeof categories)[number];
export const prices = {
  skin: [0, 75, 100, 125, 150, 165, 180, 190, 260, 350, 420, 0, 0, 0],
  finish: [0, 75, 100, 125, 150, 165, 180, 190, 260, 350],
  table: [0, 100, 150, 200],
  trail: [0, 125, 180, 240, 0, 0, 0],
  burst: [0, 135, 190],
};
export const storageKey = 'marble-maze-3d.save';
export function empty() {
  return {
    version: 1,
    settings: { ...defaults },
    missions:fresh(),
    coins: 0, chests: [] as number[],
    unlocked: 1,
    legacyTimes: {} as Record<string, number>,
    records: {} as Record<string, Personal>,
    vaults: {} as Record<string,number>,
    ghosts: [] as {level:number;version:number;seed:number;path:string}[],
    achievements: [] as number[],
    streak: 0,
    bestStreak: 0,
    duels: 0,
    bestPace: 0,
    lastDate: 0,
    longest: 0,
    selected: { skin: 0, finish: 0, table: 0, trail: 0, burst: 0 },
    owned: categories.map((c) => c + '0'),
    customFinish: false,
  };
}
export type Save = ReturnType<typeof empty>;
const num = (v: unknown, fallback = 0, max = 1e9) =>
  typeof v === 'number' && Number.isFinite(v) ? clamp(v, 0, max) : fallback;
const int = (v: unknown, fallback = 0, max = 1e9) => Math.floor(num(v, fallback, max));
export function decode(raw: string): Save {
  const a = JSON.parse(raw);
  if (!a || typeof a !== 'object' || Array.isArray(a) || ![0, 1].includes(a.version))
    throw Error('Unsupported save version');
  const d = empty();
  // The v0 preview stored level times and coin totals but no settings.
  if (a.version === 0) {
    a.unlocked = a.highestLevel ?? 1;
    a.records = a.levels ?? {};
  }
  d.coins = int(a.coins);
  d.missions=journal(a.missions);
  if(Array.isArray(a.chests))for(let n=10;n<=500;n+=10)if(a.chests.includes(n))d.chests.push(n);
  d.streak = int(a.streak);
  d.lastDate = int(a.lastDate);
  d.bestStreak = Math.max(d.streak,int(a.bestStreak));
  d.duels = int(a.duels);
  d.bestPace = int(a.bestPace,0,100);
  d.longest = int(a.longest);
  d.unlocked = Math.max(1, int(a.unlocked, 1, 500));
  if (a.settings && typeof a.settings === 'object') {
    const s = a.settings,
      b = d.settings;
    for (const key of Object.keys(b) as (keyof Settings)[]) {
      if (typeof b[key] === 'boolean' && typeof s[key] === 'boolean') Object.assign(b, { [key]: s[key] });
    }
    b.controls = int(s.controls, 0, 2);
    b.quality = int(s.quality, 1, 2);
    b.camera = int(s.camera, 0, 2);
    b.sfx = num(s.sfx, b.sfx, 1);
    b.music = num(s.music, b.music, 1);
    b.touch = clamp(num(s.touch, 1), 0.4, 2);
    b.motion = clamp(num(s.motion, 1), 0.4, 2);
    b.angle = clamp(num(s.angle, 14), 10, 18);
    for (const key of ['neutralX', 'neutralZ', 'orientation'] as const)
      if (Number.isFinite(s[key])) b[key] = clamp(s[key], -360, 360);
  }
  if (Array.isArray(a.achievements))
    d.achievements = [
      ...new Set<number>(a.achievements.filter((i: number) => Number.isInteger(i) && i >= 0 && i < achievementInfo.length)),
    ];
  for (const c of categories) {
    if (Array.isArray(a.owned))
      for (let i = 1; i < prices[c].length; i++) if (a.owned.includes(c + i) && (c!=='skin'||skinMedal[i]===undefined||d.achievements.includes(skinMedal[i]))) d.owned.push(c + i);
    const index = int(a.selected?.[c]);
    if (d.owned.includes(c + index)) d.selected[c] = index;
  }
  d.customFinish = a.customFinish === true;
  if (a.records)
    for (const [id, value] of Object.entries(a.records)) {
      if (!/^(classic|zen|time|expert|perfect|hardcore|living):([1-9][0-9]{0,2})$|^daily:[0-9]{1,8}$/.test(id))
        continue;
      if (!id.startsWith('daily:') && Number(id.split(':')[1]) > 500) continue;
      if(id.startsWith('living:') && +id.slice(7)>livingCount)continue;
      const v = value as Partial<Personal>;
      if (!v || !(typeof v.time === 'number' && Number.isFinite(v.time) && v.time > 0)) continue;
      const prior = num(a.legacyTimes?.[id]) || (int(v.version, 1) < generatorVersion ? v.time : 0);
      if (prior) d.legacyTimes[id] = prior;
      d.records[id] = {
        stars: int(v.stars, 0, 3),
        time: num(v.time),
        falls: int(v.falls),
        remaining: num(v.remaining),
        seed: int(v.seed, levelSeed(Number(id.split(':')[1])), 4294967295),
        version: int(v.version, 1),
      };
    }
  for(let n=1;n<=500;n++){
    const t=num(a.vaults?.[n]);
    if(t && d.records['classic:'+n])d.vaults[n]=t;
  }
  if(Array.isArray(a.ghosts))for(const item of a.ghosts.slice(-12)){
    if(!item || !Number.isInteger(item.level) || item.level<1 || item.level>500)continue;
    const best=d.records['classic:'+item.level];
    if(best && best.version===generatorVersion && item.version===generatorVersion && item.seed===best.seed &&
       typeof item.path==='string' && item.path.length<=19200 && item.path.length%4===0 && /^[0-9a-z]+$/.test(item.path))
      d.ghosts.push({level:item.level,version:generatorVersion,seed:item.seed,path:item.path});
  }
  const dates = dailyDates(d);
  if (dates.length) syncCalendar(d, dates);
  grantMedals(d);
  return d;
}
export class Store {
  data = empty();
  volatile = false;
  protectedSave = false;
  private snapshot:string|null=null;
  private storage?: Pick<Storage, 'getItem' | 'setItem'>;
  constructor(storage?: Pick<Storage, 'getItem' | 'setItem'>) {
    try {
      this.storage = storage ?? window.localStorage;
      const raw = this.snapshot=this.storage.getItem(storageKey);
      if (raw) this.data = decode(raw);
      else if (typeof matchMedia !== 'undefined')
        this.data.settings.reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    } catch {
      this.volatile = true;
      this.protectedSave = true;
    }
  }
  refresh(){
    if(!this.storage||this.protectedSave)return false;
    try{
      const raw=this.storage.getItem(storageKey);
      if(raw===this.snapshot)return false;
      const next=raw?decode(raw):empty();
      Object.assign(this.data.settings,next.settings);
      next.settings=this.data.settings;
      Object.assign(this.data,next);
      this.snapshot=raw;
      return true;
    }catch{return false}
  }
  write(force=false) {
    if (this.protectedSave || !this.storage) return false;
    try {
      if(!force&&this.storage.getItem(storageKey)!==this.snapshot)return false;
      const text=JSON.stringify(this.data);
      this.storage.setItem(storageKey,text);
      this.snapshot=text;
      this.volatile = false;
      return true;
    } catch {
      this.volatile = true;
      return false;
    }
  }
  replace(data: Save) {
    this.data = data;
    this.protectedSave = false;
    this.write(true);
  }
}
export const today = () => Math.floor(Date.now() / 86400000);
export const achievementInfo = [
  ['First Roll', 'Complete Classic level 1.'],
  ['Star Collector', 'Collect 30 Classic stars.'],
  ['Perfect Balance', 'Finish 10 Classic levels with no falls.'],
  ['Speed Master', 'Beat par by at least 20%.'],
  ['Woodland Explorer', 'Complete Classic Oak.'],
  ['Marble Expert', 'Complete 100 Classic levels.'],
  ['Maze Architect', 'Complete 250 Classic levels.'],
  ['Daily Master', 'Win on 7 consecutive days.'],
  ['Double Trouble', 'Solve a twin marble maze.'],
  ['Legend of the Labyrinth', 'Finish all 500 Classic levels.'],
  ['Daily Debut', 'Complete a Daily Challenge.'],
  ['Calendar Collector', 'Win on 30 different UTC dates.'],
  ['Overtime', 'Finish five different Time Attack boards.'],
  ['Still Waters', 'Complete ten different Zen levels.'],
  ['Star Specialist', 'Clear five Expert levels with every star.'],
  ['No Safety Net', 'Clear five Hardcore levels.'],
  ['Against the Odds', 'Win a Perfect Run within par.'],
  ['On a Roll', 'Clear five mazes in one Endless run.'],
  ['Friendly Rivalry', 'Finish a two-player match.'],
];
export function totals(save: Save, start = 1, end = 500, mode:Mode='classic') {
  let stars = 0,
    wins = 0,
    clean = 0;
  for (let i = start; i <= end; i++) {
    const best = save.records[mode + ':' + i];
    if (best) {
      stars += best.stars;
      wins++;
      if (!best.falls) clean++;
    }
  }
  return { stars, wins, clean };
}
export function dailyDates(save: Save) {
  return Object.keys(save.records).filter(id=>id.startsWith('daily:'))
    .map(id=>Number(id.slice(6))).sort((a,b)=>a-b);
}
function syncCalendar(save:Save, dates=dailyDates(save)) {
  let previous=-2, chain=0;
  for(const date of dates){
    chain=date===previous+1?chain+1:1;
    save.bestStreak=Math.max(save.bestStreak,chain);
    previous=date;
  }
  if(dates.length && previous>=save.lastDate){
    save.streak=previous===save.lastDate?Math.max(save.streak,chain):chain;
    save.lastDate=previous;
  }
}
export const activeStreak=(s:Save,day=today())=>
  s.lastDate===day || s.lastDate===day-1 ? s.streak : 0;
export function modeLevel(s:Save,mode:Mode) {
  if (mode==='classic' || mode==='local') return s.unlocked;
  let next=1;
  for (const key of Object.keys(s.records)) if(key.startsWith(mode+':'))
    next=Math.max(next,Number(key.split(':')[1])+1);
  return Math.min(mode==='living'?livingCount:500,next);
}
export function progress(s: Save) {
  const classic=totals(s), days=dailyDates(s).length;
  const values=[
    Number(!!s.records['classic:1']),classic.stars,classic.clean,s.bestPace,
    totals(s,1,50).wins,classic.wins,classic.wins,s.bestStreak,0,classic.wins,
    days,days,totals(s,1,500,'time').wins,totals(s,1,500,'zen').wins,
    totals(s,1,500,'expert').wins,totals(s,1,500,'hardcore').wins,
    totals(s,1,500,'perfect').wins,s.longest,s.duels
  ];
  return [1,30,10,20,50,100,250,7,1,500,1,30,5,10,5,5,1,5,1].map((goal,i)=>({
    goal,value:s.achievements.includes(i)?goal:Math.min(goal,values[i])
  }));
}
function grantMedals(s:Save,twin=false) {
  const fresh=progress(s).flatMap(({value,goal},i)=>
    !s.achievements.includes(i) && (value>=goal || (i===8 && twin))?[i]:[]);
  s.achievements.push(...fresh);
  return fresh;
}
export const skinMedal:Record<number,number>={11:2,12:1};
export function buy(save: Save, category: Category, index: number) {
  const id = category + index,
    cost = prices[category][index];
  if (cost === undefined || !Number.isInteger(index)) return false;
  if (!save.owned.includes(id)) {
    if(id==='skin13'||id==='trail6')return false;
    if(category==='skin' && skinMedal[index]!==undefined&&!save.achievements.includes(skinMedal[index]))return false;
    if (category==='trail' && index===4 && career(save).xp<500) return false;
    if (save.coins < cost) return false;
    save.coins -= cost;
    save.owned.push(id);
  }
  save.selected[category] = index;
  if (category === 'finish') save.customFinish = true;
  return true;
}
export function career(s:Save) {
  const vaults=Object.keys(s.vaults).length;
  let xp=s.missions.xp+vaults*75+s.achievements.length*25+s.longest*10+Math.min(50,s.duels)*10;
  for(const r of Object.values(s.records)) xp+=30+10*r.stars+(r.falls===0?10:0);
  const rank=Math.floor(xp/250)+1;
  return {xp,rank,vaults,progress:xp%250};
}
export function reward(
  save: Save,
  mode: Mode,
  level: number,
  seed: number,
  score: Result,
  day: number,
  par: number,
  two: boolean,
  run: number,
  duelComplete = false,
  vault = false,
) {
  const before=career(save);
  const id = mode + ':' + (mode === 'daily' ? day : level);
  const best = save.records[id];
  const current = best?.version === generatorVersion ? best : undefined;
  const record =
    !best || (!!current && (mode === 'time' ? score.remaining > best.remaining : score.time < best.time));
  const bonus: string[] = [];
  let coins = 0;
  if (mode === 'local' && duelComplete) save.duels++;
  if (mode === 'endless') save.longest = Math.max(save.longest, run);
  else if (mode !== 'local') {
    save.records[id] = {
      stars: Math.max(best?.stars ?? 0, score.stars),
      falls: Math.min(best?.falls ?? Infinity, score.falls),
      time: Math.min(current?.time ?? Infinity, score.time),
      remaining: Math.max(current?.remaining ?? 0, score.remaining),
      seed,
      version: generatorVersion,
    };
    if (mode === 'daily' && !best) {
      coins += 100;
      bonus.push('Daily win +100');
      if(day>save.lastDate){
        save.streak = day===save.lastDate+1 ? save.streak+1 : 1;
        save.lastDate=day;
      }
      syncCalendar(save);
      save.bestStreak=Math.max(save.bestStreak,save.streak);
    }
    if(mode==='living' && !best){coins+=50;bonus.push('First alignment +50')}
    if (mode === 'classic') {
      if(vault && score.stars===3){
        if(!save.vaults[level]){
          const prize=40+5*Math.floor((level-1)/50);
          coins+=prize;
          bonus.push('Star Vault +'+prize);
        }
        save.vaults[level]=Math.min(save.vaults[level]??Infinity,score.time);
      }
      save.unlocked = Math.min(500, Math.max(save.unlocked, level + 1));
      if (!best) {
        coins += 20;
        bonus.push('First clear +20');
      }
      if (score.stars === 3 && best?.stars !== 3) {
        coins += 30;
        bonus.push('All stars +30');
      }
      if (score.falls === 0 && best?.falls !== 0) {
        coins += 10;
        bonus.push('No falls +10');
      }
      if (record && best) {
        coins += 10;
        bonus.push('Faster time +10');
      }
    }
  }
  save.coins += coins;
  if (par>0) save.bestPace=Math.max(save.bestPace,Math.floor(100*(1-score.time/par)+1e-8));
  const fresh=grantMedals(save,two);
  const after=career(save);
  return { record: record && !!best, coins, bonus, fresh, best: save.records[id],
    xp:after.xp-before.xp,rank:after.rank,rankUp:after.rank>before.rank,
    unlock:before.xp<500 && after.xp>=500 };
}
export type Award = ReturnType<typeof reward>;
export function clock(seconds: number, tenths = false) {
  const d = Math.max(0, Math.floor(seconds * 10)),
    pad = (s: number) => String(s).padStart(2, '0');
  return pad(Math.floor(d / 600)) + ':' + pad(Math.floor(d / 10) % 60) + (tenths ? '.' + (d % 10) : '');
}
