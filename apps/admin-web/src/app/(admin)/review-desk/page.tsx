'use client';
import Link from 'next/link';
import { useVtNamespace } from '@vt/i18n/react';
import { indianLocales } from '@vt/i18n';
import { PageHeading, Panel } from '@/components/platform-shell';
export default function ReviewDesk() {
  const { t, language } = useVtNamespace('vtAdminQueues');
  return (
    <div lang={indianLocales[language]}>
      <PageHeading
        eyebrow={t('independent')}
        title={t('desk')}
        description={t('deskHelp')}
      />
      <p
        role="note"
        className="mb-6 rounded-2xl border border-slate-200 bg-white p-4 text-sm leading-relaxed text-slate-600"
      >
        {t('deskCounts')}
      </p>
      <section aria-labelledby="entity-review-title">
        <Panel className="border-emerald-200">
          <p className="text-forest text-sm font-semibold">
            {t('deskPrimary')}
          </p>
          <h2 id="entity-review-title" className="mt-2 text-xl font-bold">
            {t('driverVehicle')}
          </h2>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-slate-600">
            {t('entityPurpose')}
          </p>
          <ol className="mt-5 grid gap-3 text-sm sm:grid-cols-2">
            <li className="rounded-xl bg-slate-50 p-4">{t('entityFirst')}</li>
            <li className="rounded-xl bg-slate-50 p-4">{t('entityFinal')}</li>
          </ol>
          <p className="mt-4 text-sm text-slate-600">{t('entityBoundary')}</p>
          <Link
            className="bg-forest mt-5 inline-flex min-h-12 items-center rounded-xl px-5 py-3 font-semibold text-white focus-visible:outline-offset-4"
            href="/verifications"
          >
            {t('openEntity')}
          </Link>
        </Panel>
      </section>
      <section aria-labelledby="other-review-title" className="mt-8">
        <h2 id="other-review-title" className="mb-4 text-xl font-bold">
          {t('otherReviews')}
        </h2>
        <div className="grid gap-4 md:grid-cols-2">
          <Panel>
            <h3 className="text-lg font-bold">{t('ewayPurpose')}</h3>
            <p className="mt-3 text-sm leading-relaxed text-slate-600">
              {t('descriptions.eway')}
            </p>
            <p className="mt-3 text-sm text-slate-600">{t('ewayBoundary')}</p>
            <Link
              className="text-forest mt-4 inline-flex min-h-11 items-center rounded-lg py-2 font-semibold underline underline-offset-4"
              href="/review-desk/eway"
            >
              {t('titles.eway')}
            </Link>
          </Panel>
          <Panel>
            <h3 className="text-lg font-bold">{t('ratingPurpose')}</h3>
            <p className="mt-3 text-sm leading-relaxed text-slate-600">
              {t('descriptions.ratings')}
            </p>
            <p className="mt-3 text-sm text-slate-600">{t('ratingBoundary')}</p>
            <Link
              className="text-forest mt-4 inline-flex min-h-11 items-center rounded-lg py-2 font-semibold underline underline-offset-4"
              href="/review-desk/ratings"
            >
              {t('titles.ratings')}
            </Link>
          </Panel>
        </div>
      </section>
      <details className="mt-6 rounded-2xl border border-slate-200 bg-white p-5">
        <summary className="cursor-pointer font-semibold">
          {t('reviewGuidance')}
        </summary>
        <ul className="mt-4 list-disc space-y-3 pl-5 text-sm leading-relaxed text-slate-600">
          <li>{t('independenceHelp')}</li>
          <li>{t('returnHelp')}</li>
          <li>{t('decisionHelp')}</li>
        </ul>
      </details>
    </div>
  );
}
