import { requireOwner } from '@/app/owner-auth';
import { OwnerDashboard } from '@/components/owner-dashboard';

export const dynamic = 'force-dynamic';
export default async function OwnerSettingsPage() {
  const owner = await requireOwner();
  return <OwnerDashboard userEmail={owner.username} page="settings" />;
}
