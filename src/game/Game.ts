import { FrameBudget } from './FrameBudget.ts';
import {victory} from '../ui/victory.ts'
import {habitat} from '../art/Habitat.ts';
import {advance,pending,collect,recordWin} from './missions.ts';
import {missionBoard} from '../ui/missions.ts';
import {storageKey} from './save.ts';
import {mount} from '../ui/showcase.ts';
import {atlas,prize} from '../ui/atlas.ts';
import {rules} from '../maze/worldRules.ts';
import { CanvasRenderer } from '../art/CanvasRenderer.ts';
import { Renderer } from '../art/Renderer.ts';
import type { Maps } from '../art/Materials.ts';
import { AudioBus } from '../audio/Audio.ts';
import { Input } from '../input/Input.ts';
import { Physics } from '../physics/World.ts';
import type { GameEvent } from '../physics/World.ts';
import { livingCount } from '../maze/living.ts';
import { generate, levelSeed } from '../maze/generate.ts';
import { Store, prices, empty, buy, decode, reward, clock, achievementInfo, today, modeLevel } from './save.ts';
import type { Mode, Category, Award, Settings, Result, Save } from './save.ts';
import { Session } from './session.ts';
import { home } from '../ui/icons.ts';
import * as screen from '../ui/screens.ts';
import { worlds, clamp } from '../maze/math.ts';

