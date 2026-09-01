import { getChatGPTUser } from '@/app/chatgpt-auth';
import { createBooking } from '@/lib/bookings';

export async function POST(request:Request){
  const user=await getChatGPTUser(); if(!user)return Response.json({error:'Sign in is required.'},{status:401});
  const body=await request.json().catch(()=>null) as {bookingDate?:string;startTime?:string}|null;
  if(!body?.bookingDate||!/^2026-09-0[1-4]$/.test(body.bookingDate)||!['17:00','18:00','19:00'].includes(body.startTime??''))return Response.json({error:'Choose a valid pilot schedule.'},{status:400});
  try{return Response.json(await createBooking({playerId:user.userId,playerEmail:user.email,bookingDate:body.bookingDate,startTime:body.startTime!}),{status:201});}
  catch(error){if(String(error).includes('UNIQUE'))return Response.json({error:'That time has just been requested. Please choose another.'},{status:409});throw error;}
}
