import { getChatGPTUser } from '@/app/chatgpt-auth';
import { TournamentRegistration } from '@/components/tournament-registration';
export const dynamic='force-dynamic';
export default async function TournamentsPage(){const user=await getChatGPTUser();return <TournamentRegistration signedIn={Boolean(user)} userName={user?.fullName??user?.displayName??''}/>}
