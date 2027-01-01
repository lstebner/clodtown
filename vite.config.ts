import { defineConfig } from 'vite';
// base './' lets the built game run from any folder. JSX settings come from tsconfig.json.
// The manual is a page of its own, so that it can be read beside the game.
export default defineConfig({ base: './', build: { rolldownOptions: { input: ['index.html', 'manual.html'] } } });
