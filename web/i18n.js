// Shared bilingual controller: "zh" (default) or "en".
const KEY = 'site-lang';
export const LANGS = ['zh', 'en'];

function initialLang() {
  try {
    if (typeof window === 'undefined') return 'zh';
    const query = new URLSearchParams(window.location.search).get('lang');
    if (LANGS.includes(query)) return query;
    const saved = window.localStorage.getItem(KEY);
    if (LANGS.includes(saved)) return saved;
  } catch {}
  return 'zh';
}

export let lang = initialLang();
export const isEn = () => lang === 'en';
export const tr = (zh, en) => (lang === 'en' && en != null ? en : zh);

export function applyLang() {
  if (typeof document !== 'undefined' && document.documentElement) {
    document.documentElement.lang = lang === 'en' ? 'en' : 'zh-CN';
  }
}

export function setLang(next, {persist = true, emit = true} = {}) {
  if (!LANGS.includes(next) || next === lang) return;
  lang = next;
  if (persist) {
    try {
      if (typeof window !== 'undefined' && window.localStorage) window.localStorage.setItem(KEY, next);
    } catch {}
  }
  applyLang();
  if (emit && typeof document !== 'undefined') {
    document.dispatchEvent(new Event('site-lang-change'));
  }
}

export function localizedData(raw, targetLang = lang) {
  if (!raw) return raw;
  const pack = targetLang === 'en' && raw.en ? raw.en : raw.zh;
  return {
    config: raw.config,
    formalization: raw.formalization,
    problems: raw.problems,
    benchmarks: raw.benchmarks,
    comments: raw.comments,
    ...pack,
  };
}
