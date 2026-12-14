# PRD: Split with friends

## Problem statement
On group trips, different people pay for different things. Working out afterwards who owes whom is slow and error-prone, especially when people did not eat or use the same amount, and asking friends for money is awkward.

## Target users
Friends, families and colleagues in India on a shared trip, mostly using phones.

## User personas
- **Priya, the organiser.** Creates the trip and pays for big things like the hotel. Wants her money back without chasing.
- **Arjun, the light spender.** Eats less and skips some activities. Wants to pay only his share.
- **Meera, the busy friend.** Will not install an app or sign up. Wants to open a link and see what she owes.

## User journey
1. Priya creates a trip, first answering "Who are you?", and shares the link.
2. She or anyone with the link adds friends.
3. After each spend, someone adds what it was for, who paid, the amount in rupees, and who shares it (equally, or each person's amount typed in).
4. Anyone checks balances at any time.
5. At the end, the app lists who pays whom.
6. The person owed taps "Remind on WhatsApp" and sends the ready-made message.

## Key pain points
- Expenses get forgotten or lost in chat.
- Equal splitting feels unfair to some.
- Manual maths leads to mistakes and arguments.
- Too many small payments between people.
- Reminding friends feels awkward, so payments are delayed.

## Success metrics
Checked by trying it with a real group, as the app does not track usage.
- A new user creates a trip and adds friends in under 2 minutes.
- Adding an expense takes under 30 seconds.
- Balances always add up to zero and match a hand calculation.
- Settling needs at most one payment fewer than the number of friends.
- Most of the group say they would use it again.

## MVP scope
**In:** one web app, no login, rupees only, data saved in this browser only.

**Important limit:** in version 1 a shared link will not show your trip on another phone. A later step moves the data online to fix this.

**Out:** logins, handling money inside the app (the UPI button only opens the person's own UPI app), other currencies, receipt photos, automatic reminders.

## Assumptions
- Everyone with the link is trusted to add, edit and delete things.
- Phone numbers are optional.
- "You" means the person who created the trip. It is remembered in this browser.
- With no login, edit history can show what changed and when, but not who changed it.
- Payments happen outside the app (UPI, cash). Someone taps "Mark as paid" afterwards; the app cannot check it, and it can be undone.
- Paying by UPI needs the receiver's UPI ID (optional, asked the first time). It works only on a phone with a UPI app, and the payer checks the receiver's name before paying.
- Amounts are whole rupees, no paise. Unequal shares must add up exactly to the total.
- If an equal split does not divide evenly, the payer takes the leftover (₹100 among 3: the payer's share is ₹34, the others ₹33). This applies even if the payer is not sharing the expense.
- The payer does not have to be one of the people sharing the expense.
- The app opens WhatsApp with the message filled in; the person presses send. With no phone number saved, they pick the contact in WhatsApp.

## Features
**Must-have**
- Create a trip, first asking "Who are you?", and mark that person "You" on their balance card
- Rename a friend after the trip is created
- Ask "Are you sure?" before saving an amount over ₹50,000
- Share the trip link (works across phones only after the online step)
- Add friends
- Add an expense with equal split
- Unequal split, typing each person's share, with a running "amount left"
- Edit and delete expenses
- Delete a trip, after an "Are you sure?" pop-up inside the app
- Each person's balance
- Shortest practical "who pays whom" list
- Saved in this browser
- Easy to use on a phone; the "Add expense" button never covers balances or expenses

**Nice-to-have**
- WhatsApp reminder, with "You owe me ₹X for [trip]" already typed
- Optional phone number per friend
- "Mark as paid" button on each Settle up payment
- UPI pay button that opens a UPI app with the amount filled in
- Search expenses by name
- Trip summary to copy and share
- Expense categories (Food, Travel, Stay, Other) with a total for each
- Edit history: a list of what was added, edited or deleted, with old and new values and the time


