import { polar, rng, tau } from '../maze/math.ts';
import type { Maze } from '../maze/generate.ts';

// Composite markings into the existing floor decal. These do not introduce
// a second texture lookup on the physical surface or affect collision.
export function detail(c: CanvasRenderingContext2D, m: Maze, size: number, theme: number) {
  const random = rng(m.seed + 173);
  c.save();
  c.scale(size / 1024, size / 1024);
  const point = (x: number, z: number) => [512 + (x * 1024) / 0.66, 512 + (z * 1024) / 0.66] as const;
  if (theme === 7 || theme === 9) {
    const bright = theme === 7;
    c.lineWidth = bright ? 2 : 1.55;
    c.strokeStyle = bright ? 'rgba(71,244,232,.38)' : 'rgba(255,210,85,.35)';
    c.fillStyle = bright ? '#85fff5' : '#ffed9c';
    for (const e of new Set(m.graph.links.flat())) {
      if (random() < 0.56) continue;
      c.beginPath();
      e.path.forEach((p, i) => c[i ? 'lineTo' : 'moveTo'](...point(p.x, p.z)));
      c.stroke();
      for (const j of [e.a, e.b]) {
        const p = m.nodes[j];
        c.beginPath();
        c.arc(...point(p.x, p.z), 3.5, 0, tau);
        c.fill();
      }
    }
  }
  if (theme === 8) {
    // A diffuse nebula beneath pinpricks of light.
    for (let i = 0; i < 9; i++) {
      const x = random() * 1024,
        z = random() * 1024,
        r = random() * 180 + 40;
      const g = c.createRadialGradient(x, z, 0, x, z, r);
      g.addColorStop(0, i % 2 ? '#8858ff45' : '#4599ff51');
      g.addColorStop(1, '#4b3bd500');
      c.fillStyle = g;
      c.fillRect(x - r, z - r, r * 2, r * 2);
    }
    for (let i = 0; i < 1900; i++) {
      c.fillStyle = i % 9 ? '#eeeaffaa' : '#88f2ffff';
      c.beginPath();
      c.arc(random() * 1024, random() * 1024, 0.45 + random() ** 6 * 2.4, 0, tau);
      c.fill();
    }
  }
  if (theme === 2 || theme === 4 || theme === 6) {
    for (const id of m.nodes.keys()) {
      if (random() > 0.21 || [m.start, m.goal, ...m.cuts, ...m.stars, m.checkpoint].includes(id)) continue;
      const at = m.nodes[id];
      c.save();
      c.translate(...point(at.x, at.z));
      c.rotate(random() * Math.PI);
      if (theme === 2) {
        c.fillStyle = '#4d62242e';
        for (let i = 0; i < 3; i++) {
          c.rotate(0.87);
          c.beginPath();
          c.moveTo(0, 0);
          c.quadraticCurveTo(-15, -8, 0, -28);
          c.quadraticCurveTo(10, -16, 0, 0);
          c.fill();
        }
      } else if (theme === 4) {
        c.strokeStyle = '#efffff97';
        c.lineWidth = 2.3;
        for (let i = 0; i < 6; i++) {
          c.rotate(tau / 6);
          c.beginPath();
          c.moveTo(0, 0);
          c.lineTo(0, 18);
          c.moveTo(-4, 14);
          c.lineTo(0, 9);
          c.lineTo(4, 14);
          c.stroke();
        }
      } else {
        c.lineWidth = 3.5;
        c.strokeStyle = '#28371d57';
        c.beginPath();
        c.moveTo(-14, 14);
        c.lineTo(-14, -14);
        c.lineTo(14, -14);
        c.lineTo(14, 14);
        c.lineTo(-4, 14);
        c.lineTo(-4, -4);
        c.lineTo(5, -4);
        c.lineTo(5, 5);
        c.stroke();
      }
      c.restore();
    }
  }
  if (theme === 6) {
    for (const wall of m.walls) {
      const p = wall[0];
      for (let i = 0; i < 65; i++) {
        const a = polar(0.004 + random() ** 2 * 0.016, random() * tau);
        c.fillStyle = i % 2 ? '#40601c63' : '#6c862353';
        c.beginPath();
        c.arc(...point(p.x + a.x, p.z + a.z), random() * 3 + 0.4, 0, tau);
        c.fill();
      }
    }
  }
  c.restore();
}
