// Saving and loading. Version 1 keeps everything in this browser (localStorage).
// The online store will replace this file later.
var STORE_KEY = "split-with-friends";

function loadTrips() {
  try {
    return JSON.parse(localStorage.getItem(STORE_KEY)) || {};
  } catch (error) {
    return {};
  }
}

function getTrip(id) {
  var trips = loadTrips();
  return Object.prototype.hasOwnProperty.call(trips, id) ? trips[id] : null;
}

// Reads the latest saved data first, so two open tabs do not wipe each other.
function saveTrip(trip) {
  try {
    var trips = loadTrips();
    trips[trip.id] = trip;
    localStorage.setItem(STORE_KEY, JSON.stringify(trips));
    return true;
  } catch (error) {
    alert("Could not save. Your browser may be in private mode or out of space.");
    return false;
  }
}

function deleteTrip(id) {
  try {
    var trips = loadTrips();
    delete trips[id];
    localStorage.setItem(STORE_KEY, JSON.stringify(trips));
    return true;
  } catch (error) {
    alert("Could not delete. Your browser may be in private mode.");
    return false;
  }
}

function newId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}
