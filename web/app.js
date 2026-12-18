// Main SPA Entry: Router, Bilingual & Theme Shell, Interactive Steppers, and ChatComment Mounting.
import {lang, setLang, applyLang, tr, localizedData} from './i18n.js';
import {parseRoute, escapeHTML} from './lib.js';
import {bookModel, homeHTML, contentsHTML, partPageHTML, algorithmsIndexHTML, algorithmPageHTML, articlePageHTML, frame, searchHTML} from './book.js';
import {systemMapHTML, bindSystemMap} from './system-map.js';
import {bindComplexityTable} from './complexity.js';
import {dhSandboxHTML, bindDhSandbox} from './dh-sandbox.js';
import {problemsPageHTML, bindProblemsPage} from './problems.js';
import {labPageHTML, bindLabPage, loginPageHTML, bindLoginPage} from './lab.js';
import {setupComments} from './comments.js';

const raw = await fetch('./data.json').then(r => r.json());

function bindPageEnhancements(main) {
  main.querySelectorAll('[data-stepper]').forEach(box => {
    const items = [...box.querySelectorAll('.stepper-list li')];
    const ind = box.querySelector('[data-step-indicator]');
    let idx = 0;
    const paint = () => {
      items.forEach((li, i) => li.classList.toggle('is-active', i === idx));
      if (ind) ind.textContent = `${tr('步骤', 'Step')} ${idx + 1} / ${items.length}`;
    };
    box.querySelector('[data-step-prev]')?.addEventListener('click', () => { idx = Math.max(0, idx - 1); paint(); });
    box.querySelector('[data-step-next]')?.addEventListener('click', () => { idx = Math.min(items.length - 1, idx + 1); paint(); });
  });

  main.querySelectorAll('[data-copy-code]').forEach(btn => {
    btn.addEventListener('click', async () => {
      const code = btn.parentElement?.querySelector('code')?.textContent || '';
      try {
        await navigator.clipboard.writeText(code);
        btn.textContent = tr('已复制 ✓', 'Copied ✓');
        setTimeout(() => { btn.textContent = tr('复制', 'Copy'); }, 1400);
      } catch {}
    });
  });
}

function updateShellChrome(data) {
  applyLang();
  const brand = data.config?.brand?.[lang] || data.config?.brand?.zh || {};
  const nameEl = document.getElementById('brand-name');
  const subEl = document.getElementById('brand-sub');
  const footBrand = document.getElementById('footer-brand');
  const footLinks = document.getElementById('footer-links');
  const gh = document.getElementById('github');
  const langBtn = document.getElementById('lang');
  const searchInput = document.getElementById('site-search');
  const menuBtn = document.getElementById('menu-toggle');

  if (nameEl && brand.name) nameEl.textContent = brand.name;
  if (subEl && brand.subtitle) subEl.textContent = brand.subtitle;
  if (footBrand && brand.footer) footBrand.textContent = brand.footer;
  if (gh && data.config?.repository) gh.href = `https://github.com/${data.config.repository}`;
  if (langBtn) {
    langBtn.textContent = lang === 'en' ? '中文' : 'EN';
    langBtn.title = lang === 'en' ? '切换为中文' : 'Switch to English';
  }
  if (searchInput) searchInput.placeholder = tr('搜索算法、协议、公式…', 'Search algorithms, protocols…');
  if (menuBtn) menuBtn.textContent = tr('导航', 'Menu');

  const navLabels = {
    map: tr('体系导图', 'System Map'),
    contents: tr('知识专著', 'Monograph'),
    algorithms: tr('算法与天梯', 'Algorithms'),
    dh: tr('DH 沙盒', 'DH Sandbox'),
    problems: tr('挑战题库', 'Problems'),
    lab: tr('在线实验', 'Online Lab'),
  };
  document.querySelectorAll('#primary-nav a[data-nav]').forEach(a => {
    const k = a.dataset.nav;
    if (navLabels[k]) a.textContent = navLabels[k];
  });

  if (footLinks) {
    const s = data.config?.sister || {};
    const links = [];
    if (s.intFac) links.push(`<a href="${escapeHTML(s.intFac)}" target="_blank" rel="noopener noreferrer">${tr('整数分解实验室', 'Integer Factorization')}</a>`);
    if (s.crypt) links.push(`<a href="${escapeHTML(s.crypt)}" target="_blank" rel="noopener noreferrer">${tr('现代密码学实验室', 'Cryptography Lab')}</a>`);
    if (s.atg) links.push(`<a href="${escapeHTML(s.atg)}" target="_blank" rel="noopener noreferrer">${tr('算术张量几何', 'Arithmetic Tensor Geometry')}</a>`);
    footLinks.innerHTML = links.join('');
  }
}

