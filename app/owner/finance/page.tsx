import { requireOwner } from '@/app/owner-auth';
import { listBookings } from '@/lib/bookings';
import { FinanceDashboard } from '@/components/finance-dashboard';

export const dynamic='force-dynamic';
export default async function FinancePage(){await requireOwner();return <FinanceDashboard bookings={await listBookings() as never[]}/>;}
