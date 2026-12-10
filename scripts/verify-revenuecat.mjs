/**
 * Static verification of RevenueCat wiring (no device IAP).
 * Run: node scripts/verify-revenuecat.mjs
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function parseEnv(filePath) {
  const out = {};
  if (!fs.existsSync(filePath)) return out;
  for (const line of fs.readFileSync(filePath, 'utf8').split('\n')) {
    if (!line.trim() || line.trim().startsWith('#')) continue;
    const i = line.indexOf('=');
    if (i === -1) continue;
    out[line.slice(0, i).trim()] = line.slice(i + 1).trim();
  }
  return out;
}

function coinsFromProduct(productId, map) {
  if (map[productId]) return map[productId];
  const n = productId.toLowerCase();
  if (n.includes('175')) return 175;
  if (n.includes('65')) return 65;
  if (n.includes('25')) return 25;
  return 0;
}

const client = parseEnv(path.join(root, '.env'));
const server = parseEnv(path.join(root, 'functions', '.env'));
const appJson = JSON.parse(fs.readFileSync(path.join(root, 'app.json'), 'utf8')).expo.extra;

const checks = [];
const ok = (msg) => checks.push({ ok: true, msg });
const fail = (msg) => checks.push({ ok: false, msg });

// Client RC keys
if (client.EXPO_PUBLIC_RC_API_KEY || client.EXPO_PUBLIC_RC_APPLE_API_KEY || client.EXPO_PUBLIC_RC_GOOGLE_API_KEY) {
  ok('RevenueCat API key present (test or platform)');
} else {
  fail('No RevenueCat API key in .env');
}

if (client.EXPO_PUBLIC_RC_ENTITLEMENT_PRO) {
  ok(`Entitlement: "${client.EXPO_PUBLIC_RC_ENTITLEMENT_PRO}"`);
} else {
  fail('EXPO_PUBLIC_RC_ENTITLEMENT_PRO missing');
}

for (const [key, label] of [
  ['EXPO_PUBLIC_RC_MONTHLY_PRODUCT_ID', 'Monthly subscription'],
  ['EXPO_PUBLIC_RC_YEARLY_PRODUCT_ID', 'Yearly subscription'],
  ['EXPO_PUBLIC_RC_COINS_25_PRODUCT_ID', '25-coin pack'],
  ['EXPO_PUBLIC_RC_COINS_65_PRODUCT_ID', '65-coin pack'],
  ['EXPO_PUBLIC_RC_COINS_175_PRODUCT_ID', '175-coin pack'],
]) {
  if (client[key]) ok(`${label}: ${client[key]}`);
  else fail(`${key} missing`);
}

// Backend coin map
const serverMap = {};
for (const [envKey, amount] of [
  ['RC_COINS_25_PRODUCT_ID', 25],
  ['RC_COINS_65_PRODUCT_ID', 65],
  ['RC_COINS_175_PRODUCT_ID', 175],
]) {
  const id = server[envKey] || client[`EXPO_PUBLIC_${envKey}`];
  if (id) serverMap[id] = amount;
}

for (const [envKey, amount] of [
  ['EXPO_PUBLIC_RC_COINS_25_PRODUCT_ID', 25],
  ['EXPO_PUBLIC_RC_COINS_65_PRODUCT_ID', 65],
  ['EXPO_PUBLIC_RC_COINS_175_PRODUCT_ID', 175],
]) {
  const id = client[envKey];
  if (!id) continue;
  const credited = coinsFromProduct(id, serverMap);
  if (credited === amount) {
    ok(`Backend credits ${amount} coins for ${id}`);
  } else {
    fail(`Backend would NOT credit ${id} (got ${credited}, need ${amount}). Set RC_COINS_* in functions/.env and redeploy functions.`);
  }
}

// app.json fallbacks
if (appJson.rcMonthlyProductId && appJson.rcYearlyProductId) {
  ok('app.json has subscription product fallbacks');
}
if (appJson.rcCoins25ProductId && appJson.rcCoins65ProductId && appJson.rcCoins175ProductId) {
  ok('app.json has coin product fallbacks');
} else {
  fail('app.json missing rcCoins*ProductId fallbacks (needed for EAS builds without .env)');
}

console.log('\n=== RevenueCat wiring verification ===\n');
let failed = 0;
for (const c of checks) {
  console.log(`${c.ok ? 'PASS' : 'FAIL'}: ${c.msg}`);
  if (!c.ok) failed += 1;
}

console.log('\n--- Flow summary ---');
console.log('Subscribe: paywall -> purchasePackage -> syncCoinTransactions + syncPremiumFromRevenueCat -> saveProfile(isPremium)');
console.log('Coins: shop -> purchasePackage -> syncCoinTransactionsToBackend -> applyCoinPurchase (Cloud Function)');
console.log('Web: RevenueCat disabled (test on iOS/Android device or dev build only)');
console.log('\n--- Manual test checklist ---');
console.log('1. Sign in on iOS/Android (not web)');
console.log('2. Paywall: buy monthly/yearly -> profile.isPremium true + AI scans free');
console.log('3. Shop: buy 25 coins -> nutriCoins increases after purchase');
console.log('4. Restore Purchases on shop restores coins + premium');

console.log(`\n${failed === 0 ? 'All static checks passed.' : `${failed} issue(s) need attention.`}\n`);
process.exit(failed > 0 ? 1 : 0);
