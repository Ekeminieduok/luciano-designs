// Pure cart logic — no DOM, so it can be tested with `node cart.test.mjs`.
// A product price of null means "price on request": it goes in the order but not in the total.
export const VENDOR_PHONE = '2347039602582';
export const MAX_QTY = 99;

export const naira = (n) => '₦' + Math.round(n).toLocaleString('en-NG');

// localStorage is user-editable: keep only known ids with sane integer quantities.
export function sanitize(raw, catalog) {
  const out = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const [id, q] of Object.entries(raw)) {
    const qty = Math.min(MAX_QTY, Math.floor(Number(q)));
    if (Object.hasOwn(catalog, id) && qty > 0) out[id] = qty;
  }
  return out;
}

export function lines(cart, catalog) {
  return Object.entries(cart).map(([id, qty]) => {
    const p = catalog[id];
    return { id, qty, name: p.name, category: p.category, price: p.price, unit: p.unit || '', subtotal: p.price == null ? null : p.price * qty };
  });
}

export const total = (ls) => ls.reduce((s, l) => s + (l.subtotal ?? 0), 0);
export const count = (ls) => ls.reduce((s, l) => s + l.qty, 0);
export const onRequest = (ls) => ls.filter((l) => l.price == null).length;

export function orderMessage(ls) {
  const rows = ls.map((l, i) => {
    const price = l.price == null ? 'price on request' : `${naira(l.price)}${l.unit ? ' ' + l.unit : ''} = ${naira(l.subtotal)}`;
    return `${i + 1}. ${l.name} (${l.category}, ref ${l.id})\n   ${l.qty} × ${price}`;
  });
  const req = onRequest(ls);
  return [
    "Hi Luciano Designs, I'd like to purchase the following:",
    '',
    ...rows,
    '',
    `Items: ${count(ls)}`,
    `Total: ${naira(total(ls))}${req ? ` + ${req} item${req > 1 ? 's' : ''} priced on request` : ''}`,
    '',
    'Listed prices are starting prices. Please confirm the final price, availability and delivery.',
  ].join('\n');
}

export const whatsappUrl = (msg, phone = VENDOR_PHONE) =>
  `https://wa.me/${phone}?text=${encodeURIComponent(msg)}`;
