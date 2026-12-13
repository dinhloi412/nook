#!/usr/bin/env python3
"""Export a standalone, read-only filament gallery. No credentials or API required."""
import argparse
from contextlib import closing
import base64
import datetime
import json
import mimetypes
from pathlib import Path
import sqlite3

ROOT = Path(__file__).resolve().parents[1]


def export_collection(database: Path, storage: Path, output: Path, owner: str | None = None) -> dict:
    with closing(sqlite3.connect(database.resolve().as_uri() + '?mode=ro', uri=True)) as db:
        db.row_factory = sqlite3.Row
        db.execute('BEGIN')
        if owner is None:
            owners = db.execute('SELECT id FROM nook_users').fetchall()
            if len(owners) != 1:
                raise ValueError('Specify --owner when the database does not have exactly one account.')
            owner = owners[0]['id']
        elif not db.execute('SELECT id FROM nook_users WHERE id = ?', (owner,)).fetchone():
            raise ValueError('Owner account not found.')
        collection = db.execute("SELECT id FROM _collections WHERE name = 'nook_spools'").fetchone()['id']
        # Only these fields may leave the private database.
        rows = db.execute('SELECT id, name, brand, material, color, colorName, photo FROM nook_spools WHERE owner = ? ORDER BY position', (owner,)).fetchall()
        spools = []
        for row in rows:
            spool = {key: row[key] for key in ('name', 'brand', 'material', 'color', 'colorName')}
            spool['photo'] = None
            if row['photo']:
                photo = (storage / collection / row['id'] / row['photo']).resolve()
                if not photo.is_relative_to(storage.resolve()):
                    raise ValueError('Unexpected photo path.')
                mime = mimetypes.guess_type(photo.name)[0]
                if mime not in ('image/jpeg', 'image/png', 'image/webp'):
                    raise ValueError('Unsupported photo format.')
                spool['photo'] = 'data:' + mime + ';base64,' + base64.b64encode(photo.read_bytes()).decode('ascii')
            spools.append(spool)
    data = {'exportedAt': datetime.datetime.now(datetime.timezone.utc).isoformat(), 'spools': spools}
    # Escape HTML delimiters, including </script>, in JSON embedded inside HTML.
    payload = json.dumps(data, ensure_ascii=False, separators=(',', ':')).replace('&', '\\u0026').replace('<', '\\u003c').replace('>', '\\u003e')
    template = (ROOT / 'landing/index.html').read_text()
    if template.count('__NOOK_PUBLIC_DATA__') != 1:
        raise ValueError('Invalid landing template.')
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_text(template.replace('__NOOK_PUBLIC_DATA__', payload), encoding='utf-8')
    return data


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--database', type=Path, default=ROOT / 'backend/pb_data/data.db')
    parser.add_argument('--storage', type=Path, default=ROOT / 'backend/pb_data/storage')
    parser.add_argument('--output', type=Path, default=ROOT / 'exports/filament/index.html')
    parser.add_argument('--owner')
    args = parser.parse_args()
    try:
        data = export_collection(args.database, args.storage, args.output, args.owner)
    except (OSError, ValueError, sqlite3.Error) as error:
        parser.exit(1, f'Export failed: {error}\n')
    print(f'Exported {len(data["spools"])} spools to {args.output.resolve()} ({args.output.stat().st_size:,} bytes).')
