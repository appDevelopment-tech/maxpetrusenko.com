import { env, createExecutionContext, waitOnExecutionContext, fetchMock } from 'cloudflare:test';
import { describe, it, expect, beforeAll, afterEach } from 'vitest';
import worker from '../src';
import { promo2Run, promo2Ack, promoEvent, expiryFor, promo2Email, phoneKey, CODE_PREFIX } from '../src/promo2';
import { ensureTicket, saveTicket, type Ticket } from '../src/tickets';
import { CLASS_PRODUCT_ID, NEXT_CLASS_TTL_SECONDS, nextClassCouponBody } from '../src/stripe';
import { normalizeEmail, sha256Hex } from '../src/common';

const STRIPE = 'https://api.stripe.com';
const TICKET_SECRET = 'promo2-test-ticket-secret';
const CLASS_DATE = '2026-12-04';
const NOW = new Date('2026-12-05T10:00:00-05:00'); // Saturday 10 AM ET, the class ended at 9 PM Friday
const DAY = 24 * 3600;

function testEnv(extra: Record<string, unknown> = {}): Env {
	return Object.assign({}, env, { STRIPE_SECRET_KEY: 'sk_test_x', TICKET_SECRET, ADMIN_TOKEN: 'admin_test', CI_NEXT_CLASS_COUPON_ID: 'cpn_next' }, extra) as unknown as Env;
}
function ticket(n: number, email: string, extra: Partial<Ticket> = {}): Ticket {
	return { id: String(n).padStart(32, 'c'), session_id: `cs_${n}`, name: 'Ana Ruiz', email, phone: '', event_date: CLASS_DATE, kind: 'class', amount: 2000, currency: 'usd', created_at: '', checked_in_at: null, email_sent_at: null, email_id: null, email_error: null, ...extra };
}
async function seed(t: Ticket) {
	await saveTicket(testEnv(), t);
	await env.TICKETS!.put(`date:${t.event_date}:${t.id}`, '1');
}

// Stripe is fully stubbed: calls are recorded and none leaves the test. No live object is created.
const created: Array<{ body: URLSearchParams; key: string }> = [];
const promoState: Record<string, { id: string; times_redeemed: number }> = {};
const deactivated: string[] = [];
let sessionsByEmail: Record<string, unknown[] | 'error'> = {};
let createStatus = 200;

function stripeStub() {
	const pool = fetchMock.get(STRIPE);
	pool.intercept({ method: 'GET', path: /\/v1\/checkout\/sessions\?/ }).reply(200, (o: any) => {
		const email = new URL(String(o.path), STRIPE).searchParams.get('customer_details[email]') ?? '';
		const found = sessionsByEmail[email];
		return JSON.stringify(found === 'error' ? { error: { message: 'boom' } } : { data: found ?? [] });
	}).persist();
	pool.intercept({ method: 'GET', path: /\/v1\/promotion_codes\?/ }).reply(200, (o: any) => {
		const code = new URL(String(o.path), STRIPE).searchParams.get('code') ?? '';
		const s = promoState[code];
		return JSON.stringify({ data: s ? [{ id: s.id, active: true, times_redeemed: s.times_redeemed, max_redemptions: 1, expires_at: 9999999999 }] : [] });
	}).persist();
	pool.intercept({ method: 'POST', path: /\/v1\/promotion_codes\/promo_/ }).reply(200, (o: any) => {
		deactivated.push(String(o.path));
		return '{}';
	}).persist();
}

// The promotion-code POST is answered here so its form body and Idempotency-Key can be read back.
const realFetch = globalThis.fetch;
beforeAll(() => {
	fetchMock.activate();
	fetchMock.disableNetConnect();
	stripeStub();
	globalThis.fetch = (async (input: any, init?: any) => {
		const url = String(typeof input === 'string' ? input : input.url);
		if (url === `${STRIPE}/v1/promotion_codes` && init?.method === 'POST') {
			const body = new URLSearchParams(String(init.body));
			created.push({ body, key: new Headers(init.headers).get('Idempotency-Key') ?? '' });
			if (createStatus === 200) {
				promoState[body.get('code')!] = { id: `promo_${created.length}`, times_redeemed: 0 };
				return Response.json({ id: `promo_${created.length}`, code: body.get('code') });
			}
			return Response.json({ error: { message: 'no' } }, { status: 400 });
		}
		return realFetch(input, init);
	}) as typeof fetch;
});
afterEach(async () => {
	created.length = 0;
	deactivated.length = 0;
	createStatus = 200;
	sessionsByEmail = {};
	for (const k of Object.keys(promoState)) delete promoState[k];
	for (const k of (await testEnv().TICKETS!.list()).keys) await testEnv().TICKETS!.delete(k.name);
});

