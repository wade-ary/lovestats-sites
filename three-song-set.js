'use strict';
const el = id => document.getElementById(id);
const tracks = JSON.parse(el('playlist').textContent).tracks;
const titles = new Map(tracks.map(t => [t.spotify_id, t.title]));
const slots = ['Opener', 'Middle', 'Closer'];
const headings = ['Pick three distinct tracks', 'Put those tracks in running order',
  'Let a track play again', 'Put those plays in running order'];
const totals = ['120 possible trios across all 10 tracks.', '720 possible queues across all 10 tracks.',
  '220 possible selections across all 10 tracks.', '1,000 possible queues across all 10 tracks.'];
const math = [
  '10 × 9 × 8 counts each trio six times, once for each running order. Divide 720 by 6 to get 120.',
  'Each of the 120 trios has 6 orders. That gives 120 × 6 = 720. Counting slot by slot gives the same answer: 10 × 9 × 8.',
  'Choose the doubled track in 10 ways and its companion in 9. Add the 120 distinct trios and 10 triple plays. Equivalently, combinations with repetition give C(10 + 3 − 1, 3) = C(12, 3) = 220.',
  'Each slot can take any of the 10 tracks: 10 × 10 × 10 = 1,000. Counting by tally gives 120 × 6 + 90 × 3 + 10 × 1 = 1,000.'
];
const sets = [[], [], [], []];
const tried = [false, false, false, false];
let step = 0;
let ignoreOrder = false;

function node(tag, text) {
  const item = document.createElement(tag);
  item.textContent = text;
  return item;
}
function button(label, action) {
  const item = node('button', label);
  item.onclick = action;
  return item;
}
function orders(plays) {
  const result = new Map();
  for (let first = 0; first < 3; first++) {
    for (let middle = 0; middle < 3; middle++) {
      if (first === middle) continue;
      const queue = [plays[first], plays[middle], plays[3 - first - middle]];
      result.set(queue.join(','), queue);
    }
  }
  return [...result.values()];
}
const sequence = plays => plays.map(id => titles.get(id)).join(' → ');

function picker(controls, plays) {
  for (const track of tracks) {
    const id = track.spotify_id;
    const picked = plays.includes(id);
    const row = node('div', '');
    row.className = 'track';
    const pick = button(track.title, () => {
      ignoreOrder = false;
      const selected = new Set(plays);
      if (picked) selected.delete(id);
      else selected.add(id);
      sets[0] = tracks.map(t => t.spotify_id).filter(key => selected.has(key));
      render();
      el('pick-' + id).focus();
    });
    pick.id = 'pick-' + id;
    pick.append(node('small', track.artists.join(', ')));
    pick.setAttribute('aria-pressed', picked);
    pick.disabled = !picked && plays.length === 3;
    const listen = node('a', 'Listen on Spotify');
    listen.href = track.spotify_url;
    listen.target = '_blank';
    listen.rel = 'noopener';
    listen.setAttribute('aria-label', 'Listen on Spotify: ' + track.title);
    row.append(pick, listen);
    controls.append(row);
  }
}

function showTrio(current, plays) {
  function chip(id) {
    const index = plays.indexOf(id);
    const badge = node('span', 'ABC'[index]);
    badge.className = 'track-chip track-' + index;
    badge.title = titles.get(id);
    return badge;
  }
  for (const id of plays) {
    const label = node('p', '');
    label.append(chip(id), ' ' + titles.get(id));
    current.append(label);
  }
  if (plays.length !== 3) return;
  current.append(node('h3', ignoreOrder ? 'One set of three songs' : 'How many ways can you play these songs?'));
  for (const queue of ignoreOrder ? [plays] : orders(plays)) {
    const row = node('div', '');
    row.className = 'chip-row';
    queue.forEach((id, i) => {
      if (i) row.append(ignoreOrder ? ' + ' : ' → ');
      row.append(chip(id));
    });
    current.append(row);
  }
  const toggle = button(ignoreOrder ? 'Show six play orders' : 'Ignore play order', () => {
    ignoreOrder = !ignoreOrder;
    render();
    el('order-toggle').focus();
  });
  toggle.id = 'order-toggle';
  current.append(toggle);
  if (ignoreOrder) current.append(node('p', 'Every set appears six times in the 720 play orders. So 720 ÷ 6 = 120 different sets.'));
}

