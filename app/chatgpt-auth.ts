import { env } from 'cloudflare:workers';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';

export type ChatGPTUser = { userId: string; displayName: string; email: string; fullName: string | null };
const SESSION_COOKIE = 'boholplay_session';

export async function getChatGPTUser(): Promise<ChatGPTUser | null> {
  const requestHeaders = await headers();
  const sitesId = requestHeaders.get('oai-authenticated-user-id');
  const sitesEmail = requestHeaders.get('oai-authenticated-user-email');
  if (sitesId && sitesEmail) {
    const encodedName = requestHeaders.get('oai-authenticated-user-full-name');
    const fullName = encodedName ? safeDecode(encodedName) : null;
    return { userId: sitesId, email: sitesEmail, fullName, displayName: fullName ?? sitesEmail };
  }
  const token = readCookie(requestHeaders.get('cookie'), SESSION_COOKIE);
  return token ? verifySession(token) : null;
}

export async function requireChatGPTUser(returnTo: string): Promise<ChatGPTUser> {
  const user = await getChatGPTUser();
  if (user) return user;
  redirect(`/api/auth/google/start?return_to=${encodeURIComponent(safeReturnTo(returnTo))}`);
}

export async function createSession(user: ChatGPTUser): Promise<string> {
  const body = encode(JSON.stringify({ ...user, exp: Date.now() + 604800000 }));
  return `${body}.${await sign(body)}`;
}

async function verifySession(token: string): Promise<ChatGPTUser | null> {
  const [body, signature] = token.split('.');
  if (!body || !signature || (await sign(body)) !== signature) return null;
  try {
    const value = JSON.parse(decode(body)) as ChatGPTUser & { exp: number };
    return value.email && value.userId && value.exp > Date.now()
      ? { userId: value.userId, email: value.email, fullName: value.fullName, displayName: value.displayName }
      : null;
  } catch { return null; }
}

async function sign(value: string): Promise<string> {
  if (!env.SESSION_SECRET) return '';
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(env.SESSION_SECRET), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return encodeBytes(new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(value))));
}

function readCookie(header: string | null, name: string): string | null {
  const item = header?.split(';').map(v => v.trim()).find(v => v.startsWith(`${name}=`));
  return item ? decodeURIComponent(item.slice(name.length + 1)) : null;
}
function safeReturnTo(value: string) { return value.startsWith('/') && !value.startsWith('//') ? value : '/'; }
function encode(value: string) { return encodeBytes(new TextEncoder().encode(value)); }
function encodeBytes(bytes: Uint8Array) { return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
function decode(value: string) { return new TextDecoder().decode(Uint8Array.from(atob(value.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0))); }
function safeDecode(value: string) { try { return decodeURIComponent(value); } catch { return null; } }

export { SESSION_COOKIE };
