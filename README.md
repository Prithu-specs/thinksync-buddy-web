# ThinkSync Buddy

**A small business owner's workday, run by voice, with their records in one place.** Speak in Hindi, Hinglish or English.

> **यह app अभी निर्माणाधीन है, और आगे बहुत सारे features जोड़े जाएंगे।** This app is still under construction; many more features are planned. The aim: what a small business keeps on paper slips gets written down in one app.

Theme: **Livelihoods and small business** (India Runs on Voice, Scaler × Wispr Flow). This repository is the web edition.

## The problem
An owner of a small workshop takes order changes, promises call-backs and meets buyers while their hands are busy. The details end up on paper, in chats to themselves or in memory, spread across places that do not connect.

## Open it online
<https://prithu-specs.github.io/thinksync-buddy-web/>

On an iPhone, open it in Safari and choose **Share → Add to Home Screen**. It has not been tested on an iPhone yet. Use made-up data.

## Try it in four steps
1. **Change an order.** Trackers → Customer orders → add the 3 sample orders → **Start talking**: "Gyan Deep wale navy order mein 120 ki jagah 150 kar do". The app reads the change back and saves only after "haan", keeping the old and new value.
2. **Set a reminder.** In Notes, type or say: "Ramesh ko kal shaam 6 baje call karna yaad dilana". A task for tomorrow at 6 pm is created.
3. **Record a meeting.** Press **Record**. The speech is turned into a transcript in the browser.
4. **Find it later.** Use Search across notes, pages and tasks.

On the first screen, press **Start** to switch on the ticked features. GST is optional: tick it if you want it.

## What is inside
Pages and sticky notes, tasks and reminders, meeting recording and transcripts, trackers (table, board, calendar), voice order changes, payments and vendor bills, optional GST, simple accounts, notebooks, topic chats, an encrypted backup file, and an early meeting stand-in.

## Run it
```bash
docker compose up
```
Open http://localhost:8080 in Google Chrome and allow the microphone. No API keys and no `.env` file are needed.

## Settings (`.env.example`)
| Name | Needed | Meaning | Default |
|---|---|---|---|
| `APP_PORT` | No | Port on your computer | `8080` |

## What works without extra setup
| Feature | Needs |
|---|---|
| Notes, tasks, reminders, trackers, search, typed order test | Nothing more |
| Speech to text (orders, dictation, meetings) | Internet on first use, to download the speech library and Whisper model. Speed depends on the computer |
| Meeting summaries, writing recipes, notebook answers, stand-in, meeting coach | A language model: [Ollama](https://ollama.com) running Gemma on your computer, or your own OpenAI-compatible service. **The Docker setup does not include one.** A hosted service needs your own key and may cost money |
| Natural or cloned voice (optional) | Your own ElevenLabs key; paid limits apply |
| Reading PDF files in notebooks | Internet, to load the PDF library |

## Privacy
- Notes and records are stored in your browser. There is no account or sync in this edition.
- Speech to text runs inside the browser. The library comes from jsDelivr and the model from Hugging Face.
- Spoken replies use your browser's voices. Some browser voices are online services that receive the text.
- If you choose a hosted language model or voice service, the text you use with it is sent there.

## How it is built
Plain JavaScript with no framework. `node build.mjs` joins the files in `src/` into one page, served by nginx. Order changes and reminders are understood by rules, not by a language model.

## Tests
```bash
node --test "test/*.test.mjs"
```
GitHub Actions also checks that `docker compose up` serves the app without a `.env` file.

## Known risks (read before judging)
- **Authorship:** new code was written with AI coding tools, and much of the codebase is reused from the author's earlier ThinkSync Buddy app.
- **Speech accuracy:** on cloned-voice test clips the speech model misheard several Hindi commands. One misheard amount was proposed as a quantity change. Read the question before saying yes. Accuracy with real speakers and noise is not measured.
- **Demo video:** the voice is cloned, waiting time is cut, the rules were tuned to spellings seen on test clips, and most payment and vendor steps are typed and labelled as typed.
- **Speed:** the speech model is a one-time download, and each sentence can take several seconds.
- **Privacy:** spoken replies can use Google's online Hindi voice, so the reply text, including names and amounts, goes to Google.
- **Limits:** the app sends no message and moves no money by itself; vendor entries cannot be undone by voice; reminder notifications with the app closed are not tested.

## Coming later (planned, not built yet)
See [STATUS.md](STATUS.md) for what is built, what is left and how. In short: voice testing of the new commands, a chartered accountant's review, complete invoices, opening balances, profit and loss and a balance sheet, and sending reminders only with consent.

## GST and accounts (added 7 December 2026)
Optional GST (CGST, SGST, IGST, sales invoice drafts, input credit status) and an accounts screen (sundry debtors and creditors, expenses, business type checklist). Tested with typed sentences only. It does not file returns and is not a statutory books system. Confirm every figure with an accountant.

## Limits (honest)
- An early build. The sample orders are made up. By voice you can add an order, change its quantity, dispatch date or status, record an advance, the order amount and each buyer's payment term (cash, 7, 15, 30, 45 or 60 days), after which delivery sets a payment reminder with a message draft by itself (nothing is sent to the buyer automatically), ask whose payment is pending, keep vendor bills with the same payment terms (part or full payment, a reminder on the pay-by day, and which vendors are to be paid), ask what is due, late, still pending or changed, hear today's report or the list of commands, prepare a WhatsApp message draft (the app sends nothing; the link opens WhatsApp with the text for you to send), set an order reminder, undo the last change, and ask for a reply again. Every change waits for a yes. A new order accepts only a fixed list of items and colours, and the parsing follows fixed rules, not a language model. These newer commands are tested with typed sentences; real-voice testing is incomplete.
- The order screen uses the Whisper `small` speech model, a larger one-time download than `base`, because `base` wrote some Hindi in Urdu letters. A few seconds' wait per sentence is normal. Some misspellings the model produced are accepted; these were tuned on cloned-voice test clips, so accuracy with real speakers is not established.
- By default a spoken sentence ends when you press "I have finished" (limit two minutes); ending after two seconds of quiet is a setting.
- Hindi speech in notes and meetings is meant to stay in Hindi, with an English translation under it. This is tested only with a stand-in speech model, **not yet with a real voice**.
- Voice order changes understand Hinglish and Hindi phrasing, and simple English such as "change navy uniform from 120 to 150".
- Speech accuracy and speed with real workshop speakers and noise **have not been measured**. Hindi accuracy needs work.
- Data stays in one browser. Back it up before clearing browser data.
- This edition cannot type into other apps and does not send email or messages by itself.

## Where the code came from
This is the **web edition of ThinkSync Buddy**, adapted from the author's ThinkSync Buddy app, which was named in the Round 1 idea.

- **Most of the source code is reused from that app.** In a comparison on 28 November 2026, before this web edition was renamed, about 96% of the JavaScript lines in `src/` longer than 15 characters also appeared in a ThinkSync Buddy Git snapshot dated 26 November.
- **Parts of the app existed before Round 2** (27 to 30 November). This repository does not claim that all of its code was written during Round 2. Its Git history starts at publication and does not show when the code was written.
- It was built with AI coding tools.
- Some ideas, including dictation clean-up and the writing recipes, are based on Talk Buddy, an earlier app by another developer. Some dictation option ideas follow [Handy](https://github.com/cjpais/Handy) (MIT licence).
- This web edition does not include everything in ThinkSync Buddy. For example, it cannot type into other apps.
