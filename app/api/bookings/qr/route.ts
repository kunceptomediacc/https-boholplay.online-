import QRCode from 'qrcode';
import { getChatGPTUser } from '@/app/chatgpt-auth';
import { createQrToken, getPlayerBooking } from '@/lib/bookings';

export async function GET(request:Request){
  const user=await getChatGPTUser();if(!user)return new Response('Sign in required.',{status:401});
  const url=new URL(request.url),id=url.searchParams.get('id');
  if(!id)return new Response('Booking reference required.',{status:400});
  const booking=await getPlayerBooking(id,user.userId);
  if(!booking||!['confirmed','checked_in'].includes(booking.status))return new Response('QR check-in is available only for confirmed bookings.',{status:404});
  const token=await createQrToken(id);
  const checkInUrl=`${url.origin}/owner/check-in?id=${encodeURIComponent(id)}&token=${encodeURIComponent(token)}`;
  const svg=await QRCode.toString(checkInUrl,{type:'svg',errorCorrectionLevel:'M',margin:2,color:{dark:'#17332d',light:'#ffffff'}});
  return new Response(svg,{headers:{'content-type':'image/svg+xml; charset=utf-8','cache-control':'private, no-store'}});
}
