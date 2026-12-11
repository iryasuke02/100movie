import unittest

from main import healthz, normalize_search


class BackendBasicsTest(unittest.TestCase):
    def test_health_endpoint_payload(self):
        self.assertEqual(
            healthz(),
            {"status": "ok", "service": "100movie-api"},
        )

    def test_persian_arabic_letters_are_normalized(self):
        self.assertEqual(
            normalize_search("كريم يونس"),
            "کریم یونس",
        )

    def test_persian_digits_are_normalized(self):
        self.assertEqual(
            normalize_search("قسمت ۱۲"),
            "قسمت 12",
        )


if __name__ == "__main__":
    unittest.main()
