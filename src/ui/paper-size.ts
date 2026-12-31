/** Kept apart from the 3D code so that using it doesn't load the 3D library. */
/** How wide a block is in the papercraft world, where a person is a little under 2. */
export const PITCH = 10;
/** Block sizes on screen, in pixels, that the player can zoom between. */
export const SIZE = { min: 26, max: 330 };
/** How far the camera may tilt and turn. People and trees are flat, so it stays roughly in front. */
export const TILT = { min: 0.5, max: 1.25, start: 0.76 }, TURN = 0.6;
