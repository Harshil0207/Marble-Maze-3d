import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';
import R from '@dimforge/rapier3d-compat';
import { generate, levelSeed, hintPath, bore } from '../src/maze/generate.ts';
import { floorMesh } from '../src/maze/floor.ts';
import { dist, clearance } from '../src/maze/math.ts';
import { Physics } from '../src/physics/World.ts';
import { Gravity } from '../src/physics/Gravity.ts';
import { Session } from '../src/game/session.ts';
import { career, empty, decode, reward, Store, buy, totals, progress, modeLevel, activeStreak, achievementInfo } from '../src/game/save.ts';
import { normalize, rotateAxes } from '../src/input/Input.ts';
await R.init();
const flat = { x: 0, z: 0 },
  right = { x: 1, z: 0 };
function simulation(n, run, hz = 120) {
  const m = generate(n),
    p = new Physics(m, hz),
    b = p.balls[0];
  const step = (count = 1, input = flat) => {
    for (let i = 0; i < count; i++) p.step(input);
  };
  const move = (i) => {
    b.place(m.nodes[i], m.radius);
    step(2);
  };
  try {
    run(m, p, b, step, move);
  } finally {
    p.dispose();
  }
}
test('500 distinct reproducible layouts with swept clearance for every graph edge', () => {
  const unique = new Set(),
    shapes = new Set(),
    methods = new Set();
  for (let i = 1; i <= 500; i++) {
    const m = generate(i),
      again = generate(i, levelSeed(i));
    assert.equal(m.seed, again.seed);
    const signature = JSON.stringify(m.walls);
    unique.add(signature);
    shapes.add(m.kind);
    methods.add(m.method);
    assert.equal(signature, JSON.stringify(again.walls));
    for (const key of ['stars', 'cuts', 'way', 'portals', 'switches']) assert.deepEqual(m[key], again[key]);
    assert.equal(new Set(m.stars).size, 3);
    assert.notEqual(m.start, m.goal);
    assert.ok(m.way.length >= 5);
    for (const j of [m.start, ...m.stars, m.checkpoint, m.key, ...m.switches].filter((j) => j >= 0)) {
      assert.ok(m.safe.at(m.nodes[j]) > m.radius);
      assert.ok(
        m.graph.route(m.start, j, [...m.holes, m.goal, ...m.portals]).length,
        'pickup unreachable in ' + i,
      );
    }
    if (m.extra) assert.ok(m.graph.route(...m.extra, m.holes).length);
    if (m.gate >= 0) assert.ok(m.key >= 0 || m.switches.length);
    for (const k of [m.key, ...m.switches].filter((k) => k >= 0))
      assert.ok(m.way.indexOf(k) < m.way.indexOf(m.gate));
    for (const e of new Set(m.graph.links.flat())) assert.ok(m.safe.passes(e.path, m.radius + 0.00039));
    assert.ok(m.cuts.every((id) => m.safe.at(m.nodes[id]) >= bore(m, id)));
    const line = m.graph.line(m.way);
    for (const id of m.holes)
      for (let k = 1; k < line.length; k++)
        assert.ok(clearance(m.nodes[id], line[k - 1], line[k]) > bore(m, id) + m.radius);
    const hints = hintPath(
      m,
      m.nodes[m.start],
      m.goal,
      [m.key, ...m.switches].filter((k) => k >= 0),
      [],
      [],
    );
    assert.ok(hints.length > 0 && hints.length <= 16);
    assert.ok(m.safe.passes(hints, m.radius - 0.001), 'hint clips wall in ' + i);
  }
  assert.equal(unique.size, 500);
  assert.equal(shapes.size, 7);
  assert.equal(methods.size, 5);
});
test('Every cut is open in the shared flat mesh; triangle area matches boundary minus voids', () => {
  const area = (points) =>
    Math.abs(
      points.reduce((s, p, i) => {
        const n = points[(i + 1) % points.length];
        return s + p.x * n.z - p.z * n.x;
      }, 0) / 2,
    );
  for (let i = 1; i <= 500; i++) {
    const m = generate(i),
      { vertices: v, indices: idx, loops } = floorMesh(m);
    const expected = area(m.outline) - loops.reduce((n, l) => n + area(l), 0);
    let actual = 0;
    for (let k = 0; k < idx.length; k += 3) {
      const a = idx[k] * 3,
        b = idx[k + 1] * 3,
        c = idx[k + 2] * 3;
      const ar = ((v[b + 2] - v[a + 2]) * (v[c] - v[a]) - (v[b] - v[a]) * (v[c + 2] - v[a + 2])) * 0.5;
      assert.ok(ar > -0.00000001);
      actual += ar;
    }
    assert.ok(Math.abs(actual - expected) < 1e-6, 'floor gap in ' + i);
  }
});
test('board-local gravity points downhill and remains at 9.81 m/s²; diagonal tilt is limited', () => {
  const g = new Gravity();
  for (let i = 0; i < 80; i++) g.update({ x: 1, z: 1 }, 1 / 60, 14);
  assert.ok(g.local.x > 0 && Math.abs(g.local.z - g.local.x) < 1e-6);
  assert.ok(Math.abs(g.local.length() - 9.81) < 1e-6);
  assert.ok(Math.abs(Math.acos(-g.local.y / 9.81) - (14 * Math.PI) / 180) < 1e-5);
  assert.ok(Math.abs(Math.hypot(...Object.values(normalize(1, 1))) - 1) < 1e-6);
  assert.ok(Math.abs(rotateAxes(1, 0, 90).z + 1) < 1e-6);
  for (let i = 0; i < 100; i++) g.update(flat, 1 / 60);
  assert.ok(Math.abs(g.local.x) < 1e-5);
});
for (const hz of [60, 120]) {
  test('rolling sphere, damping, CCD and rim containment at ' + hz + ' Hz', () =>
    simulation(
      1,
      (m, p, b, step) => {
        const start = m.nodes[m.start];
        assert.ok(b.body.isCcdEnabled());
        assert.ok(Math.abs(b.body.mass() - 0.055) < 1e-5);
        step(hz / 2, right);
        assert.ok(b.current.x > start.x + 0.01 && b.grounded);
        assert.ok(Math.abs(b.rot.w) < 0.999);
        step(hz * 2);
        assert.ok(b.speed < 0.004);
        step(hz * 3, { x: 0, z: 1 });
        assert.ok(Math.hypot(b.current.x, b.current.z) < 0.289 - m.radius);
        assert.equal(p.falls, 0);
      },
      hz,
    ),
  );
  test('one pickup, checkpoint, real hole, penalty and return at ' + hz + ' Hz', () =>
    simulation(
      51,
      (m, p, b, step, move) => {
        move(m.stars[0]);
        step(12);
        assert.equal(p.events.filter((e) => e.type === 'star').length, 1);
        move(m.checkpoint);
        assert.equal(b.respawn, m.checkpoint);
        move(m.holes[0]);
        step(hz * 0.15);
        assert.ok(b.down > 0 && b.current.y < 0);
        step(hz * 0.7);
        assert.equal(p.falls, 1);
        assert.ok(dist(b.current, m.nodes[m.checkpoint]) < 0.003);
        assert.equal(p.events.filter((e) => e.type === 'spawn').length, 1);
      },
      hz,
    ),
  );
}
test('timed arm has a fully clear crossing window, switch opens physical shutter', () => {
  simulation(152, (m, p, b, step, move) => {
    assert.ok(p.locked);
    move(m.switches[0]);
    assert.ok(p.locked);
    move(m.key);
    step(60);
    assert.ok(!p.locked && p.gate.translation().y < -0.02);
    move(m.goal);
    step(2);
    assert.equal(p.events.filter((e) => e.type === 'finish').length, 1);
  });
  simulation(252, (m, p, b, step, move) => {
    move(m.key);
    assert.ok(p.locked);
    move(m.switches[0]);
    step(304);
    assert.ok(!p.locked && p.hasKey);
    assert.ok(p.rotorDepth > 0.96);
  });
});
test('portals are paired and guarded against immediate bounce back', () =>
  simulation(351, (m, p, b, step, move) => {
    move(m.portals[0]);
    step(12);
    assert.ok(dist(b.current, m.nodes[m.portals[1]]) < 0.004);
    assert.equal(p.events.filter((e) => e.type === 'portal').length, 1);
  }));
