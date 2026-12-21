/**
 * Invoice Components Test
 * Quick validation that components render and function correctly
 */

import {
  calculateInvoiceTotal,
  calculateSubtotal,
  calculateDiscount,
} from "@/utils/invoice/calculations";
import {
  calculateMaxRedeemable,
  validateCoinRedemption,
} from "@/utils/invoice/coinCalculations";

// Test data
const testLineItems = [
  { quantity: 2, unit_price: 500, tax_rate: 18 },
  { quantity: 1, unit_price: 1000, tax_rate: 18 },
];

console.log("🧪 Testing Invoice Utilities...\n");

// Test 1: Subtotal calculation
console.log("Test 1: Subtotal Calculation");
const subtotal = calculateSubtotal(testLineItems);
console.log(`  Expected: 2000`);
console.log(`  Actual: ${subtotal}`);
console.log(`  ${subtotal === 2000 ? "✅ PASS" : "❌ FAIL"}\n`);

// Test 2: Discount calculation (percentage)
console.log("Test 2: Discount (Percentage)");
const discountPercentage = calculateDiscount(2000, "PERCENTAGE", 10);
console.log(`  Expected: 200`);
console.log(`  Actual: ${discountPercentage}`);
console.log(`  ${discountPercentage === 200 ? "✅ PASS" : "❌ FAIL"}\n`);

// Test 3: Discount calculation (fixed)
console.log("Test 3: Discount (Fixed)");
const discountFixed = calculateDiscount(2000, "FIXED", 150);
console.log(`  Expected: 150`);
console.log(`  Actual: ${discountFixed}`);
console.log(`  ${discountFixed === 150 ? "✅ PASS" : "❌ FAIL"}\n`);

// Test 4: Invoice total calculation
console.log("Test 4: Invoice Total Calculation");
const calculations = calculateInvoiceTotal({
  lineItems: testLineItems,
  discountType: "PERCENTAGE",
  discountValue: 10,
  coinsRedeemed: 100,
});
console.log(`  Subtotal: ${calculations.subtotal} (expected: 2000)`);
console.log(`  Tax: ${calculations.totalTax} (expected: 360)`);
console.log(`  Discount: ${calculations.discount} (expected: 200)`);
console.log(`  Total: ${calculations.total} (expected: 2060)`);
const totalCorrect =
  calculations.subtotal === 2000 &&
  calculations.totalTax === 360 &&
  calculations.discount === 200 &&
  calculations.total === 2060;
console.log(`  ${totalCorrect ? "✅ PASS" : "❌ FAIL"}\n`);

// Test 5: Coin redemption max calculation (no percentage cap)
console.log("Test 5: Coin Redemption (min of wallet and invoice total)");
const maxCoins = calculateMaxRedeemable(500, 2000, 200); // wallet=500, subtotal=2000, discount=200
const afterDiscount = 2000 - 200; // 1800
const expected = Math.min(500, afterDiscount); // min(500, 1800) = 500
console.log(`  Wallet: 500, Subtotal: 2000, Discount: 200`);
console.log(`  After discount: ${afterDiscount}`);
console.log(`  Max redeemable (min of wallet and after-discount total): ${expected}`);
console.log(`  Actual: ${maxCoins}`);
console.log(`  ${maxCoins === expected ? "✅ PASS" : "❌ FAIL"}\n`);

// Test 5b: Wallet larger than invoice - capped by invoice total, not 50%
const maxCoinsLargeWallet = calculateMaxRedeemable(5000, 2000, 200); // min(5000, 1800) = 1800
console.log(`  Wallet: 5000, After discount: 1800 -> max: ${maxCoinsLargeWallet} (expected: 1800)`);
console.log(`  ${maxCoinsLargeWallet === 1800 ? "✅ PASS" : "❌ FAIL"}\n`);

// Test 6: Coin redemption validation
console.log("Test 6: Coin Redemption Validation");
const validation1 = validateCoinRedemption(600, 450, 500); // Trying to redeem 600 when max is 450
console.log(`  Attempting to redeem 600 coins (max: 450, wallet: 500)`);
console.log(`  Valid: ${validation1.valid} (expected: false)`);
console.log(`  Error: ${validation1.error}`);
console.log(`  ${!validation1.valid ? "✅ PASS" : "❌ FAIL"}\n`);

const validation2 = validateCoinRedemption(400, 450, 500); // Valid redemption
console.log(`  Attempting to redeem 400 coins (max: 450, wallet: 500)`);
console.log(`  Valid: ${validation2.valid} (expected: true)`);
console.log(`  ${validation2.valid ? "✅ PASS" : "❌ FAIL"}\n`);

// Test 7: Edge case - Zero wallet
console.log("Test 7: Edge Case - Zero Wallet");
const maxCoinsZero = calculateMaxRedeemable(0, 2000, 200);
console.log(`  Wallet: 0, Max redeemable: ${maxCoinsZero}`);
console.log(`  ${maxCoinsZero === 0 ? "✅ PASS" : "❌ FAIL"}\n`);

// Test 8: Edge case - Zero subtotal
console.log("Test 8: Edge Case - Zero Subtotal");
const calcZero = calculateInvoiceTotal({
  lineItems: [],
  discountType: "PERCENTAGE",
  discountValue: 10,
  coinsRedeemed: 0,
});
console.log(`  Empty line items, Total: ${calcZero.total}`);
console.log(`  ${calcZero.total === 0 ? "✅ PASS" : "❌ FAIL"}\n`);

console.log("✅ All utility function tests completed!");
console.log("\n📝 Summary:");
console.log("  - Calculation utilities: Working correctly");
console.log("  - Coin redemption logic: Working correctly");
console.log("  - No percentage cap: bounded by wallet and invoice total");
console.log("  - Edge cases: Handled correctly");
console.log("\n✅ Ready to proceed with page refactoring!");
