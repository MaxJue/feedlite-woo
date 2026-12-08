# FeedLite — Clean Google Shopping XML & Meta Catalog CSV for WooCommerce

**Replace bloated official WooCommerce ad plugins that hijack Google Ads permissions and break conversion pixels.**

- **Live Browser WooCommerce CSV → Google XML / Meta CSV Validator:** [https://maxjue.github.io/feedlite-woo/](https://maxjue.github.io/feedlite-woo/)
- **WordPress Plugin ZIP Download:** [GitHub Releases](https://github.com/MaxJue/feedlite-woo/releases/latest)

## Why FeedLite?
- **Zero Ad-Account OAuth**: Generates clean static XML/CSV URLs on your own server (`wp-content/uploads/feedlite/`) — paste straight into Google Merchant Center or Meta Commerce Manager.
- **Zero Frontend JS / Pixel Conflicts**: Strictly read-only catalog export; never touches checkout, GA4, or Meta Pixel scripts.
- **Full Variation & GTIN Support**: Supports WooCommerce simple + variable products (`g:item_group_id`), `g:gtin`, `g:mpn`, `g:sale_price`, and `g:brand`.

## Pricing
- **Starter Free (`$0`)**: Up to **100 SKUs/variations** forever.
- **FeedLite Pro (`$79/yr`)**: Unlimited SKUs + hourly refresh + custom rules via Creem license key.
- **Agency (`$199/yr`)**: Up to 10 WooCommerce stores.

## Local Build & Tests

```bash
npm run build
npm test
```
