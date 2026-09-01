'use client';
import { useCallback, useEffect, useState } from 'react';
import { CalendarDays, Check, ChevronRight, Clock3, MapPin, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';

type PlayerBooking={id:string;bookingDate:string;startTime:string;durationHours:number;totalCentavos:number;courtNumber:number|null;status:string};
type CourtAvailability={courtNumber:number;status:'available'|'fully_booked'|'closed';nextAvailable:string|null};
type SlotAvailability={startTime:string;available:boolean};
const slots=[{label:'5:00 PM',value:'17:00'},{label:'6:00 PM',value:'18:00'},{label:'7:00 PM',value:'19:00'},{label:'8:00 PM',value:'20:00'},{label:'9:00 PM',value:'21:00'}];
const manilaDate=(offsetDays=0)=>new Date(Date.now()+8*60*60*1000+offsetDays*86400000).toISOString().slice(0,10);
const today=manilaDate();
const tomorrow=manilaDate(1);
const maxDate=manilaDate(60);
const money=new Intl.NumberFormat('en-PH',{style:'currency',currency:'PHP',maximumFractionDigits:0});
function endTime(booking:PlayerBooking){return `${String(Number(booking.startTime.slice(0,2))+booking.durationHours).padStart(2,'0')}:00`}

export function BookingExperience({signedIn,userEmail,courts}:{signedIn:boolean;userEmail:string|null;courts:CourtAvailability[]}) {
  const [bookingDate,setBookingDate]=useState(today);
  const [startTime,setStartTime]=useState<string|null>(null);
  const [durationHours,setDurationHours]=useState(1);
  const [requested,setRequested]=useState(false);
  const [dashboardFirst,setDashboardFirst]=useState(false);
  const [reference,setReference]=useState('');
  const [error,setError]=useState('');
  const [notice,setNotice]=useState('');
  const [saving,setSaving]=useState(false);
  const [bookings,setBookings]=useState<PlayerBooking[]>([]);
  const [liveCourts,setLiveCourts]=useState(courts);
  const [overviewDate,setOverviewDate]=useState(today);
  const [slotAvailability,setSlotAvailability]=useState<SlotAvailability[]>([]);
  const [registration,setRegistration]=useState({fullName:'',mobile:'',area:'Tagbilaran City, Bohol',accepted:false});
  const loadBookings=useCallback(async()=>{if(!signedIn)return;const response=await fetch('/api/bookings');const data=await response.json();if(response.ok)setBookings(data.bookings??[])},[signedIn]);
  useEffect(()=>{loadBookings()},[loadBookings]);
  useEffect(()=>{let cancelled=false;const refresh=async()=>{const response=await fetch(`/api/availability?date=${overviewDate}&duration=1`,{cache:'no-store'});const data=await response.json();if(response.ok&&!cancelled)setLiveCourts(data.courts??[])};refresh();const timer=setInterval(refresh,30000);return()=>{cancelled=true;clearInterval(timer)}},[overviewDate]);
  useEffect(()=>{let cancelled=false;const refresh=async()=>{const response=await fetch(`/api/availability?date=${bookingDate}&duration=${durationHours}`,{cache:'no-store'});const data=await response.json();if(response.ok&&!cancelled){const next:SlotAvailability[]=data.slots??[];setSlotAvailability(next);if(startTime&&!next.some(slot=>slot.startTime===startTime&&slot.available))setStartTime(null)}};refresh();return()=>{cancelled=true}},[bookingDate,durationHours,startTime]);
  const selectedHour=Number(startTime?.slice(0,2));
  const validSlots=slots.filter(slot=>Number(slot.value.slice(0,2))+durationHours<=22);
  const selectedLabel=slots.find(slot=>slot.value===startTime)?.label;

  async function requestBooking(){
    if(!signedIn){window.location.href='/api/auth/google/start?return_to=/';return}
    setSaving(true);setError('');
    const response=await fetch('/api/bookings',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({bookingDate,startTime,durationHours})});
    const data=await response.json();setSaving(false);
    if(!response.ok){setError(data.error??'Unable to request this schedule.');return}
    setReference(data.id);setRequested(true);await loadBookings();
  }
  async function cancelBooking(id:string){
    if(!window.confirm('Cancel this booking? The owner will keep a cancelled record.'))return;
    setNotice('');
    const response=await fetch(`/api/bookings?id=${encodeURIComponent(id)}`,{method:'DELETE'});
    const data=await response.json();
    setNotice(response.ok?'Booking cancelled.':data.error??'Unable to cancel booking.');
    await loadBookings();
  }
  async function startRegistration(){setSaving(true);setError('');const response=await fetch('/api/customer/register',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(registration)});const data=await response.json();setSaving(false);if(!response.ok){setError(data.error??'Unable to start registration.');return}window.location.href='/api/auth/google/start?return_to=/'}
  const customerDashboard=signedIn&&<section className={`my-bookings ${dashboardFirst?'dashboard-priority':''}`} id="my-bookings"><div><p className="eyebrow">Customer dashboard</p><h2>My bookings</h2><p>Cancellation is available until two hours before play. Show the QR code to the venue owner when you arrive.</p></div>{notice&&<div className="owner-notice" role="status">{notice}</div>}<div className="booking-history">{bookings.length===0?<p className="owner-empty">You have no bookings yet.</p>:bookings.map(booking=><article key={booking.id}><div><strong>{booking.bookingDate}</strong><span>{booking.startTime}–{endTime(booking)} · {booking.durationHours} {booking.durationHours===1?'hour':'hours'}</span></div><div><span className={`status-pill status-${booking.status}`}>{booking.status.replace('_',' ')}</span><strong>{money.format(booking.totalCentavos/100)}</strong>{booking.courtNumber&&<small>Court {booking.courtNumber}</small>}</div>{['confirmed','checked_in'].includes(booking.status)&&<div className="booking-qr"><img src={`/api/bookings/qr?id=${encodeURIComponent(booking.id)}`} alt={`Check-in QR code for booking ${booking.id}`}/><span>{booking.status==='confirmed'?'Scan to check in':'Checked in'}</span></div>}{['pending','confirmed'].includes(booking.status)&&<Button variant="outline" onClick={()=>cancelBooking(booking.id)}>Cancel booking</Button>}</article>)}</div></section>;

  if(requested)return <main className="confirmation-shell"><section className="confirmation-card"><span className="confirmation-icon"><Check/></span><p className="eyebrow">Request sent</p><h1>Waiting for venue confirmation</h1><p className="lede">The owner will check availability across the full reservation and assign one court.</p><div className="confirmation-details"><div><span>Reference</span><strong>{reference}</strong></div><div><span>Schedule</span><strong>{bookingDate} · {selectedLabel}</strong></div><div><span>Duration</span><strong>{durationHours} {durationHours===1?'hour':'hours'}</strong></div><div><span>Total</span><strong>{money.format(durationHours*250)}</strong></div></div><Button size="lg" className="h-12 rounded-xl px-6" onClick={()=>{setRequested(false);setDashboardFirst(true);setStartTime(null);window.scrollTo({top:0,behavior:'smooth'})}}>View my bookings</Button></section></main>;

  return <main className="app-shell">
    <header className="site-header"><a className="wordmark" href="#">Bohol<span>Play</span></a><nav><a href="#courts">Courts</a>{signedIn&&<a href="#my-bookings">My bookings</a>}<a href="/owner">Venue dashboard</a>{signedIn?<span className="signed-in">{userEmail}</span>:<a className="sign-in-link" href="#register">Register to book</a>}</nav></header>
    {dashboardFirst&&customerDashboard}
    <section className="booking-layout" id="courts">
      <div className="court-panel"><div className="court-visual court-overview" aria-label={`${liveCourts.length} pickleball courts and ${overviewDate===today?"today's":"tomorrow's"} availability`}><div className="court-overview-heading"><button className="court-overview-toggle" type="button" onClick={()=>setOverviewDate(date=>date===today?tomorrow:today)}>{overviewDate===today?'Check tomorrow':'Check today'}</button><strong>{liveCourts.length} {liveCourts.length===1?'court':'courts'} · {overviewDate===today?'Today':'Tomorrow'}</strong></div><div className="venue-court-grid">{liveCourts.map(court=><article className={court.status} key={court.courtNumber}><span>Court</span><strong>{court.courtNumber}</strong><b>{court.status==='available'?`Available ${overviewDate===today?'today':'tomorrow'}`:court.status==='closed'?'Closed now':'Fully booked'}</b>{court.nextAvailable&&<small>Next: {court.nextAvailable}</small>}</article>)}</div></div><div className="court-copy"><div><p className="eyebrow">Tagbilaran City · Bohol</p><h1>Tagbilaran Pickleball Court</h1><p className="location"><MapPin/> Poblacion, Tagbilaran City · 1.8 km away</p></div><div className="rate"><strong>₱250</strong><span>per hour</span></div></div><div className="venue-notes"><span><Clock3/> 5:00–10:00 PM</span><span><ShieldCheck/> Owner-confirmed booking</span><span><CalendarDays/> Book up to 60 days ahead</span></div></div>
      {signedIn?<Card className="booking-card"><CardContent className="space-y-6"><div><p className="eyebrow">Reserve a court</p><h2>Choose your schedule</h2><p className="supporting">Choose any date in the next 60 days and reserve up to three hours.</p></div><div><label className="field-label" htmlFor="booking-date">Date</label><input className="calendar-input" id="booking-date" type="date" min={today} max={maxDate} value={bookingDate} onChange={event=>{setBookingDate(event.target.value);setError('')}}/></div><div><div className="field-label">Duration</div><div className="duration-grid">{[1,2,3].map(hours=><button key={hours} className={durationHours===hours?'selected':''} onClick={()=>{setDurationHours(hours);if(startTime&&Number(startTime.slice(0,2))+hours>22)setStartTime(null);setError('')}}>{hours} {hours===1?'hour':'hours'}</button>)}</div></div><div><div className="field-label">Start time</div><div className="slot-grid">{validSlots.map(slot=>{const availability=slotAvailability.find(item=>item.startTime===slot.value);const unavailable=availability?.available===false;return <button key={slot.value} disabled={unavailable} className={`slot-option ${startTime===slot.value?'selected':''} ${unavailable?'unavailable-time':''}`} onClick={()=>{setStartTime(slot.value);setError('')}}><span>{slot.label}</span>{unavailable&&<small>Unavailable</small>}</button>})}</div>{startTime&&<p className="time-range">Ends at {String(selectedHour+durationHours>12?selectedHour+durationHours-12:selectedHour+durationHours)}:00 {selectedHour+durationHours>=12?'PM':'AM'}</p>}</div><div className="booking-summary"><div><span>Total</span><strong>{money.format(durationHours*250)}</strong></div><p>{durationHours} {durationHours===1?'hour':'hours'} · Payment collected at the court.</p></div>{error&&<p className="booking-error" role="alert">{error}</p>}<Button size="lg" disabled={!bookingDate||!startTime||saving} className="h-13 w-full rounded-xl text-base" onClick={requestBooking}>{saving?'Sending request…':'Request booking'} <ChevronRight/></Button></CardContent></Card>:<Card className="booking-card registration-card" id="register"><CardContent className="space-y-5"><div><p className="eyebrow">Create your player account</p><h2>Register before booking</h2><p className="supporting">Complete your player details, then verify your email securely with Google.</p></div><label className="registration-field">Full name<input value={registration.fullName} maxLength={80} autoComplete="name" placeholder="Juan Dela Cruz" onChange={event=>setRegistration({...registration,fullName:event.target.value})}/></label><label className="registration-field">Mobile number<input value={registration.mobile} autoComplete="tel" inputMode="tel" placeholder="0917 123 4567" onChange={event=>setRegistration({...registration,mobile:event.target.value})}/></label><label className="registration-field">City or municipality<input value={registration.area} maxLength={100} autoComplete="address-level2" onChange={event=>setRegistration({...registration,area:event.target.value})}/></label><label className="registration-terms"><input type="checkbox" checked={registration.accepted} onChange={event=>setRegistration({...registration,accepted:event.target.checked})}/><span>I agree to the booking and cancellation rules.</span></label>{error&&<p className="booking-error" role="alert">{error}</p>}<Button size="lg" disabled={saving||!registration.fullName.trim()||!registration.mobile.trim()||!registration.area.trim()||!registration.accepted} className="h-13 w-full rounded-xl text-base" onClick={startRegistration}>{saving?'Preparing registration…':'Continue with Google'} <ChevronRight/></Button><p className="registration-note">Google is used only to verify your email and protect your bookings.</p></CardContent></Card>}
    </section>
    {!dashboardFirst&&customerDashboard}
    <footer><span>Validation pilot for Tagbilaran and nearby Bohol communities.</span><span>Manual payment · Controlled venue onboarding</span></footer>
  </main>;
}
