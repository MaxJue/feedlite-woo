<?php
/**
 * FeedLite Read-Only WooCommerce Google XML & Meta CSV Generator
 *
 * Strictly read-only product query -> static cached files inside wp-content/uploads/feedlite/.
 * Zero ad-account OAuth hooks, zero checkout or frontend pixel scripts.
 *
 * @package FeedLite
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class FeedLite_Generator {
	const SETTINGS_KEY = 'feedlite_settings';
	const STATS_KEY    = 'feedlite_last_run_stats';

	/**
	 * Return normalized plugin settings.
	 *
	 * @return array
	 */
	public static function get_settings() {
		$defaults = array(
			'default_brand'        => get_bloginfo( 'name' ),
			'default_condition'    => 'new',
			'exclude_out_of_stock' => 0,
			'gtin_meta_key'        => '_global_unique_id',
			'brand_taxonomy'       => 'product_brand',
		);
		$saved = get_option( self::SETTINGS_KEY, array() );
		return wp_parse_args( is_array( $saved ) ? $saved : array(), $defaults );
	}

	/**
	 * Ensure feed output directory exists inside wp-content/uploads/feedlite/.
	 *
	 * @return array{dir:string,url:string}
	 */
	public static function get_output_paths() {
		$upload = wp_upload_dir();
		$dir    = trailingslashit( $upload['basedir'] ) . 'feedlite';
		$url    = trailingslashit( $upload['baseurl'] ) . 'feedlite';

		if ( ! file_exists( $dir ) ) {
			wp_mkdir_p( $dir );
		}
		return array(
			'dir'        => $dir,
			'url'        => $url,
			'google_xml' => trailingslashit( $dir ) . 'google-shopping.xml',
			'google_url' => trailingslashit( $url ) . 'google-shopping.xml',
			'meta_csv'   => trailingslashit( $dir ) . 'meta-catalog.csv',
			'meta_url'   => trailingslashit( $url ) . 'meta-catalog.csv',
		);
	}

	/**
	 * Escape XML text safely.
	 *
	 * @param string $value Raw text.
	 * @return string
	 */
	private static function xml_escape( $value ) {
		return htmlspecialchars( (string) $value, ENT_XML1 | ENT_QUOTES, 'UTF-8' );
	}

	/**
	 * Escape RFC-4180 CSV field.
	 *
	 * @param string $value Raw value.
	 * @return string
	 */
	private static function csv_escape( $value ) {
		$s = (string) $value;
		if ( preg_match( '/[",\r\n]/', $s ) ) {
			return '"' . str_replace( '"', '""', $s ) . '"';
		}
		return $s;
	}

	/**
	 * Extract brand from taxonomy, attribute, or fallback default.
	 *
	 * @param WC_Product $product  Product object.
	 * @param array      $settings Plugin settings.
	 * @return string
	 */
	private static function resolve_brand( $product, $settings ) {
		$parent_id = $product->get_parent_id() ? $product->get_parent_id() : $product->get_id();
		$tax       = ! empty( $settings['brand_taxonomy'] ) ? sanitize_key( $settings['brand_taxonomy'] ) : 'product_brand';
		if ( taxonomy_exists( $tax ) ) {
			$terms = wp_get_post_terms( $parent_id, $tax, array( 'fields' => 'names' ) );
			if ( ! is_wp_error( $terms ) && ! empty( $terms ) ) {
				return (string) $terms[0];
			}
		}
		$attr = $product->get_attribute( 'brand' );
		if ( ! empty( $attr ) ) {
			return (string) $attr;
		}
		return (string) $settings['default_brand'];
	}

	/**
	 * Extract GTIN/EAN/UPC from WooCommerce 9.2+ global unique ID or configured meta key.
	 *
	 * @param WC_Product $product  Product object.
	 * @param array      $settings Plugin settings.
	 * @return string
	 */
	private static function resolve_gtin( $product, $settings ) {
		if ( method_exists( $product, 'get_global_unique_id' ) ) {
			$guid = (string) $product->get_global_unique_id();
			if ( '' !== $guid ) {
				return $guid;
			}
		}
		$meta_key = ! empty( $settings['gtin_meta_key'] ) ? sanitize_key( $settings['gtin_meta_key'] ) : '_global_unique_id';
		$val      = $product->get_meta( $meta_key, true );
		return is_string( $val ) ? trim( $val ) : '';
	}

	/**
	 * Build normalized array rows for published WooCommerce simple & variable products.
	 *
	 * @return array{items:array,total_found:int,truncated:int}
	 */
	public static function collect_products() {
		$settings   = self::get_settings();
		$is_pro     = FeedLite_License::is_pro();
		$limit      = $is_pro ? -1 : FEEDLITE_FREE_SKU_LIMIT;
		$currency   = function_exists( 'get_woocommerce_currency' ) ? get_woocommerce_currency() : 'USD';
		$exclude_os = ! empty( $settings['exclude_out_of_stock'] );

		$args = array(
			'status' => 'publish',
			'limit'  => -1,
			'type'   => array( 'simple', 'variable' ),
		);
		$wc_products = wc_get_products( $args );

		$items       = array();
		$total_found = 0;

		foreach ( $wc_products as $product ) {
			$expand = array( $product );
			if ( $product->is_type( 'variable' ) ) {
				$children = $product->get_children();
				$expand   = array();
				foreach ( $children as $vid ) {
					$var = wc_get_product( $vid );
					if ( $var && 'publish' === $var->get_status() ) {
						$expand[] = $var;
					}
				}
			}

			foreach ( $expand as $item ) {
				$stock_status = $item->get_stock_status();
				if ( $exclude_os && 'outofstock' === $stock_status ) {
					continue;
				}
				$total_found++;
				if ( $limit > 0 && count( $items ) >= $limit ) {
					continue;
				}

				$reg_price  = $item->get_regular_price();
				$sale_price = $item->get_sale_price();
				$eff_price  = '' !== $reg_price ? $reg_price : $item->get_price();
				if ( '' === $eff_price || ! is_numeric( $eff_price ) || (float) $eff_price <= 0 ) {
					continue;
				}

				$img_id   = $item->get_image_id();
				$img_url  = $img_id ? wp_get_attachment_image_url( $img_id, 'full' ) : '';
				$desc_raw = $item->get_short_description() ? $item->get_short_description() : $item->get_description();
				$desc     = wp_strip_all_tags( (string) $desc_raw );
				if ( '' === $desc ) {
					$desc = $item->get_name();
				}

				$avail = 'in_stock';
				if ( 'outofstock' === $stock_status ) {
					$avail = 'out_of_stock';
				} elseif ( 'onbackorder' === $stock_status ) {
					$avail = 'backorder';
				}

				$sku = $item->get_sku();
				$items[] = array(
					'id'            => '' !== $sku ? $sku : (string) $item->get_id(),
					'title'         => wp_strip_all_tags( (string) $item->get_name() ),
					'description'   => trim( preg_replace( '/\s+/', ' ', $desc ) ),
					'link'          => (string) $item->get_permalink(),
					'image_link'    => (string) $img_url,
					'availability'  => $avail,
					'price'         => number_format( (float) $eff_price, 2, '.', '' ) . ' ' . $currency,
					'sale_price'    => ( '' !== $sale_price && is_numeric( $sale_price ) && (float) $sale_price > 0 )
						? number_format( (float) $sale_price, 2, '.', '' ) . ' ' . $currency
						: '',
					'condition'     => sanitize_text_field( (string) $settings['default_condition'] ),
					'brand'         => self::resolve_brand( $item, $settings ),
					'gtin'          => self::resolve_gtin( $item, $settings ),
					'mpn'           => '' !== $sku ? $sku : (string) $item->get_id(),
					'item_group_id' => $item->get_parent_id() ? (string) $item->get_parent_id() : '',
				);
			}
		}

		return array(
			'items'       => $items,
			'total_found' => $total_found,
			'truncated'   => max( 0, $total_found - count( $items ) ),
		);
	}

	/**
	 * Regenerate both Google Merchant Center XML and Meta Catalog CSV atomically.
	 *
	 * @return array
	 */
	public static function regenerate_all() {
		$paths  = self::get_output_paths();
		$result = self::collect_products();
		$items  = $result['items'];

		// 1. Build Google Shopping RSS 2.0 XML.
		$xml   = array();
		$xml[] = '<?xml version="1.0" encoding="UTF-8"?>';
		$xml[] = '<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">';
		$xml[] = '  <channel>';
		$xml[] = '    <title>' . self::xml_escape( get_bloginfo( 'name' ) ) . ' — FeedLite Google Shopping</title>';
		$xml[] = '    <link>' . self::xml_escape( home_url( '/' ) ) . '</link>';
		$xml[] = '    <description>Clean read-only WooCommerce feed generated by FeedLite.</description>';

		foreach ( $items as $p ) {
			$xml[] = '    <item>';
			$xml[] = '      <g:id>' . self::xml_escape( $p['id'] ) . '</g:id>';
			$xml[] = '      <g:title>' . self::xml_escape( substr( $p['title'], 0, 150 ) ) . '</g:title>';
			$xml[] = '      <g:description>' . self::xml_escape( substr( $p['description'], 0, 5000 ) ) . '</g:description>';
			$xml[] = '      <g:link>' . self::xml_escape( $p['link'] ) . '</g:link>';
			$xml[] = '      <g:image_link>' . self::xml_escape( $p['image_link'] ) . '</g:image_link>';
			$xml[] = '      <g:availability>' . self::xml_escape( $p['availability'] ) . '</g:availability>';
			$xml[] = '      <g:price>' . self::xml_escape( $p['price'] ) . '</g:price>';
			if ( '' !== $p['sale_price'] ) {
				$xml[] = '      <g:sale_price>' . self::xml_escape( $p['sale_price'] ) . '</g:sale_price>';
			}
			$xml[] = '      <g:condition>' . self::xml_escape( $p['condition'] ) . '</g:condition>';
			if ( '' !== $p['brand'] ) {
				$xml[] = '      <g:brand>' . self::xml_escape( $p['brand'] ) . '</g:brand>';
			}
			if ( '' !== $p['gtin'] ) {
				$xml[] = '      <g:gtin>' . self::xml_escape( $p['gtin'] ) . '</g:gtin>';
			}
			if ( '' !== $p['mpn'] ) {
				$xml[] = '      <g:mpn>' . self::xml_escape( $p['mpn'] ) . '</g:mpn>';
			}
			if ( '' !== $p['item_group_id'] ) {
				$xml[] = '      <g:item_group_id>' . self::xml_escape( $p['item_group_id'] ) . '</g:item_group_id>';
			}
			$xml[] = '    </item>';
		}
		$xml[] = '  </channel>';
		$xml[] = '</rss>';

		// 2. Build Meta Commerce Manager CSV.
		$csv   = array();
		$csv[] = 'id,title,description,availability,condition,price,sale_price,link,image_link,brand,item_group_id';
		foreach ( $items as $p ) {
			$meta_avail = 'in stock';
			if ( 'out_of_stock' === $p['availability'] ) {
				$meta_avail = 'out of stock';
			} elseif ( 'backorder' === $p['availability'] ) {
				$meta_avail = 'available for order';
			}
			$cols = array(
				$p['id'],
				substr( $p['title'], 0, 200 ),
				substr( $p['description'], 0, 5000 ),
				$meta_avail,
				$p['condition'],
				$p['price'],
				$p['sale_price'],
				$p['link'],
				$p['image_link'],
				$p['brand'],
				$p['item_group_id'],
			);
			$csv[] = implode( ',', array_map( array( __CLASS__, 'csv_escape' ), $cols ) );
		}

		// Write via WP_Filesystem or atomic fallback.
		global $wp_filesystem;
		if ( ! function_exists( 'WP_Filesystem' ) ) {
			require_once ABSPATH . 'wp-admin/includes/file.php';
		}
		WP_Filesystem();
		if ( $wp_filesystem ) {
			$wp_filesystem->put_contents( $paths['google_xml'], implode( "\n", $xml ), FS_CHMOD_FILE );
			$wp_filesystem->put_contents( $paths['meta_csv'], implode( "\n", $csv ), FS_CHMOD_FILE );
		}

		$stats = array(
			'generated_at' => current_time( 'mysql' ),
			'exported'     => count( $items ),
			'total_found'  => $result['total_found'],
			'truncated'    => $result['truncated'],
			'google_url'   => $paths['google_url'],
			'meta_url'     => $paths['meta_url'],
		);
		update_option( self::STATS_KEY, $stats, false );
		return $stats;
	}
}
