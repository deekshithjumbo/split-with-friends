// The screens. The part of the link after "#" decides which one shows.
var app = document.getElementById("app");
var CATEGORIES = ["Food", "Travel", "Stay", "Other"];
var renderToken = 0;

// Expenses saved before categories existed count as "Other".
function categoryOf(expense) { return expense.category || "Other"; }

function tag(category) {
  return h("span", { className: "tag cat-" + category.toLowerCase() }, category);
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
  return h("span", { className: "avatar colour-" + (colourOf[name] || 0), "aria-hidden": "true" }, Array.from(name)[0].toUpperCase());
}

function header(options) {
  // options.photo is the trip's name; it picks the picture behind the title.
  return h("header", { className: "top" + (options.photo !== undefined ? " with-photo" : "") + (options.short ? " short" : "") },
    options.photo !== undefined && photo(options.photo),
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

// The friend who is you, on this phone, is shown as "(You)".
function cardName(trip, friend) {
  return friend.name + (friend.id === trip.youId ? " (You)" : "");
}

// Runs a database action. A problem goes in the given message line, or in a pop-up.
async function attempt(task, errorLine) {
  try {
    await task();
    return true;
  } catch (problem) {
    if (errorLine) errorLine.textContent = problem.message;
    else notice(problem.message);
    return false;
  }
}

// The app's own pop-ups. They sit inside the screen, so leaving the screen
// (for example with the Back button) also removes them.
function popup(title, content, confirmLabel, confirmStyle, onConfirm) {
  function shut() { box.close(); box.remove(); }
  // onConfirm can return false (or a promise of false) to keep the pop-up open.
  var box = h("dialog", { className: "popup", "aria-labelledby": "popup-title", onclose: function () { box.remove(); } },
    h("h2", { id: "popup-title" }, title),
    content,
    h("div", { className: "grid" },
      h("button", { className: "btn outline", type: "button", autofocus: true, onclick: shut }, "Cancel"),
      h("button", {
        className: "btn confirm " + confirmStyle, type: "button",
        onclick: function () {
          var result = onConfirm();
          if (result && result.then) result.then(function (keep) { if (keep !== false) shut(); });
          else if (result !== false) shut();
        }
      }, confirmLabel)));
  app.append(box);
  box.showModal();
}

function notice(message) {
  var box = h("dialog", { className: "popup", "aria-labelledby": "popup-title", onclose: function () { box.remove(); } },
    h("h2", { id: "popup-title" }, "Could not do that"),
    h("p", {}, message),
    h("button", { className: "btn lime", type: "button", autofocus: true, onclick: function () { box.close(); box.remove(); } }, "OK"));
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
    h("p", {}, "Delete \"" + trip.name + "\"? It stays viewable and can be restored for 30 days, then it is removed for good."),
    "Delete", "danger", function () {
      return attempt(async function () {
        await rpc("delete_trip", { p_code: trip.id, p_phone_key: phoneKey() });
        rememberTrip(trip.id, trip.name, true);
        go("/");
      }).then(function (ok) { return ok; });
    });
}

function renameFriend(trip, friend) {
  var typed = prompt("New name for " + friend.name, friend.name);
  if (typed === null) return;
  var name = typed.trim().slice(0, 30);
  var problem = nameProblem(name, trip.friends.filter(function (f) { return f.id !== friend.id; }));
  if (problem) return alert(problem);
  attempt(async function () {
    await rpc("rename_friend", { p_code: trip.id, p_friend: friend.id, p_name: name });
    render(true);
  });
}

/* ---------- Home: the trips you opened on this phone ---------- */
function homeScreen() {
  var all = savedTrips();
  if (!all.length) return createScreen();
  var active = all.filter(function (t) { return !t.deleted; });
  var deleted = all.filter(function (t) { return t.deleted; });
  function row(trip) {
    return h("a", { className: "trip-link" + (trip.deleted ? " deleted" : ""), href: "#/t/" + trip.code }, photo(trip.name),
      h("span", { className: "grow" }, h("strong", {}, trip.name),
        h("span", { className: "trip-more" }, trip.deleted ? "Open to restore" : "Open trip")),
      h("span", { className: "go", "aria-hidden": "true" }, "→"));
  }
  show(
    header({ title: "Your trips", text: "Trips you opened on this phone." }),
    h("main", {},
      active.map(row),
      deleted.length ? h("h2", { className: "spaced" }, "Recently deleted") : null,
      deleted.map(row)),
    bottom(h("a", { className: "btn lime", href: "#/new" }, "+ New trip")));
}

/* ---------- Create a trip ---------- */
function createScreen() {
  var friends = [];
  var error = h("p", { className: "error", role: "alert" });
  var list = h("div", { className: "stack" });
  var count = h("span", { className: "mono" });
  var tripName = h("input", { id: "trip-name", placeholder: "Goa trip", maxLength: 50, autocomplete: "off",
    oninput: function () { changePhoto(app.querySelector(".top .photo"), tripName.value); } });
  var you = h("input", { id: "you", placeholder: "Your name", maxLength: 30, autocomplete: "off", oninput: draw });
  var createButton = h("button", { className: "btn lime", onclick: create }, "Create trip →");

  // The creator first, then everyone added.
  function everyone() {
    var name = you.value.trim();
    return (name ? [{ name: name, mine: true }] : []).concat(friends);
  }

  function draw() {
    var people = everyone();
    count.textContent = people.length + " added";
    colourFriends(people);
    list.replaceChildren.apply(list, people.map(function (f) {
      return h("div", { className: "person-row" + (f.mine ? " plus" : "") }, avatar(f.name),
        h("span", { className: "grow" }, f.name + (f.mine ? " (You)" : "")),
        !f.mine && h("button", {
          className: "icon", type: "button", "aria-label": "Remove " + f.name,
          onclick: function () { friends.splice(friends.indexOf(f), 1); draw(); }
        }, "✕"));
    }));
    if (!people.length) list.append(h("p", { className: "small hint" }, "Everyone you add shows up here with their own colour."));
  }

  function add(name, input) {
    error.textContent = nameProblem(name, everyone());
    if (error.textContent) return false;
    friends.push({ name: name });
    input.value = "";
    input.focus();
    draw();
    return true;
  }

  var adder = friendInput(add);

  async function create() {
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
      error.textContent = "";
      createButton.disabled = true;
      var made = null;
      var ok = await attempt(async function () {
        made = await createTrip(tripName.value.trim(), people.map(function (p) { return p.name; }));
      }, error);
      createButton.disabled = false;
      if (ok) go("/t/" + made.id);
    }
  }

  show(
    header({
      title: "Create a trip", tag: "NEW TRIP", photo: "",
      text: "Name your group trip and add friends to start splitting in ₹."
    }),
    h("main", {},
      h("label", { htmlFor: "you" }, "Who are you?"), you,
      h("label", { htmlFor: "trip-name" }, "Trip name"), tripName,
      h("label", { htmlFor: "friend" }, "Add friends"), adder.form,
      error,
      h("div", { className: "section-head" }, h("h2", {}, "Travellers"), count),
      list),
    bottom(createButton));
  draw();
}

