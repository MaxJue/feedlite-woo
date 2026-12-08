/**
 * FeedLite Core — WooCommerce Product CSV Parser, Feed Health Auditor,
 * Google Merchant Center RSS 2.0 XML Generator & Meta Commerce Manager CSV Generator.
 * 100% pure ESM, zero external runtime dependencies.
 */

export function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;
  const src = String(text || '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');

  for (let i = 0; i < src.length; i += 1) {
    const ch = src[i];
    if (inQuotes) {
      if (ch === '"') {
        if (src[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((r) => r.some((c) => String(c || '').trim() !== ''));
}

export function csvEscape(value) {
  const s = String(value ?? '');
  if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

export function xmlEscape(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function stripHtml(str) {
  return String(str ?? '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function normalizePrice(rawPrice, currency = 'USD') {
  const cleaned = String(rawPrice ?? '').replace(/[^0-9.]/g, '');
  const num = Number.parseFloat(cleaned);
  if (!Number.isFinite(num) || num <= 0) return '';
  return `${num.toFixed(2)} ${String(currency || 'USD').toUpperCase()}`;
}

export function normalizeAvailability(raw) {
  const s = String(raw ?? '').trim().toLowerCase();
  if (!s || s === '1' || s === 'true' || s === 'instock' || s === 'in stock' || s === 'in_stock') {
    return 'in_stock';
  }
  if (s === '0' || s === 'false' || s === 'outofstock' || s === 'out of stock' || s === 'out_of_stock') {
    return 'out_of_stock';
  }
  if (/backorder|preorder/.test(s)) return 'backorder';
  return 'in_stock';
}

function findCol(headers, patterns) {
  const norm = headers.map((h) => String(h || '').trim().toLowerCase());
  for (const rx of patterns) {
    for (let i = 0; i < norm.length; i += 1) {
      if (rx.test(norm[i])) return i;
    }
  }
  return -1;
}

/**
 * Parse a WooCommerce Product Export CSV into normalized feed product items.
 */
export function parseWooProductsCsv(csvText, options = {}) {
  const currency = String(options.currency || 'USD').toUpperCase();
  const siteUrl = String(options.siteUrl || 'https://example-store.com').replace(/\/+$/, '');
  const defaultBrand = String(options.defaultBrand || 'StoreBrand');

  const rows = parseCsv(csvText);
  if (rows.length < 2) return [];
  const headers = rows[0];

  const colId = findCol(headers, [/^sku$/, /^id$/, /product.?id/]);
  const colTitle = findCol(headers, [/^name$/, /^title$/, /product.?name/]);
  const colDesc = findCol(headers, [/^description$/, /short.?description/]);
  const colPrice = findCol(headers, [/regular.?price/, /^price$/]);
  const colSale = findCol(headers, [/sale.?price/]);
  const colStock = findCol(headers, [/in.?stock/, /availability/, /stock.?status/]);
  const colImage = findCol(headers, [/^images?$/, /image.?link/, /image.?url/]);
  const colLink = findCol(headers, [/^link$/, /^url$/, /permalink/]);
  const colBrand = findCol(headers, [/^brand$/, /brands/, /manufacturer/]);
  const colGtin = findCol(headers, [/^gtin$/, /ean/, /upc/, /barcode/, /isbn/]);
  const colMpn = findCol(headers, [/^mpn$/, /^sku$/]);
  const colCategory = findCol(headers, [/google.?product.?category/, /^categories?$/, /category/]);
  const colParent = findCol(headers, [/^parent$/, /item.?group.?id/]);
  const colCondition = findCol(headers, [/^condition$/]);

  const products = [];
  for (let r = 1; r < rows.length; r += 1) {
    const row = rows[r];
    const get = (idx) => (idx >= 0 && idx < row.length ? String(row[idx] ?? '').trim() : '');

    const title = stripHtml(get(colTitle));
    const id = get(colId) || `SKU-${r}`;
    if (!title && !id) continue;

    const rawImages = get(colImage);
    const firstImage = rawImages.split(',').map((s) => s.trim()).find((s) => /^https?:\/\//i.test(s)) || '';
    const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || id.toLowerCase();
    const link = get(colLink) || `${siteUrl}/product/${slug}/`;
    const price = normalizePrice(get(colPrice), currency);
    const salePrice = normalizePrice(get(colSale), currency);

    products.push({
      id,
      title,
      description: stripHtml(get(colDesc)) || title,
      link,
      imageLink: firstImage,
      availability: normalizeAvailability(get(colStock)),
      price,
      salePrice,
      brand: get(colBrand) || defaultBrand,
      gtin: get(colGtin),
      mpn: get(colMpn) || id,
      condition: (get(colCondition) || 'new').toLowerCase(),
      category: get(colCategory),
      itemGroupId: get(colParent)
    });
  }
  return products;
}

/**
 * Audit feed readiness for Google Merchant Center & Meta Catalog compliance.
 */
export function auditProducts(products = []) {
  const issues = [];
  let readyCount = 0;

  for (const p of products) {
    const pIssues = [];
    if (!p.title) pIssues.push({ severity: 'error', field: 'title', message: 'Missing product title' });
    else if (p.title.length > 150) pIssues.push({ severity: 'warning', field: 'title', message: `Title exceeds 150 chars (${p.title.length})` });

    if (!p.price) pIssues.push({ severity: 'error', field: 'price', message: 'Missing or invalid regular price' });
    if (!p.imageLink || !/^https?:\/\//i.test(p.imageLink)) pIssues.push({ severity: 'error', field: 'image_link', message: 'Missing valid HTTPS image URL' });
    if (!p.link || !/^https?:\/\//i.test(p.link)) pIssues.push({ severity: 'error', field: 'link', message: 'Missing valid product URL' });
    if (!p.gtin && !p.mpn) pIssues.push({ severity: 'warning', field: 'gtin', message: 'Missing GTIN/EAN/UPC and MPN' });
    if (!p.brand) pIssues.push({ severity: 'warning', field: 'brand', message: 'Missing brand attribute' });

    const hasError = pIssues.some((x) => x.severity === 'error');
    if (!hasError) readyCount += 1;
    for (const iss of pIssues) {
      issues.push({ id: p.id, title: p.title, ...iss });
    }
  }

  return {
    total: products.length,
    readyCount,
    errorCount: issues.filter((i) => i.severity === 'error').length,
    warningCount: issues.filter((i) => i.severity === 'warning').length,
    issues
  };
}

/**
 * Generate Google Merchant Center RSS 2.0 XML + Meta Commerce Manager CSV with Free 100-SKU cap vs Pro Unlimited.
 */
export function buildFeeds(products = [], options = {}) {
  const isPro = Boolean(options.isPro);
  const maxFreeSkus = options.maxFreeSkus ?? 100;
  const storeName = String(options.storeName || 'WooCommerce Store');
  const storeUrl = String(options.storeUrl || 'https://example-store.com');
  const excludeOutOfStock = Boolean(options.excludeOutOfStock);

  const filtered = excludeOutOfStock
    ? products.filter((p) => p.availability !== 'out_of_stock')
    : products;

  const included = isPro ? filtered : filtered.slice(0, maxFreeSkus);
  const truncatedCount = Math.max(0, filtered.length - included.length);
  const audit = auditProducts(included);

  // 1. Google Shopping RSS 2.0 XML
  const itemBlocks = included.map((p) => {
    const lines = [
      '    <item>',
      `      <g:id>${xmlEscape(p.id)}</g:id>`,
      `      <g:title>${xmlEscape(p.title.slice(0, 150))}</g:title>`,
      `      <g:description>${xmlEscape(p.description.slice(0, 5000))}</g:description>`,
      `      <g:link>${xmlEscape(p.link)}</g:link>`,
      `      <g:image_link>${xmlEscape(p.imageLink)}</g:image_link>`,
      `      <g:availability>${xmlEscape(p.availability)}</g:availability>`,
      `      <g:price>${xmlEscape(p.price)}</g:price>`
    ];
    if (p.salePrice) lines.push(`      <g:sale_price>${xmlEscape(p.salePrice)}</g:sale_price>`);
    lines.push(`      <g:condition>${xmlEscape(p.condition || 'new')}</g:condition>`);
    if (p.brand) lines.push(`      <g:brand>${xmlEscape(p.brand)}</g:brand>`);
    if (p.gtin) lines.push(`      <g:gtin>${xmlEscape(p.gtin)}</g:gtin>`);
    if (p.mpn) lines.push(`      <g:mpn>${xmlEscape(p.mpn)}</g:mpn>`);
    if (!p.gtin && !p.brand) lines.push('      <g:identifier_exists>false</g:identifier_exists>');
    if (p.category) lines.push(`      <g:google_product_category>${xmlEscape(p.category)}</g:google_product_category>`);
    if (p.itemGroupId) lines.push(`      <g:item_group_id>${xmlEscape(p.itemGroupId)}</g:item_group_id>`);
    lines.push('    </item>');
    return lines.join('\n');
  });

  const googleXml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">',
    '  <channel>',
    `    <title>${xmlEscape(storeName)} — Google Shopping Feed (FeedLite)</title>`,
    `    <link>${xmlEscape(storeUrl)}</link>`,
    `    <description>Clean read-only WooCommerce product feed generated by FeedLite (0 ad-account conflicts).</description>`,
    ...itemBlocks,
    '  </channel>',
    '</rss>'
  ].join('\n');

  // 2. Meta Commerce Manager CSV
  const metaHeader = [
    'id', 'title', 'description', 'availability', 'condition',
    'price', 'sale_price', 'link', 'image_link', 'brand',
    'google_product_category', 'item_group_id'
  ];
  const metaRows = [
    metaHeader.join(','),
    ...included.map((p) => {
      const metaAvail = p.availability === 'in_stock' ? 'in stock' : p.availability === 'out_of_stock' ? 'out of stock' : 'available for order';
      return [
        p.id,
        p.title.slice(0, 200),
        p.description.slice(0, 5000),
        metaAvail,
        p.condition || 'new',
        p.price,
        p.salePrice || '',
        p.link,
        p.imageLink,
        p.brand,
        p.category,
        p.itemGroupId
      ].map(csvEscape).join(',');
    })
  ];
  const metaCsv = metaRows.join('\n');

  return {
    plan: isPro ? 'pro' : 'free',
    maxFreeSkus,
    totalInput: products.length,
    includedCount: included.length,
    truncatedCount,
    audit,
    googleXml,
    metaCsv
  };
}
