import importlib.util
from contextlib import closing
import json
from pathlib import Path
import sqlite3
import tempfile
import unittest

spec = importlib.util.spec_from_file_location('export_landing', Path(__file__).with_name('export-landing.py'))
exporter = importlib.util.module_from_spec(spec)
spec.loader.exec_module(exporter)


class ExportTests(unittest.TestCase):
    def test_only_public_fields_and_owner_photos_are_exported(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            database = root / 'data.db'
            with closing(sqlite3.connect(database)) as db, db:
                db.executescript('''CREATE TABLE nook_users(id TEXT);
                INSERT INTO nook_users VALUES ('owner'), ('other');
                CREATE TABLE _collections(id TEXT, name TEXT);
                INSERT INTO _collections VALUES ('collection', 'nook_spools');
                CREATE TABLE nook_spools(id TEXT, owner TEXT, name TEXT, brand TEXT, material TEXT, color TEXT, colorName TEXT, photo TEXT, position INTEGER, price INTEGER, notes TEXT);
                ''')
                db.execute('INSERT INTO nook_spools VALUES (?,?,?,?,?,?,?,?,?,?,?)', ('spool','owner','</script><img onerror=alert(1)>','Brand','PLA','#abcdef','Blue','photo.jpg',0,987654,'PRIVATE_NOTE'))
                db.execute('INSERT INTO nook_spools VALUES (?,?,?,?,?,?,?,?,?,?,?)', ('other-spool','other','OTHER_OWNER','Brand','PLA','#abcdef','Blue','',0,123456,'OTHER_NOTE'))
            photo = root / 'storage/collection/spool/photo.jpg'
            photo.parent.mkdir(parents=True)
            photo.write_bytes(b'example photo bytes')
            output = root / 'out/index.html'
            with self.assertRaises(ValueError):
                exporter.export_collection(database, root / 'storage', output)
            result = exporter.export_collection(database, root / 'storage', output, 'owner')
            self.assertEqual(len(result['spools']), 1)
            self.assertEqual(set(result['spools'][0]), {'name','brand','material','color','colorName','photo'})
            self.assertTrue(result['spools'][0]['photo'].startswith('data:image/jpeg;base64,'))
            html = output.read_text()
            self.assertNotIn('PRIVATE_NOTE', html)
            self.assertNotIn('OTHER_OWNER', html)
            self.assertNotIn('987654', html)
            self.assertNotIn('</script><img onerror', html)
            payload = html.split('<script id="collection-data" type="application/json">')[1].split('</script>')[0]
            self.assertEqual(json.loads(payload), result)


if __name__ == '__main__':
    unittest.main()
