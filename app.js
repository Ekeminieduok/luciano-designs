import { sanitize, lines, total, count, onRequest, naira, orderMessage, whatsappUrl, MAX_QTY } from './cart.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const finePointer = matchMedia('(pointer: fine)').matches;

/* ---------- Catalog: index.html is the single source of truth ---------- */
const SEL = '[data-id][data-price]';
let sourceCards = $$(SEL);
if (!sourceCards.length) {
  // Other pages (FAQ) read the products from the home page so the cart still works there.
  try {
    const doc = new DOMParser().parseFromString(await (await fetch('index.html')).text(), 'text/html');
    sourceCards = [...doc.querySelectorAll(SEL)];
  } catch { /* offline: cart shows what it can, and is never overwritten (see save) */ }
}
const catalog = {};
for (const c of sourceCards) {
  const id = c.dataset.id;
  if (catalog[id]) continue; // shortcut: same id may appear twice; first entry wins
  const p = c.dataset.price;
  catalog[id] = {
    name: $('h3', c).textContent.trim(),
    category: $('.cat', c).textContent.trim(),
    price: p === '' ? null : Number(p),
    unit: c.dataset.unit || '',
    img: c.querySelector('img')?.getAttribute('src') || c.querySelector('video')?.getAttribute('poster') || '',
  };
}
const hasCatalog = Object.keys(catalog).length > 0;
const priceText = (p) => (p.price == null ? 'price on request' : naira(p.price) + (p.unit ? ' ' + p.unit : ''));

/* ---------- Cart state ---------- */
const KEY = 'luciano-cart-v1';
const read = (raw) => { try { return sanitize(JSON.parse(raw), catalog); } catch { return {}; } };
let cart = read(localStorage.getItem(KEY));

const dialog = $('#cart');
const live = $('[data-live]');
const listEl = $('[data-lines]', dialog);
const purchase = $('[data-purchase]', dialog);
const cartBtn = $('.cart-btn');

function save() {
  if (!hasCatalog) return; // never wipe a stored cart we could not validate
  try { localStorage.setItem(KEY, JSON.stringify(cart)); } catch { /* private mode: cart lives for this visit only */ }
}

function setQty(id, qty) {
  qty = Math.max(0, Math.min(MAX_QTY, qty));
  if (qty) cart[id] = qty; else delete cart[id];
  save();
  render();
}

function render() {
  const ls = lines(cart, catalog);
  const n = count(ls), req = onRequest(ls);
  $$('[data-count]').forEach((el) => (el.textContent = n));
  $('[data-total]', dialog).textContent = naira(total(ls));
  const reqEl = $('[data-req]', dialog);
  reqEl.hidden = !req;
  reqEl.textContent = `+ ${req} item${req > 1 ? 's' : ''} priced on request, quoted on WhatsApp.`;
  $('[data-empty]', dialog).hidden = n > 0;
  purchase.disabled = n === 0;
  listEl.replaceChildren(...ls.map(lineEl));
}

function lineEl(l) {
  const li = document.createElement('li');
  li.className = 'line';
  li.dataset.id = l.id;
  li.innerHTML = `
    <img src="" alt="" width="64" height="80">
    <div class="line-info"><p class="cat"></p><h3></h3><p class="line-sub"></p></div>
    <div class="qty" role="group">
      <button type="button" class="icon-btn" data-dec><iconify-icon icon="solar:minus-circle-linear" aria-hidden="true"></iconify-icon></button>
      <output></output>
      <button type="button" class="icon-btn" data-inc><iconify-icon icon="solar:add-circle-linear" aria-hidden="true"></iconify-icon></button>
    </div>
    <button type="button" class="icon-btn" data-remove><iconify-icon icon="solar:trash-bin-minimalistic-linear" aria-hidden="true"></iconify-icon></button>`;
  // Text is set via textContent, never interpolated as HTML.
  $('img', li).src = catalog[l.id].img;
  $('.cat', li).textContent = l.category;
  $('h3', li).textContent = l.name;
  $('.line-sub', li).textContent = l.subtotal == null ? `${l.qty} × price on request` : `${priceText(l)} × ${l.qty} = ${naira(l.subtotal)}`;
  $('output', li).textContent = l.qty;
  $('.qty', li).setAttribute('aria-label', `Quantity of ${l.name}`);
  $('[data-dec]', li).setAttribute('aria-label', `Remove one ${l.name}`);
  $('[data-inc]', li).setAttribute('aria-label', `Add one more ${l.name}`);
  $('[data-inc]', li).disabled = l.qty >= MAX_QTY;
  $('[data-remove]', li).setAttribute('aria-label', `Remove ${l.name} from cart`);
  return li;
}

