# Status: orders, payments, GST and accounts (7 December 2026)

## What is built
| Area | What it does |
|---|---|
| Orders | Change, add and track orders by voice; every change is read back and saved only after "haan" |
| Payments | Advance, order total, payment terms (cash, 7, 15, 30, 45, 60 days), delivery date, reminders |
| Vendors | Purchase bills, part payments, pay-by day |
| GST (optional module, off unless chosen) | CGST + SGST or IGST; current rates (0, 3, 5, 18, 40%); old rates refused or flagged; clothes rate warning; GSTIN check; vendors with and without GST; input credit status; 45 day warning for Udyam vendors; sales invoice or bill of supply as a draft |
| Accounts | Sales, purchases, sundry debtors and creditors; CA, lawyer, medical, travel, rent, salary, electricity and other expenses; business type (proprietorship, partnership, LLP, private and public limited) with a yearly checklist; entries are cancelled, never erased; CSV for the accountant |

## The four items the demo video called "planned"
| Item | Now | Still missing |
|---|---|---|
| Billing | Bill or invoice from an order by voice, with GST on or off | Addresses and Print / PDF added 8 December; accountant review |
| GST compliance | CGST, SGST, IGST, input credit status, sales and purchase registers in the accountant's file | No return filing; accountant review |
| Vendor registration | Name, mobile, and with GST on: GSTIN, type, Udyam | No bank or UPI details |
| Full business accounts | Debtors, creditors, expenses, cash and bank, CSV | Opening balances, profit and loss, balance sheet |

## Voice additions (7 December, evening)
- The order screen's box and **Start talking** also take "add a note" and "add a task".
- Quieter background talk is trimmed before speech is turned into text. It does not help when the background is nearly as loud as the speaker.
- Several things in one sentence are planned by Gemma only when the app is run locally with Ollama on the same computer. The hosted page uses fixed rules, so say one thing at a time there.
- Not tested with a real voice or on a phone.

## Offline (8 December)
- After one visit the app opens without internet, and the speech library is kept after its first use. Checked: the page reloads with the local server stopped. **Not yet checked:** speaking with the internet switched off, and on a phone.

## Added 8 December
- Invoice: **Print / PDF** (web only) in the Tally-style layout: Tax Invoice, Bill of Supply or plain Invoice, HSN tax table, amount in words, bank details.
- Order screen: **To dispatch** list (late, today, tomorrow, later).

## Sending to the buyer (8 December)
- Courier name, docket number, delivery instructions and a docket photo or PDF per invoice; the invoice prints them.
- WhatsApp draft with business name, invoice number and amount, and docket; invoice PDF made in the browser (needs internet the first time) and shared with the docket where the browser can share files, otherwise downloaded to attach by hand. **Not yet tried with real WhatsApp or on a phone.** The docket file is kept only until the page is closed.

## Not tested
Tests use typed sentences. The new GST and accounts commands have **not** been tested with a real voice. GST and legal points come mostly from secondary sources and need a chartered accountant's check.

## What needs to be done, and how
| # | Task | How | Done when |
|---|---|---|---|
| 1 | Voice test of the new commands | Speak each command; note what appears on screen; add the misheard spellings to the word lists in `orders.js`, `gst.js`, `books.js`, with a test for each | The order, invoice and expense story works five times in a row |
| 2 | Accountant review | Give a CA the CSV, a sample invoice and the checklist | Corrections are in the code and tests |
| 3 | Complete the invoice | Add business and buyer address, HSN code entry, state name for another-state buyers without GSTIN; PDF instead of text | CA accepts a printed invoice |
| 4 | Opening balances, separate cash and bank | Ask once for opening amounts; ask "cash or bank" on receipts and vendor payments | Cash and bank match the real ones |
| 5 | Delivery tracker | Dispatch date, transporter and delivered status in one view; e-way bill reminder | "Kal kya dispatch karna hai" and "kya raste mein hai" both answer |
| 6 | Profit and loss and balance sheet | Build from the same ledgers after tasks 2 and 4; stock and depreciation first | Totals agree with the CA's |
| 7 | Partner and share capital accounts | One account per partner or shareholder | Shown per type of business |
| 8 | Edit log for companies | Log every change to orders, bills and expenses that cannot be edited or switched off | Needed before a company can use it as its books |
| 9 | Module install and removal check | Test that removing any module leaves the others working | A test per module |
| 10 | Test manual | One page per module: steps, expected result, pass or fail | Someone else can run it |

## How to work on it
Edit files in `src/`, then run `node build.mjs` and `node --test "test/*.test.mjs"`. Never edit the built files by hand. A new rule gets a test. Use made-up names only.
