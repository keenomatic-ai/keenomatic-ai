import { requireAuth, hasMinimumTier } from "@/auth";
import { getDisplayEntitlement } from "@/features/billing/lib/entitlements";
import { EntitlementTier } from "@/generated/prisma/enums";
import { getToolsByCategory } from "@/features/tools/lib/registry";
import { ToolCard } from "@/features/tools/components/tool-card";

export default async function ToolsPage() {
  const actor = await requireAuth();
  const entitlement = await getDisplayEntitlement(actor);
  const categories = getToolsByCategory();

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Tools</h1>
        <p className="mt-1 text-gray-500">
          AI-powered tools to analyze and process your documents.
        </p>
      </div>

      {Object.entries(categories).map(([category, tools]) => (
        <div key={category}>
          <h2 className="mb-4 text-lg font-semibold text-gray-900">
            {category}
          </h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {tools.map((tool) => (
              <ToolCard
                key={tool.slug}
                tool={tool}
                isAvailable={hasMinimumTier(
                  entitlement.tier,
                  tool.requiredPlan as EntitlementTier
                )}
              />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
