import Link from 'next/link';
import { PageHeading, Panel } from '@/components/platform-shell';
export default function ReviewDesk() {
  return (
    <>
      <PageHeading
        eyebrow="Independent review"
        title="Review Desk"
        description="Driver and vehicle documents and final approval share one workspace. Party e-way evidence and ratings remain separate workflows."
      />
      <div className="grid gap-4 sm:grid-cols-2">
        {[
          ['/verifications', 'Driver KYC and vehicle reviews'],
          ['/review-desk/eway', 'Party e-way review'],
          ['/review-desk/ratings', 'Rating moderation'],
        ].map(([href, label]) => (
          <Panel key={href}>
            <Link className="font-semibold underline" href={href}>
              {label}
            </Link>
          </Panel>
        ))}
      </div>
    </>
  );
}
