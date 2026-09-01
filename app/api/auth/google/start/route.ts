import { env } from 'cloudflare:workers';

export async function GET(request: Request) {
  if (!env.GOOGLE_CLIENT_ID) return Response.json({ error: 'Google sign-in is not configured.' }, { status: 503 });
  const requestUrl = new URL(request.url);
  const returnTo = safeReturnTo(requestUrl.searchParams.get('return_to') ?? '/');
  const state = crypto.randomUUID();
  const url = new URL('https://accounts.google.com/o/oauth2/v2/auth');
  url.searchParams.set('client_id', env.GOOGLE_CLIENT_ID);
  url.searchParams.set('redirect_uri', `${requestUrl.origin}/api/auth/google/callback`);
  url.searchParams.set('response_type', 'code');
  url.searchParams.set('scope', 'openid email profile');
  url.searchParams.set('state', state);
  url.searchParams.set('prompt', 'select_account');
  return new Response(null, { status: 302, headers: {
    Location: url.toString(),
    'Set-Cookie': `boholplay_oauth=${encodeURIComponent(`${state}|${returnTo}`)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=600`,
  } });
}
function safeReturnTo(value: string) { return value.startsWith('/') && !value.startsWith('//') ? value : '/'; }
