"""Benchmark, 11 Dec 2026: the shipping Swift engine (hkcli batch) vs Google Input Tools (Hindi), on the test sets of the
20 Nov benchmark (run_benchmark_v1_1.py) plus Wikipedia names. Every set is also split by whether the expected word is
in the Navees lexicon (out/lexicon_v1.tsv.gz, the same 263,282 spellings as the shipping model).
Usage: python3 scripts/bench_2026_12.py   (writes out/benchmark_2026-12-11.json; new Google answers go to
models/google_cache_2026-12.json, the 20 Nov cache is only read)"""
import csv, gzip, json, os, random, re, subprocess, sys, time, unicodedata, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT + '/scripts')
from devanagari import normalize, group_key
T = f'{ROOT}/out/testsets'
HKCLI = f'{ROOT}/mac/.build/release/hkcli'
PUNCT = re.compile('^[\\s\\.,;:!?"\'()\\[\\]{}।॥‘’“”–—\\-/]+|[\\s\\.,;:!?"\'()\\[\\]{}।॥‘’“”–—\\-/]+$')
DEV = re.compile('^[ऀ-ॣ०-ॿ]+$')
rnd = random.Random(2026)

# ---- Google Input Tools (cached)
OLD = f'{ROOT}/models/google_cache.json'; NEW = f'{ROOT}/models/google_cache_2026-12.json'
gcache = json.load(open(OLD, encoding='utf-8'))
newc = json.load(open(NEW, encoding='utf-8')) if os.path.exists(NEW) else {}
gcache.update(newc)
def _fetch(r, itc='hi-t-i0-und'):
    url = 'https://inputtools.google.com/request?' + urllib.parse.urlencode({'text': r, 'itc': itc, 'num': 5, 'cp': 0, 'cs': 1, 'ie': 'utf-8', 'oe': 'utf-8'})
    for a in range(4):
        try:
            with urllib.request.urlopen(url, timeout=20) as f: j = json.loads(f.read().decode('utf-8'))
            if j[0] == 'SUCCESS': return j[1][0][1] if j[1] else []
        except Exception: time.sleep(1.5 * (a + 1))
    return None
def gfetch(words):
    todo = [w for w in dict.fromkeys(words) if w not in gcache]
    def job(w):
        res = _fetch(w); time.sleep(0.25)        # polite: about 8 requests a second over 2 workers
        if res is not None: gcache[w] = res; newc[w] = res
    with ThreadPoolExecutor(2) as ex: list(ex.map(job, todo))
    json.dump(newc, open(NEW, 'w', encoding='utf-8'), ensure_ascii=False)
    print('google: fetched', len(todo), file=sys.stderr)
def google(r): return [unicodedata.normalize('NFC', x) for x in gcache.get(r.lower(), [])]

# ---- Navees (the Swift engine that ships), in one batch per profile
def navees(queries):
    """queries: list of (roman, prev, 'h'|'s'); prev None = no context, '' = sentence start"""
    uniq = list(dict.fromkeys(queries))
    inp = ''.join(f"{r}\t{'-' if p is None else ('^' if p == '' else p)}\t{pr}\n" for r, p, pr in uniq)
    out = subprocess.run([HKCLI, 'batch', f'{ROOT}/mac/model'], input=inp, capture_output=True, text=True).stdout.splitlines()
    assert len(out) == len(uniq), (len(out), len(uniq))
    res = {}
    for q, line in zip(uniq, out):
        f = line.split('\t')
        res[q] = [re.sub(r':[-0-9.e]+$', '', x) for x in (f[1].split(' ') if len(f) > 1 and f[1] else [])]
    return res

# ---- lexicon
lex = set()
with gzip.open(f'{ROOT}/out/lexicon_v1.tsv.gz', 'rt', encoding='utf-8') as f:
    for r in csv.DictReader(f, delimiter='\t'): lex.add(normalize(r['word']))

def score(c, exp):
    ek = group_key(exp); ks = [group_key(x) for x in c]
    return (int(bool(c) and c[0] == exp), int(bool(ks) and ks[0] == ek), int(exp in c[:3]), int(ek in ks[:3]))
def nkey(w): return group_key(w.replace('़', '\x00')).replace('\x00', '़')
def nscore(c, exp):
    k = nkey(exp); ks = [nkey(x) for x in c]
    return (int(bool(ks) and ks[0] == k), int(k in ks[:3]))
