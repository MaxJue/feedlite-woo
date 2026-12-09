#!/usr/bin/env node
/**
 * Build FeedLite:
 * 1. Generates interactive browser-local WooCommerce CSV -> Google Shopping XML / Meta Catalog CSV tool in docs/index.html
 * 2. Generates docs/privacy.html
 * 3. Packages dist/feedlite-product-feed.zip ready for $0 WordPress.org Plugin Directory submission
 */

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DOCS_DIR = path.join(ROOT, 'docs');
const DIST_DIR = path.join(ROOT, 'dist');
const PLUGIN_PARENT = path.join(ROOT, 'plugin');

fs.mkdirSync(DOCS_DIR, { recursive: true });
fs.mkdirSync(DIST_DIR, { recursive: true });

function stripModuleSyntax(src) {
  return src
    .replace(/^import\s+[\s\S]*?;\s*$/gm, '')
    .replace(/^export\s+(async\s+)?function\s+/gm, '$1function ')
    .replace(/^export\s+const\s+/gm, 'const ');
}

const engineInline = stripModuleSyntax(fs.readFileSync(path.join(ROOT, 'core/feed-engine.mjs'), 'utf8'));
const licenseInline = stripModuleSyntax(fs.readFileSync(path.join(ROOT, 'core/license.mjs'), 'utf8'));

const indexHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>FeedLite — Clean Google Merchant XML &amp; Meta Catalog CSV Feed for WooCommerce</title>
  <meta name="description" content="Replace bloated official WooCommerce ad plugins. Generate clean Google Shopping XML and Meta Catalog CSV feeds with zero OAuth hijacking and zero conversion-pixel conflicts." />
  <style>
    :root { --bg:#080e1c; --surface:#111a2e; --surface-2:#172440; --border:#243558; --text:#e6edf9; --muted:#94a3b8; --accent:#10b981; --accent-2:#38bdf8; --red:#f43f5e; --amber:#f59e0b; }
    * { box-sizing:border-box; }
    body { margin:0; background:var(--bg); color:var(--text); font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Inter,sans-serif; line-height:1.6; }
    .wrap { max-width:1060px; margin:0 auto; padding:0 20px; }
    header { border-bottom:1px solid var(--border); background:rgba(8,14,28,.92); position:sticky; top:0; z-index:20; backdrop-filter:blur(8px); }
    .nav { display:flex; justify-content:space-between; align-items:center; height:60px; gap:12px; }
    .logo { font-weight:800; font-size:18px; color:var(--text); text-decoration:none; }
    .logo span { color:var(--accent); }
    .nav-links { display:flex; gap:18px; flex-wrap:wrap; }
    .nav-links a { color:var(--muted); text-decoration:none; font-size:14px; font-weight:500; }
    .nav-links a:hover { color:var(--text); }
    .hero { padding:52px 0 32px; text-align:center; }
    .eyebrow { display:inline-block; padding:4px 12px; border-radius:999px; background:rgba(16,185,129,.12); border:1px solid rgba(16,185,129,.35); color:var(--accent); font-size:12.5px; font-weight:700; margin-bottom:14px; }
    h1 { margin:0 auto 14px; max-width:820px; font-size:clamp(28px,4vw,44px); line-height:1.15; }
    .lead { max-width:700px; margin:0 auto 24px; color:var(--muted); font-size:16px; }
    .cta-row { display:flex; justify-content:center; gap:10px; flex-wrap:wrap; }
    .btn { display:inline-flex; align-items:center; justify-content:center; padding:10px 16px; border-radius:9px; font-weight:700; font-size:13.5px; text-decoration:none; border:1px solid var(--border); color:var(--text); background:var(--surface-2); cursor:pointer; }
    .btn.primary { background:linear-gradient(135deg,#059669,#0284c7); border-color:transparent; color:#fff; }
    .panel { background:var(--surface); border:1px solid var(--border); border-radius:14px; padding:20px; margin:24px 0 40px; }
    .controls { display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; margin-bottom:12px; }
    .inputs-row { display:grid; grid-template-columns:1fr 1fr 1fr auto; gap:8px; margin-bottom:12px; }
    input[type="text"], textarea { width:100%; background:#070c18; color:var(--text); border:1px solid var(--border); border-radius:8px; padding:9px 11px; font-size:13px; font-family:inherit; }
    textarea { font-family:ui-monospace,SFMono-Regular,Menlo,monospace; font-size:12px; }
    .stats { display:grid; grid-template-columns:repeat(4,1fr); gap:10px; margin:12px 0; }
    .stat { background:var(--surface-2); border:1px solid var(--border); border-radius:10px; padding:10px 12px; }
    .stat .k { font-size:11px; color:var(--muted); text-transform:uppercase; }
    .stat .v { font-size:20px; font-weight:800; margin-top:2px; }
    pre.preview { margin:10px 0 0; background:#070c18; border:1px solid var(--border); border-radius:9px; padding:12px; max-height:240px; overflow:auto; font-size:12px; font-family:ui-monospace,Menlo,monospace; color:#dbeafe; }
    .issues { margin-top:10px; display:flex; flex-direction:column; gap:6px; }
    .issue { font-size:12.5px; padding:7px 10px; border-radius:7px; border:1px solid var(--border); background:#091022; }
    .issue.error { border-color:rgba(244,63,94,.45); color:#fda4af; }
    .issue.warning { border-color:rgba(245,158,11,.45); color:#fcd34d; }
    .grid { display:grid; grid-template-columns:repeat(3,1fr); gap:18px; margin:24px 0 48px; }
    .card { background:var(--surface); border:1px solid var(--border); border-radius:14px; padding:22px; }
    .card.featured { border-color:var(--accent); }
    .price { font-size:32px; font-weight:800; margin:8px 0 12px; }
    .price span { font-size:14px; font-weight:500; color:var(--muted); }
    ul.feat { list-style:none; padding:0; margin:0 0 16px; display:flex; flex-direction:column; gap:7px; font-size:14px; color:#cbd5e1; }
    ul.feat li::before { content:"✓ "; color:var(--accent); font-weight:800; }
    footer { border-top:1px solid var(--border); padding:26px 0; color:var(--muted); font-size:13px; }
    .foot { display:flex; justify-content:space-between; flex-wrap:wrap; gap:12px; }
    .foot a { color:var(--muted); text-decoration:none; margin-left:14px; }
    @media (max-width: 820px) { .grid, .stats, .inputs-row { grid-template-columns:1fr; } }
  </style>
</head>
<body>
  <header>
    <div class="wrap nav">
      <a class="logo" href="./">Feed<span>Lite</span></a>
      <nav class="nav-links">
        <a href="#validator">Live Converter &amp; Auditor</a>
        <a href="#pricing">Pricing</a>
        <a href="privacy.html">Privacy</a>
        <a href="https://github.com/MaxJue/feedlite-woo" target="_blank" rel="noreferrer">GitHub</a>
      </nav>
    </div>
  </header>

  <main class="wrap">
    <section class="hero">
      <span class="eyebrow">WordPress / WooCommerce Plugin · Zero Ad-Account OAuth · Zero Pixel Conflicts</span>
      <h1>Clean Google Shopping XML &amp; Meta Catalog CSV feeds without breaking your store.</h1>
      <p class="lead">
        Official WooCommerce ad plugins demand full write access to your Google Ads account and break conversion pixels. <strong>FeedLite</strong> reads your catalog cleanly and outputs static cached XML &amp; CSV URLs — free up to 100 SKUs, <strong>$79/yr</strong> unlimited.
      </p>
      <div class="cta-row">
        <a class="btn primary" href="https://github.com/MaxJue/feedlite-woo/releases/latest" target="_blank" rel="noreferrer">Download WordPress Plugin (.zip)</a>
        <a class="btn" href="#validator">Test Your WooCommerce CSV Locally</a>
        <a class="btn" href="#pricing">View Pricing</a>
      </div>
    </section>

    <section id="validator" class="panel">
      <div class="controls">
        <div>
          <h2 style="margin:0; font-size:20px;">100% Browser-Local WooCommerce CSV → Google XML &amp; Meta CSV Auditor</h2>
          <p style="margin:4px 0 0; color:var(--muted); font-size:13px;">Drop a WooCommerce Product Export CSV or load the sample catalog to validate GTIN/Price/Image compliance and download both feeds instantly.</p>
        </div>
        <div class="cta-row">
          <button id="loadSampleBtn" class="btn" type="button">Load Sample WooCommerce CSV</button>
          <label class="btn" style="cursor:pointer;">Upload CSV<input id="csvFile" type="file" accept=".csv,.txt" hidden /></label>
          <button id="generateBtn" class="btn primary" type="button">Validate &amp; Build Feeds</button>
        </div>
      </div>

      <div class="inputs-row">
        <input id="storeNameInput" type="text" value="Acme Gear Store" placeholder="Store Name" />
        <input id="storeUrlInput" type="text" value="https://acmegear.example" placeholder="Store URL" />
        <input id="currencyInput" type="text" value="USD" placeholder="Currency (USD/EUR/GBP)" />
        <label style="display:flex; align-items:center; gap:6px; font-size:13px; color:var(--muted);"><input id="excludeOos" type="checkbox" /> Hide Out-of-Stock</label>
      </div>

      <textarea id="csvInput" rows="7" aria-label="WooCommerce CSV"></textarea>

      <div class="stats">
        <div class="stat"><div class="k">Total SKUs</div><div id="stTotal" class="v">0</div></div>
        <div class="stat"><div class="k">Merchant Ready</div><div id="stReady" class="v" style="color:var(--accent);">0</div></div>
        <div class="stat"><div class="k">Errors (Must Fix)</div><div id="stErrors" class="v" style="color:var(--red);">0</div></div>
        <div class="stat"><div class="k">Warnings (GTIN/Brand)</div><div id="stWarns" class="v" style="color:var(--amber);">0</div></div>
      </div>

      <div class="controls" style="margin-top:12px;">
        <div class="cta-row">
          <button id="dlXmlBtn" class="btn primary" type="button">Download Google Shopping XML</button>
          <button id="dlCsvBtn" class="btn" type="button">Download Meta Catalog CSV</button>
        </div>
        <span id="statusLine" style="font-size:12.5px; color:var(--muted);">Ready.</span>
      </div>

      <div id="issuesList" class="issues"></div>
      <pre id="xmlPreview" class="preview"></pre>
    </section>

    <section id="pricing">
      <h2 style="text-align:center; font-size:28px; margin-bottom:8px;">Simple Annual Pricing (No Ad Spend Tax)</h2>
      <div class="grid">
        <article class="card">
          <h3>Starter Free</h3>
          <div class="price">$0 <span>/ forever</span></div>
          <ul class="feat">
            <li>Up to <strong>100 SKUs / variations</strong></li>
            <li>Google Merchant RSS 2.0 XML</li>
            <li>Meta Commerce Manager CSV</li>
            <li>Zero OAuth &amp; zero frontend JS</li>
          </ul>
          <a class="btn" style="width:100%;" href="https://github.com/MaxJue/feedlite-woo/releases/latest" target="_blank" rel="noreferrer">Download Free Plugin</a>
        </article>

        <article class="card featured">
          <h3>FeedLite Pro</h3>
          <div class="price">$79 <span>/ year</span></div>
          <ul class="feat">
            <li><strong>Unlimited SKUs &amp; variations</strong></li>
            <li>Hourly WP-Cron feed regeneration</li>
            <li>Custom GTIN/EAN/MPN &amp; brand rules</li>
            <li>Creem license key (14-day refund)</li>
          </ul>
          <a class="btn primary" style="width:100%;" href="https://github.com/MaxJue/feedlite-woo/issues" target="_blank" rel="noreferrer">Pro Early Access (Creem Activation Pending)</a>
        </article>

        <article class="card">
          <h3>Agency (10 Sites)</h3>
          <div class="price">$199 <span>/ year</span></div>
          <ul class="feat">
            <li>Everything in Pro for <strong>10 stores</strong></li>
            <li>Priority WooCommerce compatibility updates</li>
            <li>Clean Merchant-of-Record invoice via Creem</li>
          </ul>
          <a class="btn" style="width:100%;" href="https://github.com/MaxJue/feedlite-woo/issues" target="_blank" rel="noreferrer">Request Agency Key</a>
        </article>
      </div>
    </section>
  </main>

  <footer>
    <div class="wrap foot">
      <div>© 2026 FeedLite · Clean Read-Only WooCommerce Feed Engine</div>
      <div>
        <a href="privacy.html">Privacy Policy</a>
        <a href="mailto:pengzhangyuyan@gmail.com">Support (pengzhangyuyan@gmail.com)</a>
        <a href="https://github.com/MaxJue/feedlite-woo" target="_blank" rel="noreferrer">GitHub</a>
        <a href="https://github.com/MaxJue/feedlite-woo/issues" target="_blank" rel="noreferrer">Issues</a>
      </div>
    </div>
  </footer>

<script>
${engineInline}
${licenseInline}

(function () {
  const SAMPLE_CSV = [
    'SKU,Name,Description,Regular price,Sale price,In stock?,Images,Brand,GTIN,Categories,Parent',
    'MUG-BLK-12,"Insulated Ceramic Travel Mug, 12oz",Double-wall vacuum coffee mug with leakproof lid.,28.00,24.00,1,https://acmegear.example/img/mug-blk.jpg,AcmeGear,0123456789012,Home & Garden > Kitchen & Dining,MUG-SERIES',
    'MUG-WHT-12,"Insulated Ceramic Travel Mug, White 12oz",Double-wall vacuum coffee mug in matte white.,28.00,,1,https://acmegear.example/img/mug-wht.jpg,AcmeGear,0123456789029,Home & Garden > Kitchen & Dining,MUG-SERIES',
    'PACK-24L,Waterproof Commuter Backpack 24L,Fits 16-inch laptops with YKK AquaGuard zippers.,129.00,109.00,1,https://acmegear.example/img/pack-24l.jpg,AcmeGear,0123456789036,Luggage & Bags > Backpacks,',
    'CABLE-USB4,Braided USB4 240W Cable 2m,40Gbps data transfer and 8K display support.,19.99,,0,https://acmegear.example/img/cable.jpg,AcmeGear,,Electronics > Cables,',
    'BROKEN-SKU,Missing Image & Price Demo Item,Shows FeedLite compliance audit catching Merchant Center errors.,,,1,,AcmeGear,,Electronics,'
  ].join('\\n');

  let lastResult = null;
  const csvInput = document.getElementById('csvInput');
  const storeNameInput = document.getElementById('storeNameInput');
  const storeUrlInput = document.getElementById('storeUrlInput');
  const currencyInput = document.getElementById('currencyInput');
  const excludeOos = document.getElementById('excludeOos');
  const issuesList = document.getElementById('issuesList');
  const xmlPreview = document.getElementById('xmlPreview');
  const statusLine = document.getElementById('statusLine');

  function downloadFile(name, content, mime) {
    const blob = new Blob([content], { type: mime });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 500);
  }

  function runBuild() {
    const products = parseWooProductsCsv(csvInput.value, {
      currency: currencyInput.value || 'USD',
      siteUrl: storeUrlInput.value || 'https://acmegear.example',
      defaultBrand: storeNameInput.value || 'StoreBrand'
    });
    lastResult = buildFeeds(products, {
      isPro: false,
      maxFreeSkus: 100,
      storeName: storeNameInput.value || 'WooCommerce Store',
      storeUrl: storeUrlInput.value || 'https://acmegear.example',
      excludeOutOfStock: excludeOos.checked
    });

    document.getElementById('stTotal').textContent = String(lastResult.includedCount);
    document.getElementById('stReady').textContent = String(lastResult.audit.readyCount);
    document.getElementById('stErrors').textContent = String(lastResult.audit.errorCount);
    document.getElementById('stWarns').textContent = String(lastResult.audit.warningCount);
    statusLine.textContent = 'Generated ' + lastResult.includedCount + ' feed items (' + lastResult.audit.readyCount + ' Merchant-Center ready).';

    issuesList.innerHTML = '';
    for (const iss of lastResult.audit.issues.slice(0, 12)) {
      const div = document.createElement('div');
      div.className = 'issue ' + iss.severity;
      div.textContent = '[' + iss.severity.toUpperCase() + '] ' + iss.id + ' (' + iss.field + '): ' + iss.message;
      issuesList.appendChild(div);
    }
    xmlPreview.textContent = lastResult.googleXml;
  }

  document.getElementById('loadSampleBtn').addEventListener('click', () => {
    csvInput.value = SAMPLE_CSV;
    runBuild();
  });
  document.getElementById('generateBtn').addEventListener('click', runBuild);
  document.getElementById('csvFile').addEventListener('change', async (e) => {
    const f = e.target.files && e.target.files[0];
    if (!f) return;
    csvInput.value = await f.text();
    runBuild();
  });
  document.getElementById('dlXmlBtn').addEventListener('click', () => {
    if (!lastResult) runBuild();
    downloadFile('google-shopping.xml', lastResult.googleXml, 'application/xml;charset=utf-8');
  });
  document.getElementById('dlCsvBtn').addEventListener('click', () => {
    if (!lastResult) runBuild();
    downloadFile('meta-catalog.csv', lastResult.metaCsv, 'text/csv;charset=utf-8');
  });

  csvInput.value = SAMPLE_CSV;
  runBuild();
})();
</script>
</body>
</html>`;

const privacyHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Privacy Policy — FeedLite</title>
  <style>body{margin:0;background:#080e1c;color:#e6edf9;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Inter,sans-serif;line-height:1.65;}main{max-width:740px;margin:0 auto;padding:48px 20px;}a{color:#10b981;}p{color:#cbd5e1;}</style>
</head>
<body>
  <main>
    <p><a href="./">← Back to FeedLite</a></p>
    <h1>Privacy Policy</h1>
    <p><strong>Effective Date:</strong> December 8, 2026</p>
    <h2>1. Local-Only Catalog Processing</h2>
    <p>Both the FeedLite WordPress plugin and the FeedLite web validator process your WooCommerce product catalogs locally on your own server or browser tab. No product data is transmitted to external servers, and FeedLite never requests Google Ads or Meta Business Manager OAuth permissions.</p>
    <h2>2. Optional License Validation</h2>
    <p>When activating a Pro or Agency license key, FeedLite sends only your license key and site URL to Creem (<code>api.creem.io</code>) to verify subscription status.</p>
    <h2>3. Support</h2>
    <p>Email <a href="mailto:pengzhangyuyan@gmail.com">pengzhangyuyan@gmail.com</a> or open a ticket via <a href="https://github.com/MaxJue/feedlite-woo/issues" target="_blank" rel="noreferrer">GitHub Issues (MaxJue/feedlite-woo)</a>.</p>
  </main>
</body>
</html>`;

fs.writeFileSync(path.join(DOCS_DIR, 'index.html'), indexHtml, 'utf8');
fs.writeFileSync(path.join(DOCS_DIR, 'privacy.html'), privacyHtml, 'utf8');
fs.writeFileSync(path.join(DOCS_DIR, '.nojekyll'), '', 'utf8');

const zipPath = path.join(DIST_DIR, 'feedlite-product-feed.zip');
if (fs.existsSync(zipPath)) fs.unlinkSync(zipPath);
execFileSync('zip', ['-r', '-q', zipPath, 'feedlite-product-feed'], { cwd: PLUGIN_PARENT });

console.log('FEEDLITE_BUILD_OK:', {
  docsIndexBytes: fs.statSync(path.join(DOCS_DIR, 'index.html')).size,
  pluginZipBytes: fs.statSync(zipPath).size
});
