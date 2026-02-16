import Link from "next/link";
import { requireAuth } from "@/auth";
import { getDisplayEntitlement } from "@/features/billing/lib/entitlements";
import { EntitlementTier } from "@/generated/prisma/enums";
import { CheckoutSuccessBanner } from "@/features/billing/components/checkout-success-banner";

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ checkout?: string }>;
}) {
  const actor = await requireAuth();
  const entitlement = await getDisplayEntitlement(actor);
  const params = await searchParams;
  const justSubscribed = params.checkout === "success";
  const isFree = entitlement.tier === EntitlementTier.FREE;

  return (
    <div className="space-y-8">
      {justSubscribed && <CheckoutSuccessBanner tier={entitlement.tier} />}

      <div>
        <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>
        <p className="mt-1 text-gray-500">
          Welcome to Keenomatic AI. Here&apos;s an overview of your account.
        </p>
      </div>

      {/* Plan overview */}
      <div className="rounded-lg border border-gray-200 bg-white p-6 shadow-sm">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold text-gray-900">Your Plan</h2>
            <p className="mt-1 text-sm text-gray-500">
              {isFree
                ? "You're on the Free plan. Upgrade to unlock more features."
                : `You're on the ${entitlement.tierName} plan.`}
            </p>
          </div>
          <div className="flex items-center gap-3">
            <span
              className={`inline-flex items-center rounded-full px-3 py-1 text-sm font-medium ${
                isFree
                  ? "bg-gray-100 text-gray-700"
                  : "bg-blue-50 text-blue-700"
              }`}
            >
              {entitlement.tierName}
            </span>
            {isFree && (
              <Link
                href="/pricing"
                className="rounded-md bg-gray-900 px-4 py-2 text-sm font-medium text-white hover:bg-gray-800"
              >
                Upgrade
              </Link>
            )}
          </div>
        </div>

        <dl className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-lg bg-gray-50 p-4">
            <dt className="text-sm font-medium text-gray-500">PDFs / Month</dt>
            <dd className="mt-1 text-2xl font-bold text-gray-900">
              {entitlement.pdfsPerMonth === -1
                ? "Unlimited"
                : entitlement.pdfsPerMonth}
            </dd>
          </div>
          <div className="rounded-lg bg-gray-50 p-4">
            <dt className="text-sm font-medium text-gray-500">Pages / PDF</dt>
            <dd className="mt-1 text-2xl font-bold text-gray-900">
              {entitlement.maxPagesPerPdf === -1
                ? "Unlimited"
                : entitlement.maxPagesPerPdf}
            </dd>
          </div>
          <div className="rounded-lg bg-gray-50 p-4">
            <dt className="text-sm font-medium text-gray-500">Status</dt>
            <dd className="mt-1 text-2xl font-bold text-gray-900">
              {entitlement.isActive ? "Active" : "Inactive"}
            </dd>
          </div>
        </dl>
      </div>

      {/* Quick links */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <QuickLink
          href="/documents"
          title="Documents"
          description="Upload and process your documents"
          icon={
            <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 14.25v-2.625a3.375 3.375 0 0 0-3.375-3.375h-1.5A1.125 1.125 0 0 1 13.5 7.125v-1.5a3.375 3.375 0 0 0-3.375-3.375H8.25m2.25 0H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 0 0-9-9Z" />
            </svg>
          }
        />
        <QuickLink
          href="/tools"
          title="Tools"
          description="AI-powered analysis and extraction"
          icon={
            <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" d="M11.42 15.17 17.25 21A2.652 2.652 0 0 0 21 17.25l-5.877-5.877M11.42 15.17l2.496-3.03c.317-.384.74-.626 1.208-.766M11.42 15.17l-4.655 5.653a2.548 2.548 0 1 1-3.586-3.586l6.837-5.63m5.108-.233c.55-.164 1.163-.188 1.743-.14a4.5 4.5 0 0 0 4.486-6.336l-3.276 3.277a3.004 3.004 0 0 1-2.25-2.25l3.276-3.276a4.5 4.5 0 0 0-6.336 4.486c.091 1.076-.071 2.264-.904 2.95l-.102.085m-1.745 1.437L5.909 7.5H4.5L2.25 3.75l1.5-1.5L7.5 4.5v1.409l4.26 4.26m-1.745 1.437 1.745-1.437m6.615 8.206L15.75 15.75M4.867 19.125h.008v.008h-.008v-.008Z" />
            </svg>
          }
        />
        <QuickLink
          href="/billing"
          title="Billing"
          description="Manage your subscription"
          icon={
            <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 8.25h19.5M2.25 9h19.5m-16.5 5.25h6m-6 2.25h3m-3.75 3h15a2.25 2.25 0 0 0 2.25-2.25V6.75A2.25 2.25 0 0 0 19.5 4.5h-15a2.25 2.25 0 0 0-2.25 2.25v10.5A2.25 2.25 0 0 0 4.5 19.5Z" />
            </svg>
          }
        />
      </div>

      {isFree && (
        <div className="rounded-lg border border-gray-200 bg-gradient-to-r from-gray-50 to-white p-8 text-center">
          <h3 className="text-lg font-semibold text-gray-900">
            Ready to unlock the full platform?
          </h3>
          <p className="mt-2 text-sm text-gray-500">
            Upgrade to Pro for advanced analysis, more PDFs, and larger document
            support.
          </p>
          <Link
            href="/pricing"
            className="mt-4 inline-block rounded-md bg-gray-900 px-6 py-2.5 text-sm font-medium text-white hover:bg-gray-800"
          >
            View Plans
          </Link>
        </div>
      )}
    </div>
  );
}

function QuickLink({
  href,
  title,
  description,
  icon,
}: {
  href: string;
  title: string;
  description: string;
  icon: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      className="group flex items-start gap-4 rounded-lg border border-gray-200 bg-white p-5 shadow-sm transition-shadow hover:shadow-md"
    >
      <div className="flex-shrink-0 text-gray-400 group-hover:text-gray-600">
        {icon}
      </div>
      <div>
        <h3 className="text-sm font-semibold text-gray-900 group-hover:text-gray-700">
          {title}
        </h3>
        <p className="mt-0.5 text-sm text-gray-500">{description}</p>
      </div>
    </Link>
  );
}
