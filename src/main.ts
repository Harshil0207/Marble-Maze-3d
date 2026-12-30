import R from '@dimforge/rapier3d-compat';
import { Game } from './game/Game.ts';
import { loadMaps } from './art/Materials.ts';

async function start() {
  if (!window.WebGL2RenderingContext)
    throw Error('This game needs WebGL 2. Enable hardware acceleration and retry.');
  const progress = document.querySelector('progress')!;
  const loaded = () => {
    progress.value += 1;
  };
  const [maps] = await Promise.all([loadMaps(loaded), R.init().then(loaded)]);
  document.querySelector('#loading')!.textContent = 'Polishing the marble…';
  const game = new Game(maps);
  if (import.meta.env.DEV && new URLSearchParams(location.search).has('debug')) {
    Object.assign(window, { mazeGame: game });
    void import('./physics/debug.ts').then(({ inspect }) => inspect(game));
  }
  if (import.meta.env.PROD && /^https?:$/.test(location.protocol) && 'serviceWorker' in navigator)
    navigator.serviceWorker.register('./sw.js').catch(() => game.notify('Offline cache unavailable.'));
}
start().catch((error) => {
  console.error(error);
  const ui = document.querySelector('main')!;
  ui.innerHTML =
    '<section class="dialog"><h2>Unable to start</h2><p>Check that WebGL 2 is enabled and game files are available.</p><button class="bar primary">Retry</button></section>';
  ui.querySelector('button')!.onclick = () => location.reload();
});
