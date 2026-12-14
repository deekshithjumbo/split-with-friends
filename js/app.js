// The screens. The part of the link after "#" decides which one shows.
var app = document.getElementById("app");
var CATEGORIES = ["Food", "Travel", "Stay", "Other"];

// Expenses saved before categories existed count as "Other".
function categoryOf(expense) { return expense.category || "Other"; }

function tag(category) {
  return h("span", { className: "tag" + (category === "Food" ? " tangerine" : "") }, category);
}

// Builds a page element. Text is added as plain text, so names are always safe.
function h(tag, props) {
  var el = document.createElement(tag);
  Object.keys(props || {}).forEach(function (key) {
    if (key.slice(0, 2) === "on") el.addEventListener(key.slice(2), props[key]);
    else if (key in el) el[key] = props[key];
    else el.setAttribute(key, props[key]);
  });
  [].slice.call(arguments, 2).forEach(function add(child) {
    if (Array.isArray(child)) child.forEach(add);
    else if (child !== null && child !== undefined && child !== false) el.append(child);
  });
  return el;
}

function show() {
  app.replaceChildren.apply(app, [].slice.call(arguments).filter(Boolean));
}

function go(path) { location.hash = path; }

function avatar(name) {
  return h("span", { className: "avatar", "aria-hidden": "true" }, Array.from(name)[0].toUpperCase());
}

function header(options) {
  return h("header", { className: "top" },
    h("div", { className: "top-row" },
      options.back
        ? h("a", { className: "back", href: options.back, "aria-label": "Back" }, "←")
        : h("span", { className: "brand" }, "Split with friends"),
      options.tag && h("span", { className: "mono muted" }, options.tag)),
    h("h1", {}, options.title),
    options.text && h("p", { className: "muted" }, options.text),
    options.extra);
}

function bottom(button) { return h("div", { className: "bottom" }, button); }

function friendName(trip, id) {
  return trip.friends.filter(function (f) { return f.id === id; })[0].name;
}

// Returns an error message, or "" if the name can be added.
function nameProblem(name, friends) {
  if (!name) return "Type a name first.";
  var taken = friends.some(function (f) { return f.name.toLowerCase() === name.toLowerCase(); });
  return taken ? name + " is already in the list. Add a surname or initial." : "";
}

function friendInput(onAdd) {
  var input = h("input", { id: "friend", placeholder: "Friend's name", maxLength: 30, autocomplete: "off" });
  var form = h("form", {
    className: "add-row",
    onsubmit: function (event) { event.preventDefault(); onAdd(input.value.trim(), input); }
  }, input, h("button", { className: "btn dark" }, "Add"));
  return { input: input, form: form };
}

// The person who created the trip is shown as "(You)".
function cardName(trip, friend) {
  return friend.name + (friend.id === trip.youId ? " (You)" : "");
}

function renameFriend(tripId, friend) {
  var typed = prompt("New name for " + friend.name, friend.name);
  if (typed === null) return;
  var name = typed.trim().slice(0, 30);
  var latest = getTrip(tripId);
  var problem = nameProblem(name, latest.friends.filter(function (f) { return f.id !== friend.id; }));
  if (problem) return alert(problem);
  latest.friends.forEach(function (f) { if (f.id === friend.id) f.name = name; });
  if (saveTrip(latest)) render();
}

// The app's own "Are you sure?" pop-up. It sits inside the screen, so leaving
// the screen (for example with the Back button) also removes it.
function popup(title, content, confirmLabel, confirmStyle, onConfirm) {
  function shut() { box.close(); box.remove(); }
  // onConfirm can return false to keep the pop-up open (for example a typing mistake).
  var box = h("dialog", { className: "popup", "aria-labelledby": "popup-title", onclose: function () { box.remove(); } },
    h("h2", { id: "popup-title" }, title),
    content,
    h("div", { className: "grid" },
      h("button", { className: "btn outline", type: "button", autofocus: true, onclick: shut }, "Cancel"),
      h("button", {
        className: "btn confirm " + confirmStyle, type: "button",
        onclick: function () { if (onConfirm() !== false) shut(); }
      }, confirmLabel)));
  app.append(box);
  box.showModal();
}

