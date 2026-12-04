import {createGame, observe, step} from './game.mjs';
import {landGrabber, generalHunter} from './agents.mjs';

export function playMatch(grid, seed = 42, onTurn, bots = [landGrabber, generalHunter], onFinish) {
  let randomState = seed >>> 0;
  function random() {
    randomState = (Math.imul(1664525, randomState) + 1013904223) >>> 0;
    return randomState / 4294967296;
  }
  const game = createGame(grid);
  const moves = [0, 0], waits = [0, 0];
  while (!game.done) {
    const views = [observe(game, 0), observe(game, 1)];
    const decisions = bots.map((bot, i) => bot(views[i], random));
    onTurn?.({turn: game.time + 1, views, decisions, fullView: observe(game, 0, true)});
    decisions.forEach(({action}, player) => {
      if (action[0]) waits[player]++;
      else moves[player]++;
    });
    step(game, decisions.map(d => d.action));
  }
  onFinish?.({turn: game.time, views: [observe(game, 0), observe(game, 1)], fullView: observe(game, 0, true), decisions: []});
  return {winner: game.winner, turns: game.time, moves, waits};
}
