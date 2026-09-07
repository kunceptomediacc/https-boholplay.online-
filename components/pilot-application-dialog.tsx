'use client';

import { useState, type FormEvent } from 'react';
import { ArrowRight, Check } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';

export function PilotApplicationDialog({ label, primary = false }: { label: string; primary?: boolean }) {
  const [open, setOpen] = useState(false);
  const [testedDemo, setTestedDemo] = useState<'yes' | 'no'>('no');
  const [status, setStatus] = useState<'idle' | 'sending' | 'success' | 'error'>('idle');
  const [error, setError] = useState('');

  async function submitApplication(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setStatus('sending'); setError('');
    const response = await fetch('/api/pilot-application', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: data.get('name'), email: data.get('email'), phone: data.get('phone'), location: data.get('location'), owner: data.get('owner'), courts: data.get('courts'), testedDemo, feedback: data.get('feedback'), website: data.get('website') }) });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) { setStatus('error'); setError(result.error || 'Unable to send your application.'); return; }
    setStatus('success'); event.currentTarget.reset(); setTestedDemo('no'); setOpen(false);
  }

  return <Dialog open={open} onOpenChange={(nextOpen) => { setOpen(nextOpen); if (!nextOpen) { setStatus('idle'); setError(''); } }}>
    <DialogTrigger className={primary ? 'pilot-primary' : 'pilot-nav-cta'}>{label}{primary && <ArrowRight size={18} />}</DialogTrigger>
    <DialogContent className="pilot-application-dialog">
      <DialogHeader><p className="eyebrow">Free 30-day pilot</p><DialogTitle>Tell us about your venue</DialogTitle><DialogDescription>Complete the form and we’ll contact you about setting up BoholPlay.</DialogDescription></DialogHeader>
      <form onSubmit={submitApplication} className="pilot-application-form">
        <input className="pilot-honeypot" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" />
        <label>Full name<input name="name" required autoComplete="name" placeholder="Juan Dela Cruz" /></label>
        <div className="pilot-form-row"><label>Email<input name="email" required type="email" autoComplete="email" placeholder="you@example.com" /></label><label>Phone number<input name="phone" required type="tel" autoComplete="tel" placeholder="09XX XXX XXXX" /></label></div>
        <label>Venue location<input name="location" required placeholder="City or complete address" /></label>
        <div className="pilot-form-row"><label>Are you the owner?<select name="owner" required defaultValue=""><option value="" disabled>Select one</option><option>Yes</option><option>No, I manage the venue</option><option>No, I represent the owner</option></select></label><label>How many courts?<input name="courts" required type="number" min="1" max="100" placeholder="5" /></label></div>
        <fieldset><legend>Have you checked the demo?</legend><div className="pilot-radio-row"><label><input type="radio" name="tested" checked={testedDemo === 'yes'} onChange={() => setTestedDemo('yes')} /> Yes</label><label><input type="radio" name="tested" checked={testedDemo === 'no'} onChange={() => setTestedDemo('no')} /> Not yet</label></div></fieldset>
        {testedDemo === 'yes' ? <label>What can you say about it?<textarea name="feedback" required rows={3} placeholder="What worked well? What would you improve?" /></label> : <div className="pilot-demo-box"><strong>You can still apply</strong><span>We’ll introduce the complete booking experience during your guided setup.</span></div>}
        {status === 'success' && <p className="pilot-form-notice"><Check size={16} /> Application sent directly to BoholPlay. We’ll contact you soon.</p>}
        {status === 'error' && <p className="pilot-form-error" role="alert">{error}</p>}
        <button className="pilot-primary" type="submit" disabled={status === 'sending' || status === 'success'}>{status === 'sending' ? 'Sending…' : status === 'success' ? 'Application sent' : 'Submit application'} {status === 'idle' || status === 'error' ? <ArrowRight size={18} /> : null}</button>
      </form>
    </DialogContent>
  </Dialog>;
}
