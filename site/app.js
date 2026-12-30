const $ = selector => document.querySelector(selector);
const { books, repository } = JSON.parse($('#catalog').textContent);
const spotlight = $('#spotlight');
const library = $('#library');
const shelf = $('.shelf');
const age = $('#age');
const category = $('#category');
const preview = $('#preview');
const strip = $('.thumbnails');
const showPreview = $('#show-preview');
const positions = $('.positions');
const numbered = books.length > 6;
const search = $('#search-panel');
const query = search.querySelector('input');
const menu = $('#menu-toggle');
const favoriteKey = 'yudan.savedBooks';
const layoutKey = 'yudan.shelfLayout';
const home = '#home';
let favorites = readFavorites();
let featuredBook;
let noticeTimer;
let route;

function element(tag, className = '', label = '') {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = label;
  return node;
}

function icon(name) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('class', 'icon');
  svg.setAttribute('aria-hidden', 'true');
  const symbol = document.createElementNS(svg.namespaceURI, 'use');
  symbol.setAttribute('href', '#' + name);
  svg.append(symbol);
  return svg;
}

function bookImage(path, className, alt = '') {
  const picture = element('img', className);
  picture.alt = alt;
  picture.src = path;
  return picture;
}

function cover(book) {
  const fallback = () => {
    const placeholder = element('span', 'cover fallback');
    placeholder.append(icon('book'), element('span', '', book.title));
    return placeholder;
  };
  if (!book.coverKey) return fallback();
  const image = bookImage('/covers/' + book.id, 'cover');
  image.loading = 'lazy';
  image.addEventListener('error', () => image.replaceWith(fallback()), { once: true });
  return image;
}

function announce(message) {
  const notice = $('.notice');
  notice.textContent = message;
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => { notice.textContent = ''; }, 2400);
}

function readFavorites() {
  try {
    const saved = JSON.parse(localStorage.getItem(favoriteKey));
    return new Set(Array.isArray(saved) ? saved : []);
  } catch {
    return new Set();
  }
}

function updateHeart(button) {
  const saved = favorites.has(button.dataset.id);
  button.setAttribute('aria-pressed', saved);
  button.title = saved ? '取消收藏' : '加入收藏';
}

function syncFavorites() {
  document.querySelectorAll('.favorite').forEach(updateHeart);
  if (route === '#favorites') {
    const active = document.activeElement;
    const index = [...shelf.querySelectorAll('.favorite')].indexOf(active);
    renderLibrary();
    if (index !== -1) {
      const buttons = shelf.querySelectorAll('.favorite');
      (buttons[index] || buttons[index - 1] || $('.empty :is(button, a):not([hidden])'))?.focus();
    }
  }
}

function heartButton(book) {
  const button = element('button', 'icon-button favorite');
  button.type = 'button';
  button.dataset.id = book.id;
  button.setAttribute('aria-label', '收藏《' + book.title + '》');
  button.append(icon('heart'));
  updateHeart(button);
  button.addEventListener('click', () => {
    const saved = favorites.has(book.id);
    if (saved) favorites.delete(book.id);
    else favorites.add(book.id);
    let message = saved ? '已取消收藏' : '已收藏到此浏览器';
    try {
      localStorage.setItem(favoriteKey, JSON.stringify([...favorites]));
    } catch {
      message = '浏览器无法保存更改，仅本次访问有效';
    }
    syncFavorites();
    announce(message);
  });
  return button;
}

function factsFor(book) {
  const items = [];
  if (book.ageMonths != null) items.push(['smile', book.ageMonths + ' 个月']);
  if (book.pageCount) items.push(['pages', book.pageCount + ' 页']);
  if (book.printSize) items.push(['ruler', book.printSize]);
  return items;
}

function setArtwork(book) {
  const art = $('.artwork');
  const useCover = () => art.replaceChildren(cover(book));
  if (!book.hasBanner) return useCover();
  const image = bookImage('/banners/' + book.id, 'panorama');
  image.fetchPriority = 'high';
  image.addEventListener('error', () => {
    if (image.isConnected) useCover();
  }, { once: true });
  art.replaceChildren(image);
}

