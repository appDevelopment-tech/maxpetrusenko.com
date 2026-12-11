"""promo2_queue + bot copy tests. Pure: no sender, no daemon, no kill/process/send calls. Run: python3 tests/test_promo2_queue_20261210.py"""
import datetime as dt
import os
import sys
import unittest

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(HERE))
import promo2_queue as q  # noqa: E402

NOW = dt.datetime(2026, 12, 12, 10, 0)
D = {"hash": "a" * 64, "name": "Ana Ruiz", "phone": "+1 305 555 0101", "code": "CI-NEXT-ABC123", "expires_at": "2027-01-11T15:00:00.000Z", "class_date": "2026-12-11", "luma": None}
digits = lambda s: "".join(c for c in s if c.isdigit())


class Snap:
    def __init__(self, known): self.known = known
    def has_history(self, ph): return ph in self.known


class Q(unittest.TestCase):
    def test_text_is_accurate_and_has_one_url(self):
        t = q.text_for("EN", "Ana", "CI-NEXT-ABC123", D["expires_at"], False)
        self.assertIn("first class", t); self.assertIn("30 days", t); self.assertIn("CI-NEXT-ABC123", t)
        self.assertEqual(t.count("http"), 1)
        self.assertNotIn("second class is free", t.lower())
        r = q.text_for("RU", "Аня", "CI-NEXT-ABC123", D["expires_at"], True)
        self.assertIn("30 дней", r); self.assertIn("luma", r); self.assertEqual(r.count("http"), 1)

    def test_queues_for_existing_chat_only(self):
        items, queued, skipped, retry = q.build_items([D], [], Snap({"13055550101"}), set(), NOW.date(), NOW, digits)
        self.assertEqual(queued, [D["hash"]]); self.assertEqual(len(items), 1)
        self.assertEqual(items[0]["lane"], "attendee"); self.assertFalse(items[0]["attendee_new_chat"]); self.assertEqual(items[0]["not_after"], "20:30")
        _, queued, skipped, retry = q.build_items([D], [], Snap(set()), set(), NOW.date(), NOW, digits)
        self.assertEqual((queued, skipped, retry), ([], {}, [D["hash"]]))  # no chat: retry, never open a chat

    def test_skips_opt_out_and_bad_phone_and_is_idempotent(self):
        _, _, skipped, _ = q.build_items([D], [], Snap({"13055550101"}), {"13055550101"}, NOW.date(), NOW, digits)
        self.assertEqual(skipped[D["hash"]], "do-not-message")
        _, _, skipped, _ = q.build_items([{**D, "phone": "12"}], [], Snap(set()), set(), NOW.date(), NOW, digits)
        self.assertIn("phone", skipped[D["hash"]])
        items, queued, *_ = q.build_items([D], [{"ext": f"promo2-{'a' * 16}"}], Snap({"13055550101"}), set(), NOW.date(), NOW, digits)
        self.assertEqual((items, queued), ([], [D["hash"]]))


if __name__ == "__main__":
    unittest.main()
