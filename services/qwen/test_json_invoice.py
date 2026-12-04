import unittest

from json_invoice import parse_json


class ParseJsonTest(unittest.TestCase):
    def test_reads_a_fenced_object(self) -> None:
        parsed = parse_json('```json\n{"clientName":"Acme","items":[]}\n```')
        self.assertEqual(parsed["clientName"], "Acme")

    def test_rejects_text_without_an_object(self) -> None:
        with self.assertRaises(ValueError):
            parse_json("I could not find an invoice.")

    def test_rejects_a_list(self) -> None:
        with self.assertRaises(ValueError):
            parse_json("[1, 2]")


if __name__ == "__main__":
    unittest.main()