test('a collapsed bridge restores after falling', () =>
  simulation(301, (m, p, b, step, move) => {
    move(m.bridge);
    step(260);
    assert.equal(p.falls, 1);
    assert.ok(p.bridgeDepth === 0);
  }));
test('both balls must dock; game freezes on final callback', () =>
  simulation(409, (m, p, b, step, move) => {
    move(m.key);
    assert.ok(p.locked);
    move(m.switches[0]);
    step(60);
    move(m.goal);
    assert.ok(b.docked && !p.won);
    p.balls[1].place(m.nodes[m.extra[1]], m.radius);
    step(4);
    assert.ok(p.won);
    assert.equal(p.events.filter((e) => e.type === 'finish').length, 1);
  }));
test('clock begins on meaningful input, applies exact penalty, and does not update after game over', () => {
  const game = new Session(10, 'time', 120);
  try {
    const f = () => {};
    game.update(5, flat, 14, f);
    assert.equal(game.elapsed, 0);
    game.update(0.02, right, 14, f);
    assert.equal(game.elapsed, 0.02);
    game.physics.falls++;
    assert.equal(game.time, 3.02);
    game.update(999, flat, 14, f);
    assert.ok(game.failed);
    const t = game.elapsed;
    game.update(3, right, 14, f);
    assert.equal(game.elapsed, t);
  } finally {
    game.physics.dispose();
  }
});
test('classic rewards, achievements, purchases, and replay protection', () => {
  const s = empty(),
    score = { stars: 3, falls: 0, time: 10, remaining: 10 };
  const grant = (v = score) => reward(s, 'classic', 1, levelSeed(1), v, 100, 20, false, 1);
  assert.equal(grant().coins, 60);
  assert.equal(grant().coins, 0);
  assert.equal(grant({ ...score, time: 9, stars: 0, falls: 3 }).coins, 10);
  assert.equal(s.unlocked, 2);
  assert.equal(totals(s).stars, 3);
  assert.equal(totals(s).clean, 1);
  assert.ok(s.achievements.includes(0));
  assert.ok(!buy(s, 'skin', 1));
  reward(s, 'daily', 12, 9, score, 101, 14, false, 1);
  assert.equal(s.coins, 170);
  assert.ok(buy(s, 'skin', 1));
  assert.ok(buy(s, 'skin', 1));
  assert.equal(s.coins, 95);
  for (let day = 101; day <= 107; day++) reward(s, 'daily', 12, 9, score, day, 14, false, 1);
  assert.equal(s.streak, 7);
  assert.equal(s.coins, 695);
  assert.ok(s.achievements.includes(7));
  assert.deepEqual(decode(JSON.stringify(s)), s);
});
test('migration, malformed values, inaccessible storage and future version preservation', () => {
  assert.throws(() => decode('not JSON'));
  assert.throws(() => decode('{"version":99}'));
  assert.equal(decode('{"version":0,"highestLevel":42}').unlocked, 42);
  const d = decode(
    '{"version":1,"coins":-5,"records":{"classic:4":{"time":"x"}},"selected":{"skin":9},"settings":{"motion":100}}',
  );
  assert.equal(d.coins, 0);
  assert.equal(d.selected.skin, 0);
  assert.equal(d.settings.motion, 2);
  assert.deepEqual(d.records, {});
  const store = new Store({
    getItem() {
      throw Error('blocked');
    },
    setItem() {
      assert.fail();
    },
  });
  assert.ok(store.volatile);
  assert.equal(store.write(), false);
  const newer = new Store({
    getItem() {
      return '{"version":2}';
    },
    setItem() {
      assert.fail();
    },
  });
  assert.ok(newer.protectedSave);
  assert.equal(newer.write(), false);
});
test('daily reproducibility and distinct endless sequencing', () => {
  const a = new Session(1, 'daily', 60, 1, undefined, undefined, 20500);
  const b = new Session(37, 'daily', 120, 1, undefined, undefined, 20500);
  try {
    assert.equal(a.level, b.level);
    assert.equal(a.seed, b.seed);
    assert.deepEqual(a.physics.maze.walls, b.physics.maze.walls);
  } finally {
    a.physics.dispose();
    b.physics.dispose();
  }
});

