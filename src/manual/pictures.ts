/**
 * Photographs of the game's own paper models, so a building in the manual always looks like the one in town. This doesn't use the map's
 * own `picture`, because the map loads a town to play, and the manual must never touch one.
 */
import * as T from 'three';
import { HALVES, STRUCTURES, WORLD, type Good } from '../sim';
import { LINE_COLOURS, SHIRTS } from '../ui/theme';
import { Model, MARK, PAPER, dice, makeMaterials, uniforms, type Folded } from '../ui/paper-kit';
import { foldCar, foldField, foldStructure } from '../ui/paper-models';

const W = 320, H = 256, FOV = 26, HALF_TAN = Math.tan((FOV * Math.PI) / 360), TILT = 0.5, TURN = 0.5;
export interface Shot { def: string; level?: number; crop?: Good }

/** Throws if the browser can't do 3D. */
export function openStudio() {
  const canvas = document.createElement('canvas'), renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setSize(W, H, false); renderer.setClearColor(0, 0);
  const m = makeMaterials(SHIRTS, Object.fromEntries(Object.entries(HALVES).map(([k, q]) => [k, q.twist.toUpperCase()])));
  // No street lamps in the studio, but the materials look for them.
  uniforms.uLamps.value = new T.DataTexture(new Uint8Array(4), 1, 1); uniforms.uLampArea.value.set(WORLD.c0, WORLD.r0, 1, 1); uniforms.uSeason.value = 1;
  const scene = new T.Scene(), sun = new T.DirectionalLight('#fff1d0', 3), camera = new T.PerspectiveCamera(FOV, W / H, 1, 300);
  sun.position.set(-4, 8, 6); scene.add(sun, new T.HemisphereLight('#b9d2ff', '#9a92ae', 1.9));
  return ({ def, level = 1, crop }: Shot): string => {
    const group = new T.Group(), ride = def === 'bus' || def === 'subway' ? def : null, used: Folded[] = [];
    const fold = (make: (q: Model) => unknown, seed = 1) => { const q = new Model(m.sheet, dice(seed)); make(q); const f = q.done(); used.push(f); for (const [g, mat] of [[f.card, m.card], [f.cut, m.cut]] as const) if (g) { const mesh = new T.Mesh(g, mat); group.add(mesh); if (ride && used.length === 1) { mesh.scale.setScalar(1.7); mesh.rotation.y = 0.9; } } return f; };
    const { top } = fold((q) => (ride ? foldCar(q, ride, LINE_COLOURS[ride][0]) : foldStructure(q, def, level, def === 'fairground' ? 2 : 0)), 11);
    fold((q) => q.box(0, -0.4, 0, 7.4, 0.5, 7.4, PAPER.walk).sheetAt(0, 0.11, 0, 6.6, 6.6, '#ffffff', MARK.grass));
    const grows = crop ?? STRUCTURES[def]?.crops?.[0];
    if (grows) fold((q) => foldField(q, def, grows, Array(def === 'mushroom' || def === 'pasture' ? 3 : 4).fill(3)), 5);
    const tall = Math.max(4, top), far = Math.max(11.5, tall * 1.28 + 5.2) / (2 * HALF_TAN);
    camera.position.set(Math.sin(TURN) * Math.cos(TILT) * far, tall * 0.45 + Math.sin(TILT) * far, Math.cos(TURN) * Math.cos(TILT) * far); camera.lookAt(0, tall * 0.45, 0);
    scene.add(group); renderer.render(scene, camera); group.removeFromParent();
    used.forEach((f) => { f.card?.dispose(); f.cut?.dispose(); });
    return canvas.toDataURL();
  };
}
