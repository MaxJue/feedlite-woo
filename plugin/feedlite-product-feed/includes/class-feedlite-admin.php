<?php
/**
 * FeedLite WordPress Admin Settings Page
 *
 * Strictly enforces capability checks (`manage_woocommerce`), CSRF nonces, sanitization & escaping.
 *
 * @package FeedLite
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class FeedLite_Admin {
	/**
	 * Register WooCommerce submenu page.
	 */
	public static function init() {
		add_action( 'admin_menu', array( __CLASS__, 'add_menu' ) );
	}

	/**
	 * Add FeedLite under WooCommerce menu.
	 */
	public static function add_menu() {
		add_submenu_page(
			'woocommerce',
			__( 'FeedLite Product Feeds', 'feedlite-product-feed' ),
			__( 'FeedLite Feeds', 'feedlite-product-feed' ),
			'manage_woocommerce',
			'feedlite-feeds',
			array( __CLASS__, 'render_page' )
		);
	}

	/**
	 * Handle POST actions with strict nonce + capability verification and render UI.
	 */
	public static function render_page() {
		if ( ! current_user_can( 'manage_woocommerce' ) ) {
			wp_die( esc_html__( 'You do not have permission to manage FeedLite settings.', 'feedlite-product-feed' ) );
		}

		$notice = '';
		if ( isset( $_POST['feedlite_action'] ) ) {
			check_admin_referer( 'feedlite_manage_nonce', 'feedlite_nonce' );
			$action = sanitize_key( wp_unslash( $_POST['feedlite_action'] ) );

			if ( 'save_settings' === $action ) {
				$new_settings = array(
					'default_brand'        => isset( $_POST['default_brand'] ) ? sanitize_text_field( wp_unslash( $_POST['default_brand'] ) ) : '',
					'default_condition'    => isset( $_POST['default_condition'] ) ? sanitize_key( wp_unslash( $_POST['default_condition'] ) ) : 'new',
					'exclude_out_of_stock' => ! empty( $_POST['exclude_out_of_stock'] ) ? 1 : 0,
					'gtin_meta_key'        => isset( $_POST['gtin_meta_key'] ) ? sanitize_key( wp_unslash( $_POST['gtin_meta_key'] ) ) : '_global_unique_id',
					'brand_taxonomy'       => isset( $_POST['brand_taxonomy'] ) ? sanitize_key( wp_unslash( $_POST['brand_taxonomy'] ) ) : 'product_brand',
				);
				update_option( FeedLite_Generator::SETTINGS_KEY, $new_settings, false );
				FeedLite_Generator::regenerate_all();
				$notice = __( 'Settings saved and product feeds regenerated.', 'feedlite-product-feed' );
			} elseif ( 'regenerate_now' === $action ) {
				FeedLite_Generator::regenerate_all();
				$notice = __( 'Google Shopping XML & Meta Catalog CSV regenerated.', 'feedlite-product-feed' );
			} elseif ( 'activate_license' === $action ) {
				$raw_key = isset( $_POST['license_key'] ) ? sanitize_text_field( wp_unslash( $_POST['license_key'] ) ) : '';
				$res     = FeedLite_License::activate( $raw_key );
				$notice  = (string) $res['message'];
			} elseif ( 'deactivate_license' === $action ) {
				FeedLite_License::deactivate();
				$notice = __( 'Pro license deactivated on this site.', 'feedlite-product-feed' );
			}
		}

		$settings = FeedLite_Generator::get_settings();
		$stats    = get_option( FeedLite_Generator::STATS_KEY, array() );
		$paths    = FeedLite_Generator::get_output_paths();
		$is_pro   = FeedLite_License::is_pro();
		$lic      = FeedLite_License::get_state();
		?>
		<div class="wrap">
			<h1><?php echo esc_html__( 'FeedLite — Clean Google & Meta Product Feeds', 'feedlite-product-feed' ); ?></h1>
			<p><?php echo esc_html__( 'Zero ad-account OAuth permissions. Zero conversion-pixel conflicts. Pure read-only XML & CSV feed URLs.', 'feedlite-product-feed' ); ?></p>

			<?php if ( '' !== $notice ) : ?>
				<div class="notice notice-success is-dismissible"><p><?php echo esc_html( $notice ); ?></p></div>
			<?php endif; ?>

			<div class="card" style="max-width:860px; padding:16px 20px;">
				<h2><?php echo esc_html__( '1. Live Feed URLs (Paste into Google Merchant Center & Meta Commerce Manager)', 'feedlite-product-feed' ); ?></h2>
				<p>
					<strong><?php echo esc_html__( 'Google Shopping XML:', 'feedlite-product-feed' ); ?></strong><br />
					<code><?php echo esc_url( $paths['google_url'] ); ?></code>
				</p>
				<p>
					<strong><?php echo esc_html__( 'Meta Catalog CSV:', 'feedlite-product-feed' ); ?></strong><br />
					<code><?php echo esc_url( $paths['meta_url'] ); ?></code>
				</p>
				<?php if ( ! empty( $stats['generated_at'] ) ) : ?>
					<p>
						<?php
						echo esc_html(
							sprintf(
								/* translators: 1: exported count, 2: total count, 3: timestamp */
								__( 'Last generated: %3$s · Exported %1$d / %2$d SKUs', 'feedlite-product-feed' ),
								(int) $stats['exported'],
								(int) $stats['total_found'],
								(string) $stats['generated_at']
							)
						);
						?>
					</p>
				<?php endif; ?>
				<form method="post">
					<?php wp_nonce_field( 'feedlite_manage_nonce', 'feedlite_nonce' ); ?>
					<input type="hidden" name="feedlite_action" value="regenerate_now" />
					<button type="submit" class="button button-primary"><?php echo esc_html__( 'Regenerate Feeds Now', 'feedlite-product-feed' ); ?></button>
				</form>
			</div>

			<div class="card" style="max-width:860px; padding:16px 20px; margin-top:16px;">
				<h2><?php echo esc_html__( '2. Feed Mapping Settings', 'feedlite-product-feed' ); ?></h2>
				<form method="post">
					<?php wp_nonce_field( 'feedlite_manage_nonce', 'feedlite_nonce' ); ?>
					<input type="hidden" name="feedlite_action" value="save_settings" />
					<table class="form-table">
						<tr>
							<th scope="row"><label for="fl_brand"><?php echo esc_html__( 'Default Brand Fallback', 'feedlite-product-feed' ); ?></label></th>
							<td><input id="fl_brand" name="default_brand" type="text" class="regular-text" value="<?php echo esc_attr( $settings['default_brand'] ); ?>" /></td>
						</tr>
						<tr>
							<th scope="row"><label for="fl_gtin"><?php echo esc_html__( 'GTIN / Barcode Meta Key', 'feedlite-product-feed' ); ?></label></th>
							<td><input id="fl_gtin" name="gtin_meta_key" type="text" class="regular-text" value="<?php echo esc_attr( $settings['gtin_meta_key'] ); ?>" /></td>
						</tr>
						<tr>
							<th scope="row"><label for="fl_oos"><?php echo esc_html__( 'Exclude Out-of-Stock SKUs', 'feedlite-product-feed' ); ?></label></th>
							<td><input id="fl_oos" name="exclude_out_of_stock" type="checkbox" value="1" <?php checked( ! empty( $settings['exclude_out_of_stock'] ) ); ?> /></td>
						</tr>
					</table>
					<button type="submit" class="button button-secondary"><?php echo esc_html__( 'Save & Regenerate', 'feedlite-product-feed' ); ?></button>
				</form>
			</div>

			<div class="card" style="max-width:860px; padding:16px 20px; margin-top:16px;">
				<h2>
					<?php
					echo esc_html(
						$is_pro
							? __( '3. License Status: FeedLite Pro Active (Unlimited SKUs)', 'feedlite-product-feed' )
							: __( '3. License Status: Starter Free (Up to 100 SKUs)', 'feedlite-product-feed' )
					);
					?>
				</h2>
				<form method="post" style="display:flex; gap:8px; align-items:center; flex-wrap:wrap;">
					<?php wp_nonce_field( 'feedlite_manage_nonce', 'feedlite_nonce' ); ?>
					<input type="hidden" name="feedlite_action" value="<?php echo $is_pro ? 'deactivate_license' : 'activate_license'; ?>" />
					<input name="license_key" type="text" class="regular-text" placeholder="CREEM-XXXX-XXXX" value="<?php echo esc_attr( $lic['key'] ); ?>" <?php disabled( $is_pro ); ?> />
					<button type="submit" class="button <?php echo $is_pro ? 'button-secondary' : 'button-primary'; ?>">
						<?php echo esc_html( $is_pro ? __( 'Deactivate Key', 'feedlite-product-feed' ) : __( 'Activate Pro Key', 'feedlite-product-feed' ) ); ?>
					</button>
					<a href="https://maxjue.github.io/feedlite-woo/#pricing" target="_blank" rel="noopener noreferrer" class="button">
						<?php echo esc_html__( 'Upgrade Pro ($79/yr)', 'feedlite-product-feed' ); ?>
					</a>
				</form>
			</div>
		</div>
		<?php
	}
}
