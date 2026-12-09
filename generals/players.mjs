import {createGame, observe} from './game.mjs';
import {expansionChoices, generalHunter, landGrabber, randomWalker} from './agents.mjs';

const practiceEl = id => document.getElementById(id);
const origin = 65;
const policies = {generalHunter, landGrabber, randomWalker};
const descriptions = {
  landGrabber: 'Land Grabber draws a move by weight. A capturable neutral tile gets 10× the source army’s weight, and a capturable enemy tile gets 20×.',
  generalHunter: 'Hunter takes an immediate general capture first. Otherwise it can send half its general’s troops forward once it has eight, or advance another stack toward its target.',
  randomWalker: 'Walker waits 5% of the time. Otherwise it draws a legal move uniformly and has a 25% chance to send half.'
};
let position;
function showPosition(target) {
  const board = practiceEl('practice-board');
  board.replaceChildren();
  for (let row = 4; row <= 6; row++) {
    for (let col = 3; col <= 7; col++) {
      const i = row * 12 + col;
      const tile = document.createElement('span');
      const kind = position.fog_cells[i] ? 'fog' : position.owned_cells[i] ? 'grabber' : position.opponent_cells[i] ? 'hunter' : 'neutral';
      tile.className = 'tile ' + kind + (i === target ? ' target' : '');
      tile.textContent = position.mountains[i] ? '▲' : (position.generals[i] ? '♛ ' : '') + (position.armies[i] || '');
      board.appendChild(tile);
    }
  }
}
function resetPosition() {
  const grid = Array.from({length:12}, () => Array(12).fill(0));
  grid[5][5] = 1;
  grid[10][10] = 2;
  grid[4][5] = grid[6][5] = -2;
  const game = createGame(grid);
  const hunter = practiceEl('practice-agent').querySelector(':checked').value === 'generalHunter';
  practiceEl('hunter-variation').hidden = !hunter;
  game.armies[origin] = hunter && practiceEl('practice-army').checked ? 7 : 8;
  game.owner[origin + 1] = 0;
  game.armies[origin + 1] = 1;
  game.owner[origin + 2] = 1;
  game.armies[origin + 2] = 2;
  position = observe(game,0);
  practiceEl('practice-rule').textContent = descriptions[practiceEl('practice-agent').querySelector(':checked').value];
  practiceEl('practice-answer').textContent = '';
  practiceEl('draw-again').hidden = true;
  showPosition();
}
function reveal(guess) {
  const id = practiceEl('practice-agent').querySelector(':checked').value;
  const {action, reason} = policies[id](position, Math.random);
  const actual = action[0] ? 'wait' : action[3] === 2 ? 'west' : 'east';
  showPosition(actual === 'wait' ? origin : origin + (actual === 'west' ? -1 : 1));
  let explanation = (guess ? 'You chose ' + guess + '. ' : '') + 'Agent chose ' + actual + '. ' + reason;
  if (id === 'landGrabber') {
    explanation += ' Move weights: ' + expansionChoices(position).map(c =>
      (c.direction === 2 ? 'west ' : 'east ') + c.weight).join(', ') + '.';
  }
  practiceEl('practice-answer').textContent = explanation;
  practiceEl('draw-again').hidden = id === 'generalHunter';
}
practiceEl('guesses').onclick = event => {if (event.target.matches('button')) reveal(event.target.value);};
practiceEl('draw-again').onclick = () => reveal();
practiceEl('practice-agent').onchange = () => {
  practiceEl('practice-army').checked = false;
  resetPosition();
};
practiceEl('practice-army').onchange = resetPosition;
resetPosition();
