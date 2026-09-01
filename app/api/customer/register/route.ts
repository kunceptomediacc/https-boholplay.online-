export async function POST(request:Request){
  const body=await request.json().catch(()=>null) as {fullName?:string;mobile?:string;area?:string;accepted?:boolean}|null;
  const fullName=body?.fullName?.trim(),mobile=body?.mobile?.trim(),area=body?.area?.trim();
  if(!fullName||fullName.length>80||!mobile||!/^(?:\+63|0)9\d{9}$/.test(mobile.replace(/[\s-]/g,''))||!area||area.length>100||body?.accepted!==true)return Response.json({error:'Complete the form and accept the booking rules.'},{status:400});
  const encoded=btoa(encodeURIComponent(JSON.stringify({fullName,mobile,area}))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
  return Response.json({ok:true},{headers:{'Set-Cookie':`boholplay_registration=${encoded}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=600`}});
}
