import './styles/tokens.css';
import './styles/base.css';
import './styles/components.css';
import './styles/screens.css';

import { route, startRouter } from './router';
import { initTheme } from './theme';
import { gameScreen } from './ui/screens/game';
import { homeScreen } from './ui/screens/home';
import { mapScreen } from './ui/screens/map';
import { resultsScreen } from './ui/screens/results';
import { setupScreen } from './ui/screens/setup';
import { statsScreen } from './ui/screens/stats';

initTheme();

route('/', homeScreen);
route('/setup', setupScreen);
route('/play', gameScreen);
route('/results', resultsScreen);
route('/stats', statsScreen);
route('/map', mapScreen);

startRouter(document.getElementById('app')!);

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => {});
  });
}
