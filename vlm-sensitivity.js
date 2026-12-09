'use strict';

const get = id => document.getElementById(id);
const svgNS = 'http://www.w3.org/2000/svg';
const raw = value => value.toExponential(3);
const percent = (value, decimals = 2) => (100 * value).toFixed(decimals) + '%';
const signed = value => (value < 0 ? '−' : '+') + Math.abs(value).toFixed(2);

const paymentChoices = [...get('payment-options').querySelectorAll('button')];
for (const choice of paymentChoices) {
  choice.onclick = () => {
    setPressed(paymentChoices, choice);
    get('cash-mark').hidden = false;
    get('payment-feedback').textContent = (choice.textContent === 'Cash' ? 'Yes. ' : 'Check the payment line. ') +
      'The receipt says CASH. The AI answered “Cash” too. Can we save space and keep that answer?';
    get('rounding').hidden = false;
  };
}

function svgElement(tag, attributes, content) {
  const node = document.createElementNS(svgNS, tag);
  for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
  if (content !== undefined) node.textContent = content;
  return node;
}

function chart(host, height) {
  const width = host.clientWidth;
  const svg = svgElement('svg', { viewBox: `0 0 ${width} ${height}`, 'aria-hidden': 'true' });
  host.replaceChildren(svg);
  return { svg, width };
}

function setPressed(buttons, selected) {
  for (const button of buttons) button.setAttribute('aria-pressed', String(button === selected));
}

function factList(values) {
  return values.map(([label, value]) => {
    const pair = document.createElement('div');
    const term = document.createElement('dt');
    const description = document.createElement('dd');
    term.textContent = label;
    description.textContent = value;
    pair.append(term, description);
    return pair;
  });
}

function receiveSensitivity(data) {
  const questions = new Map(data.questions.map(question => [question.key, question]));
  const questionButtons = [...get('question-options').querySelectorAll('button')];
  const guesses = new Map();
  const plot = get('layer-chart');
  const layerControl = get('layer-select');
  const scale = data.color_scale;
  const groups = [['image', 'var(--vlm-image)'], ['question', 'var(--vlm-question)']];
  let active = 'total';

  const chartMax = Math.ceil(Math.max(...data.questions.flatMap(
    question => Object.values(question.layer_means).flat()
  )) * 100) / 100;

  const rgb = hex => hex.slice(1).match(/../g).map(channel => parseInt(channel, 16));
  const low = rgb(scale.low);
  const high = rgb(scale.high);
  const colorFraction = value => Math.min(1, Math.max(0,
    Math.asinh(value / scale.pivot) / Math.asinh(scale.max / scale.pivot)
  ));
  const gradientColor = (value, alpha) => {
    const fraction = colorFraction(value);
    const rgb = low.map((channel, index) => Math.round(channel + fraction * (high[index] - channel)));
    return `rgba(${rgb.join(',')},${alpha})`;
  };

  get('color-ramp').style.background = `linear-gradient(90deg, ${scale.low}, ${scale.high})`;
  get('scale-max').textContent = raw(scale.max);

  const cells = data.grid.boxes_xyxy.map(([left, top, right, bottom]) =>
    svgElement('rect', { x: left, y: top, width: right - left, height: bottom - top })
  );
  get('receipt-overlay').replaceChildren(...cells);

  function plotLayers(question, layer) {
    const { svg, width } = chart(plot, 200);
    const left = 50;
    const right = width - 12;
    const top = 10;
    const bottom = 173;
    const x = index => left + (right - left) * index / (data.layers.length - 1);
    const y = value => bottom - (bottom - top) * value / chartMax;

    for (let step = 0; step <= 4; step += 1) {
      const value = chartMax * step / 4;
      svg.append(
        svgElement('line', { x1: left, y1: y(value), x2: right, y2: y(value), stroke: 'var(--line)' }),
        svgElement('text', { x: left - 7, y: y(value) + 4, 'text-anchor': 'end' }, value.toFixed(3))
      );
    }
    for (const block of [1, 6, 12, 18, 24]) {
      svg.append(svgElement('text', { x: x(block - 1), y: 193, 'text-anchor': 'middle' }, block));
    }
    svg.append(svgElement('line', {
      x1: x(layer - 1), y1: top, x2: x(layer - 1), y2: bottom,
      stroke: 'var(--ink)', 'stroke-dasharray': '3 3'
    }));
    for (const [group, color] of groups) {
      const values = question.layer_means[group];
      const points = values.map((value, index) => `${x(index)},${y(value)}`).join(' ');
      svg.append(
        svgElement('polyline', { points, fill: 'none', stroke: color, 'stroke-width': 2.5 }),
        svgElement('circle', { cx: x(layer - 1), cy: y(values[layer - 1]), r: 5, fill: color, stroke: 'white' })
      );
    }
  }

  function renderLayer() {
    if (!guesses.has(active)) return;
    const question = questions.get(active);
    const layer = Number(layerControl.value);
    const index = layer - 1;
    get('layer-number').textContent = `${layer} / ${data.layers.length}`;
    layerControl.setAttribute('aria-valuetext', `Block ${layer} of ${data.layers.length}`);
    const values = `Image ${raw(question.layer_means.image[index])} · Question ${raw(question.layer_means.question[index])}`;
    get('layer-values').textContent = values;
    plot.setAttribute('aria-label', `Mean gradients across 24 decoder blocks. Selected block ${layer}. ${values}`);
    plotLayers(question, layer);

    cells.forEach((cell, column) => {
      cell.setAttribute('fill', gradientColor(question.image_scores[index][column], 0.56));
    });

    // The exported offsets count Unicode code points. Leave the gaps uncolored.
    const characters = Array.from(question.question);
    const tokens = document.createDocumentFragment();
    let cursor = 0;
    question.question_tokens.forEach(({ text, start, end }, column) => {
      tokens.append(characters.slice(cursor, start).join(''));
      const token = document.createElement('span');
      const score = question.question_scores[index][column];
      token.textContent = text;
      token.title = `Mean absolute gradient ${raw(score)}`;
      token.style.backgroundColor = gradientColor(score, 0.56);
      tokens.append(token);
      cursor = end;
    });
    tokens.append(characters.slice(cursor).join(''));
    get('question-tokens').replaceChildren(tokens);
  }

  function renderQuestion() {
    const question = questions.get(active);
    const guess = guesses.get(active);
    const revealed = guesses.has(active);
    setPressed(questionButtons, questionButtons.find(button => button.dataset.question === active));
    get('guess-question').textContent = question.question;
    get('guess-panel').hidden = revealed;
    get('sensitivity-results').hidden = !revealed;
    get('receipt-caption').hidden = !revealed;
    get('receipt-overlay').style.display = revealed ? '' : 'none';
    get('sensitivity-note').hidden = !revealed;
    if (!revealed) return;

    const ratio = question.overall_means.question / question.overall_means.image;
    const verdict = guess === question.winner ? 'You guessed it. ' : '';
    get('guess-result').textContent =
      `${verdict}The question tokens’ mean sensitivity was ${ratio.toFixed(2)}× the image-token mean for this question.`;
    get('image-mean').textContent = raw(question.overall_means.image);
    get('question-mean').textContent = raw(question.overall_means.question);
    get('reference-answer').textContent = question.reference_answer;
    get('generated-answer').textContent = question.generated_answer;
    renderLayer();
  }

  for (const button of questionButtons) {
    button.addEventListener('click', () => {
      active = button.dataset.question;
      renderQuestion();
    });
  }
  const guessButtons = [...document.querySelectorAll('[data-guess]')];
  for (const button of guessButtons) {
    button.addEventListener('click', () => {
      guesses.set(active, button.dataset.guess);
      renderQuestion();
      get('guess-result').focus();
    });
  }
  get('guess-again').addEventListener('click', () => {
    guesses.delete(active);
    renderQuestion();
    guessButtons[0].focus();
  });
  plot.addEventListener('click', event => {
    const { left, width } = plot.getBoundingClientRect();
    const fraction = (event.clientX - left - 50) / (width - 62);
    const layer = Math.round(fraction * (data.layers.length - 1)) + 1;
    layerControl.value = Math.max(1, Math.min(data.layers.length, layer));
    renderLayer();
  });
  layerControl.addEventListener('input', renderLayer);
  new ResizeObserver(renderLayer).observe(plot);
  get('load-status').hidden = true;
  get('receipt-experiment').hidden = false;
  renderQuestion();
}

