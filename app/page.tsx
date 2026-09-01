import { BookingExperience } from '@/components/booking-experience';
import { getChatGPTUser } from '@/app/chatgpt-auth';

export const dynamic = 'force-dynamic';
export default async function Home() {
  const user = await getChatGPTUser();
  return <BookingExperience signedIn={Boolean(user)} userEmail={user?.email ?? null} />;
}
