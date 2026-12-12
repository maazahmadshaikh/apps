"""Held-out names: people in English Wikipedia categories that have a Hindi Wikipedia article.
Pairs (English title word, Hindi title word) where both titles have the same number of words."""
import json, re, sys, time, urllib.parse, urllib.request, unicodedata
UA = {'User-Agent': 'NaveesKeyboardBenchmark/1.0 (transliteration accuracy test)'}
def api(params):
    url = 'https://en.wikipedia.org/w/api.php?' + urllib.parse.urlencode({**params, 'format': 'json', 'formatversion': 2})
    for a in range(3):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=30) as f: return json.load(f)
        except Exception as e: time.sleep(2 + 2 * a)
    return {}
CATS = sys.argv[1:]
rows = []
for cat in CATS:
    titles = []; cont = {}
    while True:
        j = api({'action': 'query', 'list': 'categorymembers', 'cmtitle': 'Category:' + cat, 'cmnamespace': 0, 'cmlimit': 500, **cont})
        titles += [m['title'] for m in j.get('query', {}).get('categorymembers', [])]
        if 'continue' in j and len(titles) < 1500: cont = {'cmcontinue': j['continue']['cmcontinue']}
        else: break
    for i in range(0, len(titles), 50):
        j = api({'action': 'query', 'titles': '|'.join(titles[i:i + 50]), 'prop': 'langlinks', 'lllang': 'hi', 'lllimit': 500})
        for p in j.get('query', {}).get('pages', []):
            for ll in p.get('langlinks', []):
                rows.append((cat, p['title'], ll['title']))
        time.sleep(0.5)
    print(cat, len(titles), 'articles', sum(1 for r in rows if r[0] == cat), 'with Hindi', file=sys.stderr)
strip = lambda t: re.sub(r'\s*\(.*?\)', '', t).replace(',', ' ').split()
pairs = {}
for cat, en, hi in rows:
    e, h = strip(en), strip(unicodedata.normalize('NFC', hi))
    if len(e) != len(h): continue
    for a, b in zip(e, h):
        a = unicodedata.normalize('NFKD', a).encode('ascii', 'ignore').decode().lower()
        if not a.isalpha() or len(a) < 2 or not re.fullmatch('[ऀ-ॿ]+', b): continue
        pairs.setdefault((a, b), (cat, en, hi))
for (a, b), (cat, en, hi) in pairs.items():
    print(f'{a}\t{b}\t{cat}\t{en}\t{hi}')