const main = document.getElementById('main');
let mountComments = null;

function render() {
  const data = localizedData(raw, lang);
  const model = bookModel(data);
  if (!mountComments) mountComments = setupComments(model, raw.comments);
  updateShellChrome(data);

  const {path, params} = parseRoute(window.location.hash);
  const [, head, id] = path.split('/');
  let pageTitle = data.config?.brand?.[lang]?.name || 'Discrete Log Lab';
  let activeNav = head || '';

  if (path === '/' || path === '') {
    main.innerHTML = homeHTML(model, data);
  } else if (head === 'map') {
    main.innerHTML = systemMapHTML(data, params);
    bindSystemMap(main, params.get('route') || 'all');
    pageTitle = `${tr('体系导图', 'System Map')} · ${pageTitle}`;
  } else if (head === 'contents') {
    main.innerHTML = contentsHTML(model);
    pageTitle = `${tr('知识专著', 'Monograph')} · ${pageTitle}`;
  } else if (head === 'part' && id) {
    const html = partPageHTML(model, id);
    main.innerHTML = html || contentsHTML(model);
    activeNav = 'contents';
  } else if (head === 'algorithms') {
    main.innerHTML = algorithmsIndexHTML(data, params);
    bindComplexityTable(main, data);
    pageTitle = `${tr('算法与复杂度天梯', 'Algorithms & Complexity')} · ${pageTitle}`;
  } else if (head === 'algorithm' && id) {
    const page = algorithmPageHTML(model, data, id);
    main.innerHTML = page ? frame(model, page.chapter, page.html) : algorithmsIndexHTML(data, params);
    if (page) pageTitle = `${page.title} · ${pageTitle}`;
    activeNav = 'algorithms';
  } else if (head === 'read' && id) {
    const page = articlePageHTML(model, data, id);
    main.innerHTML = page ? frame(model, page.chapter, page.html) : contentsHTML(model);
    if (page) pageTitle = `${page.title} · ${pageTitle}`;
    activeNav = 'contents';
  } else if (head === 'dh') {
    main.innerHTML = dhSandboxHTML(params);
    bindDhSandbox(main);
    pageTitle = `${tr('DH 攻防沙盒', 'DH Sandbox')} · ${pageTitle}`;
  } else if (head === 'problems') {
    main.innerHTML = problemsPageHTML(data, params);
    bindProblemsPage(main);
    pageTitle = `${tr('挑战题库', 'Challenge Problems')} · ${pageTitle}`;
  } else if (head === 'lab') {
    main.innerHTML = labPageHTML(data, params);
    bindLabPage(main, data);
    pageTitle = `${tr('在线实验台', 'Online Lab')} · ${pageTitle}`;
  } else if (head === 'login') {
    main.innerHTML = loginPageHTML();
    bindLoginPage(main);
    activeNav = 'lab';
  } else if (head === 'search') {
    main.innerHTML = searchHTML(data, params.get('q') || '');
  } else {
    main.innerHTML = homeHTML(model, data);
  }

  document.title = pageTitle;
  document.querySelectorAll('#primary-nav a[data-nav]').forEach(a => {
    if (a.dataset.nav === activeNav) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  });
  document.getElementById('primary-nav')?.classList.remove('is-open');
  document.getElementById('menu-toggle')?.setAttribute('aria-expanded', 'false');

  bindPageEnhancements(main);
  mountComments?.(window.location.hash, main);

  const sec = params.get('section');
  if (sec) document.getElementById(sec)?.scrollIntoView({behavior: 'smooth'});
  else window.scrollTo(0, 0);
}

document.getElementById('lang')?.addEventListener('click', () => setLang(lang === 'en' ? 'zh' : 'en'));
document.addEventListener('site-lang-change', render);

document.getElementById('theme')?.addEventListener('click', () => {
  const cur = document.documentElement.dataset.theme;
  const sysDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
  const next = cur ? (cur === 'dark' ? 'light' : 'dark') : (sysDark ? 'light' : 'dark');
  document.documentElement.dataset.theme = next;
  try { localStorage.setItem('site-theme', next); } catch {}
});

document.getElementById('menu-toggle')?.addEventListener('click', ev => {
  const nav = document.getElementById('primary-nav');
  const open = nav?.classList.toggle('is-open');
  ev.currentTarget.setAttribute('aria-expanded', String(Boolean(open)));
});

document.getElementById('site-search')?.addEventListener('keydown', ev => {
  if (ev.key === 'Enter') {
    const q = ev.currentTarget.value.trim();
    window.location.hash = q ? `#/search?q=${encodeURIComponent(q)}` : '#/contents';
  }
});

window.addEventListener('hashchange', render);
render();
