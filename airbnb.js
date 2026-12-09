const choices = document.querySelectorAll('[data-choice]');
const outcome = document.querySelector('#outcome');
const followup = document.querySelector('#followup');
const study = document.querySelector('#study');
const reveal = document.querySelector('#reveal');
const outcomes = {
  A: 'You stayed with A. A keeps its booking, B gains none, and Airbnb still gets one booking.',
  B: 'You switched. A loses one booking, B gains one, and Airbnb still gets one. B’s price stayed the same, yet changing A’s price changed B’s outcome.',
  Leave: 'You left. A loses one booking, B gains none, and Airbnb loses one booking.'
};

function selectChoice(choice) {
  for (const button of choices) {
    button.setAttribute('aria-pressed', String(button.dataset.choice === choice));
  }
  outcome.textContent = outcomes[choice] || '';
  followup.hidden = !choice;
  study.hidden = true;
  reveal.setAttribute('aria-expanded', 'false');
  reveal.textContent = 'See what Airbnb found';
}

for (const button of choices) {
  button.addEventListener('click', () => selectChoice(button.dataset.choice));
}
reveal.addEventListener('click', () => {
  study.hidden = !study.hidden;
  reveal.setAttribute('aria-expanded', String(!study.hidden));
  reveal.textContent = study.hidden ? 'See what Airbnb found' : 'Hide study results';
});
document.querySelector('#reset').addEventListener('click', () => {
  selectChoice(null);
  choices[0].focus();
});

const incomingChoice = new URLSearchParams(location.search).get('choice');
for (const option of document.querySelectorAll('[data-choice]')) {
  if (option.dataset.choice === incomingChoice) option.click();
}