function renderFeature(book) {
  if (featuredBook !== book) {
    featuredBook = book;
    setArtwork(book);
    const heading = $('#book-title');
    if (book.titleAccent && book.title.endsWith(book.titleAccent)) {
      const first = book.title.slice(0, -book.titleAccent.length);
      heading.replaceChildren(element('span', '', first), element('span', 'accent', book.titleAccent));
    } else {
      heading.textContent = book.title;
    }
    heading.classList.toggle('long', book.title.length > 8);
    $('.story').textContent = book.description || '';
    $('.facts').replaceChildren(...factsFor(book).map(([name, value]) => {
      const fact = element('span');
      fact.append(icon(name), value);
      return fact;
    }));
    $('#start').href = '/read/' + book.id;
    $('#download-file').href = '/downloads/' + book.id;
    $('.ribbon').replaceChildren(heartButton(book));
    $('.tip p').textContent = book.readingTip || '';
    strip.replaceChildren();
  }
  const canSwitch = route === home && books.length > 1;
  $('.feature-tools').hidden = positions.hidden = !canSwitch;
  if (canSwitch && numbered) {
    positions.textContent = (books.indexOf(book) + 1) + ' / ' + books.length;
  } else if (canSwitch) {
    for (const button of positions.children) {
      const current = button.dataset.id === book.id;
      button.setAttribute('aria-current', current);
      button.tabIndex = current ? 0 : -1;
    }
  }
  showPreview.hidden = !(book.pageCount > 2);
  setPreview(route !== home || history.state?.preview);
}

function setPreview(open) {
  const book = featuredBook;
  preview.hidden = !open || showPreview.hidden;
  $('.tip').hidden = !book.readingTip || (route === home && !open && !showPreview.hidden);
  if (route === home) showPreview.setAttribute('aria-expanded', !preview.hidden);
  else showPreview.removeAttribute('aria-expanded');
  showPreview.textContent = route === home && !preview.hidden ? '收起预览' : '内页预览';
  if (preview.hidden) return;
  if (!strip.childElementCount) {
    for (let page = 2; page < book.pageCount; page++) {
      const link = element('a', 'thumbnail');
      link.id = 'preview-' + book.id + '-' + page;
      link.href = '/read/' + book.id + '?page=' + page;
      link.setAttribute('aria-label', '阅读第 ' + page + ' 页');
      const image = bookImage('/pages/' + book.id + '/' + page, 'paper');
      image.loading = 'lazy';
      image.addEventListener('error', () => image.replaceWith(element('span', 'paper fallback', '点击阅读')));
      link.append(image, element('span', 'page-label', '第 ' + page + ' 页'));
      strip.append(link);
    }
  }
  strip.scrollTo({ left: history.state?.strip || 0, behavior: 'instant' });
  updatePreview();
}

function updatePreview() {
  if (preview.hidden) return;
  const end = strip.scrollWidth - strip.clientWidth;
  $('.preview-tools').hidden = end <= 1;
  $('.preview-tools .previous').disabled = strip.scrollLeft < 1;
  $('.preview-tools .next').disabled = strip.scrollLeft >= end - 1;
}

function movePreview(direction) {
  if (strip.children.length < 2) return;
  const step = strip.children[1].offsetLeft - strip.children[0].offsetLeft;
  const visible = 1 + Math.max(0, Math.floor((strip.clientWidth - strip.children[0].offsetWidth) / step));
  strip.scrollBy({ left: direction * visible * step });
}

function changeBook(index) {
  const book = books[(index + books.length) % books.length];
  if (!book || book === featuredBook) return;
  remember({ book: book.id, strip: 0 });
  renderFeature(book);
}

function bookCard(book) {
  const item = element('article', 'card');
  const art = element('a', 'card-art');
  art.id = 'cover-' + book.id;
  art.href = '#book/' + book.id;
  art.setAttribute('aria-label', '查看《' + book.title + '》');
  art.append(cover(book));

  const info = element('div', 'card-info');
  const heading = element('h3');
  const link = element('a', '', book.title);
  link.id = 'title-' + book.id;
  link.href = art.href;
  heading.append(link);
  const facts = factsFor(book);
  const short = [book.ageMonths != null ? book.ageMonths + ' 个月' : '', book.category].filter(Boolean);
  const meta = element('p', 'meta', short.join(' · '));
  const specs = facts.filter(([name]) => name !== 'smile').map(([, value]) => value);
  if (specs.length) {
    meta.classList.toggle('has-summary', short.length > 0);
    meta.append(element('span', 'specs', specs.join(' · ')));
  }
  const actions = element('div', 'card-actions');
  const read = element('a', 'text-link', '开始阅读');
  read.id = 'read-' + book.id;
  read.href = '/read/' + book.id;
  read.setAttribute('aria-label', '阅读《' + book.title + '》');
  read.prepend(icon('book'));
  const pdf = element('a', 'text-link', '下载 PDF');
  pdf.href = '/downloads/' + book.id;
  pdf.setAttribute('aria-label', '下载《' + book.title + '》PDF');
  pdf.prepend(icon('download'));
  actions.append(read, pdf);
  if (book.published) {
    const date = element('time', 'published', book.published + ' 上架');
    date.dateTime = book.published;
    actions.append(date);
  }
  info.append(heading, heartButton(book), meta, element('p', 'blurb', book.description || ''), actions);
  item.append(art, info);
  return item;
}

