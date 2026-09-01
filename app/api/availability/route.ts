import { getCourtOverview, getScheduleAvailability, getVenueSettings } from '@/lib/bookings';

export async function GET(request:Request){
  const today=new Date(Date.now()+8*60*60*1000).toISOString().slice(0,10);
  const maxDate=new Date(new Date(`${today}T00:00:00Z`).getTime()+30*86400000).toISOString().slice(0,10);
  const url=new URL(request.url);
  const date=url.searchParams.get('date')??today;
  const duration=Number(url.searchParams.get('duration')??1);
  if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||date<today||date>maxDate||![1,2,3].includes(duration)) return Response.json({error:'Invalid date or duration.'},{status:400});
  const [courts,slots,venue]=await Promise.all([getCourtOverview(date,duration),getScheduleAvailability(date,duration),getVenueSettings()]);
  return Response.json({date,courts,slots,venue},{headers:{'cache-control':'no-store'}});
}
