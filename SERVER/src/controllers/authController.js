import { pgConnectionConfig } from '../utilities/pgConnectionConfig.js';
import {
	getCurrentUser,
	getXAuthLoginUrl,
	loginUser,
	NO_ACCESS_CODE,
	processXAuthCallback,
} from '../services/authService.js';
import { registerUser, requestPasswordReset, resetPassword } from '../services/accountService.js';

const handleError = (res, error) => {
	const status = error?.status || 500;
	const message = error?.message || 'Unexpected authentication error';
	return res.status(status).json({ errorMessage: message });
};

export const login = async (req, res) => {
	try {
		const result = await loginUser(pgConnectionConfig, req.body);
		return res.status(200).json({
			message: 'Login successful',
			...result,
		});
	} catch (error) {
		return handleError(res, error);
	}
};

export const xauthLogin = async (req, res) => {
	try {
		console.log('[XAUTH] Login redirect requested');
		const redirectUrl = getXAuthLoginUrl();
		console.log('[XAUTH] Redirecting browser to XAuth signin page', { redirectUrl });
		return res.redirect(302, redirectUrl);
	} catch (error) {
		return handleError(res, error);
	}
};

const clientCallbackUrl = () => String(
	process.env.XAUTH_CLIENT_CALLBACK_URL ||
	process.env.CLIENT_APP_URL ||
	'http://localhost:6402/xauth/complete',
).trim();

export const callback = async (req, res) => {
	try {
		const token = String(req.query?.token || '').trim();
		console.log('[XAUTH] Backend callback hit', {
			hasToken: Boolean(token),
			tokenLength: token.length,
			tokenPrefix: token.slice(0, 8),
		});
		const result = await processXAuthCallback(pgConnectionConfig, token);
		const callbackRedirectBase = clientCallbackUrl();
		console.log('[XAUTH] Preparing client redirect', { callbackRedirectBase, userId: result?.user?.id, staffId: result?.user?.staffId });
		console.log('[XAUTH] Redirecting to client callback route', { callbackRedirectBase });

		if (callbackRedirectBase) {
			const url = new URL(callbackRedirectBase);
			url.searchParams.set('token', result.token);
			url.searchParams.set('user', JSON.stringify(result.user));
			url.searchParams.set('xauth_exchange', 'complete');
			console.log('[XAUTH] Final client redirect URL prepared', { pathname: url.pathname, search: url.search });
			return res.redirect(302, url.toString());
		}

		return res.status(200).json({
			message: 'XAuth login successful',
			...result,
		});
	} catch (error) {
		// The browser was sent here by /xauth/complete: take it back to the login page with a
		// reason code (the page owns the wording), instead of showing raw JSON.
		// The login page's own fetch asks for JSON and gets the error message as before.
		if (req.accepts(['json', 'html']) === 'html') {
			try {
				const loginUrl = new URL('/login', clientCallbackUrl());
				loginUrl.searchParams.set('xauth_error', error?.code === NO_ACCESS_CODE ? 'no_access' : 'failed');
				return res.redirect(302, loginUrl.toString());
			} catch (_) {
				// CLIENT_APP_URL / XAUTH_CLIENT_CALLBACK_URL isn't a valid URL - fall through to JSON.
			}
		}
		return handleError(res, error);
	}
};

export const me = async (req, res) => {
	try {
		const user = await getCurrentUser(pgConnectionConfig, req.auth);
		return res.status(200).json({ user });
	} catch (error) {
		return handleError(res, error);
	}
};

export const register = async (req, res) => {
	try {
		const user = await registerUser(pgConnectionConfig, req.body);
		return res.status(201).json({ message: 'Account created successfully', user });
	} catch (error) {
		return handleError(res, error);
	}
};

export const forgotPassword = async (req, res) => {
	try {
		const result = await requestPasswordReset(pgConnectionConfig, req.body);
		return res.status(200).json(result);
	} catch (error) {
		return handleError(res, error);
	}
};

export const resetPasswordWithToken = async (req, res) => {
	try {
		const result = await resetPassword(pgConnectionConfig, req.body);
		return res.status(200).json(result);
	} catch (error) {
		return handleError(res, error);
	}
};
