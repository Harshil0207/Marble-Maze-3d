import type { Settings } from '../game/save.ts';
import type { EventType } from '../physics/World.ts';
import { clamp, rng } from '../maze/math.ts';
export class AudioBus {
  settings: Settings;
  context?: AudioContext;
  master?: GainNode;
  noise?: AudioBuffer;
  roll?: AudioBufferSourceNode;
  filter?: BiquadFilterNode;
  amount?: GainNode;
  track?: HTMLAudioElement;
  private ambient?: GainNode;
  private activity=.62;
  private world=0;
  private speedBand=-1;
  adapt(stars:number,urgent:boolean,playing:boolean){
    const level=playing?(urgent ? .6 : .76+stars*.08):.62;
    if(level===this.activity)return;
    this.activity=level;
    if(this.ambient && this.context)this.ambient.gain.setTargetAtTime(
      this.settings.mute || this.track?0:this.settings.music*level,this.context.currentTime,.45);
  }
  private async startAmbient(c: AudioContext) {
    const url = document.querySelector<HTMLAudioElement>('#built-in-music')?.src ?? './audio/woodland.mp3';
    const data = await (await fetch(url)).arrayBuffer();
    const source = c.createBufferSource();
    source.buffer = await c.decodeAudioData(data);
    source.loop = true;
    this.ambient = c.createGain();
    this.ambient.gain.value = 0;
    source.connect(this.ambient).connect(c.destination);
    source.start();
    this.sync();
  }
  song?: MediaElementAudioSourceNode;
  soundtrack?: GainNode;
  private resonance?: BiquadFilterNode;
  private bodyGain?: GainNode;
  name = '';
  lastPulse = 0;
  constructor(settings: Settings) {
    this.settings = settings;
  }
  unlock() {
    if (!window.AudioContext) return;
    if (this.context) {
      if (this.context.state === 'suspended') this.context.resume().catch(() => {});
      return;
    }
    const c = (this.context = new AudioContext());
    this.master = c.createGain();
    this.master.connect(c.destination);
    this.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
    const data = this.noise.getChannelData(0),
      random = rng(914);
    let envelope = 0.5;
    for (let i = 0; i < data.length; i++) {
      if (i % 250 === 0) envelope = 0.28 + 0.72 * random();
      data[i] = (random() * 2 - 1) * envelope;
    }
    this.roll = c.createBufferSource();
    this.roll.buffer = this.noise;
    this.roll.loop = true;
    this.amount = c.createGain();
    this.amount.gain.value = 0;
    this.filter = c.createBiquadFilter();
    this.filter.type = 'bandpass';
    this.filter.Q.value = 0.92;
    this.roll.connect(this.filter).connect(this.amount).connect(this.master);
    this.resonance = c.createBiquadFilter();
    this.resonance.type = 'bandpass';
    this.resonance.Q.value = 6;
    this.bodyGain = c.createGain();
    this.bodyGain.gain.value = 0;
    this.roll.connect(this.resonance).connect(this.bodyGain).connect(this.master);
    this.roll.start();
    void this.startAmbient(c).catch(() => console.warn("Music unavailable"));
    this.sync();
  }
  sync() {
    const s = this.settings;
    if (this.master && this.context)
      this.master.gain.setTargetAtTime(s.mute ? 0 : s.sfx, this.context.currentTime, 0.025);
    if (this.ambient && this.context)
      this.ambient.gain.setTargetAtTime(s.mute || this.track ? 0 : s.music*this.activity, this.context.currentTime, 0.06);
    if (this.soundtrack && this.context)
      this.soundtrack.gain.setTargetAtTime(s.mute ? 0 : s.music, this.context.currentTime, 0.03);
    else if (this.track) {
      this.track.volume = s.music;
      this.track.muted = s.mute;
    }
  }
  async music(file: File) {
    this.clearMusic();
    const a = new Audio(URL.createObjectURL(file));
    a.loop = true;
    this.track = a;
    if (this.context) {
      this.song = this.context.createMediaElementSource(a);
      this.soundtrack = this.context.createGain();
      this.song.connect(this.soundtrack).connect(this.context.destination);
    }
    this.sync();
    try {
      await a.play();
      this.name = file.name;
    } catch {
      this.clearMusic();
      throw Error('Unable to decode music');
    }
  }
  clearMusic() {
    this.song?.disconnect();
    this.soundtrack?.disconnect();
    this.song = undefined;
    this.soundtrack = undefined;
    if (this.track) {
      this.track.pause();
      URL.revokeObjectURL(this.track.src);
      this.track = undefined;
      this.name = '';
      this.sync();
    }
  }
  background(hidden: boolean) {
    if (hidden) {
      this.track?.pause();
      this.rolling(0, 0);
      this.context?.suspend().catch(() => {});
    } else {
      this.track?.play().catch(() => {});
      this.context?.resume().catch(() => {});
    }
  }
  rolling(speed: number, w: number) {
    if (!this.roll || !this.filter || !this.amount || !this.context) return;
    const t = this.context.currentTime,
      v = clamp((speed - 0.009) / 0.37);
    const band=Math.ceil(v*64);
    if(this.world===w && this.speedBand===band)return;
    this.world=w;this.speedBand=band;
    this.roll.playbackRate.setTargetAtTime(0.32 + v * (1.15+w*.042), t, 0.052);
    this.filter.frequency.setTargetAtTime(
      (w === 4 ? 1050 : w === 3 || w === 6 ? 480 : 220) + v * 390,
      t,
      0.036
    );
    this.amount.gain.setTargetAtTime(v * (w === 4 ? 0.11 : 0.18), t, 0.045);
    // A slower low resonance under the surface noise adds the hollow
    // sound of the tray. Its pitch follows speed, not screen movement.
    this.resonance?.frequency.setTargetAtTime(
      (w === 4 ? 580 : w === 3 || w === 6 ? 245 : 113) + v * 110,
      t,
      0.065
    );
    this.bodyGain?.gain.setTargetAtTime(v * (w === 4 ? 0.08 : 0.22), t, 0.064);
  }
  pulse(ms: number | number[]) {
    if (this.settings.vibrate && navigator.vibrate && performance.now() - this.lastPulse > 105) {
      try {
        navigator.vibrate(ms);
        this.lastPulse = performance.now();
      } catch {}
    }
  }
  // Damped partials model a struck object. Attack noise and body resonance
  // are independent, so even very light collisions have a distinct sound.
  tone(hz: number, volume: number, duration: number, delay = 0, end = hz) {
    const c = this.context;
    if (!c || !this.master || this.settings.mute) return;
    const t = c.currentTime + delay,
      o = c.createOscillator(),
      env = c.createGain();
    o.frequency.setValueAtTime(hz, t);
    o.frequency.exponentialRampToValueAtTime(end, t + duration);
    env.gain.setValueAtTime(0.0001, t);
    env.gain.exponentialRampToValueAtTime(Math.max(0.0002, volume), t + 0.004);
    env.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    o.connect(env).connect(this.master);
    o.start(t);
    o.stop(t + duration + 0.01);
  }
  tap(volume = 0.15, pitch = 210) {
    this.tone(pitch, volume, 0.094, 0, pitch * 0.67);
    this.tone(pitch * 2.82, volume * 0.42, 0.052);
  }
  cue(type: EventType | 'reward', amount = 1) {
    switch (type) {
      case 'impact':
      case 'metal':
        this.tap(.28*amount,(type==='metal'?440:158)*(.88+.23*amount+this.world*.019));
        this.tone(type === 'metal' ? 2120 : 1100, 0.036 * amount, 0.08);
        if (amount > 0.7) this.pulse(9);
        break;
      case 'star':
        this.tone(710 + amount * 122, 0.117, 0.29);
        this.tone(1590 + amount * 123, 0.068, 0.44, 0.032);
        this.pulse(13);
        break;
      case 'gate':
        this.tap(0.16, 107);
        this.tone(128, 0.082, 0.4, 0.07, 345);
        break;
      case 'switch':
        this.tap(0.21, 320);
        this.pulse(12);
        break;
      case 'key':
        this.tone(1260, 0.12, 0.39);
        this.tone(2130, 0.05, 0.53, 0.08);
        break;
      case 'fall':
        this.tone(310, 0.17, 0.29, 0, 54);
        this.tone(95, 0.24, 0.16, 0.134);
        this.pulse(33);
        break;
      case 'checkpoint':
        this.tone(476, 0.17, 0.46, 0, 690);
        this.pulse(16);
        break;
      case 'portal':
        this.tone(285, 0.15, 0.35, 0, 1170);
        break;
      case 'crack':
        this.tap(0.2, 119);
        this.tone(97, 0.12, 0.09, 0.07);
        break;
      case 'reward':
        this.tone(1740, 0.084, 0.34);
        this.tone(2360, 0.06, 0.33, 0.063);
        break;
      case 'dock':
        this.tap(0.18, 286);
        break;
      case 'finish':
        for (const ratio of [1, 1.51, 2.02, 2.52, 3.06])
          this.tone(430 * ratio, 0.16 / ratio, 0.84, (ratio - 1) * 0.092);
        this.pulse([22, 40, 43]);
        break;
    }
  }
}
