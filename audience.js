// Aggregate analytics for nexxora.dev. No cookies, local storage or raw URLs.
(() => {
  if (!['nexxora.dev', 'www.nexxora.dev'].includes(location.hostname)) return;
  if (navigator.globalPrivacyControl || navigator.doNotTrack === '1' || window.doNotTrack === '1') return;
  function channel() {
    const tag = new URLSearchParams(location.search).get('utm_source')?.toLowerCase();
    let host = '';
    try { host = new URL(document.referrer).hostname; } catch {}
    const source = tag || host;
    if (!source || (!tag && /(^|\.)nexxora\.dev$/.test(host))) return 'direct';
    const sources = [
      ['x', /^(x|twitter|t\.co)$|(^|\.)(x|twitter)\.com$/],
      ['telegram', /^(telegram|tg|t\.me)$|(^|\.)telegram\.(org|me)$/],
      ['tiktok', /^tiktok$|(^|\.)tiktok\.com$/],
      ['youtube', /^(youtube|yt|youtu\.be)$|(^|\.)youtube\.com$/],
      ['facebook', /^(facebook|fb)$|(^|\.)facebook\.com$/],
      ['instagram', /^(instagram|ig)$|(^|\.)instagram\.com$/],
      ['google', /^google$|(^|\.)google\.[a-z.]+$/]
    ];
    return sources.find(([, test]) => test.test(source))?.[0] || 'other';
  }
  function count() {
    if (document.visibilityState !== 'visible' || document.prerendering) return;
    document.removeEventListener('visibilitychange', count);
    document.removeEventListener('prerenderingchange', count);
    fetch('https://challenge.nexxora.dev/api/main-visit?s=' + channel(), {
      method: 'POST', credentials: 'omit', referrerPolicy: 'no-referrer',
      keepalive: true, redirect: 'error'
    }).catch(() => {});
  }
  document.addEventListener('visibilitychange', count);
  document.addEventListener('prerenderingchange', count);
  count();
})();
