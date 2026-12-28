const { books, repository } = JSON.parse(document.querySelector('#catalog').textContent);
const spotlight = document.querySelector('#spotlight');
const library = document.querySelector('.library');
const skillView = document.querySelector('#skill-view');
const age = document.querySelector('#age');
const category = document.querySelector('#category');
const shelf = library.querySelector('.shelf');
const preview = document.querySelector('.preview');
const strip = preview.querySelector('.thumbnails');
const search = document.querySelector('#search-panel');
const query = search.querySelector('input');
const favoriteKey = 'yudan.savedBooks';
let favorites = readFavorites();
let featuredBook;
let noticeTimer;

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

function readFavorites() {
  try {
    const saved = JSON.parse(localStorage.getItem(favoriteKey));
    return new Set(Array.isArray(saved) ? saved : []);
  } catch {
    return new Set();
  }
}

function announce(message) {
  const notice = document.querySelector('.notice');
  notice.textContent = message;
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => { notice.textContent = ''; }, 2200);
}

function updateHeart(button, book) {
  const saved = favorites.has(book.id);
  button.setAttribute('aria-pressed', String(saved));
  button.title = saved ? '取消收藏' : '加入收藏';
}

function heartButton(book) {
  const button = element('button', 'round favorite');
  button.type = 'button';
  button.setAttribute('aria-label', '收藏《' + book.title + '》');
  button.append(icon('heart'));
  updateHeart(button, book);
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
    updateHeart(button, book);
    if (location.hash === '#favorites') renderLibrary();
    announce(message);
  });
  return button;
}

function factsFor(book) {
  const items = [];
  if (book.ageMonths != null) items.push(['smile', book.ageMonths + ' 月龄']);
  if (book.pageCount) items.push(['pages', book.pageCount + ' 页']);
  if (book.printSize) items.push(['ruler', book.printSize]);
  return items;
}

function cover(book) {
  if (book.coverKey) return bookImage('/covers/' + book.id, 'cover');
  return element('span', 'cover fallback', book.title);
}

function setArtwork(book) {
  const hero = document.querySelector('.hero');
  hero.querySelector('.panorama, .cover')?.remove();
  hero.classList.remove('cover-mode');
  function useCover() {
    hero.classList.add('cover-mode');
    hero.querySelector('.hero-content').append(cover(book));
  }
  if (!book.hasBanner) {
    useCover();
    return;
  }
  const image = bookImage('/banners/' + book.id, 'panorama');
  image.fetchPriority = 'high';
  image.addEventListener('error', () => {
    if (!image.isConnected) return;
    image.remove();
    useCover();
  });
  hero.prepend(image);
}

function renderFeature(book) {
  if (featuredBook === book) {
    updateHeart(spotlight.querySelector('.favorite'), book);
    return;
  }
  featuredBook = book;
  setArtwork(book);
  const heading = document.querySelector('#book-title');
  heading.replaceChildren();
  heading.setAttribute('aria-label', book.title);
  if (book.titleAccent && book.title.endsWith(book.titleAccent)) {
    heading.append(book.title.slice(0, -book.titleAccent.length), element('span', 'accent', book.titleAccent));
  } else {
    heading.textContent = book.title;
  }
  heading.classList.toggle('long', book.title.length > 7);
  document.querySelector('.story').textContent = book.description ?? '';
  const facts = document.querySelector('.facts');
  facts.replaceChildren();
  for (const [name, value] of factsFor(book)) {
    const fact = element('span');
    fact.append(icon(name), value);
    facts.append(fact);
  }
  document.querySelector('#start').href = '/read/' + book.id;
  document.querySelector('#download-file').href = '/downloads/' + book.id;
  const actions = document.querySelector('.actions');
  actions.querySelector('.favorite')?.remove();
  actions.append(heartButton(book));
  const tip = document.querySelector('.tip');
  tip.querySelector('p').textContent = book.readingTip ?? '';
  tip.hidden = !book.readingTip;

  strip.replaceChildren();
  preview.hidden = true;
  if (book.pageCount > 2) {
    preview.hidden = false;
    for (let page = 2; page < book.pageCount; page++) {
      const link = element('a', 'thumbnail');
      link.href = '/read/' + book.id + '?page=' + page;
      link.setAttribute('aria-label', '阅读第 ' + page + ' 页');
      const image = bookImage('/pages/' + book.id + '/' + page, 'paper');
      image.loading = 'lazy';
      link.append(image);
      strip.append(link);
    }
    strip.scrollTo({left: 0, behavior: 'instant'});
  }
}

function updatePreview() {
  const end = strip.scrollWidth - strip.clientWidth;
  preview.querySelector('.preview-tools').hidden = end <= 1;
  preview.querySelector('.previous').disabled = strip.scrollLeft < 1;
  preview.querySelector('.next').disabled = strip.scrollLeft >= end - 1;
}

