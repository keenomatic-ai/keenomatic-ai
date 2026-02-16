import Link from "next/link";
import { UserButton } from "@/auth/client";
import { requireAuth } from "@/auth";
import { getDisplayEntitlement } from "@/features/billing/lib/entitlements";
import { SubscriptionBadge } from "@/features/billing/components/subscription-badge";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const actor = await requireAuth();
  const entitlement = await getDisplayEntitlement(actor);

  return (
    <div className="flex min-h-screen flex-col bg-gray-50">
      <header className="border-b border-gray-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-3">
          <div className="flex items-center gap-6">
            <Link href="/dashboard" className="text-lg font-bold text-gray-900">
              Keenomatic AI
            </Link>
            <nav className="flex items-center gap-4 text-sm">
              <Link href="/dashboard" className="text-gray-600 hover:text-gray-900">
                Dashboard
              </Link>
              <Link href="/documents" className="text-gray-600 hover:text-gray-900">
                Documents
              </Link>
              <Link href="/tools" className="text-gray-600 hover:text-gray-900">
                Tools
              </Link>
              <Link href="/billing" className="text-gray-600 hover:text-gray-900">
                Billing
              </Link>
            </nav>
          </div>
          <div className="flex items-center gap-4">
            <SubscriptionBadge tier={entitlement.tier} />
            <UserButton afterSignOutUrl="/" />
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-6 py-8">
        {children}
      </main>
    </div>
  );
}