describe('eligibility and issuing', () => {
	it('gives a first-time buyer exactly one single-use code that expires in 30 days or less', async () => {
		await seed(ticket(1, 'ana@example.com', { phone: '+1 305 555 0101' }));
		const r = await promo2Run(testEnv(), { dry_run: false }, NOW);
		expect(r).toMatchObject({ ok: true, date: CLASS_DATE, candidates: 1, eligible: 1, issued: 1 });
		expect(created).toHaveLength(1);
		const b = created[0].body;
		expect(b.get('promotion[coupon]')).toBe('cpn_next');
		expect(b.get('max_redemptions')).toBe('1');
		expect(b.get('code')!.startsWith(CODE_PREFIX)).toBe(true);
		const expires = Number(b.get('expires_at'));
		expect(expires).toBe(Math.floor(NOW.getTime() / 1000) + 30 * DAY);
		expect(expires - Math.floor(NOW.getTime() / 1000)).toBeLessThanOrEqual(30 * DAY);
		expect(created[0].key).toMatch(/^ci-promo2-[0-9a-f]{64}$/);
		expect(r.deliveries).toHaveLength(1);
		expect(r.deliveries[0]).toMatchObject({ name: 'Ana Ruiz', phone: '+1 305 555 0101', class_date: CLASS_DATE });
		expect(new Date(r.deliveries[0].expires_at).getTime() - NOW.getTime()).toBeLessThanOrEqual(30 * DAY * 1000);
	});

	it('does nothing in a dry run, and before the class has ended', async () => {
		await seed(ticket(1, 'ana@example.com'));
		const dry = await promo2Run(testEnv(), {}, NOW);
		expect(dry).toMatchObject({ dry_run: true, eligible: 1, issued: 0 });
		expect(created).toHaveLength(0);
		const early = await promo2Run(testEnv(), { dry_run: false }, new Date('2026-12-04T20:59:00-05:00'));
		expect(early.ok).toBe(false);
		expect(promoEvent(new Date('2026-12-04T21:00:00-05:00'))?.date).toBe(CLASS_DATE);
		expect(promoEvent(new Date('2026-12-07T10:00:00-05:00'))).toBeNull(); // more than 48 h later and no date given
	});

	it('refuses a repeat buyer: an earlier paid class ticket (other date), a member, a paid Stripe class session', async () => {
		await seed(ticket(1, 'repeat@example.com'));
		await seed(ticket(2, 'repeat@example.com', { event_date: '2026-11-27', session_id: 'cs_old' }));
		await seed(ticket(3, 'member@example.com'));
		await env.TICKETS!.put(`mememail:${await sha256Hex(normalizeEmail('member@example.com'))}`, 'mem_1');
		await seed(ticket(4, 'old@example.com'));
		sessionsByEmail['old@example.com'] = [{ id: 'cs_pl', payment_status: 'paid', amount_total: 2000, created: 1790000000, metadata: {}, line_items: { data: [{ price: { product: CLASS_PRODUCT_ID } }] } }];
		const r = await promo2Run(testEnv(), { dry_run: false }, NOW);
		expect(r.issued).toBe(0);
		expect(r.skipped).toMatchObject({ prior_ticket: 1, member: 1, prior_stripe: 1 });
		expect(created).toHaveLength(0);
	});

	it('ignores earlier payments that are not CI classes, refunded or free tickets, and jam tickets', async () => {
		await seed(ticket(1, 'ok@example.com'));
		await seed(ticket(2, 'ok@example.com', { event_date: '2026-11-27', refunded_at: '2026-11-28T00:00:00Z', session_id: 'cs_r' }));
		await seed(ticket(3, 'ok@example.com', { event_date: '2026-11-20', amount: 0, session_id: 'cs_f' }));
		await seed(ticket(4, 'ok@example.com', { event_date: '2026-11-13', kind: 'jam', session_id: 'cs_j' }));
		sessionsByEmail['ok@example.com'] = [{ id: 'cs_other', payment_status: 'paid', amount_total: 9900, created: 1780000000, metadata: { product: 'tantra-course' }, line_items: { data: [{ price: { product: 'prod_other' } }] } }];
		const r = await promo2Run(testEnv(), { dry_run: false }, NOW);
		expect(r.issued).toBe(1);
	});

	it("does not count the buyer's own session, nor issue for a free (code) ticket, a jam ticket or a refunded ticket", async () => {
		await seed(ticket(1, 'own@example.com'));
		sessionsByEmail['own@example.com'] = [{ id: 'cs_1', payment_status: 'paid', amount_total: 2000, created: 1790000000, metadata: { product: 'ci-class', class_date: CLASS_DATE }, line_items: { data: [] } }];
		await seed(ticket(2, 'free@example.com', { amount: 0 }));
		await seed(ticket(3, 'jam@example.com', { kind: 'jam' }));
		await seed(ticket(4, 'refunded@example.com', { refunded_at: '2026-12-05T00:00:00Z' }));
		const r = await promo2Run(testEnv(), { dry_run: false }, NOW);
		expect(r.issued).toBe(1);
		expect(r.skipped).toMatchObject({ not_paid: 1, not_class: 1, refunded: 1 });
	});

	it('is one per person, ever: a second run, a plus/dot alias and the same phone get nothing', async () => {
		await seed(ticket(1, 'first.last+x@gmail.com', { phone: '(305) 555-0199' }));
		expect((await promo2Run(testEnv(), { dry_run: false }, NOW)).issued).toBe(1);
		expect((await promo2Run(testEnv(), { dry_run: false }, new Date(NOW.getTime() + 3600_000))).issued).toBe(0);
		await seed(ticket(2, 'firstlast@gmail.com'));
		expect((await promo2Run(testEnv(), { dry_run: false }, NOW)).issued).toBe(0);
		await seed(ticket(3, 'other@example.com', { phone: '+1 305 555 0199' }));
		expect((await promo2Run(testEnv(), { dry_run: false }, NOW)).issued).toBe(0);
		expect(created).toHaveLength(1);
		expect(phoneKey('+1 (305) 555-0199')).toBe('3055550199');
	});

	it('fails closed when Stripe cannot say what a buyer paid before, and retries the same code next run', async () => {
		await seed(ticket(1, 'ana@example.com'));
		sessionsByEmail['ana@example.com'] = 'error';
		const r1 = await promo2Run(testEnv(), { dry_run: false }, NOW);
		expect(r1).toMatchObject({ issued: 0, skipped: { stripe_unavailable: 1 } });
		sessionsByEmail = {};
		createStatus = 500; // creation fails after the record was reserved
		const r2 = await promo2Run(testEnv(), { dry_run: false }, NOW);
		expect(r2.issued).toBe(0);
		const firstCode = created[0].body.get('code');
		createStatus = 200;
		const r3 = await promo2Run(testEnv(), { dry_run: false }, NOW);
		expect(r3.issued).toBe(1);
		expect(created[1].body.get('code')).toBe(firstCode);
		expect(created[1].key).toBe(created[0].key);
	});
});

