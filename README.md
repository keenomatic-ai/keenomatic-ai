# Keenomatic AI

AI-powered document intelligence platform. This repo contains the infrastructure foundation: authentication (email + password), subscription billing, entitlement gating, and an AI processing backend — ready for a "upload PDF -> process -> results" pipeline.

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Framework | Next.js 16 (App Router, TypeScript) |
| Database | PostgreSQL via Prisma ORM 7 |
| Auth | Clerk (email + password only) |
| Billing | Stripe Billing + Checkout |
| AI | LangChain (provider-agnostic, defaulting to OpenAI) |
| Object Storage | Cloudflare R2 (placeholder) |
| Styling | Tailwind CSS 4 |
| Testing | Vitest |
| Hosting | Vercel-compatible |

## Getting Started

### Prerequisites

- Node.js 20+
- PostgreSQL (local or hosted)
- [Clerk account](https://clerk.com)
- [Stripe account](https://stripe.com) (test mode)
- [Stripe CLI](https://stripe.com/docs/stripe-cli)
- [OpenAI API key](https://platform.openai.com/api-keys) (or another LLM provider — see below)

### 1. Clone & Install

```bash
git clone <repo-url>
cd keenomatic-ai
npm install
```

### 2. Configure Environment

```bash
cp .env.example .env
```

### 3. Configure Clerk (email + password only)

In the [Clerk Dashboard](https://dashboard.clerk.com):

1. Go to **User & Authentication** -> **Email, Phone, Username**
2. Enable **Email address** as an identifier
3. Enable **Password** as an authentication strategy
4. **Disable all social connections** (Google, Apple, GitHub, etc.)

### 4. Set Up Stripe Products

In the [Stripe Dashboard](https://dashboard.stripe.com/test/products) (test mode):

1. **Pro** — $19/month, $190/year
2. **Enterprise** — $49/month, $490/year
3. Copy Price IDs into `.env`
4. Configure the [Customer Portal](https://dashboard.stripe.com/test/settings/billing/portal)

### 5. Database Setup

```bash
npm run db:generate
npm run db:push
npm run db:seed
```

### 6. Stripe Webhook Forwarding

```bash
stripe login
npm run stripe:listen    # copy whsec_... to STRIPE_WEBHOOK_SECRET in .env
```

### 7. Start Dev Server

```bash
npm run dev
```

## Project Structure

```
src/
├── app/
│   ├── layout.tsx                        # Root layout (ClerkProvider)
│   ├── (marketing)/
│   │   ├── page.tsx                      # Landing page (/)
│   │   └── pricing/page.tsx              # Public pricing (/pricing)
│   ├── (auth)/
│   │   ├── sign-in/[[...sign-in]]/       # Email + password sign-in
│   │   └── sign-up/[[...sign-up]]/       # Email + password sign-up
│   ├── (dashboard)/
│   │   ├── layout.tsx                    # Auth + entitlement layout
│   │   ├── documents/page.tsx            # Documents hub (/documents)
│   │   ├── tools/page.tsx                # AI tools catalog (/tools)
│   │   └── billing/page.tsx              # Subscription management (/billing)
│   └── api/stripe/
│       ├── checkout/                     # Create Checkout Session
│       ├── portal/                       # Create Customer Portal Session
│       └── webhook/                      # Webhook handler (idempotent)
├── features/
│   ├── billing/
│   │   ├── components/                   # PricingCard, PortalButton, SubscriptionBadge
│   │   └── lib/                          # plans.ts, entitlements.ts
│   ├── documents/
│   │   ├── components/                   # UploadPlaceholder (extend here)
│   │   ├── lib/                          # Document CRUD + processing
│   │   └── types.ts                      # DocumentRecord, UploadRequest, etc.
│   └── tools/
│       ├── components/                   # ToolCard (extend here)
│       ├── lib/                          # Tool registry + execution
│       └── types.ts                      # ToolDefinition, ToolExecutionResult
├── lib/                                  # Shared infrastructure only
│   ├── ai/                               # LangChain AI module
│   │   ├── index.ts                      #   Barrel export
│   │   ├── models.ts                     #   Model config — swap providers here
│   │   ├── schemas.ts                    #   Zod output schemas (provider-agnostic)
│   │   └── pipeline.ts                   #   extract, analyze, summarize, processDocument
│   ├── auth.ts                           # requireAuth() helper
│   ├── db.ts                             # Prisma client singleton
│   ├── rate-limit.ts                     # In-memory rate limiter
│   ├── storage.ts                        # R2 placeholder
│   ├── stripe.ts                         # Stripe client
│   └── validations.ts                    # Zod schemas for API inputs
└── middleware.ts                         # Clerk auth middleware
```

### Architecture Rules

| Rule | Why |
|------|-----|
| `features/*` owns domain components + logic | Colocation: billing code lives together, document code lives together |
| `lib/` is shared infrastructure only | If it's domain-specific, it belongs in `features/` |
| Route groups `(marketing)`, `(auth)`, `(dashboard)` | Logical grouping without changing URL paths |
| Import from `@/features/billing/...` not `@/lib/plans` | Each feature is self-contained and discoverable |

## AI Backend — LangChain

The AI layer lives in `src/lib/ai/` and is split into three concerns:

| File | Responsibility | When to edit |
|------|---------------|-------------|
| `models.ts` | Model instantiation + provider config | Swapping LLM providers |
| `schemas.ts` | Zod schemas for structured output | Changing what the AI produces |
| `pipeline.ts` | Processing logic (extract, analyze, summarize) | Changing how documents are processed |

### Swapping LLM providers

All models are instantiated in `models.ts`. The pipeline and schemas never import a provider directly. To swap:

**OpenAI -> Anthropic:**

```bash
npm install @langchain/anthropic
```

```typescript
// src/lib/ai/models.ts
import { ChatAnthropic } from "@langchain/anthropic";

function createModel(modelName: string, temperature: number = 0) {
  return new ChatAnthropic({ model: modelName, temperature });
}

export const models = {
  extraction: createModel("claude-sonnet-4-20250514", 0),
  analysis:   createModel("claude-sonnet-4-20250514", 0),
  summary:    createModel("claude-sonnet-4-20250514", 0.3),
};
```

**OpenAI -> Google Gemini:**

```bash
npm install @langchain/google-genai
```

```typescript
// src/lib/ai/models.ts
import { ChatGoogleGenerativeAI } from "@langchain/google-genai";

function createModel(modelName: string, temperature: number = 0) {
  return new ChatGoogleGenerativeAI({ model: modelName, temperature });
}

export const models = {
  extraction: createModel("gemini-2.0-flash", 0),
  analysis:   createModel("gemini-2.5-pro-preview-06-05", 0),
  summary:    createModel("gemini-2.0-flash", 0.3),
};
```

**Mix and match:** You can use different providers per role — e.g. OpenAI for extraction, Anthropic for analysis.

### Pipeline functions

- `extractDocument(text)` — structured extraction (title, entities, sections, metadata)
- `analyzeDocument(extraction)` — insights, risk flags, action items
- `summarizeDocument(text)` — plain-language summary
- `processDocument(rawText)` — full pipeline: extract -> (analyze + summarize in parallel)

## Scripts

| Command | Description |
|---------|------------|
| `npm run dev` | Start development server |
| `npm run build` | Build for production |
| `npm run test` | Run tests |
| `npm run test:watch` | Run tests in watch mode |
| `npm run db:generate` | Generate Prisma client |
| `npm run db:migrate` | Run database migrations |
| `npm run db:push` | Push schema to DB (dev) |
| `npm run db:seed` | Run seed/validation script |
| `npm run db:studio` | Open Prisma Studio |
| `npm run stripe:listen` | Forward Stripe webhooks locally |

## Verification Checklist

- [ ] Auth: sign up with email/password -> sign in -> dashboard -> sign out
- [ ] No social login buttons on sign-in/sign-up
- [ ] Protected routes: `/documents`, `/tools`, `/billing` redirect when not authenticated
- [ ] Dashboard nav: Documents / Tools / Billing
- [ ] Pricing page shows Free / Pro / Enterprise
- [ ] Checkout: Subscribe -> Stripe Checkout -> webhook updates DB
- [ ] Entitlement gating: Free = upgrade prompt, Paid = upload placeholder
- [ ] Tools page: shows tools catalog with plan gating
- [ ] Customer portal: "Manage Subscription" opens Stripe portal
- [ ] Cancellation: webhook downgrades entitlement to FREE
- [ ] Idempotency: replaying a webhook doesn't create duplicates
