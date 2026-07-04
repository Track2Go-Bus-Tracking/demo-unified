/* ============================================================
   CommutAI — Passenger App
   All data below is 100% simulated in-memory (no backend/API).
   ============================================================ */

/* ---------- Fake data store ---------- */
const DB = {
  passenger: { name: "Juan Dela Cruz", initials: "JD", type: "Regular" },
  terminals: [
    { name: "Manolo Fortich Central Terminal", brgy: "Poblacion", dist: "0.4 km", status: "ok", buses: 6 },
    { name: "Agora Terminal", brgy: "Cagayan de Oro", dist: "27.9 km", status: "busy", buses: 14 },
  ],
  upcoming: [
    { title: "Manolo Fortich ⇄ Agora", sub: "Bus 014 · Terminal A", time: "2:10 PM" },
  ],
  history: [
    { route: "Manolo Fortich ⇄ Agora", date: "Jun 28, 2026", fare: "₱65.00", status: "Completed" },
    { route: "Manolo Fortich ⇄ Agora", date: "Jun 24, 2026", fare: "₱65.00", status: "Completed" },
    { route: "Manolo Fortich ⇄ Agora", date: "Jun 19, 2026", fare: "₱65.00", status: "Completed" },
    { route: "Manolo Fortich ⇄ Agora", date: "Jun 12, 2026", fare: "₱65.00", status: "Completed" },
  ],
  notifications: [
    { type: "info", icon: "fa-bus", title: "Bus arriving in 3 minutes", text: "Bus 014 is approaching Manolo Fortich Central Terminal.", time: "Just now" },
    { type: "warn", icon: "fa-users", title: "Terminal crowded", text: "Agora Terminal is experiencing high passenger volume.", time: "12 min ago" },
    { type: "info", icon: "fa-circle-check", title: "Trip completed", text: "Your trip to Cagayan de Oro has been marked complete.", time: "Yesterday" },
    { type: "danger", icon: "fa-ban", title: "Bus full", text: "Bus 014 has reached maximum capacity.", time: "Yesterday" },
    { type: "info", icon: "fa-bullhorn", title: "Schedule update", text: "An additional 5:30 PM trip has been added on the Manolo Fortich ⇄ Cagayan de Oro route.", time: "2 days ago" },
  ],
  weathers: [
    { icon: "fa-cloud-sun", temp: "29°C", desc: "Partly cloudy · Manolo Fortich" },
    { icon: "fa-sun", temp: "32°C", desc: "Sunny · Manolo Fortich" },
    { icon: "fa-cloud-showers-heavy", temp: "25°C", desc: "Light rain · Manolo Fortich" },
    { icon: "fa-cloud", temp: "27°C", desc: "Overcast · Manolo Fortich" },
  ],
};

/* ---------- Navigation ---------- */
function goTo(screenName){
  document.querySelectorAll(".screen").forEach(s => s.classList.remove("active"));
  const target = document.querySelector(`.screen[data-screen="${screenName}"]`);
  if(target){ target.classList.add("active"); target.scrollTop = 0; }

  // Bottom nav: visible on home, qronly, notifications, profile
  const tabsWithNav = ["home","qronly","notifications","profile"];
  const bottomNav = document.getElementById("bottom-nav");
  bottomNav.style.display = tabsWithNav.includes(screenName) ? "flex" : "none";
  document.querySelectorAll(".nav-item").forEach(item => {
    item.classList.toggle("active", item.dataset.nav === screenName);
  });

  // When navigating to qronly, auto-generate if no code yet
  if(screenName === "qronly") ensureQROnlyCode();
  // When navigating to tracking, refresh the wait card
  if(screenName === "tracking") renderTrackWaitCard();
}

function showToast(msg){
  const toast = document.getElementById("toast");
  toast.innerHTML = `<i class="fa-solid fa-circle-check"></i> ${msg}`;
  toast.classList.add("show");
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => toast.classList.remove("show"), 2400);
}

/* Wire up data-nav clicks */
document.addEventListener("click", (e) => {
  const el = e.target.closest("[data-nav]");
  if(!el) return;
  if(el.tagName === "FORM") return;
  e.preventDefault();
  goTo(el.dataset.nav);
  if(el.dataset.toast) showToast(el.dataset.toast);
});

