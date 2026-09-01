import { requireOwner } from '@/app/owner-auth';
import { TournamentManager } from '@/components/tournament-manager';
export const dynamic='force-dynamic';
export default async function TournamentPage(){await requireOwner();return <TournamentManager/>}