describe('Luma buyers', () => {
	it('issues for a first-time Luma buyer, and not when Luma shows an earlier paid ticket', async () => {
		const buyers = [
			{ name: 'Lu Mina', email: 'luma-new@example.com', phone: '+13055550111', event_date: CLASS_DATE, amount_cents: 2000 },
			{ name: 'Re Peat', email: 'luma-old@example.com', phone: '+13055550112', event_date: CLASS_DATE, amount_cents: 2000 },
			{ name: 'Free Guest', email: 'luma-free@example.com', phone: '', event_date: CLASS_DATE, amount_cents: 0 },
		];
		const paid = [...buyers, { email: 'luma-old@example.com', event_date: '2026-11-20', amount_cents: 2000 }];
		const r = await promo2Run(testEnv(), { dry_run: false, luma_buyers: buyers, luma_paid: paid }, NOW);
		expect(r.issued).toBe(1);
		expect(r.skipped).toMatchObject({ prior_luma: 1 });
		expect(r.deliveries[0].name).toBe('Lu Mina');
	});

	it('a Luma buyer who also bought on the site earlier is not a first-timer', async () => {
		await seed(ticket(9, 'both@example.com', { event_date: '2026-11-20', session_id: 'cs_9' }));
		const r = await promo2Run(testEnv(), { dry_run: false, luma_buyers: [{ email: 'both@example.com', event_date: CLASS_DATE, amount_cents: 2000 }] }, NOW);
		expect(r.issued).toBe(0);
		expect(r.skipped.prior_ticket).toBe(1);
	});
});