/* ---------- Someone opens a link: who are you? ---------- */
function chooseMeScreen(trip) {
  var error = h("p", { className: "error", role: "alert" });
  var adder = friendInput(function (name) {
    error.textContent = nameProblem(name, trip.friends);
    if (error.textContent) return;
    attempt(async function () {
      var id = await rpc("add_friend", { p_code: trip.id, p_name: name });
      setMe(trip.id, id);
      render(true);
    }, error);
  });
  show(
    header({ title: "Who are you?", tag: trip.name, photo: trip.name, text: "Pick your name so the app can show \"You\" on your card." }),
    h("main", {},
      h("div", { className: "stack" }, trip.friends.map(function (f) {
        return h("button", {
          className: "choice", type: "button",
          onclick: function () { setMe(trip.id, f.id); render(true); }
        }, avatar(f.name), f.name);
      })),
      h("h2", { className: "spaced" }, "My name is not here"), adder.form, error));
}

/* ---------- Trip home ---------- */
function tripScreen(trip) {
  var readOnly = !!trip.deletedOn;
  var total = trip.expenses.reduce(function (sum, e) { return sum + e.amount; }, 0);
  var bal = balances(trip);
  var empty = !trip.expenses.length && !trip.payments.length;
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
    error.textContent = nameProblem(name, trip.friends);
    if (error.textContent) return;
    attempt(async function () {
      await rpc("add_friend", { p_code: trip.id, p_name: name });
      render(true);
    }, error);
  });

  var shareNote = h("p", { className: "small", role: "status" });
  function share() {
    var note = location.protocol === "file:"
      ? "This link only works on this computer until the app is on the web."
      : "Anyone with this link can see this trip and add to it.";
    function manual() { shareNote.textContent = "Copy this link: " + location.href + " (" + note + ")"; }
    if (!navigator.clipboard) return manual();
    navigator.clipboard.writeText(location.href).then(function () {
      shareNote.textContent = "Link copied. " + note;
    }, manual);
  }

  function spentOn(c) {
    return trip.expenses.reduce(function (sum, e) { return sum + (categoryOf(e) === c ? e.amount : 0); }, 0);
  }

  var someLocked = trip.expenses.some(function (e) { return !e.canEdit; });

  show(
    header({
      title: trip.name, photo: trip.name,
      tag: new Date(trip.created).toLocaleDateString("en-IN", { month: "short", year: "numeric" }).toUpperCase(),
      text: "Total spent by " + trip.friends.length + " friends",
      extra: h("div", { className: "total-row" },
        h("span", { className: "total" }, rupees(total)),
        h("span", { className: "pill tangerine" }, trip.expenses.length + (trip.expenses.length === 1 ? " bill" : " bills")))
    }),
    h("main", {},
      readOnly && h("div", { className: "card outlined deleted-note" },
        h("h2", {}, "This trip was deleted"),
        h("p", { className: "small" }, "You can look, but nothing can be changed. It is removed for good 30 days after deletion (deleted " +
          new Date(trip.deletedOn).toLocaleDateString("en-IN") + ")."),
        trip.isCreator
          ? h("button", {
            className: "btn lime restore", type: "button",
            onclick: function () {
              attempt(async function () {
                await rpc("restore_trip", { p_code: trip.id, p_phone_key: phoneKey() });
                rememberTrip(trip.id, trip.name, false);
                render(true);
              });
            }
          }, "Restore trip")
          : h("p", { className: "small" }, "Only the trip creator can restore it.")),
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
      !readOnly && h("a", { className: "btn lime", href: "#/t/" + trip.id + "/add" },
        empty ? "+ Add first expense" : "+ Add expense"),
      empty
        ? !readOnly && h("div", { className: "card outlined empty" },
          h("div", { className: "badges" }, badge("Travel"), badge("Food"), badge("Stay")),
          h("h2", {}, "No expenses yet"),
          h("p", { className: "small" }, "Add your first cab ride, chai stop, or stay booking in rupees to start tracking who owes whom."))
        : [h("h2", { className: "spaced" }, "By category"),
          total > 0 && h("div", { className: "spend-bar", "aria-hidden": "true" }, CATEGORIES.map(function (c) {
            return spentOn(c) > 0 && h("i", { className: "cat-" + c.toLowerCase(), style: "flex-grow:" + spentOn(c) });
          })),
          h("div", { className: "grid totals" }, CATEGORIES.map(function (c) {
            return h("div", { className: "total-tile" }, badge(c),
              h("div", {}, h("span", { className: "small" }, c), h("strong", {}, rupees(spentOn(c)))));
          })),
          h("h2", { className: "spaced" }, "Expenses"), search, noMatch,
          trip.expenses.slice().reverse().map(function (e) {
            var people = Object.keys(e.shares).filter(function (id) { return e.shares[id] > 0; }).length;
            var editable = e.canEdit && !readOnly;
            var rowProps = { className: "expense", "data-name": e.what.toLowerCase() };
            if (editable) rowProps.href = "#/t/" + trip.id + "/edit/" + e.id;
            return h(editable ? "a" : "div", rowProps, badge(categoryOf(e)),
              h("span", { className: "grow" }, h("span", { className: "what" }, e.what),
                h("span", { className: "small" }, friendName(trip, e.paidBy) + " paid · " + people + (people === 1 ? " way" : " ways")),
                tag(categoryOf(e))),
              h("span", { className: "right" }, h("strong", { className: "amount" }, rupees(e.amount)),
                editable && h("span", { className: "small" }, "Edit ›")));
          }),
          someLocked && !readOnly && h("p", { className: "small" }, "Only the person who added a bill, or the trip creator, can change it.")],
      h("h2", { className: "spaced" }, "Friends"),
      h("div", { className: "stack" }, trip.friends.map(function (f) {
        return h("div", { className: "person-row" }, avatar(f.name), h("span", { className: "grow" }, cardName(trip, f)),
          !readOnly && h("button", {
            className: "rename", type: "button", "aria-label": "Rename " + f.name,
            onclick: function () { renameFriend(trip, f); }
          }, "Rename"));
      })),
      trip.youId && h("button", { className: "rename not-you", type: "button", onclick: function () { setMe(trip.id, null); render(true); } },
        "Not " + friendName(trip, trip.youId) + "? Switch"),
      !readOnly && [h("h2", { className: "spaced" }, "Add a friend"), adder.form, error],
      h("button", { className: "btn outline", type: "button", onclick: share }, icon("link"), "Share trip link"), shareNote,
      h("a", { className: "text-link", href: "#/" }, "All trips"),
      trip.isCreator && !readOnly && h("button", { className: "btn danger delete-trip", type: "button", onclick: function () { askDeleteTrip(trip); } }, "Delete trip")));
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
  var saveButton = h("button", { className: "btn lime", onclick: save }, "✓ Save expense");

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

  function choice(label, selected, onclick, picture) {
    return h("button", { type: "button", className: "choice" + (selected ? " selected" : ""), "aria-pressed": String(selected), onclick: onclick },
      picture, label);
  }

  function draw() {
    payers.replaceChildren.apply(payers, trip.friends.map(function (f) {
      return choice(f.name, state.paidBy === f.id, function () { state.paidBy = f.id; draw(); }, avatar(f.name));
    }));
    categories.replaceChildren.apply(categories, CATEGORIES.map(function (c) {
      return choice(c, state.category === c, function () { state.category = c; draw(); }, badge(c));
    }));
    modes.replaceChildren.apply(modes, [["equal", "Equally"], ["unequal", "Unequally"]].map(function (m) {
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
    error.textContent = "";
    if (total > 50000) return askLargeAmount(total, function () { store(total, shares); });
    store(total, shares);
  }

  async function store(total, shares) {
    saveButton.disabled = true;
    var ok = await attempt(async function () {
      await rpc("save_expense", {
        p_code: trip.id, p_phone_key: phoneKey(), p_expense: expense ? expense.id : null,
        p_what: what.value.trim(), p_amount: total, p_paid_by: state.paidBy,
        p_category: state.category, p_mode: state.mode,
        p_shares: trip.friends.map(function (f) {
          var part = shares[f.id] || 0;
          return { friend: f.id, amount: part, ticked: state.mode === "equal" ? !!state.sharing[f.id] : part > 0 };
        })
      });
    }, error);
    saveButton.disabled = false;
    if (ok) go("/t/" + trip.id);
  }

  function fail(message) { error.textContent = message; }

  async function remove() {
    if (!confirm("Delete \"" + expense.what + "\"? This cannot be undone.")) return;
    var ok = await attempt(function () {
      return rpc("delete_expense", { p_code: trip.id, p_phone_key: phoneKey(), p_expense: expense.id });
    }, error);
    if (ok) go("/t/" + trip.id);
  }

  amount.addEventListener("input", update);
  show(
    header({ back: home, tag: trip.name, photo: trip.name, short: true, title: expense ? "Edit expense" : "Add expense" }),
    h("main", {},
      h("label", { htmlFor: "amount" }, "Amount in rupees"),
      h("div", { className: "amount-box" }, "₹", amount),
      h("label", { htmlFor: "what" }, "What for?"), what,
      h("p", { className: "field-title" }, "Category"), categories,
      h("p", { className: "field-title" }, "Who paid?"), payers,
      h("p", { className: "field-title" }, "Split between"), modes, summary, rows,
      error,
      expense && h("button", { className: "btn danger", type: "button", onclick: remove }, "Delete expense")),
    bottom(saveButton));
  draw();
}

/* ---------- Settle up ---------- */
function settleScreen(trip) {
  var readOnly = !!trip.deletedOn;
  var payments = settlements(balances(trip));
  var total = payments.reduce(function (sum, p) { return sum + p.amount; }, 0);
  show(
    header({
      back: "#/t/" + trip.id, tag: trip.name, title: "Settle up", photo: trip.name, short: true,
      extra: h("div", { className: "total-row" },
        h("span", {}, h("span", { className: "small-label muted" }, "Total to settle"), h("span", { className: "total" }, rupees(total))),
        h("span", { className: "pill tangerine" }, payments.length + (payments.length === 1 ? " payment" : " payments")))
    }),
    h("main", {},
      h("h2", {}, "Who pays whom"),
      payments.length && !readOnly ? h("p", { className: "small" }, "UPI works on a phone with a UPI app. Check the receiver's name before paying, then tap Mark as paid.") : null,
      payments.length ? payments.map(function (p) {
        var from = friendName(trip, p.from), to = friendName(trip, p.to);
        return h("div", { className: "card" },
          h("div", { className: "arrow" }, avatar(from), h("span", { className: "line", "aria-hidden": "true" }, "→"), avatar(to)),
          h("div", { className: "pay-row" }, h("span", {}, from + " pays " + to), h("strong", {}, rupees(p.amount))),
          !readOnly && [
            h("a", { className: "btn outline remind", href: whatsappLink(trip, p), target: "_blank", rel: "noopener" }, icon("chat"), "Remind on WhatsApp"),
            h("button", { className: "btn lime upi", type: "button", onclick: function () { payByUpi(trip, p); } }, icon("phone"), "Pay with UPI"),
            upiIdOf(trip, p.to) ? h("button", { className: "rename change-upi", type: "button", onclick: function () { askUpiId(trip, p, false); } },
              to + "'s UPI ID: " + upiIdOf(trip, p.to) + " (change)") : null,
            h("button", { className: "btn dark paid", type: "button", onclick: function () { markPaid(trip, p); } }, icon("check"), "Mark as paid")]);
      }) : h("div", { className: "card plus settled" }, confetti(),
        h("span", { className: "big-check" }, icon("check")),
        h("strong", {}, "All settled. Nobody owes anything."),
        h("div", { className: "badges" }, trip.friends.map(function (f) { return avatar(f.name); }))),
      trip.payments.length ? h("h2", { className: "spaced" }, "Paid") : null,
      trip.payments.map(function (p) {
        return h("div", { className: "card plus" },
          h("div", { className: "pay-row" },
            h("span", {}, friendName(trip, p.from) + " paid " + friendName(trip, p.to)), h("strong", {}, rupees(p.amount))),
          !readOnly && h("button", { className: "rename undo", type: "button", onclick: function () { undoPaid(trip, p.id); } }, "Undo"));
      })));
}

// Opens WhatsApp with the message typed; you pick the friend and press send.
// "me" is only used when the money is owed to you on this phone.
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

function payByUpi(trip, payment) {
  if (upiIdOf(trip, payment.to)) openLink(upiLink(trip, payment));
  else askUpiId(trip, payment, true);
}

function askUpiId(trip, payment, thenPay) {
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
    return attempt(async function () {
      await rpc("set_upi", { p_code: trip.id, p_friend: payment.to, p_upi: value });
      var latest = await loadTrip(trip.id);
      render(true);
      if (thenPay) openLink(upiLink(latest, payment));
    }, error);
  });
}

