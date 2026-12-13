# Navees: App Review notes, age rating and privacy answers (draft)

## App Review notes

Navees is a custom keyboard. The app downloads language data and holds the settings; the keyboard extension does the typing.

How to try it:
1. Open Navees. On the Languages tab, download Hindi (or any language)
2. Settings › General › Keyboard › Keyboards › Add New Keyboard… › Navees. The keyboard does not ask for Full Access (RequestsOpenAccess is NO), and nothing needs to be allowed
3. In Navees, open the Set up tab and tap the "Try it here" box, or use any app. Tap or touch and hold 🌐 to switch to Navees
4. Type in Roman letters, for example "kya haal hai" (Hindi: क्या हाल है). Space takes the first suggestion; tap ⌄ for more spellings

Network: only the app goes online, to download the language packs the user chooses (GitHub release files at github.com/maazahmadshaikh/apps). The keyboard extension has no network access. There are no accounts, ads or analytics.

In-App Purchases (Settings tab › Navees Pro):
- "Navees Pro" (com.maazahmadshaikh.navees.pro), non-consumable: two or more languages on the keyboard at once, the number row, learning new words, keyboard themes
- "14-day Trial" (com.maazahmadshaikh.navees.trial14), non-consumable at the free price tier: everything in Navees Pro for 14 days from the trial's purchase date, as App Review Guideline 3.1.1 allows for non-subscription apps. When it ends the keyboard goes back to the free features; nothing is charged
- Restore Purchases is on the same screen
- Free version: one language at a time on the keyboard (the first in the Languages list), with its Roman-letter style and English

To see the Pro features: start the trial in the sandbox, then add a second language on the Languages tab; the language key next to the space bar now moves between both. Themes are in Settings › Keyboard theme.

Contact: maazshaikh.apps@gmail.com

## Age rating answers

Every content question: None. Every feature question:
- Parental controls: No
- Age assurance: No
- Unrestricted web access: No
- User-generated content: No
- Messaging and chat: No
- Advertising: No
- Gambling, contests, loot boxes: No
- Medical or wellness topics: No

Expected rating: 4+

## App Privacy answers

Data collection: "No, we do not collect data from this app" → the label shows "Data Not Collected".

Why that is accurate:
- Nothing typed leaves the device: the keyboard has no network access, and the app sends no analytics, crash reports or identifiers
- The words Navees learns, the shortcuts and the settings are stored only on the device (App Group files), out of iCloud Backup
- Language downloads are plain file requests to GitHub; no user data is sent, and nothing about the user comes back to the developer
- Purchases go through Apple (StoreKit). Apple handles the payment; the app only reads whether Navees Pro or the trial is active on the device

Tracking: No.

## Export compliance

Already answered on the builds: uses no encryption beyond Apple's (ITSAppUsesNonExemptEncryption NO).

## In-App Purchase review screenshot

Use `screenshots/iphone69/06_pro.png` (the Navees Pro screen), or the raw `raw/iphone69/shot_6_pro.png`.
