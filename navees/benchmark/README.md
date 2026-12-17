# Navees benchmark

How the numbers on the [Navees page](../) were measured, and the full results. Every score is also in `results/` as JSON.

## Method

- **What was compared:** Navees's engine (Mac build of 11 December 2026, the same engine as the iPhone app) and Google Input Tools, the public web service, for Hindi (`hi-t-i0-und`) and Urdu (`ur-t-i0-und`). Gboard's on-device model may differ.
- **How:** each test word was typed in Roman letters into both. "Top-1" is the right spelling as the first suggestion; "top-3" is the right spelling in the first three.
- **Scoring:** the exact spelling is needed. The Hindustani and hard-word sets count the nuqta as right or wrong and ignore anusvara/chandrabindu differences. "Tolerant" scores, in the JSON files only, ignore nuqta, chandrabindu/anusvara and nasal-consonant spelling differences.
- **Spelling setting:** Hindustani for names and nuqta words, Standard for general words.

## Test data

- **Everyday words and sentences in Hindi:** Dakshina (Google Research, CC BY-SA 4.0, https://github.com/google-research-datasets/dakshina) and the Aksharantar test split (AI4Bharat, CC BY 4.0 and CC0, https://huggingface.co/datasets/ai4bharat/Aksharantar). Neither is a source of the Navees Hindi word list. It has not been checked whether the typing model was trained on parts of them.
- **Urdu words:** 2,000 words from the Aksharantar Urdu test split. The typing model was trained on its train split only.
- **Wikipedia names:** 284 name words from people with both an English and a Hindi Wikipedia article.
- **Our own sets:** the Hindustani and hard words were drawn from Navees's own word list. They show what Navees was built for, not how it does on unseen words.

## Hindi

| Test set | Size | In Navees's word list | Navees top-1 / top-3 | Google top-1 / top-3 |
|---|---|---|---|---|
| General words (Dakshina + Aksharantar) | 2,000 | 1,418 | 62.3 / 77.6 | 62.7 / 80.0 |
| · Dakshina words | 887 | 829 | 74.3 / 88.0 | 70.3 / 87.7 |
| · Aksharantar frequent words | 699 | 296 | 52.1 / 70.7 | 57.2 / 76.7 |
| · Aksharantar foreign names | 165 | 100 | 42.4 / 57.6 | 42.4 / 55.2 |
| · Aksharantar Indian names | 249 | 193 | 61.4 / 73.5 | 64.7 / 77.9 |
| General sentences, word by word with context (300 sentences) | 5,155 | 5,043 | 89.5 / 93.5 | 85.8 / 94.5 |
| Hindustani words, nuqta-style typing (zaroorat), our own set | 1,500 | 1,500 | 96.9 / 99.9 | 55.0 / 91.2 |
| Hindustani words, plain typing (jarurat), our own set | 1,500 | 1,500 | 95.9 / 99.9 | 7.9 / 78.0 |
| Hindustani words, short vowels, our own set | 1,500 | 1,500 | 92.5 / 99.4 | 53.1 / 86.8 |
| Hard words: consonant clusters, our own set | 300 | 300 | 92.3 / 98.3 | 86.7 / 95.3 |
| Hard words: regional or rare, our own set | 400 | 400 | 83.5 / 96.8 | 41.8 / 70.2 |
| Hard words: proper nouns, our own set | 158 | 158 | 96.2 / 100 | 66.5 / 96.8 |
| Wikipedia names | 284 | 258 | 65.8 / 80.6 | 64.4 / 83.1 |

Words in and out of Navees's word list (top-1 / top-3):

| Test set | Navees, in the list | Google, same words | Navees, not in the list | Google, same words |
|---|---|---|---|---|
| General words | 76.7 (1,418 words) | 71.2 | 27.1 / 48.3 (582 words) | 42.3 / 60.7 |
| General sentences | 91.1 (5,043 words) | 87.0 | 17.0 / 38.4 (112 words) | 30.4 / 49.1 |
| Wikipedia names | 71.3 (258 words) | 69.4 | 11.5 / 42.3 (26 words) | 15.4 / 42.3 |

Navees beats Google on words it knows and loses on words it doesn't: Google guesses unknown words better.

## Urdu

| Set | Size | Navees top-1 / top-3 | Google top-1 / top-3 |
|---|---|---|---|
| All | 2,000 | 52.0 / 71.9 | 41.8 / 56.4 |
| · also in the Dakshina word list | 1,423 | 59.1 / 81.4 | 47.3 / 61.8 |
| · the other Aksharantar sources | 577 | 34.7 / 48.5 | 28.3 / 43.0 |
| Words in Navees's word list | 1,659 | 60.9 / 83.3 | 47.5 / 62.4 |
| Words not in it | 341 | 9.1 / 16.4 | 14.1 / 26.7 |

- Navees's Urdu word list was built partly from the Dakshina Urdu words, so those 1,423 rows favour Navees. The fair comparison is the other 577: 34.7% vs 28.3% top-1.
- Both scores are low because many Aksharantar Urdu entries are run-together or unusual forms.