/* Forms with data-nav navigate on submit (simulated auth) */
document.addEventListener("submit", (e) => {
  const form = e.target.closest("form[data-nav]");
  if(!form) return;
  if(form.id === "ticket-form") return;
  e.preventDefault();
  goTo(form.dataset.nav);
  if(form.dataset.toast) showToast(form.dataset.toast);
});

/* ---------- Splash → Login ---------- */
window.addEventListener("load", () => {
  setTimeout(() => { goTo("login"); }, 2200);
});

/* ---------- Route / stop helpers ---------- */
const STOPS_SEQ_MANILO_TO_AGORA = [
  "Manolo Fortich","Dicklum","San Miguel","Lunocan","Alae",
  "Mambatangan","Puerto","Tablon","Cugman","Gusa","Lapasan","Agora",
];

function getRouteDirection(){
  return localStorage.getItem("commutai-route-direction") || "manilo-to-agora";
}

function getPassengerStops(){
  const dir = getRouteDirection();
  const seq = dir === "agora-to-manilo" ? [...STOPS_SEQ_MANILO_TO_AGORA].reverse() : STOPS_SEQ_MANILO_TO_AGORA;
  return seq.map((name, i) => {
    const at = (i === 0) ? 0 : Math.round((i / (seq.length - 1)) * 100);
    return { name, at };
  });
}

function getTripState(){
  try {
    const stored = localStorage.getItem("commutai-trip-state");
    return stored ? JSON.parse(stored) : { status: "Waiting", progress: 0, direction: "manilo-to-agora" };
  } catch (_) {
    return { status: "Waiting", progress: 0, direction: "manilo-to-agora" };
  }
}

/* ---------- Shared location / waiting state ---------- */
const STANDING_CAPACITY = 10;
const PASSENGER_LOCATION_KEY = "commutai-passenger-location";
const BOARDING_LIST_KEY      = "commutai-boarding-list";
const WAITING_REQUESTS_KEY   = "commutai-waiting-requests";
const OCCUPANCY_STATE_KEY    = "commutai-occupancy-state";

let waitRequest     = null;
let waitConfirmTimer = null;
let passengerLocation = null;
let boardingList    = [];
let waitingRequests = [];
let occupancyState  = null;

function loadOccupancyState(){
  try {
    const stored = localStorage.getItem(OCCUPANCY_STATE_KEY);
    occupancyState = stored ? JSON.parse(stored) : null;
  } catch (_) {
    occupancyState = null;
  }
}

function loadBoardingList(){
  try { boardingList = JSON.parse(localStorage.getItem(BOARDING_LIST_KEY)) || []; }
  catch (_) { boardingList = []; }
}

function loadWaitingRequests(){
  try {
    waitingRequests = JSON.parse(localStorage.getItem(WAITING_REQUESTS_KEY)) || [];
    waitRequest = waitingRequests.find(r => r.name === "Juan Dela Cruz") || null;
  } catch (_) {
    waitingRequests = [];
    waitRequest = null;
  }
}

function saveWaitingRequests(){
  localStorage.setItem(WAITING_REQUESTS_KEY, JSON.stringify(waitingRequests));
}

function loadPassengerLocation(){
  try { passengerLocation = JSON.parse(localStorage.getItem(PASSENGER_LOCATION_KEY)) || null; }
  catch (_) { passengerLocation = null; }
}

function savePassengerLocation(label, coords){
  passengerLocation = { label, coords, updatedAt: Date.now() };
  localStorage.setItem(PASSENGER_LOCATION_KEY, JSON.stringify(passengerLocation));
}

/* ---------- Reverse-geocode coords → place name ---------- */
async function reverseGeocode(lat, lon){
  try {
    const url = `https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lon}&format=json`;
    const res  = await fetch(url, { headers: { "Accept-Language": "en" } });
    const data = await res.json();
    // Prefer barangay/village → suburb → town → county as the label
    const a = data.address || {};
    return (
      a.village      || a.suburb     || a.neighbourhood ||
      a.town         || a.city       || a.municipality  ||
      a.county       || a.state      || data.display_name.split(",")[0]
    ).trim();
  } catch (_) {
    return null;
  }
}

