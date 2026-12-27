const controls = document.querySelector('#controls');
const query = document.querySelector('#query');
const category = document.querySelector('#category');
const list = document.querySelector('#book-list');
const count = document.querySelector('#result-count');
const empty = document.querySelector('#empty-state');
const emptyTitle = document.querySelector('#empty-title');
const emptyDescription = document.querySelector('#empty-description');
let books = [];

function element(tag, className, label) {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = label;
  return node;
}

function bookCard(book) {
  const card = element('article', 'card', '');
  if (book.coverKey) {
    const cover = element('img', 'cover', '');
    cover.src = '/covers/' + book.id;
    cover.alt = '';
    cover.loading = 'lazy';
    card.append(cover);
  } else {
    const placeholder = element('div', 'cover', '✦');
    placeholder.setAttribute('aria-hidden', 'true');
    card.append(placeholder);
  }
  const body = element('div', 'card-body', '');
  body.append(element('p', 'meta', [book.category, book.published].filter(Boolean).join(' · ')));
  body.append(element('h3', '', book.title));
  if (book.description) body.append(element('p', '', book.description));
  const actions = element('div', 'card-actions', '');
  const read = element('a', 'read-link', '在线阅读');
  read.href = '/read/' + book.id;
  read.setAttribute('aria-label', '在线阅读《' + book.title + '》');
  const download = element('a', '', '下载 PDF ↓');
  download.href = '/downloads/' + book.id;
  download.setAttribute('aria-label', '下载《' + book.title + '》PDF');
  actions.append(read, download);
  body.append(actions);
  card.append(body);
  return card;
}

function render() {
  const term = query.value.trim().toLowerCase();
  const matches = books.filter(book => {
    const searchable = [book.title, book.description, book.category].join(' ').toLowerCase();
    return searchable.includes(term) && (!category.value || book.category === category.value);
  });
  list.replaceChildren(...matches.map(bookCard));
  empty.hidden = matches.length > 0;
  count.textContent = '显示 ' + matches.length + ' 本绘本';
  if (books.length > 0) {
    emptyTitle.textContent = '没有找到匹配的绘本';
    emptyDescription.textContent = '试试其他关键词或主题。';
  }
}

async function load() {
  try {
    const response = await fetch('/catalog.json');
    if (!response.ok) throw new Error('Catalog unavailable');
    const catalog = await response.json();
    books = catalog.books;
    if (catalog.repository) {
      const source = document.querySelector('#source-link');
      source.href = catalog.repository;
      source.hidden = false;
    }
    const categories = [...new Set(books.map(book => book.category).filter(Boolean))].sort();
    for (const name of categories) category.add(new Option(name, name));
    controls.hidden = books.length === 0;
    render();
  } catch {
    emptyTitle.textContent = '书架暂时打不开';
    emptyDescription.textContent = '请刷新页面重试。';
  }
}
query.addEventListener('input', render);
category.addEventListener('change', render);
load();
