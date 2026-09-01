import { getChatGPTUser } from '@/app/chatgpt-auth';
import { decideBooking, listBookings } from '@/lib/bookings';

async function owner(){const user=await getChatGPTUser();return user?.email==='seedy@sites.test'?user:null;}
export async function GET(){if(!await owner())return Response.json({error:'Owner access required.'},{status:403});return Response.json({bookings:await listBookings()});}
export async function PATCH(request:Request){if(!await owner())return Response.json({error:'Owner access required.'},{status:403});const body=await request.json().catch(()=>null) as {id?:string;status?:string}|null;if(!body?.id||!['confirmed','rejected'].includes(body.status??''))return Response.json({error:'Invalid decision.'},{status:400});await decideBooking(body.id,body.status as 'confirmed'|'rejected');return Response.json({ok:true});}
