# Navees benchmark

This folder holds the accuracy tests behind the numbers on the [Navees page](../): the test lists, the scores and the scripts.

## Contents

- **`testsets/`:** the test words and sentences
  - `01_general_sentences.tsv`: Dakshina Hindi test sentences, romanised by native speakers. Google Research, CC BY-SA 4.0, https://github.com/google-research-datasets/dakshina
  - `02_general_words.tsv`: Aksharantar Hindi test split, human-annotated sources. AI4Bharat; manually collected part CC BY 4.0, mined parts CC0; https://huggingface.co/datasets/ai4bharat/Aksharantar
  - `03_hindustani_words.tsv` and `04_hard_words.tsv`: built from Navees's own word list (CC BY-SA 4.0, like the language packs)
  - `06_wiki_names.tsv`: names from English and Hindi Wikipedia article titles (CC BY-SA 4.0)
  - `07_aksharantar_urdu_sample.tsv`: the 2,000-word sample of the Aksharantar Urdu test split (AI4Bharat, licences as above)
- **`results/`:** every score in JSON, including the known/unknown-word split
- **`scripts/`:** the scripts that produced the scores

## Notes

- **Google's answers aren't published:** only the scores are.
- **The scripts need the Navees engine:** they run inside the Navees project, which isn't public. They are here to show exactly how each number was computed.
- **Metrics:** "strict" means the exact spelling; "tolerant" ignores nuqta, chandrabindu/anusvara and nasal-consonant spelling differences.

- **Navees:** the shipping Swift engine (`hkcli batch`, Mac build of 11 Dec, the same engine as iPhone build 1.0 (5)), Hindustani profile for names and nuqta words, Standard for general words
- **Google:** Google Input Tools Hindi transliteration (`hi-t-i0-und`), the public web service. Gboard's on-device model may differ
- **Script:** `scripts/bench_2026_12.py`
- **Raw numbers:** `results/benchmark_2026-12-11.json`

"Top-1" is the right spelling as the first suggestion; "top-3" is the right spelling in the first three. Nuqta sets count the nuqta as right or wrong, and ignore anusvara/chandrabindu differences.

| Test set | Size | In Navees lexicon | Navees top-1 / top-3 | Google top-1 / top-3 |
|---|---|---|---|---|
| General words (Dakshina + Aksharantar, 2,000 sample) | 2,000 | 1,418 | 62.3 / 77.6 | 62.7 / 80.0 |
| · Dakshina words | 887 | 829 | 74.3 / 88.0 | 70.3 / 87.7 |
| · Aksharantar frequent words | 699 | 296 | 52.1 / 70.7 | 57.2 / 76.7 |
| · Aksharantar NEF | 165 | 100 | 42.4 / 57.6 | 42.4 / 55.2 |
| · Aksharantar NEI | 249 | 193 | 61.4 / 73.5 | 64.7 / 77.9 |
| General sentences, word by word with context (300 sentences) | 5,155 | 5,043 | 89.5 / 93.5 | 85.8 / 94.5 |
| Hindustani words, nuqta-style typing (zaroorat) | 1,500 | 1,500 | 96.9 / 99.9 | 55.0 / 91.2 |
| Hindustani words, plain typing (jarurat) | 1,500 | 1,500 | 95.9 / 99.9 | 7.9 / 78.0 |
| Hindustani words, short vowels | 1,500 | 1,500 | 92.5 / 99.4 | 53.1 / 86.8 |
| Hard words: consonant clusters | 300 | 300 | 92.3 / 98.3 | 86.7 / 95.3 |
| Hard words: regional or rare | 400 | 400 | 83.5 / 96.8 | 41.8 / 70.2 |
| Hard words: proper nouns | 158 | 158 | 96.2 / 100 | 66.5 / 96.8 |
| **New:** Wikipedia names | 284 | 258 | 65.8 / 80.6 | 64.4 / 83.1 |

## In and out of the lexicon (top-1 / top-3)

| Test set | Navees, in lexicon | Google, same words | Navees, not in lexicon | Google, same words |
|---|---|---|---|---|
| General words | 76.7 (n 1,418) | 71.2 | 27.1 / 48.3 (n 582) | 42.3 / 60.7 |
| General sentences | 91.1 (n 5,043) | 87.0 | 17.0 / 38.4 (n 112) | 30.4 / 49.1 |
| Wikipedia names | 71.3 (n 258) | 69.4 | 11.5 / 42.3 (n 26) | 15.4 / 42.3 |

