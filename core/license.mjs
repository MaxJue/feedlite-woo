/**
 * FeedLite Creem License Validator
 */
export const FEEDLITE_CREEM_CONFIG = {
  validateEndpoint: 'https://api.creem.io/v1/licenses/validate',
  proAnnualUrl: 'https://maxjue.github.io/feedlite-woo/#pricing',
  agencyAnnualUrl: 'https://maxjue.github.io/feedlite-woo/#pricing'
};

export async function validateCreemLicense(licenseKey, instanceName = 'feedlite-woo', options = {}) {
  const key = String(licenseKey || '').trim();
  if (!key) {
    return { valid: false, status: 'missing_key', plan: 'free', error: 'Please enter a valid Creem license key.' };
  }
  const fetchImpl = options.fetchImpl || globalThis.fetch;
  const endpoint = options.endpoint || FEEDLITE_CREEM_CONFIG.validateEndpoint;

  try {
    const res = await fetchImpl(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ key, instance_name: instanceName })
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok && String(data.status || '').toLowerCase() === 'active') {
      return {
        valid: true,
        status: 'active',
        plan: data.plan || 'pro',
        instanceId: data.instance?.id || null
      };
    }
    return {
      valid: false,
      status: data.status || `http_${res.status}`,
      plan: 'free',
      error: data.message || 'License key is invalid or inactive.'
    };
  } catch (err) {
    return {
      valid: false,
      status: 'network_error',
      plan: 'free',
      error: `Unable to reach license server: ${err?.message || 'network error'}`
    };
  }
}
