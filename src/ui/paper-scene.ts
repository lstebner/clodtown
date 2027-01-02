/** The papercraft town on screen. Reads the game's state and draws it. Commands and selection are handled in Paper.tsx. */
import * as T from 'three';
import { offSeason, byWater, landRects, islandOf, landsSouth, districtLand,
  BIKE_FROM, HALVES, partsOf, activeGoals, guideNow, powerShare, defOf, cargoOf, fairOn, STRUCTURES, WORLD, along, cell, cellPos, comboOf, crews, districtAt, hasAvenue, hasStreet, inMap, index, isBuilt, isDeveloped, seaward, lakeActivity, minuteOf, roadOpen, rainbowNow, seasonAt, statusOf, sunOf, townBounds, wildAt, type Landform,
  clamp, lineOf, linePath, loopPath, linesAt, type Car, type Stop, type Coat, type GameState, type Person, type Point, type Structure, type Trip, type Vehicle, type Weather,
type Scene } from '../sim';
import { isPaused, ui } from './store';
import { ARC, arrowsAlong, dashesAlong, LINE_COLOURS, flamesOf, GOOD_COLOR, PAINT, SHIRTS, shirtNo, goalShout, hasPier, isLit, boatTrip, boatsAt, cargoShips, lineSpot, offshore, nightAmount, roadLabels, type RoadLabel } from './theme';
import { NOTABLE_IDS } from './notables';
import { STAR_ROW, LAMP, MARK, Model, PAPER as C, dice, makeMaterials, uniforms, type Folded, type Materials } from './paper-kit';
import { craterOf, foldLake, foldMountain, foldVolcano, foldDrift, foldDune } from './paper-land';
import { SEA, foldBoat, foldBridge, foldCoast, foldFerry, foldFreighter, foldLanding, foldPier, foldShip, foldWaves } from './paper-sea';
import { PITCH, SIZE, TILT, POSES, nextPose } from './paper-size';
import { pride } from './vessels';
import { KART, OPEN_AIR, POST, RALLY, rallyHill, SLOPE, SPRINGS, TURBINES, foldBlimp, foldBulb, foldCar, foldDish, foldPost, foldStop, foldField, foldRotor, foldSite, foldStructure, foldVehicle, rowsOf } from './paper-models';

const FOV = 26, HALF_TAN = Math.tan((FOV * Math.PI) / 360);
const GRASS = { spring: '#a9cf78', summer: '#b3cc72', autumn: '#cdb873', winter: '#d5dfd2' }, WILD = { spring: '#94bf74', summer: '#9aba6b', autumn: '#c6a565', winter: '#cad7cf' }, DEEP = { spring: '#7aa963', summer: '#80a45b', autumn: '#ad8b50', winter: '#b7c7bf' };
/** The ground where nothing has been built. Round a volcano it is mostly ash, whatever the time of year. */
const floorOf = (s: GameState, open: boolean) => { const c = (open ? WILD : DEEP)[seasonAt(s)]; const q = { volcanic: ['#77717c', 0.5], northern: ['#6d8f86', 0.4], desert: ['#edcf95', 0.86] } as Record<string, [string, number] | undefined>, tint = q[islandOf(s).climate]; return tint ? `#${new T.Color(c).lerp(new T.Color(tint[0]), tint[1] + (open ? 0 : 0.1)).getHexString()}` : c; };
/** Trees on each block of forest, before and after the town gets the rights to it. */
const TREES = { wild: 11, ours: 8 };
const SEASONS = ['spring', 'summer', 'autumn', 'winter'] as const;
const LIGHTS = {
  day: { back: '#2f7f78', sun: '#fff1d0', power: 3.1, sky: '#b9d2ff', ground: '#9a92ae', fill: 1.75 },
  dusk: { back: '#2b5f6b', sun: '#ffab6b', power: 2.6, sky: '#b3a3e0', ground: '#85709c', fill: 1.4 },
  night: { back: '#10304a', sun: '#8fa8ff', power: 0.75, sky: '#6474c8', ground: '#30336b', fill: 1.05 },
};
/** How much sun gets through, by weather. */
const SUNLIGHT: Record<Weather, number> = { clear: 1, cloudy: 0.62, fog: 0.66, rain: 0.42, storm: 0.26, snow: 0.6 };
/** Picture quality, best first. It steps down by itself if the device can't keep up. */
const QUALITY = [{ ratio: 2, shadow: 2048, every: 1 }, { ratio: 1.5, shadow: 2048, every: 1 }, { ratio: 1, shadow: 1024, every: 2 }, { ratio: 0.75, shadow: 1024, every: 4 }];
/** How often the town moves on an ordinary screen. What `QUALITY` counts in refreshes is worked out from it. */
const RATE = Math.min(60, POSES);

type Dye = { wall?: string; trim?: string; burnt?: boolean };
/** The colours a structure was given, and a name for them. Empty if it has the ones it came with. */
const dyeOf = (coat?: Coat): Dye => ({ wall: coat?.wall && PAINT[coat.wall], trim: coat?.trim && PAINT[coat.trim] });
const coatKey = (coat?: Coat) => (coat ? `~${coat.wall ?? ''}~${coat.trim ?? ''}` : '');
interface Entry { x: Structure; key: string; /** The folded model it uses. */ model: string; group: T.Group; body: T.Mesh | null; top: number; box: T.Box3; /** 0 folded flat to 1 standing. */ up: number; speed: number; site: boolean; /** How far its boats have got. */ trip?: number; flames: T.Mesh[]; /** Smoke and embers, each rising from a point on the building. */ fx: { mesh: T.Mesh; x: number; y: number; z: number; smoke: boolean }[]; glow?: T.Mesh; /** Over the roof while somebody inside is working on an idea. */ bulb?: T.Mesh }
interface Mover { x: number; z: number; turn: number; seen: number; seenAt?: number; mesh?: T.Mesh; key?: string; /** How far a cut-out is turned to the camera. It is 1, except while it turns over. */ flip?: number }
const KART_PAINT = [C.red, C.yellow, C.teal, C.blue, C.orange];
/** Alike buildings differ a little. A fairground changes with whatever fair is on. */
const variantOf = (s: GameState, x: Structure) => (x.def === 'mine' ? Math.max(0, defOf(x).digs!.findIndex((q) => q.good === x.dig)) : x.def === 'skilodge' ? +offSeason(s, x) : x.def === 'wind' ? 3 : x.def !== 'fairground' ? x.id % 3 : fairOn(s.time) ? 1 + SEASONS.indexOf(seasonAt(s)) : 0);
export type Hit = { kind: 'person' | 'structure'; id: number } | { kind: 'lot'; c: number; r: number } | { kind: 'district'; id: string } | { kind: 'corner'; x: number; y: number } | { kind: 'blimp' } | null;

/** A porthole: where its picture goes, and what it is pointed at. `high` and `wide` are in the same units as the town. */
export interface Lens { ink: CanvasRenderingContext2D; aim: () => { x: number; z: number; high: number; wide: number } | null }
/** Seconds before the blimp is first seen, between one visit and the next, and to cross the screen. How high it flies, in the town's units. */
const BLIMP = { first: 45, rest: 200, cross: 34, high: 15 };
/** How tall a hot air balloon is. */
const BALLOON = 6.5;
/** How many pieces a rainbow is drawn in. */
const ARC_STEPS = 72;
/** How much wider the second rainbow is. */
const SECOND = 1.28;
export class PaperScene {
  readonly view = { x: 0, z: 0, unit: 100, tilt: TILT.start, turn: 0.12 };
  /** Where the camera is gliding to, if anywhere. */
  goal: { x?: number; z?: number; unit?: number; turn?: number; tilt?: number; /** How quickly it gets there. */ pace?: number } | null = null;
  width = 1; height = 1;
  /** Everyone out on the street in the last frame, for finding who was clicked. */
  walkers: { id: number; x: number; y: number; z: number }[] = [];
  private renderer: T.WebGLRenderer; private scene = new T.Scene(); private camera = new T.PerspectiveCamera(FOV, 1, 1, 1000);
  private sun = new T.DirectionalLight(); private sky = new T.HemisphereLight(); private m: Materials;
  private town = new T.Group(); private land = new T.Group(); private landKey = ''; private owned = ''; private felled: { mesh: T.Mesh; up: number }[] = []; private districts = new Map<string, { key: string; group: T.Group; /** Mountains, which fold down like buildings. */ hills: T.Mesh | null }>(); private wild: Landform[] = []; private entries = new Map<number, Entry>();
  private movers = new Map<string, Mover>(); private folded = new Map<string, Folded>(); private pictures = new Map<string, string>();
  private people: T.InstancedMesh; private bikes: T.InstancedMesh; private extras = new T.Group(); private frames: Record<'on' | 'spot' | 'hover', T.Mesh>; private ring: T.Mesh;
  private fog = new T.Fog('#dfe7ea', 1e5, 2e5); private foggy = 0; private wisps: T.Mesh[] = []; private bow: { group: T.Group; arcs: T.Mesh<T.BufferGeometry, T.MeshBasicMaterial>[]; grown: number; faded: number } | null = null;
  private weather: T.Mesh<T.InstancedBufferGeometry, T.ShaderMaterial>; private backdrop: { group: T.Group; sun: T.Mesh; moon: T.Mesh; clouds: T.Mesh[] } | null = null;
  private game: unknown; private townKey = ''; private frameNo = 0; private last = performance.now(); private posed = 0; private due = 0; private shot = ''; private drew: 'pose' | 'move' | null = null; private busyUntil = 0; private low = 1; private snow = 0;
  private stops = new T.Group(); private stopsKey = ''; private lines = new T.Group(); private linesKey = ''; private dots: T.Object3D[] = [];
  private blimp: { group: T.Group; ink: CanvasRenderingContext2D; map: T.CanvasTexture; flag: T.Mesh } | null = null; private flight: { from: T.Vector3; way: T.Vector3; far: number; gone: number; rush: number } | null = null; private rest = BLIMP.first;
  private quality = 0; private slow = 0; private lampMap: T.DataTexture; hover: Hit = null;
  /** Set to stop the picture quality from changing by itself. */
  fixed = false;

