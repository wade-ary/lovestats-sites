const showcase = document.querySelector('.showcase');
const slides = [...showcase.querySelectorAll('.feature')];
const rotation = document.querySelector('#rotation');
const motion = matchMedia('(prefers-reduced-motion: reduce)');
let current = 0;
let playing = !motion.matches;
let timer;

function show(index) {
  slides[current].hidden = true;
  current = (index + slides.length) % slides.length;
  slides[current].hidden = false;
  document.querySelector('#position').textContent = (current + 1) + ' / ' + slides.length;
}

function schedule(force = false) {
  clearInterval(timer);
  rotation.textContent = playing ? 'Pause' : 'Play';
  showcase.toggleAttribute('data-paused', !playing);
  if (playing && !document.hidden && (force === true || !showcase.matches(':hover, :focus-within'))) {
    timer = setInterval(() => show(current + 1), 6500);
  }
}

function step(direction) {
  playing = false;
  show(current + direction);
  schedule();
}

document.querySelector('#previous').onclick = () => step(-1);
document.querySelector('#next').onclick = () => step(1);
rotation.onclick = () => {
  playing = !playing;
  schedule(playing);
};
let start;
showcase.addEventListener('touchstart', event => {
  const touch = event.touches[0];
  start = [touch.clientX, touch.clientY];
}, { passive:true });
showcase.addEventListener('touchend', event => {
  if (!start) return;
  const touch = event.changedTouches[0];
  const dx = touch.clientX - start[0];
  if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(touch.clientY - start[1])) {
    if (event.cancelable) event.preventDefault();
    step(dx < 0 ? 1 : -1);
  }
  start = null;
}, { passive:false });
for (const type of ['mouseenter','mouseleave','focusin','focusout']) {
  showcase.addEventListener(type, () => setTimeout(schedule, 0));
}
motion.addEventListener('change', () => { playing = !motion.matches; schedule(); });
document.addEventListener('visibilitychange', schedule);
showcase.querySelector('.feature-controls').hidden = false;
schedule();
