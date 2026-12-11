#!/usr/bin/env python3
"""ci-promo2-run: Saturday 10:00 AM ET job on the mini (launchd com.max.ci-promo2-run).

First-timer promo (Max 2026-12-10): after a buyer's first paid class, one single-use code for 100% off their next
class, valid 30 days. The Worker (src/promo2.ts) decides who is eligible and mints the Stripe code. This job:

  1. reads Luma's past class guests (paid ones) and passes them to the Worker, so Luma-only history counts;
  2. POST /api/ci/promo2-run (real run; idempotent, one code per person ever);
  3. deletes Luma twins whose Stripe code was redeemed, and turns Stripe codes off when the Luma twin was used;
  4. for each code to deliver: creates the Luma twin (same code, 100% off, 1 use, valid to the same expiry) on the
     next class event, then queues ONE WhatsApp DM through the sender (container wa-ci: promo2_queue.py, which
     follows quiet hours, caps and the review gate);
  5. acks each step to the Worker.

Secrets come from the environment (the wrapper runs it under `doppler run -p api_keys -c prd`): CI_NEWSLETTER_ADMIN_TOKEN
and LUMA_SESSION. Neither is ever printed or put in argv. The log has counts and hashes only, never a name, phone or code.
Email is NOT sent here (draft only in the Worker, behind CI_PROMO2_EMAIL_SEND).
"""
from __future__ import annotations

import datetime as dt
import importlib.machinery
import importlib.util
import json
import os
import subprocess
import sys
import tempfile
import urllib.request
from zoneinfo import ZoneInfo

ET = ZoneInfo("America/New_York")
WORKER = os.environ.get("CI_WORKER_URL", "https://newsletter-api.max-petrusenko.workers.dev")
LUMA_HELPER = os.environ.get("CI_LUMA_HELPER", os.path.expanduser("~/.local/bin/ci-luma"))
DOCKER = os.environ.get("CI_DOCKER", "/opt/homebrew/bin/docker")
QUEUE_CMD = ["exec", "-i", "wa-ci", "python3", "/data/state/CI/scripts/sender/promo2_queue.py"]


def log(msg: str) -> None:
    print(f"{dt.datetime.now(ET):%Y-%m-%d %H:%M:%S} {msg}", flush=True)


# ---- Worker ---------------------------------------------------------------------------------------------------------
def worker_post(path: str, body: dict, token: str | None = None) -> dict:
    token = token or os.environ["CI_NEWSLETTER_ADMIN_TOKEN"]
    req = urllib.request.Request(WORKER + path, data=json.dumps(body).encode(), method="POST",
                                 headers={"Content-Type": "application/json", "Authorization": f"Bearer {token}", "User-Agent": "ci-promo2-run"})
    try:
        with urllib.request.urlopen(req, timeout=120) as r:
            return json.load(r)
    except urllib.error.HTTPError as e:
        try:
            return json.load(e)
        except ValueError:
            return {"ok": False, "error": f"http {e.code}"}


# ---- Luma -----------------------------------------------------------------------------------------------------------
def load_luma():
    """The shared luma helper, with its session from $LUMA_SESSION via a 0600 temp file (the helper reads LUMA_SESSION_FILE)."""
    fd, path = tempfile.mkstemp(prefix="luma-sess-")
    with os.fdopen(fd, "w") as f:
        f.write(os.environ["LUMA_SESSION"])
    os.chmod(path, 0o600)
    os.environ["LUMA_SESSION_FILE"] = path
    loader = importlib.machinery.SourceFileLoader("luma_helper", LUMA_HELPER)
    spec = importlib.util.spec_from_loader("luma_helper", loader)
    mod = importlib.util.module_from_spec(spec)
    loader.exec_module(mod)
    return mod, path


def et_date(iso_utc: str) -> str:
    return dt.datetime.fromisoformat(iso_utc.replace("Z", "+00:00")).astimezone(ET).date().isoformat()


def is_class(name: str) -> bool:
    return "class" in (name or "").lower()


def luma_events(luma, period: str) -> list[dict]:
    items = luma.paginate("/calendar/get-items", {"calendar_api_id": luma.CALENDAR, "period": period}, auth=False)
    return [{"id": e["event"]["api_id"], "name": e["event"]["name"], "start": e["event"]["start_at"], "date": et_date(e["event"]["start_at"])} for e in items]


def luma_paid_guests(luma, events: list[dict]) -> list[dict]:
    """Paid, approved Luma guests of past CLASS events: {name, email, phone, event_date, amount_cents}."""
    out = []
    for ev in events:
        if not is_class(ev["name"]):
            continue
        for g in luma.paginate("/event/admin/get-guests", {"event_api_id": ev["id"]}):
            if g.get("approval_status") != "approved":
                continue
            for t in g.get("event_tickets", []):
                if t.get("invalidated_at") or not (t.get("amount") or 0) > 0:
                    continue
                out.append({"name": g.get("name") or "", "email": g.get("email") or "", "phone": g.get("phone_number") or "",
                            "event_date": ev["date"], "amount_cents": int(t["amount"])})
    return out


def next_class_event(events: list[dict], now: dt.datetime, expires_iso: str) -> dict | None:
    """First upcoming class event that starts before the code expires (so the twin can be used)."""
    exp = dt.datetime.fromisoformat(expires_iso.replace("Z", "+00:00"))
    ups = sorted((e for e in events if is_class(e["name"]) and dt.datetime.fromisoformat(e["start"].replace("Z", "+00:00")) > now), key=lambda e: e["start"])
    for e in ups:
        if dt.datetime.fromisoformat(e["start"].replace("Z", "+00:00")) <= exp:
            return e
    return None


