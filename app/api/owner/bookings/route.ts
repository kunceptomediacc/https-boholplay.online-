import { getChatGPTUser } from '@/app/chatgpt-auth';
import { createWalkIn, decideBooking, getVenueSettings, listBookings, updateCourtCount, updatePaymentStatus, updateVenueOperations } from '@/lib/bookings';

async function owner(){const user=await getChatGPTUser();return user&&['seedy@sites.test','jomaechavez@gmail.com'].includes(user.email)?user:null;}
export async function GET(){if(!await owner())return Response.json({error:'Owner access required.'},{status:403});return Response.json({bookings:await listBookings(),venue:await getVenueSettings()});}

export async function POST(request:Request){
  if(!await owner())return Response.json({error:'Owner access required.'},{status:403});
  const body=await request.json().catch(()=>null) as {playerName?:string;bookingDate?:string;courtNumber?:number;startTime?:string;durationHours?:number;paymentStatus?:string}|null;
  const playerName=body?.playerName?.trim();
  if(!playerName||playerName.length>80||!/^\d{4}-\d{2}-\d{2}$/.test(body?.bookingDate??'')||!Number.isInteger(body?.courtNumber)||!/^\d{2}:\d{2}$/.test(body?.startTime??'')||![1,2,3].includes(body?.durationHours??0)||!['paid','unpaid'].includes(body?.paymentStatus??''))return Response.json({error:'Complete all walk-in details.'},{status:400});
  try{return Response.json({ok:true,...await createWalkIn({playerName,bookingDate:body!.bookingDate!,courtNumber:body!.courtNumber!,startTime:body!.startTime!,durationHours:body!.durationHours!,paymentStatus:body!.paymentStatus as 'paid'|'unpaid'})});}
  catch(error){return Response.json({error:error instanceof Error?error.message:'Unable to add walk-in.'},{status:409});}
}

export async function PATCH(request:Request){if(!await owner())return Response.json({error:'Owner access required.'},{status:403});const body=await request.json().catch(()=>null) as {id?:string;status?:string;paymentStatus?:string;courtCount?:number;opensAt?:string;closesAt?:string}|null;try{if(body?.opensAt&&body?.closesAt){const venue=await updateVenueOperations(body.opensAt,body.closesAt);return Response.json({ok:true,venue});}if(Number.isInteger(body?.courtCount)&&body!.courtCount!>=1&&body!.courtCount!<=20){await updateCourtCount(body!.courtCount!);return Response.json({ok:true,venue:await getVenueSettings()});}if(body?.id&&['paid','unpaid'].includes(body.paymentStatus??''))return Response.json({ok:true,...await updatePaymentStatus(body.id,body.paymentStatus as 'paid'|'unpaid')});const statuses=['confirmed','rejected','checked_in','completed','no_show'] as const;if(!body?.id||!statuses.includes(body.status as typeof statuses[number]))return Response.json({error:'Invalid update.'},{status:400});return Response.json({ok:true,...await decideBooking(body.id,body.status as typeof statuses[number])});}catch(error){return Response.json({error:error instanceof Error?error.message:'Unable to update booking.'},{status:409});}}
