/**
 * First-timer promo (Max, 2026-12-10): "2nd class only free for new users, after they buy 1st
 * class after the class they get a 100% discount for the next event (expires in a month not
 * more than 30 days)".
 *
 * POST /api/ci/promo2-run (admin Bearer), body { dry_run?, date?, luma_paid?, luma_buyers? }.
 * dry_run defaults to true. After a class has ended (9 PM ET on its date) every buyer of that
 * class who has never paid for a CI class before, and was never a member, gets ONE single-use
 * Stripe promotion code on the shared coupon (100% off, class product only), expiring 30 days
 * after issue. The Saturday 10 AM ET job on the mini (com.max.ci-promo2-run) calls this and
 * delivers the codes over WhatsApp; this file never sends WhatsApp.
 *
 * Who counts as "paid before": another paid, unrefunded class ticket of ours on a different date,
 * a membership, a paid CI Checkout Session on the Stripe account for the same email, or a paid
 * Luma ticket (the mini job passes the Luma guest lists in `luma_paid`, and the Luma buyers of
 * this class in `luma_buyers`, because Luma drop-ins never touch our KV). Any lookup that fails
 * means "skip this person for now": no code is issued on a guess, the next run retries.
 *
 * One per person, ever: KV `promo2:<sha256(normalized email)>` and `promo2p:<last 10 phone digits>`.
 * The record is written (state reserved, code chosen) before Stripe is called, and Stripe gets an
 * Idempotency-Key per person, so a retry replays the same code instead of minting a second one.
 *
 * Luma twin: a code is the same string on Stripe and, if the job creates it, on Luma's next class
 * event. Whichever is redeemed first voids the other (the job reports a Luma redemption through
 * /api/ci/promo2-ack; a Stripe redemption comes back as `void_luma` in the next run).
 *
 * Email: only a draft template (promo2Email). Real sending is off unless CI_PROMO2_EMAIL_SEND is
 * "on", which needs Max's approval of the message; WhatsApp is the live channel.
 */

import type { Env } from './index';
import { CI_FROM, RESEND_API, isValidEmail, normalizeEmail, sha256Hex } from './common';
import { SUPPORT_EMAIL } from './checkin';
import { EVENTS, type ScheduledEvent } from './schedule';
import { getTicket, listTicketIdsForDate, type Ticket } from './tickets';
import {
	NEXT_CLASS_TTL_SECONDS, createSingleUseCode, deactivatePromotionCode, listPaidSessionsByEmail, lookupPromotionCode, randomCodeSuffix,
} from './stripe';

export const PROMO2_PREFIX = 'promo2:';
export const PROMO2_PHONE_PREFIX = 'promo2p:';
export const CODE_PREFIX = 'CI-NEXT-';
export const MAX_ISSUE_PER_RUN = 40;
const MAX_TICKET_SCAN = 700;
const MAX_DELIVERY_AGE_DAYS = 30;
const CLASS_KINDS = ['class', 'combo'];
const SITE_URL = 'https://miamicontactimprov.com/fundamentals';

export interface Promo2Record {
	v: 1;
	hash: string;
	code: string;
	state: 'reserved' | 'issued';
	name: string;
	email: string;
	phone: string;
	class_date: string;
	source: 'site' | 'luma';
	ticket_id: string | null;
	created_at: string;
	issued_at: string | null;
	expires_at: string | null;
	queued_at: string | null;
	delivered_at: string | null;
	delivery_attempts: number;
	luma: { event_api_id: string; coupon_api_id: string } | null;
	redeemed: 'stripe' | 'luma' | null;
	voided: 'stripe' | 'luma' | null;
}

export interface LumaPaid { email: string; event_date: string; amount_cents: number }
export interface LumaBuyer extends LumaPaid { name?: string; phone?: string }

export interface Delivery {
	hash: string;
	name: string;
	phone: string;
	code: string;
	expires_at: string;
	class_date: string;
	luma: Promo2Record['luma'];
}

export interface Promo2Result {
	ok: boolean;
	dry_run: boolean;
	date: string | null;
	candidates: number;
	eligible: number;
	issued: number;
	skipped: Record<string, number>;
	deliveries: Delivery[];
	void_luma: Array<{ hash: string; luma: NonNullable<Promo2Record['luma']> }>;
	// Luma twins still open: the job checks them for a redemption and acks luma_redeemed.
	luma_open: Array<{ hash: string; luma: NonNullable<Promo2Record['luma']> }>;
	email: 'draft_only' | 'sent';
	email_draft?: { subject: string; text: string };
	error?: string;
}

