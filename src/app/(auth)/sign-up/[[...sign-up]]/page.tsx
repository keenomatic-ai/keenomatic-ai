import { SignUp } from "@/auth/client";

export default function SignUpPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-gray-50">
      <div className="mb-8 text-center">
        <h1 className="text-2xl font-bold text-gray-900">Create your account</h1>
        <p className="mt-2 text-sm text-gray-500">
          Sign up to get started with Keenomatic AI
        </p>
      </div>
      <SignUp
        forceRedirectUrl="/pricing"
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