$$('.add').forEach((btn) => {
  const id = btn.closest(SEL).dataset.id;
  const p = catalog[id];
  btn.setAttribute('aria-label', `Add ${p.name}, ${priceText(p)}, to cart`);
  btn.addEventListener('click', () => {
    setQty(id, (cart[id] || 0) + 1);
    live.textContent = `${p.name} added. ${count(lines(cart, catalog))} items in cart.`;
    btn.classList.add('added'); btn.textContent = 'Added';
    cartBtn.classList.remove('bump'); void cartBtn.offsetWidth; cartBtn.classList.add('bump');
    clearTimeout(btn._t);
    btn._t = setTimeout(() => { btn.classList.remove('added'); btn.textContent = 'Add'; }, 1400);
  });
});

listEl.addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return;
  const id = b.closest('.line').dataset.id;
  const kind = b.hasAttribute('data-inc') ? 'inc' : b.hasAttribute('data-dec') ? 'dec' : 'remove';
  setQty(id, kind === 'inc' ? cart[id] + 1 : kind === 'dec' ? cart[id] - 1 : 0);
  // Re-render replaces nodes: keep keyboard focus where the user was.
  const next = kind !== 'remove' && $(`.line[data-id="${id}"] [data-${kind}]`, listEl);
  (next && !next.disabled ? next : $('[data-close]', dialog)).focus();
});

$('[data-clear]', dialog).addEventListener('click', () => { cart = {}; save(); render(); live.textContent = 'Cart cleared.'; });

purchase.addEventListener('click', () => {
  const ls = lines(cart, catalog);
  if (ls.length) location.href = whatsappUrl(orderMessage(ls));
});

let lenis;
cartBtn.addEventListener('click', () => { dialog.showModal(); lenis?.stop(); });
$('[data-close]', dialog).addEventListener('click', () => dialog.close());
dialog.addEventListener('click', (e) => { if (e.target === dialog) dialog.close(); }); // backdrop click
dialog.addEventListener('close', () => lenis?.start());
addEventListener('storage', (e) => { if (e.key === KEY) { cart = read(e.newValue); render(); } });

render();

/* ---------- Filters (home) ---------- */
const filterBtns = $$('.filters button');
filterBtns.forEach((b) => b.addEventListener('click', () => {
  const f = b.dataset.filter;
  filterBtns.forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
  $$('.list .row').forEach((r) => (r.hidden = f !== 'all' && $('.cat', r).textContent.trim() !== f));
  window.ScrollTrigger?.refresh();
}));

/* ---------- Videos: play only in view, never under reduced motion, pausable (WCAG 2.2.2) ---------- */
const videos = $$('video');
const toggle = $('[data-motion-toggle]');
let paused = reduced;
const visible = new Set();
const sync = () => videos.forEach((v) => (!paused && !document.hidden && visible.has(v) ? v.play().catch(() => {}) : v.pause()));
if (videos.length) {
  const io = new IntersectionObserver((es) => { es.forEach((e) => (e.isIntersecting ? visible.add(e.target) : visible.delete(e.target))); sync(); }, { threshold: 0.35 });
  videos.forEach((v) => io.observe(v));
  document.addEventListener('visibilitychange', sync);
  if (toggle) {
    const label = () => { toggle.textContent = paused ? 'Play videos' : 'Pause videos'; toggle.setAttribute('aria-pressed', String(paused)); };
    label();
    toggle.addEventListener('click', () => { paused = !paused; label(); sync(); });
  }
}

