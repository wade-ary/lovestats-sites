import {simulate} from './simulate.mjs';
const el = id => document.getElementById(id);
let names = [];
const tiles = Array.from({length:144}, () => el('board').appendChild(document.createElement('span')));
let frames, result, timer, replayCount;
function pause() {
  clearInterval(timer);
  timer = null;
  el('play').textContent = 'Play';
}
function render() {
  if (!frames) return;
  const turn = Number(el('scrub').value);
  renderBoard(turn,el('player').value);
  const phase = turn === frames.length ? 'Final board after turn ' + result.turns : 'Turn ' + turn + ' of ' + result.turns;
  el('turn').textContent = 'Game 1 of ' + replayCount + ' · ' + phase;
  el('result').textContent = turn === frames.length ? (result.winner < 0 ? 'Draw' : names[result.winner] + ' wins') : '';
}
function renderBoard(turn,perspective) {
  const frame = frames[turn - 1];
  const both = perspective === 'both';
  const player = both ? 0 : Number(perspective);
  const view = both ? frame.fullView : frame.views[player];
  const moves = [];
  if (!frame.decisions.length) {
    for (const seat of [0,1]) el('reason-' + seat).hidden = true;
  }
  frame.decisions.forEach(({action,reason},seat) => {
    const line = el('reason-' + seat);
    line.hidden = !both && seat !== player;
    if (line.hidden) return;
    const [pass,row,col,direction] = action;
    line.textContent = names[seat] + ' · ' + (pass ? 'Wait. ' : '') + reason;
    line.dataset.seat = seat;
    if (!pass) {
      const source = row * 12 + col;
      moves.push({source,target:source + [-12,12,-1,1][direction],direction});
    }
  });
  tiles.forEach((tile,i) => {
    let kind = 'neutral', mark = '', count = '';
    if (view.fog_cells[i]) kind = 'fog';
    else if (view.structures_in_fog[i]) {kind = 'hidden'; mark = '?';}
    else {
      if (view.owned_cells[i] || view.opponent_cells[i]) {
        const owner = view.owned_cells[i] ? player : 1 - player;
        kind = owner ? 'hunter' : 'grabber';
      }
      if (view.generals[i]) mark = '♛';
      else if (view.cities[i]) mark = '▣';
      else if (view.mountains[i]) mark = '▲';
      if (view.armies[i] || view.owned_cells[i] || view.opponent_cells[i]) count = String(view.armies[i]);
    }
    tile.className = 'tile ' + kind + (moves.some(move => move.target === i) ? ' target' : '');
    tile.textContent = count;
    if (mark) tile.appendChild(document.createElement('small')).textContent = mark;
    for (const move of moves) {
      if (move.source === i) tile.appendChild(document.createElement('b')).textContent = ['↑','↓','←','→'][move.direction];
    }
  });
  el('board').setAttribute('aria-label', (both ? 'Full board' : names[player]) + (turn === frames.length ? ' after turn ' : ' before turn ') + frame.turn);
}
el('player').onchange = render;
el('scrub').oninput = () => {pause(); render();};
el('end').onclick = () => {pause(); el('scrub').value = frames.length; render();};
function play() {
  if (Number(el('scrub').value) === frames.length) el('scrub').value = 1;
  render();
  el('play').textContent = 'Pause';
  timer = setInterval(() => {
    el('scrub').stepUp();
    render();
    if (Number(el('scrub').value) === frames.length) pause();
  }, 250 / Number(el('speed').value));
};
el('play').onclick = () => timer ? pause() : play();
el('speed').onchange = () => {if (timer) {pause(); play();}};
const labels = {landGrabber:'Land Grabber', generalHunter:'General Hunter', randomWalker:'Random Walker'};
for (const id of ['first','second']) {
  for (const [value, name] of Object.entries(labels)) el(id).add(new Option(name, value));
}
el('second').value = 'generalHunter';
function syncOpponents() {
  const options = [...el('second').options];
  options.forEach(option => option.disabled = option.value === el('first').value);
  if (el('second').selectedOptions[0].disabled) el('second').value = options.find(o => !o.disabled).value;
}
el('first').onchange = syncOpponents;
syncOpponents();
async function run(event) {
  event?.preventDefault();
  if (el('run').disabled) return;
  pause();
  const pair = [el('first').value, el('second').value];
  const count = Number(el('count').value);
  el('summary').textContent = 'Running ' + count + (count === 1 ? ' game…' : ' games…');
  el('run').disabled = true;
  const request = {pair,count,seed:crypto.getRandomValues(new Uint32Array(1))[0]};
  try {
    const data = await runSimulation(request);
    pause();
    ({frames,result} = data);
    replayCount = count;
    names = pair.map(id => labels[id]);
    for (const option of el('player').options) {
      if (option.value !== 'both') option.textContent = names[Number(option.value)];
    }
    el('scrub').max = frames.length;
    el('scrub').value = 1;
    el('play').disabled = el('end').disabled = false;
    el('summary').textContent = names[0] + ' wins: ' + data.wins[0] + ' · ' + names[1] + ' wins: ' + data.wins[1] +
      ' · Draws: ' + data.draws + ' · Simulation: ' + (data.ms / 1000).toFixed(2) + ' s';
    render();
    if (event) updateStandings(pair,data.outcomes);
    else el('summary').textContent += ' · Unrated demo';
  } catch (error) {
    el('summary').textContent = 'Match failed: ' + error.message;
    if (!frames) el('turn').textContent = 'Match unavailable';
  } finally {el('run').disabled = false;}
}
async function runSimulation(request) {
  if (request.count === 1) return simulate(request);
  let worker;
  try {
    worker = new Worker(new URL('worker.mjs', import.meta.url), {type:'module'});
    return await new Promise((resolve,reject) => {
      worker.onmessage = ({data}) => data.error ? reject(new Error(data.error)) : resolve(data);
      worker.onerror = reject;
      worker.postMessage(request);
    });
  } catch {
    return simulate(request,true);
  } finally {worker?.terminate();}
}
el('count').onchange = () => {
  el('run').textContent = el('count').value === '100' ? 'New 100-game series' : 'New game';
};
const storageKey = 'love-stats-generals-elo-v1';
function freshStandings() {
  return {agents:Object.fromEntries(Object.keys(labels).map(id => [id,{rating:1500,games:0,delta:0}])),example:''};
}
let standings = freshStandings();
function restore() {
  try {
    const value = JSON.parse(localStorage.getItem(storageKey));
    if (Object.keys(labels).every(id => Number.isFinite(value?.agents?.[id]?.rating) &&
      Number.isInteger(value.agents[id].games) && Number.isFinite(value.agents[id].delta))) standings = value;
  } catch { /* Session-only ratings remain available. */ }
}
function showStandings() {
  const table = el('ratings');
  table.replaceChildren();
  for (const id of Object.keys(labels).sort((a,b) => standings.agents[b].rating - standings.agents[a].rating)) {
    const {rating,games,delta} = standings.agents[id];
    const row = table.insertRow();
    for (const value of [labels[id],Math.round(rating),delta > 0 ? '+' + delta : delta,games]) row.insertCell().textContent = value;
  }
  el('example').textContent = standings.example;
}
function saveStandings() {
  try {localStorage.setItem(storageKey,JSON.stringify(standings));}
  catch {el('storage-status').textContent = 'Ratings are available for this session only.';}
  showStandings();
}
function updateStandings(pair,outcomes) {
  restore();
  const [a,b] = pair.map(id => standings.agents[id]);
  const before = [a.rating,b.rating].map(Math.round);
  for (const agent of Object.values(standings.agents)) agent.delta = 0;
  outcomes.forEach((winner,index) => {
    const expected = 1 / (1 + 10 ** ((b.rating - a.rating) / 400));
    const score = winner < 0 ? 0.5 : Number(winner === 0);
    const change = 24 * (score - expected);
    if (index === 0) {
      const outcome = winner < 0 ? 'drew' : winner === 0 ? 'won' : 'lost';
      standings.example = 'Game 1 of your last run: ' + labels[pair[0]] + ' ' + outcome + ' against ' +
        labels[pair[1]] + '. Its expected score was ' + expected.toFixed(3) + ' and its actual score was ' +
        score + ', so its rating changed by ' + (change >= 0 ? '+' : '') + change.toFixed(1) + ' points.';
    }
    a.rating += change;
    b.rating -= change;
    a.games++;
    b.games++;
  });
  a.delta = Math.round(a.rating) - before[0];
  b.delta = Math.round(b.rating) - before[1];
  saveStandings();
}
restore();
showStandings();
el('reset').onclick = () => {standings = freshStandings();saveStandings();};
el('setup').onsubmit = run;
run();
