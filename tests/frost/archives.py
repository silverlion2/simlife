"""Verify offline desktop archive metadata without starting Electron or contacting a registry."""

from datetime import datetime, timezone
import os
from pathlib import Path
import runpy
import tarfile
import tempfile
import unittest
from unittest.mock import patch
import zipfile

PACK = runpy.run_path(str(Path(__file__).resolve().parents[2] / "scripts/package-frost.py"))


class ArchiveChecks(unittest.TestCase):
    def setUp(self):
        scratch = tempfile.TemporaryDirectory()
        self.addCleanup(scratch.cleanup)
        self.out = Path(scratch.name)
        self.folder = self.out / "source"
        (self.folder / "resources").mkdir(parents=True)
        (self.folder / "resources/default_app.asar").write_bytes(b"exclude")
        self.program = self.folder / "FrostHarbor"
        self.program.write_bytes(b"offline")
        self.guide = self.folder / "开始游戏.txt"
        self.guide.write_text("霜港", encoding="utf-8")
        self.files = {"FrostHarbor/FrostHarbor", "FrostHarbor/开始游戏.txt"}

    @patch.dict(os.environ, {"SOURCE_DATE_EPOCH": "1723200001"})
    def test_archives_ignore_target_name_and_local_file_times(self):
        for windows in (True, False):
            checks = []
            for i in (1, 2):
                path = self.out / f"test-{i}.{'zip' if windows else 'tar.gz'}"
                self.program.chmod(0o700 if i == 1 else 0o755)
                self.guide.chmod(0o600 if i == 1 else 0o644)
                os.utime(self.guide, (i, i))
                PACK["archive"](self.folder, path, windows)
                checks.append(PACK["digest"](path))
            self.assertEqual(checks[0], checks[1])
            if windows:
                with zipfile.ZipFile(path) as z:
                    self.assertEqual(set(z.namelist()), self.files)
                    expected = datetime.fromtimestamp(1723200000, timezone.utc).timetuple()[:6]
                    for f in z.infolist():
                        self.assertEqual(f.date_time, expected)
                        self.assertEqual(f.compress_type, zipfile.ZIP_DEFLATED)
                    self.assertEqual(z.read("FrostHarbor/开始游戏.txt").decode(), "霜港")
            else:
                with tarfile.open(path) as tar:
                    self.assertEqual(set(tar.getnames()), self.files)
                    for f in tar.getmembers():
                        self.assertEqual((f.uname, f.gname, f.uid, f.gid), ("", "", 0, 0))
                        self.assertEqual(f.mtime, 1723200001)
                        if os.name != "nt":
                            self.assertEqual(f.mode, 0o755 if f.name.endswith("/FrostHarbor") else 0o644)

    @patch.dict(os.environ, {"SOURCE_DATE_EPOCH": "0"})
    def test_zip_uses_its_minimum_timestamp(self):
        path = self.out / "early.zip"
        PACK["archive"](self.folder, path, True)
        with zipfile.ZipFile(path) as z:
            self.assertEqual(z.infolist()[0].date_time, (1980, 1, 1, 0, 0, 0))

    def test_wrong_timestamps_are_rejected(self):
        for raw in ("-1", "4294967296", "today"):
            with patch.dict(os.environ, {"SOURCE_DATE_EPOCH": raw}), self.assertRaises(ValueError):
                PACK["source_time"]()

    def test_symlink_cannot_add_unrelated_data(self):
        try:
            (self.folder / "alias").symlink_to(self.guide)
        except (OSError, NotImplementedError):
            self.skipTest("Host does not allow symlinks")
        with self.assertRaisesRegex(ValueError, "Unexpected symlink"):
            PACK["archive"](self.folder, self.out / "bad.zip", True)


if __name__ == "__main__":
    unittest.main()
