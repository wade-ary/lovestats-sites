const showcase = document.querySelector('.showcase');
const slides = [...showcase.querySelectorAll('.feature')];
let current = 0;
let timer;

function show(index) {
  slides[current].hidden = true;
  current = (index + slides.length) % slides.length;
  slides[current].hidden = false;
  document.querySelector('#position').textContent = (current + 1) + ' / ' + slides.length;
}

function schedule() {
  clearInterval(timer);
  if (!document.hidden) timer = setInterval(() => show(current + 1), 6500);
}

function step(direction) {
  show(current + direction);
  schedule();
}

document.querySelector('#previous').onclick = () => step(-1);
document.querySelector('#next').onclick = () => step(1);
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
document.addEventListener('visibilitychange', schedule);
showcase.querySelector('.feature-controls').hidden = false;
schedule();