function askLargeAmount(amount, onSave) {
  popup("Are you sure?", [
    h("p", { className: "small" }, "This is a large amount. Check it before saving."),
    h("strong", { className: "popup-amount" }, rupees(amount))
  ], "Save", "lime", onSave);
}

function askDeleteTrip(trip) {
  popup("Are you sure?",
    h("p", {}, "Delete \"" + trip.name + "\" with all its expenses and payments? This cannot be undone."),
    "Delete", "danger", function () { if (deleteTrip(trip.id)) go("/"); });
}

/* ---------- Home: list of trips ---------- */
function homeScreen() {
  var trips = Object.values(loadTrips());
  if (!trips.length) return createScreen();
  show(
    header({ title: "Your trips", text: "Saved in this browser." }),
    h("main", {}, trips.reverse().map(function (trip) {
      return h("a", { className: "card trip-link", href: "#/t/" + trip.id },
        h("strong", {}, trip.name),
        h("span", { className: "small" }, trip.friends.length + " friends"));
    })),
    bottom(h("a", { className: "btn lime", href: "#/new" }, "+ New trip")));
}

/* ---------- Create a trip ---------- */
function createScreen() {
  var friends = [];
  var error = h("p", { className: "error", role: "alert" });
  var list = h("div", { className: "stack" });
  var count = h("span", { className: "mono" });
  var tripName = h("input", { id: "trip-name", placeholder: "Goa trip", maxLength: 50, autocomplete: "off" });
  var youId = newId();
  var you = h("input", { id: "you", placeholder: "Your name", maxLength: 30, autocomplete: "off", oninput: draw });

  // The creator first, then everyone added.
  function everyone() {
    var name = you.value.trim();
    return (name ? [{ id: youId, name: name }] : []).concat(friends);
  }

  function draw() {
    var people = everyone();
    count.textContent = people.length + " added";
    list.replaceChildren.apply(list, people.map(function (f) {
      var mine = f.id === youId;
      return h("div", { className: "person-row" + (mine ? " plus" : "") }, avatar(f.name),
        h("span", { className: "grow" }, f.name + (mine ? " (You)" : "")),
        !mine && h("button", {
          className: "icon", type: "button", "aria-label": "Remove " + f.name,
          onclick: function () { friends.splice(friends.indexOf(f), 1); draw(); }
        }, "✕"));
    }));
  }

  function add(name, input) {
    error.textContent = nameProblem(name, everyone());
    if (error.textContent) return false;
    friends.push({ id: newId(), name: name });
    input.value = "";
    input.focus();
    draw();
    return true;
  }

  var adder = friendInput(add);

  function create() {
    // A name typed but not yet added still counts.
    var waiting = adder.input.value.trim();
    if (waiting && !add(waiting, adder.input)) return;
    var people = everyone();
    var mine = you.value.trim();
    if (!mine) error.textContent = "Tell us who you are.";
    else if (nameProblem(mine, friends)) error.textContent = nameProblem(mine, friends);
    else if (!tripName.value.trim()) error.textContent = "Give the trip a name.";
    else if (people.length < 2) error.textContent = "Add at least 1 friend.";
    else {
      var trip = { id: newId(), name: tripName.value.trim(), created: Date.now(), youId: youId, friends: people, expenses: [] };
      if (saveTrip(trip)) go("/t/" + trip.id);
    }
  }

  show(
    header({
      title: "Create a trip", tag: "NEW TRIP",
      text: "Name your group trip and add friends to start splitting in ₹."
    }),
    h("main", {},
      h("label", { htmlFor: "you" }, "Who are you?"), you,
      h("label", { htmlFor: "trip-name" }, "Trip name"), tripName,
      h("label", { htmlFor: "friend" }, "Add friends"), adder.form,
      error,
      h("div", { className: "section-head" }, h("h2", {}, "Travellers"), count),
      list),
    bottom(h("button", { className: "btn lime", onclick: create }, "Create trip →")));
  draw();
}

