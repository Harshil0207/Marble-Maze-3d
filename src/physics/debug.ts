import * as T from 'three';
import { CanvasRenderer } from '../art/CanvasRenderer.ts';
import type { Game } from '../game/Game.ts';
import { disposeTree } from '../art/Joinery.ts';

// This module is only imported by the Vite development entry with ?debug.
export function inspect(game: Game) {
  const renderer = game.renderer;
  if (renderer instanceof CanvasRenderer) return;
  let enabled = false, last = -1;
  let overlay: T.Group | undefined;
  const hud = document.createElement('pre');
  hud.style.cssText =
    'position:fixed;bottom:10px;left:8px;background:#07171ed9;color:#86ffdd;pointer-events:none;text-align:left;font:11px monospace;padding:8px';
  document.body.append(hud);
  hud.hidden = true;
  function clear() {
    if (overlay) disposeTree(overlay);
    overlay = undefined;
  }
  addEventListener('keydown', (e) => {
    if (e.code === 'F2') {
      e.preventDefault();
      enabled = !enabled;
      hud.hidden = !enabled;
      clear();
    }
  });
  const draw = (time: number) => {
    requestAnimationFrame(draw);
    if (!enabled || time - last < 65) return;
    last = time;
    clear();
    const sim = game.sim,
      m = sim.maze;
    overlay = new T.Group();
    renderer.tray!.base.add(overlay);
    const lines = (p: Float32Array, color?: number, colors?: Float32Array) => {
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.BufferAttribute(p, 3));
      if (colors) g.setAttribute('color', new T.BufferAttribute(colors, 4));
      const obj = new T.LineSegments(
        g,
        new T.LineBasicMaterial({
          color: color ?? 0xffffff,
          transparent: true,
          depthTest: false,
          depthWrite: false,
          opacity: 0.76,
          vertexColors: !!colors,
        })
      );
      obj.renderOrder = 5;
      overlay!.add(obj);
    };
    const { vertices, colors } = sim.world.debugRender();
    lines(vertices, undefined, colors);
    const graph: number[] = [];
    for (const edges of m.graph.links)
      for (const e of edges) {
        for (let i = 1; i < e.path.length; i++)
          for (const p of [e.path[i - 1], e.path[i]]) graph.push(p.x, 0.006, p.z);
      }
    lines(Float32Array.from(graph), 0x00ff9a);
    const b = sim.balls[0],
      p = b.current,
      v = b.body.linvel();
    lines(new Float32Array([p.x, p.y, p.z, p.x + v.x * 0.2, p.y, p.z + v.z * 0.2]), 0xff124f);
    hud.textContent =
      'F2 · Rapier ' +
      sim.world.colliders.len() +
      ' colliders\n' +
      m.method +
      ' / v' +
      m.version +
      ' · ' +
      m.seed +
      '\n' +
      b.speed.toFixed(3) +
      ' m/s · ' +
      (1 / sim.world.timestep).toFixed() +
      ' Hz\n' +
      renderer.gl.info.render.calls +
      ' draws';
  };
  requestAnimationFrame(draw);
}
