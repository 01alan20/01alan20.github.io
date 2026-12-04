"""Package and publish atlas assets; never imports the collector database or visitor decks."""
import argparse
import array
from concurrent.futures import ThreadPoolExecutor
from contextlib import closing
import gzip
import hashlib
import json
import os
from pathlib import Path
import re
import sqlite3
import sys

PROJECT=Path(__file__).resolve().parents[1]

def encoded(value):
    return json.dumps(value,ensure_ascii=False,separators=(',',':')).encode('utf-8')

def compact_network(data):
    for card in data['nodes']:
        commanders=card.get('commanders',{})
        card['commanderCount']=len(commanders)
        card['commanders']=dict(sorted(commanders.items(),key=lambda x:(-x[1],x[0]))[:10])
        card['tags']={}
    data['commanders']=[c for c in data['commanders'] if c['collected']]
    return data

def pack(source,destination):
    if any((parent/'.git').exists() for parent in [destination.parent,*destination.parents]):
        raise ValueError('Keep generated dataset packs outside Git repositories.')
    release=source.parent.name
    if not re.fullmatch(r'snapshot-\d{8}T\d{12}',release):raise ValueError('Choose a published snapshot data directory.')
    destination.parent.mkdir(parents=True,exist_ok=True)
    if destination.exists():
        with closing(sqlite3.connect(destination)) as db:
            row=db.execute("select value from metadata where key='complete'").fetchone()
            format_row=db.execute("select value from metadata where key='format'").fetchone()
            if row and row[0]==release and format_row and format_row[0]=='2':
                print('Reusing complete pack',destination,flush=True)
                return
        raise ValueError('Incomplete pack exists; choose a new output filename.')
    data=compact_network(json.loads((source/'network.json').read_text(encoding='utf-8')))
    catalog=json.loads((PROJECT/'color-groups.json').read_text(encoding='utf-8'))
    catalog=[dict(g,path='',available=False,collected=0,indexed=0) for g in catalog]
    catalog.append(dict(data['group'],key='HOST100',name='MTG Universe',path=f'releases/{release}/',available=True,collected=data['coverage']['collectedDecks'],indexed=data['coverage']['indexedDecks']))
    data['group']['name']='MTG Universe'
    jobs=[('network.json',encoded(data))]
    from build_interactions import build as build_interactions
    jobs.append(('interaction-index-v1.json',encoded(build_interactions(source))))
    from build_deck_index import encode as encode_deck_index
    jobs.append(('deck-card-index-v2.bin',encode_deck_index(json.loads(gzip.decompress((source/'deck-card-index.json.gz').read_bytes())))))
    scope=json.loads((source/'scopes/all.json').read_text(encoding='utf-8'))
    scope['tags']={k:dict(sorted(v.items(),key=lambda x:(-x[1],x[0]))[:8]) for k,v in scope.get('tags',{}).items()}
    jobs.append(('scopes/all.json',encoded(scope)))
    for filename in ['usage-layout.json','deck-card-index.json.gz']:
        jobs.append((filename,source/filename))
    for folder in ['decks','auto-fill','connections/all']:
        for path in sorted((source/folder).glob('*')):
            if path.is_file():jobs.append((path.relative_to(source).as_posix(),path))
    def compress(job):
        name,value=job
        raw=value.read_bytes() if isinstance(value,Path) else value
        if name.startswith('decks/'):
            decks=json.loads(raw)
            keep={'id','title','author','cards','commanders','source','updated','tags','bracket','warning'}
            raw=encoded([{k:v for k,v in d.items() if k in keep} for d in decks])
        media='application/octet-stream' if name.endswith('.gz') else 'application/json'
        if name=='deck-card-index-v2.bin':media='application/x-mtg-decks'
        if name.startswith('connections/all/'):
            pairs=sorted(json.loads(raw),key=lambda p:p[0]);values=array.array('I');last=0
            for card_id,count in pairs:
                values.append(card_id-last);values.append(count);last=card_id
            if sys.byteorder!='little':values.byteswap()
            raw=b'MTGP'+values.tobytes();media='application/x-mtg-pairs'
        return (f'releases/{release}/{name}',gzip.compress(raw,compresslevel=6,mtime=0),hashlib.sha256(raw).hexdigest(),len(raw),media)
    with closing(sqlite3.connect(destination)) as db:
        db.executescript('create table assets(path text primary key,gzip blob,sha256 text,raw_size integer,content_type text);create table metadata(key text primary key,value blob);')
        total=0
        with ThreadPoolExecutor(max_workers=6) as pool:
            for i,row in enumerate(pool.map(compress,jobs),1):
                db.execute('insert into assets values(?,?,?,?,?)',row);total+=len(row[1])
                if i%3000==0:print(f'Packed {i:,}/{len(jobs):,}; {total/1024**2:.1f} MiB compressed',flush=True)
        catalog[-1]['interactionIndex']='interaction-index-v1.json'
        catalog[-1]['deckCardIndex']='deck-card-index-v2.bin'
        startup=['network.json','usage-layout.json','scopes/all.json','interaction-index-v1.json','deck-card-index-v2.bin','auto-fill/index.json']
        prefix=f'releases/{release}/'
        catalog[-1]['startupAssets']=sorted([{'path':name,'bytes':4*((db.execute('select length(gzip) from assets where path=?',(prefix+name,)).fetchone()[0]+2)//3)+128} for name in startup],key=lambda a:-a['bytes'])
        db.execute('insert into metadata values(?,?)',('catalog',gzip.compress(encoded(catalog),compresslevel=6,mtime=0)))
        db.execute('insert into metadata values(?,?)',('format','2'))
        db.execute('insert into metadata values(?,?)',('complete',release))
        db.commit()
    print(f'Complete: {len(jobs):,} assets, {total/1024**2:.1f} MiB compressed; {data["coverage"]["collectedDecks"]:,} source decks',flush=True)

def upload(destination,env):
    from dotenv import load_dotenv
    import psycopg
    load_dotenv(env)
    password=os.environ.get('SUPABASE_DB_PASSWORD')
    if not password:raise ValueError('Set SUPABASE_DB_PASSWORD in your ignored local .env file.')
    with closing(sqlite3.connect(destination)) as packed:
        release=packed.execute("select value from metadata where key='complete'").fetchone()[0]
        count,total=packed.execute('select count(*),sum(length(gzip)) from assets').fetchone()
        if total>350*1024**2:raise ValueError('Compressed release exceeds the conservative Free database budget; do not upload.')
        catalog=packed.execute("select value from metadata where key='catalog'").fetchone()[0]
        with psycopg.connect(host=os.getenv('SUPABASE_DB_HOST','db.ayxhypsspfjiscujqwxn.supabase.co'),port=int(os.getenv('SUPABASE_DB_PORT','5432')),dbname='postgres',user=os.getenv('SUPABASE_DB_USER','postgres'),password=password,sslmode='require',connect_timeout=20) as db:
            db.execute((PROJECT/'supabase/schema.sql').read_text(encoding='utf-8'))
            if db.execute('select 1 from mtg_universe_private.releases where id=%s',(release,)).fetchone():raise ValueError('Release already exists; immutable releases cannot be overwritten.')
            db.execute('insert into mtg_universe_private.releases(id) values(%s)',(release,))
            print(f'Uploading {count:,} assets ({total/1024**2:.1f} MiB) to private atlas tables',flush=True)
            with db.cursor().copy('copy mtg_universe_private.assets(path,release_id,gzip,sha256,raw_size,content_type) from stdin with (format binary)') as copy:
                copy.set_types(['text','text','bytea','text','int8','text'])
                for i,row in enumerate(packed.execute('select * from assets'),1):
                    path,compressed,sha,size,media=row
                    copy.write_row((path,release,compressed,sha,size,media))
                    if i%5000==0:print(f'Uploaded {i:,}/{count:,}',flush=True)
            stored=db.execute('select count(*) from mtg_universe_private.assets where release_id=%s',(release,)).fetchone()[0]
            size=db.execute('select pg_database_size(current_database())').fetchone()[0]
            if stored!=count or size>450*1024**2:raise ValueError('Release verification or Free database capacity check failed; import rolled back.')
            # Make the entire release visible together, then update discovery.
            db.execute('update mtg_universe_private.releases set published=true where id=%s',(release,))
            db.execute('insert into mtg_universe_private.catalog(singleton,gzip) values(true,%s) on conflict(singleton) do update set gzip=excluded.gzip',(catalog,))
            db.commit()
            print(f'Published {release}; database {size/1024**2:.1f} MiB',flush=True)

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--source',type=Path,help='Published snapshot data directory')
    parser.add_argument('--pack',required=True,type=Path,help='Generated SQLite pack outside Git')
    parser.add_argument('--upload',action='store_true')
    parser.add_argument('--env',type=Path,default=Path('.env'))
    args=parser.parse_args()
    if args.source:pack(args.source.resolve(),args.pack.resolve())
    if args.upload:upload(args.pack.resolve(),args.env)
    if not args.source and not args.upload:parser.error('Choose --source, --upload, or both.')

if __name__=='__main__':main()
