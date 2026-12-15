// Saving and loading. Trips live online (Supabase). Only two small things stay on this phone:
// 1. a secret "phone key", which proves you are the person who added a bill or made a trip
// 2. which trips you opened, and which friend in each one is you

function randomText(bytes) {
  var data = crypto.getRandomValues(new Uint8Array(bytes));
  return Array.prototype.map.call(data, function (b) { return ("0" + b.toString(16)).slice(-2); }).join("");
}

function readLocal(name, fallback) {
  try { return JSON.parse(localStorage.getItem(name)) || fallback; } catch (error) { return fallback; }
}

function writeLocal(name, value) {
  try { localStorage.setItem(name, JSON.stringify(value)); } catch (error) { /* private mode: carry on */ }
}

function phoneKey() {
  var key = readLocal("swf-phone-key", "");
  if (!key) { key = randomText(24); writeLocal("swf-phone-key", key); }
  return key;
}

// Calls one of the database's safe actions. Throws an Error with a plain message.
async function rpc(action, args) {
  var response;
  try {
    response = await fetch(SUPABASE_URL + "/rest/v1/rpc/" + action, {
      method: "POST",
      headers: { "apikey": SUPABASE_KEY, "Content-Type": "application/json" },
      body: JSON.stringify(args || {})
    });
  } catch (networkProblem) {
    var offline = new Error("No internet. Check your connection and try again.");
    offline.offline = true;
    throw offline;
  }
  if (!response.ok) {
    var detail = {};
    try { detail = await response.json(); } catch (notJson) { /* ignore */ }
    throw new Error(friendly(detail.message || "Something went wrong. Try again."));
  }
  var text = await response.text();
  return text ? JSON.parse(text) : null;
}

function friendly(message) {
  if (message.indexOf("friends_one_name_per_trip") !== -1) return "That name is already in the trip. Add a surname or initial.";
  if (message.indexOf("expenses_amount_check") !== -1) return "That amount is too large.";
  if (message.indexOf("friends_upi_check") !== -1) return "A UPI ID looks like name@bank.";
  return message;
}

/* ---------- Trips ---------- */

// Returns the trip, or null if there is no such trip. trip.youId is you on this phone.
async function loadTrip(code) {
  if (!/^[0-9a-f]{32}$/.test(code)) return null;
  var trip = await rpc("get_trip", { p_code: code, p_phone_key: phoneKey() });
  if (trip) {
    var me = readLocal("swf-me", {})[code];
    var known = trip.friends.some(function (f) { return f.id === me; });
    trip.youId = known ? me : null;
    rememberTrip(trip.id, trip.name, !!trip.deletedOn);
  }
  return trip;
}

// names[0] is the person creating the trip.
async function createTrip(name, names) {
  var trip = await rpc("create_trip", { p_name: name, p_friends: names, p_phone_key: phoneKey() });
  setMe(trip.id, trip.creatorId);
  rememberTrip(trip.id, trip.name, false);
  return trip;
}

/* ---------- On this phone only ---------- */
function savedTrips() { return readLocal("swf-trips", []); }

function rememberTrip(code, name, deleted) {
  var list = savedTrips().filter(function (t) { return t.code !== code; });
  list.unshift({ code: code, name: name, deleted: deleted });
  writeLocal("swf-trips", list);
}

function setMe(code, friendId) {
  var map = readLocal("swf-me", {});
  if (friendId) map[code] = friendId; else delete map[code];
  writeLocal("swf-me", map);
}
