"""Export atlas assets from a private SQLite pack. Decklists require explicit opt-in."""
import gzip
import json
import re
import sqlite3
import sys
from pathlib import Path

pack = Path(sys.argv[1]).resolve()
include_decks = '--include-decks' in sys.argv[2:]
destination = Path(__file__).resolve().parents[1] / 'atlas'
with sqlite3.connect(pack.as_uri() + '?mode=ro', uri=True) as db:
    catalog = json.loads(gzip.decompress(db.execute(
        "SELECT value FROM metadata WHERE key='catalog'").fetchone()[0]))
    group = next(group for group in catalog if group['key'] == 'HOST100')
    prefix = group['path']
    assert re.fullmatch(r'releases/snapshot-\d{8}T\d{12}/', prefix)
    startup = {'network.json', 'scopes/all.json', 'usage-layout.json',
               'interaction-index-v1.json'}
    if include_decks:
        startup.update({'deck-card-index-v2.bin', 'auto-fill/index.json'})
        group['deckCardIndex'] = 'deck-card-index-v2.bin'
    else:
        group.pop('deckCardIndex', None)
    sizes = {}
    for path, blob in db.execute('SELECT path, gzip FROM assets ORDER BY path'):
        assert path.startswith(prefix)
        name = path[len(prefix):]
        deck_asset = include_decks and re.fullmatch(
            r'(?:decks/\d+\.json|auto-fill/\d+\.json\.gz)', name)
        if name not in startup and not deck_asset and not re.fullmatch(r'connections/all/\d+\.json', name):
            continue
        if name == 'network.json':
            network = json.loads(gzip.decompress(blob))
            for key in ('deckCardIndex', 'autoFillIndex'):
                network.pop(key, None)
            if include_decks:
                network['deckCardIndex'] = 'deck-card-index-v2.bin'
                network['autoFillIndex'] = 'auto-fill/index.json'
            blob = gzip.compress(json.dumps(network, separators=(',', ':'),
                                            ensure_ascii=False).encode(), mtime=0)
        target = destination / (path + '.gz')
        target.parent.mkdir(parents=True, exist_ok=True)
        if not target.exists() or target.read_bytes() != blob:
            target.write_bytes(blob)
        if name in startup:
            sizes[name] = len(blob)
    assert sizes.keys() == startup
    group['startupAssets'] = [{'path': name, 'bytes': size} for name, size in sizes.items()]
    (destination / 'color-catalog.json.gz').write_bytes(
        gzip.compress(json.dumps(catalog, separators=(',', ':')).encode(), mtime=0))
