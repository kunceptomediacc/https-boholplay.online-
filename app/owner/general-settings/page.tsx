import { requireOwner } from '@/app/owner-auth';
import { GeneralSettings } from '@/components/general-settings';

export const dynamic = 'force-dynamic';
export default async function GeneralSettingsPage() {
  await requireOwner();
  return <GeneralSettings />;
}
