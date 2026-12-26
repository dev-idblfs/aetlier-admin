import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateInvoiceTotal, discountForTotal } from '../utils/invoice/calculations.js';

const cases = [
  [[{ quantity: 1, unit_price: 6000 }], 0],
  [[{ quantity: 5, unit_price: 1499, tax_rate: 18 }], 0],
  [[{ quantity: 2, unit_price: 99999, tax_rate: 5 }, { quantity: 3, unit_price: 333.33, tax_rate: 18 }], 250],
];

test('the discount worked out from a final price gives that total', () => {
  for (const [lineItems, coinsRedeemed] of cases) {
    const full = calculateInvoiceTotal({ lineItems, coinsRedeemed }).total;
    for (let finalTotal = 0; finalTotal <= full; finalTotal += Math.max(1, Math.floor(full / 997))) {
      for (const preferredType of ['PERCENTAGE', 'FIXED']) {
        const d = discountForTotal({ lineItems, coinsRedeemed, finalTotal, preferredType });
        const { total } = calculateInvoiceTotal({ lineItems, coinsRedeemed, discountType: d.type, discountValue: d.value });
        assert.equal(total, finalTotal);
      }
    }
  }
});

test('a clean discount stays a percentage and nothing priced gives nothing', () => {
  const lineItems = [{ quantity: 1, unit_price: 6000 }];
  assert.deepEqual(discountForTotal({ lineItems, finalTotal: 4500 }), { type: 'PERCENTAGE', value: 25 });
  assert.deepEqual(discountForTotal({ lineItems, finalTotal: 9000 }), { type: 'PERCENTAGE', value: 0 });
  assert.equal(discountForTotal({ lineItems: [], finalTotal: 100 }), null);
});

test('a negative final price changes nothing', () => {
  const lineItems = [{ quantity: 1, unit_price: 6000 }];
  assert.equal(discountForTotal({ lineItems, finalTotal: -500 }), null);
});
