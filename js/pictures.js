// Everything that is only for looks: trip photos, small icons and each friend's colour.
// Photos are free ones from Unsplash, stored in img/ (credits are in README.md).

// The trip's name picks its photo. Nothing matched = the open road.
var SCENES = [
  ["charminar", "hyderabad hyd charminar secunderabad golconda"],
  ["backwater", "kerala alleppey alappuzha kochi cochin kumarakom kollam backwaters backwater houseboat"],
  ["fort", "jaipur udaipur jodhpur jaisalmer bikaner rajasthan pushkar amber fort palace desert"],
  ["snow", "manali shimla kasol himachal spiti leh ladakh kashmir gulmarg srinagar pahalgam auli kedarnath dharamshala mcleodganj sikkim gangtok darjeeling nainital mussoorie himalaya himalayas mountain mountains snow trek"],
  ["beach", "goa beach gokarna vizag visakhapatnam pondicherry pondy puducherry varkala kovalam andaman andamans puri alibaug alibag diu daman lakshadweep maldives bali phuket sea island"]
];

function sceneFor(name) {
  var words = (name || "").toLowerCase().split(/[^a-z]+/);
  for (var i = 0; i < SCENES.length; i++) {
    var places = SCENES[i][1].split(" ");
    if (words.some(function (w) { return places.indexOf(w) !== -1; })) return SCENES[i][0];
  }
  return "road";
}

function photo(name) {
  var scene = sceneFor(name);
  return h("img", { className: "photo " + scene, src: "img/" + scene + ".webp", alt: "" });
}

// Changes a photo already on the screen, once the new one has loaded.
function changePhoto(img, name) {
  var scene = sceneFor(name);
  if (img.wanted === scene || (!img.wanted && img.classList.contains(scene))) return;
  img.wanted = scene;
  var next = new Image();
  next.onload = function () {
    if (img.wanted !== scene) return;
    img.src = next.src;
    img.className = "photo " + scene + " fresh";
    setTimeout(function () { img.classList.remove("fresh"); }, 400);
  };
  next.src = "img/" + scene + ".webp";
}

/* ---------- Icons: simple line drawings ---------- */
var ICONS = {
  Food: '<path d="M4 11h16a8 8 0 0 1-5 7.4V20H9v-1.6A8 8 0 0 1 4 11Z"/><path d="M9 7.5c-1-1 1-2 0-3.5M13 7.5c-1-1 1-2 0-3.5"/>',
  Travel: '<path d="M4 16v-4l2-5.5A2 2 0 0 1 7.9 5h8.2A2 2 0 0 1 18 6.5l2 5.5v4a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1ZM4 12h16M6 17v2M18 17v2M7.5 14.5h1M15.5 14.5h1"/>',
  Stay: '<path d="M3 19V6M3 16h18v3M21 16v-3a3 3 0 0 0-3-3h-7v6"/><circle cx="7" cy="12" r="1.8"/>',
  Other: '<path d="M5 8h14l-1 12H6L5 8ZM9 8V7a3 3 0 0 1 6 0v1"/>',
  chat: '<path d="M4 20l1.3-4A8 8 0 1 1 8.3 19L4 20Z"/>',
  phone: '<rect x="7" y="3" width="10" height="18" rx="2"/><path d="M11 18h2"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  link: '<path d="M10 14a4 4 0 0 0 6 .4l3-3a4 4 0 0 0-5.6-5.6L12 7.2M14 10a4 4 0 0 0-6-.4l-3 3a4 4 0 0 0 5.6 5.6L12 16.8"/>'
};

function icon(name) {
  var box = h("span", { className: "svg", "aria-hidden": "true" });
  box.innerHTML = '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + ICONS[name] + "</svg>";
  return box;
}

// A round coloured badge with the category's icon. The colours are in css/styles.css.
function badge(category) {
  var box = icon(category);
  box.className = "badge cat-" + category.toLowerCase();
  return box;
}

/* ---------- Friends' colours ---------- */
// Each friend keeps one colour on every screen. It comes from their id, so renaming
// does not change it. Two friends only share a colour when there are more than 8.
var colourOf = {};
function colourFriends(friends) {
  var used = {};
  colourOf = {};
  friends.slice().sort(function (a, b) { return (a.id || "") < (b.id || "") ? -1 : a.id === b.id ? 0 : 1; }).forEach(function (f, i) {
    var n = f.id ? parseInt(f.id.slice(0, 6), 16) % 8 : i % 8;
    for (var tries = 0; used[n] && tries < 8; tries++) n = (n + 1) % 8;
    used[n] = true;
    colourOf[f.name] = n;
  });
}

/* ---------- All settled ---------- */
function confetti() {
  var pieces = [];
  for (var i = 0; i < 26; i++) {
    pieces.push(h("i", { style: "left:" + ((i * 37) % 100) + "%;animation-delay:" + (i % 9) * 70 + "ms;--turn:" + (i * 73 % 360) + "deg;--rest:" + (i * 29 % 88) + "%" }));
  }
  return h("div", { className: "confetti", "aria-hidden": "true" }, pieces);
}