/* ---------- Trip home ---------- */
function tripScreen(trip) {
  var total = trip.expenses.reduce(function (sum, e) { return sum + e.amount; }, 0);
  var bal = balances(trip);
  var empty = !trip.expenses.length && !(trip.payments || []).length;
  var error = h("p", { className: "error", role: "alert" });
  var noMatch = h("p", { className: "small no-match", role: "status", hidden: true }, "No expenses match.");
  var search = h("input", {
    id: "search", type: "search", placeholder: "Search by name", autocomplete: "off",
    "aria-label": "Search expenses by name",
    // Hides rows in place, so the keyboard stays open while typing.
    oninput: function () {
      var wanted = search.value.trim().toLowerCase();
      var found = 0;
      Array.prototype.forEach.call(app.querySelectorAll(".expense"), function (row) {
        row.hidden = row.getAttribute("data-name").indexOf(wanted) === -1;
        if (!row.hidden) found++;
      });
      noMatch.hidden = found > 0 || !trip.expenses.length;
    }
  });

  var adder = friendInput(function (name) {
    var latest = getTrip(trip.id);
    error.textContent = nameProblem(name, latest.friends);
    if (error.textContent) return;
    latest.friends.push({ id: newId(), name: name });
    if (saveTrip(latest)) render();
  });

  var shareNote = h("p", { className: "small", role: "status" });
  function share() {
    var note = "In this version the link only opens your trip in this browser.";
    function manual() { shareNote.textContent = "Copy this link: " + location.href + " (" + note + ")"; }
    if (!navigator.clipboard) return manual();
    navigator.clipboard.writeText(location.href).then(function () {
      shareNote.textContent = "Link copied. " + note;
    }, manual);
  }

  show(
    header({
      title: trip.name,
      tag: new Date(trip.created).toLocaleDateString("en-IN", { month: "short", year: "numeric" }).toUpperCase(),
      text: "Total spent by " + trip.friends.length + " friends",
      extra: h("div", { className: "total-row" },
        h("span", { className: "total" }, rupees(total)),
        h("span", { className: "pill tangerine" }, trip.expenses.length + (trip.expenses.length === 1 ? " bill" : " bills")))
    }),
    h("main", {},
      h("div", { className: "section-head" },
        h("h2", {}, empty ? "Friends" : "Balances"),
        !empty && h("a", { className: "btn dark small-btn", href: "#/t/" + trip.id + "/settle" }, "Settle up")),
      empty
        ? h("div", { className: "chips" }, trip.friends.map(function (f) {
          return h("span", { className: "chip" }, avatar(f.name), cardName(trip, f));
        }))
        : h("div", { className: "grid" }, trip.friends.map(function (f) {
          var value = bal[f.id];
          return h("div", { className: "tile" + (value > 0 ? " plus" : "") },
            h("div", { className: "tile-head" }, h("span", {}, cardName(trip, f)), avatar(f.name)),
            value < 0 ? h("span", { className: "pill tangerine" }, "Owes")
              : h("span", { className: "small-label" }, value > 0 ? "Gets back" : "Settled"),
            h("strong", {}, rupees(Math.abs(value))));
        })),
      // In the page, not floating, so it can never cover a balance card.
      h("a", { className: "btn lime", href: "#/t/" + trip.id + "/add" },
        empty ? "+ Add first expense" : "+ Add expense"),
      empty
        ? h("div", { className: "card outlined" },
          h("h2", {}, "No expenses yet"),
          h("p", { className: "small" }, "Add your first cab ride, chai stop, or stay booking in rupees to start tracking who owes whom."))
        : [h("h2", { className: "spaced" }, "By category"),
          h("div", { className: "grid totals" }, CATEGORIES.map(function (c) {
            var sum = trip.expenses.reduce(function (s, e) { return s + (categoryOf(e) === c ? e.amount : 0); }, 0);
            return h("div", { className: "total-tile" }, h("span", { className: "small" }, c), h("strong", {}, rupees(sum)));
          })),
          h("h2", { className: "spaced" }, "Expenses"), search, noMatch,
          trip.expenses.slice().reverse().map(function (e) {
            var people = Object.keys(e.shares).filter(function (id) { return e.shares[id] > 0; }).length;
            return h("a", { className: "expense", href: "#/t/" + trip.id + "/edit/" + e.id, "data-name": e.what.toLowerCase() },
              h("strong", { className: "amount" }, rupees(e.amount)),
              h("span", { className: "grow" }, h("span", {}, e.what),
                h("span", { className: "small" }, friendName(trip, e.paidBy) + " paid · " + people + (people === 1 ? " way" : " ways"))),
              tag(categoryOf(e)),
              h("span", { className: "small" }, "Edit ›"));
          })],
      h("h2", { className: "spaced" }, "Friends"),
      h("div", { className: "stack" }, trip.friends.map(function (f) {
        return h("div", { className: "person-row" }, avatar(f.name), h("span", { className: "grow" }, cardName(trip, f)),
          h("button", {
            className: "rename", type: "button", "aria-label": "Rename " + f.name,
            onclick: function () { renameFriend(trip.id, f); }
          }, "Rename"));
      })),
      h("h2", { className: "spaced" }, "Add a friend"), adder.form, error,
      h("button", { className: "btn outline", type: "button", onclick: share }, "Share trip link"), shareNote,
      h("a", { className: "text-link", href: "#/" }, "All trips"),
      h("button", { className: "btn danger delete-trip", type: "button", onclick: function () { askDeleteTrip(trip); } }, "Delete trip")));
}

