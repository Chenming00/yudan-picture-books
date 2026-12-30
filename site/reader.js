const book = document.querySelector('h1').textContent;
const descriptions = JSON.parse(document.querySelector('main').dataset.descriptions);
const page = document.querySelector('.reader-page');
const errorMessage = document.querySelector('.load-error');
const progress = document.querySelector('#progress');
const counter = document.querySelector('output');
const previous = document.querySelector('[rel="prev"]');
const next = document.querySelector('[rel="next"]');
const total = descriptions.length;
let current = Number(progress.defaultValue);

// A direct link still leads back to the shelf. From a book page, preserve its filters and position.
const back = document.querySelector('#back');
const referrer = document.referrer && new URL(document.referrer);
if (referrer?.origin === location.origin && referrer.pathname === '/' && history.length > 1) {
  back.querySelector('span').textContent = '返回';
  back.setAttribute('aria-label', '返回选书页');
  back.addEventListener('click', event => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    history.back();
  });
}

const fullscreen = document.querySelector('#fullscreen');
fullscreen.hidden = !document.fullscreenEnabled;
fullscreen.addEventListener('click', async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch {
    fullscreen.hidden = true;
  }
});
document.addEventListener('fullscreenchange', () => {
  fullscreen.title = document.fullscreenElement ? '退出全屏' : '全屏阅读';
  fullscreen.setAttribute('aria-label', fullscreen.title);
});

function updateProgress() {
  progress.valueAsNumber = current;
  progress.setAttribute('aria-valuetext', '第 ' + current + ' 页，共 ' + total + ' 页');
  progress.style.setProperty('--position', (current - 1) / Math.max(1, total - 1) * 100 + '%');
  counter.value = current + ' / ' + total;
}

function setLink(link, number) {
  if (number < 1 || number > total) {
    link.removeAttribute('href');
    link.setAttribute('aria-disabled', 'true');
  } else {
    link.href = '?page=' + number;
    link.removeAttribute('aria-disabled');
  }
}

const preloaded = new Set([current]);
function preload(number) {
  if (number < 1 || number > total || preloaded.has(number)) return;
  preloaded.add(number);
  const img = new Image();
  img.src = new URL(String(number), page.src).href;
}

function turn(number) {
  if (number < 1 || number > total || number === current) return;
  current = number;
  history.replaceState(null, '', '?page=' + current);
  document.title = book + ' · 第 ' + current + ' 页 · 鱼蛋绘本馆';
  errorMessage.hidden = true;
  page.hidden = false;
  page.alt = descriptions[current - 1];
  page.src = new URL(String(current), page.src).href;
  setLink(previous, current - 1);
  setLink(next, current + 1);
  updateProgress();
  preload(current + 1);
  preload(current - 1);
}

function showError() {
  page.hidden = true;
  errorMessage.hidden = false;
}

page.addEventListener('error', showError);
if (page.complete && !page.naturalWidth) showError();

updateProgress();
preload(current + 1);
preload(current - 1);
progress.hidden = total < 2;
progress.addEventListener('input', () => turn(progress.valueAsNumber));

for (const link of [previous, next]) {
  link.addEventListener('click', event => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    turn(current + (link === previous ? -1 : 1));
  });
}

document.addEventListener('keydown', event => {
  if (event.target === progress || event.defaultPrevented || event.altKey || event.ctrlKey ||
      event.metaKey || event.shiftKey) return;
  if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
  event.preventDefault();
  if (event.key === 'Home' || event.key === 'End') return turn(event.key === 'Home' ? 1 : total);
  turn(current + (event.key === 'ArrowLeft' ? -1 : 1));
});

let touchStart;
page.addEventListener('pointerdown', event => {
  if (event.pointerType !== 'touch') return;
  touchStart = event.isPrimary ? event : null;
});
page.addEventListener('pointercancel', () => { touchStart = null; });
page.addEventListener('pointerup', event => {
  if (touchStart?.pointerId !== event.pointerId) return;
  const dx = event.clientX - touchStart.clientX;
  const dy = event.clientY - touchStart.clientY;
  touchStart = null;
  if (Math.abs(dx) >= 44 && Math.abs(dx) > Math.abs(dy) * 1.5) {
    turn(current + (dx < 0 ? 1 : -1));
  }
});
