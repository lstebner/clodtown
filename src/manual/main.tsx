import { render } from 'preact';
import { GAME } from '../ui/brand';
import { Booklet } from './Booklet';

document.title = `Instruction booklet | ${GAME.name}`;
render(<Booklet />, document.getElementById('manual')!);