**Reading:** Navees beats Google on words it knows and loses on words it doesn't. Google guesses unknown words better.

## Fairness

- **Fair, public sets, built independently of Navees:** the general words and general sentences come from Dakshina and Aksharantar (AI4Bharat). Neither is a source of the Navees lexicon, whose sources are Hindi Wiktionary titles, IndicCorp, Hindi Wikipedia, Wiktionary, and the author's own transcripts and texts (see the language pack release notes). It has not been checked whether the typing model was trained on parts of these datasets.
- **Built by this project, biased towards Navees:** the Hindustani nuqta sets and hard words were drawn from words Navees knows (100% in the lexicon). They show what Navees was built for, not how it does on unseen words.
- **Wikipedia names (new):** 284 name words from English Wikipedia people with a Hindi article, from these categories:
  - Kashmiri people; People from Srinagar
  - People from Leh / Kargil district; Ladakhi people
  - People from Azamgarh / Ballia district; People from Gorakhpur
  - Urdu-language poets

  The pairs are the English title word and the Hindi title word; the list is in `testsets/06_wiki_names.tsv` and was built by `scripts/wiki_names.py`. These are not truly held out: 258 of the 284 are in the lexicon, because Hindi Wikipedia is one of its sources. Google also learns from Wikipedia. Hindi Wikipedia's own spellings vary (e.g. Tsering as सेरिंग), so both systems lose points on them.
- **No held-out nuqta set:** I didn't find a public nuqta word list that isn't already a source of the lexicon (Wiktionary and Wikipedia both are).

## What is fair to put on the App Store page

These claims hold up:
- "As accurate as Google on everyday Hindi": 62% vs 63% top-1 on 2,000 public test words, and 90% vs 86% top-1 on running text
- "Gets nuqta words right": on 1,500 Urdu-origin words typed plainly, Navees puts the nuqta spelling first 96% of the time and Google 8%. Say that the words are from Navees's own test set

Avoid:
- "Twice as accurate as Google" on regional words or names. That comes from sets built from Navees's own word list; on public Wikipedia names they are level (66% vs 64%)

# Urdu: Navees vs Google Input Tools Urdu (`ur-t-i0-und`)

- **Test data:** the Aksharantar Urdu test split (AI4Bharat, downloaded 11 Dec from Hugging Face `ai4bharat/Aksharantar`). The typing model was trained on its train split only.
- **Sample:** the same 2,000 words as the 20 Nov benchmark (IndicCorp rows left out, ASCII letters only, seed 7).
- **Script:** `scripts/bench_ur_2026_12.py`
- **Raw numbers:** `results/benchmark_ur_2026-12-11.json`

| Set | Size | Navees top-1 / top-3 | Google top-1 / top-3 |
|---|---|---|---|
| All 2,000 | 2,000 | 52.0 / 71.9 | 41.8 / 56.4 |
| · from the Dakshina lexicon | 1,423 | 59.1 / 81.4 | 47.3 / 61.8 |
| · AK-Uni, AK-NEI, AK-NEF (not Dakshina) | 577 | 34.7 / 48.5 | 28.3 / 43.0 |
| Words in the Navees Urdu lexicon | 1,659 | 60.9 / 83.3 | 47.5 / 62.4 |
| Words not in it | 341 | 9.1 / 16.4 | 14.1 / 26.7 |

## Fairness

- The Navees Urdu word list was built partly from the Dakshina Urdu lexicon, including its test part (`urdu/scripts/build_lexicon.py`). The 1,423 Dakshina rows therefore favour Navees.
- The fair comparison is the 577 words from the other Aksharantar sources: **34.7% vs 28.3% top-1** and **48.5% vs 43.0% top-3**. Navees is ahead, by less.
- As in Hindi, Google guesses unknown words better (14% vs 9% top-1).
- Both scores are low because many Aksharantar Urdu entries are run-together or unusual forms (for example ہےشہزادی for "haishehzadi").

## Fair for the App Store

"More accurate than Google at Urdu", citing the independent part of the public set: 35% vs 28% first-choice accuracy, on 577 words from AI4Bharat's Aksharantar Urdu test set.
