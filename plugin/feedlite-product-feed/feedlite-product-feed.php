<?php
/**
 * Plugin Name:       FeedLite — Clean Google & Meta Product Feed for WooCommerce
 * Plugin URI:        https://maxjue.github.io/feedlite-woo/
 * Description:       Generate clean Google Merchant Center RSS 2.0 XML and Meta Commerce Manager CSV product feeds from WooCommerce — zero ad-account OAuth hijacking, zero conversion-pixel conflicts.
 * Version:           1.0.0
 * Requires at least: 6.0
 * Requires PHP:      7.4
 * Author:            MaxJue
 * Author URI:        https://github.com/MaxJue/feedlite-woo
 * License:           GPL v2 or later
 * License URI:       https://www.gnu.org/licenses/gpl-2.0.html
 * Text Domain:       feedlite-product-feed
 * WC requires at least: 7.0
 * WC tested up to:   9.5
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

define( 'FEEDLITE_VERSION', '1.0.0' );
define( 'FEEDLITE_PLUGIN_DIR', plugin_dir_path( __FILE__ ) );
define( 'FEEDLITE_PLUGIN_URL', plugin_dir_url( __FILE__ ) );
define( 'FEEDLITE_FREE_SKU_LIMIT', 100 );
define( 'FEEDLITE_CRON_HOOK', 'feedlite_regenerate_feeds_event' );

require_once FEEDLITE_PLUGIN_DIR . 'includes/class-feedlite-license.php';
require_once FEEDLITE_PLUGIN_DIR . 'includes/class-feedlite-generator.php';
require_once FEEDLITE_PLUGIN_DIR . 'includes/class-feedlite-admin.php';

/**
 * Bootstrap plugin after all plugins load (checks WooCommerce availability gracefully).
 */
function feedlite_bootstrap() {
	if ( ! class_exists( 'WooCommerce' ) ) {
		add_action(
			'admin_notices',
			function () {
				if ( ! current_user_can( 'activate_plugins' ) ) {
					return;
				}
				echo '<div class="notice notice-warning"><p>';
				echo esc_html__( 'FeedLite requires WooCommerce to be installed and active.', 'feedlite-product-feed' );
				echo '</p></div>';
			}
		);
		return;
	}

	FeedLite_Admin::init();
	add_action( FEEDLITE_CRON_HOOK, array( 'FeedLite_Generator', 'regenerate_all' ) );
}
add_action( 'plugins_loaded', 'feedlite_bootstrap' );

/**
 * Activation hook: schedule daily feed refresh (Pro unlocks hourly refresh).
 */
function feedlite_activate() {
	if ( ! wp_next_scheduled( FEEDLITE_CRON_HOOK ) ) {
		wp_schedule_event( time() + 300, 'daily', FEEDLITE_CRON_HOOK );
	}
}
register_activation_hook( __FILE__, 'feedlite_activate' );

/**
 * Deactivation hook: clear scheduled cron cleanly.
 */
function feedlite_deactivate() {
	$timestamp = wp_next_scheduled( FEEDLITE_CRON_HOOK );
	if ( $timestamp ) {
		wp_unschedule_event( $timestamp, FEEDLITE_CRON_HOOK );
	}
}
register_deactivation_hook( __FILE__, 'feedlite_deactivate' );