/* ---------- Request location then create waiting request ---------- */
function requestLocationAndWait(){
  const btn = document.getElementById("track-wait-btn");
  if(btn){ btn.disabled = true; btn.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> Getting location…`; }

  if(!navigator.geolocation){
    if(btn){ btn.disabled = false; }
    createWaitRequest("Unknown location", null, "Location unavailable");
    showToast("Geolocation not supported — request sent");
    return;
  }

  navigator.geolocation.getCurrentPosition(
    async (pos) => {
      const { latitude: lat, longitude: lon } = pos.coords;
      // Attempt reverse geocode to get a readable place name
      let placeName = await reverseGeocode(lat, lon);
      if(!placeName) placeName = `${lat.toFixed(4)}, ${lon.toFixed(4)}`;
      savePassengerLocation(placeName, { lat, lon });
      createWaitRequest(placeName, { lat, lon }, placeName);
      if(btn){ btn.disabled = false; }
      showToast("Location found — driver notified");
    },
    () => {
      // Permission denied or unavailable — still send request without location
      savePassengerLocation("Location unavailable", null);
      createWaitRequest("Location unavailable", null, "Location unavailable");
      if(btn){ btn.disabled = false; }
      showToast("Location access denied — request sent without GPS");
    },
    { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
  );
}

function createWaitRequest(locationName, coords, locationLabel){
  const id = `WRQ-${Math.floor(Math.random() * 90000 + 10000)}`;
  // Use the nearest route stop name as "stop" for driver display,
  // but also store the resolved place name so all roles can show it.
  waitRequest = {
    id,
    name: "Juan Dela Cruz",
    stop: locationName,          // shown as "Waiting at <stop>" in driver/conductor
    placeName: locationName,     // human-readable place shown to all roles
    accepted: false,
    status: "waiting",
    requestedAt: Date.now(),
    location: locationLabel || null,
    coords: coords || null,
  };
  waitingRequests = waitingRequests.filter(r => r.name !== "Juan Dela Cruz");
  waitingRequests.unshift(waitRequest);
  saveWaitingRequests();
  renderTrackWaitCard();
  renderStandingCard();

  // Auto-simulate driver acknowledgement after 2.4 s
  clearTimeout(waitConfirmTimer);
  waitConfirmTimer = setTimeout(() => {
    if(!waitRequest || waitRequest.status === "passed") return;
    waitRequest.accepted = true;
    const idx = waitingRequests.findIndex(r => r.id === waitRequest.id);
    if(idx !== -1) waitingRequests[idx].accepted = true;
    saveWaitingRequests();
    renderTrackWaitCard();
    renderStandingCard();
    renderNotifications();
    showToast("Driver has seen your request");
  }, 2400);
}

function cancelWaitRequest(){
  clearTimeout(waitConfirmTimer);
  if(waitRequest){
    waitingRequests = waitingRequests.filter(r => r.id !== waitRequest.id);
    saveWaitingRequests();
    waitRequest = null;
  }
  renderTrackWaitCard();
  renderStandingCard();
  showToast("Waiting request canceled");
}

/* ---------- Render: tracking screen wait card ---------- */
function renderTrackWaitCard(){
  const btn       = document.getElementById("track-wait-btn");
  const statusRow = document.getElementById("track-wait-status");
  const statusTxt = document.getElementById("track-wait-status-text");
  const countEl   = document.getElementById("track-wait-count");
  if(!btn) return;

  if(waitRequest){
    if(waitRequest.status === "passed"){
      btn.innerHTML = `<i class="fa-solid fa-rotate"></i> Request new pickup`;
      btn.disabled  = false;
      btn.onclick   = () => { waitRequest = null; renderTrackWaitCard(); };
      statusRow.hidden = false;
      const dot = statusRow.querySelector(".pulse-dot");
      if(dot) dot.style.background = "var(--danger)";
      countEl.textContent = "Bus passed your stop";
      statusTxt.textContent = "Please wait for the next incoming bus";
    } else {
      btn.innerHTML = `<i class="fa-solid fa-xmark"></i> Cancel waiting`;
      btn.disabled  = false;
      btn.onclick   = cancelWaitRequest;
      statusRow.hidden = false;
      const dot = statusRow.querySelector(".pulse-dot");
      if(dot) dot.style.background = "";
      // Show readable place name, not coordinates
      const place = waitRequest.placeName || waitRequest.stop || "your location";
      countEl.textContent = waitRequest.accepted
        ? `Driver heading to ${place}`
        : `Waiting at ${place}`;
      statusTxt.textContent = waitRequest.accepted
        ? "Driver has seen your request"
        : "Request sent — waiting for driver";
    }
  } else {
    btn.innerHTML = `<i class="fa-solid fa-location-dot"></i> I'm waiting here`;
    btn.disabled  = false;
    btn.onclick   = requestLocationAndWait;
    statusRow.hidden = true;
    countEl.textContent = "No active request";
  }
}

