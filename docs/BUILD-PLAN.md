## Build plan
Each step ends with something you can try.

| Step | What gets built | What you check |
|---|---|---|
| 1. Documents | Folders, `docs/PRD.md`, `README.md`; add project notes to the existing `CLAUDE.md` without removing your rules | Read the PRD |
| 2. Design | Simple phone-screen sketches in `design/` | Screens and wording |
| 3. Trip and friends | `index.html`, `css/styles.css`, `js/app.js`, `js/storage.js` (saving) | Create a trip, add friends, refresh |
| 4. Expenses | Add, edit, delete; equal and unequal split | Enter a few real expenses |
| 5. Balances and settle up | `js/calculations.js` (all the money maths, kept separate) | Compare with your own sum |
| 5a. Feedback changes | "Who are you?" and "You", "Are you sure?" over ₹50,000, rename a friend, "Add expense" button no longer covering cards | Try each one |
| 6a. Mark as paid | Button on each payment, with undo | Balances change |
| 6b. WhatsApp reminder | Button that opens WhatsApp with the message typed | Read the message |
| 6c. Delete a trip | Button and in-app "Are you sure?" | Cancel, then delete |
| 6d. Categories | Food, Travel, Stay, Other, with totals | Totals match |
| 6e. Search | Find expenses by name | Type part of a name |
| 6f. UPI pay | Button that opens a UPI app with the amount | Try on a phone |
| 7. Phone check and testing | Fixes; results in `tests/` | Use it on your phone |
| 8. Later: go online | Move data to an online database so the link works everywhere; remember "You" separately on each phone | Open the link on two phones |

**Technical choice:** plain HTML, CSS and JavaScript with ordinary script files, so you can open `index.html` by double-clicking, with nothing to install.

To try it on your phone before step 8, the files need to be put on a free web host. I will ask before publishing anything.

## Verification
- Test the money maths: equal split with a leftover rupee (₹100 among 3: the payer takes it, whether or not they are sharing), unequal shares that do not add up (blocked), a payer who is not sharing, balances totalling zero.
- Walk through the whole journey in a narrow, phone-sized window, then refresh to confirm data is kept.
- Record the results in `tests/`.
