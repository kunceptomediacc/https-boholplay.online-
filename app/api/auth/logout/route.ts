import { SESSION_COOKIE } from '@/app/chatgpt-auth';
export async function GET(request: Request) {
  const url = new URL(request.url);
  const value = url.searchParams.get('return_to') ?? '/';
  const destination = value.startsWith('/') && !value.startsWith('//') ? value : '/';
  const response = new Response(null, { status: 302, headers: { Location: new URL(destination, url.origin).toString() } });
  response.headers.append('Set-Cookie', `${SESSION_COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`);
  return response;
}
