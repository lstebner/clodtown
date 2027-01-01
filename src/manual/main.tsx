import { render } from 'preact';
import '@fontsource/baloo-2/500.css';
import '@fontsource/baloo-2/700.css';
import '@fontsource/baloo-2/800.css';
import '@fontsource/lilita-one/400.css';
import '@fontsource/overpass/700.css';
import '@fontsource/overpass/800.css';
import './manual.css';
import { GAME } from '../ui/brand';
import { Booklet } from './Booklet';

document.title = `Instruction booklet | ${GAME.name}`;
render(<Booklet />, document.getElementById('manual')!);
