import { getCourtOverview } from '@/lib/bookings';

export async function GET(){
  const today=new Date(Date.now()+8*60*60*1000).toISOString().slice(0,10);
  return Response.json({date:today,courts:await getCourtOverview(today)},{headers:{'cache-control':'no-store'}});
}
