import { Renderer } from '../art/Renderer.ts';
import type { Maps } from '../art/Materials.ts';
import { AudioBus } from '../audio/Audio.ts';
import { Input } from '../input/Input.ts';
import { Physics } from '../physics/World.ts';
import type { GameEvent } from '../physics/World.ts';
import { generate, levelSeed } from '../maze/generate.ts';
import { Store, empty, buy, decode, reward, clock, achievementInfo, today } from './save.ts';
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
  renderer: Renderer;
  audio = new AudioBus(this.s);
  input: Input;
  sim!: Physics;
  session?: Session;
  award?: Award;
  page = 'home';
  stack: string[] = [];
  category: Category = 'skin';
  world = 0;
  pickMode: Mode = 'classic';
  last = 0;
  private sceneTime = 0;
  private toastUntil = 0;
  private hintUntil = 0;
  private endDelay = 0;
  private slow = 0;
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
  constructor(maps: Maps) {
    this.stage.id = 'stage';
    document.body.append(this.stage);
    const canvas = document.querySelector('canvas')!;
    this.renderer = new Renderer(canvas, maps, this.stage);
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
  private bind() {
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
    this.ui.addEventListener('pointerup', (e) => {
      if (this.touchStart && this.page === 'levels') {
        const dx = e.clientX - this.touchStart.x,
          dy = e.clientY - this.touchStart.y;
        if (Math.abs(dx) > 64 && Math.abs(dy) < Math.abs(dx) * 0.6) this.handle(dx > 0 ? 'prev' : 'next');
      }
      this.touchStart = undefined;
    });
    this.ui.addEventListener('change', (e) => this.change(e.target as HTMLInputElement));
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
      this.renderer.setQuality(this.s.quality);
      this.reloadArt();
    }
    this.applySettings();
  }
  private applySettings() {
    document.body.dataset.table = String(this.save.selected.table);
    document.body.dataset.world = String(this.sim.maze.w);
    document.body.classList.toggle('contrast', this.s.contrast);
    document.body.classList.toggle('still', this.s.reduced);
  }
  private reloadArt() {
    const chosen = this.save.selected,
      theme = this.save.customFinish ? chosen.finish : this.sim.maze.w;
    this.renderer.load(this.sim, theme, chosen.skin, !this.session);
    const fx = this.renderer.tray!.fx;
    fx.trail = chosen.trail;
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
  start(level: number, mode: Mode, sequence = 1, first?: Result, seed?: number, day = today()) {
    this.input.reset();
    const game = new Session(
      level,
      mode,
      this.renderer.quality === 0 ? 60 : 120,
      sequence,
      first,
      seed,
      day,
    );
    this.sim?.dispose();
    this.sim = game.physics;
    this.session = game;
    this.award = undefined;
    this.input.center();
    this.hintUntil = 0;
    this.runningTime = 0;
    this.hiddenTip = false;
    this.audio.rolling(0, 0);
    this.reloadArt();
    this.show('play');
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
    if (m.extra) return 'Dock both marbles at their matching flags';
    if (g.mode === 'endless') return 'Keep rolling · One fall ends the run';
    if (g.mode === 'expert') return 'Collect all three stars before docking';
    if (g.mode === 'hardcore') return 'One fall resets this board';
    if (g.mode === 'perfect') return 'All stars, zero falls, ' + this.sim.maze.target + ' seconds';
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
    if (m.level === 3) return 'Avoid the holes · A fall adds 3s';
    if (m.level === 9) return 'Blue checks mark safe respawn points';
    if (m.level > 3) return worlds[m.w] + ' · Par ' + clock(m.target);
    return (
      (this.s.controls === 2
        ? 'Tilt your device'
        : this.s.controls === 1
          ? 'Use the joystick'
          : matchMedia('(pointer:coarse)').matches
            ? 'Drag to tilt'
            : 'Drag or use arrow keys') + ' · Reach the flag'
    );
  }
  private draw() {
    const p = this.page,
      g = this.session,
      s = this.s;
    this.input.reset();
    this.input.active = p === 'play';
    if (!this.input.active) this.audio.rolling(0, 0);
    document.body.classList.toggle('home', !g);
    document.body.classList.toggle('game', !!g);
    this.applySettings();
    this.dirty = true;
    let html = '';
    switch (p) {
      case 'home':
        html = home(this.save.unlocked, this.save.coins, !s.mute);
        break;
      case 'play':
        html = screen.hud(this.sim.maze, s, g!.mode, g!.sequence, g!.first ? 2 : 1);
        break;
      case 'pause':
        html = screen.pause(this.sim.maze, g!.mode);
        break;
      case 'daily':
        html = screen.daily(this.save);
        break;
      case 'modes':
        html = screen.modesList(this.save);
        break;
      case 'levels':
        html = screen.levelList(this.save, this.world, this.save.unlocked, this.pickMode);
        break;
      case 'settings':
      case 'controls':
        html = screen.settings(s, p === 'controls', !!this.audio.track);
        break;
      case 'medals':
        html = screen.medals(this.save);
        break;
      case 'shop':
        html = screen.collection(this.save, this.category);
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
        html = '<button class="skip" data-act="skip">Skip</button>';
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
          g!.failed,
        );
        break;
    }
    this.ui.innerHTML = html;
    this.input.stick = document.querySelector('#stick') ?? undefined;
    if (p === 'levels') {
      const current = this.ui.querySelector<HTMLElement>('.current');
      if (current) current.scrollIntoView({ block: 'center' });
      this.renderer.thumbnail(this.ui.querySelector('canvas')!, this.world);
    }
    if (p === 'play') {
      this.last = 0;
      this.lastWatch = '';
      this.ui.querySelector('#stars')!.innerHTML = screen.stars(this.sim.stars.size);
      const label = this.ui.querySelector('#tip')!;
      label.textContent = this.tip();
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
      case 'start':
        this.start(this.save.unlocked, 'classic');
        break;
      case 'mode':
        this.start(this.save.unlocked, v as Mode);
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
        if (g) {
          const replay = g.mode === 'local' && !!g.first && this.page !== 'results';
          this.start(
            g.level,
            g.mode,
            1,
            replay ? g.first : undefined,
            g.mode === 'endless' ? undefined : g.seed,
            g.day,
          );
        }
        break;
      case 'continue':
        if (g && this.page === 'results' && !g.failed)
          this.start(Math.min(500, g.level + 1), g.mode, g.sequence + 1);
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
              this.sim.needed[0] === this.sim.maze.key
                ? 'Collect the gold key'
                : 'Roll over the red switch',
            );
          else if (this.sim.rotorDepth < 0.81 && this.sim.rotor)
            this.notify('Wait for the rotating arm to lower');
        }
        break;
      case 'camera':
        if (this.input.view.scale > 1) {
          this.input.center();
          this.notify('Zoom reset', 1);
          break;
        }
        s.camera = (s.camera + 1) % 3;
        this.persist();
        this.notify(screen.cameras[s.camera], 1);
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
      case 'settings':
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
        this.open('shop');
        break;
      case 'cat':
        this.category = v as Category;
        this.draw();
        break;
      case 'buy':
        if (buy(this.save, this.category, +v)) {
          const scroll = this.ui.querySelector('.goods')!.scrollTop;
          this.persist();
          this.reloadArt();
          this.draw();
          this.ui.querySelector('.goods')!.scrollTop = scroll;
          this.audio.cue('reward');
        }
        break;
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
        this.world = Math.floor((this.save.unlocked - 1) / 50);
        this.open('levels');
        break;
      case 'level':
        if (+v <= this.save.unlocked) this.start(+v, this.pickMode);
        break;
      case 'next':
      case 'prev':
        this.world = clamp(this.world + (a === 'next' ? 1 : -1), 0, 9);
        this.draw();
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
        this.notify(a === 'importYes' ? 'Save restored' : 'Progress reset');
        break;
      }
    }
  }
  private updateClock() {
    const g = this.session!;
    if (g.mode === 'zen') return;
    const label = clock(g.mode === 'time' ? Math.ceil(g.remaining) : g.time);
    if (label !== this.lastWatch) {
      this.ui.querySelector('#watch span')!.textContent = label;
      this.lastWatch = label;
      if (g.mode === 'time') this.ui.querySelector('#watch')!.classList.toggle('urgent', g.remaining <= 10);
    }
  }
  private event = (e: GameEvent) => {
    const { type, at, amount } = e,
      fx = this.renderer.tray!.fx;
    this.audio.cue(type, amount);
    switch (type) {
      case 'fall':
        fx.fail(at);
        this.input.release();
        if (this.session!.mode !== 'endless' && this.session!.mode !== 'zen') this.notify('+3 seconds', 1);
        break;
      case 'star':
        this.ui.querySelector('#stars')!.innerHTML = screen.stars(amount);
        fx.celebrate(at, false);
        if (this.session!.mode === 'time') this.notify('+5 seconds', 1);
        break;
      case 'checkpoint':
        this.notify('Checkpoint saved', 1.3);
        fx.celebrate(at, false);
        break;
      case 'gate':
        this.notify('Gate open', 1.2);
        break;
      case 'key':
        if (this.sim.locked) this.notify('Key found · Press the red switch', 2);
        break;
      case 'switch':
        if (this.sim.locked) this.notify('Switch active · Find the key', 2);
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
      );
      this.persist();
      if (this.award.fresh.length)
        this.notify('Unlocked · ' + this.award.fresh.map((i) => achievementInfo[i][0]).join(' & '), 3.4);
      else this.toast.classList.remove('visible');
    }
    this.endDelay = this.s.reduced ? 0 : g.failed ? 0.34 : 0.89;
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
      this.renderer.resize();
      this.resizing = false;
      this.dirty = true;
    }
    if (this.visible) {
      const playing = this.page === 'play',
        ending = this.page === 'ending';
      if (playing) {
        const g = this.session!,
          input = this.input.read();
        g.update(dt, input, this.s.angle * (this.s.precision ? 0.58 : 1), this.event);
        this.updateClock();
        if (g.started && !this.hiddenTip && (this.runningTime += dt) > 4) {
          this.ui.querySelector('#tip')?.classList.add('hide');
          this.hiddenTip = true;
        }
        const ball = this.sim.balls.find((b) => b.grounded && !b.docked);
        this.audio.rolling(ball?.speed ?? 0, this.sim.maze.w);
        if (g.score && g.failed && g.mode === 'hardcore') {
          this.start(g.level, g.mode);
          return;
        }
        if (g.score) this.complete();
      } else if (ending && (this.endDelay -= dt) <= 0) {
        this.show('results');
        if (this.award?.coins) this.audio.cue('reward');
      }
      const menuFrame =
        this.page === 'home' &&
        !this.s.reduced &&
        now - this.renderedAt >= (this.renderer.quality === 0 ? 31 : 0);
      if (playing || ending || menuFrame || this.dirty) {
        const frameDt = (now - this.renderedAt) / 1000;
        this.renderedAt = now;
        const anim = playing || ending || this.page === 'home';
        const delta = anim ? Math.min(this.page === 'home' ? frameDt : dt, 0.08) : 0;
        this.sceneTime += delta;
        this.renderer.render(
          delta,
          this.sceneTime,
          this.session?.alpha ?? 1,
          this.session ? this.s.camera : 0,
          this.s.reduced,
          this.input.view,
          !!this.session?.started,
        );
        this.dirty = false;
        if (anim && this.s.adaptive && dt > 0 && dt < 0.45 && this.renderer.quality > 0) {
          this.slow = clamp(this.slow + (dt > 0.039 ? dt : -dt * 1.8), 0, 5);
          if (this.slow >= 3.3) {
            this.renderer.setQuality(this.renderer.quality - 1);
            this.slow = 0;
            this.dirty = true;
          }
        }
      }
    }
    requestAnimationFrame(this.frame);
  };
}
