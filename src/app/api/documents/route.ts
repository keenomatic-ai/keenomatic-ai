import { NextRequest, NextResponse } from "next/server";
import { requireAuth, requireEntitlement } from "@/auth";
import { toErrorResponse } from "@/lib/errors";
import { createDocumentSchema } from "@/lib/validate";
import { EntitlementTier } from "@/generated/prisma/enums";
import * as documentService from "@/services/documents";

export async function POST(req: NextRequest) {
  try {
    const actor = await requireAuth();
    await requireEntitlement(actor, { minTier: EntitlementTier.PRO });

    const body = await req.json();
    const parsed = createDocumentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: { code: "BAD_REQUEST", message: "Invalid input", details: parsed.error.flatten() } },
        { status: 400 }
      );
    }

    const doc = await documentService.createDocument(actor, parsed.data);
    return NextResponse.json(doc, { status: 201 });
  } catch (err) {
    return toErrorResponse(err);
  }
}

export async function GET() {
  try {
    const actor = await requireAuth();
    const docs = await documentService.listDocuments(actor);
    return NextResponse.json(docs);
  } catch (err) {
    return toErrorResponse(err);
  }
}