export type Reason = 'ok' | 'already_issued' | 'member' | 'prior_ticket' | 'prior_luma' | 'prior_stripe' | 'stripe_unavailable' | 'no_email' | 'not_paid' | 'not_class' | 'refunded';

export const phoneKey = (phone: string): string => {
	const digits = (phone || '').replace(/\D/g, '');
	return digits.length >= 10 ? digits.slice(-10) : '';
};

/** The class that just ended: the latest one whose 9 PM ET end passed within 48 hours, unless `date` names an ended one. */
export function promoEvent(now: Date, date?: unknown): ScheduledEvent | null {
	if (typeof date === 'string' && date) {
		const e = EVENTS.find((x) => x.date === date);
		return e && new Date(e.end).getTime() <= now.getTime() ? e : null;
	}
	const ended = EVENTS.filter((e) => new Date(e.end).getTime() <= now.getTime() && now.getTime() - new Date(e.end).getTime() <= 48 * 3600 * 1000);
	return ended.length ? ended[ended.length - 1] : null;
}

export const expiryFor = (issuedAt: Date): Date => new Date(issuedAt.getTime() + NEXT_CLASS_TTL_SECONDS * 1000);

export function newCode(): string {
	return `${CODE_PREFIX}${randomCodeSuffix()}`;
}

interface Candidate { name: string; email: string; phone: string; source: 'site' | 'luma'; ticket_id: string | null; session_id: string | null }

async function readRecord(env: Env, hash: string): Promise<Promo2Record | null> {
	const raw = await env.TICKETS!.get(`${PROMO2_PREFIX}${hash}`);
	return raw ? (JSON.parse(raw) as Promo2Record) : null;
}
const writeRecord = (env: Env, r: Promo2Record) => env.TICKETS!.put(`${PROMO2_PREFIX}${r.hash}`, JSON.stringify(r));

/** Every ticket of ours, loaded once per run, as (normalized email -> tickets). null = the scan hit its cap (unknown history). */
async function loadTicketsByEmail(env: Env): Promise<Map<string, Ticket[]> | null> {
	const byEmail = new Map<string, Ticket[]>();
	let n = 0;
	let cursor: string | undefined;
	do {
		const page = await env.TICKETS!.list({ prefix: 'tkt:', cursor } as any);
		for (const key of page.keys) {
			if (++n > MAX_TICKET_SCAN) return null;
			const t = await getTicket(env, key.name.slice('tkt:'.length));
			if (!t || !t.email) continue;
			const k = normalizeEmail(t.email);
			byEmail.set(k, [...(byEmail.get(k) ?? []), t]);
		}
		cursor = page.list_complete === false ? page.cursor : undefined;
	} while (cursor);
	return byEmail;
}

export interface EligibilityCtx {
	env: Env;
	event: ScheduledEvent;
	ticketsByEmail: Map<string, Ticket[]>;
	lumaPaid: LumaPaid[];
}

/** Pure-ish rule check for one buyer. Order: cheapest first; Stripe last because it is a network call. */
export async function checkEligibility(ctx: EligibilityCtx, c: Candidate): Promise<{ reason: Reason; hash: string }> {
	const { env, event } = ctx;
	if (!c.email || !isValidEmail(c.email)) return { reason: 'no_email', hash: '' };
	const norm = normalizeEmail(c.email);
	const hash = await sha256Hex(norm);
	const held = await env.TICKETS!.get(`${PROMO2_PREFIX}${hash}`);
	// Reserved but never issued (a crash or a Stripe error last run): resume with the same code, rules were already checked.
	if (held) return (JSON.parse(held) as Promo2Record).state === 'reserved' ? { reason: 'ok', hash } : { reason: 'already_issued', hash };
	const pk = phoneKey(c.phone);
	if (pk && (await env.TICKETS!.get(`${PROMO2_PHONE_PREFIX}${pk}`))) return { reason: 'already_issued', hash };
	if (await env.TICKETS!.get(`mememail:${hash}`)) return { reason: 'member', hash };
	// A paid class ticket of ours on another date: they have bought before (or already hold the next class).
	for (const t of ctx.ticketsByEmail.get(norm) ?? []) {
		if (t.refunded_at || !(t.amount > 0) || !CLASS_KINDS.includes(t.kind) || t.event_date === event.date) continue;
		return { reason: 'prior_ticket', hash };
	}
	for (const p of ctx.lumaPaid) {
		if (normalizeEmail(p.email || '') === norm && p.amount_cents > 0 && p.event_date !== event.date) return { reason: 'prior_luma', hash };
	}
	const sessions = await listPaidSessionsByEmail(env.STRIPE_SECRET_KEY!, c.email);
	if (!sessions) return { reason: 'stripe_unavailable', hash };
	const startMs = new Date(event.start).getTime();
	for (const s of sessions) {
		if (!s.isClass || s.id === c.session_id) continue;
		if (s.classDate ? s.classDate !== event.date : s.created * 1000 < startMs) return { reason: 'prior_stripe', hash };
	}
	return { reason: 'ok', hash };
}