function renderLibrary() {
  const savedOnly = route === '#favorites';
  const matches = books.filter(book =>
    (!savedOnly || favorites.has(book.id)) &&
    (!age.value || String(book.ageMonths) === age.value) &&
    (!category.value || category.value === book.category)
  );
  const heading = element(route === home ? 'h2' : 'h1', '', savedOnly ? '我的收藏' : '全部绘本');
  heading.id = 'library-title';
  $('#library-title').replaceWith(heading);
  $('#count').textContent = matches.length + ' 本';
  shelf.replaceChildren(...matches.map(bookCard));
  $('.filters').hidden = (months.length < 2 && themes.length < 2)
    || (savedOnly && !matches.length && !age.value && !category.value);
  $('.layout-tools').hidden = matches.length === 0;
  const empty = $('.empty');
  empty.hidden = matches.length > 0;
  if (!empty.hidden) {
    const filtered = Boolean(age.value || category.value);
    empty.querySelector('use').setAttribute('href', '#' + (filtered ? 'search' : savedOnly ? 'heart' : 'book'));
    empty.querySelector('h3').textContent = filtered ? '没有符合条件的绘本' : savedOnly ? '还没有收藏绘本' : '绘本即将上架';
    empty.querySelector('p').textContent = filtered ? '试试其他月龄或主题。' : savedOnly ? '点一下绘本旁的爱心，喜欢的书就会保存在这个浏览器里。' : '第一本绘本还在创作中。';
    empty.querySelector('button').hidden = !filtered;
    empty.querySelector('a').hidden = filtered || !savedOnly;
  }
}

function setLayout(layout) {
  shelf.dataset.layout = layout === 'list' ? 'list' : 'grid';
  for (const button of document.querySelectorAll('.layout-tools button')) {
    button.setAttribute('aria-pressed', button.dataset.layout === shelf.dataset.layout);
  }
}

function remember(data) {
  history.replaceState({ ...history.state, ...data }, '');
}

function snapshot() {
  remember({
    y: scrollY, focus: document.activeElement?.id, strip: strip.scrollLeft,
    age: age.value, category: category.value,
  });
}

