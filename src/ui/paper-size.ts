/** Kept apart from the 3D code so that using it doesn't load the 3D library. */
/** How wide a block is in the papercraft world, where a person is a little under 2. */
export const PITCH = 10;
/** How many times a second the town moves, at most. Infinity is every time the screen refreshes. The camera always moves as smoothly as the screen allows. */
export const POSES = 30;
/** When the pose after this one is due, or null if the one before still has time to go. Keeps to the beat, rather than adding up small delays. */
export function nextPose(now: number, due: number, poses = POSES): number | null {
  // Screens don't refresh on the beat, so the refresh nearest to it will do.
  if (now < due - 4) return null;
  const gap = 1000 / poses;
  return now - due > gap ? now + gap : due + gap;
}
/** Block sizes on screen, in pixels, that the player can zoom between. */
export const SIZE = { min: 26, max: 330 };
/** How far the camera may tilt and turn. People and trees are flat, so it stays roughly in front. */
export const TILT = { min: 0.5, max: 1.25, start: 0.76 }, TURN = 0.6;
