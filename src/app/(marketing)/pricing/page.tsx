import { getPricingPlans } from "@/features/billing/lib/plans";
import { PricingCard } from "@/features/billing/components/pricing-card";
import Link from "next/link";
import { SignedIn, SignedOut } from "@/auth/client";

export default function PricingPage() {
  const plans = getPricingPlans();

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="border-b border-gray-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <Link href="/" className="text-xl font-bold text-gray-900">
            Keenomatic AI
          </Link>
          <nav className="flex items-center gap-4">
            <SignedOut>
              <Link
                href="/sign-in"
                className="text-sm text-gray-600 hover:text-gray-900"
              >
                Sign In
              </Link>
            </SignedOut>
            <SignedIn>
              <Link
                href="/dashboard"
                className="text-sm text-gray-600 hover:text-gray-900"
              >
                Dashboard
              </Link>
            </SignedIn>
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-16">
        <div className="text-center">
          <h1 className="text-4xl font-bold text-gray-900">
            Choose your plan
          </h1>
          <p className="mt-4 text-lg text-gray-500">
            Start free, upgrade when you&apos;re ready. Cancel anytime.
          </p>
        </div>

        <div className="mt-12 mx-auto grid max-w-3xl grid-cols-1 gap-8 md:grid-cols-2">
          {plans.map((plan) => (
            <PricingCard key={plan.key} plan={plan} />
          ))}
        </div>

        <SignedIn>
          <div className="mt-8 text-center">
            <Link
              href="/dashboard"
              className="text-sm text-gray-500 hover:text-gray-700"
            >
              Skip for now — continue with Free
            </Link>
          </div>
        </SignedIn>
      </main>
    </div>
  );
}
