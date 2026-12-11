#!/usr/bin/env python3
"""promo2_queue: queue ONE WhatsApp DM per first-timer "next class free" code through the sender (Max 2026-12-10).

Called by ci-promo2-run.py on the mini (docker exec -i wa-ci python3 .../promo2_queue.py), JSON on stdin:
  {"deliveries": [{"hash","name","phone","code","expires_at","class_date","luma"}]}
prints {"queued": [hash], "skipped": {hash: reason}, "retry": [hash]}. skipped = never deliverable (give up),
retry = try again next run (no plan yet, or no existing chat: automated lanes never open a chat).

Only appends items to today's plan file (same shape as dayof_reminder.py); the normal sender sends them under its own
caps, quiet hours (not_after) and review_gate. Never sends, never starts, stops or kills a sender or the sync daemon.
Idempotent: ext prefix promo2-<hash>. Nothing printed contains a name, phone or code.
"""
from __future__ import annotations

import datetime as dt
import fcntl
import json
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
sys.path.insert(0, os.path.dirname(HERE))

ET = None
SITE = "https://miamicontactimprov.com/fundamentals"
PREFIX = "promo2-"
MONTHS_RU = ["января", "февраля", "марта", "апреля", "мая", "июня", "июля", "августа", "сентября", "октября", "ноября", "декабря"]
CYR = re.compile(r"[а-яё]", re.I)


def expiry_label(expires_iso: str, lang: str) -> str:
    from zoneinfo import ZoneInfo
    d = dt.datetime.fromisoformat(expires_iso.replace("Z", "+00:00")).astimezone(ZoneInfo("America/New_York"))
    return f"{d.day} {MONTHS_RU[d.month - 1]}" if lang == "RU" else f"{d:%b} {d.day}"


def text_for(lang: str, first: str, code: str, expires_iso: str, twin: bool) -> str:
    until = expiry_label(expires_iso, lang)
    if lang == "RU":
        hi = f"{first}, привет!" if first else "привет!"
        also = " работает и на luma." if twin else ""
        return (f"{hi} спасибо, что заглянул(а) на первое занятие. следующее бесплатно: код {code}, 100% скидка на один билет, "
                f"действует до {until} (30 дней). вводи при оплате:{also}\n{SITE}")
    hi = f"hey {first}!" if first else "hey!"
    also = " it works on luma too." if twin else ""
    return (f"{hi} thanks for coming to your first class. your next one is free: code {code}, 100% off one ticket, "
            f"good until {until} (30 days). enter it at checkout.{also}\n{SITE}")


def first_name(name: str) -> str:
    n = (name or "").strip().split(" ")[0]
    return n[:20] if n and n.isprintable() else ""


def build_items(deliveries, plan_items, snap, dnm_phones, day, now, digits):
    """-> (items, queued, skipped, retry). Pure given its inputs."""
    items, queued, skipped, retry = [], [], {}, []
    have = {str(i.get("ext", "")) for i in plan_items}
    for d in deliveries:
        h = d["hash"]
        ext = f"{PREFIX}{h[:16]}"
        if ext in have:
            queued.append(h)  # already in the plan from an earlier run
            continue
        ph = digits(d.get("phone") or "")
        if len(ph) < 10:
            skipped[h] = "no usable phone"
            continue
        if ph in dnm_phones:
            skipped[h] = "do-not-message"
            continue
        if snap is None or not snap.has_history(ph):
            retry.append(h)  # automated lanes never open a chat
            continue
        lang = "RU" if CYR.search(d.get("name") or "") else "EN"
        first = first_name(d.get("name") or "")
        items.append({"key": ext, "lane": "attendee", "kind": "dm", "name": (d.get("name") or "")[:40], "first": first, "lang": lang, "phone": ph,
                      "jid": f"{ph}@s.whatsapp.net", "text": text_for(lang, first, d["code"], d["expires_at"], bool(d.get("luma"))),
                      "crm_page": None, "attendee_page": None, "email": None, "msg_type": "invite", "touch_type": "attendee-promo2",
                      "attendee_new_chat": False, "checked_after": now.isoformat(), "ext": ext, "not_after": "20:30",
                      "title": f"first-timer next class free · {day:%b} {day.day}"})
        queued.append(h)
    return items, queued, skipped, retry


def main(argv=None) -> int:
    from zoneinfo import ZoneInfo
    import attendees
    import review_gate
    import wa_snapshot
    now = dt.datetime.now(ZoneInfo("America/New_York"))
    day = now.date()
    payload = json.load(sys.stdin)
    plan_path = os.path.join(attendees.MSG, f"plan-{day}.json")
    deliveries = payload.get("deliveries", [])
    if not os.path.exists(plan_path):
        print(json.dumps({"queued": [], "skipped": {}, "retry": [d["hash"] for d in deliveries]}))
        return 0
    snap = wa_snapshot.take()
    dnm = attendees.load_dnm()
    dnm_phones = {attendees.digits(p) for p in (dnm or {}).get("phones", {})}
    with open(plan_path + ".lock", "w") as lk:
        fcntl.flock(lk, fcntl.LOCK_EX)
        plan = json.load(open(plan_path))
        items, queued, skipped, retry = build_items(deliveries, plan["items"], snap, dnm_phones, day, now, attendees.digits)
        if items:
            ev = {"start": dt.datetime.combine(day, dt.time(19, 0), tzinfo=ZoneInfo("America/New_York")), "link": SITE, "links": [SITE]}
            review_gate.review_items(items, snap, ev, send_day=day, log=lambda *a, **k: None)
            nb = max(now + dt.timedelta(minutes=2), now.replace(hour=10, minute=0, second=0, microsecond=0)).strftime("%H:%M")
            for i in items:
                i["not_before"] = nb
            bak = plan_path + ".bak-promo2"
            if not os.path.exists(bak):
                import shutil
                shutil.copy(plan_path, bak)
            plan["items"] = plan["items"] + items
            tmp = plan_path + ".tmp-promo2"
            json.dump(plan, open(tmp, "w"), indent=1, ensure_ascii=False)
            os.replace(tmp, plan_path)
    print(json.dumps({"queued": queued, "skipped": skipped, "retry": retry}))
    return 0


if __name__ == "__main__":
    sys.exit(main())
