/** What the page runs first. Everything else expects the saved towns to be there already, so it waits until they have been read. */
import '@fontsource/baloo-2/500.css';
import '@fontsource/baloo-2/700.css';
import '@fontsource/baloo-2/800.css';
import '@fontsource/lilita-one/400.css';
import '@fontsource/overpass/700.css';
import '@fontsource/overpass/800.css';
import '@fontsource/overpass-mono/400.css';
import '@fontsource/overpass-mono/700.css';
import './style.css';
import './title.css';
import { openSaves } from './saves';

void openSaves().then(() => import('./main'));