async function markPaid(trip, payment) {
  await attempt(async function () {
    var latest = await loadTrip(trip.id);
    // Only record it if it is still owed (someone else may have changed things).
    var stillOwed = settlements(balances(latest)).some(function (p) {
      return p.from === payment.from && p.to === payment.to && p.amount === payment.amount;
    });
    if (stillOwed) {
      await rpc("add_payment", { p_code: trip.id, p_from: payment.from, p_to: payment.to, p_amount: payment.amount });
    }
  });
  render(true);
}

function undoPaid(trip, paymentId) {
  attempt(async function () {
    await rpc("delete_payment", { p_code: trip.id, p_payment: paymentId });
    render(true);
  });
}

/* ---------- Problem screens ---------- */
function notFoundScreen() {
  show(
    header({ title: "Trip not found" }),
    h("main", {}, h("div", { className: "card" },
      h("p", {}, "This trip link may be wrong, or the trip was deleted more than 30 days ago."),
      h("a", { className: "btn dark", href: "#/" }, "Back to trips"))));
}

function offlineScreen(problem) {
  show(
    header({ title: problem.offline ? "No internet, try again" : "Something went wrong" }),
    h("main", {}, h("div", { className: "card outlined" },
      h("p", {}, problem.message),
      h("button", { className: "btn lime", type: "button", onclick: function () { render(false); } }, "Try again"))));
}