/* ---------- Motion (GSAP + Lenis). Skipped under reduced motion or if the CDN fails. ---------- */
const { gsap, ScrollTrigger, Lenis } = window;
if (!reduced && gsap && ScrollTrigger) {
  gsap.registerPlugin(ScrollTrigger);

  if (Lenis) {
    lenis = new Lenis({ lerp: 0.1 });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add((t) => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
    $$('a[href^="#"]').forEach((a) => a.addEventListener('click', (e) => {
      const t = $(a.getAttribute('href')); if (!t) return;
      e.preventDefault(); lenis.scrollTo(t, { offset: -72 });
      t.setAttribute('tabindex', '-1'); t.focus({ preventScroll: true });
    }));
  }

  // Split headings into words: visual copy hidden from AT, untouched copy for screen readers.
  const wrap = (node) => { const o = document.createElement('span'); o.className = 'w'; const i = document.createElement('span'); i.append(node); o.append(i); return o; };
  $$('.split').forEach((h) => {
    const sr = document.createElement('span'); sr.className = 'sr-only'; sr.textContent = h.textContent;
    const vis = document.createElement('span'); vis.setAttribute('aria-hidden', 'true');
    [...h.childNodes].forEach((n) => {
      if (n.nodeType === 3) n.textContent.split(/(\s+)/).forEach((w) => vis.append(/\S/.test(w) ? wrap(document.createTextNode(w)) : w));
      else vis.append(wrap(n.cloneNode(true)));
    });
    h.replaceChildren(sr, vis);
  });

  // Intro: words rise, the house window draws open.
  const intro = gsap.timeline({ defaults: { ease: 'expo.out' } });
  intro.from('h1 .w > span', { yPercent: 115, duration: 1.3, stagger: 0.08 })
       .from('.hero-fade', { opacity: 0, y: 18, duration: 0.9, stagger: 0.1 }, 0.4);
  if ($('.hero-window')) intro.from('.hero-window', { scale: 0.9, opacity: 0, duration: 1.6, ease: 'power3.out' }, 0.1);

  // Scroll: the roof squares off into a full panel; copy stays put (desktop only).
  gsap.matchMedia().add('(min-width: 900px)', () => {
    gsap.to('.hero-window', { clipPath: 'polygon(50% 0%, 100% 0%, 100% 100%, 0% 100%, 0% 0%)', ease: 'power2.inOut',
      scrollTrigger: { trigger: '.hero', pin: '.hero-stage', start: 'top top', end: '+=60%', scrub: 0.8 } });
  });

  $$('.split').forEach((h) => { if (h.closest('.hero, .faq-hero')) return;
    gsap.from($$('.w > span', h), { yPercent: 115, duration: 1.1, ease: 'expo.out', stagger: 0.06, scrollTrigger: { trigger: h, start: 'top 85%', once: true } });
  });

  const reveal = (sel, from, start) => {
    if (!$(sel)) return;
    gsap.set(sel, from);
    ScrollTrigger.batch(sel, { start, once: true, onEnter: (els) => gsap.to(els, { opacity: 1, x: 0, y: 0, duration: 0.9, ease: 'power3.out', stagger: 0.06, clearProps: 'transform' }) });
  };
  reveal('.reveal', { opacity: 0, y: 28 }, 'top 88%');
  reveal('.drop', { opacity: 0, x: 60 }, 'top 92%');
  reveal('.row', { opacity: 0, y: 24 }, 'top 95%');
  reveal('.faq-group details', { opacity: 0, y: 16 }, 'top 92%');
  if ($('.founder img')) gsap.fromTo('.founder img', { yPercent: -6, scale: 1.12 }, { yPercent: 6, ease: 'none', scrollTrigger: { trigger: '.studio', start: 'top bottom', end: 'bottom top', scrub: true } });

  // Price list: the photo follows the pointer (fine pointers only; touch keeps inline thumbnails).
  const peek = $('.peek');
  if (peek && finePointer) {
    document.documentElement.classList.add('peek-on');
    const qx = gsap.quickTo(peek, 'x', { duration: 0.5, ease: 'power3' });
    const qy = gsap.quickTo(peek, 'y', { duration: 0.5, ease: 'power3' });
    const list = $('.list');
    let raf = 0, ev;
    list.addEventListener('pointermove', (e) => { ev = e; if (!raf) raf = requestAnimationFrame(() => { raf = 0; qx(ev.clientX + 24); qy(ev.clientY - 150); }); });
    list.addEventListener('pointerover', (e) => {
      const row = e.target.closest('.row'); if (!row) return;
      const img = $('img', row); peek.src = img.currentSrc || img.src; peek.classList.toggle('cut', row.classList.contains('cut'));
      gsap.to(peek, { autoAlpha: 1, scale: 1, duration: 0.35, ease: 'power3.out' });
    });
    const hide = () => gsap.to(peek, { autoAlpha: 0, scale: 0.9, duration: 0.25 });
    list.addEventListener('pointerleave', hide);
    addEventListener('blur', hide);
    document.addEventListener('visibilitychange', () => document.hidden && hide());
  }

  document.fonts?.ready.then(() => ScrollTrigger.refresh());
  addEventListener('load', () => ScrollTrigger.refresh());
}