function movePreview(direction) {
  if (strip.children.length < 2) return;
  const step = strip.children[1].offsetLeft - strip.children[0].offsetLeft;
  const visible = Math.max(1, Math.round(strip.clientWidth / step));
  strip.scrollBy({left: direction * visible * step});
}

function bookCard(book) {
  const item = element('article', 'card');
  const art = element('a', 'card-art');
  art.href = '#book/' + book.id;
  art.setAttribute('aria-label', '查看《' + book.title + '》');
  const image = cover(book);
  image.loading = 'lazy';
  art.append(image);
  const info = element('div', 'card-info');
  const heading = element('h2');
  const link = element('a', '', book.title);
  link.href = art.href;
  heading.append(link);
  const summary = [book.category, ...factsFor(book).map(([, value]) => value)].filter(Boolean);
  const details = element('p', 'meta', summary.join(' · '));
  const actions = element('div', 'card-actions');
  const read = element('a', 'pill primary', '开始阅读');
  read.href = '/read/' + book.id;
  const pdf = element('a', 'pill secondary');
  pdf.href = '/downloads/' + book.id;
  pdf.setAttribute('aria-label', '下载《' + book.title + '》PDF');
  pdf.append(icon('download'), element('span', 'pdf-label', '下载 PDF'));
  actions.append(read, pdf, heartButton(book));
  info.append(heading, element('p', 'blurb', book.description ?? ''), details, actions);
  item.append(art, info);
  return item;
}

function compactBookCard(book) {
  const item = element('article', 'card compact');
  const art = element('a', 'card-art');
  art.href = '#book/' + book.id;
  art.setAttribute('aria-label', '查看《' + book.title + '》');
  const image = cover(book);
  image.loading = 'lazy';
  art.append(image);

  const head = element('div', 'compact-head');
  const titleWrap = element('div', 'compact-title-wrap');
  const heading = element('h2');
  const link = element('a', '', book.title);
  link.href = art.href;
  heading.append(link);
  const tags = element('div', 'compact-tags');
  if (book.category) tags.append(element('span', 'tag', book.category));
  if (book.ageMonths != null) tags.append(element('span', 'tag accent-tag', book.ageMonths + ' 月龄'));
  titleWrap.append(heading, tags);
  head.append(titleWrap, heartButton(book));

  const body = element('div', 'compact-body');
  const blurb = element('p', 'blurb', book.description ?? '');
  body.append(blurb);
  if (book.readingTip) {
    const tip = element('p', 'compact-tip');
    tip.append(element('strong', '', '共读提示：'), book.readingTip);
    body.append(tip);
  }

  const foot = element('div', 'compact-foot');
  const specs = [
    book.pageCount ? book.pageCount + ' 页' : '',
    book.printSize ?? '',
    book.published ?? '',
  ].filter(Boolean);
  const meta = element('p', 'meta', specs.join(' · '));
  const actions = element('div', 'card-actions');
  const read = element('a', 'pill primary', '开始阅读');
  read.href = '/read/' + book.id;
  const pdf = element('a', 'pill secondary', '下载 PDF');
  pdf.href = '/downloads/' + book.id;
  pdf.prepend(icon('download'));
  actions.append(read, pdf);
  foot.append(meta, actions);
  body.append(foot);

  item.append(art, head, body);
  return item;
}

function renderLibrary() {
  const savedOnly = location.hash === '#favorites';
  const matches = books.filter(book =>
    (!savedOnly || favorites.has(book.id)) &&
    (!age.value || String(book.ageMonths) === age.value) &&
    (!category.value || category.value === book.category)
  );
  const title = savedOnly ? '我的收藏' : '全部绘本';
  document.title = title + ' · 鱼蛋绘本馆';
  document.querySelector('#library-title').textContent = title;
  document.querySelector('#count').textContent = matches.length + ' 本';

  const filtered = Boolean(age.value || category.value);
  const fragments = [];
  if (matches.length > 0) {
    if (filtered) {
      const list = element('div', 'shelf-compact');
      list.append(...matches.map(compactBookCard));
      fragments.push(list);
    } else if (matches.length <= 2) {
      const grid = element('div', 'shelf-featured');
      grid.append(...matches.map(bookCard));
      fragments.push(grid);
    } else {
      const grid = element('div', 'shelf-featured');
      grid.append(...matches.slice(0, 2).map(bookCard));
      const divider = element('h2', 'shelf-divider', '更多绘本');
      const list = element('div', 'shelf-compact');
      list.append(...matches.slice(2).map(compactBookCard));
      fragments.push(grid, divider, list);
    }
  }
  shelf.replaceChildren(...fragments);

  const empty = library.querySelector('.empty');
  empty.hidden = matches.length > 0;
  empty.querySelector('p').textContent = filtered ? '没有符合条件的绘本，试试其他月龄或主题。'
    : savedOnly ? '点一下绘本旁的爱心，就能在这里找到收藏的书。' : '第一本绘本还在创作中。';
  empty.querySelector('a').hidden = !savedOnly || filtered;
}

