export const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL ;

export const getAuthToken = () => {
	if (typeof window === 'undefined') {
		return null;
	}

	return localStorage.getItem('authToken');
};

/** Expiry time (ms) from a JWT's `exp` claim, or null if it can't be read. */
export const getTokenExpiryMs = (token) => {
	try {
		const payload = String(token).split('.')[1];
		const base64 = payload.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(payload.length / 4) * 4, '=');
		const { exp } = JSON.parse(atob(base64));
		return exp ? exp * 1000 : null;
	} catch (_) {
		return null;
	}
};

/** A token exists and has not expired. (The server's tokens last JWT_EXPIRES_IN, default 8h.) */
export const isSessionValid = (token = getAuthToken()) => {
	if (!token) return false;
	const expiry = getTokenExpiryMs(token);
	return expiry === null || expiry > Date.now();
};

export const setAuthSession = (token, user) => {
	if (typeof window === 'undefined') {
		return;
	}

	localStorage.setItem('authToken', token);
	localStorage.setItem('authUser', JSON.stringify(user));
	const encodedToken = encodeURIComponent(token);
	const encodedUser = encodeURIComponent(JSON.stringify(user));
	// Cookie lives exactly as long as the token (it used to last 7 days while the token expired after 8h).
	const expiry = getTokenExpiryMs(token);
	const maxAge = expiry ? Math.max(0, Math.floor((expiry - Date.now()) / 1000)) : 60 * 60 * 24 * 7;
	document.cookie = `authToken=${encodedToken}; path=/; max-age=${maxAge}; SameSite=Lax`;
	document.cookie = `authUser=${encodedUser}; path=/; max-age=${maxAge}; SameSite=Lax`;
};

export const clearAuthSession = () => {
	if (typeof window === 'undefined') {
		return;
	}

	localStorage.removeItem('authToken');
	localStorage.removeItem('authUser');
	document.cookie = 'authToken=; path=/; max-age=0';
	document.cookie = 'authUser=; path=/; max-age=0';
};

let sessionEndHandled = false;

/** Clear an expired/invalid session and send the user to sign in, then back to where they were. */
export const handleSessionExpired = () => {
	if (typeof window === 'undefined' || sessionEndHandled) return;
	sessionEndHandled = true;
	clearAuthSession();
	try {
		sessionStorage.setItem('sessionExpired', '1');
	} catch (_) {
		// storage unavailable — the redirect still works
	}
	const here = window.location.pathname + window.location.search;
	window.location.replace(`/login?redirect=${encodeURIComponent(here)}`);
};

export const withAuthHeaders = (headers = {}) => {
	const token = getAuthToken();

	if (!token) {
		return headers;
	}

	return {
		...headers,
		Authorization: `Bearer ${token}`,
	};
};

/**
 * Authenticated fetch — attaches Bearer JWT for protected API calls.
 */
export async function authFetch(url, options = {}) {
	const headers = new Headers(options.headers || {});
	const authHeaders = withAuthHeaders();

	Object.entries(authHeaders).forEach(([key, value]) => {
		headers.set(key, value);
	});

	if (!headers.has('Content-Type') && options.body && !(options.body instanceof FormData)) {
		headers.set('Content-Type', 'application/json');
	}

	return fetch(url, {
		...options,
		credentials: options.credentials ?? 'include',
		headers,
	});
}

/**
 * Axios-compatible auth config: { headers: { Authorization: 'Bearer ...' } }
 */
export const withAuthConfig = (config = {}) => ({
	...config,
	headers: withAuthHeaders(config.headers || {}),
});
