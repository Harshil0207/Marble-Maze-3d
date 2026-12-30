import R from '@dimforge/rapier3d-compat';
import { Game } from './game/Game.ts';
import { loadMaps } from './art/Materials.ts';

async function start() {
  const progress = document.querySelector('progress')!;
  const loaded = () => {
    progress.value += 1;
  };
  const [maps] = await Promise.all([
    loadMaps(loaded).catch(error => {
      console.warn('Optional board textures failed to load', error);
      return undefined;
    }),
    R.init().then(loaded).catch(error => {
      throw Error('Physics could not start. Allow WebAssembly and refresh. ' + String(error));
    }),
  ]);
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
    '<section class="dialog"><h2>Unable to start</h2><p></p><button class="bar primary">Retry</button></section>';
  ui.querySelector('p')!.textContent = error instanceof Error
    ? error.message.slice(0, 220)
    : 'The game could not load. Check the local server and refresh.';
  ui.querySelector('button')!.onclick = () => location.reload();
});
