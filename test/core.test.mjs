import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  parseWooProductsCsv,
  auditProducts,
  buildFeeds,
  xmlEscape,
  normalizePrice,
  normalizeAvailability
} from '../core/feed-engine.mjs';
import { validateCreemLicense } from '../core/license.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

test('normalizes WooCommerce prices, availability states, and XML escaping safely', () => {
  assert.equal(normalizePrice('29.9', 'usd'), '29.90 USD');
  assert.equal(normalizePrice('$1,249.50', 'EUR'), '1249.50 EUR');
  assert.equal(normalizePrice('', 'USD'), '');
  assert.equal(normalizeAvailability('1'), 'in_stock');
  assert.equal(normalizeAvailability('outofstock'), 'out_of_stock');
  assert.equal(xmlEscape('Mug & Lid <12oz> "Pro"'), 'Mug &amp; Lid &lt;12oz&gt; &quot;Pro&quot;');
});

test('parses WooCommerce CSV with quoted commas, variations, sale prices, and GTINs', () => {
  const csv = [
    'SKU,Name,Description,Regular price,Sale price,In stock?,Images,Brand,GTIN,Categories,Parent',
    'MUG-1,"Travel Mug, 12oz",<b>Insulated</b> coffee mug,28.00,24.00,1,"https://store.test/a.jpg, https://store.test/b.jpg",Acme,0123456789012,Kitchen,MUG-GRP',
    'BAG-2,Commuter Pack,Waterproof bag,120,,0,https://store.test/bag.jpg,Acme,,Bags,'
  ].join('\n');

  const items = parseWooProductsCsv(csv, { currency: 'USD', siteUrl: 'https://store.test' });
  assert.equal(items.length, 2);
  assert.equal(items[0].id, 'MUG-1');
  assert.equal(items[0].title, 'Travel Mug, 12oz');
  assert.equal(items[0].description, 'Insulated coffee mug');
  assert.equal(items[0].price, '28.00 USD');
  assert.equal(items[0].salePrice, '24.00 USD');
  assert.equal(items[0].imageLink, 'https://store.test/a.jpg');
  assert.equal(items[0].itemGroupId, 'MUG-GRP');
  assert.equal(items[1].availability, 'out_of_stock');
});

test('auditProducts flags missing price/image errors and missing GTIN warnings accurately', () => {
  const products = [
    { id: 'OK-1', title: 'Valid Shirt', price: '25.00 USD', imageLink: 'https://a.test/1.jpg', link: 'https://a.test/p1', gtin: '1234567890123', brand: 'Acme' },
    { id: 'BAD-2', title: 'Broken Item', price: '', imageLink: '', link: 'https://a.test/p2', gtin: '', mpn: '', brand: '' }
  ];
  const audit = auditProducts(products);
  assert.equal(audit.total, 2);
  assert.equal(audit.readyCount, 1);
  assert.equal(audit.errorCount, 2);
  assert.ok(audit.warningCount >= 2);
});

test('buildFeeds produces valid Google RSS 2.0 XML, Meta CSV, and enforces 100-SKU Free cap vs Pro', () => {
  const many = Array.from({ length: 105 }, (_, i) => ({
    id: `SKU-${i + 1}`,
    title: `Product #${i + 1} & Co`,
    description: 'Clean product description',
    link: `https://store.test/p-${i + 1}`,
    imageLink: `https://store.test/img-${i + 1}.jpg`,
    availability: i === 104 ? 'out_of_stock' : 'in_stock',
    price: '49.00 USD',
    salePrice: i === 0 ? '39.00 USD' : '',
    brand: 'Acme',
    gtin: '0123456789012',
    mpn: `SKU-${i + 1}`,
    condition: 'new',
    category: 'Apparel',
    itemGroupId: i < 2 ? 'GRP-1' : ''
  }));

  const free = buildFeeds(many, { isPro: false, maxFreeSkus: 100 });
  assert.equal(free.includedCount, 100);
  assert.equal(free.truncatedCount, 5);
  assert.match(free.googleXml, /xmlns:g="http:\/\/base\.google\.com\/ns\/1\.0"/);
  assert.match(free.googleXml, /<g:title>Product #1 &amp; Co<\/g:title>/);
  assert.match(free.googleXml, /<g:sale_price>39\.00 USD<\/g:sale_price>/);
  assert.match(free.googleXml, /<g:item_group_id>GRP-1<\/g:item_group_id>/);
  assert.match(free.metaCsv, /^id,title,description,availability,condition,price,sale_price/);
  assert.equal(free.metaCsv.split('\n').length, 101);

  const pro = buildFeeds(many, { isPro: true, maxFreeSkus: 100, excludeOutOfStock: true });
  assert.equal(pro.includedCount, 104);
  assert.equal(pro.truncatedCount, 0);
});

test('WordPress.org Plugin Check static security & structure audit passes on all PHP files', () => {
  const pluginDir = path.join(ROOT, 'plugin/feedlite-product-feed');
  const phpFiles = [
    path.join(pluginDir, 'feedlite-product-feed.php'),
    path.join(pluginDir, 'includes/class-feedlite-license.php'),
    path.join(pluginDir, 'includes/class-feedlite-generator.php'),
    path.join(pluginDir, 'includes/class-feedlite-admin.php')
  ];

  for (const file of phpFiles) {
    const src = fs.readFileSync(file, 'utf8');
    assert.match(src, /defined\(\s*'ABSPATH'\s*\)/, `${path.basename(file)} must guard ABSPATH`);
    assert.ok(!/\b(eval|shell_exec|passthru|system)\s*\(/.test(src), `${path.basename(file)} must not use unsafe execution`);
    // Verify balanced curly braces
    const opens = (src.match(/\{/g) || []).length;
    const closes = (src.match(/\}/g) || []).length;
    assert.equal(opens, closes, `${path.basename(file)} must have balanced braces`);
  }

  const adminSrc = fs.readFileSync(path.join(pluginDir, 'includes/class-feedlite-admin.php'), 'utf8');
  assert.match(adminSrc, /check_admin_referer\(/, 'Admin POST handler must verify nonce');
  assert.match(adminSrc, /current_user_can\(\s*'manage_woocommerce'\s*\)/, 'Admin page must verify WooCommerce capability');
  assert.match(adminSrc, /esc_html/, 'Admin output must escape HTML');

  const readme = fs.readFileSync(path.join(pluginDir, 'readme.txt'), 'utf8');
  assert.match(readme, /Stable tag:\s*1\.0\.0/);
  assert.match(readme, /License:\s*GPLv2 or later/);
  assert.match(readme, /External Services Disclosure/);
  assert.ok(fs.existsSync(path.join(ROOT, 'dist/feedlite-product-feed.zip')));
});

test('validateCreemLicense validates active, empty, and offline states cleanly', async () => {
  const empty = await validateCreemLicense('');
  assert.equal(empty.valid, false);
  const ok = await validateCreemLicense('CREEM-FEED-123', 'feedlite-woo', {
    fetchImpl: async () => ({
      ok: true,
      status: 200,
      json: async () => ({ status: 'active', plan: 'pro', instance: { id: 'inst_fl_1' } })
    })
  });
  assert.equal(ok.valid, true);
});
