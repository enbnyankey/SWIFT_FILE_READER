// Same-origin proxy: the browser calls /backend/*, this forwards to BACKEND_URL.
// Because the browser never talks to the API host directly, CORS doesn't apply.
// The Origin header is stripped so the API's CORS check sees a server-to-server call.

export const dynamic = 'force-dynamic';

const BACKEND_URL = (process.env.BACKEND_URL || '').replace(/\/$/, '');

const STRIP_REQUEST_HEADERS = [
  'host',
  'origin',
  'referer',
  'connection',
  'content-length',
  'accept-encoding',
  'transfer-encoding',
  'keep-alive',
  'upgrade',
];

// Node's fetch already decodes the body, so these no longer describe it.
const STRIP_RESPONSE_HEADERS = ['content-encoding', 'content-length', 'transfer-encoding', 'connection'];

async function forward(request, { params }) {
  if (!BACKEND_URL) {
    return Response.json(
      { errorMessage: 'BACKEND_URL is not set in CLIENT/.env.local, so the /backend proxy has nowhere to send requests.' },
      { status: 500 },
    );
  }

  const { path = [] } = await params;
  const search = new URL(request.url).search;
  const target = `${BACKEND_URL}/${path.map(encodeURIComponent).join('/')}${search}`;

  const headers = new Headers(request.headers);
  STRIP_REQUEST_HEADERS.forEach((name) => headers.delete(name));

  const hasBody = request.method !== 'GET' && request.method !== 'HEAD';

  let upstream;
  try {
    upstream = await fetch(target, {
      method: request.method,
      headers,
      body: hasBody ? request.body : undefined,
      duplex: hasBody ? 'half' : undefined,
      redirect: 'manual', // pass redirects (e.g. XAuth) straight back to the browser
      cache: 'no-store',
      signal: request.signal, // stop the upstream call (e.g. the live event stream) when the browser disconnects
    });
  } catch (error) {
    const reason = error?.cause?.code || error?.cause?.message || error?.message || 'unknown error';
    return Response.json(
      { errorMessage: `Couldn't reach the backend at ${BACKEND_URL} (${reason}). Check that the server is running.` },
      { status: 502 },
    );
  }

  const responseHeaders = new Headers(upstream.headers);
  STRIP_RESPONSE_HEADERS.forEach((name) => responseHeaders.delete(name));

  return new Response(upstream.body, {
    status: upstream.status,
    statusText: upstream.statusText,
    headers: responseHeaders,
  });
}

export { forward as GET, forward as POST, forward as PUT, forward as PATCH, forward as DELETE };
