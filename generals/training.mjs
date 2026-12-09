import {createGame, observe, step} from './game.mjs';
import {landGrabber, generalHunter} from './agents.mjs';


export function initTraining(grid) {
  const byId = id => document.getElementById(id);
  const boards = Array.from({length: 24}, (_, index) => {
    const game = createGame(grid);
    const figure = document.createElement('figure');
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 120;
    const caption = document.createElement('figcaption');
    figure.append(canvas, caption);
    byId('training-boards').append(figure);
    return {game, canvas, caption, index};
  });
  function paint({game, canvas, caption, index}) {
    const ctx = canvas.getContext('2d');
    game.owner.forEach((owner, i) => {
      const x = (i % 12) * 10, y = Math.floor(i / 12) * 10;
      ctx.fillStyle = owner === 0 ? '#a691cb' : owner === 1 ? '#92b85b' :
        game.terrain[i] === -2 ? '#455c51' : '#e4eadd';
      ctx.fillRect(x,y,9,9);
      if (game.terrain[i] === 1 || game.terrain[i] === 2) {
        ctx.fillStyle = '#20332c';
        ctx.fillRect(x + 3,y + 3,3,3);
      }
    });
    caption.textContent = 'Game ' + (index + 1) + ' · Turn ' + game.time;
    canvas.setAttribute('aria-label', caption.textContent);
  }
  boards.forEach(paint);
  let turns = 0;
  let timer;
  let visible = false;
  let playing = !matchMedia('(prefers-reduced-motion: reduce)').matches;
  function advance() {
    for (const board of boards) {
      if (board.game.done) board.game = createGame(grid);
      const game = board.game;
      step(game, [landGrabber(observe(game, 0), Math.random).action,
                  generalHunter(observe(game, 1), Math.random).action]);
      paint(board);
    }
    turns += boards.length;
    byId('batch-total').textContent = turns.toLocaleString() + ' board turns';
  }
  function syncPlayback() {
    clearInterval(timer);
    byId('batch-play').textContent = playing ? 'Pause games' : 'Play games';
    if (playing && visible && !document.hidden) timer = setInterval(advance, 100);
  }
  byId('batch-play').onclick = () => { playing = !playing; syncPlayback(); };
  byId('advance-batch').onclick = () => { playing = false; syncPlayback(); advance(); };
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    syncPlayback();
  }).observe(byId('training-boards'));
  document.addEventListener('visibilitychange', syncPlayback);
  syncPlayback();
  let batch = 1;
  byId('swap-buffer').onclick = () => {
    batch++;
    byId('buffer-a').textContent = batch % 2 ? 'Train on batch ' + batch : 'Stage batch ' + (batch + 1);
    byId('buffer-b').textContent = batch % 2 ? 'Stage batch ' + (batch + 1) : 'Train on batch ' + batch;
  };
}

initTraining([[-2,-2,0,0,0,0,0,0,0,0,0,0],[0,0,0,0,-2,2,0,45,0,0,0,-2],[0,0,0,-2,-2,0,0,42,0,0,0,0],[0,0,0,0,0,0,-2,0,0,0,1,0],[-2,0,0,0,0,0,0,-2,-2,0,-2,0],[0,-2,0,0,0,0,0,0,0,0,0,0],[0,0,0,0,0,-2,-2,0,0,0,-2,0],[0,0,0,44,0,0,0,0,-2,0,0,0],[0,0,0,-2,0,0,-2,0,0,0,0,0],[-2,0,0,0,43,0,0,-2,0,0,-2,0],[0,0,0,0,0,0,0,0,0,0,0,-2],[-2,0,0,0,0,-2,-2,0,0,-2,0,-2]]);
