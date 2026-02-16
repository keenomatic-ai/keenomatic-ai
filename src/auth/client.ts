// =============================================================================
// Client-side auth helpers — provider-agnostic wrappers
//
// These wrap the current provider's client SDK so no component outside
// /src/auth imports provider-specific packages.
//
// When swapping providers, update this file's implementation.
// =============================================================================

"use client";

export {
  useAuth as useClerkAuthInternal,
  UserButton,
  SignedIn,
  SignedOut,
  SignIn,
  SignUp,
} from "@clerk/nextjs";

import { useAuth as useClerkAuth } from "@clerk/nextjs";

/**
 * Returns whether the current user is signed in.
 * Client component only.
 */
export function useIsSignedIn(): boolean {
  const { isSignedIn } = useClerkAuth();
  return isSignedIn ?? false;
}
