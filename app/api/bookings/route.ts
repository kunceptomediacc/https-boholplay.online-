import { getChatGPTUser } from '@/app/chatgpt-auth';
import { cancelBooking, createBooking, listPlayerBookings } from '@/lib/bookings';

export async function GET(){
  const user=await getChatGPTUser(); if(!user)return Response.json({error:'Sign in is required.'},{status:401});
  return Response.json({bookings:await listPlayerBookings(user.userId)});
}

export async function POST(request:Request){
  const user=await getChatGPTUser(); if(!user)return Response.json({error:'Sign in is required.'},{status:401});
  const body=await request.json().catch(()=>null) as {bookingDate?:string;startTime?:string;durationHours?:number;preferredCourtNumber?:number}|null;
  const today=new Date(); const min=today.toISOString().slice(0,10); const max=new Date(today.getTime()+60*86400000).toISOString().slice(0,10);
  const duration=Number(body?.durationHours);
  const startHour=Number(body?.startTime?.slice(0,2));
  if(!body?.bookingDate||body.bookingDate<min||body.bookingDate>max||!/^\d{4}-\d{2}-\d{2}$/.test(body.bookingDate)||!Number.isInteger(duration)||duration<1||duration>3||!Number.isInteger(startHour)||startHour<17||startHour+duration>22)return Response.json({error:'Choose a valid date, time, and duration.'},{status:400});
  if(body.preferredCourtNumber!==undefined&&(!Number.isInteger(body.preferredCourtNumber)||body.preferredCourtNumber<1||body.preferredCourtNumber>20))return Response.json({error:'Choose a valid court.'},{status:400});
  try{return Response.json(await createBooking({playerId:user.userId,playerEmail:user.email,bookingDate:body.bookingDate,startTime:`${String(startHour).padStart(2,'0')}:00`,durationHours:duration,preferredCourtNumber:body.preferredCourtNumber}),{status:201});}
  catch(error){if(String(error).includes('UNIQUE'))return Response.json({error:'That time has just been requested. Please choose another.'},{status:409});throw error;}
}

export async function DELETE(request:Request){
  const user=await getChatGPTUser(); if(!user)return Response.json({error:'Sign in is required.'},{status:401});
  const id=new URL(request.url).searchParams.get('id');
  if(!id)return Response.json({error:'Booking reference is required.'},{status:400});
  try{return Response.json(await cancelBooking(id,user.userId))}
  catch(error){return Response.json({error:error instanceof Error?error.message:'Unable to cancel booking.'},{status:409})}
}