/* ---------- Add or edit an expense ---------- */
function expenseScreen(trip, expense) {
  var home = "#/t/" + trip.id;
  var state = {
    paidBy: expense ? expense.paidBy : null,
    mode: expense ? expense.mode : "equal",
    category: expense ? categoryOf(expense) : "Other",
    sharing: {}
  };
  trip.friends.forEach(function (f) {
    state.sharing[f.id] = expense ? expense.sharers.indexOf(f.id) !== -1 : true;
  });

  var amount = h("input", { id: "amount", inputMode: "numeric", placeholder: "0", autocomplete: "off", value: expense ? expense.amount : "" });
  var what = h("input", { id: "what", placeholder: "Dinner, cab, hotel…", maxLength: 60, autocomplete: "off", value: expense ? expense.what : "" });
  var error = h("p", { className: "error", role: "alert" });
  var payers = h("div", { className: "grid tight" });
  var modes = h("div", { className: "grid tight" });
  var categories = h("div", { className: "grid tight" });
  var rows = h("div", { className: "split-box" });
  var summary = h("p", { className: "mono summary", role: "status" });

  // One box per friend for unequal shares. Kept so typing is never lost.
  var boxes = {}, previews = {};
  trip.friends.forEach(function (f) {
    var typed = expense && expense.mode === "unequal" && expense.shares[f.id];
    boxes[f.id] = h("input", {
      className: "share-input", inputMode: "numeric", placeholder: "0", value: typed || "",
      "aria-label": f.name + "'s share in rupees", oninput: update
    });
    previews[f.id] = h("span", { className: "mono" });
  });

  // Whole rupees only: "" counts as 0, anything else that is not digits is invalid.
  function read(input) {
    var text = input.value.trim().replace(/,/g, "");
    if (text === "") return 0;
    return /^\d{1,8}$/.test(text) ? Number(text) : NaN;
  }

  function sharerIds() {
    return trip.friends.map(function (f) { return f.id; }).filter(function (id) {
      return state.mode === "equal" ? state.sharing[id] : read(boxes[id]) > 0;
    });
  }

  function update() {
    var total = read(amount);
    if (state.mode === "equal") {
      var shares = equalShares(total || 0, sharerIds(), state.paidBy);
      trip.friends.forEach(function (f) {
        previews[f.id].textContent = rupees(shares[f.id] || 0);
      });
      var n = sharerIds().length;
      summary.textContent = !n ? "Pick at least one person"
        : total && total % n && !state.paidBy ? "Pick who paid to see the leftover rupees"
          : total && total % n ? "Payer takes the extra " + rupees(total % n)
            : rupees(Math.floor((total || 0) / n)) + " / person";
    } else {
      var typed = trip.friends.map(function (f) { return read(boxes[f.id]); });
      var left = (total || 0) - typed.reduce(function (a, b) { return a + b; }, 0);
      summary.textContent = isNaN(left) ? "Use whole rupees only"
        : left > 0 ? rupees(left) + " left to assign"
          : left < 0 ? rupees(-left) + " too much" : "All assigned ✓";
    }
  }

  function choice(label, selected, onclick, person) {
    return h("button", { type: "button", className: "choice" + (selected ? " selected" : ""), "aria-pressed": String(selected), onclick: onclick },
      person && avatar(label), label);
  }

  function draw() {
    payers.replaceChildren.apply(payers, trip.friends.map(function (f) {
      return choice(f.name, state.paidBy === f.id, function () { state.paidBy = f.id; draw(); }, true);
    }));
    categories.replaceChildren.apply(categories, CATEGORIES.map(function (c) {
      return choice(c, state.category === c, function () { state.category = c; draw(); });
    }));
    modes.replaceChildren.apply(modes,[["equal", "Equally"], ["unequal", "Unequally"]].map(function (m) {
      return choice(m[1], state.mode === m[0], function () { state.mode = m[0]; draw(); });
    }));
    rows.replaceChildren.apply(rows, trip.friends.map(function (f) {
      if (state.mode === "unequal") {
        return h("label", { className: "split-row" }, avatar(f.name), h("span", { className: "grow" }, f.name), "₹", boxes[f.id]);
      }
      return h("label", { className: "split-row" },
        h("input", {
          type: "checkbox", checked: state.sharing[f.id],
          onchange: function (event) { state.sharing[f.id] = event.target.checked; update(); }
        }),
        avatar(f.name), h("span", { className: "grow" }, f.name), previews[f.id]);
    }));
    update();
  }

  function save() {
    var total = read(amount);
    var ids = sharerIds();
    var shares = {};
    if (!(total > 0)) return fail("Enter the amount in whole rupees.");
    if (!what.value.trim()) return fail("Say what it was for.");
    if (!state.paidBy) return fail("Pick who paid.");
    if (state.mode === "equal") {
      if (!ids.length) return fail("Pick at least one person to split between.");
      shares = equalShares(total, ids, state.paidBy);
    } else {
      var sum = 0;
      trip.friends.forEach(function (f) {
        var value = read(boxes[f.id]);
        sum += value;
        if (value > 0) shares[f.id] = value;
      });
      if (sum !== total) return fail("The shares must add up to exactly " + rupees(total) + ".");
    }
    if (total > 50000) return askLargeAmount(total, function () { store(total, ids, shares); });
    store(total, ids, shares);
  }

  function store(total, ids, shares) {
    var latest = getTrip(trip.id);
    var item = {
      id: expense ? expense.id : newId(), what: what.value.trim(), amount: total,
      paidBy: state.paidBy, category: state.category, mode: state.mode,sharers: ids, shares: shares
    };
    var at = latest.expenses.map(function (e) { return e.id; }).indexOf(item.id);
    if (at === -1) latest.expenses.push(item);
    else latest.expenses[at] = item;
    if (saveTrip(latest)) go("/t/" + trip.id);
  }

  function fail(message) { error.textContent = message; }

  function remove() {
    if (!confirm("Delete \"" + expense.what + "\"? This cannot be undone.")) return;
    var latest = getTrip(trip.id);
    latest.expenses = latest.expenses.filter(function (e) { return e.id !== expense.id; });
    if (saveTrip(latest)) go("/t/" + trip.id);
  }

  amount.addEventListener("input", update);
  show(
    header({ back: home, tag: trip.name, title: expense ? "Edit expense" : "Add expense" }),
    h("main", {},
      h("label", { htmlFor: "amount" }, "Amount in rupees"),
      h("div", { className: "amount-box" }, "₹", amount),
      h("label", { htmlFor: "what" }, "What for?"), what,
      h("p", { className: "field-title" }, "Category"), categories,
      h("p", { className: "field-title" }, "Who paid?"), payers,
      h("p", { className: "field-title" }, "Split between"), modes, summary, rows,
      error,
      expense && h("button", { className: "btn danger", type: "button", onclick: remove }, "Delete expense")),
    bottom(h("button", { className: "btn lime", onclick: save }, "✓ Save expense")));
  draw();
}

