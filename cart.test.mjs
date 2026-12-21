import assert from 'node:assert/strict';
import { sanitize, lines, total, count, onRequest, orderMessage, whatsappUrl, naira } from './cart.js';

const catalog = {
  'glass-ball': { name: 'Glass Ball', category: 'Decor', price: 75000 },
  'dining-set': { name: 'Dining Set', category: 'Dining', price: 900000 },
  'wall-hooks': { name: 'Wall Hooks', category: 'New in', price: 6500, unit: 'per pack' },
  baskets: { name: 'Storage Baskets', category: 'New in', price: null },
};

// sanitize: unknown ids, junk and inherited keys dropped; quantities floored and capped
assert.deepEqual(sanitize({ 'glass-ball': '2', 'dining-set': 1.9, ghost: 3, x: -1 }, catalog), { 'glass-ball': 2, 'dining-set': 1 });
assert.deepEqual(sanitize({ 'glass-ball': 500 }, catalog), { 'glass-ball': 99 });
assert.deepEqual(sanitize({ toString: 1, 'glass-ball': 'abc' }, catalog), {});
assert.deepEqual(sanitize(null, catalog), {});

// priced only
let ls = lines({ 'glass-ball': 2, 'dining-set': 1 }, catalog);
assert.equal(total(ls), 1_050_000);
assert.equal(count(ls), 3);
assert.equal(naira(1050000), '₦1,050,000');
let msg = orderMessage(ls);
assert.match(msg, /1\. Glass Ball \(Decor, ref glass-ball\)\n {3}2 × ₦75,000 = ₦150,000/);
assert.match(msg, /Total: ₦1,050,000\n/);

// unit label and price-on-request items
ls = lines({ 'wall-hooks': 3, baskets: 2 }, catalog);
assert.equal(total(ls), 19_500);
assert.equal(onRequest(ls), 1);
msg = orderMessage(ls);
assert.match(msg, /3 × ₦6,500 per pack = ₦19,500/);
assert.match(msg, /2 × price on request/);
assert.match(msg, /Total: ₦19,500 \+ 1 item priced on request/);

// only on-request items
assert.match(orderMessage(lines({ baskets: 1 }, catalog)), /Total: ₦0 \+ 1 item priced on request/);

const url = whatsappUrl(msg);
assert.ok(url.startsWith('https://wa.me/2347039602582?text='));
assert.equal(decodeURIComponent(url.split('text=')[1]), msg);

console.log('cart tests passed');