/* ---------- Render: standing card (home screen) ---------- */
function renderStandingCard(){
  const capacity = document.getElementById("stand-capacity");
  const message  = document.getElementById("stand-message");
  if(!capacity || !message) return;
  capacity.textContent = `${STANDING_CAPACITY} spots`;
  if(waitRequest && !waitRequest.accepted){
    message.textContent = "Request sent. Standing allowance available if bus is full.";
  } else if(waitRequest && waitRequest.accepted){
    message.textContent = "Driver has seen your request. Prepare to board when the bus arrives.";
  } else {
    message.textContent = "Up to 10 standing passengers can ride when seats are full.";
  }
}

/* ---------- QR-only screen (generate QR, no waiting logic) ---------- */
let qrOnlyCurrentCode = null;

function generateQROnlyCode(){
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let out = "CMT-";
  for(let i = 0; i < 6; i++) out += chars[Math.floor(Math.random() * chars.length)];
  return out;
}

function drawQROnlyCanvas(code){
  const canvas = document.getElementById("qronly-canvas");
  if(!canvas) return;
  const ctx  = canvas.getContext("2d");
  const size = canvas.width;
  const cells = 21;
  const cell  = size / cells;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, size, size);
  ctx.fillStyle = "#2E7D32";

  let s = code.split("").reduce((acc, c) => acc + c.charCodeAt(0), 0) * 31 + (Date.now() % 10000);
  function rand(){ s = (s * 9301 + 49297) % 233280; return s / 233280; }

  for(let y = 0; y < cells; y++){
    for(let x = 0; x < cells; x++){
      const inTL = x < 7 && y < 7;
      const inTR = x >= cells - 7 && y < 7;
      const inBL = x < 7 && y >= cells - 7;
      if(inTL || inTR || inBL){
        const lx = inTL ? x : inTR ? x - (cells - 7) : x;
        const ly = inBL ? y - (cells - 7) : y;
        const border = lx===0||lx===6||ly===0||ly===6;
        const core   = lx>=2&&lx<=4&&ly>=2&&ly<=4;
        if(border || core) ctx.fillRect(x*cell, y*cell, cell, cell);
      } else {
        if(rand() > 0.56) ctx.fillRect(x*cell, y*cell, cell, cell);
      }
    }
  }
}

function ensureQROnlyCode(){
  if(!qrOnlyCurrentCode){
    qrOnlyCurrentCode = generateQROnlyCode();
    renderQROnly();
  }
}

function renderQROnly(){
  const codeEl   = document.getElementById("qronly-code");
  const statusEl = document.getElementById("qronly-status");
  if(codeEl)   codeEl.textContent   = qrOnlyCurrentCode || "—";
  if(statusEl) statusEl.textContent = "Ready to scan";
  drawQROnlyCanvas(qrOnlyCurrentCode || "CMT-000000");
}

function regenerateQROnly(){
  qrOnlyCurrentCode = generateQROnlyCode();
  renderQROnly();
  showToast("New QR code generated");
}

