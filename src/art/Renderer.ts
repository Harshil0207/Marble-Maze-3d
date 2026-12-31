import * as T from 'three';
import {rules} from '../maze/worldRules.ts';
import { Fixtures } from './Fixtures.ts';
import { Effects } from './Effects.ts';
import { generate } from '../maze/generate.ts';
import { Physics as Preview } from '../physics/World.ts';
import { buildTray, socket, star } from './Board.ts';
import { blob, makeMaterials, studio } from './Materials.ts';
import type { Maps, Paint } from './Materials.ts';
import { batch, cap, cyl, roundedProfile, sweep, disposeTree, mesh, tableShadow, torus } from './Joinery.ts';
import type { Physics } from '../physics/World.ts';
import { H, W, lerp, clamp, samples } from '../maze/math.ts';
import type { Point } from '../maze/math.ts';

export class Renderer {
  victory=0;
  gl: T.WebGLRenderer;
  scene = new T.Scene();
  camera = new T.PerspectiveCamera(32, 1, 0.02, 5);
  maps: Maps;
  stage: HTMLElement;
  tray?: Tray;
  private rim = new T.DirectionalLight(0xc2dfff,.59);
  private accents=[0xffd398,0xb7e0ff,0xf7bc90,0xff9e75,0x96ebff,0xdabaff,0xa3ffd6,0xffb5c9,0xa3bbff,0xffcb81];
  key = new T.DirectionalLight(0xffdfb5, 2.54);
  ratio = 1;
  quality = -1;
  target = new T.Vector3();
  eye = new T.Vector3();
  private intro = 0;
  private framing = 0;
  private previewCache = new Map<number, HTMLCanvasElement>();
  private destination = new T.Vector3();
  private previous = new T.Vector3();
  private env: T.WebGLRenderTarget;
  private metrics = { width: 0, height: 0, cx: 0, cy: 0, diameter: 0, stageWidth: 0, stageHeight: 0 };
  constructor(canvas: HTMLCanvasElement, maps: Maps, stage: HTMLElement) {
    this.maps = maps;
    this.stage = stage;
    // Try the full-quality path first. Browser-selected adapters can support
    // WebGL 2 even when the high-performance or multisampled request fails.
    let context: WebGL2RenderingContext | null = null;
    const options: WebGLContextAttributes[] = [
      { alpha:true, antialias:true, powerPreference:'high-performance' },
      { alpha:true, antialias:false, powerPreference:'default', failIfMajorPerformanceCaveat:false },
      { alpha:true, antialias:false, powerPreference:'low-power', stencil:false },
    ];
    for (const opt of options) {
      try { context = canvas.getContext('webgl2', opt); } catch { continue; }
      if (context && !context.isContextLost()) break;
      context=null;
    }
    if (!context) throw Error('WebGL 2 context unavailable');
    const gl = (this.gl = new T.WebGLRenderer({
      canvas, context,
      alpha: true,
      antialias: true,
      powerPreference: 'high-performance',
    }));
    gl.outputColorSpace = T.SRGBColorSpace;
    gl.toneMapping = T.ACESFilmicToneMapping;
    gl.toneMappingExposure = 0.89;
    gl.shadowMap.type = T.PCFShadowMap;
    const scene = this.scene;
    this.env = studio(gl);
    scene.environment = this.env.texture;
    scene.environmentIntensity = 0.38;
    const light = this.key;
    light.castShadow = true;
    light.position.set(-0.59, 0.84, -0.49);
    Object.assign(light.shadow.camera, {
      left: -0.44,
      right: 0.44,
      top: 0.44,
      bottom: -0.44,
      near: 0.08,
      far: 2,
    });
    light.shadow.bias = -0.00022;
    light.shadow.normalBias = 0.00055;
    light.shadow.radius = 3.1;
    const rim=this.rim;
    rim.position.set(0.6, 0.42, 0.54);
    scene.add(light, rim, new T.HemisphereLight(0xfff1d6, 0x9d7055, 0.36));
    this.setQuality(2);
  }
  setQuality(q: number) {
    if(this.quality===q){this.resize();return;}
    this.quality = q;
    this.ratio = Math.min(devicePixelRatio, [1, 1.5, 2][q]);
    const light = this.key;
    this.gl.shadowMap.enabled = q > 0;
    light.shadow.map?.dispose();
    light.shadow.map = null;
    light.shadow.mapSize.setScalar(q === 2 ? 2048 : 1024);
    this.resize();
  }
  resize() {
    const width = innerWidth,
      height = innerHeight;
    if (width !== this.metrics.width || height !== this.metrics.height) this.eye.setScalar(0);
    this.ratio=Math.min(devicePixelRatio,[1,1.5,2][this.quality]);
    if (this.gl.getPixelRatio() !== this.ratio ||
      this.gl.domElement.width !== Math.floor(width * this.ratio) ||
      this.gl.domElement.height !== Math.floor(height * this.ratio)
    )
      this.gl.setDrawingBufferSize(width,height,this.ratio);
    const box = this.stage.getBoundingClientRect();
    this.metrics = {
      width,
      height,
      stageWidth: box.width,
      stageHeight: box.height,
      cx: box.left + box.width / 2,
      cy: box.top + box.height / 2,
      diameter: Math.min(box.width, box.height),
    };
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
  }
  load(sim: Physics, theme: number, skin: number, home: boolean) {
    this.tray?.dispose();
    this.intro = home ? 0 : 1;
    this.tray = new Tray(sim, this.maps, theme, skin, home, this.quality);
    this.scene.add(this.tray.base, this.tray.shadow);
    this.resize();
  }
  thumbnail(canvas: HTMLCanvasElement, theme: number) {
    const ctx = canvas.getContext('2d')!;
    const old = this.previewCache.get(theme);
    if (old) {
      ctx.drawImage(old, 0, 0);
      return;
    }
    const sim = new Preview(generate(theme * 50 + 1)),
      tray = new Tray(sim, this.maps, theme, 0, false, 0);
    const temp = new T.Scene();
    temp.environment = this.env.texture;
    temp.environmentIntensity = 0.5;
    const key = this.key.clone();
    key.castShadow = false;
    temp.add(tray.base, key, new T.HemisphereLight(0xfff8ee, 0x553426, 0.8));
    tray.update(0, 0, 1, true);
    const camera = new T.PerspectiveCamera(36, 240 / 176, 0.02, 4);
    camera.position.set(0, 0.83, 0.62);
    camera.lookAt(0, 0, 0.015);
    const gl = this.gl,
      dpr = gl.getPixelRatio(),
      vp = gl.getViewport(new T.Vector4());
    gl.setViewport(0, 0, 240 / dpr, 176 / dpr);
    gl.render(temp, camera);
    ctx.drawImage(gl.domElement, 0, gl.domElement.height - 176, 240, 176, 0, 0, 240, 176);
    gl.setViewport(vp);
    this.previewCache.set(theme, canvas);
    tray.dispose();
    sim.dispose();
  }
  render(
    dt: number,
    time: number,
    alpha: number,
    mode = 0,
    reduced = false,
    view = { scale: 1, x: 0, z: 0 },
    _started = true,
  ) {
    const t = this.tray;
    if (!t) return;
    t.update(dt, time, alpha, reduced);
    const phase=reduced?0:Math.sin(time*.58+t.sim.maze.w);
    this.rim.color.setHex(t.home?0xc2dfff:this.accents[t.sim.maze.w]);
    this.rim.position.set(.6+.19*phase,.42,.54-.12*phase);
    this.rim.intensity=.59+.08*t.sim.stars.size+.048*phase;
    t.paint.ball.clearcoatRoughness=.16+.055*phase;
    t.paint.ball.envMapIntensity=(t.paint.ball.metalness>.95?1.85:1)+.12*t.sim.stars.size;
    const { width, height, cx, cy, diameter } = this.metrics;
    const home = t.home,
      follow = mode === 2 && !home;
    const angle = this.victory ? .31+.25*this.victory : home ? 0.615 : mode === 1 ? 0.008 : follow ? 0.38 : 0.31;
    const grid = t.sim.maze.kind === 2 || t.sim.maze.kind >= 5;
    const factor = home ? 1.04 : grid ? 1.15 : 1.07;
    const fit = t.sim.maze.kind === 6 ? 1.34 : t.sim.maze.kind === 5 ? 1.1 : 1;
    const framed = fit === 1 ? diameter : Math.min(this.metrics.stageWidth, this.metrics.stageHeight * fit);
    const d =
      (0.628 * factor * height) / Math.max(1, framed) / (2 * Math.tan((this.camera.fov * Math.PI) / 360));
    this.intro = Math.max(0, this.intro - dt * 1.75);
    const scale = this.victory ? 1+1.32*this.victory : home ? 1 : Math.min(view.scale, 2.6);
    const zoom = (reduced ? 1 : 1 + 0.14 * this.intro ** 2) / scale;
    this.destination.set(0, d * Math.cos(angle) * zoom, d * Math.sin(angle) * zoom);
    const smoothing = reduced || this.eye.length() === 0 ? 1 : 1 - Math.exp(-dt * 6.2);
    this.eye.lerp(this.destination, smoothing);
    // Keep full-board framing independent of the marble and the camera preset.
    const weight = Math.min(1, (scale - 1) / 1.4);
    const focus = weight * weight * (3 - 2 * weight);
    this.framing += (focus - this.framing) * smoothing;
    this.previous.set(0, 0, 0);
    if (focus > 0) {
      const ball = t.marbles.find((_, i) => !t.sim.balls[i].docked) ?? t.marbles[0];
      this.previous.copy(ball.body.position);
      this.previous.y = t.sim.maze.radius;
      this.previous.applyQuaternion(t.base.quaternion).multiplyScalar(focus);
    }
    this.target.lerp(this.previous, reduced || !dt ? 1 : 1 - Math.exp(-dt * 12));
    this.camera.position.copy(this.eye).add(this.target);
    this.camera.lookAt(this.target);
    this.camera.setViewOffset(width, height, width / 2 - cx, height / 2 - cy - this.framing * this.metrics.stageHeight * 0.108, width, height);
    this.gl.render(this.scene, this.camera);
  }
}
class Tray {
  sim: Physics;
  home: boolean;
  base = new T.Group();
  shadow: T.Mesh;
  paint: Paint;
  local: T.Texture[] = [];
  marbles: { body: T.Mesh; shade: T.Mesh; ring?: T.Mesh }[] = [];
  flags: ReturnType<typeof socket>[] = [];
  stars: T.Group[] = [];
  dials:{rail:T.Group;latch:T.Group;pad:T.Mesh;inlay:T.MeshBasicMaterial}[]=[];
  pads:T.Mesh<T.TorusGeometry,T.MeshBasicMaterial>[]=[];
  ghost?:T.Mesh;
  fixtures: Fixtures;
  fx: Effects;
  docks = [0, 0];
  route: Point[] = [];
  index = 0;

