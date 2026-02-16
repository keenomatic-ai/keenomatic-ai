// =============================================================================
// Example Server Action — auth + entitlement guard
//
// Pattern:
//   1. Resolve auth context
//   2. Enforce authorization
//   3. Call service-layer function
//
// Server actions run server-side. All authorization checks happen here.
// =============================================================================

"use server";

import { requireAuth, requireEntitlement } from "@/auth";
import { EntitlementTier } from "@/generated/prisma/enums";
import * as documentService from "@/services/documents";

export async function createDocumentAction(title: string) {
  // 1. Auth — will throw if not authenticated
  const actor = await requireAuth();

  // 2. Authorization — require PRO tier
  await requireEntitlement(actor, { minTier: EntitlementTier.PRO });

  // 3. Service call — tenant scoping enforced inside
  return documentService.createDocument(actor, { title });
}

export async function deleteDocumentAction(documentId: string) {
  const actor = await requireAuth();

  // Service enforces scope — only documents in actor's scope can be deleted
  const deleted = await documentService.deleteDocument(actor, documentId);

  if (!deleted) {
    throw new Error("Document not found or access denied");
  }

  return { success: true };
}