/* ---------- Legacy ticket-form QR (kept for compatibility) ---------- */
function drawFakeQR(canvas, seed){
  const ctx  = canvas.getContext("2d");
  const size = canvas.width;
  const cells = 21;
  const cell  = size / cells;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, size, size);
  ctx.fillStyle = "#263238";
  let s = seed;
  function rand(){ s = (s * 9301 + 49297) % 233280; return s / 233280; }
  for(let y = 0; y < cells; y++){
    for(let x = 0; x < cells; x++){
      const inTL = x < 7 && y < 7;
      const inTR = x >= cells - 7 && y < 7;
      const inBL = x < 7 && y >= cells - 7;
      if(inTL || inTR || inBL){
        const lx = inTL ? x : inTR ? x-(cells-7) : x;
        const ly = inBL ? y-(cells-7) : y;
        const border = lx===0||lx===6||ly===0||ly===6;
        const core   = lx>=2&&lx<=4&&ly>=2&&ly<=4;
        if(border || core) ctx.fillRect(x*cell, y*cell, cell, cell);
      } else {
        if(rand() > 0.56) ctx.fillRect(x*cell, y*cell, cell, cell);
      }
    }
  }
}

function randomCode(){
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let out = "CMT-";
  for(let i = 0; i < 6; i++) out += chars[Math.floor(Math.random() * chars.length)];
  return out;
}

document.getElementById("ticket-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const code = randomCode();
  const seat = `${Math.floor(Math.random()*25)+1}${["A","B","C","D"][Math.floor(Math.random()*4)]}`;
  const codeEl = document.getElementById("qr-code");
  if(codeEl) codeEl.textContent = code;
  const statusEl = document.getElementById("qr-status");
  if(statusEl) statusEl.textContent = "Waiting for conductor";
  const seatEl = document.getElementById("qr-seat");
  if(seatEl) seatEl.textContent = seat;
  const boardEl = document.getElementById("boarding-status");
  if(boardEl) boardEl.style.display = "none";
  const canvas = document.getElementById("qr-canvas");
  if(canvas) drawFakeQR(canvas, code.length * 777 + Date.now() % 1000);
  goTo("qrticket");
  showToast("QR code generated — show to conductor");
});

/* ---------- Dark mode toggle ---------- */
const darkToggle = document.getElementById("dark-toggle");
darkToggle.addEventListener("change", () => {
  const t = darkToggle.checked ? "dark" : "light";
  document.body.dataset.theme = t;
  document.getElementById("app").dataset.theme = t;
});

/* ---------- Notification badge ---------- */
function refreshBadge(){
  const badge = document.getElementById("nav-badge");
  badge.textContent = DB.notifications.length;
  badge.style.display = DB.notifications.length ? "flex" : "none";
}

/* ---------- Random live notification injection ---------- */
const randomNotifPool = [
  { type:"info", icon:"fa-bus", title:"Bus arriving in 3 minutes", text:"Bus 014 is approaching your nearest terminal." },
  { type:"warn", icon:"fa-users", title:"Terminal crowded", text:"Higher than usual passenger volume detected nearby." },
  { type:"info", icon:"fa-circle-check", title:"Trip completed", text:"A trip on your saved route has just been completed." },
  { type:"danger", icon:"fa-ban", title:"Bus full", text:"The next scheduled bus has reached maximum capacity." },
];
function maybeInjectNotification(){
  if(Math.random() > 0.75){
    const n = randomNotifPool[Math.floor(Math.random() * randomNotifPool.length)];
    DB.notifications.unshift({ ...n, time: "Just now" });
    if(DB.notifications.length > 8) DB.notifications.pop();
    refreshBadge();
    const notifScreen = document.querySelector('.screen[data-screen="notifications"]');
    if(notifScreen && notifScreen.classList.contains("active")) renderNotifications();
  }
}

/* ---------- Check waiting request status (polled every 2s) ---------- */
function checkWaitingRequestStatus(){
  loadWaitingRequests();
  renderTrackWaitCard();
  if(!waitRequest) return;
  const current = waitingRequests.find(r => r.id === waitRequest.id);
  if(!current) return;
  if(current.status === "passed" && waitRequest.status !== "passed"){
    waitRequest.status = "passed";
    waitRequest.passedAt = current.passedAt;
    DB.notifications.unshift({
      type: "warn", icon: "fa-bus",
      title: "Bus passed your stop",
      text: `The bus has passed ${waitRequest.stop}. Please wait for another incoming bus.`,
      time: "Just now",
    });
    refreshBadge();
    renderTrackWaitCard();
    renderStandingCard();
    renderNotifications();
    showToast("Bus has passed your stop — please wait for the next bus");
  }
}