  constructor(readonly canvas: HTMLCanvasElement) {
    this.renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'default' });
    this.renderer.shadowMap.enabled = true; this.renderer.shadowMap.type = T.PCFShadowMap; this.renderer.shadowMap.autoUpdate = false;
    this.m = makeMaterials(SHIRTS, Object.fromEntries(Object.entries(HALVES).map(([k, q]) => [k, q.twist.toUpperCase()])));
    this.lampMap = new T.DataTexture(new Uint8Array((WORLD.cols + 2) * (WORLD.rows + 2) * 4), WORLD.cols + 2, WORLD.rows + 2);
    uniforms.uLamps.value = this.lampMap; uniforms.uLampArea.value.set(WORLD.c0 - 1, WORLD.r0 - 1, WORLD.cols + 2, WORLD.rows + 2);
    this.sun.castShadow = true; this.sun.shadow.bias = -0.0008; this.sun.shadow.normalBias = 0.06; this.sun.shadow.radius = 4;
    this.scene.add(this.sun, this.sun.target, this.sky, this.town, this.land, this.extras, this.stops, this.lines);
    this.people = this.crowd('people'); this.bikes = this.crowd('bikes');
    const frame = (c: string, o: number) => {
      const f = new Model(this.m.sheet), n = 7.9; f.box(0, 0.16, n / 2, n + 0.4, 0.1, 0.4, c).box(0, 0.16, -n / 2, n + 0.4, 0.1, 0.4, c).box(n / 2, 0.16, 0, 0.4, 0.1, n, c).box(-n / 2, 0.16, 0, 0.4, 0.1, n, c);
      const mesh = new T.Mesh(f.done().card!, new T.MeshBasicMaterial({ color: c, transparent: o < 1, opacity: o })); mesh.visible = false; this.scene.add(mesh); return mesh;
    };
    this.frames = { on: frame('#ffffff', 1), spot: frame('#ffc629', 1), hover: frame('#ffffff', 0.45) };
    this.ring = new T.Mesh(new T.RingGeometry(0.75, 1.05, 28).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: '#ffc629' })); this.ring.visible = false; this.scene.add(this.ring);
    this.weather = this.makeWeather(); this.scene.add(this.weather);
    // Always there, only too far off to see, because adding it later would mean building every material again.
    this.scene.fog = this.fog;
    // Phones may drop the picture while the game is in the background. three.js rebuilds it, and it then needs drawing again.
    canvas.addEventListener('webglcontextrestored', () => { this.renderer.shadowMap.needsUpdate = true; this.wake(1000); });
    this.makeTable(); this.setQuality(0);
  }

  // ---- things made once
  private crowd(kind: 'people' | 'bikes') {
    const cells = this.m.sheet, q = kind === 'people' ? cells.people.first : cells.cells.bike, h = kind === 'people' ? 1.75 : 0.95, w = h * q.ratio, g = new T.PlaneGeometry(w, h).translate(0, h / 2, kind === 'people' ? 0 : 0.06), n = 700;
    const uv = g.attributes.uv, normal = g.attributes.normal;
    for (let i = 0; i < uv.count; i++) { uv.setXY(i, q.u + uv.getX(i) * q.w, q.v + uv.getY(i) * q.h); normal.setXYZ(i, -0.12, 0.6, 0.79); }
    g.setAttribute('stride', new T.InstancedBufferAttribute(new Float32Array(n * 2), 2).setUsage(T.DynamicDrawUsage));
    const mesh = new T.InstancedMesh(g, this.m.people, n);
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage); mesh.castShadow = true; mesh.frustumCulled = false; mesh.count = 0;
    this.scene.add(mesh);
    return mesh;
  }
  private makeTable() {
    const canvas = document.createElement('canvas'); canvas.width = canvas.height = 512;
    const g = canvas.getContext('2d')!; g.fillStyle = '#ffffff'; g.fillRect(0, 0, 512, 512); g.strokeStyle = 'rgba(255,255,255,1)';
    g.fillStyle = '#2f7f78'; g.fillRect(0, 0, 512, 512);
    for (let i = 0; i <= 8; i++) { g.strokeStyle = 'rgba(220,245,225,.26)'; g.lineWidth = i % 4 ? 1.5 : 4; g.beginPath(); g.moveTo(i * 64, 0); g.lineTo(i * 64, 512); g.moveTo(0, i * 64); g.lineTo(512, i * 64); g.stroke(); }
    const map = new T.CanvasTexture(canvas); map.colorSpace = T.SRGBColorSpace; map.wrapS = map.wrapT = T.RepeatWrapping; map.repeat.set(80, 80); map.anisotropy = 8;
    const table = new T.Mesh(new T.PlaneGeometry(2000, 2000).rotateX(-Math.PI / 2), new T.MeshLambertMaterial({ map })); table.position.y = -1.35; table.receiveShadow = true;
    this.scene.add(table);
  }
  private makeWeather() {
    const g = new T.InstancedBufferGeometry(), n = 420, r = dice(9), seeds = new Float32Array(n * 3).map(() => r());
    g.setAttribute('position', new T.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0], 3));
    g.setAttribute('seed', new T.InstancedBufferAttribute(seeds, 3)); g.instanceCount = n;
    const m = new T.ShaderMaterial({
      transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { uTime: uniforms.uTime, uNight: uniforms.uNight, at: { value: new T.Vector3() }, size: { value: 60 }, snow: { value: 0 }, turn: { value: 0 } },
      vertexShader: /* glsl */`attribute vec3 seed; uniform float uTime, size, snow, turn; uniform vec3 at; varying float vShade;
        void main() { float high = size * .7, fall = mix(3.2, .22, snow) * high * .32 * (.8 + seed.x * .4); vec3 p;
          p.y = mod(seed.y * high - uTime * fall, high); p.x = at.x + mod(seed.x * size - at.x + uTime * mix(-3., 1., snow), size) - size * .5; p.z = at.z + mod(seed.z * size - at.z, size) - size * .5;
          p.x += snow * sin(uTime * .8 + seed.z * 40.) * .8; float k = size / 60.; vec2 q = position.xy * mix(vec2(.07, 1.5), vec2(.34, .34), snow) * k;
          float a = snow * (seed.x * 6. + uTime * (seed.y - .5) * 2.); q = mat2(cos(a), sin(a), -sin(a), cos(a)) * q;
          p += vec3(cos(turn) * q.x + (1. - snow) * q.y * .1, q.y, -sin(turn) * q.x); vShade = .8 + seed.z * .2; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`,
      fragmentShader: /* glsl */`uniform float snow, uNight; varying float vShade; void main() { gl_FragColor = vec4(mix(vec3(.72, .85, .97), vec3(1.), snow) * vShade * (1. - uNight * .45), mix(.75, .95, snow)); }`,
    });
    const mesh = new T.Mesh(g, m); mesh.frustumCulled = false; mesh.visible = false; mesh.renderOrder = 3;
    return mesh;
  }
  /** Long strips of mist that drift between the buildings, cut like the clouds are. */
  private makeWisps() {
    const q = new Model(this.m.sheet); q.cut('cloud', 0, 0, 0, 1);
    const g = q.done().cut!, m = new T.MeshBasicMaterial({ map: this.m.sheet.texture, transparent: true, opacity: 0, depthWrite: false, side: T.DoubleSide, fog: false });
    return Array.from({ length: 14 }, () => { const mesh = new T.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 2; this.scene.add(mesh); return mesh; });
  }
  /** Fog lies thicker the further off it is, and rolls in and out of the distance. */
  private drawFog(s: GameState, n: number, dt: number, r: number) {
    const want = s.weather === 'fog' ? 1 : 0;
    // A town that opens in fog starts out in it.
    this.foggy = this.fogFor === s ? this.foggy + (want - this.foggy) * Math.min(1, dt * 0.5) : want; this.fogFor = s;
    const k = this.foggy, d = this.camera.position.distanceTo(PaperScene.v1.set(this.view.x, 0, this.view.z)), on = k > 0.01;
    this.fog.near = on ? d * (0.72 + (1 - k) * 0.9) : 1e5; this.fog.far = on ? this.fog.near + d * 0.72 : 2e5; this.fog.color.set('#dde6ea').lerp(PaperScene.c1.set('#39456b'), n);
    if (on && !this.wisps.length) this.wisps = this.makeWisps();
    const t = uniforms.uTime.value, wide = r * 2.2;
    this.wisps.forEach((q, i) => {
      q.visible = on; if (!on) return;
      const a = (i * 0.618) % 1, b = (i * 0.381 + 0.2) % 1, big = (r / 42) * (4 + (i % 4)), x = (((a * wide + t * (0.7 + (i % 3) * 0.35) - this.view.x) % wide) + wide) % wide;
      q.position.set(this.view.x + x - wide / 2, 0.3 + (i % 3) * 0.9, this.view.z + (((b * wide - this.view.z) % wide) + wide) % wide - wide / 2);
      q.rotation.y = this.view.turn; q.scale.set(big * 1.5, big * 0.8, 1);
    });
    if (on) { const m = this.wisps[0].material as T.MeshBasicMaterial; m.opacity = 0.38 * k; m.color.set('#ffffff').lerp(PaperScene.c1.set('#6a779c'), n); }
  }
  private fogFor: unknown;
  /** Half a ring of card strips with a white border, drawn from left to right so that it can unroll. */
  private makeArc(outer: number, colours: string[], opacity: number) {
    const band = 0.024, rim = 0.009, rings: [number, number, string][] = [[outer, outer - rim, '#fffdf5'], ...colours.map((c, i): [number, number, string] => [outer - rim - i * band, outer - rim - (i + 1) * band, c]), [outer - rim - colours.length * band, outer - rim * 2 - colours.length * band, '#fffdf5']];
    const pos: number[] = [], col: number[] = [], c = new T.Color();
    for (let i = 0; i < ARC_STEPS; i++) for (const [a, b, paint] of rings) {
      const at = (k: number, q: number) => { const u = Math.PI * (1 - k / ARC_STEPS); return [Math.cos(u) * q, Math.sin(u) * q, 0]; }; c.set(paint);
      for (const p of [at(i, a), at(i, b), at(i + 1, a), at(i + 1, a), at(i, b), at(i + 1, b)]) { pos.push(...p); col.push(c.r, c.g, c.b); }
    }
    const g = new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(pos, 3)).setAttribute('color', new T.Float32BufferAttribute(col, 3));
    const mesh = new T.Mesh(g, new T.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0, side: T.DoubleSide, depthWrite: false, fog: false }));
    mesh.frustumCulled = false; mesh.renderOrder = 2; mesh.userData = { opacity, each: rings.length * 6 };
    return mesh;
  }
  /** Comes up wherever the player is looking, and then stays put in town. If they wander off until it is out of sight, it is waiting there too. */
  private drawRainbow(s: GameState, dt: number, r: number) {
    const q = rainbowNow(s);
    if (!q && !this.bow) return;
    this.bow ??= (() => { const group = new T.Group(), arcs = [this.makeArc(1, ARC, 0.68), this.makeArc(SECOND, [...ARC].reverse(), 0.36)]; group.add(...arcs); group.visible = false; this.scene.add(group); return { group, arcs, grown: 0, faded: 1 }; })();
    const b = this.bow, v = this.view, g = b.group;
    b.faded = q ? Math.max(0, b.faded - dt) : Math.min(1, b.faded + dt * 0.5); if (b.faded >= 1) { g.visible = false; b.grown = 0; return; }
    if (!g.visible || Math.hypot(g.position.x - v.x, g.position.z - v.z) > r * 2.2 + g.scale.x) {
      // Its top lands a little below the top of the screen, whatever the screen and the zoom.
      const px = PITCH / v.unit, all = q?.double ? SECOND : 1, big = Math.min(this.width * 0.4, (this.height * 0.5) / Math.cos(v.tilt)) / all, foot = this.height * 0.3 - big * all * Math.cos(v.tilt), back = (foot * px) / Math.sin(v.tilt);
      g.scale.setScalar(big * px); g.position.set(v.x - Math.sin(v.turn) * back, 0, v.z - Math.cos(v.turn) * back); b.grown = 0; g.visible = true;
    }
    b.grown = Math.min(1.4, b.grown + dt * 0.45); g.rotation.y = v.turn;
    b.arcs.forEach((m, i) => { m.visible = !i || !!q?.double || (!q && m.visible); const k = Math.max(0, Math.min(1, b.grown - i * 0.4)); m.geometry.setDrawRange(0, Math.round((1 - (1 - k) ** 2) * ARC_STEPS) * m.userData.each); m.material.opacity = m.userData.opacity * (1 - b.faded); });
  }
  private fold(key: string, make: (m: Model) => unknown, seed = 1, dye?: Dye): Folded {
    let f = this.folded.get(key);
    if (!f) { const m = new Model(this.m.sheet, dice(seed), dye); make(m); this.folded.set(key, (f = m.done())); }
    return f;
  }
  private mesh(g: T.BufferGeometry | null, m: T.Material, into: T.Object3D, shadow = true) {
    if (!g) return null;
    // Cut-outs are often two crossed cards, which would throw hard shadows on each other.
    const q = new T.Mesh(g, m); q.castShadow = shadow; q.receiveShadow = m !== this.m.cut && m !== this.m.cutLit; into.add(q);
    return q;
  }

  // ---- the ground, folded again only when land or buildings change
  /** Trees, rocks and fallen logs on a block nobody has developed. The same block always looks the same, and keeps clear of any road beside it. */
  private woods(m: Model, s: GameState, c: number, r: number, thick: number) {
    const roll = dice((c + 40) * 97 + (r + 40) * 31), keep = m.roll, { climate } = islandOf(s), hot = climate === 'tropical', ash = climate === 'volcanic', cold = climate === 'northern', dry = climate === 'desert';
    // What grows in sand keeps its distance. The wind fills in the rest.
    if (dry) { thick = 3; if (Math.sin(c * 12.9 + r * 78.2) > 0.25) foldDrift(m, c, r, roll, { w: hasAvenue(s, c, r), e: hasAvenue(s, c + 1, r), n: hasStreet(s, c, r), s: hasStreet(s, c, r + 1) }); }
    // Not much takes root in ash, apart from pines. There is rock to make up for it.
    if (ash) thick = Math.round(thick * 0.55);
    const road = { w: hasAvenue(s, c, r), e: hasAvenue(s, c + 1, r), n: hasStreet(s, c, r), s: hasStreet(s, c, r + 1) };
    for (let i = 0; i < thick + (ash ? 5 : 2); i++) {
      const u = roll() * PITCH, v = roll() * PITCH, k = roll(), size = roll(), near = 2.3, x = c * PITCH + u, z = r * PITCH + v;
      const turn = roll(), w = u < near, e = u > PITCH - near, n = v < near, f = v > PITCH - near;
      if ((w && road.w) || (e && road.e) || (n && road.n) || (f && road.s) || ((w || e) && (n || f) && roadOpen(s, c + +e, r + +f))) continue;
      // A tree hides the ground behind it, so the nearer it is to a road, the shorter it has to be. The camera looks north, so that matters most south of a street.
      const beside = (gap: number) => (gap - 1.1) / 0.62, below = (v - 1.1) / 1.1, high = Math.min(2.6 + size * 1.5,
        road.w ? beside(u) : 9, road.e ? beside(PITCH - u) : 9, road.n ? below : 9,
        roadOpen(s, c, r) ? Math.max(beside(u), below) : 9, roadOpen(s, c + 1, r) ? Math.max(beside(PITCH - u), below) : 9);
      // Leaving one tree out must not change the rest, so each uses only its own rolls.
      m.roll = () => turn;
      if (i >= thick) {
        // Rubble: a rock with a smaller one leaning on it, or a log.
        if (k < 0.65 || ash || dry) m.cyl(x, -0.12, z, 0.25 + size * 0.3, 0.5 + size * 0.45, 0.4 + size * 0.5, dry ? (size < 0.5 ? '#cfa274' : '#b98a5e') : ash ? (size < 0.5 ? '#7d7782' : '#6b6570') : size < 0.5 ? '#b5afa6' : '#a19c98', { seg: 5 }).cyl(x + 0.75, -0.12, z + 0.3, 0.14, 0.32, 0.3, dry ? '#dcb688' : ash ? '#8d8792' : '#c3bdb2', { seg: 5 });
        else m.cyl(x, 0.1, z, 0.22, 0.24, 1.7, C.wood, turn < 0.5 ? { rx: Math.PI / 2, seg: 7 } : { rz: Math.PI / 2, seg: 7 });
      } else if (dry) { if (k < 0.4 || high < 1.3) m.cut('scrub', x, -0.1, z, 0.55 + size * 0.35); else m.cactus(x, z, Math.min(high, 1.7 + size * 1.5), -0.1); }
      else if (k < 0.12 || high < 1.6) m.cut('bush', x, -0.1, z, 0.9);
      else if (hot) m.palm(x, z, high * 1.08, -0.1);
      else m.tree(x, z, high, k < (cold ? 0.86 : 0.5) || ash ? 'pine' : k < 0.93 ? 'tree' : 'tree2', -0.1);
    }
    m.roll = keep;
  }
  private groundOf(s: GameState, id: string) {
    const d = islandOf(s).districts.find((q) => q.id === id)!, m = new Model(this.m.sheet), grid = index(s).grid, open = s.districts.includes(id), season = seasonAt(s);
    const dry = islandOf(s).climate === 'desert', land = landRects(s, d).flatMap((q) => Array.from({ length: (q.c1 - q.c0) * (q.r1 - q.r0) }, (_, i) => ({ c: q.c0 + (i % (q.c1 - q.c0)), r: q.r0 + Math.floor(i / (q.c1 - q.c0)) })));
    for (const q of landRects(s, d)) m.box(((q.c0 + q.c1) / 2) * PITCH, -0.55, ((q.r0 + q.r1) / 2) * PITCH, (q.c1 - q.c0) * PITCH, 0.45, (q.r1 - q.r0) * PITCH, floorOf(s, open), { plain: true });
    for (const { c, r } of land) {
      const x = (c + 0.5) * PITCH, z = (r + 0.5) * PITCH;
      if (isDeveloped(s, c, r)) {
        m.box(x, -0.2, z, 7.7, 0.32, 7.7, C.walk).sheetAt(x, 0.13, z, 6.4, 6.4, dry ? '#ecd6a3' : '#ffffff', dry ? 0 : MARK.grass);
        if (!grid.has(cell(c, r))) for (const q of [-1, 1]) for (let i = -2; i <= 2; i++) { m.sheetAt(x + i * 1.2, 0.145, z + q * 2.9, 0.6, 0.14, '#ffffff'); m.sheetAt(x + q * 2.9, 0.145, z + i * 1.2, 0.14, 0.6, '#ffffff'); }
        m.cyl(c * PITCH + LAMP.x, 0.1, r * PITCH + LAMP.z, 0.06, 0.1, 2.3, C.dark, { seg: 6 }).box(c * PITCH + LAMP.x, 2.35, r * PITCH + LAMP.z, 0.36, 0.42, 0.36, '#fff2c4', { glow: 1.2, plain: true });
      } else if (!wildAt(s, c, r)) this.woods(m, s, c, r, open ? TREES.ours : TREES.wild);
      // Surveyors have staked out the land the town has the rights to.
      if (open && !roadOpen(s, c, r) && ![0, 1].every((a) => [0, 1].every((b) => wildAt(s, c - a, r - b)))) m.box(c * PITCH, -0.12, r * PITCH, 0.16, 1, 0.16, C.wood, { plain: true }).box(c * PITCH + 0.28, 0.5, r * PITCH, 0.5, 0.3, 0.05, C.red, { plain: true });
    }
    // The edge of land that is still for sale is marked with tape.
    if (!open) for (const { c, r } of land) for (const [a, b, x, z, w, h] of [[0, -1, c, r, 1, 0], [0, 1, c, r + 1, 1, 0], [-1, 0, c, r, 0, 1], [1, 0, c + 1, r, 0, 1]]) if (districtAt(s, c + a, r + b) !== d) for (let i = 0; i < 5; i++) {
      const u = x + (w * (i + 0.5)) / 5, v = z + (h * (i + 0.5)) / 5;
      if (w ? !hasStreet(s, Math.floor(u), v) : !hasAvenue(s, u, Math.floor(v))) m.sheetAt(u * PITCH, -0.085, v * PITCH, w ? 1.1 : 0.16, h ? 1.1 : 0.16, '#ffffff');
    }
    for (const w of s.wild) if (w.kind === 'lake' && districtAt(s, cellPos(w.cells[0]).c, cellPos(w.cells[0]).r) === d) foldLake(m, w, season, dry);
    return m.done();
  }
  private hillsOf(s: GameState, id: string) {
    const m = new Model(this.m.sheet);
    for (const w of s.wild) if (w.kind === 'mountain' || w.kind === 'dune') for (const i of w.cells) { const { c, r } = cellPos(i); if (districtAt(s, c, r)?.id === id) (w.kind === 'dune' ? foldDune : foldMountain)(m, w, c, r); }
    for (const w of s.wild) if (w.kind === 'volcano' && districtAt(s, cellPos(w.cells[0]).c, cellPos(w.cells[0]).r)?.id === id) foldVolcano(m, w);
    return m.done();
  }
  /** Card strips for every stretch of road there is. */
  private roadsOf(s: GameState, labels: RoadLabel[]) {
    const m = new Model(this.m.sheet), named = new Set(labels.map((q) => `${q.up}${Math.floor(q.x)},${Math.floor(q.y)}`)), line = '#fbf6ea', { c0, r0, cols, rows } = islandOf(s);
    const strips = (lines: number, length: number, has: (line: number, i: number) => boolean, lay: (line: number, from: number, to: number) => void) => {
      for (let l = 0; l <= lines; l++) for (let i = 0; i < length; i++) if (has(l, i)) { const from = i; while (i < length && has(l, i)) i++; lay(l, from, i); }
    };
    strips(rows, cols, (y, x) => hasStreet(s, c0 + x, r0 + y), (y, a, b) => {
      m.box((c0 + (a + b) / 2) * PITCH, -0.4, (r0 + y) * PITCH, (b - a) * PITCH + 2.2, 0.4, 2.2, C.road, { plain: true });
      for (let x = c0 + a; x < c0 + b; x++) if (!named.has(`false${x},${r0 + y}`)) for (let i = 0; i < 4; i++) m.sheetAt((x + 0.23 + i * 0.18) * PITCH, 0.012, (r0 + y) * PITCH, 0.8, 0.15, line);
    });
    strips(cols, rows, (x, y) => hasAvenue(s, c0 + x, r0 + y), (x, a, b) => {
      m.box((c0 + x) * PITCH, -0.405, (r0 + (a + b) / 2) * PITCH, 2.2, 0.4, (b - a) * PITCH + 2.2, C.road, { plain: true });
      for (let y = r0 + a; y < r0 + b; y++) if (!named.has(`true${c0 + x},${y}`)) for (let i = 0; i < 4; i++) m.sheetAt((c0 + x) * PITCH, 0.012, (y + 0.23 + i * 0.18) * PITCH, 0.15, 0.8, line);
    });
    return m.done();
  }
  private drop(g: T.Object3D, dispose: boolean) { g.removeFromParent(); if (dispose) g.traverse((o) => { if (o instanceof T.Mesh) o.geometry.dispose(); }); }
  private syncGround(s: GameState) {
    const season = seasonAt(s), was = this.owned;
    const isle = islandOf(s);
    for (const [id, q] of this.districts) if (!isle.districts.some((d) => d.id === id)) { this.drop(q.group, true); this.districts.delete(id); }
    for (const d of isle.districts) {
      const { c0, c1, r0, r1 } = districtLand(s, d), open = s.districts.includes(d.id), old = this.districts.get(d.id);
      let key = `${s.island}${open}${season}`;
      // One block further each way, because a road there takes trees with it.
      for (let q = r0 - 1; q <= r1; q++) for (let p = c0 - 1; p <= c1; p++) key += isDeveloped(s, p, q) ? (index(s).grid.has(cell(p, q)) ? 'x' : '.') : wildAt(s, p, q)?.kind[0] ?? '-';
      if (old?.key === key) continue;
      if (old) this.drop(old.group, true);
      const group = new T.Group(), f = this.groundOf(s, d.id);
      this.mesh(f.card, this.m.lit, group); this.mesh(f.cut, this.m.cut, group); const range = this.hillsOf(s, d.id), hills = this.mesh(range.card, this.m.lit, group); this.mesh(range.cut, this.m.cut, group); this.scene.add(group); this.districts.set(d.id, { key, group, hills });
    }
    // A mountain or a dune folds down when it is flattened. Nothing does when another town has just been opened.
    if (was) for (const w of this.wild) if (w.kind === 'mountain' || w.kind === 'dune') for (const i of w.cells) if (!s.wild.some((q) => q.name === w.name && q.cells.includes(i))) { const m = new Model(this.m.sheet), { c, r } = cellPos(i); (w.kind === 'dune' ? foldDune : foldMountain)(m, { ...w, cells: [i] }, c, r); this.fell(m); }
    this.wild = s.wild;
    const own = s.owned.map((o) => +o).join(''), key = [s.island, own, s.town, s.streets.join()].join();
    // Where the town reaches the edge of the map, there is beach instead of trees.
    const rim = s.owned.map((o, i) => { const { c, r } = cellPos(i); return o && byWater(s, c, r) ? i : ''; }).join(), land = [s.island, season, rim, s.districts.join()].join();
    if (this.landKey !== land) { this.landKey = land; this.makeLand(s); }
    if (key === this.townKey) return;
    this.townKey = key; this.owned = own;
    for (const q of [...this.town.children]) this.drop(q, true);
    const labels = roadLabels(s);
    this.mesh(this.roadsOf(s, labels).card, this.m.lit, this.town);
    this.town.add(this.roadNames(labels), landsSouth(s) ? this.gateSign(s.town, isle.gate.x * PITCH - 0.2, (isle.r0 + isle.rows) * PITCH + 3.45) : this.gateSign(s.town, isle.c0 * PITCH - 3.2, isle.gate.y * PITCH));
    const lamps = this.lampMap.image.data as Uint8Array; lamps.fill(0);
    s.owned.forEach((o, i) => { const { c, r } = cellPos(i); if (o) lamps[((r - WORLD.r0 + 1) * (WORLD.cols + 2) + c - WORLD.c0 + 1) * 4] = 255; });
    this.lampMap.needsUpdate = true;
    // The trees on a block that has just been developed fold down before they go.
    if (was) s.owned.forEach((o, i) => {
      if (!o || was[i] === '1') return;
      const { c, r } = cellPos(i), m = new Model(this.m.sheet);
      this.woods(m, { ...s, owned: [...was].map((k) => k === '1') }, c, r, TREES.ours);
      this.fell(m);
    });
  }
  /** Stands a model in the town for just as long as it takes to fold down. */
  private fell(m: Model) { const f = m.done(); for (const mesh of [this.mesh(f.card, this.m.lit, this.scene), this.mesh(f.cut, this.m.cut, this.scene)]) if (mesh) this.felled.push({ mesh, up: 1 }); }
  /** Everything around the town, folded again only with the seasons, or when the town reaches another part of the coast: the board, the beach, the sea, the bridge and the hills beyond. */
  private makeLand(s: GameState) {
    for (const q of [...this.land.children]) this.drop(q, true);
    const q = islandOf(s), x0 = q.c0 * PITCH, x1 = (q.c0 + q.cols) * PITCH, z0 = q.r0 * PITCH, e = SEA.wide * PITCH, m = new Model(this.m.sheet);
    foldCoast(m, s, (open) => floorOf(s, open)); if (q.pier) foldLanding(m, s); else foldBridge(m, s);
    const f = m.done(); this.mesh(f.card, this.m.lit, this.land); this.mesh(f.cut, this.m.cut, this.land);
    this.smoke(s);
    this.waves = [0, 1].map((i) => { const q = new Model(this.m.sheet); foldWaves(q, s, i); return this.mesh(q.done().card, this.m.card, this.land, false)!; });
    this.makeBackdrop(x0 - e, x1 + e, z0 - e);
  }
  private roadNames(at: RoadLabel[]) {
    const names = [...new Set(at.map((q) => q.name))];
    const canvas = document.createElement('canvas'), h = 40, rows = Math.ceil(names.length / 2); canvas.width = 1024; canvas.height = Math.max(h, rows * h);
    const g = canvas.getContext('2d')!; g.font = '800 34px Overpass, sans-serif'; g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle';
    names.forEach((n, i) => g.fillText(n.toUpperCase(), (i % 2) * 512 + 256, Math.floor(i / 2) * h + h / 2 + 2));
    const map = new T.CanvasTexture(canvas); map.colorSpace = T.SRGBColorSpace; map.anisotropy = 8;
    const pos: number[] = [], uv: number[] = [], nor: number[] = [], w = 15, t = w * (h / 512);
    for (const { name, x, y, up } of at) {
      const i = names.indexOf(name), u = (i % 2) * 0.5, v = 1 - ((Math.floor(i / 2) + 1) * h) / canvas.height;
      for (const [a, b] of [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]]) { pos.push(x * PITCH + (up ? b * t : a * w), 0.02, y * PITCH + (up ? a * w : -b * t)); nor.push(0, 1, 0); uv.push(u + (a + 0.5) * 0.5, v + ((b + 0.5) * h) / canvas.height); }
    }
    const f = (a: number[], n: number) => new T.Float32BufferAttribute(a, n), geo = new T.BufferGeometry().setAttribute('position', f(pos, 3)).setAttribute('normal', f(nor, 3)).setAttribute('uv', f(uv, 2));
    const mesh = new T.Mesh(geo, new T.MeshLambertMaterial({ map, transparent: true, opacity: 0.9, depthWrite: false })); mesh.receiveShadow = true;
    return mesh;
  }
  private gateSign(town: string, x: number, z: number) {
    const canvas = document.createElement('canvas'); canvas.width = 512; canvas.height = 110;
    const g = canvas.getContext('2d')!; g.fillStyle = '#fffdf5'; g.fillRect(0, 0, 512, 110); g.fillStyle = '#00694b'; g.fillRect(9, 9, 494, 92); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
    let size = 60; do g.font = `800 ${size}px Overpass, sans-serif`; while (g.measureText(town).width > 460 && (size -= 4) > 16);
    g.fillText(town, 256, 60);
    const map = new T.CanvasTexture(canvas); map.colorSpace = T.SRGBColorSpace; map.anisotropy = 8;
    const mesh = new T.Mesh(new T.PlaneGeometry(7.2, 1.55), new T.MeshLambertMaterial({ map, side: T.DoubleSide, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: 0.12 })); mesh.position.set(x + 0.2, 5.4, z); mesh.rotation.y = 0.2; mesh.castShadow = true;
    return mesh;
  }
  private makeBackdrop(x0: number, x1: number, z0: number) {
    if (this.backdrop) this.drop(this.backdrop.group, true);
    const group = new T.Group(), wide = x1 - x0 + 4, m = new Model(this.m.sheet, dice(3)), ratio = this.m.sheet.cells.hill.ratio;
    for (const [name, h, back] of [['hill', 6, 4.4], ['hill2', 8.6, 5.8], ['hill3', 11.5, 7.2]] as const) { const w = h * ratio, n = Math.ceil(wide / w); for (let i = 0; i < n; i++) m.cut(name, (x0 + x1) / 2 + (i - (n - 1) / 2) * (w - 0.9), -1.2, z0 - back - (i % 2) * 0.12, h); }
    this.mesh(m.done().cut, this.m.cut, group);
    const card = (name: string, h: number, glow = 0) => { const q = new Model(this.m.sheet); q.cut(name, 0, -h / 2, 0, h, { glow }); return this.mesh(q.done().cut, glow ? this.m.cutLit : this.m.cut, group)!; };
    const sun = card('sun', 5), moon = card('moon', 4.4, 0.9), clouds = [5, 6, 4.4, 5.4, 6.2, 4.8, 5.6, 5].map((w) => card('cloud', w / 2));
    this.scene.add(group); this.backdrop = { group, sun, moon, clouds };
  }

  // ---- structures
  /** A few times a second: brings every building in line with the game. */
  sync() {
    const s = ui.game.state;
    if (this.game !== s) { this.game = s; for (const e of this.entries.values()) this.drop(e.group, false); this.entries.clear(); this.clearMovers(); this.townKey = this.owned = ''; }
    this.syncGround(s); this.syncStops(s); this.syncLines(s);
    const waiting = new Set(crews(s).waiting.map((x) => x.id)), fresh = !this.entries.size, hot = ['tropical', 'desert'].includes(islandOf(s).climate);
    for (const x of index(s).structures) {
      const stage = isBuilt(x) ? '' : x.lumberDue ? 'waiting' : waiting.has(x.id) ? 'ready' : 'working', st = statusOf(s, x), scaffold = isBuilt(x) && ((x.upgrading && x.begun) || x.repairLeft > 0);
      const lit = isLit(s, x, st.tone), rows = x.farm && !stage ? rowsOf(x.def, x.farm) : null, combo = !stage && !!comboOf(s, x), made = stage || scaffold || x.ruined ? undefined : pride(s, x), idea = s.ideas?.project?.at === x.id;
      const key = [x.def, x.level, stage, scaffold, lit, x.farm?.crop, rows, flamesOf(x), x.ruined, x.trash > 50, combo, made && `${made.id}${made.classic ? '*' : ''}`, idea, variantOf(s, x), coatKey(x.paint)].join('|'), old = this.entries.get(x.id);
      if (old?.key === key) continue;
      const v = variantOf(s, x), model = `b${x.def}:${x.level}:${v}${coatKey(x.paint)}${x.ruined ? '~burnt' : ''}${hot ? '~hot' : ''}`, e: Entry = { x, key, model, group: new T.Group(), body: null, top: 1, box: new T.Box3(), up: old ? (old.site !== (stage === 'working') || old.x.level !== x.level || old.key.split('|')[2] !== stage ? 0.05 : old.up) : fresh && !ui.title ? 1 : 0.05, speed: 0, site: stage === 'working', flames: [], fx: [] };
      if (old && !stage && old.key.split('|')[1] !== String(x.level)) e.up = 0.35;
      const f = this.fold(model, (m) => { m.hot = hot; foldStructure(m, x.def, x.level, v); }, v + 11, { ...dyeOf(x.paint), burnt: x.ruined });
      if (!stage || stage === 'working') { e.body = this.mesh(f.card, stage ? this.m.blank : lit ? this.m.lit : this.m.card, e.group); if (!stage) this.mesh(f.cut, lit ? this.m.cutLit : this.m.cut, e.group); e.top = f.top; }
      if (stage || scaffold) { const h = stage === 'working' || scaffold ? Math.round(f.top) : 0; this.mesh(this.fold(`s${stage || 'working'}${h}`, (m) => foldSite(m, (stage || 'working') as 'waiting', h)).card, this.m.card, e.group); if (!e.body) e.top = 1; }
      if (rows && x.farm) { const crop = x.farm.crop, q = this.fold(`f${x.def}:${crop}:${rows}`, (m) => foldField(m, x.def, crop, rows), 5); this.mesh(q.card, this.m.card, e.group); this.mesh(q.cut, this.m.cut, e.group); }
      if (x.fire > 0 || x.ruined) this.ignite(e, flamesOf(x));
      if (!stage && hasPier(s, x)) {
        const pier = this.mesh(this.fold(`pier${x.def}${x.level}`, (m) => foldPier(m, (x.def === 'crabber' ? 'dock' : x.def) as 'dock', x.level)).card, this.m.lit, e.group)!; pier.rotation.y = offshore(s, x, 1, 0).turn;
      }
      if (x.trash > 50) this.mesh(this.fold('trash', (m) => m.cut('trash', 2.5, 0.12, 3, 0.85).cut('trash', 1.5, 0.12, 3.15, 0.6)).cut, this.m.cut, e.group);
      if (combo) this.mesh(this.fold('combo', (m) => m.box(2.95, 0.1, 2.95, 0.07, 1.5, 0.07, C.wood).cut('heart', 2.95, 1.5, 3, 0.75, { sway: 0.03 })).cut, this.m.cut, e.group);
      if (made) {
        const post = this.fold(`post${!!made.classic}`, (m) => foldPost(m, !!made.classic)), dish = this.fold(`d${made.form}:${made.goods}`, (m) => foldDish(m, made.form, made.goods));
        for (const [f, y, k] of [[post, 0, 1], [dish, POST.high, POST.size]] as const) for (const q of [this.mesh(f.card, lit ? this.m.lit : this.m.card, e.group), this.mesh(f.cut, lit ? this.m.cutLit : this.m.cut, e.group)]) { q?.position.set(POST.x, y, POST.z); q?.scale.setScalar(k); }
      }
      if (idea) { e.bulb = this.mesh(this.fold('bulb', foldBulb).card, this.m.lit, e.group, false)!; e.bulb.position.set(0, e.top + 0.3, 0.4); }
      e.group.position.set((x.c + 0.5) * PITCH, 0, (x.r + 0.5) * PITCH);
      e.box.set(new T.Vector3(e.group.position.x - 3, 0, e.group.position.z - 3), new T.Vector3(e.group.position.x + 3, e.top, e.group.position.z + 2.2));
      if (old) { this.burnt(old); this.drop(old.group, false); }
      this.scene.add(e.group); this.entries.set(x.id, e);
    }
    for (const [id, e] of this.entries) if (!s.structures[id]) { this.burnt(e); this.drop(e.group, false); this.entries.delete(id); }
    // Painted models are thrown away once nothing wears those colours, or trying out a few would pile them up.
    const worn = new Set([...this.entries.values()].map((e) => e.model));
    for (const [k, f] of this.folded) if (k.includes('~') && !worn.has(k)) { f.card?.dispose(); f.cut?.dispose(); this.folded.delete(k); }
    this.wake(900);
  }
  /** Sets a building alight: `n` flames up the front and along the roof, wherever those happen to be, with smoke and embers above. None leaves it smouldering. */
  private ignite(e: Entry, n: number) {
    const body = e.body, ray = new T.Raycaster(), roll = dice(e.x.id + 3), hit = (from: T.Vector3, way: T.Vector3) => { ray.set(from, way); return body ? ray.intersectObject(body, false)[0]?.point : undefined; };
    const roof = [[-1.9, 0.6], [-0.7, -0.5], [0.5, 0.9], [1.3, -0.7], [2.1, 0.5]].map(([x, z]) => ({ x, y: (hit(new T.Vector3(x, 90, z), new T.Vector3(0, -1, 0))?.y ?? 0.2) - 0.15, z: z + 0.1, h: 1.9 + roll() * 1.3 }));
    // Two storeys' worth at most, so that a tower burns near the street and at the top.
    const front = [[-1.8, 0.3], [-0.6, 1.5], [0.7, 0.4], [1.9, 1.3]].map(([x, y]) => ({ x, y, z: (hit(new T.Vector3(x, y + 0.5, 20), new T.Vector3(0, 0, -1))?.z ?? 1) + 0.18, h: 1.3 + roll() * 0.8 }));
    const all = [front[2], roof[1], roof[2], front[1], roof[0], front[0], roof[4], front[3], roof[3]].slice(0, n), from = n ? all : roof.slice(1, 3);
    if (n) e.flames = [0, 1].map((k) => { const m = new Model(this.m.sheet); all.forEach((f, i) => m.cut((i + k) % 2 ? 'flame2' : 'flame', f.x, f.y, f.z, f.h * ((i + k) % 2 ? 1 : 0.82), { glow: 1.3 })); return this.mesh(m.done().cut, this.m.cutLit, e.group, false)!; });
    const smoke = this.fold('puff', (m) => m.cut('smoke', 0, -0.7, 0, 1.4)).cut, ember = this.fold('ember', (m) => m.box(0, 0, 0, 0.16, 0.16, 0.04, '#ffa53a', { glow: 1.6, plain: true })).card;
    const puffs = n ? 1 + Math.ceil(n / 2) : 2;
    for (let i = 0; i < puffs + n; i++) { const at = from[i % from.length], puff = i < puffs; e.fx.push({ mesh: this.mesh(puff ? smoke : ember, puff ? this.m.cut : this.m.lit, e.group, false)!, x: at.x, y: at.y + (puff ? 1.8 : 0.6), z: at.z, smoke: puff }); }
    if (!n) return;
    e.glow = this.mesh(new T.PlaneGeometry(15, 15).rotateX(-Math.PI / 2), this.glowing(), e.group, false)!; e.glow.receiveShadow = false; e.glow.position.y = 0.2; e.glow.renderOrder = 2; e.glow.scale.setScalar(0.45 + n * 0.06);
  }
  /** Flames are shaped to one building, so they are thrown away with it. */
  private burnt(e: Entry) { for (const q of [...e.flames, ...(e.glow ? [e.glow] : [])]) q.geometry.dispose(); }
  private glowMat?: T.MeshBasicMaterial;
  /** Firelight on the ground: a soft orange disc. */
  private glowing() {
    if (this.glowMat) return this.glowMat;
    const canvas = document.createElement('canvas'); canvas.width = canvas.height = 64;
    const g = canvas.getContext('2d')!, r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0.2, 'rgba(255,140,40,.9)'); r.addColorStop(1, 'rgba(255,110,20,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64);
    const map = new T.CanvasTexture(canvas); map.colorSpace = T.SRGBColorSpace;
    return (this.glowMat = new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false, blending: T.AdditiveBlending }));
  }
  /** What comes out of a volcano: puffs that swell and drift off, one after another. */
  private puffs: { mesh: T.Mesh; x: number; y: number; z: number }[] = [];
  private smoke(s: GameState) {
    const w = s.wild.find((q) => q.kind === 'volcano'), puff = w && this.fold('puff', (m) => m.cut('smoke', 0, -0.7, 0, 1.4)).cut;
    this.puffs = w ? Array.from({ length: 6 }, () => ({ mesh: this.mesh(puff!, this.m.cut, this.land, false)!, ...craterOf(w) })) : [];
  }
  private drawFires(s: GameState, now: number) {
    this.puffs.forEach((q, i) => {
      const t = (now / 9000 + i / this.puffs.length) % 1, sway = Math.sin(now * 0.0006 + i * 2);
      q.mesh.position.set(q.x + sway * 0.5 + t * t * 5, q.y - 0.4 + t * 6.5, q.z); q.mesh.rotation.set(0, this.view.turn, sway * 0.25); q.mesh.scale.setScalar(Math.max(0.01, Math.sin(Math.PI * Math.min(1, t * 0.85 + 0.15)) * (1.1 + t * 1.9)));
    });
    for (const e of this.entries.values()) {
      if (e.bulb) { e.bulb.position.y = e.top + 0.45 + Math.sin(now * 0.003) * 0.15; e.bulb.rotation.y = this.view.turn + Math.sin(now * 0.0017) * 0.25; }
      if (!e.fx.length) continue;
      e.flames.forEach((m, i) => { m.visible = Math.floor(now / 170) % 2 === i; });
      e.fx.forEach((q, i) => {
        // Each goes round and round on its own clock: up, drifting, and away to nothing.
        const t = (now / (q.smoke ? 2600 : 1300) + i * 0.37) % 1, sway = Math.sin(now * 0.002 + i * 2);
        q.mesh.position.set(q.x + sway * 0.3 + t * (q.smoke ? 1.2 : Math.sin(i * 5) * 1.6), q.y + t * (q.smoke ? 5 : 4), q.z); q.mesh.rotation.set(0, this.view.turn, q.smoke ? sway * 0.2 : t * 9 + i);
        q.mesh.scale.setScalar(Math.max(0.01, q.smoke ? Math.sin(Math.PI * Math.min(1, t * 0.9 + 0.1)) * 1.5 : 1.2 - t));
      });
      if (this.glowMat) this.glowMat.opacity = (0.2 + nightAmount(s.time) * 0.7) * (0.85 + Math.sin(now * 0.013) * Math.sin(now * 0.0071) * 0.15);
    }
    // Firefighters at work: an arc of water from the engine to the roof.
    for (const v of Object.values(s.vehicles)) {
      const e = v.kind === 'fire' && v.state === 'unloading' && v.target ? this.entries.get(v.target) : undefined, truck = this.movers.get(`v${v.id}`);
      if (!e?.fx.length || !truck) continue;
      for (let i = 0; i < 14; i++) {
        const q = this.mover(`h${v.id}:${i}`), t = (now / 620 + i / 14) % 1, to = e.fx[i % Math.min(5, e.fx.length)], x = e.group.position.x + to.x, z = e.group.position.z + to.z, top = Math.min(to.y, 9);
        q.mesh ??= this.mesh(this.fold('drop', (m) => m.box(0, 0, 0, 0.22, 0.22, 0.22, '#8fd3f0', { glow: 0.5, plain: true })).card, this.m.lit, this.scene, false)!;
        q.mesh.position.set(truck.x + (x - truck.x) * t, 1.5 + (top - 1.5) * t + Math.sin(Math.PI * t) * 2.2, truck.z + (z - truck.z) * t); q.mesh.rotation.set(t * 5 + i, t * 4, 0);
      }
    }
  }
  topOf(id: number) { const e = this.entries.get(id); return e ? Math.max(1.2, e.top * (e.site ? this.progress(e.x) : 1) * this.low) : 1; }
  private progress(x: Structure) { return 0.12 + 0.88 * (1 - x.buildLeft / x.buildTotal); }
  private clearMovers() { for (const q of this.movers.values()) q.mesh?.removeFromParent(); this.movers.clear(); }

  // ---- buses and the subway
  /** The pavement beside a corner where people wait: on a block that has been developed, and clear of whatever stands there. */
  private kerb(s: GameState, q: Point) {
    const side = ([[0, -1], [-1, -1], [0, 0], [-1, 0]] as const).find(([c, r]) => isDeveloped(s, q.x + c, q.y + r)) ?? [0, -1];
    return { x: q.x * PITCH + (side[0] ? -3 : 3), z: q.y * PITCH + (side[1] ? -1.5 : 1.5), way: side[1] ? 1 : -1 };
  }
  private syncStops(s: GameState) {
    const t = s.transit, key = t ? `${t.rev},${this.owned}` : '';
    if (key === this.stopsKey) return;
    this.stopsKey = key; for (const q of [...this.stops.children]) this.drop(q, false);
    for (const q of Object.values(t?.stops ?? {})) {
      const g = new T.Group(), at = this.kerb(s, q), f = this.fold(`stop${q.kind}`, (m) => foldStop(m, q.kind));
      this.mesh(f.card, this.m.lit, g); this.mesh(f.cut, this.m.cut, g); g.position.set(at.x, 0.12, at.z); g.rotation.y = at.way > 0 ? 0 : Math.PI; this.stops.add(g);
    }
    this.wake();
  }
  /** How high above the ground the open transit map is drawn. */
  get deck() { return ui.layer?.kind === 'subway' ? 1.5 : 0.25; }
  private syncLines(s: GameState) {
    // Lines are drawn wider from far away, in steps so that they aren't made again with every turn of the wheel.
    const t = s.transit, y = ui.layer, far = 1.4 ** Math.max(0, Math.round(Math.log(64 / this.view.unit) / Math.log(1.4))), key = t && y ? `${far},${y.kind},${y.line},${y.stop},${y.closing},${t.rev},${this.owned}` : '';
    if (key === this.linesKey) return;
    this.linesKey = key; this.dots = []; for (const q of [...this.lines.children]) { this.drop(q, true); ((q as T.Mesh).material as T.Material).dispose(); }
    if (!t || !y) return;
    // Lines that aren't being looked at fade by colour. See-through ones would be painted over the trains.
    const add = (g: T.BufferGeometry, color: string, h: number, order: number, faint = false) => { const q = new T.Mesh(g, new T.MeshBasicMaterial({ color: new T.Color(color).lerp(PaperScene.c1.set('#c3cdbd'), faint ? 0.65 : 0), depthTest: y.kind === 'bus' })); q.renderOrder = order; q.position.y = h; this.lines.add(q); return q; };
    for (const l of t.lines) {
      if (l.kind !== y.kind) continue;
      const off = (l.colour - 2) * 0.24 * far, pts = linePath(s, l), wide = (y.kind === 'bus' ? 0.5 : 0.85) * far, pos: number[] = [], on = !y.line || y.line === l.id;
      const strip = (a: Point, b: Point, into = pos, w = wide) => {
        // Each stretch is a flat strip, a little too long so that corners meet.
        const n = Math.hypot(b.x - a.x, b.y - a.y) || 1, ux = ((b.x - a.x) / n) * (w / 2), uz = ((b.y - a.y) / n) * (w / 2), p = [[a, -1, -1], [b, 1, -1], [b, 1, 1], [a, -1, -1], [b, 1, 1], [a, -1, 1]] as const;
        for (const [q, k, j] of p) into.push(q.x * PITCH + off + ux * k - uz * j, 0, q.y * PITCH + off + uz * k + ux * j);
      };
      pts.forEach((b, i) => { if (i) strip(pts[i - 1], b); });
      const q = add(new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(pos, 3)), LINE_COLOURS[l.kind][l.colour], this.deck + (on ? 0.02 : 0), on ? 5 : 4, !on);
      (q.material as T.Material).side = T.DoubleSide;
      const flat = (at: number[], color: string, h: number, order: number) => { (add(new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(at, 3)), color, this.deck + h, order, !on).material as T.Material).side = T.DoubleSide; };
      if (y.closing && y.line === l.id) { const dashes: number[] = []; for (const [a, b] of dashesAlong(loopPath(s, l), 0.16 * far, 0.2 * far)) strip(a, b, dashes, wide * 1.3); flat(dashes, '#ffc629', 0.04, 5.5); }
      // White heads with an edge in the line's own colour, wider than the line so that they can be told from far away.
      if (l.loop) for (const [size, color, h] of [[1.35, LINE_COLOURS[l.kind][l.colour], 0.03], [0.85, '#ffffff', 0.05]] as const) { const heads: number[] = [], k = Math.max(wide, 0.6 * far) * size; for (const a of arrowsAlong(pts, l.loop)) { const cx = a.x * PITCH + off, cz = a.y * PITCH + off, c = Math.cos(a.turn) * k, d = Math.sin(a.turn) * k; heads.push(cx + c, 0, cz + d, cx - c - d * 0.9, 0, cz - d + c * 0.9, cx - c + d * 0.9, 0, cz - d - c * 0.9); } flat(heads, color, h, 5 + h * 10); }
    }
    for (const q of Object.values(t.stops)) {
      if (q.kind !== y.kind) continue;
      const at = linesAt(s, q.id), on = y.stop === q.id, dim = !!y.line && !at.some((l) => l.id === y.line), r = at.length > 1 ? 1.25 : 0.95, l = at.find((k) => k.id === y.line) ?? at[0];
      for (const [k, c] of [[r + 0.35, on ? '#ffc629' : l ? LINE_COLOURS[l.kind][l.colour] : '#33283a'], [r, '#ffffff']] as const) { const d = add(new T.CircleGeometry(k, 24).rotateX(-Math.PI / 2), c, this.deck + (k > r ? 0.05 : 0.09), k > r ? 6 : 7, dim); d.position.x = q.x * PITCH; d.position.z = q.y * PITCH; this.dots.push(d); }
    }
    this.wake();
  }
  private drawCars(s: GameState, ease: number) {
    for (const c of (s.transit?.cars ?? []) as Car[]) {
      const l = lineOf(s, c.line)!, under = l.kind === 'subway';
      // Trains are out of sight unless the subway map is open.
      if (under && ui.layer?.kind !== 'subway') continue;
      const q = this.mover(`c${c.id}`), key = `${l.kind}${l.colour}`;
      // One that is standing at a stop stays where it pulled up.
      if (c.trip || Number.isNaN(q.x)) this.travel(q, c.pos, c.trip, under ? 0 : 0.52, ease, c.pace);
      if (q.key !== key) { q.mesh?.removeFromParent(); q.key = key; q.mesh = this.mesh(this.fold(`c${key}`, (m) => foldCar(m, l.kind, LINE_COLOURS[l.kind][l.colour])).card, this.m.lit, this.scene)!; q.mesh.renderOrder = under ? 8 : 0; }
      q.mesh!.position.set(q.x, under ? this.deck + 0.1 : 0.02, q.z); q.mesh!.rotation.y = q.turn; q.mesh!.scale.setScalar(Math.max(1, 34 / this.view.unit));
    }
    for (const d of this.dots) d.scale.setScalar(Math.max(1, 52 / this.view.unit));
  }
  /** Above the bus or train someone is on, for their name. */
  seatOf(p?: Person): [number, number, number] | null {
    if (p?.ride?.car === undefined) return null;
    const q = this.movers.get(`c${p.ride.car}`);
    return q ? [q.x, 2.6, q.z] : [p.pos.x * PITCH, 0.6, p.pos.y * PITCH];
  }

  // ---- everything that moves
  /** Keeps drawing for a while, for example after the camera moves in a paused game. */
  wake(ms = 400) { this.busyUntil = Math.max(this.busyUntil, performance.now() + ms); }
  private mover(key: string): Mover { let q = this.movers.get(key); if (!q) this.movers.set(key, (q = { x: NaN, z: NaN, turn: 0, seen: 0 })); q.seen = this.frameNo; return q; }
  /** Where something is between ticks, kept to the right-hand side of the road, and eased so corners are rounded. */
  private travel(q: Mover, pos: Point, trip: Trip | null, side: number, ease: number, pace = 1) {
    let p = pos, ox = 0, oz = 0;
    if (trip && trip.len > 0) {
      const d = Math.min(trip.len, trip.d + trip.speed * pace * ui.alpha), a = along(trip, Math.max(0, d - 0.02)), b = along(trip, Math.min(trip.len, d + 0.02)), dx = Math.round((b.x - a.x) * 1e4), dy = Math.round((b.y - a.y) * 1e4);
      p = along(trip, d); ox = -Math.sign(dy) * side; oz = Math.sign(dx) * side;
      const turn = Math.atan2(dx, dy), by = Math.atan2(Math.sin(turn - q.turn), Math.cos(turn - q.turn));
      q.turn = Number.isNaN(q.x) ? turn : q.turn + by * ease;
    } else if (Number.isInteger(p.y)) oz = -side; else ox = side;
    const x = p.x * PITCH + ox, z = p.y * PITCH + oz, near = Math.hypot(x - q.x, z - q.z) < PITCH;
    q.x = near ? q.x + (x - q.x) * ease : x; q.z = near ? q.z + (z - q.z) * ease : z;
  }
  private static dummy = new T.Object3D();
  private stand(mesh: T.InstancedMesh, i: number, x: number, y: number, z: number, size: number, sway: number, step?: [number, number]) {
    const o = PaperScene.dummy; o.position.set(x, y, z); o.rotation.set(-0.3, this.view.turn, sway, 'YXZ'); o.scale.setScalar(size); o.updateMatrix(); mesh.setMatrixAt(i, o.matrix);
    if (step) (mesh.geometry.attributes.stride as T.InstancedBufferAttribute).setXY(i, step[0], step[1]);
  }
  private drawPeople(s: GameState, ease: number, now: number) {
    const { first: { w, h }, across, stars } = this.m.sheet.people, reach = this.reach() * 1.5, max = this.people.instanceMatrix.count;
    // Far away, people are drawn a little larger so they can still be seen.
    const size = Math.max(1, 10 / ((1.75 * this.view.unit) / PITCH)); let n = 0, bikes = 0;
    this.walkers = [];
    /** `way` is where they are heading, if anywhere. Those going away from the camera are seen from behind. */
    const show = (p: Person, x: number, y: number, z: number, moving: boolean, way?: number, k = 1) => {
      if (n >= max || Math.abs(x - this.view.x) > reach || Math.abs(z - this.view.z) > reach) return;
      const star = p.star || p.critic ? 1.22 : 1, back = way !== undefined && Math.cos(way - this.view.turn) < -0.35 ? 4 : 0, who = p.star ? NOTABLE_IDS.indexOf(p.star) : -1;
      this.stand(this.people, n++, x, y + (moving ? Math.abs(Math.sin(now * 0.008 + p.id)) * 0.09 : 0), z, size * star * k, moving ? Math.sin(now * 0.008 + p.id) * 0.08 : 0, who < 0 ? [(shirtNo(p) + (p.kind === 'visitor' ? across : 0)) * w, -((Math.floor(p.id / across) % 4) + back) * h] : [(stars + (who % STAR_ROW)) * w, -(Math.floor(who / STAR_ROW) + back) * h]);
      this.walkers.push({ id: p.id, x, y: y + 0.9 * size, z });
    };
    const inside = new Map<number, number>(), queues = new Map<number, number>();
    for (const p of index(s).people) {
      if (p.ride && !p.trip) {
        // On board they are out of sight. Waiting, they stand in rows beside the stop.
        const stop: Stop | undefined = p.ride.car === undefined ? s.transit?.stops[p.ride.legs[0].from] : undefined;
        if (!stop) continue;
        const i = queues.get(stop.id) ?? 0, at = this.kerb(s, stop), q = this.mover(`p${p.id}`); queues.set(stop.id, i + 1);
        q.x = at.x - 1.1 + (i % 6) * 0.55; q.z = at.z + at.way * (0.45 + Math.floor(i / 6) * 0.4);
        if (i < 18) show(p, q.x, 0.1, q.z, false);
      } else if (p.at === null && p.doing !== 'drive') {
        const q = this.mover(`p${p.id}`), bike = !!p.trip && p.trip.len > BIKE_FROM;
        this.travel(q, p.pos, p.trip, bike ? 0.95 : 1.34 + (p.id % 3) * 0.17, ease);
        show(p, q.x, (bike ? 0.35 : 0.1), q.z, !!p.trip && !isPaused() && !bike, p.trip ? q.turn : undefined);
        if (bike && bikes < max) this.stand(this.bikes, bikes++, q.x, 0.02, q.z, size, 0);
      } else if (p.at !== null && OPEN_AIR.includes(partsOf(s.structures[p.at]?.def).at(-1)!) && p.doing !== 'sleep') {
        // In the open air, so they can be seen having a nice time.
        const x = s.structures[p.at], def = partsOf(x.def).at(-1), i = inside.get(x.id) ?? 0; inside.set(x.id, i + 1);
        if (i > 13) continue;
        const cx = (x.c + 0.5) * PITCH, cz = (x.r + 0.5) * PITCH, a = i * 2.4 + (p.id % 5) * 0.2;
        if (def === 'lake') {
          const what = lakeActivity(s, p), t = now * 0.0004;
          if (what === 'fish') show(p, cx + Math.cos(a) * 3, 0.14, cz + Math.sin(a) * 2.7, false);
          else { const b = a + (what === 'skate' ? t * 2.2 : Math.sin(t + i) * 0.4), r = 0.7 + (i % 3) * 0.55; show(p, cx + Math.cos(b) * r * 1.1, what === 'swim' ? -0.72 : 0.16, cz + Math.sin(b) * r, what === 'skate', what === 'skate' ? Math.atan2(-Math.sin(b), Math.cos(b)) : undefined); }
        } else if (p.doing === 'work' && def !== 'camp') show(p, cx + 2.7 - (i % 3) * 0.7, 0.2, cz + (def === 'pool' ? -0.95 : 2.7), false);
        else if (def === 'skilodge') { const t = (now / 5200 + i * 0.377) % 1, { x, from, to, high } = SLOPE; if (i % 3) show(p, cx + x + Math.sin(t * 15 + i) * 0.6, 0.2 + high * (1 - t), cz + from + (to - from) * t, false); else show(p, cx - 2.4 + (i % 4) * 0.55, 0.2, cz + 2.1, false); }
        else if (def === 'springs') { const [x, z, r] = SPRINGS[i % 6 < 3 ? 0 : i % 6 < 5 ? 1 : 2], b = i * 2.1 + Math.sin(now * 0.0003 + i) * 0.25; show(p, cx + x + Math.cos(b) * r * 0.62, -0.66, cz + z + Math.sin(b) * r * 0.55, false); }
        else if (def === 'pool') show(p, cx - 1.9 + (i % 5) * 0.95 + Math.sin(now * 0.0005 + i * 2) * 0.35, -0.68, cz - 0.2 + (Math.floor(i / 5) % 3) * 0.9, false);
        else if (def === 'karts' && i < KART_PAINT.length) {
          // Drivers and their karts go round together. Everyone else waits at the front.
          const b = now * 0.0014 + (i * Math.PI * 2) / KART_PAINT.length, kx = cx + Math.cos(b) * KART.x, kz = cz + KART.z + Math.sin(b) * KART.d, q = this.mover(`k${x.id}:${i}`);
          q.mesh ??= this.mesh(this.fold(`vkart${i}`, (m) => foldVehicle(m, 'kart', KART_PAINT[i])).card, this.m.lit, this.scene)!;
          q.mesh.position.set(kx, 0.24, kz); q.mesh.rotation.y = Math.atan2(-Math.sin(b) * KART.x, Math.cos(b) * KART.d); show(p, kx, 0.2, kz, false, q.mesh.rotation.y, 0.85);
        } else if (def === 'karts') show(p, cx - 2.6 + (i % 8) * 0.75, 0.18, cz + 2.8, false);
        else if (def === 'rally' && i < 4) {
          // Round the dune, over the top, and off the far side with all four wheels in the air.
          const b = now * 0.0011 + (i * Math.PI) / 2 + Math.sin(now * 0.0005 + i) * 0.12, x0 = RALLY.x + Math.cos(b) * RALLY.a, z0 = RALLY.z + Math.sin(b) * RALLY.b, vx = -Math.sin(b) * RALLY.a, vz = Math.cos(b) * RALLY.b, up = rallyHill(x0, z0), rise = (rallyHill(x0 + vx * 0.1, z0 + vz * 0.1) - up) / (Math.hypot(vx, vz) * 0.1), hop = up > 0.2 && rise < -0.25 ? Math.min(0.35, -rise * 0.4) : 0, q = this.mover(`r${x.id}:${i}`);
          q.mesh ??= this.mesh(this.fold(`vbuggy${i}`, (m) => foldVehicle(m, 'buggy', KART_PAINT[i])).card, this.m.lit, this.scene)!;
          q.mesh.position.set(cx + x0, 0.1 + up + hop, cz + z0); q.mesh.rotation.set(-Math.atan(rise) * 0.8, Math.atan2(vx, vz), 0, 'YXZ'); show(p, cx + x0, 0.25 + up + hop, cz + z0, false, q.mesh.rotation.y, 0.8);
        } else if (def === 'rally') show(p, cx - 2.3 + ((i - 4) % 5) * 0.5, 0.18, cz + 2.75 - Math.floor((i - 4) / 5) * 0.6, false);
        else if (def === 'zoo') show(p, cx - 1.9 + (i % 7) * 0.65, 0.18, cz + (i < 7 ? 1.75 : -0.2), false);
        else if (def === 'skatepark') { const b = a + now * 0.0009 * (i % 2 ? 1 : -1), r = 1.1 + (i % 3) * 0.4; show(p, cx + Math.cos(b) * r * 1.3, 0.24 + Math.max(0, Math.abs(Math.cos(b)) * r - 1.1) * 1.1, cz + 0.6 + Math.sin(b) * r * 0.9, true, Math.atan2(-Math.sin(b), Math.cos(b)) + (i % 2 ? 0 : Math.PI)); }
        else show(p, cx + Math.cos(a) * (1.7 + (i % 3) * 0.45), 0.16, cz + 0.5 + Math.sin(a) * (1.5 + (i % 2) * 0.5), false);
      }
    }
    this.people.count = n; this.bikes.count = bikes; this.people.instanceMatrix.needsUpdate = this.bikes.instanceMatrix.needsUpdate = true; this.people.geometry.attributes.stride.needsUpdate = true;
  }
  private drawVehicles(s: GameState, ease: number) {
    for (const v of Object.values(s.vehicles) as Vehicle[]) {
      if (v.state === 'idle') continue;
      const q = this.mover(`v${v.id}`), cargo = v.cargo && v.good ? GOOD_COLOR[v.good] : '', key = v.kind + cargo;
      this.travel(q, v.pos, v.trip, 0.52, ease, v.pace);
      if (q.key !== key) { q.mesh?.removeFromParent(); q.key = key; q.mesh = this.mesh(this.fold(`v${key}`, (m) => foldVehicle(m, v.kind, cargo || undefined)).card, this.m.lit, this.scene)!; }
      q.mesh!.position.set(q.x, 0.02, q.z); q.mesh!.rotation.y = q.turn; q.mesh!.scale.setScalar(Math.max(1, 34 / this.view.unit));
    }
  }
  /** Wind turbines turn as fast as the wind blows. */
  private drawRotors(s: GameState, now: number) {
    for (const { x } of this.entries.values()) {
      if (x.def !== 'wind' || !isBuilt(x) || !s.structures[x.id]) continue;
      TURBINES.slice(0, 1 + x.level).forEach(([a, b, h], i) => {
        const q = this.mover(`w${x.id}:${i}`); q.mesh ??= this.mesh(this.fold('rotor', foldRotor).card, this.m.card, this.scene)!;
        q.mesh.position.set((x.c + 0.5) * PITCH + a, 0.12 + h, (x.r + 0.5) * PITCH + b + 0.42);
        q.turn -= isPaused() ? 0 : Math.min(60, now - (q.seenAt ?? now)) * 0.002 * powerShare(s, x); q.seenAt = now; q.mesh.rotation.z = q.turn + (i ? 0 : 0.4);
      });
    }
  }
  private waves: T.Mesh[] = [];
  /** Trains, planes and ships run to a timetable, so where they are follows from the time. */
  private drawLines(s: GameState) {
    for (const { x } of this.entries.values()) {
      if (!defOf(x).line || !s.structures[x.id]) continue;
      const at = lineSpot(s, x, minuteOf(s.time) + ui.alpha);
      if (!at) continue;
      const q = this.mover(`l${x.id}`), k = at.kind;
      q.mesh ??= this.mesh(this.fold(`v${k}`, (m) => (k === 'ship' ? foldShip(m) : foldVehicle(m, k))).card, this.m.lit, this.scene)!;
      q.mesh.position.set((x.c + 0.5) * PITCH + at.x, at.y, (x.r + 0.5) * PITCH + at.z); q.mesh.rotation.set(-at.pitch, at.turn, 0, 'YXZ');
      q.mesh.scale.setScalar(k === 'plane' ? 1 + Math.min(1, at.y * 0.12) * 0.35 : 1);
      // A ship folds up out of the sea at the edge of the board, and back down when it goes.
      if (k === 'ship') { q.mesh.position.y = SEA.y + Math.sin(uniforms.uTime.value * 0.6) * 0.04; q.mesh.scale.y = Math.max(0.01, at.up ?? 1); }
    }
  }
  /** Cargo ships, each in its own town's colour, and the ferry that waits where people come ashore. */
  private drawCargo(s: GameState) {
    const t = uniforms.uTime.value, now = s.time + ui.alpha, isle = islandOf(s), me = s.kin?.me ?? 0;
    for (const { x } of this.entries.values()) {
      if (!defOf(x).port || !isBuilt(x) || !s.structures[x.id] || !hasPier(s, x)) continue;
      for (const at of cargoShips(s, x, now)) {
        const v = at.from < 0 ? x.ship : s.kin!.calls.find((q) => q.from === at.from)?.ship, boxes = Math.min(16, Math.ceil((v ? cargoOf(v) : 0) / 8)), who = at.from < 0 ? me : at.from, key = `g${x.id}:${at.from}:${boxes}`, q = this.mover(key);
        q.mesh ??= this.mesh(this.fold(`freighter${who % 3}:${boxes}`, (m) => foldFreighter(m, [C.navy, C.teal, C.plum][who % 3], boxes)).card, this.m.lit, this.scene)!;
        q.mesh.position.set((x.c + 0.5) * PITCH + at.x, SEA.y + Math.sin(t * 0.6 + at.from) * 0.04, (x.r + 0.5) * PITCH + at.z); q.mesh.rotation.set(0, at.turn, 0); q.mesh.scale.set(1, Math.max(0.01, at.up ?? 1), 1);
      }
    }
    if (!isle.pier) return;
    const q = this.mover('ferry'); q.mesh ??= this.mesh(this.fold('ferry', (m) => foldFerry(m)).card, this.m.lit, this.scene)!;
    // Off a pier that points at the camera, it ties up by the stern, so that it doesn't block the harbour on either side.
    const bob = SEA.y + 0.1 + Math.sin(t * 1.1) * 0.05; if (landsSouth(s)) q.mesh.position.set(isle.gate.x * PITCH, bob, (isle.r0 + isle.rows) * PITCH + 18.6); else q.mesh.position.set(isle.c0 * PITCH - 16.5, bob, isle.gate.y * PITCH); q.mesh.rotation.set(0, 0, Math.sin(t * 1.3) * 0.025);
  }
  /** Boats follow the work that has been done. If it stops, they still go home the long way, so that they never cut across a pier. */
  private drawBoats(s: GameState, dt: number) {
    const t = uniforms.uTime.value, k = 1 - Math.exp(-dt * (1.1 + ui.speed * 1.6));
    this.waves.forEach((q, i) => q.position.set(Math.sin(t * 0.45 + i * 2.4) * 0.7, Math.sin(t * 0.7 + i * 1.7) * 0.05, 0));
    for (const e of this.entries.values()) {
      const { x } = e; if (!defOf(x).boats || !isBuilt(x) || !s.structures[x.id] || !hasPier(s, x)) continue;
      // A trip that starts again once the catch is landed has to be finished first.
      let goal = boatTrip(s, x), trip = e.trip ?? goal; if (trip > 0.995 && goal < 0.995) trip = 0; else if (trip - goal > 0.5) goal = 1;
      const most = dt * 0.3 * Math.max(1, ui.speed); e.trip = trip += clamp((goal - trip) * k, -most, most);
      boatsAt(s, x, trip).forEach((at, i) => {
        const q = this.mover(`b${x.id}:${i}`); q.mesh ??= this.mesh(this.fold(`boat${i}`, (m) => foldBoat(m, i)).card, this.m.lit, this.scene)!;
        q.x = (x.c + 0.5) * PITCH + at.x; q.z = (x.r + 0.5) * PITCH + at.z; q.turn = at.turn;
        q.mesh.position.set(q.x, SEA.y + 0.1 + Math.sin(t * 1.5 + i * 2 + x.id) * 0.05, q.z); q.mesh.rotation.set(Math.sin(t * 1.2 + i) * 0.03, q.turn, Math.sin(t * 1.7 + i * 3) * 0.05, 'YXZ');
      });
    }
  }
  private drawScenes(s: GameState, ease: number, now: number) {
    for (const c of s.scenes) {
      if (c.kind === 'cow') { this.drawCow(c, ease, now); continue; }
      const q = this.mover(`s${c.id}`); this.travel(q, c.pos, c.trip, c.kind === 'busker' ? 1.6 : 0, ease);
      if (!q.mesh) {
        const f = this.fold(`scene${c.kind}`, (m) => c.kind === 'balloon' ? m.cut('balloon', 0, 0, 0, BALLOON) : m.cut('guitar', 0.05, 0.5, 0.14, 0.75).cut('note', -0.95, 1.5, 0, 0.75, { sway: 0.14 }).cut('note', 0.95, 1.9, 0, 0.6, { sway: 0.16 }));
        q.mesh = this.mesh(f.cut, this.m.cut, this.scene)!;
      }
      const m = q.mesh;
      m.rotation.set(-0.25, this.view.turn, 0, 'YXZ');
      m.position.set(q.x, c.kind === 'balloon' ? 11 + Math.sin(now * 0.0007) * 0.7 : 0.03, q.z);
    }
  }
  /** The Rainbow Cow is a cut-out like the people. She plods along, and turns over like a page to show another side of herself. */
  private drawCow(c: Scene, ease: number, now: number) {
    const q = this.mover(`s${c.id}`); this.travel(q, c.pos, c.trip, 0.9, ease);
    // Coming towards the camera she is seen from the front, and going away from behind. She is drawn facing right, and mirrored to go left.
    const a = q.turn - this.view.turn, to = Math.cos(a), was = q.key?.split(' ')[0], far = was === 'front' || was === 'back' ? 0.62 : 0.78;
    const want = to > far ? 'front' : to < -far ? 'back' : Math.sin(a) > 0 ? 'side' : 'side left', fold = (k: string) => this.fold(`cow-${k}`, (m) => m.cut(`cow-${k}`, 0, 0, 0, 1.7)).cut!;
    q.key ??= want; q.mesh ??= this.mesh(fold(q.key.split(' ')[0]), this.m.cut, this.scene)!;
    q.flip = (q.flip ?? 1) + ((q.key === want ? 1 : -0.4) - (q.flip ?? 1)) * ease;
    if (q.key !== want && q.flip < 0.08) { q.key = want; q.mesh.geometry = fold(want.split(' ')[0]); }
    const step = isPaused() ? 0 : Math.sin(now * 0.005), size = Math.max(1.25, 150 / this.view.unit);
    q.mesh.position.set(q.x, 0.03 + Math.abs(step) * 0.08, q.z); q.mesh.rotation.set(-0.3, this.view.turn, step * 0.045, 'YXZ');
    q.mesh.scale.set(size * Math.max(0.05, q.flip) * (q.key === 'side left' ? -1 : 1), size, size);
  }
  private highlight(s: GameState) {
    const at = (m: T.Mesh, c: number, r: number, w = 1, h = 1) => { m.visible = true; m.position.set((c + w / 2) * PITCH, 0, (r + h / 2) * PITCH); m.scale.set((w * PITCH - 2.1) / 7.9, 1, (h * PITCH - 2.1) / 7.9); };
    const show = (m: T.Mesh, q: Hit) => {
      m.visible = false;
      if (q?.kind === 'lot') {
        // A volcano is picked whole.
        const w = wildAt(s, q.c, q.r), all = w?.kind === 'volcano' ? w.cells.map(cellPos) : [q], c = Math.min(...all.map((k) => k.c)), r = Math.min(...all.map((k) => k.r));
        at(m, c, r, Math.max(...all.map((k) => k.c)) - c + 1, Math.max(...all.map((k) => k.r)) - r + 1);
      }
      if (q?.kind === 'structure' && s.structures[q.id]) at(m, s.structures[q.id].c, s.structures[q.id].r);
      if (q?.kind === 'district') { const d = islandOf(s).districts.find((k) => k.id === q.id); if (d) { const l = districtLand(s, d); at(m, l.c0, l.r0, l.cols, l.rows); } }
    };
    const y = ui.layer, mark = y ? y.spot ?? (this.hover?.kind === 'corner' ? this.hover : null) : null;
    if (y) { for (const f of Object.values(this.frames)) f.visible = false; this.ring.visible = !!mark; if (mark) { this.ring.position.set(mark.x * PITCH, this.deck + 0.12, mark.y * PITCH); this.ring.scale.setScalar(Math.max(1.5, 90 / this.view.unit)); } return; }
    show(this.frames.on, ui.selection); show(this.frames.hover, this.hover);
    const p = ui.selection?.kind === 'person' ? s.people[ui.selection.id] : undefined, w = p && this.walkers.find((q) => q.id === p.id);
    show(this.frames.spot, ui.spot ? { kind: 'lot', ...ui.spot } : p?.at ? { kind: 'structure', id: p.at } : null);
    this.ring.visible = !!w; if (w) { this.ring.position.set(w.x, 0.18, w.z); this.ring.scale.setScalar(Math.max(1, 60 / this.view.unit)); }
  }

  // ---- light and weather
  private light(s: GameState, dt: number) {
    const n = nightAmount(s.time), dusk = Math.max(0, 1 - Math.abs(2 * n - 1)) ** 0.7, u = uniforms, season = seasonAt(s), dim = SUNLIGHT[s.weather] + (1 - SUNLIGHT[s.weather]) * n * 0.6;
    const mix = (k: 'back' | 'sun' | 'sky' | 'ground', out: T.Color) => out.set(LIGHTS.day[k]).lerp(PaperScene.c1.set(LIGHTS.night[k]), n).lerp(PaperScene.c1.set(LIGHTS.dusk[k]), dusk * 0.8), num = (k: 'power' | 'fill') => { const a = LIGHTS.day[k] * (1 - n) + LIGHTS.night[k] * n; return a + (LIGHTS.dusk[k] - a) * dusk * 0.8; };
    mix('sun', this.sun.color); mix('sky', this.sky.color); mix('ground', this.sky.groundColor);
    this.sun.intensity = num('power') * dim; this.sky.intensity = num('fill') * (0.88 + dim * 0.12) * (season === 'winter' && n < 0.5 ? 0.92 : 1);
    if (dim < 1) this.sky.color.lerp(PaperScene.c1.set('#aeb9c9'), (1 - dim) * 0.6 * (1 - n));
    u.uNight.value = n; u.uTime.value += dt; u.uSeason.value = SEASONS.indexOf(season); u.uGrass.value.set(GRASS[season]);
    const white = s.weather === 'snow' ? 0.85 : season === 'winter' ? 0.42 : 0; this.snow += (white - this.snow) * Math.min(1, dt * 0.8); u.uSnow.value = this.snow; u.uWater.value.set(season === 'winter' ? '#dcecf4' : '#6fc0dc');
    // The sun comes up in the east and goes down in the west, always a little in front so faces are lit.
    const day = sunOf(s.time), f = Math.min(1, Math.max(0, (minuteOf(s.time) - day.rise) / (day.set - day.rise))), moon = n > 0.72, x = moon ? -0.55 : Math.cos(f * Math.PI) * 0.85, y = moon ? 0.95 : 0.62 + Math.sin(f * Math.PI) * 0.5, r = this.reach();
    const map = QUALITY[this.quality].shadow, texel = (2 * r) / map, tx = Math.round(this.view.x / texel) * texel, tz = Math.round(this.view.z / texel) * texel, cam = this.sun.shadow.camera;
    this.sun.target.position.set(tx, 0, tz); this.sun.position.set(tx, 0, tz).add(PaperScene.v1.set(x, y, 0.62).normalize().multiplyScalar(r + 60));
    if (cam.right !== r) { cam.left = cam.bottom = -r; cam.right = cam.top = r; cam.near = 5; cam.far = r * 2 + 120; cam.updateProjectionMatrix(); }
    const b = this.backdrop;
    if (b) {
      // They cross the whole map, in a line just behind the town.
      const isle = islandOf(s), c0 = isle.c0, w = isle.cols * PITCH, z = townBounds(s).r0 * PITCH - 12, m = minuteOf(s.time), nf = ((m - day.set + 1440) % 1440) / (1440 - day.set + day.rise);
      b.sun.position.set(c0 * PITCH + w * (1 - f), 6 + Math.sin(f * Math.PI) * 6.5, z); b.moon.position.set(c0 * PITCH + w * (1 - Math.min(1, nf)), 6 + Math.sin(Math.min(1, nf) * Math.PI) * 6.5, z); b.sun.visible = f > 0 && f < 1; b.moon.visible = !b.sun.visible;
      b.clouds.forEach((q, i) => { // A clear day has half as many. Each one grows in at one edge of the map and shrinks away at the other.
        const along = ((i + (i % 3) * 0.22) * (w / b.clouds.length) + u.uTime.value * 0.25) % w; q.visible = s.weather !== 'clear' || i % 2 === 0;
        q.scale.setScalar(Math.max(0.01, Math.min(1, along / 5, (w - along) / 5))); q.position.set(c0 * PITCH + along, 10.2 + (i % 3) * 0.8 + Math.sin(u.uTime.value * 0.4 + i) * 0.15, z + 1.2 + (i % 4) * 0.6); });
    }
    const wet = s.weather === 'rain' || s.weather === 'storm', w = this.weather.material.uniforms;
    this.weather.visible = wet || s.weather === 'snow'; w.snow.value = wet ? 0 : 1; w.at.value.set(this.view.x, 0, this.view.z); w.size.value = r * 2; w.turn.value = this.view.turn;
    this.weather.geometry.instanceCount = s.weather === 'storm' ? 420 : 260;
    this.drawFog(s, n, dt, r); this.drawRainbow(s, dt, r);
  }
  private static c1 = new T.Color(); private static v1 = new T.Vector3();

  // ---- the camera
  /** Roughly how far the visible ground stretches from the middle of the screen. */
  private reach() { const px = PITCH / this.view.unit; return Math.min(190, Math.max((this.width / 2) * px, (this.height / 2 / Math.sin(this.view.tilt)) * px) * 1.18 + 9); }
  aim() {
    const v = this.view, d = (PITCH * this.height) / (2 * v.unit * HALF_TAN), w = islandOf(ui.game.state);
    v.x = Math.min((w.c0 + w.cols) * PITCH, Math.max(w.c0 * PITCH, v.x)); v.z = Math.min((w.r0 + w.rows) * PITCH, Math.max(w.r0 * PITCH, v.z));
    this.camera.position.set(v.x + Math.sin(v.turn) * Math.cos(v.tilt) * d, Math.sin(v.tilt) * d, v.z + Math.cos(v.turn) * Math.cos(v.tilt) * d);
    this.camera.near = Math.max(2, d - 260); this.camera.far = d + 420; this.camera.lookAt(v.x, 0, v.z); this.camera.updateProjectionMatrix(); this.camera.updateMatrixWorld();
  }
  resize(w: number, h: number) { this.width = Math.max(1, w); this.height = Math.max(1, h); this.camera.aspect = this.width / this.height; this.renderer.setSize(this.width, this.height, false); this.aim(); this.wake(); this.render(); }
  private setQuality(i: number) {
    this.quality = i; this.slow = 0; const q = QUALITY[i];
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, q.ratio)); this.sun.shadow.mapSize.set(q.shadow, q.shadow); this.sun.shadow.map?.dispose(); this.sun.shadow.map = null; this.renderer.shadowMap.needsUpdate = true;
  }
  /** The view that just fits a rectangle of blocks, allowing for the near edge looking wider than the far one. */
  fit(c0: number, r0: number, c1: number, r1: number) {
    const v = this.view, keep = { ...v }; v.x = ((c0 + c1) / 2) * PITCH; v.z = ((r0 + r1) / 2) * PITCH; v.unit = SIZE.max;
    for (let i = 0; i < 40; i++) {
      this.aim(); let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
      for (const c of [c0 - 0.25, c1 + 0.25]) for (const r of [r0 - 0.75, r1 + 0.25]) { const p = this.project(c * PITCH, 0, r * PITCH); x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y); }
      const a = this.groundAt((x0 + x1) / 2, (y0 + y1) / 2); v.x = a.x; v.z = a.z;
      const k = Math.min(this.width / (x1 - x0), this.height / (y1 - y0)); if (k >= 1 || v.unit <= SIZE.min) break; v.unit = Math.max(SIZE.min, v.unit * Math.max(0.8, k * 0.995));
    }
    const out = { x: v.x, z: v.z, unit: v.unit }; Object.assign(v, keep); this.aim();
    return out;
  }
  /** Where a place in the world falls on screen, in pixels. */
  project(x: number, y: number, z: number) { const p = PaperScene.v1.set(x, y, z).project(this.camera); return { x: ((p.x + 1) / 2) * this.width, y: ((1 - p.y) / 2) * this.height }; }
  private ray = new T.Raycaster();
  private cast(px: number, py: number) { this.ray.setFromCamera(new T.Vector2((px / this.width) * 2 - 1, 1 - (py / this.height) * 2), this.camera); return this.ray.ray; }
  /** The point on the ground under a pixel. */
  groundAt(px: number, py: number) { const r = this.cast(px, py), t = -r.origin.y / r.direction.y; return { x: r.origin.x + r.direction.x * t, z: r.origin.z + r.direction.z * t }; }
  /** What is under a pixel. While placing, buildings are ignored so that the block behind one can be chosen. */
  pick(px: number, py: number, near: number, placing = false): Hit {
    const s = ui.game.state, y = ui.layer;
    if (y) {
      const g = this.groundAt(px, py), at = { x: Math.round(g.x / PITCH), y: Math.round(g.z / PITCH) };
      return roadOpen(s, at.x, at.y) && (y.adding || Object.values(s.transit?.stops ?? {}).some((q) => q.kind === y.kind && q.x === at.x && q.y === at.y)) ? { kind: 'corner', ...at } : null;
    }
    if (!placing && this.flight && this.cast(px, py) && this.ray.intersectObject(this.blimp!.group).length) return { kind: 'blimp' };
    const ray = this.cast(px, py), hill = placing ? undefined : this.ray.intersectObjects([...this.districts.values()].flatMap((q) => q.hills ?? []))[0];
    if (!placing) {
      // A mountain hides whatever is behind it.
      let id = 0, best = hill ? hill.distance ** 2 : Infinity;
      const at = new T.Vector3();
      for (const [k, e] of this.entries) { e.box.max.y = this.topOf(k); if (ray.intersectBox(e.box, at)) { const d = at.distanceToSquared(ray.origin); if (d < best) { best = d; id = k; } } }
      // Someone in front of a building has to be hit more exactly, or a crowd on the pavement would make it impossible to pick.
      let who = 0; if (id) near = Math.min(near, Math.max(5, this.view.unit * 0.09));
      for (const w of this.walkers) { const p = this.project(w.x, w.y, w.z), d = Math.hypot(p.x - px, p.y - py); if (d < near) { near = d; who = w.id; } }
      if (who) return { kind: 'person', id: who };
      if (id) return { kind: 'structure', id };
    }
    const g = hill?.point ?? this.groundAt(px, py);
    let c = Math.floor(g.x / PITCH), r = Math.floor(g.z / PITCH);
    // Piers, and whatever is tied up at them, belong to the place on the shore behind.
    if (!placing && !inMap(s, c, r)) {
      // Straight back to the nearest land.
      const q = [1, 2, 3].flatMap((n) => [[0, -n], [n, 0], [-n, 0], [0, n]]).map(([a, b]) => ({ c: c + a, r: r + b })).find((p) => { const k = seaward(s, p.c, p.r); return k && Math.sign(c - p.c) === k.c && Math.sign(r - p.r) === k.r && index(s).grid.has(cell(p.c, p.r)); }) ?? { c, r }, at = index(s).grid.get(cell(q.c, q.r)), w = seaward(s, q.c, q.r);
      if (at && w && defOf(at).coast && !defOf(at).digs && (c - q.c) * w.c + (r - q.r) * w.r > 0 && Math.abs(c - q.c) + Math.abs(r - q.r) < SEA.wide) ({ c, r } = q);
    }
    const x = index(s).grid.get(cell(c, r)), d = districtAt(s, c, r);
    if (!d || !this.districts.has(d.id)) return null;
    if (!s.districts.includes(d.id)) return { kind: 'district', id: d.id };
    return x ? { kind: 'structure', id: x.id } : { kind: 'lot', c, r };
  }

  // ---- drawing
  private render() {
    this.renderer.render(this.scene, this.camera);
    // The soft edges of cut-outs also write to the canvas's own transparency, and the page would show through as specks.
    const gl = this.renderer.getContext() as WebGL2RenderingContext; gl.colorMask(false, false, false, true); gl.clearBufferfv(gl.COLOR, 0, [0, 0, 0, 1]); gl.colorMask(true, true, true, true);
  }
  /** Called every animation frame. The town only moves when a pose is due. In between, it is drawn again if the camera has moved. Returns false when nothing needed drawing. */
  frame(): boolean {
    const now = performance.now(), dt = Math.min(0.1, (now - this.last) / 1000), gap = now - this.last; this.last = now;
    // Several slow seconds in a row, rather than one hiccup, lower the quality a step. Between poses there is time to spare, but not while the camera moves.
    if (this.drew && !this.fixed && !document.hidden && gap < 400) { this.slow = Math.max(0, this.slow + (gap > (this.drew === 'move' ? 30 : Math.max(30, 800 / RATE)) ? 1 : -1.5)); if (this.slow > 90 && this.quality < QUALITY.length - 1) { this.setQuality(this.quality + 1); this.renderer.setSize(this.width, this.height, false); this.shot = ''; } }
    this.drew = null;
    const glide = 1 - Math.exp(-dt * (this.goal?.pace ?? 7));
    if (this.goal) {
      const v = this.view, g = this.goal, k = g.unit ? g.unit / v.unit : 1;
      if (g.x !== undefined) v.x += (g.x - v.x) * glide; if (g.z !== undefined) v.z += (g.z - v.z) * glide; if (g.unit) v.unit *= k ** glide;
      if (g.turn !== undefined) v.turn += (g.turn - v.turn) * glide; if (g.tilt !== undefined) v.tilt += (g.tilt - v.tilt) * glide;
      if (Math.abs((g.x ?? v.x) - v.x) + Math.abs((g.z ?? v.z) - v.z) < 0.05 && Math.abs(k - 1) < 0.004) this.goal = null;
    }
    this.aim();
    const v = this.view, shot = [v.x, v.z, v.unit, v.turn, v.tilt].join(), moved = shot !== this.shot, due = isPaused() && now > this.busyUntil && !this.goal ? null : nextPose(now, this.due);
    if (!moved && due === null) return false;
    this.shot = shot; this.drew = moved ? 'move' : 'pose';
    if (due !== null) { this.due = due; this.pose(now); } else this.light(ui.game.state, 0);
    this.render();
    return true;
  }
  /** Moves everything in town on to where it is now. */
  private pose(now: number) {
    const dt = Math.min(0.1, (now - this.posed) / 1000), s = ui.game.state, ease = 1 - Math.exp(-dt * (11 + ui.speed * 4)); this.posed = now; this.frameNo++;
    // Buildings fold down while the player is choosing a block, so none are hidden.
    this.low += ((ui.layer?.kind === 'subway' ? 0.06 : ui.placing || ui.layer ? 0.22 : 1) - this.low) * (1 - Math.exp(-dt * 9));
    for (const e of this.entries.values()) {
      // A small spring, so card pops up and settles. Worked out in small steps, or it would bounce out of control.
      if (e.up !== 1 || e.speed) { for (let i = 0; i < 4; i++) { e.speed += ((1 - e.up) * 210 - e.speed * 15) * (dt / 4); e.up = Math.max(0.02, e.up + e.speed * (dt / 4)); } if (Math.abs(1 - e.up) + Math.abs(e.speed) < 1e-4) { e.up = 1; e.speed = 0; } }
      const low = this.low < 0.995 ? Math.max(this.low, Math.min(1, 1.1 / e.top)) : 1;
      e.group.scale.y = e.up * low; if (e.site && e.body) e.body.scale.y = this.progress(e.x);
    }
    for (const q of this.districts.values()) if (q.hills) q.hills.scale.y = this.low;
    for (const q of this.felled) { q.up -= dt * 2.6; q.mesh.scale.y = Math.max(0.01, q.up); if (q.up <= 0) this.drop(q.mesh, true); }
    this.felled = this.felled.filter((q) => q.up > 0);
    this.drawPeople(s, ease, now); this.drawVehicles(s, ease); this.drawCars(s, ease); this.drawFires(s, now); this.drawLines(s); this.drawBoats(s, dt); this.drawCargo(s); this.drawRotors(s, now); this.drawScenes(s, ease, now); this.flyBlimp(s, now, dt); this.highlight(s); this.light(s, dt);
    for (const [k, q] of this.movers) if (q.seen !== this.frameNo) { q.mesh?.removeFromParent(); this.movers.delete(k); }
    if (this.frameNo % Math.max(1, Math.round((QUALITY[this.quality].every * RATE) / 60)) === 0) this.renderer.shadowMap.needsUpdate = true;
    this.film();
  }

  // ---- the blimp
  /** Flies past every few minutes, towing whichever goal is nearest to done. Its path is fixed when it sets off, so the map can be moved under it. */
  private flyBlimp(s: GameState, now: number, dt: number) {
    if (!this.flight) {
      if (ui.title) return;
      if (!this.still()) this.rest -= dt;
      const q = activeGoals(s).sort((a, b) => b.now / b.goal.target - a.now / a.goal.target)[0];
      if (this.rest > 0 || !q || guideNow(s) || ui.placing || ui.layer || ui.hand || ui.selection || ui.board) return;
      this.sendBlimp(...goalShout(q)); return;
    }
    const f = this.flight, { group: g, flag } = this.blimp!;
    // While a block is being chosen it climbs out of the way.
    f.rush = Math.max(0, Math.min(1, f.rush + (ui.placing || ui.layer ? dt : -dt) * 0.8)); f.gone += ((dt * f.far) / BLIMP.cross) * (1 + f.rush * 5);
    g.position.copy(f.from).addScaledVector(f.way, f.gone); g.position.y += Math.sin(now / 1300) * 0.5 + f.rush * 6; g.rotation.z = Math.sin(now / 1700) * 0.025;
    // The banner ripples from the rope to the tail, more and more.
    const p = flag.geometry.attributes.position as T.BufferAttribute;
    for (let i = 0; i < p.count; i++) { const along = (16 - p.getX(i)) / 32; p.setZ(i, Math.sin(now / 260 - along * 11) * (0.12 + along * 1.05) + Math.sin(now / 410 - along * 6) * along * 0.35); }
    p.needsUpdate = true; flag.geometry.computeVertexNormals();
    // Gone once its tail is off the screen, wherever the map has been moved to. If the map was moved right away from it, it just finishes its trip.
    const b = this.blimpBox!, lost = b.nose.x < 0 || Math.max(b.nose.y, b.tail.y) < -b.tall || Math.min(b.nose.y, b.tail.y) > this.height + b.tall;
    if (b.tail.x > this.width + 15 || (f.gone > f.far && lost) || f.gone > f.far * 4) { g.visible = false; this.flight = null; this.rest = BLIMP.rest; }
  }
  /** Where it is on the screen, from the tail of the banner to the nose, and half its height. */
  private get blimpBox() {
    if (!this.flight) return null;
    const g = this.blimp!.group, k = g.scale.x, at = (x: number) => this.project(g.position.x + Math.cos(g.rotation.y) * x * k, g.position.y, g.position.z - Math.sin(g.rotation.y) * x * k), tail = at(-43), nose = at(8);
    return { tail, nose, tall: ((nose.x - tail.x) / 51) * 3.6 };
  }
  /** How far down the screen it is, while it is there. */
  get blimpAt() { return this.blimpBox?.nose.y ?? null; }
  /** Labels are part of the page, so they would show on top of something that should be hiding them: the blimp, or a hot air balloon. */
  hides() {
    const b = this.blimpBox, balloons = ui.game.state.scenes.flatMap((c) => { const box = c.kind === 'balloon' && this.balloonBox(c.id); return box ? [box] : []; });
    if (!b && !balloons.length) return null;
    return (x: number, y: number) => {
      if (b) { const f = (x - b.tail.x) / (b.nose.x - b.tail.x); if (x > b.tail.x - 34 && x < b.nose.x + 34 && Math.abs(y - (b.tail.y + (b.nose.y - b.tail.y) * f)) < b.tall + 13) return true; }
      // The basket is much narrower than the balloon above it.
      return balloons.some((q) => y > q.top - 13 && y < q.foot + 13 && Math.abs(x - q.x) < q.wide * (y > q.foot - (q.foot - q.top) * 0.35 ? 0.5 : 1) + 30);
    };
  }
  /** Where a balloon is on the screen: its middle, top and foot, and half its width. */
  private balloonBox(id: number) {
    const m = this.movers.get(`s${id}`)?.mesh;
    if (!m) return null;
    const at = (x: number, y: number) => { const q = m.localToWorld(new T.Vector3(x, y, 0)); return this.project(q.x, q.y, q.z); }, foot = at(0, 0), top = at(0, BALLOON), side = at((BALLOON * 75) / 220, BALLOON * 0.66);
    return { x: (foot.x + top.x) / 2, top: top.y, foot: foot.y, wide: Math.abs(side.x - foot.x) };
  }
  private still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  sendBlimp(title: string, more: string) {
    if (!this.blimp) {
      const group = new T.Group(), f = this.fold('blimp', foldBlimp), ink = document.createElement('canvas').getContext('2d')!; ink.canvas.width = 1024; ink.canvas.height = 192;
      this.mesh(f.card, this.m.card, group); const map = new T.CanvasTexture(ink.canvas); map.colorSpace = T.SRGBColorSpace; map.anisotropy = 8;
      const flag = new T.Mesh(new T.PlaneGeometry(32, 6, 32, 1), new T.MeshLambertMaterial({ map, transparent: true, alphaTest: 0.5, side: T.DoubleSide, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: 0.25 })); flag.frustumCulled = false; flag.position.set(-26.5, 0, 0); flag.rotation.x = -0.45; flag.castShadow = true;
      const rope = new T.Mesh(new T.BoxGeometry(3.4, 0.14, 0.14), new T.MeshLambertMaterial({ color: '#fffdf5' })); rope.position.set(-9, 0, 0); group.add(flag, rope); this.scene.add(group); this.blimp = { group, ink, map, flag };
    }
    const { group, ink, map } = this.blimp, w = 1024, h = 192;
    ink.clearRect(0, 0, w, h); ink.beginPath(); for (const [x, y] of [[w, 0], [0, 0], [60, h / 2], [0, h], [w, h]]) ink.lineTo(x, y); ink.closePath(); ink.fillStyle = '#c0473c'; ink.fill(); ink.lineWidth = 20; ink.strokeStyle = '#fffdf5'; ink.stroke();
    ink.fillStyle = '#ffffff'; ink.textAlign = 'center'; ink.textBaseline = 'middle';
    const line = (text: string, y: number, size: number, font: string) => { do ink.font = font.replace('#', String(size)); while (ink.measureText(text).width > w - 190 && (size -= 3) > 20); ink.fillText(text, w / 2 + 24, y); };
    line(title, 70, 80, '400 #px "Lilita One", sans-serif'); line(more, 140, 56, '700 #px "Baloo 2", sans-serif'); map.needsUpdate = true;
    // Near enough to read at any zoom, without filling the screen.
    const size = Math.min(2.2, Math.max(0.6, (this.width < 700 ? 62 : 104) / this.view.unit)), high = BLIMP.high * Math.max(1, size);
    const at = (px: number) => { const r = this.cast(px, this.height * (this.width < 700 ? 0.3 : 0.2)), t = (high - r.origin.y) / r.direction.y; return r.origin.clone().addScaledVector(r.direction, t); };
    const a = at(0), b = at(this.width), way = b.clone().sub(a), wide = way.length(); way.normalize();
    group.scale.setScalar(size); group.rotation.y = this.view.turn; group.visible = true; group.position.copy(a);
    this.flight = { from: a.addScaledVector(way, -9 * size), way, far: wide + 52 * size, gone: 0, rush: 0 }; this.wake(1000);
  }

  // ---- pictures for the panels
  private studio: { scene: T.Scene; camera: T.PerspectiveCamera } | null = null;
  /** A picture of a building, as a data URL. */
  picture(def: string, level = 1, crop?: string, coat?: Coat): string {
    const key = `${def}:${level}:${crop ?? ''}${coatKey(coat)}`, known = this.pictures.get(key);
    if (known) return known;
    if (!this.studio) { const scene = new T.Scene(), sun = new T.DirectionalLight(LIGHTS.day.sun, 3); sun.position.set(-4, 8, 6); scene.add(sun, new T.HemisphereLight(LIGHTS.day.sky, LIGHTS.day.ground, 1.9)); this.studio = { scene, camera: new T.PerspectiveCamera(FOV, 1.25, 1, 300) }; }
    const { scene, camera } = this.studio, group = new T.Group(), v = def === 'fairground' ? 2 : 0, ride = def === 'bus' || def === 'subway' ? def : null, f = ride ? this.fold(`c${ride}0`, (m) => foldCar(m, ride, LINE_COLOURS[ride][0])) : this.fold(`b${def}:${level}:${v}${coatKey(coat)}`, (m) => foldStructure(m, def, level, v), 11 + v, dyeOf(coat)), farm = STRUCTURES[def]?.crops, pad = this.fold('pad', (m) => m.box(0, -0.4, 0, 7.4, 0.5, 7.4, C.walk).sheetAt(0, 0.11, 0, 6.6, 6.6, '#ffffff', MARK.grass));
    const body = this.mesh(f.card, this.m.card, group); if (ride && body) { body.scale.setScalar(1.7); body.rotation.y = 0.9; }
    this.mesh(f.cut, this.m.cut, group); this.mesh(pad.card, this.m.card, group);
    if (farm) { const c = (crop ?? farm[0]) as (typeof farm)[number], q = this.fold(`f${def}:${c}:3`, (m) => foldField(m, def, c, Array(def === 'mushroom' || def === 'pasture' ? 3 : 4).fill(3)), 5); this.mesh(q.card, this.m.card, group); this.mesh(q.cut, this.m.cut, group); }
    scene.add(group);
    const w = 260, h = 208, tall = Math.max(4, f.top), d = Math.max(11.5, tall * 1.28 + 5.2) / (2 * HALF_TAN), tilt = 0.5, turn = 0.5, keep = { night: uniforms.uNight.value, snow: uniforms.uSnow.value, season: uniforms.uSeason.value, grass: uniforms.uGrass.value.getHex(), water: uniforms.uWater.value.getHex() }, ratio = this.renderer.getPixelRatio();
    camera.position.set(Math.sin(turn) * Math.cos(tilt) * d, tall * 0.45 + Math.sin(tilt) * d, Math.cos(turn) * Math.cos(tilt) * d); camera.lookAt(0, tall * 0.45, 0);
    uniforms.uNight.value = 0; uniforms.uSnow.value = 0; uniforms.uSeason.value = 1; uniforms.uGrass.value.set(GRASS.spring); uniforms.uWater.value.set('#6fc0dc');
    // Drawn in a corner of the map, copied out, and painted over before the browser shows it. The map may be squeezed to nothing behind an open sheet.
    const small = this.canvas.width < w || this.canvas.height < h;
    if (small) this.renderer.setSize(Math.ceil(w / ratio) + 1, Math.ceil(h / ratio) + 1, false);
    this.renderer.setViewport(0, 0, w / ratio, h / ratio); this.renderer.setScissor(0, 0, w / ratio, h / ratio); this.renderer.setScissorTest(true); this.renderer.setClearColor(0, 0); this.renderer.clear(); this.renderer.render(scene, camera);
    const out = document.createElement('canvas'); out.width = w; out.height = h; out.getContext('2d')!.drawImage(this.canvas, 0, this.canvas.height - h, w, h, 0, 0, w, h);
    if (small) this.renderer.setSize(this.width, this.height, false);
    this.renderer.setScissorTest(false); this.renderer.setViewport(0, 0, this.width, this.height); group.removeFromParent();
    uniforms.uNight.value = keep.night; uniforms.uSnow.value = keep.snow; uniforms.uSeason.value = keep.season; uniforms.uGrass.value.setHex(keep.grass); uniforms.uWater.value.setHex(keep.water);
    queueMicrotask(() => this.render());
    const url = out.toDataURL(); this.pictures.set(key, url);
    return url;
  }
  // ---- portholes
  lenses: Set<Lens> = new Set();
  private peep = new T.PerspectiveCamera(FOV, 1, 2, 400);
  /** Films a porthole or two with each pose, in a corner of the map that is then painted over. Slower machines film less often. */
  private film() {
    const all = [...this.lenses], want = [30, 20, 10, 5][this.quality], most = Math.max(1, Math.round(want / RATE)), every = Math.max(1, Math.round(RATE / want));
    if (all.length && this.frameNo % every === 0) for (let i = 0; i < Math.min(most, all.length); i++) this.shoot(all[((this.frameNo / every) * most + i) % all.length]);
  }
  private shoot(lens: Lens) {
    const at = lens.aim(), { width: w } = lens.ink.canvas, ratio = this.renderer.getPixelRatio();
    if (!at || this.canvas.width < w || this.canvas.height < w) return;
    const wide = Math.max(at.wide, at.high * 1.25), d = wide / (2 * HALF_TAN), tilt = at.high > 2 ? 0.55 : 0.8, turn = this.view.turn, y = at.high * 0.45, c = this.peep;
    c.position.set(at.x + Math.sin(turn) * Math.cos(tilt) * d, y + Math.sin(tilt) * d, at.z + Math.cos(turn) * Math.cos(tilt) * d); c.lookAt(at.x, y, at.z); c.updateMatrixWorld();
    const r = this.renderer; r.setViewport(0, 0, w / ratio, w / ratio); r.setScissor(0, 0, w / ratio, w / ratio); r.setScissorTest(true); r.setClearColor(0x2f7f78, 1); r.clear();
    const shade = r.shadowMap.needsUpdate; r.shadowMap.needsUpdate = false; r.render(this.scene, c); r.shadowMap.needsUpdate = shade;
    lens.ink.drawImage(this.canvas, 0, this.canvas.height - w, w, w, 0, 0, w, w);
    r.setScissorTest(false); r.setViewport(0, 0, this.width, this.height); r.setClearColor(0, 0);
  }
  /** Where someone is drawn, which is a little behind where the rules have them. */
  whereIs(p: Person): { x: number; z: number } { const q = this.movers.get(p.ride?.car === undefined ? `p${p.id}` : `c${p.ride.car}`); return q ? { x: q.x, z: q.z } : { x: p.pos.x * PITCH, z: p.pos.y * PITCH }; }
  /** How high a building stands, even while it is folded down. */
  tallOf(id: number) { return Math.max(3, this.entries.get(id)?.top ?? 3); }

  /** What the last frame cost, for tests. */
  get cost() { const i = this.renderer.info; return { calls: i.render.calls, triangles: i.render.triangles, geometries: i.memory.geometries, quality: this.quality }; }
  dispose() { this.renderer.dispose(); this.renderer.forceContextLoss(); }
}
