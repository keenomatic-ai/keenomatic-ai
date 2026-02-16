import { requireAuth, hasMinimumTier } from "@/auth";
import { getDisplayEntitlement } from "@/features/billing/lib/entitlements";
import { EntitlementTier } from "@/generated/prisma/enums";
import { UploadPlaceholder } from "@/features/documents/components/upload-placeholder";

export default async function DocumentsPage() {
  const actor = await requireAuth();
  const entitlement = await getDisplayEntitlement(actor);
  const isPaid = hasMinimumTier(entitlement.tier, EntitlementTier.PRO);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Documents</h1>
        <p className="mt-1 text-gray-500">
          Upload and process your documents with AI.
        </p>
      </div>

      <div className="rounded-lg border border-gray-200 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-semibold text-gray-900">Your Limits</h2>
        <dl className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <dt className="text-sm text-gray-500">PDFs / Month</dt>
            <dd className="text-2xl font-bold text-gray-900">
              {entitlement.pdfsPerMonth === -1
                ? "Unlimited"
                : entitlement.pdfsPerMonth}
            </dd>
          </div>
          <div>
            <dt className="text-sm text-gray-500">Pages / PDF</dt>
            <dd className="text-2xl font-bold text-gray-900">
              {entitlement.maxPagesPerPdf === -1
                ? "Unlimited"
                : entitlement.maxPagesPerPdf}
            </dd>
          </div>
          <div>
            <dt className="text-sm text-gray-500">Plan</dt>
            <dd className="text-2xl font-bold text-gray-900">
              {entitlement.tierName}
            </dd>
          </div>
        </dl>
      </div>

      <div className="rounded-lg border border-gray-200 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-semibold text-gray-900">
          Upload Document
        </h2>
        <div className="mt-4">
          <UploadPlaceholder
            isPaid={isPaid}
            uploadsPerMonth={entitlement.pdfsPerMonth}
          />
        </div>
      </div>
    </div>
  );
}