function initializeRounding() {
  // Store inputs in hundredths so the exact midpoint rule stays stable.
  const weights = [-130, -41, -19, -8, 7, 21, 37, 140];
  const target = 37;
  const codes = Array.from({ length: 16 }, (_, index) => index - 8);
  const quantize = (weight, step) => Math.min(7, Math.max(-8, Math.floor(weight / step + 0.5))) * step;
  const spacing = get('spacing');
  const panel = get('spacing-experiment');
  const plot = get('spacing-chart');

  function renderSpacing() {
    if (panel.hidden) return;
    const step = Number(spacing.value);
    const lower = -8 * step;
    const upper = 7 * step;
    const clipped = weights.filter(value => value < lower || value > upper).length;
    const mae = weights.reduce((total, value) => total + Math.abs(value - quantize(value, step)), 0) / weights.length;
    const spacingText = (step / 100).toFixed(2);
    get('spacing-value').textContent = spacingText;
    spacing.setAttribute('aria-valuetext', spacingText);
    const details = [
      ['Range', `${signed(lower / 100)} to ${signed(upper / 100)}`],
      ['0.37 stored as', signed(quantize(target, step) / 100)],
      ['Clipped weights', `${clipped} of ${weights.length}`],
      ['Mean absolute error', (mae / 100).toFixed(5)]
    ];
    const list = document.createElement('dl');
    list.className = 'vlm-metrics';
    list.append(...factList(details));
    get('spacing-summary').replaceChildren(list);
    plot.setAttribute('aria-label', weights.map(value =>
      `${signed(value / 100)} stored as ${signed(quantize(value, step) / 100)}`
    ).join('. '));

    const { svg, width } = chart(plot, 240);
    const x = value => 42 + (width - 55) * (value + 210) / 420;
    svg.append(svgElement('rect', {
      x: x(lower), y: 4, width: x(upper) - x(lower), height: 204, fill: '#dcead9'
    }));
    for (const code of codes) {
      svg.append(svgElement('line', { x1: x(code * step), x2: x(code * step), y1: 4, y2: 208, stroke: '#b9cdbd' }));
    }
    weights.forEach((weight, index) => {
      const y = 16 + index * 26;
      const original = x(weight);
      const stored = x(quantize(weight, step));
      const color = weight < lower || weight > upper ? 'var(--vlm-clipped)' : 'var(--vlm-image)';
      svg.append(
        svgElement('text', { x: 2, y: y + 4 }, signed(weight / 100)),
        svgElement('line', { x1: original, x2: stored, y1: y, y2: y, stroke: color, 'stroke-width': 1.5 }),
        svgElement('circle', { cx: original, cy: y, r: 5, fill: '#fff', stroke: color, 'stroke-width': 1.5 }),
        svgElement('path', {
          d: `M ${stored - 3} ${y - 3} l 6 6 m -6 0 l 6 -6`,
          fill: 'none', stroke: color, 'stroke-width': 1.8
        })
      );
    });
    for (const tick of [-200, -100, 0, 100, 200]) {
      svg.append(svgElement('text', { x: x(tick), y: 230, 'text-anchor': 'middle' }, tick / 100));
    }
  }

  const buttons = [3, 4].map(code => {
    const button = document.createElement('button');
    button.type = 'button';
    button.setAttribute('aria-pressed', 'false');
    button.textContent = signed(code / 10);
    button.addEventListener('click', () => {
      setPressed(buttons, button);
      const chosen = code * 10;
      const verdict = chosen === quantize(target, 10) ? 'Nearest tick.' : 'Try a closer tick.';
      const feedback = get('tick-feedback');
      feedback.textContent = `${verdict} Stored ${signed(chosen / 100)}. Absolute error ${(Math.abs(target - chosen) / 100).toFixed(2)}.`;
      feedback.hidden = false;
      panel.hidden = false;
      get('real-model').hidden = false;
      renderSpacing();
    });
    return button;
  });
  get('tick-options').replaceChildren(...buttons);
  spacing.addEventListener('input', renderSpacing);
  get('reset-spacing').addEventListener('click', () => {
    spacing.value = 10;
    renderSpacing();
  });
  new ResizeObserver(renderSpacing).observe(plot);
}