/* ---------- Render: upcoming trips ---------- */
function renderUpcoming(){
  const wrap = document.getElementById("upcoming-trips");
  wrap.innerHTML = DB.upcoming.map(t => `
    <div class="trip-mini">
      <div class="trip-mini-icon"><i class="fa-solid fa-bus"></i></div>
      <div class="trip-mini-body">
        <p class="trip-mini-title">${t.title}</p>
        <p class="trip-mini-sub">${t.sub}</p>
      </div>
      <span class="trip-mini-time">${t.time}</span>
    </div>
  `).join("");
}

/* ---------- Render: nearby terminals ---------- */
function renderTerminals(){
  const wrap = document.getElementById("terminal-list");
  wrap.innerHTML = DB.terminals.map(t => `
    <div class="terminal-card">
      <div class="terminal-icon"><i class="fa-solid fa-building-shield"></i></div>
      <div class="terminal-body">
        <p class="terminal-name">${t.name}</p>
        <p class="terminal-meta">Brgy. ${t.brgy} · ${t.buses} buses active</p>
        <div class="terminal-tags">
          <span class="tag ${t.status === 'busy' ? 'tag--busy' : 'tag--ok'}">
            ${t.status === 'busy' ? 'Crowded' : 'Normal flow'}
          </span>
        </div>
      </div>
      <span class="terminal-dist">${t.dist}</span>
    </div>
  `).join("");
}

/* ---------- Render: notifications ---------- */
function renderNotifications(){
  const wrap = document.getElementById("notif-list");
  wrap.innerHTML = DB.notifications.map((n, i) => `
    <div class="notif-card" style="animation-delay:${i*60}ms">
      <div class="notif-icon notif-icon--${n.type}"><i class="fa-solid ${n.icon}"></i></div>
      <div class="notif-body">
        <p class="notif-title">${n.title}</p>
        <p class="notif-text">${n.text}</p>
        <span class="notif-time">${n.time}</span>
      </div>
    </div>
  `).join("");
}

/* ---------- Render: trip history ---------- */
function renderHistory(){
  const wrap = document.getElementById("history-list");
  wrap.innerHTML = DB.history.map(h => `
    <div class="history-card">
      <div class="history-top">
        <span class="history-route">${h.route}</span>
        <span class="history-fare">${h.fare}</span>
      </div>
      <div class="history-meta">
        <span><i class="fa-solid fa-calendar"></i> ${h.date}</span>
        <span><i class="fa-solid fa-circle-check"></i> ${h.status}</span>
      </div>
    </div>
  `).join("");
}

/* ---------- Simulated weather rotation ---------- */
function rotateWeather(){
  const w = DB.weathers[Math.floor(Math.random() * DB.weathers.length)];
  const iconEl = document.querySelector(".weather-icon");
  document.getElementById("weather-temp").textContent = w.temp;
  document.getElementById("weather-desc").textContent = w.desc;
  if(iconEl) iconEl.className = `fa-solid ${w.icon} weather-icon`;
}

/* ---------- Live bus simulation (Home mini-map) ---------- */
let homeSeats = 12, homeOnboard = 23, homeEtaMin = 4;
function tickHomeLive(){
  // Load real-time occupancy from conductor scans
  loadOccupancyState();
  if(occupancyState){
    homeSeats = occupancyState.seats || homeSeats;
    homeOnboard = occupancyState.passengers || homeOnboard;
  } else {
    // Fallback to simulated fluctuation
    homeSeats   = Math.max(0, Math.min(25, homeSeats + (Math.random() > 0.5 ? -1 : 1)));
    homeOnboard = Math.max(0, Math.min(35, homeOnboard + (Math.random() > 0.5 ? 1 : -1)));
    if(homeSeats + homeOnboard > 35) homeOnboard = 35 - homeSeats;
  }
  
  homeEtaMin = Math.max(1, homeEtaMin - (Math.random() > 0.6 ? 1 : 0));
  if(homeEtaMin <= 1) homeEtaMin = 8;
  
  document.getElementById("home-seats").textContent = homeSeats;
  document.getElementById("home-onboard").textContent = homeOnboard;
  document.getElementById("home-eta").textContent = `${homeEtaMin} min`;
  
  const path = document.getElementById("route-path");
  const bus  = document.getElementById("bus-dot");
  if(path && bus){
    const len = path.getTotalLength();
    const pt  = path.getPointAtLength(len * Math.max(0, Math.min(1, 1 - homeEtaMin / 8)));
    bus.setAttribute("cx", pt.x);
    bus.setAttribute("cy", pt.y);
  }
}

