/** Every page of the booklet, in the order it is bound. */
import { BACK } from './back';
import { BUILD } from './building';
import { GOODS_PAGES } from './goods';
import { GROW } from './growing';
import { bind, type PageDef } from './kit';
import { PEOPLE } from './people';
import { PLACES } from './places';
import { SEALED } from './sealed';
import { START } from './start';

export const PAGES: PageDef[] = [...START, ...BUILD, ...PEOPLE, ...GOODS_PAGES, ...GROW, ...PLACES, ...SEALED, ...BACK];
bind(PAGES);