export class Game {
  store = new Store();
  get save() {
    return this.store.data;
  }
  get s() {
    return this.save.settings;
  }
  ui = document.querySelector('main')!;
  stage = document.createElement('div');
  toast = document.querySelector('aside')!;
  renderer: Renderer | CanvasRenderer;
  audio = new AudioBus(this.s);
  input: Input;
  sim!: Physics;
  session?: Session;
  award?: Award;
  page = 'home';
  stack: string[] = [];
  private viewing=0;
  private clearPreview?:()=>void;
  category: Category = 'skin';
  world = 0;
  private mapping=false;
  private mapScroll=new Map<number,number>();
  private redrawWorld(direction=0){
    const still=this.s.reduced||this.motionQuery.matches;
    this.ui.querySelector('.levels')!.classList.toggle('mapping',this.mapping);
    screen.updateWorld(this.ui,this.save,this.world,still?0:direction,this.worldScroll.get(this.world),this.pickMode);
    atlas(this.ui,this.save,this.world,this.pickMode,direction,still,this.mapScroll.get(this.world));
  }
  private worldScroll = new Map<number, number>();
  pickMode: Mode = 'classic';
  last = 0;
  private sceneTime = 0;
  private toastUntil = 0;
  private hintUntil = 0;
  private endDelay = 0;
  private duration=0;
  private milestone=false;
  private budget = new FrameBudget();
  private fullRateUntil = 0;
  private lastScale = 1;
  private renderedAt = 0;
  private pendingSave?: Save;
  private lastWatch = '';
  private touchStart?: { x: number; y: number };
  private dirty = true;
  private resizing = false;
  private visible = true;
  private notified = false;
  private runningTime = 0;
  private hiddenTip = false;
  constructor(maps?: Maps) {
    this.stage.id = 'stage';
    document.body.append(this.stage);
    const canvas = document.querySelector('canvas')!;
    try {
      if (!maps) throw Error('Graphics textures unavailable');
      this.renderer = new Renderer(canvas, maps, this.stage);
      canvas.dataset.renderer = 'webgl2';
    } catch (reason) {
      console.warn('Using Canvas 2D:', reason);
      // A canvas with an attached WebGL context cannot acquire a 2D context.
      const fresh = canvas.cloneNode(false) as HTMLCanvasElement;
      canvas.replaceWith(fresh);
      this.renderer = new CanvasRenderer(fresh, maps, this.stage);
    }
    this.renderer.setQuality(this.s.quality);
    this.input = new Input(
      this.s,
      (id) => this.handle(id),
      (msg) => this.notify(msg),
      () => {
        this.persist();
        if (['play', 'settings', 'controls'].includes(this.page)) this.draw();
      },
    );
    if (this.store.volatile) this.notify('Storage unavailable. Progress stays in this tab.');
    this.bind();
    this.home();
    requestAnimationFrame(this.frame);
  }
  persist() {
    if (!this.store.write() && !this.notified) {
      this.notified = true;
      this.notify('Couldn’t save locally. Export a copy in Settings.');
    }
  }
  notify(message: string, seconds = 2.5) {
    this.toast.textContent = message;
    this.toast.classList.add('visible');
    this.toastUntil = performance.now() + seconds * 1000;
  }
  private claiming=false;
  private async claim(token:string){
    if(this.claiming||this.page!=='missions')return;
    this.claiming=true;
    const [day,index]=token.split('-').map(Number);
    const run=()=>{
      if(this.page!=='missions')return;
      this.store.refresh();
      const top=this.ui.querySelector('.ledger')!.scrollTop;
      const old={missions:structuredClone(this.save.missions),coins:this.save.coins,owned:[...this.save.owned]};
      const text=day===today()?collect(this.save,day,index):undefined;
      const success=text&&this.store.write();
      if(!success)Object.assign(this.save,old);
      this.draw();
      this.ui.querySelector('.ledger')!.scrollTop=top;
      const message=this.ui.querySelector<HTMLElement>('.payout')!;
      message.textContent=success?text!:text?'Save failed. Reward is still available.':'No reward available.';
      if(success){
        this.audio.cue('reward');
        message.classList.add('paid');
        if(!this.s.reduced&&!this.motionQuery.matches){
          for(let i=0;i<12;i++){
            const dot=document.createElement('i');dot.textContent='✦';message.append(dot);
            const a=i*Math.PI/6;
            const anim=dot.animate([{transform:'scale(.5)',opacity:1},{transform:'translate('+Math.cos(a)*115+'px,'+Math.sin(a)*62+'px) scale(1.4)',opacity:0}],{duration:740,easing:'ease-out'});
            anim.onfinish=()=>dot.remove()
          }
        }
      }
    };
    try{
      if(navigator.locks)await navigator.locks.request(storageKey+'.claims',run);
      else run();
    }catch{this.notify('Could not open rewards. Please retry.')}
    finally{this.claiming=false}
  }
  private bind() {
    window.addEventListener('storage',e=>{
      if(e.key===storageKey&&this.store.refresh()&&['home','shop','missions','levels','medals','daily'].includes(this.page))this.draw()
    });
    this.ui.addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest<HTMLButtonElement>('button[data-act]');
      if (!b || b.disabled) return;
      this.audio.unlock();
      this.audio.tap(0.1);
      this.handle(b.dataset.act!);
    });
    this.ui.addEventListener('pointerdown', (e) => {
      if (this.page === 'levels') this.touchStart = { x: e.clientX, y: e.clientY };
    });
    this.ui.addEventListener('pointercancel', () => { this.touchStart = undefined; });
    this.ui.addEventListener('pointerup', (e) => {
      if (this.touchStart && this.page === 'levels') {
        const dx = e.clientX - this.touchStart.x,
          dy = e.clientY - this.touchStart.y;
        if (Math.abs(dx) > 64 && Math.abs(dy) < Math.abs(dx) * 0.6) this.handle(dx > 0 ? 'prev' : 'next');
      }
      this.touchStart = undefined;
    });
    this.ui.addEventListener('change', (e) => {
      const target=e.target as HTMLInputElement;
      if(target.matches('.atlas-select'))this.handle('region:'+target.value);
      else this.change(target)
    });
    this.ui.addEventListener('input', (e) => {
      const f = e.target as HTMLInputElement;
      if (f.type === 'range') {
        Object.assign(this.s, { [f.dataset.key!]: +f.value });
        this.audio.sync();
        if (f.dataset.key === 'angle')
          f.parentElement!.firstChild!.textContent = 'Maximum tilt · ' + f.value + '°';
      }
    });
    window.addEventListener('pointerdown', () => {
      if (this.page === 'play') this.audio.unlock();
    });
    window.addEventListener('keydown', () => {
      if (this.page === 'play') this.audio.unlock();
    });
    window.addEventListener('resize', () => {
      this.resizing = true;
      this.input.reset();
    });
    const pause = () => {
      if (this.page === 'play') this.open('pause');
      this.last = 0;
    };
    window.addEventListener('blur', pause);
    document.addEventListener('visibilitychange', () => {
      this.visible = !document.hidden;
      if (!this.visible) pause();
      this.audio.background(!this.visible);
      this.last = 0;
    });
    this.renderer.gl.domElement.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      pause();
      this.visible = false;
      this.notify('Graphics interrupted. Recovering…', 60);
    });
    this.renderer.gl.domElement.addEventListener('webglcontextrestored', () => location.reload());
  }
  private change(f: HTMLInputElement) {
    const k = f.dataset.key as keyof Settings;
    if (!k) return;
    if (k === 'controls') {
      void this.input.choose(+f.value);
      return;
    }
    Object.assign(this.s, { [k]: f.type === 'checkbox' ? f.checked : +f.value });
    this.persist();
    this.audio.sync();
    if (k === 'adaptive' || k === 'quality') {
      this.budget.reset();
      this.renderer.setQuality(this.s.quality);
      this.reloadArt();
    }
    this.applySettings();
  }
  private applySettings() {
    document.body.dataset.table = String(this.save.selected.table);
    document.body.dataset.world = String(this.sim.maze.w);
    habitat(this.session?this.sim.maze.w:-1);
    document.body.classList.toggle('contrast', this.s.contrast);
    document.body.classList.toggle('still', this.s.reduced);
  }
  private reloadArt() {
    const chosen = this.save.selected,
      theme = this.save.customFinish ? chosen.finish : this.sim.maze.w;
    this.renderer.load(this.sim, theme, chosen.skin, !this.session);
    const fx = this.renderer.tray!.fx;
    fx.trail = chosen.trail===5?10+chosen.skin:chosen.trail;
    fx.burst = chosen.burst;
    this.dirty = true;
  }
  home() {
    this.input.reset();
    this.sim?.dispose();
    this.audio.rolling(0, 0);
    this.session = undefined;
    this.award = undefined;
    this.pickMode = 'classic';
    this.sim = new Physics(generate(1, levelSeed(1), true));
    this.reloadArt();
    this.show('home');
  }
  start(level: number, mode: Mode, sequence = 1, first?: Result, seed?: number, day = today(), vault=false) {
    this.input.reset();
    this.toast.classList.remove('visible');
    const previousWorld = this.sim.maze.w;
    const game = new Session(
      level,
      mode,
      this.renderer.quality === 0 ? 60 : 120,
      sequence,
      first,
      seed,
      day, vault,
    );
    if(mode==='classic' && !vault && this.s.ghost && !this.s.reduced && !this.motionQuery.matches){
      game.replay=this.save.ghosts.find(r=>r.level===level && r.seed===game.seed)?.path??'';
    }
    if (previousWorld !== game.physics.maze.w && !this.s.reduced && !this.motionQuery.matches) {
      const old = getComputedStyle(document.body, '::before');
      const veil = document.createElement('div');
      Object.assign(veil.style, {
        position: 'fixed', inset: '-18%', pointerEvents: 'none', zIndex: '-1',
        background: old.background, transform: old.transform,
      });
      document.body.prepend(veil);
      const fade = veil.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 800, easing: 'ease-in-out' });
      fade.onfinish = fade.oncancel = () => veil.remove();
    }
    this.sim?.dispose();
    this.sim = game.physics;
    this.session = game;
    this.fullRateUntil = performance.now()+1000;
    this.award = undefined;
    this.input.center(2.4);
    this.retryDelay = 0.75;
    this.hintUntil = 0;
    this.runningTime = 0;
    this.hiddenTip = false;
    this.audio.rolling(0, 0);
    this.reloadArt();
    this.show('play');
    if (!this.s.reduced && !this.motionQuery.matches) {
      this.renderer.gl.domElement.animate([
        {opacity: 0.18, transform:'translateY(12px) scale(.96)'},
        {opacity: 1, transform:'none'}
      ], {duration: 560, easing:'cubic-bezier(.2,.7,.2,1)'});
    }
    if (this.s.controls === 2 && !this.input.sense) void this.input.choose(2);
  }
  show(name: string) {
    this.stack = [];
    this.page = name;
    this.draw();
  }
  open(name: string) {
    this.stack.push(this.page);
    this.page = name;
    this.draw();
  }
  back() {
    if (this.page === 'ending') {
      this.show('results');
      return;
    }
    if (this.page === 'results') {
      this.home();
      return;
    }
    if (this.page === 'home') return;
    this.page = this.stack.pop() ?? 'home';
    this.draw();
  }
  private tip() {
    const m = this.sim.maze,
      g = this.session!;
    if(m.dials)return this.sim.stars.size===3?'Reach the center flag':'Find the next star · Hold camera to see all rings';
    if (this.sim.vault) return 'Star Vault · Collect all three stars' + (m.key>=0?' + key':'')+(m.switches.length?' + switch':'');
    if(g.replay && !this.s.reduced)return 'Race your ghost · '+clock(this.save.records['classic:'+g.level].time,true);
    if (m.extra) return 'Dock both marbles at their matching flags';
    if (g.mode === 'endless') return 'Three lives per maze · Keep your streak';
    if (g.mode === 'expert') return 'Collect all three stars before docking';
    if (g.mode === 'hardcore') return 'Three lives · No hints or checkpoints';
    if (g.mode === 'perfect') return 'Three lives · All stars in ' + this.sim.maze.target + ' seconds';
    if (g.mode === 'time') return 'Beat the clock · +5s per star';
    if (m.key >= 0)
      return m.switches.length
        ? 'Gold key + red switch unlock the cup'
        : 'Collect the gold key before docking';
    if (m.w === 9) return 'Collect the key and press the red switch';
    if (m.w === 8) return 'Low gravity · Cross the floating disk';
    if (m.w === 7)
      return m.switches.length
        ? 'Find the key and activate the red switch'
        : 'Find the key · Blue rings are linked';
    if (m.w === 6)
      return m.level > 305
        ? 'Approach the diamond to reveal the switch'
        : 'Press red · Cross before the bridge drops';
    if (m.w === 5) return 'Find the key · Wait for the spinning arm to sink';
    if (m.w === 4) return 'Slippery ice · Counter-tilt to brake';
    if (m.w === 3) return 'Roll over the red button to unlock the flag';
    if (m.rotor >= 0) return 'Wait for the red arm to sink';
    if (m.bridge >= 0) return 'Roll across the wooden bridge';
    if (m.level === 2) return 'Collect stars for bonus coins';
    if (m.level === 3) return 'Each fall costs a heart and adds 3s';
    if (m.level === 9) return 'Blue checks mark safe respawn points';
    if (m.level > 3) return worlds[m.w] + ' · Par ' + clock(m.target);
    return (
      (this.s.controls === 2
        ? 'Tilt your device'
        : this.s.controls === 1
          ? 'Use the joystick'
          : matchMedia('(pointer:coarse)').matches
            ? 'Drag to tilt · Hold camera to preview'
            : 'Drag or use arrow keys') + ' · Reach the flag'
    );
  }
  private motionQuery = matchMedia('(prefers-reduced-motion: reduce)');
  private retryDelay = 0;
  private pendingMedals=false;
  private shownDay=-1;
  private lastCountdown=-1;
  private dailyClock(){
    const day=today();
    if(this.shownDay!==day){this.draw();return;}
    const seconds=Math.ceil(((day+1)*86400000-Date.now())/1000);
    if(seconds===this.lastCountdown)return;
    this.lastCountdown=seconds;
    const text=String(Math.floor(seconds/3600)).padStart(2,'0')+':'+clock(seconds%3600);
    const label=this.ui.querySelector('#reset-clock');
    if(label && label.textContent!==text) label.textContent=text;
  }
  private drawLives() {
    const g = this.session!, row = this.ui.querySelector('#lives');
    if (!row) return;
    row.setAttribute('aria-label', g.lives + ' of ' + g.maxLives + ' lives');
    row.innerHTML = Array.from({ length: g.maxLives }, (_, i) =>
      '<svg class="' + (i < g.lives ? 'full' : 'lost') + '" viewBox="0 0 24 22" aria-hidden="true"><path d="M12 21 2 11C-4 3 6-4 12 4 18-4 28 3 22 11Z"/></svg>'
    ).join('');
  }
  private draw() {
    const p = this.page,
      g = this.session,
      s = this.s;
    this.input.reset();
    this.input.active = p === 'play';
    if (!this.input.active) {this.audio.rolling(0, 0);this.audio.adapt(0,false,false);}
    document.body.classList.toggle('home', !g);
    document.body.classList.toggle('game', !!g);
    this.applySettings();
    this.dirty = true;
    let html = '';
    switch (p) {
      case 'home':
        this.shownDay=today();
        if(this.save.missions.day&&advance(this.save.missions,this.shownDay))this.persist();
        html = home(this.save.unlocked, this.save.coins, !s.mute);
        break;
      case 'missions':
        this.store.refresh();
        this.shownDay=today();this.lastCountdown=-1;
        if(advance(this.save.missions,this.shownDay))this.persist();
        html=missionBoard(this.save,this.shownDay);
        break;
      case 'play':
        html = screen.hud(this.sim.maze, s, g!.mode, g!.sequence, g!.first ? 2 : 1);
        break;
      case 'pause':
        html = screen.pause(this.sim.maze, g!.mode, this.sim.vault, this.save);
        break;
      case 'daily':
        this.shownDay=today(); this.lastCountdown=-1;
        html = screen.daily(this.save);
        break;
      case 'living':
        html=screen.labyrinths(this.save);
        break;
      case 'modes':
        html = screen.modesList(this.save);
        break;
      case 'levels':
        html = screen.levelList(this.pickMode);
        break;
      case 'settings':
      case 'controls':
        html = screen.settings(s, p === 'controls', !!this.audio.track, this.renderer instanceof CanvasRenderer);
        break;
      case 'medals':
        html = screen.medals(this.save,this.pendingMedals);
        break;
      case 'shop':
        html = screen.collection(this.save, this.category,this.viewing);
        break;
      case 'reset':
        html = screen.confirmDialog(
          'Reset progress?',
          'This removes all local results, coins and settings. Export a backup first to keep a copy.',
          'resetYes',
        );
        break;
      case 'import':
        html = screen.confirmDialog(
          'Restore save?',
          'This will replace progress on this device with the selected file.',
          'importYes',
        );
        break;
      case 'ending':
        html = (this.award&&this.duration?victory(g!.level,g!.score!.stars,this.award,this.milestone):'')+'<button class="skip" data-act="skip">Skip</button>';
        break;
      case 'results':
        html = screen.results(
          g!.mode,
          this.sim.maze,
          g!.score!,
          this.award,
          g!.first,
          g!.sequence,
          this.save,
          g!.failed, this.sim.vault,
        );
        break;
    }
    const active = document.activeElement as HTMLElement | null;
    const preserve = this.ui.dataset.page === p && active && this.ui.contains(active);
    const refreshMissions=p==='missions'&&this.ui.dataset.page===p;
    this.ui.dataset.page = p;
    this.clearPreview?.();this.clearPreview=undefined;
    this.ui.innerHTML = html;
    if(refreshMissions)this.ui.querySelectorAll<HTMLElement>('.overlay,.missions').forEach(el=>el.style.animation='none');
    if(p==='shop'&&this.category==='skin')this.clearPreview=mount(this.ui,this.viewing,this.s.reduced||this.motionQuery.matches);
    const panel = this.ui.querySelector<HTMLElement>('[role="dialog"]');
    if (panel) {
      panel.tabIndex = -1;
      panel.setAttribute('aria-label',panel.querySelector('h2')?.textContent || p);
      const replacement = preserve && (active.dataset.act || active.dataset.key)
        ? Array.from(panel.querySelectorAll<HTMLElement>('[data-act],[data-key]')).find(el =>
            el.dataset.act === active.dataset.act && el.dataset.key === active.dataset.key)
        : undefined;
      (replacement || panel).focus({preventScroll:true});
    }
    if(p==='daily'||p==='missions')this.dailyClock();
    if(p==='home'&&pending(this.save.missions,today()))this.ui.querySelector('[data-act="missions"]')?.classList.add('due');
    this.input.stick = document.querySelector('#stick') ?? undefined;
    if (p === 'levels') {
      this.redrawWorld();
    }
    if (p === 'play') {
      this.last = 0;
      this.lastWatch = '';this.fieldTimer=-1;
      this.drawLives();
      if(this.sim.maze.dials){
        this.dialStatus();
      }else if(this.sim.vault || g?.replay){
        const badge=this.ui.querySelector<HTMLElement>('.rank')!;
        badge.classList.add('challenge');
        badge.textContent=this.sim.vault?'Star Vault':'Ghost race';
      }
      this.ui.querySelector('#stars')!.innerHTML = screen.stars(this.sim.stars.size);
      const label = this.ui.querySelector('#tip')!;
      label.textContent = this.sim.fields.length && this.runningTime<3 ? rules[this.sim.maze.w][1] : this.tip();
      label.classList.toggle('hide', this.hiddenTip);
      this.updateClock();
    }
    this.renderer.resize();
  }
  private async file(music: boolean) {
    const picker = document.createElement('input');
    picker.type = 'file';
    picker.accept = music ? 'audio/*' : '.json';
    picker.onchange = async () => {
      const file = picker.files?.[0];
      if (!file) return;
      try {
        if (music) {
          await this.audio.music(file);
          this.draw();
          this.notify('Playing ' + file.name);
        } else {
          if (file.size > 3e6) throw Error('File too large');
          this.pendingSave = decode(await file.text());
          this.open('import');
        }
      } catch {
        this.notify(music ? 'This device cannot play that file.' : 'Invalid or incompatible save file.');
      }
    };
    picker.click();
  }
  handle(id: string) {
    const [a, v] = id.split(':'),
      g = this.session,
      s = this.s;
    switch (a) {
      case 'vault':
        if(g?.mode==='classic' && (this.page==='results'||this.page==='pause'))
          this.start(g.level,'classic',1,undefined,g.seed,g.day,!this.sim.vault);
        break;
      case 'guide': document.querySelector<HTMLDialogElement>('#guide')?.showModal(); break;
      case 'start':
        this.start(this.save.unlocked, 'classic');
        break;
      case 'lab':
        if(this.page==='living' && Number.isInteger(+v) && +v>0 && +v<=modeLevel(this.save,'living'))this.start(+v,'living');
        break;
      case 'mode':
        this.start(modeLevel(this.save,v as Mode), v as Mode);
        break;
      case 'pause':
        if (this.page === 'play') this.open('pause');
        else this.back();
        break;
      case 'resume':
        this.show('play');
        break;
      case 'back':
        this.back();
        break;
      case 'skip':
        if (this.page === 'ending') this.show('results');
        break;
      case 'restart':
        if (g?.mode==='daily' && this.page==='results' && g.day!==today()){
          this.open('daily');
          break;
        }
        if (g) {
          const replay = g.mode === 'local' && !!g.first && this.page !== 'results';
          this.start(
            g.level,
            g.mode,
            g.sequence,
            replay ? g.first : undefined,
            g.seed,
            g.day, this.sim.vault,
          );
        }
        break;
      case 'continue':
        if (g && this.page === 'results' && !g.failed)
          this.start(Math.min(g.mode==='living'?livingCount:500, g.level + 1), g.mode, g.sequence + 1);
        break;
      case 'pass':
        if (g?.score) this.start(g.level, 'local', 1, g.score, g.seed);
        break;
      case 'hint':
        if (g?.mode === 'hardcore') {
          this.notify('No hints in Hardcore');
          break;
        }
        if (this.page === 'play') {
          if (this.sceneTime < this.hintUntil) {
            this.notify('Hint ready in ' + Math.ceil(this.hintUntil - this.sceneTime) + 's', 1);
            break;
          }
          this.renderer.tray!.fx.showHint();
          this.renderer.tray!.fixtures.reveal();
          if (this.sim.maze.level > 10) this.hintUntil = this.sceneTime + 8;
          if (this.sim.needed.length)
            this.notify(
              this.sim.maze.stars.includes(this.sim.needed[0]) ? 'Collect the glowing stars' : this.sim.needed[0] === this.sim.maze.key
                ? 'Collect the gold key'
                : 'Roll over the red switch',
            );
          else if (this.sim.rotorDepth < 0.81 && this.sim.rotor)
            this.notify('Wait for the rotating arm to lower');
        }
        break;
      case 'mute':
        s.mute = !s.mute;
        this.audio.sync();
        this.persist();
        if (this.page === 'home' || this.page === 'settings') this.draw();
        else this.notify(s.mute ? 'Sound off' : 'Sound on', 1);
        break;
      case 'fullscreen':
        if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
        else if (document.fullscreenEnabled)
          document.documentElement.requestFullscreen().catch(() => this.notify('Fullscreen unavailable.'));
        else this.notify('Fullscreen unavailable.');
        break;
      case 'calibrate':
        this.input.calibrate();
        break;
      case 'home':
        this.home();
        break;
      case 'filterMedals':
        this.pendingMedals=!this.pendingMedals;
        this.draw();
        break;
      case 'collect':void this.claim(v);break;
      case 'living':
      case 'settings':
      case 'missions':
      case 'modes':
      case 'daily':
      case 'medals':
      case 'controls':
      case 'reset':
        this.open(a);
        break;
      case 'skins':
      case 'themes':
        this.category = a === 'skins' ? 'skin' : 'finish';
        this.viewing=this.save.selected.skin;this.open('shop');
        break;
      case 'cat':
        this.category = v as Category;
        this.draw();
        break;
      case 'inspect': {
        if(this.page!=='shop'||this.category!=='skin'||!Number.isInteger(+v)||prices.skin[+v]===undefined)break;
        const scroll=this.ui.querySelector('.goods')!.scrollTop;
        this.viewing=+v;this.draw();
        this.ui.querySelector('.goods')!.scrollTop=scroll;
        break;
      }
      case 'buy': {
        if(this.page!=='shop')break;
        const before={coins:this.save.coins,selected:{...this.save.selected},owned:[...this.save.owned],customFinish:this.save.customFinish};
        if (buy(this.save, this.category, +v)) {
          if(!this.store.write()){
            Object.assign(this.save,before);
            this.notify('Cannot save selection. No coins spent.');
            break;
          }
          if(this.category==='skin')this.viewing=+v;
          const scroll = this.ui.querySelector('.goods')!.scrollTop;
          this.reloadArt();
          this.draw();
          this.ui.querySelector('.goods')!.scrollTop = scroll;
          this.audio.cue('reward');
        }
        break;
      }
      case 'autoTheme':
        this.save.customFinish = false;
        this.persist();
        this.reloadArt();
        this.draw();
        break;
      case 'levels':
        this.pickMode =
          g && ['time', 'local', 'zen', 'expert', 'perfect', 'hardcore'].includes(g.mode)
            ? g.mode
            : 'classic';
        this.worldScroll.clear();this.mapScroll.clear();
        this.world = Math.floor((modeLevel(this.save,this.pickMode) - 1) / 50);
        this.open('levels');
        break;
      case 'level':
        if (+v <= Math.max(this.save.unlocked,modeLevel(this.save,this.pickMode))) this.start(+v, this.pickMode);
        break;
      case 'chest': {
        const n=Number(v),amount=prize(this.save,n);
        if(!amount||this.page!=='levels'||!this.mapping||Math.ceil(n/50)!==this.world+1)break;
        this.save.coins+=amount;
        this.save.chests.push(n);
        if(!this.store.write()){
          this.save.coins-=amount;this.save.chests.pop();
          this.notify('Could not save. Treasure is still available.');break;
        }
        this.mapScroll.set(this.world,this.ui.querySelector('.atlas')!.scrollTop);
        this.redrawWorld();
        this.ui.querySelector<HTMLElement>('.atlas')!.focus({preventScroll:true});
        this.notify('Treasure +'+amount+' coins · Balance '+this.save.coins);
        break;
      }
      case 'layout':
      case 'region':
      case 'next':
      case 'prev': {
        const direction = a === 'next' ? 1 : -1;
        const next = a==='layout'?this.world:a==='region'?Number(v):this.world+direction;
        if(!Number.isInteger(next))break;
        if (this.page !== 'levels' || next < 0 || next >= worlds.length) break;
        if(this.mapping)this.mapScroll.set(this.world,this.ui.querySelector('.atlas')!.scrollTop);
        else this.worldScroll.set(this.world,this.ui.querySelector('.tiles')!.scrollTop);
        if(a==='layout')this.mapping=v==='map';
        const delta=Math.sign(next-this.world);
        this.world=next;
        this.redrawWorld(delta);
        break;
      }
      case 'retry3d':
        location.reload();
        break;
      case 'music':
        void this.file(true);
        break;
      case 'clearMusic':
        this.audio.clearMusic();
        this.draw();
        break;
      case 'export': {
        const link = document.createElement('a');
        link.download = 'marble-maze-save.json';
        link.href = URL.createObjectURL(
          new Blob([JSON.stringify(this.save)], { type: 'application/json' }),
        );
        link.click();
        setTimeout(() => URL.revokeObjectURL(link.href), 1500);
        break;
      }
      case 'import':
        void this.file(false);
        break;
      case 'importYes':
      case 'resetYes': {
        this.store.replace(a === 'importYes' ? this.pendingSave! : empty());
        this.pendingSave = undefined;
        this.input.stopMotion();
        this.audio.clearMusic();
        this.input.settings = this.audio.settings = this.s;
        this.audio.sync();
        this.renderer.setQuality(this.s.quality);
        this.home();
        this.notify(this.store.volatile ? 'Storage unavailable. Changes are temporary.' : a === 'importYes' ? 'Save restored' : 'Progress reset');
        break;
      }
    }
  }
  private fieldTimer=-1;
  private updateClock() {
    if(this.sim.fields.length && [5,6].includes(this.sim.maze.w)){
      const left=Math.max(0,Math.ceil(this.sim.fieldUntil-this.sim.clock));
      if(left!==this.fieldTimer){
        this.fieldTimer=left;
        const label=this.ui.querySelector<HTMLElement>('.rank')!;
        if(left){
          label.dataset.original=label.dataset.original??label.textContent!;
          label.textContent=(this.sim.maze.w===5?'Arm ':'Ward ')+left+'s';
          label.classList.add('challenge');
        }else if(label.dataset.original){
          label.textContent=label.dataset.original;
          label.classList.toggle('challenge',!!this.session?.replay||this.sim.vault);
        }
      }
    }
    const g = this.session!;
    if (g.mode === 'zen') return;
    const left=g.mode==='perfect'?Math.max(0,this.sim.maze.target-g.time):g.remaining;
    const timed=g.mode==='time'||g.mode==='perfect';
    const label = clock(timed ? Math.ceil(left) : g.time);
    if (label !== this.lastWatch) {
      this.ui.querySelector('#watch span')!.textContent = label;
      this.lastWatch = label;
      if (timed) this.ui.querySelector('#watch')!.classList.toggle('urgent', left <= 10);
    }
  }
  private dialStatus(){
    const badge=this.ui.querySelector<HTMLElement>('.rank');
    if(!badge)return;
    const i=this.sim.turning, d=this.sim.maze.dials?.[i];
    badge.classList.add('challenge');
    badge.textContent=d?(d.turn>0?'↻ Turning':'↺ Turning'):
      this.sim.stars.size===3?'Flag open':'Ring '+(this.sim.stars.size+1)+' of 3';
  }
  private event = (e: GameEvent) => {
    const { type, at, amount } = e,
      fx = this.renderer.tray!.fx;
    this.audio.cue(type, amount);
    switch (type) {
      case 'fall':
        fx.fail(at);
        this.drawLives();
        if (this.session!.restartNeeded) this.notify('Out of lives · Try again', 0.72);
        this.input.release();
        if (this.session!.lives && this.session!.mode !== 'zen') this.notify('+3 seconds', 1);
        break;
      case 'star':
        this.ui.querySelector('#stars')!.innerHTML = screen.stars(amount);
        fx.celebrate(at, false);
        if(this.sim.vault && amount<3)this.notify('Vault · '+amount+' / 3 stars',1);
        if (this.session!.mode === 'time') this.notify('+5 seconds', 1);
        break;
      case 'field': {
        const w=this.sim.maze.w;
        if(w===5||w===6||w===9){
          const armed=this.sim.fieldUntil>this.sim.clock;
          this.notify(w===5?'Arm lowered · 6s':w===6?(armed?'Bridge protected · 8s':'Wait for bridge reset'):'Crown saved',1.5);
          if(armed||w===9)this.audio.tap(.11,390);
        }
        break;
      }
      case 'turn':
        this.dialStatus();
        this.audio.tap(.16,180);
        this.notify('Ring '+this.sim.stars.size+(amount>0?' ↻ Clockwise':' ↺ Counterclockwise'),this.sim.reduced ? .45 : 1.4);
        this.input.release();
        break;
      case 'align':
        this.dialStatus();
        this.audio.cue('switch');
        this.notify('Aligned · Roll inward',1.2);
        break;
      case 'checkpoint':
        this.notify('Checkpoint saved', 1.3);
        fx.celebrate(at, false);
        break;
      case 'gate':
        this.notify(this.sim.maze.dials?'All rings open · Reach the flag':'Gate open', 1.2);
        break;
      case 'key':
        if(this.sim.vault && this.sim.stars.size<3)this.notify('Key found · Collect all stars');
        else if (this.sim.locked) this.notify('Key found · Press the red switch', 2);
        break;
      case 'switch':
        if(this.sim.vault && this.sim.stars.size<3)this.notify('Switch active · Collect all stars');
        else if (this.sim.locked) this.notify('Switch active · Find the key', 2);
        break;
      case 'crack':
        this.notify('Bridge collapsing', 1);
        break;
      case 'finish':
        fx.celebrate(at, true);
        break;
      case 'dock':
        if (!this.sim.won) this.notify('One marble home', 1.4);
        break;
    }
  };
  private complete() {
    const g = this.session!,
      m = this.sim.maze;
    if (!g.score || this.page !== 'play') return;
    if (!g.failed) {
      this.store.refresh();
      recordWin(this.save.missions,today(),g.mode,g.score);
      const old=this.save.records['classic:'+g.level];
      this.award = reward(
        this.save,
        g.mode,
        g.level,
        g.seed,
        g.score,
        g.day,
        m.target,
        !!m.extra,
        g.sequence,
        !!g.first,this.sim.vault,
      );
      if(g.mode==='classic' && (!old || old.version!==this.award.best.version || g.score.time<old.time)){
        this.save.ghosts=this.save.ghosts.filter(r=>r.level!==g.level);
        if(g.time<600 && g.recording){
          this.save.ghosts.push({level:g.level,version:this.award.best.version,seed:g.seed,path:g.recording});
          this.save.ghosts=this.save.ghosts.slice(-12);
        }
      }
      this.persist();
      if (this.award.fresh.length)
        this.notify('Unlocked · ' + this.award.fresh.map((i) => achievementInfo[i][0]).join(' & '), 3.4);
      else this.toast.classList.remove('visible');
    }
    this.milestone=g.mode==='classic'&&g.level%50===0&&!g.failed;
    this.duration=this.s.reduced||this.motionQuery.matches||g.failed?0:this.milestone?3.1:2.15;
    this.endDelay=this.duration;
    if(this.duration)this.toast.classList.remove('visible');
    this.show('ending');
  }
  private frame = (now: number) => {
    const dt = this.last ? Math.max(0, (now - this.last) / 1000) : 0;
    this.last = now;
    if (this.toastUntil && now > this.toastUntil) {
      this.toast.classList.remove('visible');
      this.toastUntil = 0;
    }
    if (this.resizing) {
      habitat(this.session?this.sim.maze.w:-1);
      this.renderer.resize();
      this.resizing = false;
      this.dirty = true;
    }
    if (this.visible) {
      if(this.page==='daily'||this.page==='missions')this.dailyClock();
      if(this.page==='home'&&this.shownDay!==today())this.draw();
      const playing = this.page === 'play',
        ending = this.page === 'ending';
      if (playing) {
        const g = this.session!,
          input = this.input.read();
        this.sim.reduced=this.s.reduced || this.motionQuery.matches;
        g.update(dt, input, this.s.angle * (this.s.precision ? 0.58 : 1), this.event);
        this.updateClock();
        if(g.started && !this.hiddenTip){
          const previous=this.runningTime;
          this.runningTime+=dt;
          if(this.sim.fields.length && previous<3 && this.runningTime>=3)
            this.ui.querySelector('#tip')!.textContent=this.tip();
        }
        if (g.started && !this.hiddenTip && this.runningTime > (this.sim.fields.length?7:4)) {
          this.ui.querySelector('#tip')?.classList.add('hide');
          this.hiddenTip = true;
        }
        const ball = this.sim.balls.find((b) => b.grounded && !b.docked);
        this.audio.rolling(ball?.speed ?? 0, this.sim.maze.w);
        this.audio.adapt(this.sim.stars.size, g.mode==='time' && g.remaining<10, g.started);
        if(!this.s.ghost || this.s.reduced || this.motionQuery.matches){g.replay='';this.sim.ghost=undefined;}
        if (g.restartNeeded && (this.retryDelay -= Math.min(dt, 0.1)) <= 0) {
          this.start(g.level, g.mode, g.sequence, g.first, g.seed, g.day,this.sim.vault);
        } else if (g.score) this.complete();
      } else if (ending && (this.endDelay -= dt) <= 0) {
        this.show('results');
        if (this.award?.coins) this.audio.cue('reward');
      }
      const menuFrame =
        this.page === 'home' &&
        !this.s.reduced && !this.motionQuery.matches &&
        now - this.renderedAt >= (this.renderer.quality === 0 ? 48 : 31);
      const elapsed=this.duration-this.endDelay;
      this.renderer.victory=this.page==='ending'&&this.duration?Math.sin(Math.PI*Math.min(1,elapsed/this.duration))**2*(this.milestone?1:.78):0;
      if(this.page==='ending'&&this.duration){
        const t=clamp((elapsed-.48)/.88);
        this.ui.querySelectorAll<HTMLElement>('[data-total]').forEach(el=>el.textContent=String(Math.round(Number(el.dataset.total)*(1-(1-t)**3))));
      }
      if (playing && this.lastScale !== this.input.view.scale) {
        this.lastScale = this.input.view.scale;
        this.fullRateUntil = now + 750;
      }
      const active = playing && !!this.session?.started;
      if (active && this.s.adaptive) {
        const q = this.budget.sample(dt,this.renderer.quality,this.s.quality);
        if (q !== this.renderer.quality) {
          this.renderer.setQuality(q);
          this.dirty = true;
        }
      }
      const boardFrame = playing && (active || now < this.fullRateUntil || now-this.renderedAt >= 80);
      if (boardFrame || ending || menuFrame || this.dirty) {
        const frameDt = (now - this.renderedAt) / 1000;
        this.renderedAt = now;
        const anim = playing || ending || this.page === 'home';
        const delta = anim ? Math.min(frameDt, 0.08) : 0;
        this.sceneTime += delta;
        this.renderer.render(
          delta,
          this.sceneTime,
          this.session?.alpha ?? 1,
          this.session ? this.s.camera : 0,
          this.s.reduced || this.motionQuery.matches,
          this.input.view,
          !!this.session?.started,
        );
        this.dirty = false;
      }
    }
    requestAnimationFrame(this.frame);
  };
}
