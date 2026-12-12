"""Urdu benchmark, 11 Dec 2026: the shipping Swift Urdu engine (hkcli ubatch --urdu) vs Google Input Tools Urdu
(ur-t-i0-und) on the Aksharantar Urdu TEST split (data/aksharantar_ur/urd_test.json; the typing model was trained on
the train split only). Same sample as the 20 Nov benchmark: no IndicCorp rows, ASCII letters only, shuffled with
seed 7, first 2,000. Known/unknown split against urdu/lexicon_ur_v1.tsv.gz. Writes out/benchmark_ur_2026-12-11.json."""
import collections, csv, gzip, json, os, random, re, subprocess, sys, time, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT + '/urdu/scripts')
from urdu import normalize, group_key
rs = [json.loads(l) for l in open(f'{ROOT}/data/aksharantar_ur/urd_test.json', encoding='utf-8')]
allrows = [(r['english word'].lower(), normalize(r['native word']), r['source']) for r in rs
           if r['source'] != 'IndicCorp' and r['english word'].isascii() and r['english word'].isalpha()]
random.Random(7).shuffle(allrows)
words = allrows[:2000]
lex = set()
with gzip.open(f'{ROOT}/urdu/lexicon_ur_v1.tsv.gz', 'rt', encoding='utf-8') as f:
    for r in csv.DictReader(f, delimiter='\t'): lex.add(normalize(r['word']))
# Navees
uniq = list(dict.fromkeys(r for r, _, _ in words))
o = subprocess.run([f'{ROOT}/mac/.build/release/hkcli', 'ubatch', f'{ROOT}/mac/model', '--urdu'],
                   input=''.join(f'{r}\t-\n' for r in uniq), capture_output=True, text=True).stdout.splitlines()
assert len(o) == len(uniq)
nav = {q: [re.sub(r':[-0-9.e]+$', '', x) for x in (l.split('\t')[1].split(' ') if '\t' in l and l.split('\t')[1] else [])] for q, l in zip(uniq, o)}
# Google (cached in models/google_cache_ur_2026-12.json)
CACHE = f'{ROOT}/models/google_cache_ur_2026-12.json'
g = json.load(open(CACHE, encoding='utf-8')) if os.path.exists(CACHE) else {}
def fetch(r):
    url = 'https://inputtools.google.com/request?' + urllib.parse.urlencode({'text': r, 'itc': 'ur-t-i0-und', 'num': 5, 'cp': 0, 'cs': 1, 'ie': 'utf-8', 'oe': 'utf-8'})
    for a in range(4):
        try:
            with urllib.request.urlopen(url, timeout=20) as f: j = json.loads(f.read().decode('utf-8'))
            if j[0] == 'SUCCESS': g[r] = j[1][0][1] if j[1] else []; break
        except Exception: time.sleep(1.5 * (a + 1))
    time.sleep(0.25)
with ThreadPoolExecutor(2) as ex: list(ex.map(fetch, [r for r in uniq if r not in g]))
json.dump(g, open(CACHE, 'w', encoding='utf-8'), ensure_ascii=False)
goo = {r: [normalize(x) for x in g.get(r, [])] for r in uniq}
def agg(rows):
    n = len(rows)
    return {'n': n} | ({k: round(100 * sum(x[i] for x in rows) / n, 1) for i, k in enumerate(('strict@1', 'tolerant@1', 'strict@3', 'tolerant@3'))} if n else {})
def sc(c, gold):
    gk = group_key(gold); ks = [group_key(x) for x in c]
    return (int(bool(c) and c[0] == gold), int(bool(ks) and ks[0] == gk), int(gold in c[:3]), int(gk in ks[:3]))
out = {'in_lexicon': sum(1 for _, gd, _ in words if gd in lex)}
for who, d in (('navees', nav), ('google', goo)):
    rows = [(sc(d[r], gd), gd in lex, src) for r, gd, src in words]
    out[who] = agg([a for a, _, _ in rows])
    out[who + '_in_lex'] = agg([a for a, i, _ in rows if i]); out[who + '_out_of_lex'] = agg([a for a, i, _ in rows if not i])
    for s in sorted(set(x[2] for x in rows)): out.setdefault('by_source', {}).setdefault(s, {})[who] = agg([a for a, _, src in rows if src == s])
json.dump(out, open(f'{ROOT}/out/benchmark_ur_2026-12-11.json', 'w'), ensure_ascii=False, indent=1)
print(json.dumps(out, ensure_ascii=False, indent=1))
