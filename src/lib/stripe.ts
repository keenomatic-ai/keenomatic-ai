import Stripe from "stripe";

let _client: Stripe | null = null;

function getStripeClient(): Stripe {
  if (_client) return _client;

  if (!process.env.STRIPE_SECRET_KEY) {
    throw new Error("STRIPE_SECRET_KEY is not set");
  }

  _client = new Stripe(process.env.STRIPE_SECRET_KEY, { typescript: true });
  return _client;
}

/** Lazy singleton — only created on first access so builds don't fail when env is missing. */
export const stripe = new Proxy({} as Stripe, {
  get(_target, prop, receiver) {
    const client = getStripeClient();
    const value = Reflect.get(client, prop, receiver);
    return typeof value === "function" ? value.bind(client) : value;
  },
});
