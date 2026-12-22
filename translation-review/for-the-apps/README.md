# Corrected translations for the phone apps

Second issue, 22 December. It replaces the first one: start again from the build 36 texts and apply these files, because some labels in the first issue were wrong.

- `<lang>.json` (31 languages): the English string of the 1.8.1 (build 36) catalogue, then the corrected text, or its plural forms (all forms are given)
- `zh-Hant.json`: Traditional Chinese for Taiwan, all 1,169 strings (not yet reviewed by a second reader)
- `_kinds.json`: for each corrected language, which English strings are `prayer_rule` fixes, other `meaning` fixes, and `style` fixes
- `_reverts.json`: strings the first issue changed wrongly, with the build 36 text that stays. "Starts in" and "Prayer times through %@" have new texts in the language files instead
- "Support" is the heart tab in the apps and the help page on the web, so the web's wording is left out here
- Skip a string whose English has changed since build 36