def luma_create_twin(luma, code: str, event_id: str, expires_iso: str) -> str:
    end = dt.datetime.fromisoformat(expires_iso.replace("Z", "+00:00")).astimezone(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%S.000Z")
    d = luma.call("/coupons/admin/create", body={"code": code, "currency": None, "remaining_count": 1, "percent_off": 100, "cents_off": None,
                                                 "event_ticket_type_api_id": None, "valid_start_at": None, "valid_end_at": end,
                                                 "owner": "event", "event_api_id": event_id}, auth=True)
    return d["coupon"]["api_id"]


def luma_delete(luma, coupon_api_id: str) -> None:
    luma.call("/coupons/admin/delete", body={"api_id": coupon_api_id}, auth=True)


def luma_used(luma, event_id: str, coupon_api_id: str) -> bool:
    for _scope, c in luma._coupons(event_id):
        if c["api_id"] == coupon_api_id:
            return bool(c.get("used_count"))
    return False


# ---- WhatsApp (through the sender) ----------------------------------------------------------------------------------
def queue_whatsapp(deliveries: list[dict]) -> dict:
    """-> {"queued": [hash], "skipped": {hash: reason}, "retry": [hash]} from the container script; never starts or kills a daemon."""
    r = subprocess.run([DOCKER, *QUEUE_CMD], input=json.dumps({"deliveries": deliveries}), capture_output=True, text=True, timeout=300)
    if r.returncode != 0:
        log(f"queue script failed rc={r.returncode} {r.stderr.strip()[-200:]}")
        return {"queued": [], "skipped": {}, "retry": [d["hash"] for d in deliveries]}
    return json.loads(r.stdout)


# ---- main -----------------------------------------------------------------------------------------------------------
def run(worker=worker_post, luma=None, queue=queue_whatsapp, now: dt.datetime | None = None, date: str | None = None) -> dict:
    now = now or dt.datetime.now(dt.timezone.utc)
    summary = {"issued": 0, "queued": 0, "luma_twins": 0, "voided_luma": 0, "voided_stripe": 0, "skipped_delivery": 0}
    # Luma history decides who is a first-timer: if it cannot be read, issue nothing (fail closed, next run retries).
    try:
        past = luma_events(luma, "past")
        future = luma_events(luma, "future")
        guests = luma_paid_guests(luma, past)
    except SystemExit:
        log("luma history unreadable: nothing issued")
        return {**summary, "error": "luma_unreadable"}
    body = {"dry_run": False, "luma_paid": guests, "luma_buyers": guests}
    if date:
        body["date"] = date
    res = worker("/api/ci/promo2-run", body)
    if not res.get("ok"):
        log(f"worker not ok: {res.get('error')}")
        return {**summary, "error": res.get("error")}
    summary["issued"] = res.get("issued", 0)
    log(f"class {res.get('date')}: candidates={res.get('candidates')} eligible={res.get('eligible')} issued={res.get('issued')} skipped={res.get('skipped')} email={res.get('email')}")

    for v in res.get("void_luma", []):
        try:
            luma_delete(luma, v["luma"]["coupon_api_id"])
            summary["voided_luma"] += 1
        except SystemExit:
            log(f"luma delete failed {v['hash'][:8]}")
    for o in res.get("luma_open", []):
        try:
            if luma_used(luma, o["luma"]["event_api_id"], o["luma"]["coupon_api_id"]):
                a = worker("/api/ci/promo2-ack", {"hash": o["hash"], "luma_redeemed": True})
                summary["voided_stripe"] += 1 if a.get("voided_stripe") else 0
        except SystemExit:
            log(f"luma check failed {o['hash'][:8]}")

    todo = res.get("deliveries", [])
    for d in todo:
        if not d.get("luma"):
            ev = next_class_event(future, now, d["expires_at"])
            if ev:
                try:
                    cid = luma_create_twin(luma, d["code"], ev["id"], d["expires_at"])
                    d["luma"] = {"event_api_id": ev["id"], "coupon_api_id": cid}
                    d["luma_event_date"] = ev["date"]
                    worker("/api/ci/promo2-ack", {"hash": d["hash"], "luma": d["luma"]})
                    summary["luma_twins"] += 1
                except SystemExit:
                    log(f"luma twin failed {d['hash'][:8]}")
        else:
            d["luma_event_date"] = next((e["date"] for e in future if e["id"] == d["luma"]["event_api_id"]), None)
    if todo:
        q = queue(todo)
        for h in q.get("queued", []):
            worker("/api/ci/promo2-ack", {"hash": h, "queued": True})
        for h, why in q.get("skipped", {}).items():
            worker("/api/ci/promo2-ack", {"hash": h, "give_up": True})
            summary["skipped_delivery"] += 1
            log(f"delivery given up {h[:8]}: {why}")
        summary["queued"] = len(q.get("queued", []))
    log(f"done {json.dumps(summary)}")
    return summary


def main() -> int:
    mod, sess_path = (None, None)
    try:
        if os.environ.get("LUMA_SESSION") and os.path.exists(LUMA_HELPER):
            mod, sess_path = load_luma()
        else:
            log("no Luma session or helper: nothing issued (Luma history decides who is a first-timer)")
            return 1
        run(luma=mod, date=(sys.argv[1] if len(sys.argv) > 1 else None))
        return 0
    finally:
        if sess_path:
            os.unlink(sess_path)


if __name__ == "__main__":
    sys.exit(main())