function queueChoices(controls, plays) {
  // Keep the buttons in a stable order while the reader auditions running orders.
  const base = step === 1 ? sets[0] : sets[2];
  for (const [index, queue] of orders(base).entries()) {
    const choice = button(sequence(queue), () => {
      sets[step] = queue;
      tried[step] = true;
      render();
      el('queue-' + index).focus();
    });
    choice.id = 'queue-' + index;
    choice.className = 'choice';
    choice.setAttribute('aria-pressed', queue.join() === plays.join());
    controls.append(choice);
  }
}

function selectTrack(controls, caption, ids) {
  const label = node('label', caption);
  const select = node('select', '');
  for (const id of ids) select.add(new Option(titles.get(id), id));
  label.append(select);
  controls.append(label);
  return select;
}
function repeatControls(controls, plays) {
  const ids = [...new Set(plays)];
  if (ids.length > 1) {
    const remove = selectTrack(controls, 'Replace one play of', ids);
    remove.value = ids[ids.length - 1];
    const add = selectTrack(controls, 'With another play of', ids);
    const sync = () => {
      for (const opt of add.options) opt.disabled = opt.value === remove.value;
      if (add.value === remove.value) add.value = ids.find(id => id !== remove.value);
    };
    remove.onchange = sync;
    sync();
    controls.append(button('Replace track', () => {
      plays[plays.indexOf(remove.value)] = add.value;
      tried[step] = true;
      render();
      el('set-title').focus();
    }));
  }
  if (!tried[step]) controls.append(button('Keep three distinct tracks', () => {
    tried[step] = true;
    render();
    el('set-title').focus();
  }));
  if (ids.length < 3) controls.append(button('Restore original trio', () => {
    sets[step] = [...sets[1]];
    render();
    el('set-title').focus();
  }));
}

function render() {
  const plays = sets[step];
  const controls = el('controls'), current = el('current');
  controls.replaceChildren();
  current.replaceChildren();
  el('progress').textContent = 'Step ' + (step + 1) + ' of 4';
  el('step').textContent = headings[step];
  el('action-title').textContent = ['The playlist', 'Choose a running order', 'Edit the play tally', 'Choose a running order'][step];
  el('set-title').textContent = step % 2 ? 'Your running order' : step === 0 ? 'Your trio' : 'Your play tally';
  el('set-title').tabIndex = -1;
  if (step === 0) {
    picker(controls, plays);
    current.append(node('strong', plays.length + ' of 3 tracks picked'));
    showTrio(current, plays);
  } else {
    const queues = orders(plays);
    current.append(node('strong', queues.length + (queues.length === 1 ? ' order' : ' orders') + ' for your picks'));
    if (step === 2) {
      repeatControls(controls, plays);
      for (const id of new Set(plays)) {
        const count = plays.filter(item => item === id).length;
        current.append(node('p', titles.get(id) + ' × ' + count));
      }
      if (queues.length === 3) {
        current.append(node('p', 'These three orders give the same tally:'));
        const list = node('ul', '');
        for (const queue of queues) list.append(node('li', sequence(queue)));
        current.append(list);
      }
    } else {
      queueChoices(controls, plays);
      plays.forEach((id, i) => current.append(node('p', slots[i] + ' · ' + titles.get(id))));
    }
  }
  const ready = step === 0 ? plays.length === 3 : tried[step];
  el('library').hidden = !ready || step === 0;
  el('total').textContent = totals[step];
  el('breakdown').textContent = step === 2 ? '120 all-distinct trios, 90 selections with exactly one pair (10 × 9), and 10 triple plays.' : '';
  el('math').textContent = math[step];
  el('next').textContent = ['Arrange these tracks', 'Allow repeats', 'Arrange these plays', 'Build another set'][step];
  el('next').disabled = !ready;
  el('back').hidden = step === 0;
}
function transition() {
  document.querySelector('#library details').open = false;
  render();
  el('step').focus();
}
el('next').onclick = () => {
  if (step === 3) {
    step = 0;
    sets[0] = [];
    ignoreOrder = false;
  } else {
    sets[step + 1] = [...sets[step]];
    step++;
    tried[step] = false;
  }
  transition();
};
el('back').onclick = () => {step--; transition();};
render();
