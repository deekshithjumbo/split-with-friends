# Acceptance checks
The app passes only if all of these are true.

1. When I make the trip "Goa" with friends Asha, Ravi, Meera, Asha pays 3000 for the hotel and Ravi pays 600 for dinner, both split between all three, I should see: Meera pays Asha 1200, Ravi pays Asha 600.
2. When I make a trip and add no expenses, I should see a total of ₹0, "No expenses yet", an "Add first expense" button and no "Settle up" button.
3. When Asha pays 500 for a cab split between only Asha and Ravi, I should see: Ravi pays Asha 250, and Meera owes nothing.
4. When Asha pays 100 split between all three, I should see: Ravi pays Asha 33, Meera pays Asha 33 (Asha, the payer, takes the leftover rupee).
5. When I type unequal shares that do not add up to the amount and tap "Save expense", I should see a message and nothing should be saved.
6. When I close or refresh the page and come back, I should see the same trip, expenses and payments.
7. When I tap "Mark as paid" on every payment, I should see "All settled".
8. When I tap "Delete trip" and then "Cancel", I should still see the trip. When I tap "Delete", it should be gone.
9. When I try to make a trip without answering "Who are you?", I should be asked for my name. After I give it and add an expense, my balance card should say "(You)".
10. When I rename a friend, I should see the new name on the cards and in "Who pays whom". A name that is already taken should be refused.
11. When I save exactly ₹50,000, I should not be asked anything. When I save ₹50,001, I should see "Are you sure?": "Cancel" saves nothing and "Save" saves it.
12. When I tap "Remind on WhatsApp", I should see WhatsApp open with "You owe me ₹X for [trip]" typed.
13. When I tap "Pay with UPI", I should be asked for the UPI ID the first time (a wrong-looking one is refused), then a UPI link with that ID and the right amount should open.
14. When I choose a category for each expense, I should see its label and the right total for Food, Travel, Stay and Other.
15. When I search by part of a name, I should see only matching expenses, "No expenses match" when nothing fits, and all of them when I clear it.
