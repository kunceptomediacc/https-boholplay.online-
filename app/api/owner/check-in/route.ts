import { getChatGPTUser } from '@/app/chatgpt-auth';
import { decideBooking, verifyQrToken } from '@/lib/bookings';

export async function POST(request:Request){
  const user=await getChatGPTUser();if(!user||user.email!=='jomaechavez@gmail.com')return Response.json({error:'Owner access required.'},{status:403});
  const data=await request.formData(),id=String(data.get('id')??''),token=String(data.get('token')??'');
  if(!id||!token||!await verifyQrToken(id,token))return Response.json({error:'Invalid QR code.'},{status:400});
  try{await decideBooking(id,'checked_in');return Response.redirect(new URL('/owner#history',request.url),303)}
  catch(error){return Response.json({error:error instanceof Error?error.message:'Unable to check in.'},{status:409})}
}