/* ---------- Choosing the screen ---------- */
async function render(quiet) {
  var token = ++renderToken;
  var parts = location.hash.replace(/^#\/?/, "").split("/");
  if (!quiet) window.scrollTo(0, 0);
  app.classList.toggle("enter", !quiet);   // screens slide in, but not when they only refresh
  if (!parts[0]) return homeScreen();
  if (parts[0] === "new") return createScreen();
  if (parts[0] !== "t") return notFoundScreen();

  if (!quiet) {
    var seen = savedTrips().filter(function (t) { return t.code === parts[1]; })[0];
    show(header(seen ? { title: seen.name, text: "Loading…", photo: seen.name, short: !!parts[2] } : { title: "Loading…" }));
  }
  var trip;
  try {
    trip = await loadTrip(parts[1]);
  } catch (problem) {
    if (token === renderToken) offlineScreen(problem);
    return;
  }
  if (token !== renderToken) return;   // the person already moved on
  if (!trip) return notFoundScreen();

  colourFriends(trip.friends);
  if (!trip.youId && !trip.deletedOn) return chooseMeScreen(trip);
  if (!parts[2]) return tripScreen(trip);
  if (parts[2] === "settle") return settleScreen(trip);
  if (parts[2] === "add" && !trip.deletedOn) return expenseScreen(trip);
  var expense = trip.expenses.filter(function (e) { return e.id === parts[3]; })[0];
  if (parts[2] === "edit" && expense && expense.canEdit && !trip.deletedOn) return expenseScreen(trip, expense);
  return tripScreen(trip);
}

window.addEventListener("hashchange", function () { render(false); });
render(false);
