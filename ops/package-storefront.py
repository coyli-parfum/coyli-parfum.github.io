#!/usr/bin/env python3
"""Build a static release without Git metadata, admin tools, tests or archives.

Run from any directory: python3 ops/package-storefront.py /tmp/catalog-release.tar.gz
Does not upload, configure DNS, or change a running website.
"""
import argparse
import hashlib
import io
import json
from pathlib import Path
import subprocess
import tarfile

def build(output):
    root = Path(__file__).resolve().parents[1]
    output = Path(output).resolve()
    revision = subprocess.check_output(['git', 'rev-parse', 'HEAD'], cwd=root, text=True).strip()
    names = subprocess.check_output(['git', 'ls-files', '-z'], cwd=root).decode().split('\0')
    extensions = {'.html', '.css', '.js', '.json', '.webmanifest', '.png', '.jpg', '.jpeg', '.webp', '.svg', '.ico', '.ttf', '.woff', '.woff2'}
    files = []
    for name in filter(None, names):
        path = Path(name)
        if any(part.startswith('.') for part in path.parts):
            continue
        if path.parts[0] in {'ops', 'tests', 'node_modules'} or name in {'admin.html', 'icon-options.html'}:
            continue
        if path.suffix.lower() not in extensions:
            continue
        source = root / path
        if source.is_symlink() or not source.is_file() or root not in source.resolve().parents:
            raise ValueError(f'Unsafe source: {name}')
        # A release must match its recorded commit, not uncommitted edits.
        blob = subprocess.check_output(['git', 'hash-object', '--', name], cwd=root, text=True).strip()
        committed = subprocess.check_output(['git', 'rev-parse', f'HEAD:{name}'], cwd=root, text=True).strip()
        if blob != committed:
            raise ValueError(f'Uncommitted storefront change: {name}')
        files.append(name)
    required = {'index.html', 'catalog.json', 'manifest.webmanifest', 'live-stock.js', 'app-experience.js'}
    if not required.issubset(files):
        raise ValueError('Missing storefront entry points')
    catalog = json.loads((root / 'catalog.json').read_text())
    ids = [row['id'] for row in catalog]
    if len(set(ids)) != len(ids):
        raise ValueError('Duplicate product IDs')
    manifest = {'revision': revision, 'files': {name: hashlib.sha256((root/name).read_bytes()).hexdigest() for name in sorted(files)}}
    # Exclusive creation prevents accidental replacement of an existing release.
    with output.open('xb') as handle, tarfile.open(fileobj=handle, mode='w:gz') as archive:
        for name in sorted(files):
            data = (root/name).read_bytes()
            entry = tarfile.TarInfo(name); entry.size = len(data); entry.mode = 0o644
            archive.addfile(entry, io.BytesIO(data))
        data = (json.dumps(manifest, ensure_ascii=False, indent=2)+'\n').encode()
        entry = tarfile.TarInfo('release-manifest.json'); entry.size = len(data); entry.mode = 0o644
        archive.addfile(entry, io.BytesIO(data))
    print(json.dumps({'revision': revision, 'files': len(files), 'products': len(catalog), 'bytes': output.stat().st_size}))

if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('output')
    build(parser.parse_args().output)