async function collectCandidates(env: Env, event: ScheduledEvent, lumaBuyers: LumaBuyer[], skipped: Record<string, number>): Promise<Candidate[]> {
	const byPerson = new Map<string, Candidate>();
	const bump = (k: string) => { skipped[k] = (skipped[k] ?? 0) + 1; };
	for (const id of await listTicketIdsForDate(env, event.date)) {
		const t = await getTicket(env, id);
		if (!t) continue;
		if (t.refunded_at) { bump('refunded'); continue; }
		if (!(t.amount > 0)) { bump('not_paid'); continue; } // a free ticket (a redeemed code) never triggers another code
		if (!CLASS_KINDS.includes(t.kind)) { bump('not_class'); continue; }
		if (!t.email || !isValidEmail(t.email)) { bump('no_email'); continue; }
		const k = normalizeEmail(t.email);
		if (!byPerson.has(k)) byPerson.set(k, { name: t.name, email: t.email, phone: t.phone, source: 'site', ticket_id: t.id, session_id: t.session_id });
	}
	for (const b of lumaBuyers) {
		if (b.event_date !== event.date || !(b.amount_cents > 0)) continue;
		if (!b.email || !isValidEmail(b.email)) { bump('no_email'); continue; }
		const k = normalizeEmail(b.email);
		if (!byPerson.has(k)) byPerson.set(k, { name: b.name ?? '', email: b.email, phone: b.phone ?? '', source: 'luma', ticket_id: null, session_id: null });
	}
	return [...byPerson.values()];
}

function cleanLuma(list: unknown): LumaPaid[] {
	if (!Array.isArray(list)) return [];
	return list
		.filter((x): x is Record<string, unknown> => !!x && typeof x === 'object')
		.map((x) => ({ email: String(x.email ?? ''), event_date: String(x.event_date ?? ''), amount_cents: Number(x.amount_cents ?? 0), name: String(x.name ?? ''), phone: String(x.phone ?? '') }));
}

function toDelivery(r: Promo2Record): Delivery {
	return { hash: r.hash, name: r.name, phone: r.phone, code: r.code, expires_at: r.expires_at!, class_date: r.class_date, luma: r.luma };
}

