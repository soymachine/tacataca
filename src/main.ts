import '@fontsource/bowlby-one/latin-400.css';
import '@fontsource/nunito/latin-700.css';
import '@fontsource/nunito/latin-800.css';
import './ui/style.css';
import { loadCast } from './game/cast';
import { loadEusebio } from './game/eusebio';
import { Game } from './game/game';
import { initPhysics } from './game/physics';
import { Screens } from './ui/screens';

const app = document.querySelector<HTMLElement>('#app');
if (!app) throw new Error('Falta #app');
const screens = new Screens(app);

try {
  // La fuente se usa también en los carteles pintados dentro de la escena.
  const [eusebio, cast] = await Promise.all([loadEusebio(), loadCast(), initPhysics(), document.fonts.load('20px "Bowlby One"')]);
  new Game(app, screens, eusebio, cast);
  screens.ready();
} catch (error) {
  console.error(error);
  screens.fail();
}