function receiveSweep({ results, baseline_probability: baseline }) {
  const bestBy = score => results.reduce((best, row) => score(row) < score(best) ? row : best);
  const plain = bestBy(row => row.plain);
  const weighted = bestBy(row => row.weighted);
  const closest = bestBy(row => Math.abs(row.cash_probability - baseline));
  const range = row => row.multiplier.toFixed(2);
  const baselineLabel = percent(baseline, 1);
  get('sweep-baseline').textContent = `For “How did they pay?”, the original model assigned ${baselineLabel} probability to the next token Cash.`;
  get('sweep-conclusion').textContent =
    `${range(plain)} kept the internal outputs closest to the originals by ordinary error (sensitivity-weighted best: ${range(weighted)}). ` +
    `${range(closest)} kept the probability of Cash closest to the original ${baselineLabel}, at ${percent(closest.cash_probability)}.`;
  get('sweep-context').textContent = 'Both error measures compare projection outputs with the original. The sensitivity-weighted measure gives more weight to positions where the answer loss was more sensitive.';

  const buttons = results.map(row => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = range(row);
    button.setAttribute('aria-pressed', 'false');
    button.addEventListener('click', () => {
      setPressed(buttons, button);
      get('sweep-selection').textContent = `Range multiplier ${range(row)}`;
      get('answer-comparison').replaceChildren(...factList([
        ['Original chance of “Cash”', percent(baseline)],
        ['After rounding', percent(row.cash_probability)]
      ]));
      get('deeper').hidden = false;
      get('sweep-metrics').replaceChildren(...factList([
        ['Ordinary reconstruction error', row.plain.toFixed(5)],
        ['Sensitivity-weighted error', row.weighted.toFixed(5)],
        ['Probability of Cash', percent(row.cash_probability)],
        ['Most likely next token', row.top_token.trim()]
      ]));
      get('sweep-results').hidden = false;
    });
    return button;
  });
  get('sweep-options').replaceChildren(...buttons);
}

async function loadData(file) {
  const embedded = document.getElementById(file);
  if (embedded) return JSON.parse(embedded.textContent);
  const response = await fetch(`data/vlm/${file}`);
  if (!response.ok) throw new Error(`Could not load ${file} (${response.status})`);
  return response.json();
}

initializeRounding();
loadData('sensitivity.json').then(receiveSensitivity).catch(error => {
  console.error(error);
  get('load-status').textContent = 'The saved receipt measurements could not be loaded. Reload to try again.';
});
loadData('payment-int4-scale-sweep-fine.json').then(receiveSweep).catch(error => {
  console.error(error);
  get('sweep-baseline').textContent = 'The saved INT4 sweep could not be loaded. Reload to try again.';
});
