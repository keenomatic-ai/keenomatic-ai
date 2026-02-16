// =============================================================================
// Document Service — tenant-scoped data access
//
// Every function takes (actor: AuthContext) and derives scope from it.
// No function accepts a raw userId/orgId without verifying actor rights.
//
// Scope derivation:
//   - If actor.orgId is set → scope is ORG, scope_id = actor.orgId
//   - Otherwise → scope is USER, scope_id = actor.internalUserId
//
// This ensures all document access is strictly bounded by the actor's
// identity and org membership.
// =============================================================================

import { db } from "@/lib/db";
import { notFound } from "@/lib/errors";
import { DocumentStatus, UsageMetric } from "@/generated/prisma/enums";
import type { AuthContext } from "@/auth/adapter";
import { actorScope } from "@/auth/scope";
import { requireProcessingAllowance } from "@/services/entitlements";
import { logAuditEvent } from "@/services/audit";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface CreateDocumentInput {
  title: string;
}

export interface DocumentDTO {
  id: string;
  title: string | null;
  status: DocumentStatus;
  createdByUserId: string;
  createdAt: Date;
}

// ---------------------------------------------------------------------------
// CRUD
// ---------------------------------------------------------------------------

/**
 * Create a document within the actor's current scope.
 *
 * Checks processing allowance (PDF count limit) before creation.
 * Page count is unknown at creation time — estimated as 1.
 * The actual page count is set later when processing completes.
 */
export async function createDocument(
  actor: AuthContext,
  input: CreateDocumentInput
): Promise<DocumentDTO> {
  const scope = actorScope(actor);

  // Enforce limits before creating (1 PDF, pages unknown yet → estimate 1)
  await requireProcessingAllowance(scope, { pdfs: 1, pages: 1 });

  const doc = await db.document.create({
    data: {
      scopeType: scope.scopeType,
      scopeId: scope.scopeId,
      createdByUserId: actor.internalUserId,
      title: input.title,
      status: DocumentStatus.PENDING,
    },
  });

  await logAuditEvent(actor, "document.created", {
    documentId: doc.id,
    scopeType: scope.scopeType,
    scopeId: scope.scopeId,
  });

  return toDTO(doc);
}

/**
 * Mark a document as processing. Call before starting the parse pipeline.
 */
export async function startProcessing(
  actor: AuthContext,
  documentId: string
): Promise<DocumentDTO | null> {
  const { scopeType, scopeId } = actorScope(actor);

  const doc = await db.document.findFirst({
    where: { id: documentId, scopeType, scopeId },
  });
  if (!doc) return null;

  const updated = await db.document.update({
    where: { id: doc.id },
    data: { status: DocumentStatus.PROCESSING },
  });

  await logAuditEvent(actor, "processing.started", {
    documentId: doc.id,
  });

  return toDTO(updated);
}

/**
 * Mark a document as completed and record its page count.
 *
 * Does NOT record usage — call recordDocumentUsage separately after this
 * succeeds (or combine in a transaction if you prefer).
 */
export async function completeProcessing(
  actor: AuthContext,
  documentId: string,
  pageCount: number
): Promise<DocumentDTO | null> {
  const { scopeType, scopeId } = actorScope(actor);

  const doc = await db.document.findFirst({
    where: { id: documentId, scopeType, scopeId },
  });
  if (!doc) return null;

  const updated = await db.document.update({
    where: { id: doc.id },
    data: {
      status: DocumentStatus.COMPLETED,
      pageCount,
    },
  });

  await logAuditEvent(actor, "processing.completed", {
    documentId: doc.id,
    pageCount,
  });

  return toDTO(updated);
}

/**
 * Idempotently record usage for a completed document.
 *
 * Uses a check-and-set on documents.usage_recorded_at:
 *   - If null → record usage rows and stamp the field (transactional)
 *   - If already set → no-op (prevents double-counting on retries)
 *
 * Returns true if usage was recorded, false if already recorded.
 */
export async function recordDocumentUsage(
  actor: AuthContext,
  documentId: string
): Promise<boolean> {
  const scope = actorScope(actor);

  return db.$transaction(async (tx) => {
    const doc = await tx.document.findFirst({
      where: {
        id: documentId,
        scopeType: scope.scopeType,
        scopeId: scope.scopeId,
      },
    });

    if (!doc) {
      throw notFound("Document not found in scope");
    }

    // Idempotency: already recorded
    if (doc.usageRecordedAt !== null) {
      return false;
    }

    const ref = { type: "document", id: doc.id };
    const pageCount = doc.pageCount ?? 1;

    // Record usage rows inside the transaction
    await tx.usageLedger.create({
      data: {
        scopeType: scope.scopeType,
        scopeId: scope.scopeId,
        metric: UsageMetric.PDFS_PROCESSED,
        amount: 1,
        refType: ref.type,
        refId: ref.id,
      },
    });

    if (pageCount > 0) {
      await tx.usageLedger.create({
        data: {
          scopeType: scope.scopeType,
          scopeId: scope.scopeId,
          metric: UsageMetric.PAGES_PROCESSED,
          amount: pageCount,
          refType: ref.type,
          refId: ref.id,
        },
      });
    }

    // Stamp to prevent re-recording
    await tx.document.update({
      where: { id: doc.id },
      data: { usageRecordedAt: new Date() },
    });

    return true;
  });
}

/**
 * List documents within the actor's current scope.
 */
export async function listDocuments(actor: AuthContext): Promise<DocumentDTO[]> {
  const { scopeType, scopeId } = actorScope(actor);

  const docs = await db.document.findMany({
    where: { scopeType, scopeId },
    orderBy: { createdAt: "desc" },
  });

  return docs.map(toDTO);
}

/**
 * Get a single document by ID, enforcing scope.
 * Returns null if not found or not in actor's scope.
 */
export async function getDocument(
  actor: AuthContext,
  documentId: string
): Promise<DocumentDTO | null> {
  const { scopeType, scopeId } = actorScope(actor);

  const doc = await db.document.findFirst({
    where: {
      id: documentId,
      scopeType,
      scopeId,
    },
  });

  return doc ? toDTO(doc) : null;
}

/**
 * Delete a document by ID, enforcing scope.
 * Returns true if deleted, false if not found/not authorized.
 */
export async function deleteDocument(
  actor: AuthContext,
  documentId: string
): Promise<boolean> {
  const { scopeType, scopeId } = actorScope(actor);

  const doc = await db.document.findFirst({
    where: {
      id: documentId,
      scopeType,
      scopeId,
    },
  });

  if (!doc) {
    return false;
  }

  await db.document.delete({ where: { id: doc.id } });

  await logAuditEvent(actor, "document.deleted", {
    documentId: doc.id,
    scopeType,
    scopeId,
  });

  return true;
}

// ---------------------------------------------------------------------------
// DTO mapping
// ---------------------------------------------------------------------------

function toDTO(doc: {
  id: string;
  title: string | null;
  status: DocumentStatus;
  createdByUserId: string;
  createdAt: Date;
}): DocumentDTO {
  return {
    id: doc.id,
    title: doc.title,
    status: doc.status,
    createdByUserId: doc.createdByUserId,
    createdAt: doc.createdAt,
  };
}
