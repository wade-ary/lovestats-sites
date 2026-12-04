// Neighbors in the simulator's tie-breaking order: up, down, left, right.
const neighbors = Array.from({length: 144}, (_, i) => [
  i >= 12 ? i - 12 : -1, i < 132 ? i + 12 : -1,
  i % 12 > 0 ? i - 1 : -1, i % 12 < 11 ? i + 1 : -1,
]);

function decision(cell, direction, split, rule, reason) {
  return {action: [0, Math.floor(cell / 12), cell % 12, direction, Number(split)], rule, reason};
}

function wait(reason) {
  return {action: [1, 0, 0, 0, 0], rule: 'wait', reason};
}

export function expansionChoices(obs) {
  const choices = [];
  for (let i = 0; i < neighbors.length; i++) {
    const army = obs.armies[i];
    if (!obs.owned_cells[i] || army < 2) continue;
    neighbors[i].forEach((target, direction) => {
      if (target < 0 || obs.mountains[target]) return;
      let multiplier = 1;
      if (obs.opponent_cells[target]) multiplier = 20;
      else if (obs.neutral_cells[target]) multiplier = 10;
      const weight = army > obs.armies[target] + 1 ? army * multiplier : 0;
      choices.push({i, direction, weight, multiplier});
    });
  }
  return choices;
}

export function landGrabber(obs, random) {
  const choices = expansionChoices(obs);
  const total = choices.reduce((sum, choice) => sum + choice.weight, 0);
  if (!choices.length) return wait('No owned tile has enough troops and an open neighbor.');
  if (!total) {
    const {i, direction} = choices[Math.floor(random() * choices.length)];
    return decision(i, direction, false, 'uniform', 'All moves scored zero, so I drew a legal move at random.');
  }
  let draw = random() * total;
  for (const {i, direction, weight, multiplier} of choices) {
    draw -= weight;
    if (draw < 0) {
      const type = {1: 'reinforcement', 10: 'neutral capture', 20: 'enemy capture'}[multiplier];
      return decision(i, direction, false, 'weighted', 'I drew a ' + type + ' with weight ' +
        weight + ' (' + obs.armies[i] + ' troops × ' + multiplier + ') out of ' + total + '.');
    }
  }
  throw new Error('Expected a random draw in [0, 1)');
}

function distances(passable, sources) {
  const result = Array(144).fill(Infinity);
  const queue = [...sources];
  for (const cell of sources) result[cell] = 0;
  for (let k = 0; k < queue.length; k++) {
    const cell = queue[k];
    for (const next of neighbors[cell]) {
      if (next < 0 || !passable[next] || result[next] !== Infinity) continue;
      result[next] = result[cell] + 1;
      queue.push(next);
    }
  }
  return result;
}

export function generalHunter(obs) {
  const cells = neighbors.map((_, i) => i);
  const general = cells.find(i => obs.generals[i] && obs.owned_cells[i]);
  const passable = cells.map(i => !obs.mountains[i] && !obs.structures_in_fog[i] &&
    (!obs.cities[i] || obs.owned_cells[i]));
  const enemyGeneral = cells.find(i => obs.generals[i] && obs.opponent_cells[i]);
  let goals = cells.filter(i => obs.opponent_cells[i] && !obs.cities[i]);
  let goalName = 'visible enemy land';
  if (enemyGeneral !== undefined) {
    goals = [enemyGeneral];
    goalName = 'the enemy general';
  } else if (!goals.length) {
    const homeDistance = distances(passable, [general]);
    const open = cells.filter(i => passable[i] && !obs.owned_cells[i] && Number.isFinite(homeDistance[i]));
    const fog = open.filter(i => obs.fog_cells[i]);
    const candidates = fog.length ? fog : open;
    const farthest = Math.max(...candidates.map(i => homeDistance[i]));
    goals = candidates.filter(i => homeDistance[i] === farthest);
    goalName = fog.length ? 'unexplored ground' : 'open ground';
  }
  const distance = distances(passable, goals);
  let capture, feed, advance;
  for (const i of cells) {
    if (!obs.owned_cells[i] || obs.armies[i] < 2) continue;
    let best = distance[i], direction = -1;
    neighbors[i].forEach((next, d) => {
      if (next >= 0 && passable[next] && distance[next] < best) {
        direction = d;
        best = distance[next];
      }
    });
    if (direction < 0) continue;
    const move = {i, direction, army: obs.armies[i]};
    if (enemyGeneral !== undefined && distance[i] === 1 && move.army - 1 > obs.armies[enemyGeneral]) {
      if (!capture || move.army > capture.army) capture = move;
    }
    if (i === general && move.army >= 8) feed = move;
    if (i !== general && (!advance || move.army > advance.army)) advance = move;
  }
  if (capture) return decision(capture.i, capture.direction, false, 'capture', 'I can take the enemy general with ' + (capture.army - 1) + ' troops against ' + obs.armies[enemyGeneral] + '.');
  if (feed) return decision(feed.i, feed.direction, true, 'feed', 'My general has ' + feed.army + ' troops, so I sent half toward ' + goalName + '.');
  if (advance) return decision(advance.i, advance.direction, false, 'advance', 'My strongest stack that can advance has ' + advance.army + ' troops. It moved toward ' + goalName + '.');
  return wait('My general has ' + obs.armies[general] + ' troops. No reinforcement or advance toward ' + goalName + ' is available.');
}

export function randomWalker(obs, random) {
  const legal = [];
  for (let cell = 0; cell < neighbors.length; cell++) {
    if (!obs.owned_cells[cell] || obs.armies[cell] < 2) continue;
    neighbors[cell].forEach((next, direction) => {
      if (next >= 0 && !obs.mountains[next] && legal.length < 100) legal.push([cell, direction]);
    });
  }
  if (!legal.length) return wait('No legal moves available.');
  if (random() < 0.05) return wait('I drew a random wait.');
  const [cell, direction] = legal[Math.floor(random() * legal.length)];
  return decision(cell, direction, random() < 0.25, 'random', 'I sampled a legal move uniformly.');
}