function switchView() {
  const state = history.state || {};
  const detail = books.find(book => location.hash === '#book/' + book.id);
  const known = ['#library', '#favorites', '#skill'].includes(location.hash);
  route = detail || known ? location.hash : books.length ? home : '#library';
  const active = detail ? (state.from === '#favorites' ? '#favorites' : '#library') : route;
  for (const link of document.querySelectorAll('#site-nav a')) {
    if (link.hash === active) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  $('#skill').hidden = route !== '#skill';
  spotlight.hidden = route !== home && !detail;
  library.hidden = Boolean(detail) || route === '#skill';
  library.classList.toggle('standalone', spotlight.hidden);
  if (!spotlight.hidden) {
    const back = $('.return');
    back.hidden = !detail;
    back.href = state.from || '#library';
    back.querySelector('span').textContent = back.hash === home ? '返回首页' : $('#site-nav a[href="' + back.hash + '"]').textContent;
    renderFeature(detail || books.find(b => b.id === state.book) || books[0]);
  }
  if (!library.hidden) {
    age.value = state.age || '';
    category.value = state.category || '';
    renderLibrary();
  }
  if (route === '#skill') renderExample();
  const title = detail?.title || (route !== home && $('#site-nav [aria-current]')?.textContent);
  document.title = title ? title + ' · 鱼蛋绘本馆' : '鱼蛋绘本馆';
  window.scrollTo(0, state.y || 0);
  if (state.focus) document.getElementById(state.focus)?.focus({ preventScroll: true });
}

function searchBooks() {
  const term = query.value.toLowerCase().replace(/\s/g, '');
  const ageQuery = term.match(/^(\d+)(个月大?|月龄|月|岁)?$/);
  const results = books.filter(book => {
    if (ageQuery && book.ageMonths === Number(ageQuery[1]) * (ageQuery[2] === '岁' ? 12 : 1)) return true;
    return [book.title, book.category, book.description].some(value =>
      value?.toLowerCase().replace(/\s/g, '').includes(term));
  });
  const items = results.map(book => {
    const link = element('a', 'result');
    link.href = '#book/' + book.id;
    const label = element('div');
    const meta = [book.category, ...factsFor(book).map(([, value]) => value)].filter(Boolean);
    label.append(element('strong', '', book.title), element('span', 'meta', meta.join(' · ')));
    link.append(cover(book), label, icon('chevron'));
    return link;
  });
  if (!items.length) items.push(element('p', 'no-result', '没有找到绘本，试试其他书名或月龄。'));
  $('.results').replaceChildren(...items);
  $('.results').scrollTop = 0;
}

function setMenu(open) {
  menu.setAttribute('aria-expanded', open);
  menu.querySelector('use').setAttribute('href', open ? '#close' : '#menu');
}

function openSearch() {
  setMenu(false);
  query.value = '';
  searchBooks();
  search.showModal();
  query.focus();
}

function renderExample() {
  const example = $('.skill-example');
  const book = books.find(b => b.id === 'little-whale-and-the-splash');
  if (!book || !example.hidden) return;
  example.href = '#book/' + book.id;
  example.setAttribute('aria-label', '查看示例《' + book.title + '》');
  example.append(cover(book));
  example.hidden = false;
}

if (repository) {
  $('#source').href = repository;
  $('#source').hidden = false;
  $('#skill-github').href = repository + '/tree/main/.agents/skills/yudan-picture-book';
  $('#skill-github').hidden = false;
}
$('#copy-skill-cmd').addEventListener('click', async () => {
  const cmd = $('.skill-cmd code');
  try {
    await navigator.clipboard.writeText(cmd.textContent);
    announce('已复制安装命令');
  } catch {
    getSelection().selectAllChildren(cmd);
    announce('请手动复制已选中的命令');
  }
});
$('#skill-doc').addEventListener('toggle', async ({ currentTarget: doc }) => {
  if (!doc.open || doc.dataset.loaded) return;
  const code = doc.querySelector('pre code');
  try {
    const res = await fetch('/skill/SKILL.md');
    if (!res.ok) throw new Error();
    code.textContent = await res.text();
    doc.dataset.loaded = '1';
  } catch {
    code.textContent = '加载失败，请点击上方链接下载 SKILL.md。';
  }
});

const months = [...new Set(books.map(book => book.ageMonths).filter(n => n != null))];
const themes = [...new Set(books.map(book => book.category).filter(Boolean))];
for (const n of months.sort((a, b) => a - b)) age.add(new Option(n + ' 个月', String(n)));
for (const theme of themes) category.add(new Option(theme, theme));
age.parentElement.hidden = months.length < 2;
category.parentElement.hidden = themes.length < 2;
function applyFilters() {
  remember({ age: age.value, category: category.value });
  renderLibrary();
}
age.addEventListener('change', applyFilters);
category.addEventListener('change', applyFilters);
$('.empty button').addEventListener('click', () => {
  age.value = category.value = '';
  applyFilters();
  (age.parentElement.hidden ? category : age).focus();
});

let layout = 'grid';
try { layout = localStorage.getItem(layoutKey); } catch { /* Use the default layout. */ }
setLayout(layout);
for (const button of document.querySelectorAll('.layout-tools button')) {
  button.addEventListener('click', () => {
    setLayout(button.dataset.layout);
    try { localStorage.setItem(layoutKey, shelf.dataset.layout); } catch { /* Keep this view in memory. */ }
  });
}

menu.addEventListener('click', () => setMenu(menu.getAttribute('aria-expanded') !== 'true'));
document.addEventListener('focusin', event => {
  if (!event.target.closest('#menu-toggle, #site-nav')) setMenu(false);
});
$('.search-toggle').addEventListener('click', openSearch);
query.addEventListener('input', searchBooks);
search.addEventListener('keydown', event => {
  if (event.isComposing) return;
  if (event.key === 'Escape') {
    event.preventDefault();
    search.close();
    return;
  }
  const current = event.target.closest('.result');
  if (event.key === 'Enter' && event.target === query) $('.result')?.click();
  if (!['ArrowUp', 'ArrowDown'].includes(event.key)) return;
  const target = event.key === 'ArrowDown' ? current ? current.nextElementSibling : $('.result')
    : current ? current.previousElementSibling || query : $('.result:last-child');
  if (target) {
    event.preventDefault();
    target.focus();
  }
});
$('.search-line button').addEventListener('click', () => search.close());
search.addEventListener('click', event => {
  if (event.target === search) search.close();
});
document.addEventListener('keydown', event => {
  if (event.metaKey || event.ctrlKey || event.altKey || event.isComposing || search.open) return;
  if (event.key === '/' && !event.target.matches('input, textarea, select')) {
    event.preventDefault();
    openSearch();
  }
  if (event.key === 'Escape' && menu.getAttribute('aria-expanded') === 'true') {
    setMenu(false);
    menu.focus();
  }
  if (event.target.closest('.feature-tools, .positions') && ['ArrowLeft', 'ArrowRight'].includes(event.key)) {
    event.preventDefault();
    changeBook(books.indexOf(featuredBook) + (event.key === 'ArrowRight' ? 1 : -1));
    if (positions.contains(event.target)) $('.positions [aria-current="true"]').focus();
  }
});

if (!numbered) books.forEach((book, index) => {
  const button = element('button');
  button.type = 'button';
  button.dataset.id = book.id;
  button.setAttribute('aria-label', '推荐《' + book.title + '》');
  button.title = book.title;
  button.addEventListener('click', () => changeBook(index));
  positions.append(button);
});
$('.feature-tools .previous').addEventListener('click', () => changeBook(books.indexOf(featuredBook) - 1));
$('.feature-tools .next').addEventListener('click', () => changeBook(books.indexOf(featuredBook) + 1));
let swipe;
const art = $('.artwork');
art.addEventListener('pointerdown', event => {
  swipe = event.isPrimary && event.pointerType === 'touch' && route === home ? event : null;
});
art.addEventListener('pointercancel', () => { swipe = null; });
art.addEventListener('pointerup', event => {
  if (swipe?.pointerId !== event.pointerId) return;
  const dx = event.clientX - swipe.clientX;
  const dy = event.clientY - swipe.clientY;
  swipe = null;
  if (Math.abs(dx) > Math.max(44, Math.abs(dy) * 1.5)) {
    changeBook(books.indexOf(featuredBook) + (dx < 0 ? 1 : -1));
  }
});

showPreview.addEventListener('click', () => {
  const open = route !== home || preview.hidden;
  remember({ preview: open, strip: strip.scrollLeft });
  setPreview(open);
  if (open) {
    $('#preview-title').focus({ preventScroll: true });
    preview.scrollIntoView({ block: 'nearest' });
  }
});
$('.preview-tools .previous').addEventListener('click', () => movePreview(-1));
$('.preview-tools .next').addEventListener('click', () => movePreview(1));
strip.addEventListener('scroll', updatePreview, { passive: true });
new ResizeObserver(updatePreview).observe(strip);

history.scrollRestoration = 'manual';
document.addEventListener('click', event => {
  if (!event.target.closest('#menu-toggle')) setMenu(false);
  const link = event.target.closest('a');
  if (!link || event.defaultPrevented || event.button !== 0 || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  if (link.origin !== location.origin) return;
  if (link.pathname.startsWith('/read/')) snapshot();
  if (!link.hash || link.pathname !== location.pathname) return;
  event.preventDefault();
  if (search.open) search.close();
  if (link.matches('.return') && history.state?.from) {
    history.back();
    return;
  }
  if (link.hash !== route) {
    snapshot();
    const from = link.hash.startsWith('#book/') && [home, '#library', '#favorites', '#skill'].includes(route) ? route : null;
    history.pushState({ from }, '', link.hash);
    switchView();
  } else {
    window.scrollTo(0, 0);
  }
  $('main').focus({ preventScroll: true });
});
window.addEventListener('popstate', () => {
  if (search.open) search.close();
  setMenu(false);
  switchView();
});
window.addEventListener('storage', event => {
  if (event.key === favoriteKey || event.key === null) {
    favorites = readFavorites();
    syncFavorites();
  }
});
switchView();