  private tmp = new T.Vector3();
  private rot = new T.Quaternion();
  constructor(sim: Physics, maps: Maps, theme: number, skin: number, home: boolean, quality: number) {
    this.sim = sim;
    this.home = home;
    const m = sim.maze,
      p = (this.paint = makeMaterials(maps, theme, skin, !quality));
    buildTray(this.base, sim, p, !quality, this.local, theme);
    const table = tableShadow(m),
      shadowMap = blob();
    this.local.push(table, shadowMap);
    this.shadow = new T.Mesh(
      new T.PlaneGeometry(0.985, 0.985),
      new T.MeshBasicMaterial({ map: table, transparent: true, depthWrite: false }),
    );
    this.shadow.rotation.x = -Math.PI / 2;
    this.shadow.position.y = m.w === 8 ? -0.1 : -0.064;
    this.shadow.renderOrder = -2;
    for (const [i, b] of sim.balls.entries()) {
      const body = mesh(
        new T.SphereGeometry(m.radius * (home ? 1.28 : 1), quality ? 48 : 24, quality ? 32 : 16),
        i ? p.blue : p.ball,
        this.base,
      );
      body.receiveShadow = false;
      const shade = mesh(
        new T.PlaneGeometry(m.radius * 4, m.radius * 4),
        new T.MeshBasicMaterial({ map: shadowMap, transparent: true, depthWrite: false }),
        this.base,
      );
      shade.castShadow = shade.receiveShadow = false;
      shade.rotation.x = -Math.PI / 2;
      shade.renderOrder = 2;
      let ring: T.Mesh | undefined;
      if (m.extra || skin === 2) {
        ring = torus(this.base, i ? p.blue : p.teal, m.radius * 1.14, 0.00086, 0.0006, 28);
        ring.castShadow = false;
      }
      this.marbles.push({ body, shade, ring });
      this.flags.push(socket(this.base, m.nodes[b.goal], p, !!i));
    }
    for(const pad of sim.fields){
      const glow=new T.Mesh(new T.TorusGeometry(pad.radius,.00073,5,36),
        new T.MeshBasicMaterial({color:rules[m.w][2],toneMapped:false}));
      glow.rotation.x=-Math.PI/2;glow.position.set(pad.x,.0008,pad.z);
      this.base.add(glow);this.pads.push(glow);
    }
    for(const d of m.dials??[]){
      const rail=new T.Group(),latch=new T.Group();
      const profile=roundedProfile(-W/2,W/2,-.0003,H,.0016);
      mesh(sweep(d.rail,profile),p.rail,rail);
      const inlay=new T.MeshBasicMaterial({color:0xefad45,toneMapped:false});
      mesh(sweep(d.rail,roundedProfile(-.00065,.00065,H-.0003,H+.00025,.00015)),inlay,rail);
      for(const point of [d.rail[0],d.rail.at(-1)!]){
        mesh(cap(point,!quality),p.rail,rail);
        cyl(rail,p.gold,.004,.002,H,16,point.x,point.z);
        cyl(rail,p.teal,.0023,.001,H+.001,12,point.x,point.z);
      }
      for(let i=5;i<d.rail.length-4;i+=6){
        const pt=d.rail[i];
        cyl(rail,p.gold,.002,.0007,H+.0002,8,pt.x,pt.z);
      }
      mesh(sweep(d.latch,profile),p.gold,latch);
      batch(rail);
      const pt=m.nodes[d.star];
      const pad=torus(this.base,p.gold,.018,.0015,.0018,36,pt.x,pt.z);
      this.base.add(rail,latch);
      this.dials.push({rail,latch,pad,inlay});
    }
    this.fixtures = new Fixtures(this.base, sim, p);
    this.fx = new Effects(this.base, sim, quality);
    const firstStar = star(this.base, m.nodes[m.stars[0]], p, m.level >= 8);
    this.stars = m.stars.map((i, j) => {
      if (!j) return firstStar;
      const item = firstStar.clone(),
        at = m.nodes[i];
      item.position.set(at.x, 0.013, at.z);
      this.base.add(item);
      return item;
    });
    if (home) {
      this.route = samples(m.graph.line([m.start, 30, 29, 30, m.start, 32, 33, 32, m.start]), 0.002);
    }
  }
  update(dt: number, time: number, alpha: number, reduced: boolean) {
    const sim = this.sim,
      m = sim.maze;
    this.base.quaternion.copy(sim.gravity.rotation);
    if(sim.ghost && !reduced){
      if(!this.ghost){
        this.ghost=new T.Mesh(new T.SphereGeometry(m.radius,20,14),
          new T.MeshBasicMaterial({color:0x68ffdf,transparent:true,opacity:.44,depthWrite:false}));
        this.base.add(this.ghost);
      }
      this.ghost.visible=true;
      this.ghost.position.set(sim.ghost.x,m.radius,sim.ghost.z);
    }else if(this.ghost)this.ghost.visible=false;
    if (m.w === 8 && !reduced) this.base.position.y = 0.003 * Math.sin(time * 1.14);
    if (this.home && !reduced) this.base.rotation.y = 0.025 * Math.sin(time * 0.32);
    this.shadow.quaternion
      .copy(this.base.quaternion)
      .multiply(this.rot.setFromAxisAngle(this.tmp.set(1, 0, 0), -Math.PI / 2));
    for (const [i, { body, shade, ring }] of this.marbles.entries()) {
      const b = sim.balls[i];
      if (this.home) {
        if (!reduced) this.index = (this.index + dt * 16) % this.route.length;
        const point = lerp(
          this.route[Math.floor(this.index)],
          this.route[(Math.floor(this.index) + 1) % this.route.length],
          this.index % 1,
        );
        body.position.set(point.x, m.radius * 1.28, point.z);
        if (!reduced) body.rotation.z -= dt;
      } else {
        body.position.lerpVectors(b.prev, b.current, alpha);
        body.quaternion.slerpQuaternions(b.lastRot, b.rot, alpha);
      }
      if (b.docked) {
        this.docks[i] = clamp(this.docks[i] + dt * 2.8);
        const p = m.nodes[b.goal];
        body.position.lerp(this.tmp.set(p.x, -0.005, p.z), this.docks[i]);
        this.flags[i].flag.visible = false;
      } else this.flags[i].flag.visible = b.goal !== m.goal || !sim.gate || sim.gateProgress > 0.95;
      shade.position.set(body.position.x + 0.002, 0.00035, body.position.z + 0.003);
      shade.visible = body.position.y > 0 && !b.docked;
      if (ring) {
        ring.position.set(body.position.x, 0.001, body.position.z);
        ring.visible = shade.visible;
      }
    }
    this.pads.forEach((mesh,j)=>{
      const pad=sim.fields[j];
      const lit=sim.fieldUntil>sim.clock||sim.balls.some(b=>b.field===pad.i || b.respawn===pad.i);
      mesh.material.color.set(lit?'#a7ffe3':rules[m.w][2]);
      mesh.scale.setScalar(reduced?1:1+Math.sin((m.w===2?sim.clock:time)*3)*.06);
    });
    this.dials.forEach(({rail,latch,pad,inlay},i)=>{
      const d=m.dials![i],active=sim.turning===i;
      rail.rotation.y=-d.angle;
      latch.position.y=-.04*d.lift;
      latch.visible=d.lift<.7;
      pad.material=d.open?this.paint.teal:this.paint.gold;
      pad.scale.setScalar(active&&!reduced?1+.13*Math.sin(d.elapsed*9):1);
      inlay.color.setHex(active?0xa1fff1:d.open?0x35cdb6:0xe9ad51);
      inlay.color.multiplyScalar(active||d.open?1:i===sim.stars.size?1:.64);
    });
    this.fixtures.update(time, reduced);
    this.fx.update(dt, reduced, this.marbles[0].body);
    this.stars.forEach((s, i) => {
      s.visible = this.home || !sim.stars.has(m.stars[i]);
      s.rotation.y = reduced ? 0 : 0.13 * Math.sin(time * 2 + i);
      s.position.y = reduced ? 0.012 : 0.012 + 0.002 * Math.sin(2.9 * time + i);
    });
  }
  dispose() {
    disposeTree(this.base);
    disposeTree(this.shadow);
    for (const t of this.local) t.dispose();
    for (const m of Object.values(this.paint)) m.dispose();
  }
}
