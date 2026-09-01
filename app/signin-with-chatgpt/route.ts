export function GET(request: Request) {
  const url = new URL(request.url);
  const returnTo = url.searchParams.get('return_to') ?? '/';
  const destination = returnTo.startsWith('/') && !returnTo.startsWith('//') ? returnTo : '/';
  return Response.redirect(new URL(`/api/auth/google/start?return_to=${encodeURIComponent(destination)}`, url.origin), 302);
}
