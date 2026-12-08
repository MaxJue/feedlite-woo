<?php
/**
 * FeedLite Creem License Validation & Local Cache
 *
 * @package FeedLite
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class FeedLite_License {
	const OPTION_KEY = 'feedlite_license_state';
	const ENDPOINT   = 'https://api.creem.io/v1/licenses/validate';

	/**
	 * Return stored license state.
	 *
	 * @return array
	 */
	public static function get_state() {
		$state = get_option( self::OPTION_KEY, array() );
		if ( ! is_array( $state ) ) {
			return array( 'valid' => false, 'key' => '', 'plan' => 'free' );
		}
		return wp_parse_args(
			$state,
			array(
				'valid' => false,
				'key'   => '',
				'plan'  => 'free',
			)
		);
	}

	/**
	 * Check whether Pro license is active.
	 *
	 * @return bool
	 */
	public static function is_pro() {
		$state = self::get_state();
		return ! empty( $state['valid'] );
	}

	/**
	 * Validate a Creem license key via WordPress HTTP API (`wp_remote_post`).
	 *
	 * @param string $raw_key License key string.
	 * @return array
	 */
	public static function activate( $raw_key ) {
		$key = sanitize_text_field( trim( (string) $raw_key ) );
		if ( '' === $key ) {
			return array( 'valid' => false, 'message' => __( 'Please enter a Creem license key.', 'feedlite-product-feed' ) );
		}

		$response = wp_remote_post(
			self::ENDPOINT,
			array(
				'timeout' => 12,
				'headers' => array( 'Content-Type' => 'application/json' ),
				'body'    => wp_json_encode(
					array(
						'key'           => $key,
						'instance_name' => home_url(),
					)
				),
			)
		);

		if ( is_wp_error( $response ) ) {
			return array(
				'valid'   => false,
				'message' => $response->get_error_message(),
			);
		}

		$code = (int) wp_remote_retrieve_response_code( $response );
		$data = json_decode( (string) wp_remote_retrieve_body( $response ), true );
		$stat = is_array( $data ) && isset( $data['status'] ) ? strtolower( (string) $data['status'] ) : '';

		if ( $code >= 200 && $code < 300 && 'active' === $stat ) {
			$new_state = array(
				'valid'      => true,
				'key'        => $key,
				'plan'       => isset( $data['plan'] ) ? sanitize_text_field( (string) $data['plan'] ) : 'pro',
				'checked_at' => current_time( 'mysql' ),
			);
			update_option( self::OPTION_KEY, $new_state, false );
			return array(
				'valid'   => true,
				'message' => __( 'FeedLite Pro activated! Unlimited SKUs & hourly refresh unlocked.', 'feedlite-product-feed' ),
			);
		}

		$err = is_array( $data ) && ! empty( $data['message'] )
			? sanitize_text_field( (string) $data['message'] )
			: __( 'License key is invalid, expired, or inactive.', 'feedlite-product-feed' );

		return array( 'valid' => false, 'message' => $err );
	}

	/**
	 * Clear stored license state.
	 */
	public static function deactivate() {
		delete_option( self::OPTION_KEY );
	}
}
