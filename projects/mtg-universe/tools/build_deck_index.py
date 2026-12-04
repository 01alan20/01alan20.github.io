"""Lossless delta/varint representation of the published nonbasic deck index."""
import gzip,json
from pathlib import Path

def encode(payload):
    result=bytearray(b'MTGD')
    def number(n):
        while n>=128:result.append((n&127)|128);n>>=7
        result.append(n)
    assert payload['deckCount']==len(payload['decks'])
    number(payload['deckCount'])
    for deck in payload['decks']:
        number(len(deck));previous=0
        for card in deck:
            if card<previous:raise ValueError('Deck card IDs must be sorted')
            number(card-previous);previous=card
    return bytes(result)

if __name__=='__main__':
    import argparse
    p=argparse.ArgumentParser();p.add_argument('--source',required=True,type=Path);p.add_argument('--output',required=True,type=Path);a=p.parse_args()
    raw=encode(json.loads(gzip.decompress(a.source.read_bytes())));a.output.write_bytes(raw);print('Deck index raw MiB',round(len(raw)/1024**2,2),'gzip MiB',round(len(gzip.compress(raw,compresslevel=6))/1024**2,2))
