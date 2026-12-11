/**
 * Minimal Stripe REST client via `fetch`. No `stripe-node` dependency: this
 * codebase already talks to Resend and Meta's Graph API over raw `fetch`
 * (see `resendPost` / `forwardToMeta` in index.ts), so this follows the same
 * convention rather than adding an SDK.
 */

import type { StripeSession } from './tickets';

const STRIPE_API = 'https://api.stripe.com/v1';

export async function findPriceByLookupKey(secretKey: string, lookupKey: string): Promise<{ id: string; unitAmount: number } | null> {
	const query = new URLSearchParams();
	query.append('lookup_keys[]', lookupKey);
	query.set('active', 'true');

	const response = await fetch(`${STRIPE_API}/prices?${query.toString()}`, {
		headers: { Authorization: `Bearer ${secretKey}` },
	});
	if (!response.ok) return null;

	const payload = (await response.json().catch(() => null)) as
		| { data?: Array<{ id: string; unit_amount?: number | null }> }
		| null;
	const price = payload?.data?.[0];
	return price ? { id: price.id, unitAmount: price.unit_amount ?? 0 } : null;
}

export interface CreateCheckoutSessionParams {
	priceId: string;
	allowPromotionCodes: boolean;
	// A specific promotion code id. Stripe forbids sending it together with
	// allow_promotion_codes, so when this is set the checkout page shows no code box.
	promotionCodeId?: string;
	successUrl: string;
	cancelUrl: string;
	metadata: Record<string, string>;
}

export async function createCheckoutSession(
	secretKey: string,
	params: CreateCheckoutSessionParams,
): Promise<{ url: string } | { error: string }> {
	const body = new URLSearchParams();
	// Every drop-in kind (class/jam/combo) is a one-time payment -- memberships
	// (which would have needed 'subscription' mode) are deferred, see
	// docs/plans/pricing-events-config.md in the site repo.
	body.set('mode', 'payment');
	body.set('line_items[0][price]', params.priceId);
	body.set('line_items[0][quantity]', '1');
	body.set('phone_number_collection[enabled]', 'true');
	body.set('success_url', params.successUrl);
	body.set('cancel_url', params.cancelUrl);
	// Only included when true: omitting it entirely when false avoids any
	// ambiguity about how Stripe treats an explicit `false`.
	if (params.promotionCodeId) {
		body.set('discounts[0][promotion_code]', params.promotionCodeId);
	} else if (params.allowPromotionCodes) {
		body.set('allow_promotion_codes', 'true');
	}
	for (const [key, value] of Object.entries(params.metadata)) {
		body.set(`metadata[${key}]`, value);
	}

	const response = await fetch(`${STRIPE_API}/checkout/sessions`, {
		method: 'POST',
		headers: {
			Authorization: `Bearer ${secretKey}`,
			'Content-Type': 'application/x-www-form-urlencoded',
		},
		body: body.toString(),
	});

	const payload = (await response.json().catch(() => null)) as
		| { url?: string; error?: { message?: string } }
		| null;

	if (!response.ok) {
		return { error: payload?.error?.message ?? `Stripe error ${response.status}` };
	}
	if (!payload?.url) {
		return { error: 'Stripe did not return a checkout URL' };
	}
	return { url: payload.url };
}

// Unambiguous uppercase alphanumerics are not needed here: the code is pasted from an
// email, so the full A-Z0-9 set is fine. Rejection sampling keeps the draw uniform.
const CODE_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';

export function randomCodeSuffix(length = 6): string {
	let out = '';
	while (out.length < length) {
		const bytes = crypto.getRandomValues(new Uint8Array(length * 2));
		for (const byte of bytes) {
			if (byte < 252 && out.length < length) out += CODE_CHARS[byte % 36];
		}
	}
	return out;
}

// Pinned because Stripe moved the coupon reference on promotion code creation to
// `promotion[type]=coupon&promotion[coupon]=<id>` in this version; the body below is
// written for it and must not drift with the account's default version.
export const STRIPE_PROMO_VERSION = '2025-09-30.clover';
export const PROMO_TTL_SECONDS = 60 * 24 * 60 * 60;

export type PromoResult =
	| { ok: true; code: string }
	// definite: Stripe answered and refused, so the idempotency key is spent and the
	// next try needs a fresh key. Not definite (network error): retry the same key.
	| { ok: false; definite: boolean };

/**
 * Creates a single-use promotion code on an existing coupon. `max_redemptions=1`
 * makes the offer once per person; `expires_at` is 60 days out. The Idempotency-Key
 * lets a retry of the same attempt replay instead of minting a second code.
 */
