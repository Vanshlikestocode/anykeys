"""PDMX scores -> train/val/heldout events; MusicNet solo piano (Beethoven, Schubert) -> performance test."""
import re, os, io, glob, pickle, tarfile, csv, random, collections
import pandas as pd, numpy as np, mido
from common import *
R = 'data/raw/'
# Composers who died before 1926. Ambiguous surnames need a first name. Beethoven and Schubert are deliberately absent.
NAMES = r"""(?:j\.?\s*s\.?\s*|johann sebastian |carl philipp e\w+ |c\.?p\.?e\.?\s*)bach|^bach\b|\bbach$|bach,? j|h[aä]e?ndel|scarlatti|vivaldi|purcell|rameau|couperin|telemann|pachelbel|corelli|buxtehude|
mozart|haydn|clementi|czerny|kuhlau|diabelli|mendelssohn|chopin|schumann|liszt|brahms|tchaikovsky|tschaikowsky|grieg|dvo[rř][aá]k|mo?ussorgsky|borodin|balakirev|c[eé]sar franck|bizet|saint-sa[eë]ns|
faur[eé]|debussy|satie|scriabin|alb[eé]niz|granados|joplin|macdowell|burgm[uü]ller|stephen heller|gottschalk|alkan|offenbach|rossini|bellini|donizetti|richard wagner|bruckner|smetana|stephen c?\.? ?foster|gluck|
dussek|l[iy]adov|arensky|max reger|william byrd|dowland|frescobaldi|sweelinck|daquin|pergolesi|cimarosa|moszkowski|gurlitt|reinecke|von weber|o'?carolan|^carolan|niel gow|nathaniel gow|william marshall|susato|playford"""
WL = re.compile(NAMES.replace('\n', ''), re.I)
BAN = re.compile(r"beethov|bethov|schubert|john williams|zimmer|einaudi|yiruma|hisaishi|undertale|zelda|pokemon|disney|anime|minecraft|sheeran|beatles|barry|kwan|remix|\bjazz\b|rampage|in the style|hommage|homage|variations? on|clara", re.I)

def midi_notes(blob):
    m = mido.MidiFile(file=io.BytesIO(blob), clip=True); t = 0; out = []
    if m.length > 1500: return []
    for x in m:
        t += x.time
        if x.type == 'note_on' and x.velocity and x.channel != 9: out.append((t, x.note))
    return out
def job(a):
    k, blob = a
    try: T, C = events(midi_notes(blob), .012)
    except Exception: return None
    return (k, T, C) if len(T) >= 80 else None

if __name__ == '__main__':
    df = pd.read_csv(R + 'pdmx/PDMX.csv', low_memory=False)
    n0 = len(df)
    df = df[df['subset:no_license_conflict'] & df['subset:all_valid'] & (df['is_best_unique_arrangement'])]
    df = df[df.n_notes.between(100, 12000) & df.tracks.astype(str).str.fullmatch(r'[0-7](-[0-7])*')]
    cn = df.composer_name.fillna('').astype(str)
    tail = df.title.fillna('').astype(str).str.extract(r' - ([^-]+)$')[0].fillna('')      # "Piece - Composer"
    cn = cn.where(cn.str.contains(WL), tail)
    alltext = df[['song_name', 'title', 'subtitle', 'artist_name', 'composer_name']].fillna('').astype(str).agg(' '.join, axis=1)
    keep = cn.str.contains(WL) & ~alltext.str.contains(BAN)
    df = df[keep].copy(); cn = cn[keep]
    df['comp'] = cn.str.findall(WL).str[0].str.lower()
    print('PDMX', n0, '-> selected', len(df)); print(df.comp.value_counts().head(40).to_dict()); print(df.license.value_counts().to_dict())
    meta = {r.mid[2:]: (r.comp, str(r.title), r.license) for r in df.itertuples()}
    blobs = []
    with tarfile.open(R + 'pdmx/mid.tar.gz') as tf:
        for x in tf:
            k = x.name.removeprefix('./')
            if k in meta: blobs.append((k, tf.extractfile(x).read()))
    print('midis', len(blobs))
    res = [r for r in map(job, blobs) if r]
    print('parsed', len(res))
    # test performances
    mm = {r['id']: r for r in csv.DictReader(open(R + 'musicnet/meta.csv'))}
    test = []
    for f in glob.glob(R + 'musicnet/labels/**/*.csv', recursive=True):
        i = os.path.basename(f)[:-4]; m = mm.get(i)
        if not m or m['ensemble'] != 'Solo Piano' or m['composer'] not in ('Beethoven', 'Schubert', 'Bach'): continue
        d = pd.read_csv(f); T, C = events(list(zip(d.start_time / 44100, d.note)), .04)
        test.append(dict(id=i, composer=m['composer'], piece=m['composition'], mov=m['movement'], T=T, C=C))
    bach = [t for t in test if t['composer'] == 'Bach']; test = [t for t in test if t['composer'] != 'Bach']
    print('test performances', len(test), sum(len(t['T']) for t in test))
    tg = set(g for t in test for g in grams(t['C'][:, 0]))
    # hidden Beethoven/Schubert under other names, or quotations: drop.  Dedupe near-identical pieces too.
    tr, drop, dup, seen = [], 0, 0, {}
    random.Random(0).shuffle(res)
    for k, T, C in res:
        G = grams(C[:, 0]); s = set(G)
        if sum(g in tg for g in s) >= 3: drop += 1; continue
        own = collections.Counter(seen[g] for g in s if g in seen).most_common(1)
        if own and own[0][1] > .5 * max(1, len(s)): dup += 1; continue
        for g in s: seen.setdefault(g, k)
        tr.append(dict(id=k, composer=meta[k][0], piece=meta[k][1], license=meta[k][2], T=T, C=C))
    # held-out pieces: hash by title words so versions of one piece stay together; drop train pieces sharing music with them
    key = lambda p: re.sub(r'[^a-z0-9]', '', p['piece'].lower())[:24]
    ks = sorted(set(map(key, tr))); random.Random(1).shuffle(ks); hk = set(ks[:len(ks) // 20]); 
    held = [p for p in tr if key(p) in hk]; hg = set(g for p in held for g in grams(p['C'][:, 0]))
    train = [p for p in tr if key(p) not in hk and sum(g in hg for g in set(grams(p['C'][:, 0]))) < 3]
    train += [dict(b, license='cc-by-4.0 MusicNet') for b in bach if sum(g in hg for g in set(grams(b['C'][:, 0]))) < 3]
    val, held = held[::2], held[1::2]
    print(dict(dropped_like_test=drop, duplicates=dup, train=len(train), val=len(val), held=len(held), train_presses=sum(len(p['T']) for p in train)))
    print(collections.Counter(p['composer'] for p in train).most_common(30))
    os.makedirs('data/proc', exist_ok=True)
    pickle.dump(dict(train=train, val=val, held=held, test=test), open('data/proc/all.pkl', 'wb'))
