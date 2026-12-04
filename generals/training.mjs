import {createGame, step} from './game.mjs';
import {playMatch} from './match.mjs';

// Illustrate a batched step with three independent, reproducible match traces.
export function initTraining(grid) {
  const byId = id => document.getElementById(id);
  const boards = [3, 18, 42].map((seed, index) => {
    const actions = [];
    playMatch(grid, seed, frame => actions.push(frame.decisions.map(d => d.action)));
    // Start after the opening waits so that a single step shows active play.
    const game = createGame(grid);
    for (let t = 0; t < 24 + index * 4; t++) step(game, actions[t]);
    const figure = document.createElement('figure');
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 120;
    const caption = document.createElement('figcaption');
    figure.append(canvas, caption);
    byId('training-boards').append(figure);
    return {game, actions, canvas, caption, index};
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
  byId('advance-batch').onclick = () => {
    let active = 0;
    for (const board of boards) {
      if (!board.game.done) step(board.game, board.actions[board.game.time]);
      paint(board);
      if (!board.game.done) active++;
    }
    byId('advance-batch').disabled = !active;
  };
  let batch = 1;
  byId('swap-buffer').onclick = () => {
    batch++;
    byId('buffer-a').textContent = batch % 2 ? 'Train on batch ' + batch : 'Stage batch ' + (batch + 1);
    byId('buffer-b').textContent = batch % 2 ? 'Stage batch ' + (batch + 1) : 'Train on batch ' + batch;
  };
}

initTraining([[-2,-2,0,0,0,0,0,0,0,0,0,0],[0,0,0,0,-2,2,0,45,0,0,0,-2],[0,0,0,-2,-2,0,0,42,0,0,0,0],[0,0,0,0,0,0,-2,0,0,0,1,0],[-2,0,0,0,0,0,0,-2,-2,0,-2,0],[0,-2,0,0,0,0,0,0,0,0,0,0],[0,0,0,0,0,-2,-2,0,0,0,-2,0],[0,0,0,44,0,0,0,0,-2,0,0,0],[0,0,0,-2,0,0,-2,0,0,0,0,0],[-2,0,0,0,43,0,0,-2,0,0,-2,0],[0,0,0,0,0,0,0,0,0,0,0,-2],[-2,0,0,0,0,-2,-2,0,0,-2,0,-2]]);
