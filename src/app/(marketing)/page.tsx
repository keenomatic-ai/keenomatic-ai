import Link from "next/link";
import { SignedIn, SignedOut } from "@/auth/client";

export default function HomePage() {
  return (
    <div className="flex min-h-screen flex-col bg-white">
      {/* Header */}
      <header className="border-b border-gray-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <Link href="/" className="text-xl font-bold text-gray-900">
            Keenomatic AI
          </Link>
          <nav className="flex items-center gap-4">
            <Link
              href="/pricing"
              className="text-sm text-gray-600 hover:text-gray-900"
            >
              Pricing
            </Link>
            <SignedOut>
              <Link
                href="/sign-in"
                className="text-sm text-gray-600 hover:text-gray-900"
              >
                Sign In
              </Link>
              <Link
                href="/sign-up"
                className="rounded-md bg-gray-900 px-4 py-2 text-sm font-medium text-white hover:bg-gray-800"
              >
                Get Started
              </Link>
            </SignedOut>
            <SignedIn>
              <Link
                href="/dashboard"
                className="rounded-md bg-gray-900 px-4 py-2 text-sm font-medium text-white hover:bg-gray-800"
              >
                Dashboard
              </Link>
            </SignedIn>
          </nav>
        </div>
      </header>

      {/* Hero */}
      <main className="flex flex-1 flex-col">
        <section className="flex flex-1 flex-col items-center justify-center px-6 py-24 text-center">
          <span className="mb-4 inline-block rounded-full border border-gray-200 bg-gray-50 px-3 py-1 text-xs font-medium text-gray-600">
            AI-Powered Document Intelligence
          </span>
          <h1 className="max-w-3xl text-5xl font-bold tracking-tight text-gray-900 sm:text-6xl">
            Extract insights from your documents in seconds
          </h1>
          <p className="mt-6 max-w-xl text-lg leading-relaxed text-gray-500">
            Upload PDFs and let AI analyze, extract, and summarize the content
            that matters. Built for professionals who need answers fast.
          </p>
          <div className="mt-10 flex flex-col items-center gap-4 sm:flex-row">
            <SignedOut>
              <Link
                href="/sign-up"
                className="rounded-md bg-gray-900 px-8 py-3 text-sm font-medium text-white shadow-sm hover:bg-gray-800"
              >
                Get Started Free
              </Link>
              <Link
                href="/pricing"
                className="rounded-md border border-gray-300 px-8 py-3 text-sm font-medium text-gray-700 hover:bg-gray-50"
              >
                View Pricing
              </Link>
            </SignedOut>
            <SignedIn>
              <Link
                href="/dashboard"
                className="rounded-md bg-gray-900 px-8 py-3 text-sm font-medium text-white shadow-sm hover:bg-gray-800"
              >
                Go to Dashboard
              </Link>
            </SignedIn>
          </div>
        </section>

        {/* Features */}
        <section className="border-t border-gray-200 bg-gray-50 py-20">
          <div className="mx-auto max-w-6xl px-6">
            <div className="text-center">
              <h2 className="text-3xl font-bold text-gray-900">
                Everything you need to process documents
              </h2>
              <p className="mt-3 text-gray-500">
                Powerful AI tools, simple interface.
              </p>
            </div>

            <div className="mt-14 grid grid-cols-1 gap-8 sm:grid-cols-3">
              <FeatureBlock
                title="Document Extraction"
                description="Automatically pull key entities, sections, and structured data from any PDF."
                icon={
                  <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 14.25v-2.625a3.375 3.375 0 0 0-3.375-3.375h-1.5A1.125 1.125 0 0 1 13.5 7.125v-1.5a3.375 3.375 0 0 0-3.375-3.375H8.25m2.25 0H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 0 0-9-9Z" />
                  </svg>
                }
              />
              <FeatureBlock
                title="Deep Analysis"
                description="Get insights, risk flags, and action items powered by advanced AI models."
                icon={
                  <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" d="m21 21-5.197-5.197m0 0A7.5 7.5 0 1 0 5.196 5.196a7.5 7.5 0 0 0 10.607 10.607Z" />
                  </svg>
                }
              />
              <FeatureBlock
                title="Smart Summaries"
                description="Generate concise, plain-language summaries for quick decision-making."
                icon={
                  <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 6.75h16.5M3.75 12h16.5m-16.5 5.25H12" />
                  </svg>
                }
              />
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-gray-200 bg-white py-8 text-center text-sm text-gray-500">
        &copy; {new Date().getFullYear()} Keenomatic AI. All rights reserved.
      </footer>
    </div>
  );
}

function FeatureBlock({
  title,
  description,
  icon,
}: {
  title: string;
  description: string;
  icon: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-white text-gray-700 shadow-sm ring-1 ring-gray-200">
        {icon}
      </div>
      <h3 className="mt-4 text-base font-semibold text-gray-900">{title}</h3>
      <p className="mt-2 text-sm leading-relaxed text-gray-500">
        {description}
      </p>
    </div>
  );
}