def agg(rows, nuqta=False):
    n = len(rows)
    if not n: return {'n': 0}
    if nuqta: return {'n': n, 'nuqta@1': round(sum(r[0] for r in rows) / n * 100, 1), 'nuqta@3': round(sum(r[1] for r in rows) / n * 100, 1)}
    return {'n': n, 'strict@1': round(sum(r[0] for r in rows) / n * 100, 1), 'tolerant@1': round(sum(r[1] for r in rows) / n * 100, 1),
            'strict@3': round(sum(r[2] for r in rows) / n * 100, 1), 'tolerant@3': round(sum(r[3] for r in rows) / n * 100, 1)}
out = {}
def report(name, items, ours, goog, nuqta=False):
    """items: list of (roman, expected, prev, profile)"""
    f = nscore if nuqta else score
    rec = {'in_lexicon': sum(1 for x in items if x[1] in lex)}
    for who, get in (('navees', lambda x: ours[(x[0], x[2], x[3])]), ('google', lambda x: google(x[0]))):
        s = [(f(get(x), x[1]), x[1] in lex) for x in items]
        rec[who] = agg([a for a, _ in s], nuqta)
        rec[who + '_in_lex'] = agg([a for a, i in s if i], nuqta)
        rec[who + '_out_of_lex'] = agg([a for a, i in s if not i], nuqta)
    out[name] = rec
    k1 = 'nuqta@1' if nuqta else 'strict@1'; k3 = 'nuqta@3' if nuqta else 'strict@3'
    print(f"{name:40s} n={len(items):5d} inlex={rec['in_lexicon']:5d} | navees {rec['navees'][k1]:5.1f} / {rec['navees'][k3]:5.1f} | google {rec['google'][k1]:5.1f} / {rec['google'][k3]:5.1f}", flush=True)

# ---- test sets (the same samples as 20 Nov where the data is here)
words = [(r['roman'].lower(), normalize(r['expected']), r['source']) for r in csv.DictReader(open(f'{T}/02_general_words.tsv', encoding='utf-8'), delimiter='\t')
         if r['roman'].isascii() and r['roman'].isalpha()]
wg = words[:]; rnd.shuffle(wg); wg = wg[:2000]
sents = []
for r in csv.DictReader(open(f'{T}/01_general_sentences.tsv', encoding='utf-8'), delimiter='\t', quoting=csv.QUOTE_NONE):
    if not r.get('expected') or not r.get('roman'): continue
    rt = [x for x in (PUNCT.sub('', t) for t in r['roman'].split()) if x]
    nt = [x for x in (PUNCT.sub('', t) for t in normalize(r['expected']).split()) if x]
    if len(rt) == len(nt): sents.append(list(zip(rt, nt)))
random.Random(7).shuffle(sents); sents = sents[:300]
sent_items = []
for s in sents:
    prev = ''
    for r, e in s:
        if r.isascii() and r.isalpha() and DEV.match(e): sent_items.append((r.lower(), e, prev, 's'))
        prev = e if DEV.match(e) else None
hind = list(csv.DictReader(open(f'{T}/03_hindustani_words.tsv', encoding='utf-8'), delimiter='\t'))
hard = list(csv.DictReader(open(f'{T}/04_hard_words.tsv', encoding='utf-8'), delimiter='\t'))
names = [(r['roman'], normalize(r['expected']), None, 'h') for r in csv.DictReader(open(f'{T}/06_wiki_names.tsv', encoding='utf-8'), delimiter='\t')]

sets = {}
sets['general words (2,000 sample)'] = [(r, e, None, 's') for r, e, _ in wg]
for src in ('Dakshina', 'AK-Freq', 'AK-NEF', 'AK-NEI'):
    sets[f'  words from {src}'] = [(r, e, None, 's') for r, e, s in wg if s == src]
sets['general sentences (300, word by word, with context)'] = sent_items
for st in ('roman_nuqta_style', 'roman_plain_style', 'roman_short_vowels'):
    sets[f'hindustani words / {st[6:]}'] = [(h[st], normalize(h['expected_hindustani']), None, 'h') for h in hind]
for cat in ('cluster', 'regional_or_rare', 'proper_noun'):
    sets[f'hard words / {cat}'] = [(h['roman'], normalize(h['expected']), None, 'h') for h in hard if h['category'].startswith(cat)]
sets['NEW: Wikipedia names (Ladakh, Kashmir, Azamgarh, Ballia, Gorakhpur, Urdu poets)'] = names

allq = [(x[0], x[2], x[3]) for v in sets.values() for x in v]
ours = navees(allq)
gfetch([x[0] for x in allq])
for name, items in sets.items():
    report(name, items, ours, google, nuqta=name.startswith('hindustani'))
json.dump(out, open(f'{ROOT}/out/benchmark_2026-12-11.json', 'w'), ensure_ascii=False, indent=1)