export async function createSingleUseCode(
	secretKey: string,
	couponId: string,
	opts: { code: string; idempotencyKey: string; nowSeconds: number; ttlSeconds?: number },
): Promise<PromoResult> {
	const body = new URLSearchParams();
	body.set('promotion[type]', 'coupon');
	body.set('promotion[coupon]', couponId);
	body.set('code', opts.code);
	body.set('max_redemptions', '1');
	body.set('expires_at', String(opts.nowSeconds + (opts.ttlSeconds ?? PROMO_TTL_SECONDS)));
	try {
		const response = await fetch(`${STRIPE_API}/promotion_codes`, {
			method: 'POST',
			headers: {
				Authorization: `Bearer ${secretKey}`,
				'Content-Type': 'application/x-www-form-urlencoded',
				'Stripe-Version': STRIPE_PROMO_VERSION,
				'Idempotency-Key': opts.idempotencyKey,
			},
			body: body.toString(),
		});
		const payload = (await response.json().catch(() => null)) as
			| { code?: string; error?: { message?: string; type?: string } }
			| null;
		if (response.ok && payload?.code) return { ok: true, code: payload.code };
		console.error('[Promotion code failed]', response.status, payload?.error?.message ?? '');
		// A 409 or idempotency_error means another request with this key is in flight or
		// finished: the key is not spent, so this is not a definite failure.
		const conflict = response.status === 409 || payload?.error?.type === 'idempotency_error';
		return { ok: false, definite: !conflict };
	} catch (error) {
		console.error('[Promotion code error]', error);
		return { ok: false, definite: false };
	}
}

export type PromoStatus = 'usable' | 'unusable' | 'unknown';

/**
 * Read-only lookup of a promotion code we minted: is it still unused and unexpired?
 * 'unknown' means Stripe could not be asked, which the caller treats like unusable
 * (never re-send a code it cannot vouch for).
 */
export async function promoCodeStatus(secretKey: string, code: string, nowSeconds: number): Promise<PromoStatus> {
	try {
		const response = await fetch(`${STRIPE_API}/promotion_codes?${new URLSearchParams({ code, limit: '1' }).toString()}`, {
			headers: { Authorization: `Bearer ${secretKey}`, 'Stripe-Version': STRIPE_PROMO_VERSION },
		});
		if (!response.ok) return 'unknown';
		const payload = (await response.json().catch(() => null)) as
			| { data?: Array<{ active?: boolean; times_redeemed?: number; max_redemptions?: number | null; expires_at?: number | null }> }
			| null;
		const promo = payload?.data?.[0];
		if (!promo) return 'unknown';
		const redeemed = (promo.times_redeemed ?? 0) >= (promo.max_redemptions ?? 1);
		const expired = promo.expires_at != null && promo.expires_at <= nowSeconds;
		return promo.active && !redeemed && !expired ? 'usable' : 'unusable';
	} catch {
		return 'unknown';
	}
}

/**
 * Finds a promotion code a visitor arrived with, only if it can still be redeemed.
 * Returns its id, or null for unknown, inactive, used or expired (or Stripe unreachable),
 * so a bad code never blocks a purchase.
 */
export async function findUsablePromotionCode(secretKey: string, code: string, nowSeconds: number): Promise<string | null> {
	try {
		const query = new URLSearchParams({ code, active: 'true', limit: '1' });
		const response = await fetch(`${STRIPE_API}/promotion_codes?${query.toString()}`, {
			headers: { Authorization: `Bearer ${secretKey}`, 'Stripe-Version': STRIPE_PROMO_VERSION },
		});
		if (!response.ok) return null;
		const payload = (await response.json().catch(() => null)) as
			| { data?: Array<{ id: string; active?: boolean; times_redeemed?: number; max_redemptions?: number | null; expires_at?: number | null }> }
			| null;
		const promo = payload?.data?.[0];
		if (!promo || promo.active === false) return null;
		if (promo.max_redemptions != null && (promo.times_redeemed ?? 0) >= promo.max_redemptions) return null;
		if (promo.expires_at != null && promo.expires_at <= nowSeconds) return null;
		return promo.id;
	} catch {
		return null;
	}
}

export class StripeUnavailableError extends Error {}

/**
 * Reads a Checkout Session back from Stripe: the server-side proof that it was paid.
 * Returns null only when Stripe says the session does not exist (404); a transient Stripe
 * or network failure throws StripeUnavailableError so callers can answer 502, not 404.
 */