export async function promo2Run(env: Env, rawBody: unknown, now = new Date()): Promise<Promo2Result> {
	const body = (rawBody && typeof rawBody === 'object' ? rawBody : {}) as { dry_run?: unknown; date?: unknown; luma_paid?: unknown; luma_buyers?: unknown };
	const real = body.dry_run === false;
	const out: Promo2Result = { ok: true, dry_run: !real, date: null, candidates: 0, eligible: 0, issued: 0, skipped: {}, deliveries: [], void_luma: [], luma_open: [], email: emailMode(env) };
	if (!env.TICKETS || !env.STRIPE_SECRET_KEY || !env.CI_NEXT_CLASS_COUPON_ID) {
		return { ...out, ok: false, error: 'Promo is not configured (TICKETS, STRIPE_SECRET_KEY, CI_NEXT_CLASS_COUPON_ID).' };
	}
	const event = promoEvent(now, body.date);
	if (!event) return { ...out, ok: false, error: 'No class ended in the last 48 hours (or the date has not ended yet).' };
	out.date = event.date;
	const bump = (k: string) => { out.skipped[k] = (out.skipped[k] ?? 0) + 1; };

	const ticketsByEmail = await loadTicketsByEmail(env);
	if (!ticketsByEmail) return { ...out, ok: false, error: 'Ticket history is too large to scan safely; nothing issued.' };
	const lumaPaid = cleanLuma(body.luma_paid);
	const candidates = await collectCandidates(env, event, cleanLuma(body.luma_buyers) as LumaBuyer[], out.skipped);
	out.candidates = candidates.length;
	const ctx: EligibilityCtx = { env, event, ticketsByEmail, lumaPaid };

	let issuedNow = 0;
	for (const c of candidates) {
		const { reason, hash } = await checkEligibility(ctx, c);
		if (reason !== 'ok') { bump(reason); continue; }
		out.eligible += 1;
		if (!real) continue;
		if (issuedNow >= MAX_ISSUE_PER_RUN) { bump('over_run_cap'); continue; }
		const existing = await readRecord(env, hash);
		const issuedAt = existing?.issued_at ? new Date(existing.issued_at) : now;
		const expires = existing?.expires_at ? new Date(existing.expires_at) : expiryFor(issuedAt);
		const record: Promo2Record = existing ?? {
			v: 1, hash, code: newCode(), state: 'reserved', name: c.name, email: c.email.toLowerCase(), phone: c.phone, class_date: event.date, source: c.source,
			ticket_id: c.ticket_id, created_at: now.toISOString(), issued_at: null, expires_at: null, queued_at: null, delivered_at: null, delivery_attempts: 0,
			luma: null, redeemed: null, voided: null,
		};
		// Reserve before calling Stripe: a crash or a lost response retries with this same code and key.
		if (!existing) {
			await writeRecord(env, record);
			const pk = phoneKey(c.phone);
			if (pk) await env.TICKETS.put(`${PROMO2_PHONE_PREFIX}${pk}`, hash);
		}
		const made = await createSingleUseCode(env.STRIPE_SECRET_KEY, env.CI_NEXT_CLASS_COUPON_ID, {
			code: record.code, idempotencyKey: `ci-promo2-${hash}`, nowSeconds: Math.floor(issuedAt.getTime() / 1000), ttlSeconds: NEXT_CLASS_TTL_SECONDS,
		});
		if (!made.ok) { bump(made.definite ? 'stripe_refused' : 'stripe_unavailable'); continue; }
		const done: Promo2Record = { ...record, state: 'issued', issued_at: issuedAt.toISOString(), expires_at: expires.toISOString() };
		await writeRecord(env, done);
		out.issued += 1;
		issuedNow += 1;
	}

	if (real) {
		await collectOpenRecords(env, out, now);
		await maybeSendEmails(env, out);
	}
	const sample = candidates[0];
	if (sample) out.email_draft = promo2Email({ name: sample.name, code: `${CODE_PREFIX}XXXXXX`, expiresAt: expiryFor(now) });
	return out;
}

/** Issued codes still waiting for delivery, and Luma twins to delete because the Stripe code was redeemed. */
async function collectOpenRecords(env: Env, out: Promo2Result, now: Date): Promise<void> {
	let cursor: string | undefined;
	do {
		const page = await env.TICKETS!.list({ prefix: PROMO2_PREFIX, cursor } as any);
		for (const key of page.keys) {
			const raw = await env.TICKETS!.get(key.name);
			if (!raw) continue;
			const r = JSON.parse(raw) as Promo2Record;
			if (r.state !== 'issued' || !r.expires_at || r.voided || r.redeemed) continue;
			if (new Date(r.expires_at).getTime() <= now.getTime()) continue;
			if (r.luma) {
				out.luma_open.push({ hash: r.hash, luma: r.luma });
				const info = await lookupPromotionCode(env.STRIPE_SECRET_KEY!, r.code);
				if (info && info !== 'error' && info.timesRedeemed > 0) {
					await writeRecord(env, { ...r, redeemed: 'stripe', voided: 'luma' });
					out.void_luma.push({ hash: r.hash, luma: r.luma });
					out.luma_open.pop();
					continue;
				}
			}
			if (!r.delivered_at && !r.queued_at && r.delivery_attempts < 5) out.deliveries.push(toDelivery(r));
		}
		cursor = page.list_complete === false ? page.cursor : undefined;
	} while (cursor);
}

export interface AckBody {
	hash?: unknown;
	queued?: unknown;        // the WhatsApp message is in the sender's plan
	delivered?: unknown;     // the sender's ledger shows it went out
	delivery_failed?: unknown;
	luma?: unknown;          // { event_api_id, coupon_api_id }: the Luma twin was created
	luma_redeemed?: unknown; // the Luma twin was used: turn the Stripe code off
	give_up?: unknown;       // no way to deliver (no phone, opted out): stop offering it
}