/* ---------- Settle up ---------- */
function settleScreen(trip) {
  var payments = settlements(balances(trip));
  var total = payments.reduce(function (sum, p) { return sum + p.amount; }, 0);
  show(
    header({
      back: "#/t/" + trip.id, tag: trip.name, title: "Settle up",
      extra: h("div", { className: "total-row" },
        h("span", {}, h("span", { className: "small-label muted" }, "Total to settle"), h("span", { className: "total" }, rupees(total))),
        h("span", { className: "pill tangerine" }, payments.length + (payments.length === 1 ? " payment" : " payments")))
    }),
    h("main", {},
      h("h2", {}, "Who pays whom"),
      payments.length ? h("p", { className: "small" }, "UPI works on a phone with a UPI app. Check the receiver's name before paying, then tap Mark as paid.") : null,
      payments.length ? payments.map(function (p) {
        var from = friendName(trip, p.from), to = friendName(trip, p.to);
        return h("div", { className: "card" },
          h("div", { className: "arrow" }, avatar(from), "→", avatar(to)),
          h("div", { className: "pay-row" }, h("span", {}, from + " pays " + to), h("strong", {}, rupees(p.amount))),
          h("a", { className: "btn outline remind", href: whatsappLink(trip, p), target: "_blank", rel: "noopener" }, "Remind on WhatsApp"),
          h("button", { className: "btn lime upi", type: "button", onclick: function () { payByUpi(trip.id, p); } }, "Pay with UPI"),
          upiIdOf(trip, p.to) ? h("button", { className: "rename change-upi", type: "button", onclick: function () { askUpiId(trip.id, p, false); } },
            to + "'s UPI ID: " + upiIdOf(trip, p.to) + " (change)") : null,
          h("button", { className: "btn dark paid", type: "button", onclick: function () { markPaid(trip.id, p); } }, "Mark as paid"));
      }) : h("div", { className: "card plus" }, h("strong", {}, "All settled. Nobody owes anything.")),
      (trip.payments || []).length ? h("h2", { className: "spaced" }, "Paid") : null,
      (trip.payments || []).map(function (p) {
        return h("div", { className: "card plus" },
          h("div", { className: "pay-row" },
            h("span", {}, friendName(trip, p.from) + " paid " + friendName(trip, p.to)), h("strong", {}, rupees(p.amount))),
          h("button", { className: "rename undo", type: "button", onclick: function () { undoPaid(trip.id, p.id); } }, "Undo"));
      })));
}

