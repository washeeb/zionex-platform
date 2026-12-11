"""Build the Composer package file of a release: dist/zionex-platform-<version>.zip.

Apps that keep the platform inside their own repository (the Suite, so client servers and its CI need no GitHub
access) read this file through a Composer "artifact" repository. It holds what `composer install` from Git would:
the committed files minus those marked export-ignore in .gitattributes, with the version written into composer.json
(an artifact has no tag to read it from).

    python scripts/composer_artifact.py 0.6.0 [--ref HEAD] [--out dist]
"""
import argparse, io, json, os, subprocess, sys, tarfile, zipfile

ap = argparse.ArgumentParser()
ap.add_argument('version')
ap.add_argument('--ref', default='HEAD')
ap.add_argument('--out', default='dist')
a = ap.parse_args()
root = subprocess.run(['git', 'rev-parse', '--show-toplevel'], capture_output=True, text=True, check=True).stdout.strip()
tar = subprocess.run(['git', 'archive', '--format=tar', a.ref], cwd=root, capture_output=True, check=True).stdout
os.makedirs(os.path.join(root, a.out), exist_ok=True)
out = os.path.join(root, a.out, f'zionex-platform-{a.version}.zip')
n = 0
with tarfile.open(fileobj=io.BytesIO(tar)) as t, zipfile.ZipFile(out, 'w', zipfile.ZIP_DEFLATED) as z:
    for m in t.getmembers():
        if not m.isfile():
            continue
        data = t.extractfile(m).read()
        if m.name == 'composer.json':
            c = json.loads(data)
            c['version'] = a.version
            data = (json.dumps(c, indent=4, ensure_ascii=False) + '\n').encode()
        info = zipfile.ZipInfo(m.name, date_time=(2026, 1, 1, 0, 0, 0))  # fixed time: the same commit gives the same file
        info.external_attr = 0o644 << 16
        info.compress_type = zipfile.ZIP_DEFLATED
        z.writestr(info, data)
        n += 1
names = zipfile.ZipFile(out).namelist()
for must in ('composer.json', 'php/src/PlatformServiceProvider.php', 'php/database/migrations', 'php/config/zionex.php'):
    if not any(x == must or x.startswith(must + '/') for x in names):
        sys.exit(f'{out} is missing {must}')
if any(x.startswith(('packages/', 'php/tests/', '.github/')) for x in names):
    sys.exit(f'{out} holds files marked export-ignore')
print(f'{out}: {n} files, {os.path.getsize(out)} bytes')
