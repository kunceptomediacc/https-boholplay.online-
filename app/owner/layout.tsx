import { OwnerTutorial } from '@/components/owner-tutorial';

export default function OwnerLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      {children}
      <OwnerTutorial />
    </>
  );
}
