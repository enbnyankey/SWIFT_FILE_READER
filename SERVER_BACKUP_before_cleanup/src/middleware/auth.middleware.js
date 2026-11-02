import jwt from 'jsonwebtoken';

const JWT_SECRET = process.env.JWT_SECRET || process.env.ENCRYPTION_KEY || 'dev-secret-change-me';

export default function authenticateToken(req, res, next) {
	const authHeader = req.headers.authorization || '';

	if (!authHeader.startsWith('Bearer ')) {
		return res.status(401).json({ errorMessage: 'Missing or invalid authorization header' });
	}

	const token = authHeader.substring('Bearer '.length).trim();
	if (!token) {
		return res.status(400).json({ errorMessage: 'Missing bearer token' });
	}

	try {
		const decoded = jwt.verify(token, JWT_SECRET);
		req.auth = decoded;
		return next();
	} catch (error) {
		if (error?.name === 'TokenExpiredError') {
			return res.status(401).json({ errorMessage: 'Invalid or expired token' });
		}

		if (error?.name === 'JsonWebTokenError') {
			return res.status(403).json({ errorMessage: 'Token verification failed' });
		}

		return res.status(403).json({ errorMessage: 'Access forbidden' });
	}
}

