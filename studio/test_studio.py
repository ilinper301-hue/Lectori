import os
import shutil
import tempfile
import threading
import unittest
from pathlib import Path
from unittest.mock import patch

import studio as s


class StudioTest(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        root = Path(temp.name)
        for file in ("index.html", "sw.js"):
            shutil.copy(s.ROOT / file, root)
        shutil.copytree(s.ROOT / "audio", root / "audio")
        changes = patch.multiple(s, ROOT=root, DATA=root)
        changes.start()
        self.addCleanup(changes.stop)
        self.wav = (root / "audio/letras/r.wav").read_bytes()

    def test_dictionary(self):
        for text, expected in {"ge": "xe", "gi": "xi", "je": "xe", "ji": "xi", "ex": "eks"}.items():
            self.assertEqual(s.phonetic("silaba", text), expected)
        for text, expected in zip("ra rra bra ar güi gui ci cha ña".split(),
                                  "ra rra bra ar ɡwi ɡi θi tʃa ɲa".split()):
            self.assertEqual(s.phonetic("silaba", text), expected)
        self.assertEqual(s.phonetic("palabra", "pero"), "ˈpero")
        self.assertEqual(s.phonetic("palabra", "perro"), "ˈperro")
        self.assertIn("Sí, es el ratón", s.ROWS["audio/textos/224.wav"]["text"])

    def test_generation(self):
        name = "audio/silabas/rra.wav"
        job = dict(name=name, voice="prueba", speed=.9, ipa="rra")
        with patch.object(s, "api", return_value=(self.wav, "5")) as api:
            s.generate(job)
            s.generate(job)
            api.assert_called_once()
            self.assertEqual(api.call_args.args[1]["text"], '"/rra/"')
            self.assertEqual(api.call_args.args[1]["model_id"], "eleven_v4")
        take = s.catalog()["rows"][name]["takes"][0]["id"]
        dest = s.ROOT / name
        if dest.exists():
            dest.unlink()  # Solo dentro de la copia temporal.
        before = (s.ROOT / "sw.js").read_text()
        s.install()
        self.assertEqual(before, (s.ROOT / "sw.js").read_text())
        s.choose(name, take)
        s.install()
        self.assertIn('"silabas/rra"', (s.ROOT / "index.html").read_text())
        self.assertTrue((s.ROOT / name).read_bytes().startswith(b"RIFF"))
        after = (s.ROOT / "sw.js").read_text()
        self.assertNotEqual(before, after)
        s.install()
        self.assertEqual(after, (s.ROOT / "sw.js").read_text())

    def test_browser(self):
        from playwright.sync_api import sync_playwright
        server = s.HTTPServer(("127.0.0.1", 0), s.Handler)
        with patch.dict(os.environ, ELEVENLABS_VOICE_ID=""), patch.object(s, "HOST", "127.0.0.1:" + str(server.server_port)), patch.object(s, "KEY", None):
            threading.Thread(target=server.serve_forever, daemon=True).start()
            self.addCleanup(server.server_close)
            self.addCleanup(server.shutdown)
            with sync_playwright() as pw:
                browser = pw.chromium.launch(executable_path=shutil.which("chromium"))
                page = browser.new_page(viewport={"width":390, "height":844})
                page.set_default_timeout(5000)
                page.goto("http://" + s.HOST)
                page.wait_for_selector("#list button")
                self.assertEqual(page.input_value("#ipa"), "ra")
                page.fill("#search", "rra")
                self.assertEqual(page.input_value("#ipa"), "rra")
                page.set_input_files("#upload", str(s.ROOT / "audio/letras/r.wav"))
                page.get_by_text("Aprobar", exact=True).click()
                page.wait_for_selector("text=Quitar aprobación")
                self.assertFalse(page.evaluate("document.body.scrollWidth > innerWidth"))
                page.locator("audio").last.evaluate("a=>a.play()")
                page.select_option("#type", "palabra")
                page.fill("#search", "perro")
                page.locator('#list button[data-key="audio/palabras/perro.wav"]').click()
                self.assertEqual(page.input_value("#ipa"), "ˈperro")
                with patch.object(s, "KEY", "simulada"), patch.object(s, "api", return_value=(self.wav, "7")) as api:
                    page.reload()
                    page.wait_for_selector("#list button")
                    self.assertEqual(page.input_value("#voice"), s.DEFAULT_VOICE)
                    self.assertEqual(page.locator("#voices option:checked").inner_text(), "Sara Martin - Gentle and Layered")
                    page.on("dialog", lambda dialog: dialog.accept())
                    page.click("#phon")
                    page.wait_for_selector("text=Toma lista para revisar.")
                    self.assertIn(s.DEFAULT_VOICE, api.call_args.args[0])
                    self.assertEqual(api.call_args.args[1]["text"], '"/ra/"')
                browser.close()


if __name__ == "__main__":
    unittest.main()
