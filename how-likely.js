'use strict';
const $ = id => document.getElementById(id);
const catalog = JSON.parse($('catalog').textContent).tracks;
const byId = new Map(catalog.map(track => [track.spotify_id, track]));
const modes = {
  Exactly: (k, target) => k === target,
  'At most': (k, target) => k <= target,
  'At least': (k, target) => k >= target
};
const pct = value => (100 * value).toFixed(2) + '%';
const coefficients = [1];
for (let k = 1; k <= 10; k++) coefficients.push(coefficients[k-1] * (11-k) / k);
function exactTable(p) {
  return coefficients.map((choices, k) => choices * p ** k * (1-p) ** (10-k));
}
function makeCrate(rate) {
  return {rate, sleeves: Array.from({length:10}, () => ({
    gem: Math.random() < rate / 100, open:false, song:null
  }))};
}

let crate = makeCrate(5);

const finds = [];
try {
  const saved = JSON.parse(sessionStorage.getItem('love-stats-mystery-finds') || '[]');
  if (Array.isArray(saved)) finds.push(...saved.filter(id => byId.has(id)));
} catch { /* Storage is optional for a single visit. */ }

function node(tag, label) {
  const item = document.createElement(tag);
  item.textContent = label;
  return item;
}
function listen(track) {
  const host = $('player');
  let frame = host.querySelector('iframe');
  if (!frame) {
    frame = document.createElement('iframe');
    frame.allow = 'autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture';
    frame.height = '152';
    host.append(frame);
  }
  frame.title = track.title + ' — ' + track.artists.join(', ') + ' on Spotify';
  frame.src = 'https://open.spotify.com/embed/track/' + track.spotify_id;
  frame.scrollIntoView({block:'nearest'});
  frame.focus({preventScroll:true});
}
function songCard(track, container) {
  const play = node('button','Listen');
  play.setAttribute('aria-label','Listen to ' + track.title);
  play.onclick = () => listen(track);
  const link = node('a','Open in Spotify');
  link.href = track.spotify_url;
  link.target = '_blank';
  link.rel = 'noopener';
  const links = node('div','');
  links.className = 'links';
  links.append(play,link);
  container.append(node('strong',track.title),node('small',track.artists.join(', ')),links);
}
function renderFinds() {
  $('collection').hidden = !finds.length;
  $('finds').replaceChildren();
  for (const id of finds) {
    const card = node('div','');
    card.className = 'song';
    songCard(byId.get(id),card);
    $('finds').append(card);
  }
}
function reveal(index, card, bulk = false) {
  const sleeve = crate.sleeves[index];
  if (sleeve.open) return;
  sleeve.open = true;
  card.replaceChildren(node('small','Sleeve ' + (index+1)));
  if (sleeve.gem) {
    const track = catalog[Math.floor(Math.random() * catalog.length)];
    sleeve.song = track.spotify_id;
    finds.push(sleeve.song);
    try {sessionStorage.setItem('love-stats-mystery-finds',JSON.stringify(finds));} catch {}
    card.classList.add('gem');
    songCard(track,card);
    if (!bulk) renderFinds();
  } else {
    card.append(node('p','Broken record'));
  }
  card.tabIndex = -1;
  if (!bulk) {
    update();
    (crate.sleeves.every(s => s.open) ? $('result') : card).focus();
  }
}
function layOutSleeves() {
  $('sleeves').replaceChildren();
  crate.sleeves.forEach((_,index) => {
    const card = node('div','');
    card.className = 'sleeve';
    const open = node('button','');
    open.className = 'sealed';
    open.append(node('small','Sleeve ' + (index+1)),node('b','?'));
    open.setAttribute('aria-label','Open sleeve ' + (index+1));
    open.onclick = () => reveal(index,card);
    card.append(open);
    $('sleeves').append(card);
  });
}
function update() {
  const opened = crate.sleeves.filter(s => s.open);
  const gems = opened.filter(s => s.gem).length;
  const rate = Number($('rate').value);
  const complete = opened.length === crate.sleeves.length;
  const count = gems + (gems === 1 ? ' gem' : ' gems');
  const haul = count + ' in ' + opened.length + ' of 10 sleeves opened';
  $('haul').textContent = complete ? '' : haul + ' · ' + crate.rate + '% per sleeve';
  $('reveal-all').hidden = complete;
  $('reveal-all').textContent = opened.length ? 'Reveal remaining' : 'Reveal all';
  $('result').hidden = $('next-crate').hidden = $('lesson').hidden = !complete;
  $('rate-label').textContent = rate + '%';
  if (!complete) return;
  const observed = exactTable(crate.rate / 100)[gems];
  const percent = observed > 0 && observed < 0.0005 ? '<0.1%' : (observed * 100).toFixed(1) + '%';
  $('result-title').textContent = count + (gems === 0 && crate.rate === 5 ? '. About 6 in 10 crates look like yours.' : '.');
  $('result-odds').textContent = gems === 0
    ? 'Each sleeve has a ' + (100 - crate.rate) + '% chance of being empty. For all ten to be empty: ' +
      ((100 - crate.rate) / 100).toFixed(2) + '¹⁰ ≈ ' + percent + '.'
    : 'At ' + crate.rate + '% per sleeve, exactly ' + count + ' appears in ' + percent + ' of crates.';
  const p = rate / 100;
  const exact = exactTable(p);
  $('empty-preview').textContent = 'Chance the next crate is empty: ' + pct(exact[0]) + '.';
  $('complement').textContent = 'The only complete miss is ten broken records. At ' + rate +
    '% per sleeve, the chance of at least one gem in a fresh crate is 1 − ' +
    (1-p).toFixed(2) + '¹⁰ = ' + pct(1-exact[0]) + ' (rounded).';
  $('example').textContent = 'At ' + rate + '% per sleeve, one specific pair has a ' +
    (100 * p**2 * (1-p)**8).toFixed(4) + '% chance. All 45 pairs together give ' + pct(exact[2]) + '.';
  const mode = $('mode').value, target = Number($('target').value);
  const qualifies = k => modes[mode](k,target);
  $('counts').replaceChildren();
  let probability = 0;
  exact.forEach((mass,k) => {
    const chip = node('span',k);
    if (qualifies(k)) {chip.className = 'hit'; probability += mass;}
    chip.setAttribute('aria-label', k + ' gems, ' + (qualifies(k) ? 'included' : 'excluded'));
    $('counts').append(chip);
  });
  $('chance').textContent = mode + ' ' + target + ' in a fresh crate: ' + pct(probability);
  $('comparison').textContent = 'Your crate: ' + haul + (opened.length === 10 ?
    (qualifies(gems) ? '. This haul qualifies.' : '. This haul falls outside the highlighted counts.') : '.');
}
function deal() {
  crate = makeCrate(Number($('rate').value));
  layOutSleeves();
  update();
  $('sleeves').querySelector('button').focus();
}
for (let k = 0; k <= 10; k++) $('target').add(new Option(k,k));
$('target').value = '2';
for (let i = 1; i <= 10; i++) {
  const gem = i === 3 || i === 8;
  const chip = node('span',gem ? i + ' ◆' : i);
  if (gem) chip.className = 'hit';
  $('pattern').append(chip);
}
$('mode').onchange = $('target').onchange = $('rate').oninput = update;
$('reveal-all').onclick = () => {
  Array.from($('sleeves').children).forEach((card, index) => reveal(index, card, true));
  renderFinds();
  update();
  $('result').focus();
};
$('deal').onclick = $('redeal').onclick = deal;
layOutSleeves();
renderFinds();
update();
