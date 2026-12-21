/* Random favicon from FontAwesome Free "weather" category (no temperature glyphs).
   Runs in parallel with the main render. Falls back to the static assets/icon.svg
   in <link rel="icon"> on any failure. */
(function rollFavicon() {
  const ICONS = [
    'bolt', 'bolt-lightning', 'cloud', 'cloud-bolt', 'cloud-meatball',
    'cloud-moon', 'cloud-moon-rain', 'cloud-rain', 'cloud-showers-heavy',
    'cloud-showers-water', 'cloud-sun', 'cloud-sun-rain', 'droplet',
    'icicles', 'meteor', 'moon', 'poo-storm', 'rainbow', 'smog',
    'snowflake', 'sun', 'tornado', 'umbrella', 'water', 'wind',
  ];
  const pick = ICONS[Math.floor(Math.random() * ICONS.length)];
  const url = `https://cdn.jsdelivr.net/npm/@fortawesome/fontawesome-free@6.5.2/svgs/solid/${pick}.svg`;
  fetch(url)
    .then((r) => (r.ok ? r.text() : null))
    .then((svg) => {
      if (!svg) return;
      const colored = svg.replace('<svg ', '<svg fill="#595959" ');
      const dataUrl = 'data:image/svg+xml;utf8,' + encodeURIComponent(colored);
      let link = document.querySelector('link[rel="icon"]');
      if (!link) {
        link = document.createElement('link');
        link.rel = 'icon';
        document.head.appendChild(link);
      }
      link.type = 'image/svg+xml';
      link.href = dataUrl;

      const brand = document.querySelector('.nav__brand');
      if (brand) {
        const brandSvg = svg.replace(
          '<svg ',
          '<svg class="nav__brand-icon" fill="currentColor" aria-hidden="true" '
        );
        brand.insertAdjacentHTML('afterbegin', brandSvg);
      }
    })
    .catch(() => {});
})();