// Opens WhatsApp with the message typed; you pick the friend and press send.
// "me" is only used when the money is owed to the person who made the trip.
function whatsappLink(trip, payment) {
  var whom = !trip.youId || payment.to === trip.youId ? "me" : friendName(trip, payment.to);
  var message = "You owe " + whom + " " + rupees(payment.amount) + " for " + trip.name;
  return "https://wa.me/?text=" + encodeURIComponent(message);
}

function upiIdOf(trip, id) {
  return trip.friends.filter(function (f) { return f.id === id; })[0].upi || "";
}

// A "upi://" link asks the phone to open a UPI app with the details filled in.
function upiLink(trip, payment) {
  var details = {
    pa: upiIdOf(trip, payment.to), pn: friendName(trip, payment.to),
    am: payment.amount, cu: "INR", tn: trip.name
  };
  return "upi://pay?" + Object.keys(details).map(function (key) {
    return key + "=" + encodeURIComponent(details[key]);
  }).join("&");
}

function openLink(url) { location.href = url; }

function payByUpi(tripId, payment) {
  var trip = getTrip(tripId);
  if (upiIdOf(trip, payment.to)) openLink(upiLink(trip, payment));
  else askUpiId(tripId, payment, true);
}

function askUpiId(tripId, payment, thenPay) {
  var trip = getTrip(tripId);
  var name = friendName(trip, payment.to);
  var input = h("input", { id: "upi-id", placeholder: "name@bank", value: upiIdOf(trip, payment.to), maxLength: 80, autocomplete: "off", autocapitalize: "off" });
  var error = h("p", { className: "error", role: "alert" });
  popup(name + "'s UPI ID", [
    h("label", { htmlFor: "upi-id" }, "Ask " + name + " for it"), input, error
  ], thenPay ? "Pay" : "Save", "lime", function () {
    var value = input.value.trim();
    if (!/^[\w.\-]{2,}@[a-zA-Z][a-zA-Z0-9.\-]+$/.test(value)) {
      error.textContent = "A UPI ID looks like name@bank.";
      return false;
    }
    var latest = getTrip(tripId);
    latest.friends.forEach(function (f) { if (f.id === payment.to) f.upi = value; });
    if (!saveTrip(latest)) return false;
    render();
    if (thenPay) openLink(upiLink(latest, payment));
  });
}

