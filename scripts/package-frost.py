"""Create unsigned, offline x64 candidates. No network publication or installation."""

import argparse
from datetime import datetime, timezone
import hashlib
import json
import os
from pathlib import Path
import struct
import subprocess
import sys
import tarfile
import tempfile
import zipfile

ROOT = Path(__file__).resolve().parents[1]
PRODUCT = "烬誓 · 霜港"
HOST = {"linux": "linux", "win32": "windows"}.get(sys.platform)
VERIFY = r"""
const asar = require("@electron/asar");
const fs = require("node:fs"), assert = require("node:assert/strict");
const bundle = process.argv[1];
const identity = JSON.parse(asar.extractFile(bundle, "package.json").toString("utf8"));
const original = require("./package.json");
for (const key of ["name", "version", "main", "productName"]) assert.equal(identity[key], original[key], key);
const expected = ["main.js","preload.js","classic.html",...require("./scripts/build-frost.js")];
for (const file of expected) {
  assert(asar.extractFile(bundle, file).equals(fs.readFileSync(file)), file);
}
const list = asar.listPackage(bundle).map(n=>n.replaceAll("\\","/"));
assert(!list.some(f=>/\.(zip|tar\.gz)$|^\/(dist|artifacts|tests)\/|Showcase\.html/i.test(f)));
console.log("Archive matches", expected.length, "runtime inputs and includes", list.length, "entries");
"""


def verify(condition, reason):
    if not condition:
        raise ValueError(reason)


def sha(stream):
    digest = hashlib.sha256()
    for chunk in iter(lambda: stream.read(1 << 20), b""):
        digest.update(chunk)
    return digest.hexdigest()


def digest(path):
    with path.open("rb") as stream:
        return sha(stream)


def check_executable(path, windows):
    with path.open("rb") as stream:
        header = stream.read(64)
        if windows:
            verify(header[:2] == b"MZ", "Missing PE header")
            stream.seek(struct.unpack_from("<I", header, 60)[0])
            verify(stream.read(6) == b"PE\x00\x00\x64\x86", "Unexpected Windows architecture")
        else:
            verify(header[:5] == b"\x7fELF\x02" and header[18:20] == b"\x3e\x00", "Expected x86-64 ELF")
            verify(path.stat().st_mode & 0o111, "Missing executable bit")


def archive(folder, target, windows):
    # Electron's demo app is redundant and never ships in the game archive.
    entries = {}
    for path in sorted(folder.rglob("*")):
        verify(not path.is_symlink(), f"Unexpected symlink {path}")
        if path.is_file():
            relpath = path.relative_to(folder).as_posix()
            if relpath != "resources/default_app.asar":
                entries["FrostHarbor/" + relpath] = path
    checks = {name: digest(path) for name, path in entries.items()}
    if windows:
        with zipfile.ZipFile(target, "w", zipfile.ZIP_DEFLATED, compresslevel=6) as z:
            for name, path in entries.items():
                z.write(path, name)
        with zipfile.ZipFile(target) as z:
            verify(z.namelist() == list(entries), "Unexpected ZIP contents")
            for name in checks:
                with z.open(name) as stream:
                    verify(sha(stream) == checks[name], name)
    else:
        with tarfile.open(target, "w:gz", compresslevel=6) as tar:
            for name, path in entries.items():
                tar.add(path, arcname=name, recursive=False)
        with tarfile.open(target, "r:gz") as tar:
            visited = []
            for entry in tar:
                verify(entry.isfile(), "Expected files only")
                visited.append(entry.name)
                with tar.extractfile(entry) as stream:
                    verify(sha(stream) == checks[entry.name], entry.name)
            verify(visited == list(entries), "Unexpected tar contents")
    print(target, len(entries), "verified files,", target.stat().st_size, "bytes")


