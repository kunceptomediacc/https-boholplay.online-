import { env } from 'cloudflare:workers';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';

export const OWNER_COOKIE='boholplay_owner';
const settings=()=>env as unknown as Record<string,string|undefined>;

export async function createOwnerSession(username:string){const payload=btoa(JSON.stringify({username,exp:Date.now()+86400000}));return `${payload}.${await sign(payload)}`;}
export async function getOwnerSession(){const cookie=(await headers()).get('cookie')?.split(';').map(value=>value.trim()).find(value=>value.startsWith(`${OWNER_COOKIE}=`))?.slice(OWNER_COOKIE.length+1);if(!cookie)return null;const [payload,signature]=decodeURIComponent(cookie).split('.');if(!payload||!signature||(await sign(payload))!==signature)return null;try{const value=JSON.parse(atob(payload)) as {username:string;exp:number};return value.exp>Date.now()?value:null}catch{return null}}
export async function requireOwner(){const owner=await getOwnerSession();if(owner)return owner;redirect('/owner/login');}
export function validOwnerCredentials(username:string,password:string){return username===(settings().OWNER_USERNAME??'owner')&&password===(settings().OWNER_PASSWORD??'boholplay6300');}
async function sign(value:string){const secret=settings().SESSION_SECRET??'';const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign']);const bytes=new Uint8Array(await crypto.subtle.sign('HMAC',key,new TextEncoder().encode(value)));return btoa(String.fromCharCode(...bytes)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');}
