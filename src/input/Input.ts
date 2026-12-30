import { clamp } from '../maze/math.ts';
import type { Settings } from '../game/save.ts';
const commands: Record<string, string> = {
  KeyR: 'restart',
  KeyH: 'hint',
  Escape: 'pause',
  KeyM: 'mute',
  KeyF: 'fullscreen',
};
const movement = [
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'KeyA',
  'KeyS',
  'KeyD',
  'KeyW',
  'Space',
];
export function normalize(x: number, z: number) {
  const s = Math.max(1, Math.hypot(x, z));
  return { x: x / s, z: z / s };
}
export function rotateAxes(x: number, z: number, degrees: number) {
  const a = (degrees * Math.PI) / 180;
  return { x: x * Math.cos(a) + z * Math.sin(a), z: z * Math.cos(a) - x * Math.sin(a) };
}
export class Input {
  settings: Settings;
  view = { scale: 1, x: 0, z: 0 };
  private fingers = new Set<number>();
  private dragReady = 0;
  private preview() {
    this.release();
    this.inspecting = true;
    document.body.classList.add('previewing');
    this.center(1);
  }
  private endPreview() {
    if (!this.inspecting || this.fingers.size || this.keys.has('KeyC')) return;
    this.inspecting = false;
    document.body.classList.remove('previewing');
    this.center(2.4);
  }
  private inspecting = false;
  center(scale = 1) {
    this.view = { scale, x: 0, z: 0 };
  }
  active = false;
  private padEnabled = true;
  keys = new Set<string>();
  pointer = -1;
  origin = { x: 0, z: 0 };
  drag = { x: 0, z: 0 };
  motion = { x: 0, z: 0 };
  sample?: { x: number; z: number };
  sense = false;
  timer = 0;
  stick?: HTMLElement;
  action: (id: string) => void;
  notify: (message: string) => void;
  changed: () => void;
  constructor(settings: Settings, action: Input['action'], notify: Input['notify'], changed: () => void) {
    this.settings = settings;
    this.action = action;
    this.notify = notify;
    this.changed = changed;
    const points = this.fingers;
    // Latch preview until every participating pointer has gone away.
    window.addEventListener('pointerdown', (e) => {
      if (!this.active || e.button !== 0) return;
      const target = e.target as Element;
      const camera = target.closest('[data-act="camera"]');
      if (!camera && e.pointerType !== 'touch') return;
      if (!camera && !this.inspecting &&
          target.closest('button,a,input,select,label,.dialog,.tools,.tip,.controls')) return;
      points.add(e.pointerId);
      if (camera || points.size >= 2 || this.inspecting) {
        e.preventDefault();
        this.preview();
        for (const id of points) document.body.setPointerCapture(id);
      }
    });
    const end = (e: PointerEvent) => {
      points.delete(e.pointerId);
      this.endPreview();
    };
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
    window.addEventListener('lostpointercapture', e => {
      if (e.target === document.body && !document.body.hasPointerCapture(e.pointerId)) end(e);
    });
    window.addEventListener('pointerdown', (e) => {
      if (
        !this.active || this.inspecting ||
        this.pointer >= 0 ||
        !e.isPrimary ||
        e.button !== 0 ||
        this.settings.controls === 2
      )
        return;
      if ((e.target as Element).closest('button,a,input,select,label,.dialog,.tools,.tip,.controls'))
        return;
      const stick = this.stick;
      if (!stick) return;
      const joy = this.settings.controls === 1;
      if (joy) {
        const rect = stick.getBoundingClientRect();
        this.origin = { x: rect.x + rect.width / 2, z: rect.y + rect.height / 2 };
        if (Math.hypot(e.clientX - this.origin.x, e.clientY - this.origin.z) > rect.width * 0.74) return;
      } else {
        this.origin = { x: e.clientX, z: e.clientY };
        stick.style.left = e.clientX + 'px';
        stick.style.top = e.clientY + 'px';
        stick.hidden = false;
      }
      // Give a second finger time to land before a drag can start the clock.
      this.dragReady = e.pointerType === 'touch' ? performance.now() + 85 : 0;
      this.pointer = e.pointerId;
      document.body.setPointerCapture(this.pointer);
      this.move(e);
    });
    window.addEventListener('pointermove', (e) => this.move(e));
    for (const evt of ['lostpointercapture', 'pointercancel', 'pointerup'] as const)
      window.addEventListener(evt, (e: PointerEvent) => {
        if (this.pointer !== e.pointerId) return;
        this.release(evt === 'pointerup' && this.settings.hold && this.settings.controls === 0);
      });
    window.addEventListener('keydown', (e) => {
      const guide = document.querySelector<HTMLDialogElement>('#guide');
      if (guide?.open) {
        if (e.code === 'Escape') { e.preventDefault(); guide.close(); }
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey || (e.target instanceof Element && e.code !== 'Escape' && e.target.closest('select,input,textarea')))
        return;
      if (this.active && e.code === 'KeyC') {
        e.preventDefault();
        this.keys.add(e.code);
        this.preview();
      } else if (this.active && movement.includes(e.code)) {
        e.preventDefault();
        this.keys.add(e.code);
        if (e.code === 'Space') this.release();
      } else if (
        !e.repeat &&
        commands[e.code] &&
        (this.active || ['Escape', 'KeyM', 'KeyF'].includes(e.code))
      ) {
        e.preventDefault();
        this.action(commands[e.code]);
      }
    });
    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
      this.endPreview();
    });
    window.addEventListener('blur', () => this.reset());
    window.addEventListener('orientationchange', () => {
      this.reset();
      this.settings.calibrated = false;
    });
  }
  move(e: PointerEvent) {
    if (this.pointer !== e.pointerId) return;
    const joy = this.settings.controls === 1,
      d = joy ? 38 : clamp(Math.min(innerWidth, innerHeight) * 0.2, 48, 94);
    this.drag = normalize((e.clientX - this.origin.x) / d, (e.clientY - this.origin.z) / d);
    this.stick?.style.setProperty('--dx', this.drag.x * (joy ? 32 : 21) + 'px');
    this.stick?.style.setProperty('--dy', this.drag.z * (joy ? 32 : 21) + 'px');
  }
  release(hold = false) {
    const id = this.pointer;
    this.pointer = -1;
    if (id >= 0 && document.body.hasPointerCapture(id)) document.body.releasePointerCapture(id);
    if (!hold) this.drag = { x: 0, z: 0 };
    if (this.stick) {
      this.stick.style.setProperty('--dx', '0px');
      this.stick.style.setProperty('--dy', '0px');
      if (this.settings.controls !== 1) this.stick.hidden = true;
    }
  }
  reset() {
    this.keys.clear();
    this.fingers.clear();
    this.endPreview();
    this.release();
  }
  orientation = () => screen.orientation?.angle ?? (window.orientation || 0);
  calibrate() {
    if (!this.sample) {
      this.notify('Waiting for motion data…');
      return;
    }
    const s = this.settings;
    s.neutralX = this.sample.x;
    s.neutralZ = this.sample.z;
    s.orientation = this.orientation();
    s.calibrated = true;
    this.motion = { x: 0, z: 0 };
    this.changed();
    this.notify('Calibrated at this angle');
  }
  onMotion = (e: DeviceOrientationEvent) => {
    if (
      e.gamma === null ||
      e.beta === null ||
      !Number.isFinite(e.gamma + e.beta) ||
      this.settings.controls !== 2
    )
      return;
    clearTimeout(this.timer);
    this.sample = { x: e.gamma, z: e.beta };
    const s = this.settings;
    if (!s.calibrated || s.orientation !== this.orientation()) this.calibrate();
    const v = rotateAxes((e.gamma - s.neutralX) / 17, (e.beta - s.neutralZ) / 17, s.orientation);
    this.motion.x += (v.x - this.motion.x) * 0.32;
    this.motion.z += (v.z - this.motion.z) * 0.32;
  };
  async choose(id: number) {
    this.reset();
    this.stopMotion();
    const s = this.settings;
    if (id !== 2) {
      s.controls = id;
      this.changed();
      return;
    }
    try {
      if (!window.isSecureContext || !window.DeviceOrientationEvent) throw Error();
      const api = window.DeviceOrientationEvent as typeof DeviceOrientationEvent & {
        requestPermission?: () => Promise<string>;
      };
      if (api.requestPermission && (await api.requestPermission()) !== 'granted') throw Error();
      this.sense = true;
      s.controls = 2;
      this.changed();
      window.addEventListener('deviceorientation', this.onMotion);
      this.timer = window.setTimeout(() => this.fallback(), 2400);
    } catch {
      this.fallback();
    }
  }
  stopMotion() {
    clearTimeout(this.timer);
    this.sense = false;
    this.sample = undefined;
    this.motion = { x: 0, z: 0 };
    window.removeEventListener('deviceorientation', this.onMotion);
  }
  fallback() {
    this.stopMotion();
    this.settings.controls = 0;
    this.changed();
    this.notify('Motion unavailable. Drag to tilt instead.');
  }
  read() {
    const s = this.settings,
      k = this.keys;
    if (this.inspecting || !this.active || performance.now() < this.dragReady || k.has('Space')) return { x: 0, z: 0 };
    const key = (a: string, b: string) => Number(k.has(a) || k.has(b));
    let x = key('ArrowRight', 'KeyD') - key('ArrowLeft', 'KeyA'),
      z = key('ArrowDown', 'KeyS') - key('ArrowUp', 'KeyW');
    if (!x && !z) {
      const v = s.controls === 2 ? this.motion : this.drag,
        sensitivity = s.controls === 2 ? s.motion : s.touch;
      x = v.x * sensitivity;
      z = v.z * sensitivity;
      if (navigator.getGamepads && this.padEnabled) {
        try {
          const gamepad = navigator.getGamepads()[0];
          if (gamepad && Math.hypot(gamepad.axes[0], gamepad.axes[1]) > 0.18) {
            x = gamepad.axes[0];
            z = gamepad.axes[1];
          }
        } catch {
          this.padEnabled = false;
        }
      }
    }
    const fine = Math.sqrt(Math.min(1, Math.hypot(x, z)));
    x *= fine;
    z *= fine;
    return normalize(x * (s.flipX ? -1 : 1), z * (s.flipZ ? -1 : 1));
  }
}
