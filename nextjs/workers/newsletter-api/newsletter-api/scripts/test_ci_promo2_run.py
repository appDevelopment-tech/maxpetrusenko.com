"""Job tests with stubs: no network, no Luma, no docker, no sender or daemon. Run: python3 -I scripts/test_ci_promo2_run.py"""
import datetime as dt
import importlib.util
import os
import unittest

spec = importlib.util.spec_from_file_location("job", os.path.join(os.path.dirname(os.path.abspath(__file__)), "ci-promo2-run.py"))
job = importlib.util.module_from_spec(spec)
spec.loader.exec_module(job)
NOW = dt.datetime(2026, 12, 12, 15, 0, tzinfo=dt.timezone.utc)
H = "b" * 64


class FakeLuma:
    CALENDAR = "cal-x"
    def __init__(self, used=False): self.created, self.deleted, self.used = [], [], used
    def paginate(self, path, params, auth=True):
        if path == "/calendar/get-items":
            if params["period"] == "past":
                return [{"event": {"api_id": "evt-p", "name": "Contact Improvisation (CI) Class Miami", "start_at": "2026-12-12T00:00:00.000Z"}}]
            return [{"event": {"api_id": "evt-n", "name": "Contact Improvisation (CI) Class Miami", "start_at": "2026-12-19T00:00:00.000Z"}},
                    {"event": {"api_id": "evt-late", "name": "Contact Improvisation (CI) Class Miami", "start_at": "2027-03-01T00:00:00.000Z"}}]
        return [{"approval_status": "approved", "name": "Lu", "email": "lu@x.com", "phone_number": "", "event_tickets": [{"amount": 2000}, {"amount": 0}, {"amount": 2000, "invalidated_at": "x"}]}]
    def call(self, path, params=None, body=None, auth=False):
        if path.endswith("create"):
            self.created.append(body); return {"coupon": {"api_id": "coup-1"}}
        self.deleted.append(body); return {}
    def _coupons(self, eid): return [("event", {"api_id": "coup-9", "used_count": 1 if self.used else 0})]


def worker_factory(res):
    calls = []
    def w(path, body, token=None):
        calls.append((path, body))
        return res if path.endswith("promo2-run") else {"ok": True, "voided_stripe": True}
    return w, calls


class Job(unittest.TestCase):
    def test_flow_creates_twin_queues_and_acks(self):
        d = {"hash": H, "name": "Ana", "phone": "+13055550101", "code": "CI-NEXT-ABC123", "expires_at": "2027-01-11T15:00:00.000Z", "class_date": "2026-12-11", "luma": None}
        w, calls = worker_factory({"ok": True, "date": "2026-12-11", "issued": 1, "deliveries": [d], "void_luma": [], "luma_open": []})
        luma = FakeLuma()
        s = job.run(worker=w, luma=luma, queue=lambda ds: {"queued": [x["hash"] for x in ds], "skipped": {}, "retry": []}, now=NOW)
        run_body = calls[0][1]
        self.assertFalse(run_body["dry_run"])
        self.assertEqual(run_body["luma_paid"], [{"name": "Lu", "email": "lu@x.com", "phone": "", "event_date": "2026-12-11", "amount_cents": 2000}])  # only the live paid ticket
        c = luma.created[0]
        self.assertEqual((c["percent_off"], c["remaining_count"], c["event_api_id"], c["code"]), (100, 1, "evt-n", "CI-NEXT-ABC123"))
        self.assertEqual(c["valid_end_at"], "2027-01-11T15:00:00.000Z")
        acks = [b for p, b in calls if p.endswith("ack")]
        self.assertIn({"hash": H, "luma": {"event_api_id": "evt-n", "coupon_api_id": "coup-1"}}, acks)
        self.assertIn({"hash": H, "queued": True}, acks)
        self.assertEqual((s["issued"], s["queued"], s["luma_twins"]), (1, 1, 1))

    def test_no_twin_when_next_class_is_after_expiry(self):
        ev = [{"id": "e", "name": "Class", "start": "2027-03-01T00:00:00.000Z", "date": "2027-02-28"}]
        self.assertIsNone(job.next_class_event(ev, NOW, "2027-01-11T15:00:00.000Z"))

    def test_luma_redemption_voids_stripe_and_stripe_redemption_deletes_twin(self):
        w, calls = worker_factory({"ok": True, "date": "d", "issued": 0, "deliveries": [], "void_luma": [{"hash": H, "luma": {"event_api_id": "evt-n", "coupon_api_id": "coup-5"}}],
                                   "luma_open": [{"hash": "c" * 64, "luma": {"event_api_id": "evt-n", "coupon_api_id": "coup-9"}}]})
        luma = FakeLuma(used=True)
        s = job.run(worker=w, luma=luma, queue=lambda ds: {}, now=NOW)
        self.assertEqual(luma.deleted, [{"api_id": "coup-5"}])
        self.assertIn(("/api/ci/promo2-ack", {"hash": "c" * 64, "luma_redeemed": True}), calls)
        self.assertEqual((s["voided_luma"], s["voided_stripe"]), (1, 1))

    def test_gives_up_on_undeliverable_and_stops_when_luma_is_unreadable(self):
        d = {"hash": H, "name": "A", "phone": "", "code": "C", "expires_at": "2027-01-11T15:00:00.000Z", "class_date": "x", "luma": {"event_api_id": "e", "coupon_api_id": "c"}}
        w, calls = worker_factory({"ok": True, "date": "d", "issued": 0, "deliveries": [d], "void_luma": [], "luma_open": []})
        job.run(worker=w, luma=FakeLuma(), queue=lambda ds: {"queued": [], "skipped": {H: "no usable phone"}, "retry": []}, now=NOW)
        self.assertIn(("/api/ci/promo2-ack", {"hash": H, "give_up": True}), calls)
        class Broken(FakeLuma):
            def paginate(self, *a, **k): raise SystemExit(1)
        w2, calls2 = worker_factory({"ok": True})
        s = job.run(worker=w2, luma=Broken(), queue=lambda ds: {}, now=NOW)
        self.assertEqual(s["error"], "luma_unreadable")
        self.assertEqual(calls2, [])  # nothing issued on a guess


if __name__ == "__main__":
    unittest.main()