export async function fetchSession(secretKey: string, sessionId: string): Promise<StripeSession | null> {
	let response: Response;
	try {
		response = await fetch(`${STRIPE_API}/checkout/sessions/${encodeURIComponent(sessionId)}`, {
			headers: { Authorization: `Bearer ${secretKey}` },
		});
	} catch {
		throw new StripeUnavailableError('network error');
	}
	if (response.status === 404) return null;
	if (!response.ok) throw new StripeUnavailableError(`stripe ${response.status}`);
	try {
		return (await response.json()) as StripeSession;
	} catch {
		throw new StripeUnavailableError('bad stripe response');
	}
}

/** The checkout session id that paid a payment intent, or null (none, or any Stripe trouble). */
export async function findSessionIdByPaymentIntent(secretKey: string, paymentIntent: string): Promise<string | null> {
	try {
		const response = await fetch(`${STRIPE_API}/checkout/sessions?payment_intent=${encodeURIComponent(paymentIntent)}&limit=1`, {
			headers: { Authorization: `Bearer ${secretKey}` },
		});
		if (!response.ok) return null;
		const body = (await response.json()) as { data?: Array<{ id?: string }> };
		return body.data?.[0]?.id ?? null;
	} catch {
		return null;
	}
}

export interface CreateSubscriptionSessionParams {
	priceId: string;
	successUrl: string;
	cancelUrl: string;
	// An existing Stripe customer (reuse), or an address to prefill. Stripe takes only one.
	customer?: string;
	email?: string;
	metadata: Record<string, string>;
}

/** The Stripe customer for an address, if there is one. Null on none or on any Stripe trouble. */
export async function findCustomerByEmail(secretKey: string, email: string): Promise<string | null> {
	try {
		const response = await fetch(`${STRIPE_API}/customers?${new URLSearchParams({ email, limit: '1' }).toString()}`, {
			headers: { Authorization: `Bearer ${secretKey}` },
		});
		if (!response.ok) return null;
		const payload = (await response.json().catch(() => null)) as { data?: Array<{ id?: string }> } | null;
		return payload?.data?.[0]?.id ?? null;
	} catch {
		return null;
	}
}

/**
 * Checkout Session in subscription mode for a membership. No promotion codes: memberships
 * are not discountable (Max, 2026-10-01). The metadata is copied onto the subscription
 * too, so invoice and subscription events can tell our members from the account's other
 * products.
 */
export async function createSubscriptionSession(secretKey: string, params: CreateSubscriptionSessionParams): Promise<{ url: string } | { error: string }> {
	const body = new URLSearchParams();
	body.set('mode', 'subscription');
	body.set('line_items[0][price]', params.priceId);
	body.set('line_items[0][quantity]', '1');
	body.set('phone_number_collection[enabled]', 'true');
	body.set('success_url', params.successUrl);
	body.set('cancel_url', params.cancelUrl);
	if (params.customer) body.set('customer', params.customer);
	else if (params.email) body.set('customer_email', params.email);
	for (const [key, value] of Object.entries(params.metadata)) {
		body.set(`metadata[${key}]`, value);
		if (key === 'product' || key === 'plan') body.set(`subscription_data[metadata][${key}]`, value);
	}
	const response = await fetch(`${STRIPE_API}/checkout/sessions`, {
		method: 'POST',
		headers: { Authorization: `Bearer ${secretKey}`, 'Content-Type': 'application/x-www-form-urlencoded' },
		body: body.toString(),
	});
	const payload = (await response.json().catch(() => null)) as { url?: string; error?: { message?: string } } | null;
	if (!response.ok) return { error: payload?.error?.message ?? `Stripe error ${response.status}` };
	if (!payload?.url) return { error: 'Stripe did not return a checkout URL' };
	return { url: payload.url };
}

/** A Stripe Customer Portal session (cancel, card, invoices). The URL is short-lived. */
export async function createPortalSession(
	secretKey: string,
	params: { customer: string; returnUrl: string; configuration?: string },
): Promise<{ url: string } | { error: string }> {
	const body = new URLSearchParams({ customer: params.customer, return_url: params.returnUrl });
	if (params.configuration) body.set('configuration', params.configuration);
	const response = await fetch(`${STRIPE_API}/billing_portal/sessions`, {
		method: 'POST',
		headers: { Authorization: `Bearer ${secretKey}`, 'Content-Type': 'application/x-www-form-urlencoded' },
		body: body.toString(),
	});
	const payload = (await response.json().catch(() => null)) as { url?: string; error?: { message?: string } } | null;
	if (!response.ok) return { error: payload?.error?.message ?? `Stripe error ${response.status}` };
	if (!payload?.url) return { error: 'Stripe did not return a portal URL' };
	return { url: payload.url };
}

