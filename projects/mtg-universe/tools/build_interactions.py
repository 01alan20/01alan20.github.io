"""Exact top-20 previews: all map cards, ranking modes, and commander roles."""
from collections import Counter
import gzip,json
from pathlib import Path
import numpy as np

def rankings(rows,own,counts,total):
    if not rows:return [[],[],[]]
    a=np.asarray(rows,dtype=np.int64);ids=a[:,0];shared=a[:,1];other=counts[ids]
    def take(mask,scores=None):
        k=np.flatnonzero(mask)
        if not len(k):return []
        order=np.lexsort((ids[k],-shared[k])) if scores is None else np.lexsort((ids[k],-shared[k],-scores[k]))
        return [[int(ids[i]),int(shared[i])] for i in k[order[:20]]]
    played=take(np.ones(len(ids),dtype=bool))
    cosine=shared/np.sqrt(np.maximum(1,float(own)*np.maximum(other,1)))
    similar=take(shared>=3,cosine)
    if own>0:
        lift=(shared/float(own))/(np.maximum(other,1)/max(total,1))
        score=shared/np.sqrt(np.maximum(1,float(own)*np.maximum(other,1)))*np.maximum(0,np.log2(np.maximum(lift,1e-30)))*shared/(shared+12)
        distinctive=take((shared>=max(5,int(np.ceil(own*.005))))&(other>0)&(lift>1.1)&(score>0),score)
    else:distinctive=[]
    return [played,similar,distinctive]

def build(source):
    source=Path(source)
    n=json.loads((source/'network.json').read_text(encoding='utf-8'))
    basics={i for i,c in enumerate(n['nodes']) if c.get('basic')};length=len(n['nodes']);total=n['coverage']['collectedDecks'];del n
    scope=json.loads((source/'scopes/all.json').read_text(encoding='utf-8'));counts=np.zeros(length,dtype=np.int64)
    for i,count in scope['counts']:counts[i]=count
    del scope
    matrix=json.loads(gzip.decompress((source/'deck-card-index.json.gz').read_bytes()));presence=np.zeros(length,dtype=np.int64)
    for deck in matrix['decks']:presence[deck]+=1
    del matrix
    cards={}
    for i,path in enumerate((source/'connections/all').glob('*.json'),1):
        card=int(path.stem);rows=json.loads(path.read_text(encoding='utf-8'))
        cards[str(card)]=[int(presence[card]),*rankings(rows,counts[card],counts,total),None]
        if i%5000==0:print(f'Connection previews {i:,}',flush=True)
    manifest=json.loads((source/'auto-fill/index.json').read_text(encoding='utf-8'))
    for i,(card,entry) in enumerate(manifest['commanders'].items(),1):
        if card not in cards or entry['deckCount']<5:continue
        payload=json.loads(gzip.decompress((source/'auto-fill'/entry['path']).read_bytes()));counter=Counter()
        for deck in payload['decks']:
            counter.update(other for other,_ in deck['cards'] if other!=int(card) and other not in basics)
        own=len(payload['decks']);cards[card][4]=[own,*rankings(list(counter.items()),own,counts,total)]
        if i%500==0:print(f'Commander previews {i:,}',flush=True)
    return {'version':1,'deckCount':total,'cards':cards}

if __name__=='__main__':
    import argparse
    p=argparse.ArgumentParser();p.add_argument('--source',required=True,type=Path);p.add_argument('--output',required=True,type=Path);a=p.parse_args()
    result=build(a.source);a.output.parent.mkdir(parents=True,exist_ok=True);a.output.write_text(json.dumps(result,separators=(',',':')),encoding='utf-8')
    print('Ready',len(result['cards']),'cards;',a.output.stat().st_size,'JSON bytes',flush=True)
