// Bilingual ChatComment v0.4.0 integration for home and chapter pages.
import {tr, lang} from './i18n.js';
import {chapterAt} from './book.js';

const pathOf = hash => String(hash ?? '').replace(/^#/, '').split('?')[0];

export function commentThread(model, hash) {
  const path = pathOf(hash);
  if (path === '' || path === '/') return '/';
  const chapter = chapterAt(model, '#' + path);
  return chapter ? pathOf(chapter.href) : null;
}

export function commentPages(model) {
  const pages = [...new Set(['/', ...model.chapters.map(chapter => pathOf(chapter.href))])].sort();
  for (const page of pages) {
    if (!/^\/(?:[a-z0-9-]+(?:\/[a-z0-9-]+)?)?$/.test(page)) throw Error('Invalid comment thread: ' + page);
  }
  if (pages.length > 500) throw Error('More comment threads than the service allows (500)');
  return pages;
}

export function commentConfig(api, site) {
  if (!api || !/^[a-z0-9][a-z0-9_-]{0,63}$/.test(site || '')) return null;
  try {
    const u = new URL(api, typeof window !== 'undefined' ? window.location.origin : 'https://dlog.lookeng.cn');
    if (u.protocol !== 'https:' || u.username || u.password || u.search || u.hash) return null;
    const cleanApi = u.pathname === '/' ? u.origin : (u.origin + u.pathname.replace(/\/$/, ''));
    return {api: cleanApi, site};
  } catch {
    return null;
  }
}

function createShell(page, retry) {
  const element = document.createElement('section');
  element.className = 'site-discussion';
  element.setAttribute('aria-label', tr('留言与讨论', 'Comments & Discussion'));
  const title = document.createElement('h2');
  title.textContent = tr('留言与讨论', 'Comments & Discussion');
  const note = document.createElement('p');
  note.className = 'discussion-note';
  note.textContent = page === '/'
    ? tr('对全书与实验台的意见与问题可留在这里。留言公开，邮箱不公开。', 'Feedback and questions on the monograph and lab. Comments are public; email addresses stay private.')
    : tr('本章讨论区。留言公开，邮箱不公开。', 'Chapter discussion thread. Comments are public; email addresses stay private.');
  const target = document.createElement('div');
  target.dataset.commentPage = page;
  const status = document.createElement('p');
  status.className = 'discussion-note';
  status.setAttribute('role', 'status');
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'button secondary';
  button.hidden = true;
  button.textContent = tr('重新加载留言', 'Reload comments');
  button.addEventListener('click', retry);
  element.append(title, note, target, status, button);
  return {
    element,
    target,
    fail() {
      status.textContent = tr('留言暂时无法加载，不影响阅读正文。', 'Comments are temporarily unavailable; reading and lab execution are unaffected.');
      button.hidden = false;
    },
  };
}

export function createCommentController({config, load, shell = createShell}) {
  let generation = 0, current = null, ui = null;
  return async function show(page, container) {
    if (!config || !page || !container) {
      generation++;
      current = null;
      ui?.element.remove();
      ui = null;
      return;
    }
    if (page === current && ui) {
      container.append(ui.element);
      return;
    }
    current = page;
    const mine = ++generation;
    ui?.element.remove();
    ui = shell(page, () => { current = null; return show(page, ui.element.parentNode ?? container); });
    container.append(ui.element);
    try {
      const widget = await load();
      if (mine !== generation) return;
      await widget.mount({target: ui.target, api: config.api, site: config.site, page, locale: lang === 'en' ? 'en' : 'zh'});
    } catch (error) {
      if (mine === generation) ui.fail(error);
    }
  };
}

export function setupComments(model, settings) {
  const config = settings ? commentConfig(settings.api, settings.site) : null;
  const show = createCommentController({config, load: () => import('./vendor/chatcomment/widget.js')});
  return (hash, main) => {
    const page = config ? commentThread(model, hash) : null;
    return show(page, page && (main.querySelector('.book-body') ?? main.querySelector('.page.home')));
  };
}
