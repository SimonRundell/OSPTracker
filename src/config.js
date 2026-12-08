/**
 * Loads the frontend configuration from the backend config endpoint.
 * Import and use `getConfig()` wherever the API base URL is needed.
 * @module config
 */

/** @type {{ apiBase: string } | null} */
let cachedConfig = null;
/** @type {Promise<{ apiBase: string }> | null} */
let configPromise = null;

function getConfigUrl() {
	// VITE_API_BASE overrides the relative lookup for dev setups where the
	// Vite dev server and the PHP backend run on different ports (Vite would
	// otherwise serve config.php as a static file instead of executing it).
	// Set it in .env.local; leave unset for a production build served
	// alongside api/ on the same origin.
	const override = import.meta.env.VITE_API_BASE;
	if (override) return `${override.replace(/\/$/, '')}/config.php`;

	const base = import.meta.env.BASE_URL || '/';
	const normalizedBase = base.endsWith('/') ? base : `${base}/`;
	return `${normalizedBase}api/config.php`;
}

async function loadConfig() {
	const response = await fetch(getConfigUrl(), { cache: 'no-store' });
	if (!response.ok) {
		throw new Error('Failed to load configuration.');
	}
	const data = await response.json();
	if (!data || !data.apiBase) {
		throw new Error('Configuration is missing apiBase.');
	}
	cachedConfig = data;
	return cachedConfig;
}

export function getConfig() {
	if (cachedConfig) return Promise.resolve(cachedConfig);
	if (!configPromise) configPromise = loadConfig();
	return configPromise;
}
