import { Suspense } from 'react';
import { PortfolioDashboard } from '../components/portfolio/PortfolioDashboard';
import { HeadlineStripSkeleton } from '../components/portfolio/HeadlineStrip';

export default function DashboardPage() {
  return (
    <Suspense fallback={<HeadlineStripSkeleton />}>
      <PortfolioDashboard />
    </Suspense>
  );
}