function markPaid(tripId, payment) {
  var latest = getTrip(tripId);
  // Only record it if it is still owed (another tab may have changed things).
  var stillOwed = settlements(balances(latest)).some(function (p) {
    return p.from === payment.from && p.to === payment.to && p.amount === payment.amount;
  });
  if (stillOwed) {
    latest.payments = (latest.payments || []).concat({ id: newId(), from: payment.from, to: payment.to, amount: payment.amount });
    saveTrip(latest);
  }
  render();
}

function undoPaid(tripId, paymentId) {
  var latest = getTrip(tripId);
  latest.payments = latest.payments.filter(function (p) { return p.id !== paymentId; });
  if (saveTrip(latest)) render();
}

/* ---------- Missing trip ---------- */
function notFoundScreen() {
  show(
    header({ title: "Trip not found" }),
    h("main", {}, h("div", { className: "card" },
      h("p", {}, "This trip is not saved in this browser. For now, a trip only opens on the phone or computer where it was created."),
      h("a", { className: "btn dark", href: "#/" }, "Back to trips"))));
}

function render() {
  var parts = location.hash.replace(/^#\/?/, "").split("/");
  window.scrollTo(0, 0);
  if (!parts[0]) return homeScreen();
  if (parts[0] === "new") return createScreen();
  var trip = parts[0] === "t" && getTrip(parts[1]);
  if (!trip) return notFoundScreen();
  if (!parts[2]) return tripScreen(trip);
  if (parts[2] === "add") return expenseScreen(trip);
  if (parts[2] === "settle") return settleScreen(trip);
  var expense = trip.expenses.filter(function (e) { return e.id === parts[3]; })[0];
  if (parts[2] === "edit" && expense) return expenseScreen(trip, expense);
  return tripScreen(trip);
}

window.addEventListener("hashchange", render);
render();
