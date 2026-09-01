import { env } from 'cloudflare:workers';
import { createSession, SESSION_COOKIE } from '@/app/chatgpt-auth';
import { saveCustomerProfile } from '@/lib/bookings';

type TokenInfo = { aud?: string; sub?: string; email?: string; email_verified?: string; name?: string };
export async function GET(request: Request) {
  const url = new URL(request.url);
  const stored = readCookie(request.headers.get('cookie'), 'boholplay_oauth');
  const [expectedState, returnTo = '/'] = stored?.split('|') ?? [];
  if (!expectedState || url.searchParams.get('state') !== expectedState) return Response.json({ error: 'The sign-in request expired. Please try again.' }, { status: 400 });
  const code = url.searchParams.get('code');
  if (!code) return Response.json({ error: 'Google sign-in was cancelled.' }, { status: 400 });
  const tokenResponse = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ code, client_id: env.GOOGLE_CLIENT_ID, client_secret: env.GOOGLE_CLIENT_SECRET, redirect_uri: `${url.origin}/api/auth/google/callback`, grant_type: 'authorization_code' }),
  });
  const tokens = await tokenResponse.json() as { id_token?: string; error?: string };
  if (!tokenResponse.ok || !tokens.id_token) {
    const reason = tokens.error === 'invalid_client'
      ? 'The Google Client Secret does not match this Client ID.'
      : tokens.error === 'redirect_uri_mismatch'
        ? 'The Google callback URL does not match the authorized redirect URI.'
        : 'The Google authorization code expired or was already used. Please try signing in again.';
    return Response.json({ error: reason, code: tokens.error ?? 'token_exchange_failed' }, { status: 401 });
  }
  const infoResponse = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(tokens.id_token)}`);
  const info = await infoResponse.json() as TokenInfo;
  if (!infoResponse.ok || info.aud !== env.GOOGLE_CLIENT_ID || info.email_verified !== 'true' || !info.sub || !info.email) return Response.json({ error: 'Google identity verification failed.' }, { status: 401 });
  const session = await createSession({ userId: `google:${info.sub}`, email: info.email.toLowerCase(), fullName: info.name ?? null, displayName: info.name ?? info.email });
  const registration=readRegistration(readCookie(request.headers.get('cookie'),'boholplay_registration'));
  if(registration)await saveCustomerProfile({userId:`google:${info.sub}`,email:info.email.toLowerCase(),...registration});
  const response = new Response(null, { status: 302, headers: { Location: new URL(safeReturnTo(returnTo), url.origin).toString() } });
  response.headers.append('Set-Cookie', `${SESSION_COOKIE}=${encodeURIComponent(session)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=604800`);
  response.headers.append('Set-Cookie', 'boholplay_oauth=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0');
  response.headers.append('Set-Cookie', 'boholplay_registration=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0');
  return response;
}
function readCookie(header: string | null, name: string) { const item = header?.split(';').map(v => v.trim()).find(v => v.startsWith(`${name}=`)); return item ? decodeURIComponent(item.slice(name.length + 1)) : null; }
function safeReturnTo(value: string) { return value.startsWith('/') && !value.startsWith('//') ? value : '/'; }
function readRegistration(value:string|null){if(!value)return null;try{const parsed=JSON.parse(decodeURIComponent(atob(value.replace(/-/g,'+').replace(/_/g,'/')))) as {fullName?:string;mobile?:string;area?:string};return parsed.fullName&&parsed.mobile&&parsed.area?{fullName:parsed.fullName,mobile:parsed.mobile,area:parsed.area}:null}catch{return null}}
