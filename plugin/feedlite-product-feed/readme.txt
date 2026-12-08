=== FeedLite — Clean Google & Meta Product Feed for WooCommerce ===
Contributors: maxjue
Tags: woocommerce, product feed, google shopping, google merchant center, meta catalog
Requires at least: 6.0
Tested up to: 6.7
Requires PHP: 7.4
Stable tag: 1.0.0
License: GPLv2 or later
License URI: https://www.gnu.org/licenses/gpl-2.0.html

Generate clean Google Merchant Center XML & Meta Catalog CSV feeds from WooCommerce — zero ad-account OAuth hijacking, zero pixel conflicts.

== Description ==

Tired of official WooCommerce ad plugins asking for full control over your Google Ads account, breaking checkout conversion pixels, or crashing product sync?

**FeedLite** does one job cleanly: it reads your published WooCommerce simple and variable products and generates static, cached **Google Merchant Center RSS 2.0 XML** and **Meta Commerce Manager CSV** feed URLs inside `wp-content/uploads/feedlite/`.

= Why Store Owners Switch to FeedLite =
* **Zero Ad-Account OAuth**: Paste the static feed URL directly into Google Merchant Center or Meta Commerce Manager — never hand over write permissions to your ad accounts.
* **Zero Frontend Bloat or Pixel Conflicts**: FeedLite loads zero frontend JavaScript and never touches checkout, GA4, or Meta Pixel tracking.
* **Full Variation & GTIN Support**: Exports `g:item_group_id`, `g:gtin` (supports WooCommerce 9.2+ Global Unique ID or custom meta keys), `g:mpn`, `g:sale_price`, and `g:brand`.
* **Built-In Free Tier**: Exports up to **100 SKUs/variations** for free forever. Optional Pro license key ($79/yr) unlocks unlimited SKUs.

= External Services Disclosure =
FeedLite processes all WooCommerce catalog data strictly on your own WordPress server. No product data is transmitted externally. If you optionally enter a Pro license key in **WooCommerce → FeedLite Feeds**, the plugin sends only the license key and your site URL to Creem (`https://api.creem.io/v1/licenses/validate`) to verify active license status.

== Installation ==
1. Upload the `feedlite-product-feed` folder to `/wp-content/plugins/` or install via WordPress Plugins → Add New.
2. Activate the plugin (requires WooCommerce 7.0+).
3. Go to **WooCommerce → FeedLite Feeds** and click **Regenerate Feeds Now**.
4. Copy the generated Google Shopping XML and Meta Catalog CSV URLs into Google Merchant Center / Meta Commerce Manager.

== Frequently Asked Questions ==
= Does FeedLite connect to my Google Ads or Meta Business account? =
No. FeedLite only creates static XML and CSV files on your own server so your ad accounts and conversion pixels stay untouched.

== Changelog ==
= 1.0.0 =
* Initial release: Google Merchant Center RSS 2.0 XML, Meta Commerce Manager CSV, variable product support, GTIN/brand fallback mapping, and optional Creem Pro license activation.
