// A two-player port of generals/core/game.py. Cells use row-major indices.
const directions = [[-1, 0], [1, 0], [0, -1], [0, 1]];

export function createGame(grid, turnLimit = 500) {
  if (grid.length !== 12 || grid.some(row => row.length !== 12)) {
    throw new Error("Expected a 12 by 12 map");
  }
  const terrain = grid.flat();
  for (const general of [1, 2]) {
    if (terrain.filter(tile => tile === general).length !== 1) throw new Error("Missing or duplicate general");
  }
  if (!Number.isSafeInteger(turnLimit) || turnLimit < 1) throw new Error("Invalid turn limit");
  return {
    terrain, turnLimit, time: 0, winner: -1, done: false,
    owner: terrain.map(tile => tile === 1 || tile === 2 ? tile - 1 : -1),
    armies: terrain.map(tile => tile > 2 ? tile : Number(tile === 1 || tile === 2)),
  };
}

function index(row, col) {
  return row >= 0 && row < 12 && col >= 0 && col < 12 ? row * 12 + col : -1;
}

// Actions match the training simulator: [pass, row, column, direction, split].
function moveCells([pass, row, col, direction, split]) {
  const [dr, dc] = directions[direction];
  return {pass, source: index(row, col), target: index(row + dr, col + dc), split};
}

function priority(game, a, b) {
  if (a.pass || b.pass) return a.pass ? 1 : 0;
  const chaseA = a.target === b.source;
  const chaseB = b.target === a.source;
  if (chaseA !== chaseB) return Number(chaseB);
  const reinforceA = game.owner[a.target] === 0;
  const reinforceB = game.owner[b.target] === 1;
  if (reinforceA !== reinforceB) return Number(reinforceB);
  return Number(game.armies[b.source] > game.armies[a.source]);
}

function move(game, player, {pass, source, target, split}) {
  const {armies, owner, terrain} = game;
  if (pass || owner[source] !== player || target < 0 || terrain[target] === -2 || armies[source] < 2) return;
  const sent = split ? Math.floor(armies[source] / 2) : armies[source] - 1;
  armies[source] -= sent;
  if (owner[target] === player) {
    armies[target] += sent;
    return;
  }
  if (sent > armies[target]) {
    owner[target] = player;
    if (terrain[target] === 1 || terrain[target] === 2) game.winner = player;
  }
  armies[target] = Math.abs(armies[target] - sent);
}

// Advance in place. Both actions are chosen from the board before this call.
export function step(game, actions) {
  if (game.done) return game;
  const moves = actions.map(moveCells);
  const first = priority(game, ...moves);
  move(game, first, moves[first]);
  move(game, 1 - first, moves[1 - first]);
  game.time++;
  for (let i = 0; i < game.owner.length; i++) {
    if (game.owner[i] < 0) continue;
    if (game.winner >= 0) game.owner[i] = game.winner;
    else {
      if (game.time % 2 === 0 && game.terrain[i] > 0) game.armies[i]++;
      if (game.time % 50 === 0) game.armies[i]++;
    }
  }
  game.done = game.winner >= 0 || game.time >= game.turnLimit;
  return game;
}

export function observe(game, player, fullBoard = false) {
  const visible = Array(144).fill(fullBoard);
  const land = [0, 0], army = [0, 0];
  game.owner.forEach((owner, i) => {
    if (owner < 0) return;
    land[owner]++;
    army[owner] += game.armies[i];
    if (owner !== player) return;
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        const cell = index(Math.floor(i / 12) + dr, i % 12 + dc);
        if (cell >= 0) visible[cell] = true;
      }
    }
  });
  const map = predicate => game.terrain.map((tile, i) => predicate(tile, i));
  return {
    armies: map((_, i) => visible[i] ? game.armies[i] : 0),
    generals: map((t, i) => visible[i] && (t === 1 || t === 2)),
    cities: map((t, i) => visible[i] && t > 2),
    mountains: map((t, i) => visible[i] && t === -2),
    neutral_cells: map((t, i) => visible[i] && t !== -2 && game.owner[i] < 0),
    owned_cells: map((_, i) => game.owner[i] === player),
    opponent_cells: map((_, i) => visible[i] && game.owner[i] === 1 - player),
    fog_cells: map((t, i) => !visible[i] && t !== -2 && t <= 2),
    structures_in_fog: map((t, i) => !visible[i] && (t === -2 || t > 2)),
    owned_land_count: land[player], owned_army_count: army[player],
    opponent_land_count: land[1 - player], opponent_army_count: army[1 - player],
    timestep: game.time,
  };
}
