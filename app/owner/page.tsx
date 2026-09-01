import { requireChatGPTUser } from '@/app/chatgpt-auth';
import { OwnerDashboard } from '@/components/owner-dashboard';

export const dynamic='force-dynamic';
export default async function OwnerPage(){const user=await requireChatGPTUser('/owner');if(user.email!=='seedy@sites.test')return <main className="confirmation-shell"><section className="confirmation-card"><p className="eyebrow">Controlled onboarding</p><h1>Venue access is not assigned yet</h1><p className="lede">Joma must approve and connect this signed-in account to a venue before its dashboard becomes available.</p><a href="/" className="wordmark">Bohol<span>Play</span></a></section></main>;return <OwnerDashboard userEmail={user.email}/>;}
