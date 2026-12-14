// All the money maths lives here. Amounts are always whole rupees.

// Equal split: everyone pays the same rounded-down share and the payer takes
// whatever is left over, even if the payer is not sharing the expense.
function equalShares(amount, sharerIds, payerId) {
  var shares = {};
  if (!sharerIds.length) return shares;
  var each = Math.floor(amount / sharerIds.length);
  sharerIds.forEach(function (id) { shares[id] = each; });
  var leftover = amount - each * sharerIds.length;
  if (leftover) shares[payerId] = (shares[payerId] || 0) + leftover;
  return shares;
}

// Positive balance = gets money back. Negative = owes money.
function balances(trip) {
  var result = {};
  trip.friends.forEach(function (f) { result[f.id] = 0; });
  trip.expenses.forEach(function (e) {
    result[e.paidBy] += e.amount;
    Object.keys(e.shares).forEach(function (id) { result[id] -= e.shares[id]; });
  });
  // Payments marked as paid: the payer owes less, the receiver is owed less.
  (trip.payments || []).forEach(function (p) {
    result[p.from] += p.amount;
    result[p.to] -= p.amount;
  });
  return result;
}

// "Who pays whom": repeatedly match the person who owes most with the
// person who is owed most. Never needs more than (friends - 1) payments.
function settlements(balanceById) {
  var owed = [], owes = [], payments = [];
  Object.keys(balanceById).forEach(function (id) {
    var value = balanceById[id];
    if (value > 0) owed.push({ id: id, left: value });
    if (value < 0) owes.push({ id: id, left: -value });
  });
  function biggestFirst(a, b) { return b.left - a.left; }
  while (owed.length && owes.length) {
    owed.sort(biggestFirst);
    owes.sort(biggestFirst);
    var amount = Math.min(owed[0].left, owes[0].left);
    payments.push({ from: owes[0].id, to: owed[0].id, amount: amount });
    owed[0].left -= amount;
    owes[0].left -= amount;
    if (!owed[0].left) owed.shift();
    if (!owes[0].left) owes.shift();
  }
  return payments;
}

// 2845000 -> "₹28,45,000" (Indian commas)
function rupees(n) {
  return "₹" + n.toLocaleString("en-IN");
}
