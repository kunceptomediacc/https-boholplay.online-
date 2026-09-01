import { getChatGPTUser } from '@/app/chatgpt-auth';
import { listOwnerMessages, listPlayerMessages, sendBookingMessage } from '@/lib/bookings';

const owners=['seedy@sites.test','jomaechavez@gmail.com'];

export async function GET(){
  const user=await getChatGPTUser();
  if(!user)return Response.json({error:'Sign in is required.'},{status:401});
  const owner=owners.includes(user.email);
  return Response.json({messages:owner?await listOwnerMessages():await listPlayerMessages(user.userId),owner});
}

export async function POST(request:Request){
  const user=await getChatGPTUser();
  if(!user)return Response.json({error:'Sign in is required.'},{status:401});
  const body=await request.json().catch(()=>null) as {bookingId?:string;body?:string}|null;
  const message=body?.body?.trim();
  if(!body?.bookingId||!message||message.length>500)return Response.json({error:'Write a message up to 500 characters.'},{status:400});
  try{return Response.json(await sendBookingMessage({bookingId:body.bookingId,sender:owners.includes(user.email)?'owner':'customer',body:message,playerId:user.userId}),{status:201});}
  catch(error){return Response.json({error:error instanceof Error?error.message:'Unable to send message.'},{status:404});}
}