function switchView() {
  const detail = books.find(book => location.hash === '#book/' + book.id);
  const isSkill = location.hash === '#skill';
  let section = '#home';
  if (isSkill) section = '#skill';
  else if (!books.length || detail || location.hash === '#library') section = '#library';
  if (location.hash === '#favorites') section = '#favorites';
  for (const link of document.querySelectorAll('.masthead nav a')) {
    if (link.hash === section) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  skillView.hidden = !isSkill;
  spotlight.hidden = isSkill || (section !== '#home' && !detail);
  library.hidden = isSkill || !spotlight.hidden;
  if (isSkill) {
    document.title = '创作 Skill · 鱼蛋绘本馆';
  } else if (spotlight.hidden) {
    age.value = '';
    category.value = '';
    renderLibrary();
  } else {
    document.title = detail ? detail.title + ' · 鱼蛋绘本馆' : '鱼蛋绘本馆';
    document.querySelector('.kicker').hidden = Boolean(detail);
    renderFeature(detail ?? books[0]);
    updatePreview();
  }
}

function searchBooks() {
  const term = query.value.toLowerCase().replace(/\s/g, '');
  const month = term.match(/^(\d+)(?:个月大?|月龄|月)?$/);
  const results = books.filter(book => {
    if (month && book.ageMonths === Number(month[1])) return true;
    return [book.title, book.category, book.description].some(value =>
      value?.toLowerCase().replace(/\s/g, '').includes(term));
  });
  const items = results.map(book => {
    const link = element('a', 'result');
    link.href = '#book/' + book.id;
    const label = element('div');
    label.append(element('strong', '', book.title),
      element('span', 'meta', factsFor(book).map(([, value]) => value).join(' · ')));
    link.append(cover(book), label, icon('arrow'));
    return link;
  });
  if (!items.length) items.push(element('p', 'no-result', '没有找到绘本，试试其他书名或月龄。'));
  search.querySelector('.results').replaceChildren(...items);
}

function openSearch() {
  query.value = '';
  searchBooks();
  search.showModal();
  query.focus();
}

if (repository) {
  const source = document.querySelector('#source');
  source.href = repository;
  source.hidden = false;
  const skillGithub = document.querySelector('#skill-github');
  skillGithub.href = repository + '/tree/main/.agents/skills/yudan-picture-book';
  skillGithub.hidden = false;
}
document.querySelector('#copy-skill-cmd')?.addEventListener('click', async () => {
  const cmd = document.querySelector('.skill-cmd code').textContent;
  try {
    await navigator.clipboard.writeText(cmd);
    announce('已复制安装命令');
  } catch {
    announce('请手动选中命令复制');
  }
});
const skillDoc = document.querySelector('#skill-doc');
skillDoc?.addEventListener('toggle', async () => {
  if (!skillDoc.open || skillDoc.dataset.loaded) return;
  const code = skillDoc.querySelector('pre code');
  try {
    const res = await fetch('/skill/SKILL.md');
    if (!res.ok) throw new Error();
    code.textContent = await res.text();
    skillDoc.dataset.loaded = '1';
  } catch {
    code.textContent = '加载失败，请点击上方按钮下载 SKILL.md 查看。';
  }
});
const months = [...new Set(books.map(book => book.ageMonths).filter(n => n != null))];
const themes = [...new Set(books.map(book => book.category).filter(Boolean))];
for (const n of months.sort((a, b) => a - b)) age.add(new Option(n + ' 月龄', String(n)));
for (const theme of themes) category.add(new Option(theme, theme));
age.hidden = months.length < 2;
category.hidden = themes.length < 2;
age.addEventListener('change', renderLibrary);
category.addEventListener('change', renderLibrary);
document.querySelector('.search-toggle').addEventListener('click', openSearch);
query.addEventListener('input', searchBooks);
query.addEventListener('keydown', event => {
  if (event.key === 'Enter' && !event.isComposing) search.querySelector('.result')?.click();
});
search.querySelector('button').addEventListener('click', () => search.close());
search.addEventListener('click', event => {
  if (event.target === search || event.target.closest('.result')) search.close();
});
document.addEventListener('keydown', event => {
  if (event.key === '/' && !event.metaKey && !event.ctrlKey && !event.altKey && !search.open) {
    event.preventDefault();
    openSearch();
  }
});
preview.querySelector('.previous').addEventListener('click', () => movePreview(-1));
preview.querySelector('.next').addEventListener('click', () => movePreview(1));
strip.addEventListener('scroll', updatePreview, { passive: true });
new ResizeObserver(updatePreview).observe(strip);
window.addEventListener('hashchange', () => {
  switchView();
  window.scrollTo(0, 0);
});
window.addEventListener('storage', event => {
  if (event.key === favoriteKey || event.key === null) {
    favorites = readFavorites();
    if (library.hidden) updateHeart(spotlight.querySelector('.favorite'), featuredBook);
    else renderLibrary();
  }
});
switchView();
