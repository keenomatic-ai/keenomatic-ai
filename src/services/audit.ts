// =============================================================================
// Audit Service — append-only event logging for security-sensitive actions
//
// Single entry point: logAuditEvent(). Fire-and-forget (never throws).
// All callers import from here — not from lib.
// =============================================================================

import { db } from "@/lib/db";
import { logger } from "@/lib/logger";
import type { AuthContext } from "@/auth/adapter";
import type { Scope } from "@/auth/scope";
import type { InputJsonValue } from "@/generated/prisma/internal/prismaNamespace";

export type AuditAction =
  | "auth.login"
  | "auth.identity_linked"
  | "auth.user_created"
  | "subscription.upsert"
  | "subscription.deleted"
  | "payment.failed"
  | "entitlement.changed"
  | "document.created"
  | "document.deleted"
  | "processing.started"
  | "processing.completed"
  | "original.deleted";

export interface AuditEvent {
  actorUserId: string;
  action: AuditAction;
  scope?: Scope;
  targetType?: string;
  targetId?: string;
  metadata?: Record<string, unknown>;
}

/**
 * Record a structured audit event. Fire-and-forget — never throws.
 *
 * Accepts either a full AuditEvent or a shorthand (actor, action, metadata).
 */
export async function logAuditEvent(event: AuditEvent): Promise<void>;
export async function logAuditEvent(
  actor: AuthContext | { internalUserId: string },
  action: AuditAction,
  metadata?: Record<string, unknown>
): Promise<void>;
export async function logAuditEvent(
  eventOrActor: AuditEvent | AuthContext | { internalUserId: string },
  action?: AuditAction,
  metadata?: Record<string, unknown>
): Promise<void> {
  try {
    let event: AuditEvent;

    if (action !== undefined) {
      // Shorthand: (actor, action, metadata)
      const actor = eventOrActor as { internalUserId: string };
      event = { actorUserId: actor.internalUserId, action, metadata };
    } else {
      // Full event object
      event = eventOrActor as AuditEvent;
    }

    await db.auditLog.create({
      data: {
        userId: event.actorUserId,
        action: event.action,
        metadata: ({
          ...(event.scope ?? {}),
          ...(event.targetType ? { targetType: event.targetType } : {}),
          ...(event.targetId ? { targetId: event.targetId } : {}),
          ...(event.metadata ?? {}),
        }) as InputJsonValue,
      },
    });
  } catch (err) {
    logger.error("Failed to write audit log", err);
  }
}
