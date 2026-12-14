import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import app


class SecondBrainTests(unittest.TestCase):
    def setUp(self):
        self.temp_dir = tempfile.TemporaryDirectory()
        self.db_path = Path(self.temp_dir.name) / "brain.sqlite3"
        self.db_patch = patch.object(app, "DB_PATH", self.db_path)
        self.db_patch.start()
        app.initialize()

    def tearDown(self):
        self.db_patch.stop()
        self.temp_dir.cleanup()

    def test_create_search_update_delete_note(self):
        note = app.create_note(
            {"title": "Project idea", "content": "Build a personal knowledge garden", "tags": "work, ideas"}
        )
        self.assertEqual(note["tags"], ["work", "ideas"])
        self.assertEqual([item["id"] for item in app.search_notes("knowledge")], [note["id"]])

        updated = app.update_note(
            note["id"], {"title": "Updated idea", "content": "A searchable knowledge garden", "tags": ["ideas"]}
        )
        self.assertEqual(updated["title"], "Updated idea")
        self.assertEqual(app.search_notes("personal"), [])
        self.assertEqual(len(app.search_notes("searchable")), 1)

        self.assertTrue(app.delete_note(note["id"]))
        self.assertIsNone(app.get_note(note["id"]))
        self.assertFalse(app.delete_note(note["id"]))

    def test_rejects_empty_or_oversized_notes(self):
        with self.assertRaises(ValueError):
            app.create_note({"title": "", "content": "text"})
        with self.assertRaises(ValueError):
            app.create_note({"title": "x" * 201, "content": "text"})
        with self.assertRaises(ValueError):
            app.create_note({"title": "Title", "content": " "})

    def test_no_matching_notes_does_not_call_ai(self):
        with patch.object(app, "search_notes", return_value=[]), patch.object(
            app.urllib.request, "urlopen"
        ) as urlopen:
            result = app.answer_question("What is in my notes?")
        urlopen.assert_not_called()
        self.assertEqual(result["sources"], [])
        self.assertIn("couldn't find", result["answer"])

    def test_local_answer_includes_cited_source(self):
        note = app.create_note({"title": "Tea", "content": "I like green tea in the morning."})

        class FakeResponse:
            def __enter__(self):
                return self

            def __exit__(self, *_args):
                return False

            def read(self):
                return json.dumps({"response": "You like green tea in the morning. [1]"}).encode()

        with patch.object(app.urllib.request, "urlopen", return_value=FakeResponse()):
            result = app.answer_question("What tea do I like?")
        self.assertIn("[1]", result["answer"])
        self.assertEqual(result["sources"][0]["id"], note["id"])

    def test_rejects_invalid_model_citations(self):
        app.create_note({"title": "Tea", "content": "I like green tea."})

        class FakeResponse:
            def __enter__(self):
                return self

            def __exit__(self, *_args):
                return False

            def read(self):
                return json.dumps({"response": "Your note says coffee. [9]"}).encode()

        with patch.object(app.urllib.request, "urlopen", return_value=FakeResponse()):
            with self.assertRaisesRegex(RuntimeError, "invalid citation"):
                app.answer_question("What tea?")


if __name__ == "__main__":
    unittest.main()
