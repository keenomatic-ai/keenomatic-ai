import { SignIn } from "@/auth/client";

export default function SignInPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-gray-50">
      <div className="mb-8 text-center">
        <h1 className="text-2xl font-bold text-gray-900">Welcome back</h1>
        <p className="mt-2 text-sm text-gray-500">
          Sign in with your email and password
        </p>
      </div>
      <SignIn
        forceRedirectUrl="/dashboard"
        appearance={{
          elements: {
            rootBox: "mx-auto w-full max-w-md",
            card: "shadow-lg rounded-lg",
            socialButtons: "hidden",
            dividerRow: "hidden",
            socialButtonsBlockButton: "hidden",
            socialButtonsIconButton: "hidden",
            socialButtonsProviderIcon: "hidden",
          },
        }}
      />
    </div>
  );
}