export async function promo2Ack(env: Env, raw: unknown, now = new Date()): Promise<{ ok: boolean; error?: string; voided_stripe?: boolean }> {
	const b = (raw && typeof raw === 'object' ? raw : {}) as AckBody;
	if (!env.TICKETS || typeof b.hash !== 'string' || !/^[0-9a-f]{64}$/.test(b.hash)) return { ok: false, error: 'bad hash' };
	const r = await readRecord(env, b.hash);
	if (!r) return { ok: false, error: 'unknown code' };
	const next = { ...r };
	if (b.queued === true) next.queued_at = now.toISOString();
	if (b.delivered === true) next.delivered_at = now.toISOString();
	if (b.give_up === true) next.delivery_attempts = 5;
	if (b.delivery_failed === true) { next.delivery_attempts += 1; next.queued_at = null; }
	const l = b.luma as { event_api_id?: unknown; coupon_api_id?: unknown } | undefined;
	if (l && typeof l.event_api_id === 'string' && typeof l.coupon_api_id === 'string') next.luma = { event_api_id: l.event_api_id, coupon_api_id: l.coupon_api_id };
	let voidedStripe = false;
	if (b.luma_redeemed === true && !next.redeemed) {
		next.redeemed = 'luma';
		next.voided = 'stripe';
		const info = env.STRIPE_SECRET_KEY ? await lookupPromotionCode(env.STRIPE_SECRET_KEY, r.code) : null;
		if (info && info !== 'error') voidedStripe = await deactivatePromotionCode(env.STRIPE_SECRET_KEY!, info.id);
		if (!voidedStripe) next.voided = null; // could not turn it off: the next ack retries
		if (!voidedStripe) next.redeemed = null;
	}
	await writeRecord(env, next);
	return { ok: true, voided_stripe: voidedStripe };
}

// ---------------------------------------------------------------- email (draft only)

function emailMode(env: Env): 'draft_only' | 'sent' {
	return env.CI_PROMO2_EMAIL_SEND === 'on' ? 'sent' : 'draft_only';
}

function esc(v: string): string {
	return v.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

/** DRAFT. Not sent anywhere until Max approves the wording and CI_PROMO2_EMAIL_SEND is set to "on". */
export function promo2Email(who: { name: string; code: string; expiresAt: Date }): { subject: string; text: string; html: string } {
	const first = (who.name || '').split(' ')[0];
	const until = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', month: 'long', day: 'numeric' }).format(who.expiresAt);
	const greeting = first ? `Hi ${first},` : 'Hi,';
	const body = `Thank you for coming to your first Contact Improv class. Your next class is on me.\n\nYour code: ${who.code}\nIt takes 100% off one class ticket and works until ${until}. Use it once, on the site (enter it at checkout) or on Luma.\nBook: ${SITE_URL}\n\nQuestions: ${SUPPORT_EMAIL}\n\nMax`;
	const text = `${greeting}\n\n${body}`;
	const html = `<!doctype html><html lang="en"><body style="font-family:Helvetica,Arial,sans-serif;color:#171512;line-height:1.5"><p>${esc(greeting)}</p><p>Thank you for coming to your first Contact Improv class. Your next class is on me.</p><p>Your code: <b>${esc(who.code)}</b><br>It takes 100% off one class ticket and works until ${esc(until)}. Use it once, on the site (enter it at checkout) or on Luma.</p><p><a href="${SITE_URL}">Book your next class</a></p><p>Questions: <a href="mailto:${SUPPORT_EMAIL}">${SUPPORT_EMAIL}</a></p><p>Max</p></body></html>`;
	return { subject: 'Your next class is free', text, html };
}

/** Sends the draft only when the flag is on. Default and current state: never sends. */
async function maybeSendEmails(env: Env, out: Promo2Result): Promise<void> {
	if (env.CI_PROMO2_EMAIL_SEND !== 'on' || !env.RESEND_API_KEY) return;
	for (const d of out.deliveries) {
		const r = await readRecord(env, d.hash);
		if (!r || !r.email || r.delivered_at) continue;
		const mail = promo2Email({ name: r.name, code: r.code, expiresAt: new Date(r.expires_at!) });
		await fetch(`${RESEND_API}/emails`, {
			method: 'POST',
			headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json', 'Idempotency-Key': `ci-promo2-email-${r.hash}` },
			body: JSON.stringify({ from: CI_FROM, to: [r.email], reply_to: SUPPORT_EMAIL, subject: mail.subject, text: mail.text, html: mail.html }),
		}).catch(() => undefined);
	}
}