test('bundled level catalog agrees with seed, shape and generator version', () => {
  const index = JSON.parse(fs.readFileSync('public/levels.json', 'utf8'));
  assert.equal(index.length, 500);
  for (const row of index) {
    const m = generate(row.level);
    assert.equal(row.seed, m.seed);
    assert.equal(row.attempt, m.attempt);
    assert.equal(row.version, m.version);
    assert.equal(row.target, m.target);
  }
});
test('Time Attack records the most seconds left even when a slower run earns more stars', () => {
  const s = empty(),
    grant = (time, remaining, stars) =>
      reward(s, 'time', 1, 1, { stars, falls: 0, time, remaining }, 1, 30, false, 1);
  grant(14, 16, 0);
  assert.ok(grant(18, 27, 3).record);
  assert.equal(s.records['time:1'].time, 14);
  assert.equal(s.records['time:1'].remaining, 27);
  assert.equal(s.unlocked, 1);
});
test('fixed-step accumulation gives the same motion at 30, 60 and 120 display updates', () => {
  const run = (hz) => {
    const g = new Session(1, 'classic', 120);
    for (let i = 0; i < hz; i++) g.update(1 / hz, right, 14, () => {});
    const result = g.physics.balls[0].current.clone();
    g.physics.dispose();
    return result;
  };
  const reference = run(120);
  for (const hz of [30, 60]) assert.ok(reference.distanceTo(run(hz)) < 1e-5);
});
test('all achievement thresholds are attainable without duplicate unlocks', () => {
  const s = empty(),
    score = { stars: 3, time: 8, falls: 0, remaining: 25 };
  for (let i = 1; i <= 500; i++) reward(s, 'classic', i, levelSeed(i), score, 100, 20, i === 409, 1);
  for (let i = 1; i <= 7; i++) reward(s, 'daily', 10, 123, score, 100 + i, 20, false, 1);
  assert.deepEqual(
    [...s.achievements].sort((a, b) => a - b),
    [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
  );
  assert.equal(s.unlocked, 500);
  assert.equal(totals(s).stars, 1500);
});

test('steampunk disks travel laterally and galaxy platforms float inside the rolling tolerance', () => {
  simulation(251, (m, p, b, step) => {
    const start = p.bridge.translation();
    step(44);
    const end = p.bridge.translation();
    assert.ok(Math.abs(end.x - start.x) > 0.003);
  });
  simulation(401, (m, p, b, step) => {
    let low = 1,
      high = -1;
    for (let frame = 0; frame < 300; frame++) {
      step();
      const y = p.bridge.translation().y + 0.003;
      low = Math.min(low, y);
      high = Math.max(high, y);
    }
    assert.ok(low < -0.001 && high > 0.001 && Math.max(-low, high) < 0.0012);
  });
});
test('layout migration retains unlocks and rewards but starts a fresh clock', () => {
  const a = empty();
  a.coins = 400;
  a.unlocked = 146;
  buy(a, 'skin', 1);
  a.records['classic:1'] = { version: 1, stars: 3, falls: 0, time: 4, remaining: 0, seed: 7950 };
  const b = decode(JSON.stringify(a));
  assert.equal(b.legacyTimes['classic:1'], 4);
  assert.equal(b.selected.skin, 1);
  assert.equal(b.unlocked, 146);
  const grant = reward(
    b,
    'classic',
    1,
    levelSeed(1),
    { time: 65, stars: 3, falls: 0, remaining: 0 },
    1,
    90,
    false,
    1,
  );
  assert.equal(grant.coins, 0);
  assert.equal(b.coins, a.coins);
  assert.equal(grant.best.time, 65);
  assert.equal(decode(JSON.stringify(b)).legacyTimes['classic:1'], 4);
});

for (const hz of [60, 120]) {
  test('Three lives count individual holes and retain stars through respawns at ' + hz, () => {
    for (const mode of ['classic','hardcore','perfect','endless','time','zen','expert','local','daily'])
    for (const level of [3, 51, 201, 401, 500]) {
      const g = new Session(level, mode, hz, Math.ceil(level/4), undefined, levelSeed(level));
      const p = g.physics, m = p.maze, b = p.balls[0];
      try {
        g.started = true;
        const events = [];
        const tick = (frames) => {
          for (let i = 0; i < frames; i++) g.update(1 / hz, flat, 14, e => events.push(e.type));
        };
        b.place(m.nodes[m.stars[0]], m.radius);
        tick(5);
        assert.equal(p.stars.size, 1);
        for (let loss = 1; loss <= 3; loss++) {
          b.place(m.nodes[m.holes[0]], m.radius);
          tick(hz);
          assert.equal(g.lives, 3 - loss);
          assert.equal(events.filter(e => e === 'fall').length, loss);
          assert.equal(events.filter(e => e === 'spawn').length, Math.min(2, loss));
          assert.equal(p.stars.size, 1);
          assert.equal(g.restartNeeded, loss === 3);
        }
      } finally { p.dispose(); }
    }
  });
}

test('All medals, thresholds, mode separation and legacy save migration', () => {
  const s=empty(), score={stars:3,falls:0,time:8,remaining:12};
  const grant=(mode,n,day=20000,duel=false)=>reward(s,mode,n,levelSeed(n),score,day,10,n===409,n,duel);
  grant('local',1);
  assert.equal(s.duels,0);
  grant('local',1,20000,true);
  for(const [mode,count] of Object.entries({zen:10,time:5,hardcore:5,expert:5,perfect:1,endless:5})){
    for(let n=1;n<=count;n++)grant(mode,n);
    if(mode!=='endless')assert.equal(modeLevel(s,mode),count+1);
  }
  assert.equal(s.unlocked,1);
  assert.equal(s.coins,0);
  for(let i=0;i<30;i++)grant('daily',1,20000+i);
  assert.equal(s.coins,3000);
  for(let n=1;n<=500;n++)grant('classic',n);
  assert.equal(s.achievements.length,achievementInfo.length);
  assert.equal(new Set(s.achievements).size,19);
  assert.ok(progress(s).every(p=>p.goal===p.value));
  assert.deepEqual(grant('classic',1).fresh,[]);
  assert.deepEqual(decode(JSON.stringify(s)),s);
  const legacy=decode(JSON.stringify({...s,achievements:[0,3,8,8,99],duels:undefined,bestStreak:undefined}));
  assert.equal(legacy.bestStreak,30);
  assert.ok(legacy.achievements.includes(11)&&!legacy.achievements.includes(18));
});
test('Daily replay improves records without reward or streak duplication, including late wins',()=>{
  let s=empty();
  const win=(day,time=28)=>reward(s,'daily',8,day*137,{stars:2,falls:1,time,remaining:10},day,40,false,1);
  assert.equal(win(100).coins,100);
  s=decode(JSON.stringify(s));
  assert.equal(win(100,19).coins,0);
  assert.equal(s.records['daily:100'].time,19);
  assert.equal(activeStreak(s,102),0);
  win(102);win(101);
  assert.equal(s.lastDate,102);assert.equal(s.streak,3);
  assert.equal(win(101).coins,0);assert.equal(s.coins,300);
  win(105);assert.equal(s.streak,1);assert.equal(s.bestStreak,3);
  assert.equal(s.unlocked,1);assert.equal(totals(s).wins,0);
});

test('Star Vault latches and lowers only after three stars, keeps original devices',()=>{
  for(const hz of [60,120]){
    const s=new Session(1,'classic',hz,1,undefined,undefined,20500,true),p=s.physics,m=p.maze;
    assert.equal(p.locked,true);
    for(const id of m.stars){
      assert.ok(p.needed.includes(id));
      p.balls[0].place(m.nodes[id],m.radius);
      for(let i=0;i<hz/2;i++)p.step(flat);
      assert.equal(p.locked,p.stars.size<3);
    }
    assert.equal(p.gateProgress,1);
    assert.equal(p.events.filter(e=>e.type==='gate').length,1);
    p.dispose();
    const other=new Session(1,'daily',hz,1,undefined,undefined,20500,true);
    assert.equal(other.physics.vault,false);other.physics.dispose();
  }
  for(let n=1;n<501;n+=50){
    const m=generate(n),p=new Physics(m,120,true);
    assert.deepEqual(p.needed,[...m.stars,...(m.key>=0?[m.key]:[]),...m.switches]);
    p.dispose();
  }
});
test('Vault economy, replay cap, XP milestone and save round trip',()=>{
 const s=empty(),score={stars:3,time:12,remaining:0,falls:0};
 assert.equal(buy(s,'trail',4),false);
 const award=n=>reward(s,'classic',n,levelSeed(n),score,20817,20,false,1,false,true);
 for(let n=1;n<=500;n+=50){
   const first=award(n);
   assert.ok(first.bonus.includes('Star Vault +'+(40+(n-1)/10)));
   const repeat=award(n);assert.equal(repeat.coins,0);assert.equal(repeat.xp,0);
 }
 const before=s.coins;
 assert.equal(buy(s,'trail',4),true);assert.equal(s.coins,before);
 assert.equal(buy(s,'trail',3),true);assert.equal(s.coins,before-240);
 const r=s.records['classic:1'];
 s.ghosts.push({level:1,version:r.version,seed:r.seed,path:'abcd'},{level:1,version:r.version,seed:r.seed,path:'<bad'});
 const d=decode(JSON.stringify(s));assert.equal(d.ghosts.length,1);
 assert.deepEqual(d.vaults,s.vaults);assert.equal(d.selected.trail,3);
 assert.deepEqual(career(d),career(s));
});
test('Ghost playback is visual only and does not advance without input',()=>{
 const a=new Session(1,'classic',120),b=new Session(1,'classic',120);
 b.replay='iiii'.repeat(30); b.update(.05,flat,14,()=>{});
 assert.equal(b.physics.ghost,undefined);
 for(let i=0;i<60;i++)for(const g of [a,b])g.update(1/120,right,14,()=>{});
 assert.ok(b.physics.ghost);assert.deepEqual(a.physics.balls[0].current,b.physics.balls[0].current);
 assert.equal(a.recording,b.recording);a.physics.dispose();b.physics.dispose();
});test('exclusive marbles require earned medals, survive reload and preserve existing purchases',()=>{
 const s=empty();s.coins=350;
 assert.ok(buy(s,'skin',8));assert.equal(s.coins,90);
 for(const id of [11,12])assert.ok(!buy(s,'skin',id));
 for(let n=1;n<=10;n++)reward(s,'classic',n,levelSeed(n),{stars:3,time:35,falls:0,remaining:0},12,20,false,1);
 const balance=s.coins;
 for(const id of [11,12])assert.ok(buy(s,'skin',id));
 assert.equal(balance,s.coins);
 const copy=decode(JSON.stringify(s));
 assert.equal(copy.selected.skin,12);
 assert.ok(copy.owned.includes('skin8')&&copy.owned.includes('skin11'));
 assert.ok(buy(copy,'skin',0));assert.equal(copy.coins,balance);
});

import {advance,collect,recordWin,monday,goals,calendar} from '../src/game/missions.ts';
test('Monday calendar, seven successive days, weekly cosmetic replay and rollback',()=>{
 let s=empty();
 assert.equal(monday(20819),20815);
 assert.ok(!buy(s,'skin',13)&&!buy(s,'trail',6));
 for(let day=20815;day<20829;day++){
   const week=Math.floor((day-20815)/7);
   advance(s.missions,day);
   if(day===monday(day))assert.deepEqual([s.missions.weekly,s.missions.chests,s.missions.calendar],[0,0,0]);
   assert.ok(!collect(s,day,3));
   const result={stars:3,falls:0,time:15,remaining:0};
   recordWin(s.missions,day,'local',result);
   assert.deepEqual(s.missions.counts,[0,0,0]);
   for(const mode of ['classic','zen'])recordWin(s.missions,day,mode,result);
   assert.deepEqual(s.missions.counts,goals(day).map(t=>t.goal));
   for(const i of [0,1,2,3]){
     assert.ok(collect(s,day,i));assert.ok(!collect(s,day,i));
     s=decode(JSON.stringify(s));
   }
   for(const i of [4,5])if(day-monday(day)===i-4){
     assert.ok(collect(s,day,i));assert.ok(!collect(s,day,i))
   }
   const before=JSON.stringify(s);
   advance(s.missions,day-1);recordWin(s.missions,day-1,'zen',result);collect(s,day-1,0);
   assert.equal(JSON.stringify(s),before);
   if(day-monday(day)===6){
     assert.equal(s.missions.calendar,127);
     assert.equal(s.missions.xp,(week+1)*(95*7+225));
     assert.equal(s.coins,(week+1)*(45*7+calendar.reduce((a,b)=>a+b)+180))
   }
 }
 for(const item of ['skin13','trail6'])assert.equal(s.owned.filter(x=>x===item).length,1);
 assert.ok(buy(s,'skin',13)&&buy(s,'trail',6));
 assert.deepEqual(decode(JSON.stringify(s)).selected,s.selected);
});

import {FrameBudget} from '../src/game/FrameBudget.ts';
test('adaptive quality filters stalls, steps down and recovers within preference',()=>{
 const b=new FrameBudget()
 let q=2
 const tick=(n,dt,max=2)=>{for(let i=0;i<n;i++)q=b.sample(dt,q,max)}
 tick(40,.5); tick(120,1/60);assert.equal(q,2)
 b.reset();tick(51,.04);assert.equal(q,1)
 tick(51,.04);assert.equal(q,0)
 tick(200,1/60);assert.equal(q,0)
 tick(2000,1/60,1);assert.equal(q,1)
})