// ---------------------------------------------------------------- next-class promo (promo2)

export const NEXT_CLASS_TTL_SECONDS = 30 * 24 * 60 * 60;
export const CLASS_PRODUCT_ID = 'prod_VMbwfbHnJbmsqh';

/**
 * Body of the one shared Stripe coupon behind every "next class free" code: 100% off, once,
 * valid only on the class product (so jam, combo and anything else on the account never match).
 * Memberships cannot use it either: their checkout takes no promotion codes.
 */
export function nextClassCouponBody(productId = CLASS_PRODUCT_ID): URLSearchParams {
	const body = new URLSearchParams();
	body.set('percent_off', '100');
	body.set('duration', 'once');
	body.set('name', 'CI first-timer: next class free');
	body.set('applies_to[products][0]', productId);
	return body;
}

export interface PromoInfo { id: string; active: boolean; timesRedeemed: number; maxRedemptions: number | null; expiresAt: number | null }

/** A promotion code we minted, by code. null = no such code; 'error' = Stripe could not be asked. */
export async function lookupPromotionCode(secretKey: string, code: string): Promise<PromoInfo | null | 'error'> {
	try {
		const response = await fetch(`${STRIPE_API}/promotion_codes?${new URLSearchParams({ code, limit: '1' }).toString()}`, {
			headers: { Authorization: `Bearer ${secretKey}`, 'Stripe-Version': STRIPE_PROMO_VERSION },
		});
		if (!response.ok) return 'error';
		const payload = (await response.json().catch(() => null)) as { data?: Array<{ id: string; active?: boolean; times_redeemed?: number; max_redemptions?: number | null; expires_at?: number | null }> } | null;
		const p = payload?.data?.[0];
		if (!p) return null;
		return { id: p.id, active: p.active !== false, timesRedeemed: p.times_redeemed ?? 0, maxRedemptions: p.max_redemptions ?? null, expiresAt: p.expires_at ?? null };
	} catch {
		return 'error';
	}
}

/** Turns a promotion code off (Stripe cannot delete one). Used when the Luma twin was redeemed first. */
export async function deactivatePromotionCode(secretKey: string, promoId: string): Promise<boolean> {
	try {
		const response = await fetch(`${STRIPE_API}/promotion_codes/${encodeURIComponent(promoId)}`, {
			method: 'POST',
			headers: { Authorization: `Bearer ${secretKey}`, 'Content-Type': 'application/x-www-form-urlencoded', 'Stripe-Version': STRIPE_PROMO_VERSION },
			body: 'active=false',
		});
		return response.ok;
	} catch {
		return false;
	}
}

export interface PaidSessionLite { id: string; created: number; amountTotal: number; classDate: string | null; isClass: boolean }

/**
 * Paid Checkout Sessions on this Stripe account for a buyer's email, as "did they ever pay for a CI class".
 * A session counts as a class when its metadata says product ci-class/ci-combo or, for sessions older than
 * this Worker (payment links), when a line item is on the class product. null = Stripe could not answer
 * (callers fail closed: no code is issued on a guess).
 */
export async function listPaidSessionsByEmail(secretKey: string, email: string): Promise<PaidSessionLite[] | null> {
	try {
		const query = new URLSearchParams({ limit: '100' });
		query.set('customer_details[email]', email);
		query.append('expand[]', 'data.line_items');
		const response = await fetch(`${STRIPE_API}/checkout/sessions?${query.toString()}`, { headers: { Authorization: `Bearer ${secretKey}` } });
		if (!response.ok) return null;
		const payload = (await response.json().catch(() => null)) as { data?: Array<any> } | null;
		if (!payload || !Array.isArray(payload.data)) return null;
		const out: PaidSessionLite[] = [];
		for (const s of payload.data) {
			if (s.payment_status !== 'paid' || !(s.amount_total > 0)) continue;
			const product = s.metadata?.product ?? '';
			const metaClass = /^ci-(class|combo)$/.test(product);
			const lineClass = Array.isArray(s.line_items?.data) && s.line_items.data.some((li: any) => (li?.price?.product ?? '') === CLASS_PRODUCT_ID);
			out.push({ id: s.id, created: s.created ?? 0, amountTotal: s.amount_total, classDate: s.metadata?.class_date ?? null, isClass: metaClass || lineClass });
		}
		return out;
	} catch {
		return null;
	}
}
