import { getChatGPTUser } from '@/app/chatgpt-auth';
import { decideBooking, getVenueSettings, listBookings, updateCourtCount } from '@/lib/bookings';

async function owner(){const user=await getChatGPTUser();return user&&['seedy@sites.test','jomaechavez@gmail.com'].includes(user.email)?user:null;}
export async function GET(){if(!await owner())return Response.json({error:'Owner access required.'},{status:403});return Response.json({bookings:await listBookings(),venue:await getVenueSettings()});}
export async function PATCH(request:Request){if(!await owner())return Response.json({error:'Owner access required.'},{status:403});const body=await request.json().catch(()=>null) as {id?:string;status?:string;courtCount?:number}|null;if(Number.isInteger(body?.courtCount)&&body!.courtCount!>=1&&body!.courtCount!<=20){await updateCourtCount(body!.courtCount!);return Response.json({ok:true,venue:await getVenueSettings()});}if(!body?.id||!['confirmed','rejected'].includes(body.status??''))return Response.json({error:'Invalid update.'},{status:400});await decideBooking(body.id,body.status as 'confirmed'|'rejected');return Response.json({ok:true});}