def build(platform, destination, stage):
    windows = platform == "windows"
    short = "win" if windows else "linux"
    out = stage / short
    command = [
        "node", "node_modules/electron-builder/cli.js", "--" + short, "dir", "--x64",
        "--publish=never", "--config.directories.output=" + out.relative_to(ROOT).as_posix(),
        f"--config.{short}.executableName=FrostHarbor",
    ]
    if windows:
        # Keep the original profile name inside app.asar. Only the title
        # of the Windows binary changes, so existing saves remain visible.
        command += ["--config.win.signExecutable=false", "--config.productName=" + PRODUCT]
    electron = os.environ.get("FROST_" + platform.upper() + "_ELECTRON")
    if platform == HOST and not electron:
        electron = "node_modules/electron/dist"
    if electron:
        version = json.loads(Path("node_modules/electron/package.json").read_text(encoding="utf-8"))["version"]
        verify((Path(electron) / "version").read_text().strip() == version, "Wrong Electron runtime")
        command.append("--config.electronDist=" + Path(electron).as_posix())
    subprocess.run(command, check=True)
    folder = out / (short + "-unpacked")
    executable = "FrostHarbor.exe" if windows else "FrostHarbor"
    check_executable(folder / executable, windows)
    if windows:
        subprocess.run(["node", "scripts/verify-frost-resources.js", str(folder / executable), PRODUCT],
                       check=True)
    asar = folder / "resources/app.asar"
    for name in ["LICENSE.electron.txt", "LICENSES.chromium.html", "locales/zh-CN.pak",
                 "resources.pak", "icudtl.dat", "resources/app.asar"]:
        verify((folder / name).is_file(), f"Missing {name}")
    subprocess.run(["node", "-e", VERIFY, str(asar)], check=True)
    system = "Windows" if windows else "Linux"
    intro = ("Windows x64　解压整个文件夹，双击 FrostHarbor.exe。请保留同目录中的全部资源。"
             if windows else "Linux x64　解压后打开 FrostHarbor 目录，运行 ./" + executable + "。需要图形桌面。")
    subprocess.run(["node", "scripts/handbook", str(folder)], check=True)
    guide = (ROOT / "docs/desktop-guide.md").read_text(encoding="utf-8")
    start = (
        guide.splitlines()[0].lstrip("# ") + "　v" + json.loads((ROOT / "package.json").read_text(encoding="utf-8"))["version"] + "\n\n" + intro
        + "\n使用键盘、鼠标与支持 WebGL 2 的显卡。本压缩包中的程序未签名。"
        + "\n\n首次进港　按 1 至 7 选兵器，空格试招，按 Enter 确认。按 F1 查看接下来的任务。"
        + "\n风旗来信　回港按 Shift + M。按 P 签随队令，按 Shift + P 放飞信隼。"
        + "\n风旗会猎　Shift + T 配旗出猎。按 Z 掷旗和收旗，首航送达并立起猎旗台后按 C 移旗。"
        + "\n沉帆海岬　三地会猎首胜后可以挑战吞帆鳐。按 F9 在会猎战报中打开「走位与追影」。"
        + "\n三旗远猎　从会猎进入航图，三地各用一面旗。瞄准绿灯投旗，点亮六盏并通关可得传说订制券。"
        + "\n织旗坊　在猎旗台手绘旗帜，右键拆线，Ctrl + S 保存。"
        + "\n营造与扩建　按 F6 进南堤，按 N 自绘房屋与庭院。点一座民居或工坊按 U 查看升级。"
        + "\n经营难度　南堤左上可选安居或标准。安居模式减慢火险增长，施工时暂缓入夜。"
        + "\n亲自守仓　按 F6 进南堤，按 Y 建常平仓，再回街区按 B。"
        + "\n逐户粮历　按 O 进城政厅，在治城令里选过冬推演，查看两岸每户的粮水和税收。"
        + "\n换机续玩　先在旧电脑回到霜港，按 Esc → 存档管理 → 导出存档。"
        + "\n把 JSON 文件复制到新电脑，点东码头右上角的「导入存档」，核对角色与物资后再确认。"
        + "\n本地进度不会随下载自动转移。请把备份存放在游戏目录以外，妥善保管。"
        + "\n图文手册　双击 FrostHarbor-Guide.html，按 / 搜索，点击图片放大。请保留旁边的 screenshots 文件夹。"
        + "\n\n" + guide
    )
    (folder / "START-HERE.txt").write_text(start, encoding="utf-8-sig")
    filename = "FrostHarbor-" + system + "-x64" + (".zip" if windows else ".tar.gz")
    archive(folder, destination / filename, windows)
    return destination / filename


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("systems", nargs="*", metavar="linux|windows")
    parser.add_argument("--archives-only", action="store_true",
                        help="Keep verified archives and checksums without unpacked build trees")
    args = parser.parse_args()
    systems = args.systems or [HOST]
    if len(set(systems)) != len(systems) or not set(systems) <= {"linux", "windows"}:
        parser.error("Choose linux and/or windows")
    os.chdir(ROOT)
    base = ROOT / "artifacts" / "pc"
    base.mkdir(parents=True, exist_ok=True)
    prefix = datetime.now(timezone.utc).strftime("%Y%m%d-%H%M%S-")
    destination = Path(tempfile.mkdtemp(dir=base, prefix=prefix))
    if args.archives_only:
        with tempfile.TemporaryDirectory(dir=destination, prefix="stage-") as temporary:
            files = [build(platform, destination, Path(temporary)) for platform in systems]
    else:
        files = [build(platform, destination, destination) for platform in systems]
    (destination / "SHA256SUMS.txt").write_text(
        "".join(f"{digest(path)}  {path.name}\n" for path in files), encoding="ascii"
    )
    print("Verified PC candidate", destination)


if __name__ == "__main__":
    main()
