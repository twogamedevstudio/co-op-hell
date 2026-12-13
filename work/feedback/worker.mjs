import { api } from './api.mjs';

function allowedOrigin(value) {
  try {
    const url = new URL(value);
    if (url.protocol === 'https:' && url.origin === value) return value;
  } catch {
    return undefined;
  }
}

function adminStatus(request, configured) {
  const email = request.headers.get('oai-authenticated-user-email');
  if (!email) return 401;
  if (typeof configured !== 'string' || !/^[^@\s,]+@[^@\s,]+$/.test(configured) ||
      email.toLowerCase() !== configured.toLowerCase()) return 403;
  return 200;
}

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    if (pathname.startsWith('/api/')) {
      return api(request, env.DB, {
        gameOrigin: allowedOrigin(env.GAME_ORIGIN),
        adminStatus: adminStatus(request, env.ADMIN_EMAIL)
      });
    }
    if (pathname === '/' && ['GET', 'HEAD'].includes(request.method)) {
      const asset = await env.ASSETS.fetch(request);
      const response = new Response(asset.body, asset);
      response.headers.set('X-Frame-Options', 'DENY');
      response.headers.append('Content-Security-Policy', "frame-ancestors 'none'");
      return response;
    }
    return new Response(null, { status: 404 });
  }
};
