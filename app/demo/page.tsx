import { BookingExperience } from '@/components/booking-experience';
import { getChatGPTUser } from '@/app/chatgpt-auth';
import { getCourtOverview } from '@/lib/bookings';

export const dynamic = 'force-dynamic';

export default async function CustomerDemoPage() {
  const user = await getChatGPTUser();
  const today = new Date(Date.now() + 8 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const courts = await getCourtOverview(today);
  return <BookingExperience signedIn={Boolean(user)} userEmail={user?.email ?? null} courts={courts} />;
}