/* Renders the page from cv.json. Edit cv.json to update content. */
(async function () {
  const main = document.querySelector('main');

  let data;
  let lastModified = null;
  try {
    const res = await fetch('assets/cv.json', { cache: 'no-store' });
    if (!res.ok) throw new Error(res.statusText);
    lastModified = res.headers.get('Last-Modified');
    data = await res.json();
  } catch (err) {
    main.innerHTML =
      '<section><p>Failed to load <code>cv.json</code>. ' +
      'If you opened this file directly, please serve it via a local web server ' +
      '(e.g. <code>python3 -m http.server</code>) and reload.</p></section>';
    console.error(err);
    return;
  }

  /* ────── helpers ────── */
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));
  // tiny markdown-style link pass: [text](url) → <a href="url">text</a>
  const linkify = (s) => esc(s).replace(
    /\[([^\]]+)\]\(([^)]+)\)/g,
    (_, t, u) => `<a href="${u}" target="_blank" rel="noopener">${t}</a>`
  );

  const linkLabel = {
    paper: 'paper',
    project_page: 'project',
    demo: 'demo',
    code: 'code',
    dataset: 'dataset',
  };

  const renderLinkRow = (links, sep = '') => {
    const entries = Object.entries(links || {});
    if (!entries.length) return '';
    return entries
      .map(([k, v]) =>
        `<a href="${esc(v)}" target="_blank" rel="noopener">${esc(linkLabel[k] || k)}</a>`)
      .join(sep);
  };

  const renderAuthors = (authors) =>
    (authors || [])
      .map((a) => {
        let n = esc(a.name);
        if (a.equal_contribution) n += '<span class="mark">†</span>';
        if (a.corresponding) n += '<span class="mark">*</span>';
        if (a.is_me) n = `<span class="me">${n}</span>`;
        return n;
      })
      .join(', ');

  const renderPubMeta = (p) => {
    const parts = [];
    const hasAuthors = (p.authors || []).length;
    const venues = p.venue ? p.venue.split(', ')
      : p.status === 'in_submission' ? ['In submission']
      : p.status === 'ongoing' ? ['Ongoing']
      : hasAuthors ? ['arXiv'] : [];
    const badges = venues.map((v) => v.endsWith(' (Best Paper)')
      ? `<span class="pub__venue pub__venue--award"><i class="fa-solid fa-trophy"></i> ${esc(v.replace(' (Best Paper)', ''))} · Best Paper</span>`
      : `<span class="pub__venue">${esc(v)}</span>`).join('');
    if (badges) parts.push(badges);
    if (p.year && !p.venue) parts.push(esc(String(p.year)));
    return parts.join(' · ');
  };

  /* ────── banner ────── */
  const bannerEl = document.getElementById('banner');
  if (data.announcement && bannerEl) {
    bannerEl.innerHTML =
      `<div class="banner__inner">${linkify(data.announcement)}</div>`;
    bannerEl.classList.add('banner');
  }
  const syncBannerHeight = () =>
    document.documentElement.style.setProperty('--banner-h', `${bannerEl.offsetHeight}px`);
  new ResizeObserver(syncBannerHeight).observe(bannerEl);

  /* ────── about ────── */
  const profile = data.profile;
  document.title = `${profile.name} — ${profile.alias || 'Research'}`;

  const renderPosition = (p) => {
    const org = p.url
      ? `<a href="${esc(p.url)}" target="_blank" rel="noopener">${esc(p.org)}</a>`
      : esc(p.org);
    return `<span class="hero__position"><b>${esc(p.role)}</b>, ${org}</span>`;
  };
  const positionRows = (profile.current_positions || []).length
    ? `<div class="hero__positions">${(profile.current_positions || []).map(renderPosition).join('')}</div>`
    : '';

  const L = profile.links || {};
  const iconLinks = [
    L.google_scholar && { href: L.google_scholar,              icon: 'fa-brands fa-google-scholar', label: 'Google Scholar' },
    L.cv_pdf         && { href: L.cv_pdf,                      icon: 'fa-regular fa-file-lines',    label: 'CV' },
    L.linkedin       && { href: L.linkedin,                    icon: 'fa-brands fa-linkedin',       label: 'LinkedIn' },
    L.x              && { href: L.x,                           icon: 'fa-brands fa-x-twitter',      label: 'X (Twitter)' },
  ].filter(Boolean);

  document.getElementById('about').innerHTML = `
    <div class="hero__top">
      ${profile.photo
      ? `<img class="hero__photo" src="${esc(profile.photo)}" alt="${esc(profile.name)}">`
      : ''}
      <div class="hero__id">
        <h1 class="hero__name">${esc(profile.name)}</h1>
        <p class="hero__alt">
          ${profile.name_zh ? esc(profile.name_zh) : ''}${profile.name_zh && profile.alias ? ' · ' : ''}${profile.alias ? esc(profile.alias) : ''}
        </p>
        ${L.email_primary ? `<p class="hero__email"><a href="mailto:${esc(L.email_primary)}">${esc(L.email_primary)}</a></p>` : ''}
      </div>
      ${iconLinks.length ? `
        <div class="hero__icons">
          ${iconLinks.map((l) => `
            <a href="${esc(l.href)}" target="_blank" rel="noopener" aria-label="${esc(l.label)}" title="${esc(l.label)}">
              <i class="${l.icon}" aria-hidden="true"></i>
            </a>
          `).join('')}
        </div>
      ` : ''}
    </div>
    <div class="hero__title">${positionRows}</div>
    ${(profile.research_interests || []).length ? `
      <div class="hero__interests">
        ${profile.research_interests.map((i) => `<span class="tag">${esc(i)}</span>`).join('')}
      </div>
    ` : ''}
    <div class="hero__bio">
      ${(profile.bio || []).map((p) => `<p>${linkify(p)}</p>`).join('')}
    </div>
  `;

  /* ────── experience ────── */
  const monthMap = {
    jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6,
    jul: 7, aug: 8, sep: 9, sept: 9, oct: 10, nov: 11, dec: 12,
  };
  const parseDate = (s) => {
    if (!s) return -Infinity;
    if (/present|now|current/i.test(s)) return Number.MAX_SAFE_INTEGER;
    const m = String(s).trim().match(/^([A-Za-z]+)\s+(\d{4})$/);
    if (m) {
      const mo = monthMap[m[1].toLowerCase()] || 0;
      return parseInt(m[2], 10) * 12 + mo;
    }
    const y = String(s).trim().match(/^(\d{4})$/);
    if (y) return parseInt(y[1], 10) * 12 + 12;
    return 0;
  };

  const expSorted = (data.experience || [])
    .slice()
    .sort((a, b) => parseDate(b.end) - parseDate(a.end) || parseDate(b.start) - parseDate(a.start));

  const renderExpRow = (e) => `
    <li class="exp">
      ${e.logo
        ? `<img class="exp__logo${e.logo_fill ? ' exp__logo--fill' : ''}" src="${esc(e.logo)}" alt="" width="32" height="32" />`
        : '<span class="exp__logo"></span>'}
      <div class="exp__main">
        <span class="exp__org">${e.url
          ? `<a href="${esc(e.url)}" target="_blank" rel="noopener">${esc(e.org || '')}</a>`
          : esc(e.org || '')}</span>
        <span class="exp__role">${esc(e.role || '')}</span>
        ${e.detail ? `<span class="exp__detail">${esc(e.detail)}</span>` : ''}
        <span class="exp__when">${esc(e.start || '')}${e.end ? ` – ${esc(e.end)}` : ''}${e.location ? ` · ${esc(e.location)}` : ''}</span>
      </div>
    </li>
  `;

  const renderExpCol = (title, rows) => `
    <div>
      <h2 class="section-title">${title}</h2>
      <ul class="exp-list">${rows.map(renderExpRow).join('')}</ul>
    </div>
  `;

  document.getElementById('experience').innerHTML = `
    <div class="exp-cols">
      ${renderExpCol('Education', expSorted.filter((e) => e.type === 'education').sort((a, b) => parseDate(b.start) - parseDate(a.start)))}
      ${renderExpCol('Experience', expSorted.filter((e) => e.type !== 'education'))}
    </div>
  `;

  /* ────── news ────── */
  document.getElementById('news').innerHTML = `
    <h2 class="section-title">News</h2>
    <ul class="news">
      ${(data.news || []).map((n) => `<li><time>${esc(n.date || '')}</time><div>${linkify(n.text || '')}</div></li>`).join('')}
    </ul>
  `;

  /* ────── projects ────── */
  const leadSet = new Set(data.lead || []);
  const coleadSet = new Set(data.colead || []);
  document.getElementById('projects').innerHTML = `
    <div class="section-head">
      <h2 class="section-title">Projects</h2>
      <div class="filters">
        <button class="filter" data-key="led" aria-pressed="false"><i class="fa-solid fa-star"></i> led <i class="fa-regular fa-star"></i> co-led</button>
        ${(data.domains || []).map((t) => `<button class="filter" data-key="${esc(t)}" aria-pressed="false">${esc(t)}</button>`).join('')}
      </div>
    </div>
    ${(data.projects || []).filter((p) => !p.hidden).map((p) => {
      const meta = renderPubMeta(p);
      const aff = p.affiliation ? esc(p.affiliation) : '';
      const links = renderLinkRow(p.links, ' · ');
      const head = [meta, aff, links].filter(Boolean).join(' · ');
      const hasAuthors = (p.authors || []).length;
      const star = leadSet.has(p.id)
        ? '<i class="fa-solid fa-star pub__star" aria-label="Led" title="Led"></i>'
        : coleadSet.has(p.id)
          ? '<i class="fa-regular fa-star pub__star" aria-label="Co-led" title="Co-led"></i>'
          : '';
      const video = p.media && p.media.video ? esc(p.media.video) : '';
      const image = p.media && p.media.image ? esc(p.media.image) : '';
      const hasMedia = !!(video || image);
      const mediaInner = video
        ? `<video data-src="${video}" muted loop playsinline preload="none"></video>`
        : image
          ? `<img src="${image}" alt="${esc(p.title)}" loading="lazy" />`
          : '';
      const mediaBlock = hasMedia ? `<div class="pub__media">${mediaInner}</div>` : '';
      const body = `
        <div class="pub__body">
          ${head || star ? `<p class="pub__meta">${star}${head}</p>` : ''}
          <h3 class="pub__title">${esc(p.title)}</h3>
          ${hasAuthors ? `<p class="pub__authors">${renderAuthors(p.authors)}</p>` : ''}
          ${p.description ? `<p class="pub__desc">${esc(p.description)}</p>` : ''}
          ${(p.tags || []).length
            ? `<div class="pub__tags">${p.tags.map((t) => `<span class="tag">${esc(t)}</span>`).join('')}</div>`
            : ''}
        </div>`;
      const cls = ['pub'];
      if (star) cls.push('is-highlight');
      if (hasMedia) cls.push('has-media');
      const keys = [...(p.domains || [])];
      if (leadSet.has(p.id) || coleadSet.has(p.id)) keys.push('led');
      return `<article class="${cls.join(' ')}" data-keys="${esc(keys.join('|'))}">${mediaBlock}${body}</article>`;
    }).join('')}
  `;

  /* ────── project filters: union of selected tags, none selected shows all ────── */
  const activeFilters = new Set();
  document.querySelector('#projects .filters').addEventListener('click', (e) => {
    const btn = e.target.closest('.filter');
    if (!btn) return;
    const key = btn.dataset.key;
    if (activeFilters.has(key)) activeFilters.delete(key); else activeFilters.add(key);
    btn.classList.toggle('is-on', activeFilters.has(key));
    btn.setAttribute('aria-pressed', activeFilters.has(key));
    document.querySelectorAll('#projects .pub').forEach((el) => {
      const show = !activeFilters.size || el.dataset.keys.split('|').some((k) => activeFilters.has(k));
      el.classList.toggle('is-filtered', !show);
    });
  });

  /* ────── media loading bar: hide once the image or first video frame is in ────── */
  ['load', 'loadeddata'].forEach((ev) => document.getElementById('projects').addEventListener(ev, (e) => {
    const box = e.target.closest('.pub__media');
    if (box) box.classList.add('is-loaded');
  }, true));

  /* ────── lazy card videos: load and play near the viewport, pause when off-screen ────── */
  const cardVideos = document.querySelectorAll('.pub__media video[data-src]');
  if ('IntersectionObserver' in window) {
    const vio = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        const v = e.target;
        if (e.isIntersecting) {
          if (!v.src) v.src = v.dataset.src;
          v.play().catch(() => {});
        } else {
          v.pause();
        }
      });
    }, { rootMargin: '200px 0px' });
    cardVideos.forEach((v) => vio.observe(v));
  } else {
    cardVideos.forEach((v) => { v.src = v.dataset.src; v.autoplay = true; });
  }

  /* ────── honors ────── */
  document.getElementById('honors').innerHTML = `
    <h2 class="section-title">Honors</h2>
    ${(data.honors || []).map((h) => `
      <div class="honor">
        <div class="honor__when">${esc(h.year || '—')}</div>
        <div class="honor__main">
          <div class="honor__title">${esc(h.title || '')}</div>
          ${h.venue ? `<div class="honor__venue">${esc(h.venue)}</div>` : ''}
          ${h.detail ? `<div class="honor__detail">${esc(h.detail)}</div>` : ''}
        </div>
      </div>
    `).join('')}
  `;

  /* ────── footer ────── */
  const updated = (() => {
    if (!lastModified) return '';
    const d = new Date(lastModified);
    return isNaN(d) ? '' : d.toISOString().slice(0, 10);
  })();
  document.getElementById('footer-copy').innerHTML =
    `Designed by <a href="https://neutrinoliu.github.io/" target="_blank" rel="noopener">${esc(profile.name)}</a> and Claude with ` +
    `<i class="fa-solid fa-heart footer__heart" aria-label="love"></i>` +
    `<br>` +
    (updated ? `Last updated ${updated}` : '') +
    `<span id="footer-stats"></span>`;

  /* ────── hit counter (hitscounter.dev, best effort) ────── */
  (async () => {
    try {
      const res = await fetch(
        'https://hitscounter.dev/api/hit?output=json&url=https%3A%2F%2Fneutrinoliu.github.io%2F&label=&icon=github&color=%23212529&message=&style=flat&tz=UTC'
      );
      if (!res.ok) return;
      const { total_hits } = await res.json();
      if (typeof total_hits === 'number') {
        const slot = document.getElementById('footer-stats');
        if (slot) slot.innerHTML =
          ` · <a class="footer__visitors" href="https://cloud.umami.is/share/tYjZrvKVy6hGP3sB" target="_blank" rel="noopener">${total_hits.toLocaleString()} views</a>`;
      }
    } catch (_) { /* silent */ }
  })();

  /* ────── active section highlight ────── */
  const navLinks = Array.from(document.querySelectorAll('.nav__links a[href^="#"]'));
  const map = new Map();
  navLinks.forEach((a) => {
    const id = a.getAttribute('href').slice(1);
    const el = document.getElementById(id);
    if (el) map.set(id, a);
  });

  if ('IntersectionObserver' in window && map.size) {
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) {
            navLinks.forEach((a) => a.classList.remove('is-active'));
            const a = map.get(e.target.id);
            if (a) a.classList.add('is-active');
          }
        });
      },
      { rootMargin: '-40% 0px -55% 0px', threshold: 0 }
    );
    map.forEach((_, id) => io.observe(document.getElementById(id)));
  }
})();