describe('twin codes (Stripe and Luma)', () => {
	async function issueWithLuma() {
		await seed(ticket(1, 'ana@example.com'));
		const r = await promo2Run(testEnv(), { dry_run: false }, NOW);
		const d = r.deliveries[0];
		await promo2Ack(testEnv(), { hash: d.hash, queued: true, luma: { event_api_id: 'evt-1', coupon_api_id: 'cpn-1' } }, NOW);
		return d;
	}
	it('a Luma redemption turns the Stripe code off', async () => {
		const d = await issueWithLuma();
		const a = await promo2Ack(testEnv(), { hash: d.hash, luma_redeemed: true }, NOW);
		expect(a).toMatchObject({ ok: true, voided_stripe: true });
		expect(deactivated).toHaveLength(1);
		expect(await promo2Ack(testEnv(), { hash: 'nope' })).toMatchObject({ ok: false });
	});
	it('an open Luma twin is listed so the job can watch it, and give_up stops delivery offers', async () => {
		const d = await issueWithLuma();
		const r = await promo2Run(testEnv(), { dry_run: false }, new Date(NOW.getTime() + 3600_000));
		expect(r.luma_open).toHaveLength(1);
		expect(r.deliveries).toHaveLength(0);
		await seed(ticket(2, 'bo@example.com'));
		const r2 = await promo2Run(testEnv(), { dry_run: false }, new Date(NOW.getTime() + 3600_000));
		await promo2Ack(testEnv(), { hash: r2.deliveries[0].hash, give_up: true });
		expect((await promo2Run(testEnv(), { dry_run: false }, new Date(NOW.getTime() + 7200_000))).deliveries).toHaveLength(0);
		expect(d.hash).toBeTruthy();
	});
	it('a Stripe redemption is reported so the job deletes the Luma coupon; a queued code is not delivered twice', async () => {
		const d = await issueWithLuma();
		promoState[d.code].times_redeemed = 1;
		const r = await promo2Run(testEnv(), { dry_run: false }, new Date(NOW.getTime() + 3600_000));
		expect(r.void_luma).toEqual([{ hash: d.hash, luma: { event_api_id: 'evt-1', coupon_api_id: 'cpn-1' } }]);
		expect(r.luma_open).toHaveLength(0);
		expect(r.deliveries).toHaveLength(0);
	});
	it('an undelivered code is offered again until acked', async () => {
		await seed(ticket(1, 'ana@example.com'));
		await promo2Run(testEnv(), { dry_run: false }, NOW);
		const again = await promo2Run(testEnv(), { dry_run: false }, new Date(NOW.getTime() + 3600_000));
		expect(again.issued).toBe(0);
		expect(again.deliveries).toHaveLength(1);
		await promo2Ack(testEnv(), { hash: again.deliveries[0].hash, delivered: true }, NOW);
		expect((await promo2Run(testEnv(), { dry_run: false }, new Date(NOW.getTime() + 7200_000))).deliveries).toHaveLength(0);
	});
});

describe('the discount itself', () => {
	it('is 100% off, once, and only on the class product (not jam, combo or memberships)', () => {
		const b = nextClassCouponBody();
		expect(b.get('percent_off')).toBe('100');
		expect(b.get('duration')).toBe('once');
		expect(b.get('applies_to[products][0]')).toBe('prod_VMbwfbHnJbmsqh');
		expect([...b.keys()].filter((k) => k.startsWith('applies_to'))).toHaveLength(1);
		expect(NEXT_CLASS_TTL_SECONDS).toBe(30 * DAY);
		expect(expiryFor(NOW).getTime() - NOW.getTime()).toBe(30 * DAY * 1000);
	});
	it('a fully discounted session becomes a ticket; an unpaid one does not', async () => {
		const free = { id: 'cs_test_free0000001', payment_status: 'no_payment_required', amount_total: 0, currency: 'usd', customer_details: { email: 'ana@example.com', name: 'Ana' }, metadata: { class_date: '2026-12-11', kind: 'class', product: 'ci-class' } };
		const r = await ensureTicket(testEnv(), free);
		expect('ticket' in r && r.ticket.amount).toBe(0);
		const unpaid = await ensureTicket(testEnv(), { ...free, id: 'cs_test_unpaid00001', payment_status: 'unpaid' });
		expect(unpaid).toEqual({ skip: 'not paid' });
		const partial = await ensureTicket(testEnv(), { ...free, id: 'cs_test_partial0001', payment_status: 'no_payment_required', amount_total: 500 });
		expect(partial).toEqual({ skip: 'not paid' });
	});
});

describe('delivery and email', () => {
	it('email is a draft only: nothing is sent unless the flag is on', async () => {
		await seed(ticket(1, 'ana@example.com'));
		const r = await promo2Run(testEnv({ RESEND_API_KEY: 're_x' }), { dry_run: false }, NOW); // Resend is unmocked: a send would throw
		expect(r.email).toBe('draft_only');
		expect(r.email_draft?.subject).toBe('Your next class is free');
		const m = promo2Email({ name: 'Ana Ruiz', code: 'CI-NEXT-AAAAAA', expiresAt: expiryFor(NOW) });
		expect(m.text).toContain('CI-NEXT-AAAAAA');
		expect(m.text).toContain('January 4');
	});
	it('the endpoints need the admin token', async () => {
		for (const path of ['/api/ci/promo2-run', '/api/ci/promo2-ack']) {
			const ctx = createExecutionContext();
			const res = await worker.fetch(new Request(`https://x.test${path}`, { method: 'POST', body: '{}' }), testEnv(), ctx);
			await waitOnExecutionContext(ctx);
			expect(res.status).toBe(401);
		}
	});
});