/* ---------- Live tracking screen simulation ---------- */
let trackSeconds = 4*60 + 12;
let trackSeats = 12, trackOnboard = 23, trackSpeed = 38;
function tickTracking(){
  if(trackSeconds > 0) trackSeconds--;
  else trackSeconds = 4*60 + 12;
  const m = String(Math.floor(trackSeconds / 60)).padStart(2, "0");
  const s = String(trackSeconds % 60).padStart(2, "0");
  document.getElementById("track-eta").textContent = `${m}:${s}`;
  trackSpeed = Math.max(0, Math.min(60, trackSpeed + (Math.random() > 0.5 ? 2 : -2)));
  document.getElementById("track-speed").textContent = trackSpeed;
  
  // Load real-time occupancy from conductor scans
  loadOccupancyState();
  if(occupancyState){
    trackSeats = occupancyState.seats || trackSeats;
    trackOnboard = occupancyState.passengers || trackOnboard;
  } else {
    // Fallback to simulated fluctuation
    if(Math.random() > 0.85){
      trackSeats   = Math.max(0, Math.min(25, trackSeats + (Math.random() > 0.5 ? -1 : 1)));
      trackOnboard = Math.max(0, Math.min(35, trackOnboard + (Math.random() > 0.5 ? 1 : -1)));
      if(trackSeats + trackOnboard > 35) trackOnboard = 35 - trackSeats;
    }
  }
  
  document.getElementById("track-seats").textContent = trackSeats;
  document.getElementById("track-onboard").textContent = trackOnboard;
  
  const path = document.getElementById("track-path");
  const bus  = document.getElementById("track-bus");
  if(path && bus){
    const len = path.getTotalLength();
    const pt  = path.getPointAtLength(len * Math.max(0, Math.min(1, 1 - trackSeconds / (4*60+12))));
    bus.setAttribute("cx", pt.x);
    bus.setAttribute("cy", pt.y);
  }
}

/* ---------- Trip info progress ---------- */
let tripProgress = 38;
function tickTripProgress(){
  tripProgress = tripProgress >= 96 ? 10 : tripProgress + 1;
  const bar = document.getElementById("tripinfo-progress");
  if(bar) bar.style.width = tripProgress + "%";
}

/* ---------- Fare helper (used by legacy ticket form) ---------- */
function updateFare(){
  const el = document.getElementById("fare-amount");
  if(el) el.textContent = "₱65.00";
}

/* ---------- Init ---------- */
function init(){
  renderUpcoming();
  renderTerminals();
  renderNotifications();
  renderHistory();
  refreshBadge();
  updateFare();
  loadPassengerLocation();
  loadBoardingList();
  loadWaitingRequests();
  loadOccupancyState(); // Load real-time occupancy
  renderTrackWaitCard();
  renderStandingCard();

  // QR-only regenerate button
  const regenBtn = document.getElementById("qronly-regenerate-btn");
  if(regenBtn) regenBtn.addEventListener("click", regenerateQROnly);

  // Hide bottom nav until we reach a nav screen
  document.getElementById("bottom-nav").style.display = "none";

  setInterval(tickHomeLive, 2200);
  setInterval(tickTracking, 1000);
  setInterval(tickTripProgress, 3000);
  setInterval(rotateWeather, 9000);
  setInterval(maybeInjectNotification, 7000);
  setInterval(checkWaitingRequestStatus, 2000);
  setInterval(loadOccupancyState, 2000); // Sync occupancy every 2s
}
init();
