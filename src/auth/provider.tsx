// =============================================================================
// Auth Provider — server component wrapper
//
// Wraps the root layout with the current auth provider's context.
// When swapping providers, update this file's implementation.
// =============================================================================

import { ClerkProvider } from "@clerk/nextjs";

export function AuthProvider({ children }: { children: React.ReactNode }) {
  return (
    <ClerkProvider
      appearance={{
        layout: {
          socialButtonsPlacement: "bottom",
          socialButtonsVariant: "iconButton",
        },
      }}
    >
      {children}
    </ClerkProvider>
  );
}
