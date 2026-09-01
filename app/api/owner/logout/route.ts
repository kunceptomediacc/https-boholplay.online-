import { OWNER_COOKIE } from '@/app/owner-auth';
export async function GET(request:Request){return new Response(null,{status:303,headers:{location:new URL('/owner/login',request.url).toString(),'set-cookie':`${OWNER_COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`}})}
