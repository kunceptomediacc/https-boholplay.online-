'use client';
import { useCallback, useEffect, useState } from 'react';
import { CalendarClock, CircleDollarSign, LogOut, MapPin } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

type Booking={id:string;playerEmail:string;bookingDate:string;startTime:string;durationHours:number;totalCentavos:number;courtNumber:number|null;status:string;createdAt:string};
const money=new Intl.NumberFormat('en-PH',{style:'currency',currency:'PHP',maximumFractionDigits:0});
function endTime(b:Booking){return `${String(Number(b.startTime.slice(0,2))+b.durationHours).padStart(2,'0')}:00`}

export function OwnerDashboard({userEmail}:{userEmail:string}) {
  const [bookings,setBookings]=useState<Booking[]>([]),[courtCount,setCourtCount]=useState(1);
  const [saved,setSaved]=useState(false),[notice,setNotice]=useState(''),[loading,setLoading]=useState(true);
  const load=useCallback(async()=>{const response=await fetch('/api/owner/bookings');const data=await response.json();setBookings(data.bookings??[]);setCourtCount(data.venue?.courtCount??1);setLoading(false)},[]);
  useEffect(()=>{load()},[load]);
  async function decide(id:string,status:'confirmed'|'rejected'){setNotice('');const response=await fetch('/api/owner/bookings',{method:'PATCH',headers:{'content-type':'application/json'},body:JSON.stringify({id,status})});const data=await response.json();if(!response.ok){setNotice(data.error??'Unable to update booking.');return}setNotice(status==='confirmed'?`Booking assigned to Court ${data.courtNumber}.`:'Booking rejected.');await load()}
  async function saveCourtCount(){setSaved(false);setNotice('');const response=await fetch('/api/owner/bookings',{method:'PATCH',headers:{'content-type':'application/json'},body:JSON.stringify({courtCount})});const data=await response.json();if(!response.ok){setNotice(data.error??'Unable to save court count.');return}setSaved(true);setTimeout(()=>setSaved(false),2200)}
  const pending=bookings.filter(b=>b.status==='pending'),confirmed=bookings.filter(b=>b.status==='confirmed');
  const courts=Array.from({length:courtCount},(_,index)=>index+1);
  const expected=confirmed.reduce((sum,b)=>sum+b.totalCentavos,0);
  return <main className="owner-shell"><aside className="owner-sidebar"><a className="wordmark light" href="/">Bohol<span>Play</span></a><p>Tagbilaran Pickleball Court</p><nav><a className="active" href="#requests">Overview</a><a href="#venue-settings">Venue settings</a><a href="#schedule">Court schedule</a><a href="#history">Booking history</a></nav><a className="owner-signout" href="/api/auth/logout?return_to=/"><LogOut/> Sign out</a></aside><section className="owner-content">
    <header><div><p className="eyebrow">Venue owner dashboard</p><h1>Today’s overview</h1></div><span className="owner-email">{userEmail}</span></header>
    <div className="owner-stats"><article><CalendarClock/><strong>{pending.length}</strong><span>Pending requests</span></article><article><MapPin/><strong>{courtCount}</strong><span>Pickleball courts</span></article><article><CircleDollarSign/><strong>{money.format(expected/100)}</strong><span>Expected at court</span></article></div>
    {notice&&<div className="owner-notice" role="status">{notice}</div>}
    <section className="owner-card venue-settings" id="venue-settings"><div><p className="eyebrow">Venue settings</p><h2>Number of pickleball courts</h2><p>Set the total playable courts at this venue. You can enter from 1 to 20 courts.</p></div><div className="court-count-control"><label htmlFor="court-count">Total courts</label><Input id="court-count" type="number" min={1} max={20} value={courtCount} onChange={event=>setCourtCount(Math.min(20,Math.max(1,Number(event.target.value)||1)))}/><Button onClick={saveCourtCount}>{saved?'Saved ✓':'Save setting'}</Button></div></section>
    <section className="owner-card" id="requests"><h2>Booking requests</h2>{loading?<p>Loading requests…</p>:pending.length===0?<div className="owner-empty">No pending requests yet.</div>:pending.map(b=><article className="owner-request" key={b.id}><div><strong>{b.playerEmail}</strong><span>{b.id} · {money.format(b.totalCentavos/100)}</span></div><div><span>{b.bookingDate} · {b.durationHours} {b.durationHours===1?'hour':'hours'}</span><strong>{b.startTime}–{endTime(b)} · Auto-assign court</strong></div><div className="owner-actions"><Button onClick={()=>decide(b.id,'confirmed')}>Approve</Button><Button variant="destructive" onClick={()=>decide(b.id,'rejected')}>Reject</Button></div></article>)}</section>
    <section className="owner-card court-schedule" id="schedule"><div><p className="eyebrow">Automatic assignment</p><h2>Per-court schedule</h2></div><div className="court-grid">{courts.map(number=>{const assigned=confirmed.filter(b=>b.courtNumber===number);return <article key={number}><strong>Court {number}</strong>{assigned.length?assigned.map(b=><span key={b.id}>{b.bookingDate}<b>{b.startTime}–{endTime(b)}</b></span>):<span className="court-open">No confirmed bookings</span>}</article>})}</div></section>
    <section className="owner-card booking-history-card" id="history"><p className="eyebrow">Permanent record</p><h2>Booking history</h2><div className="booking-history">{bookings.map(b=><article key={b.id}><div><strong>{b.playerEmail}</strong><span>{b.bookingDate} · {b.startTime}–{endTime(b)}</span></div><div><span className={`status-pill status-${b.status}`}>{b.status}</span><strong>{money.format(b.totalCentavos/100)}</strong>{b.courtNumber&&<small>Court {b.courtNumber}</small>}</div></article>)}</div></section>
  </section></main>
}
