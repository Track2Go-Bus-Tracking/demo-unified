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
    { type: "danger", icon: "fa-ban", title: "Bus full", text: "Bus 014 has reached maximum capacity on the Manolo Fortich ⇄ Cagayan de Oro route.", time: "Yesterday" },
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

  // bottom nav visibility + active state
  const tabsWithNav = ["home","notifications","profile"];

  const bottomNav = document.getElementById("bottom-nav");
  bottomNav.style.display = tabsWithNav.includes(screenName) ? "flex" : "none";
  document.querySelectorAll(".nav-item").forEach(item=>{
    item.classList.toggle("active", item.dataset.nav === screenName);
  });
}

function showToast(msg){
  const toast = document.getElementById("toast");
  toast.innerHTML = `<i class="fa-solid fa-circle-check"></i> ${msg}`;
  toast.classList.add("show");
  clearTimeout(showToast._t);
  showToast._t = setTimeout(()=> toast.classList.remove("show"), 2400);
}

/* Wire up every element with data-nav */
document.addEventListener("click", (e)=>{
  const el = e.target.closest("[data-nav]");
  if(!el) return;
  // let form submit handler manage forms; buttons/anchors navigate immediately
  if(el.tagName === "FORM") return;
  e.preventDefault();
  goTo(el.dataset.nav);
  if(el.dataset.toast) showToast(el.dataset.toast);
});

/* Forms with data-nav should navigate on submit (simulated auth) */
document.addEventListener("submit", (e)=>{
  const form = e.target.closest("form[data-nav]");
  if(!form) return;
  if(form.id === "ticket-form") return; // handled separately
  e.preventDefault();
  goTo(form.dataset.nav);
  if(form.dataset.toast) showToast(form.dataset.toast);
});

/* ---------- Splash → Login ---------- */
window.addEventListener("load", ()=>{
  setTimeout(()=>{ goTo("login"); }, 2200);
});

/* ---------- Render: upcoming trips (home) ---------- */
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

const STOPS_SEQ_MANILO_TO_AGORA = [
  "Manolo Fortich",
  "Dicklum",
  "San Miguel",
  "Lunocan",
  "Alae",
  "Mambatangan",
  "Puerto",
  "Tablon",
  "Cugman",
  "Gusa",
  "Lapasan",
  "Agora",
];

function getRouteDirection(){
  return localStorage.getItem("commutai-route-direction") || "manilo-to-agora";
}

const WAITING_STOPS = (() => {
  const dir = getRouteDirection();
  const seq = dir === "agora-to-manilo" ? [...STOPS_SEQ_MANILO_TO_AGORA].reverse() : STOPS_SEQ_MANILO_TO_AGORA;
  // For passenger waiting: offer every stop as a pickup choice
  return seq;
})();

const STANDING_CAPACITY = 10;
const PASSENGER_LOCATION_KEY = "commutai-passenger-location";
const BOARDING_LIST_KEY = "commutai-boarding-list";
const WAITING_REQUESTS_KEY = "commutai-waiting-requests";
let waitRequest = null;
let waitConfirmTimer = null;
let passengerLocation = null;
let boardingList = []; // track confirmed boardings
let waitingRequests = []; // sync with driver

function loadBoardingList(){
  try {
    const stored = localStorage.getItem(BOARDING_LIST_KEY);
    boardingList = stored ? JSON.parse(stored) : [];
  } catch (_) {
    boardingList = [];
  }
}

function loadWaitingRequests(){
  try {
    const stored = localStorage.getItem(WAITING_REQUESTS_KEY);
    waitingRequests = stored ? JSON.parse(stored) : [];
    const juanReq = waitingRequests.find(r => r.name === "Juan Dela Cruz");
    waitRequest = juanReq || null;
  } catch (_) {
    waitingRequests = [];
    waitRequest = null;
  }
}


function saveWaitingRequests(){
  localStorage.setItem(WAITING_REQUESTS_KEY, JSON.stringify(waitingRequests));
}

function updateWaitingList(code){
  // Add QR code to confirmed boarding list with timestamp
  const boarding = { code, confirmedAt: Date.now(), passenger: "Juan Dela Cruz" };
  boardingList.push(boarding);
  localStorage.setItem(BOARDING_LIST_KEY, JSON.stringify(boardingList));
  
  // Clear waiting request if any
  if(waitRequest){
    waitRequest = null;
    renderWaitCard();
  }
}

function loadPassengerLocation(){
  try {
    const stored = localStorage.getItem(PASSENGER_LOCATION_KEY);
    passengerLocation = stored ? JSON.parse(stored) : null;
  } catch (_) {
    passengerLocation = null;
  }
}

function savePassengerLocation(label, coords){
  passengerLocation = { label, coords, updatedAt: Date.now() };
  localStorage.setItem(PASSENGER_LOCATION_KEY, JSON.stringify(passengerLocation));
}

function renderLocationCard(){
  const status = document.getElementById("loc-status");
  if(!status) return;
  if(passengerLocation){
    status.textContent = `Shared: ${passengerLocation.label}`;
  } else {
    status.textContent = "Location not shared";
  }
}

function requestPassengerLocation(){
  if(!navigator.geolocation){
    savePassengerLocation("Location unavailable", null);
    renderLocationCard();
    showToast("Geolocation is not supported in this browser.");
    return;
  }

  navigator.geolocation.getCurrentPosition((pos) => {
    const { latitude, longitude } = pos.coords;
    const label = `Lat ${latitude.toFixed(3)}, Lon ${longitude.toFixed(3)}`;
    savePassengerLocation(label, { lat: latitude, lon: longitude });
    renderLocationCard();
    showToast("Location shared with the driver.");
  }, () => {
    savePassengerLocation("Access denied", null);
    renderLocationCard();
    showToast("Location access denied.");
  }, { enableHighAccuracy: true, timeout: 8000, maximumAge: 60000 });
}

function renderStandingCard(){
  const capacity = document.getElementById("stand-capacity");
  const message = document.getElementById("stand-message");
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

function getTripState() {
  try {
    const stored = localStorage.getItem("commutai-trip-state");
    return stored ? JSON.parse(stored) : { status: "Waiting", progress: 0, direction: "manilo-to-agora" };
  } catch (_) {
    return { status: "Waiting", progress: 0, direction: "manilo-to-agora" };
  }
}

function getPassengerStops() {
  const dir = getRouteDirection();
  const seq = dir === "agora-to-manilo" ? [...STOPS_SEQ_MANILO_TO_AGORA].reverse() : STOPS_SEQ_MANILO_TO_AGORA;
  return seq.map((name, i) => {
    const at = (i === 0) ? 0 : Math.round((i / (seq.length - 1)) * 100);
    return { name, at };
  });
}

function renderWaitCard(){
  const select = document.getElementById("wait-stop-select");
  if(!select) return;

  const tripState = getTripState();
  const passengerStops = getPassengerStops();
  
  let availableStops = passengerStops;
  if (tripState.status === "In Transit") {
    availableStops = passengerStops.filter(s => s.at > tripState.progress);
  }
  select.innerHTML = availableStops.map(s => `<option>${s.name}</option>`).join("");
  select.disabled = !!waitRequest;

  const button = document.getElementById("wait-btn");
  const statusRow = document.getElementById("wait-status");
  const statusText = document.getElementById("wait-status-text");
  const count = document.getElementById("wait-count");

  if(waitRequest){
    if(waitRequest.status === "passed"){
      button.textContent = "Request new pickup";
      button.classList.add("btn-primary");
      button.classList.remove("btn-block-danger");
      statusRow.hidden = false;
      if (statusRow.querySelector(".pulse-dot")) {
        statusRow.querySelector(".pulse-dot").style.background = "var(--danger)";
      }
      count.textContent = "Bus passed your stop";
      statusText.textContent = "Please wait for the next incoming bus";
    } else {
      button.textContent = "Cancel waiting";
      button.classList.add("btn-block-danger");
      button.classList.remove("btn-primary");
      statusRow.hidden = false;
      if (statusRow.querySelector(".pulse-dot")) {
        statusRow.querySelector(".pulse-dot").style.background = ""; // Reset
      }
      count.textContent = waitRequest.accepted ? `Driver is heading to ${waitRequest.stop}` : `Waiting at ${waitRequest.stop}`;
      statusText.textContent = waitRequest.accepted ? `Driver has seen the request` : `Request sent — waiting for driver`;
    }
  } else {
    button.textContent = "I'm waiting here";
    button.classList.add("btn-primary");
    button.classList.remove("btn-block-danger");
    statusRow.hidden = true;
    count.textContent = "No active request";
  }
}


function toggleWaitRequest(){
  const select = document.getElementById("wait-stop-select");
  if(!select) return;

  if(waitRequest){
    clearTimeout(waitConfirmTimer);
    // Remove from shared waiting requests
    waitingRequests = waitingRequests.filter(r => r.id !== waitRequest.id);
    saveWaitingRequests();
    waitRequest = null;
    renderWaitCard();
    renderStandingCard();
    showToast("Waiting request canceled");
    return;
  }

  const stop = select.value;
  const id = `WRQ-${Math.floor(Math.random()*90000+10000)}`;
  waitRequest = { id, name: "Juan Dela Cruz", stop, accepted: false, status: "waiting", requestedAt: Date.now() };
  // Add to shared waiting requests
  waitingRequests.unshift(waitRequest);
  saveWaitingRequests();
  renderWaitCard();
  renderStandingCard();
  showToast(`Waiting request sent at ${stop}`);

  waitConfirmTimer = setTimeout(() => {
    if(!waitRequest || waitRequest.status === "passed") return;
    waitRequest.accepted = true;
    // Update in shared waiting requests
    const idx = waitingRequests.findIndex(r => r.id === waitRequest.id);
    if(idx !== -1) waitingRequests[idx].accepted = true;
    saveWaitingRequests();
    renderWaitCard();
    renderStandingCard();
    renderNotifications();
    showToast("Driver has seen your request");
  }, 2400);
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
  wrap.innerHTML = DB.notifications.map((n,i) => `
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
  const w = DB.weathers[Math.floor(Math.random()*DB.weathers.length)];
  const iconEl = document.querySelector(".weather-icon");
  document.getElementById("weather-temp").textContent = w.temp;
  document.getElementById("weather-desc").textContent = w.desc;
  iconEl.className = `fa-solid ${w.icon} weather-icon`;
}

/* ---------- Live bus simulation (Home mini-map) ---------- */
let homeSeats = 12, homeOnboard = 23, homeEtaMin = 4;
function tickHomeLive(){
  homeSeats = Math.max(0, Math.min(25, homeSeats + (Math.random() > 0.5 ? -1 : 1)));
  homeOnboard = Math.max(0, Math.min(35, homeOnboard + (Math.random() > 0.5 ? 1 : -1)));
  // Ensure total doesn't exceed 35 (25 seats + 10 standing)
  if(homeSeats + homeOnboard > 35){
    homeOnboard = 35 - homeSeats;
  }
  homeEtaMin = Math.max(1, homeEtaMin - (Math.random() > 0.6 ? 1 : 0));
  if(homeEtaMin <= 1) homeEtaMin = 8; // loop back around

  document.getElementById("home-seats").textContent = homeSeats;
  document.getElementById("home-onboard").textContent = homeOnboard;
  document.getElementById("home-eta").textContent = `${homeEtaMin} min`;

  // move bus dot along the fake SVG path
  const path = document.getElementById("route-path");
  const bus = document.getElementById("bus-dot");
  if(path && bus){
    const len = path.getTotalLength();
    const progress = (1 - homeEtaMin / 8);
    const pt = path.getPointAtLength(len * Math.max(0, Math.min(1, progress)));
    bus.setAttribute("cx", pt.x);
    bus.setAttribute("cy", pt.y);
  }
}

/* ---------- Live tracking screen simulation ---------- */
let trackSeconds = 4*60 + 12;
let trackSeats = 12, trackOnboard = 23, trackSpeed = 38;
function tickTracking(){
  if(trackSeconds > 0) trackSeconds--;
  else trackSeconds = 4*60+12;
  const m = String(Math.floor(trackSeconds/60)).padStart(2,"0");
  const s = String(trackSeconds%60).padStart(2,"0");
  document.getElementById("track-eta").textContent = `${m}:${s}`;

  trackSpeed = Math.max(0, Math.min(60, trackSpeed + (Math.random()>0.5?2:-2)));
  document.getElementById("track-speed").textContent = trackSpeed;

  if(Math.random() > 0.85){
    trackSeats = Math.max(0, Math.min(25, trackSeats + (Math.random()>0.5?-1:1)));
    trackOnboard = Math.max(0, Math.min(35, trackOnboard + (Math.random()>0.5?1:-1)));
    // Ensure total doesn't exceed 35 (25 seats + 10 standing)
    if(trackSeats + trackOnboard > 35){
      trackOnboard = 35 - trackSeats;
    }
    document.getElementById("track-seats").textContent = trackSeats;
    document.getElementById("track-onboard").textContent = trackOnboard;
  }

  const path = document.getElementById("track-path");
  const bus = document.getElementById("track-bus");
  if(path && bus){
    const len = path.getTotalLength();
    const progress = 1 - (trackSeconds / (4*60+12));
    const pt = path.getPointAtLength(len * Math.max(0, Math.min(1, progress)));
    bus.setAttribute("cx", pt.x);
    bus.setAttribute("cy", pt.y);
  }
}

/* ---------- Trip info progress simulation ---------- */
let tripProgress = 38;
function tickTripProgress(){
  tripProgress = tripProgress >= 96 ? 10 : tripProgress + 1;
  const bar = document.getElementById("tripinfo-progress");
  if(bar) bar.style.width = tripProgress + "%";
}



/* ---------- Fake QR code drawing (canvas, deterministic-looking noise) ---------- */
function drawFakeQR(canvas, seed){
  const ctx = canvas.getContext("2d");
  const size = canvas.width;
  const cells = 21; // like a small QR grid
  const cell = size / cells;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0,0,size,size);
  ctx.fillStyle = "#263238";

  // simple seeded PRNG so each ticket looks unique but stable
  let s = seed;
  function rand(){ s = (s * 9301 + 49297) % 233280; return s / 233280; }

  for(let y=0; y<cells; y++){
    for(let x=0; x<cells; x++){
      // draw finder patterns (corners) solid, else random noise
      const inTopLeft = x < 7 && y < 7;
      const inTopRight = x >= cells-7 && y < 7;
      const inBottomLeft = x < 7 && y >= cells-7;
      if(inTopLeft || inTopRight || inBottomLeft){
        const lx = inTopLeft ? x : inTopRight ? x-(cells-7) : x;
        const ly = inBottomLeft ? y-(cells-7) : y;
        const border = lx===0||lx===6||ly===0||ly===6;
        const core = lx>=2&&lx<=4&&ly>=2&&ly<=4;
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
  for(let i=0;i<6;i++) out += chars[Math.floor(Math.random()*chars.length)];
  return out;
}

/* ---------- Walk-in pickup QR for non-registered passengers ---------- */
function randomWalkinTmpCode(){
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let out = "TMP-";
  for(let i=0;i<6;i++) out += chars[Math.floor(Math.random()*chars.length)];
  return out;
}

function drawWalkinPickupQR(canvas, seed){
  // Reuse the same fake QR drawing style, but with a different color.
  const ctx = canvas.getContext("2d");
  const size = canvas.width;
  const cells = 21;
  const cell = size / cells;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, size, size);
  ctx.fillStyle = "#0D47A1";

  let s = seed;
  function rand(){ s = (s * 9301 + 49297) % 233280; return s / 233280; }

  for(let y=0; y<cells; y++){
    for(let x=0; x<cells; x++){
      const inTopLeft = x < 7 && y < 7;
      const inTopRight = x >= cells-7 && y < 7;
      const inBottomLeft = x < 7 && y >= cells-7;
      if(inTopLeft || inTopRight || inBottomLeft){
        const lx = inTopLeft ? x : inTopRight ? x-(cells-7) : x;
        const ly = inBottomLeft ? y-(cells-7) : y;
        const border = lx===0||lx===6||ly===0||ly===6;
        const core = lx>=2&&lx<=4&&ly>=2&&ly<=4;
        if(border || core) ctx.fillRect(x*cell, y*cell, cell, cell);
      } else {
        if(rand() > 0.52) ctx.fillRect(x*cell, y*cell, cell, cell);
      }
    }
  }
}

function generateWalkinPickupQR(){
  // Temporary walk-in pickup QR.
  const code = randomWalkinTmpCode();

  const codeEl = document.getElementById("walkin-qr-code");
  if(codeEl) codeEl.textContent = code;

  const canvas = document.getElementById("walkin-qr-canvas");
  if(canvas) drawWalkinPickupQR(canvas, code.length * 777 + (Date.now() % 1000));

  const resultWrap = document.getElementById("walkin-qr-result");
  if(resultWrap) resultWrap.hidden = false;

  // If waiting QR is open, keep it hidden.
  const waitingResultWrap = document.getElementById("wait-qr-result");
  if(waitingResultWrap) waitingResultWrap.hidden = true;

  showToast("Temporary pickup QR generated — show to conductor");
}

function randomWaitingPickupCode(){
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let out = "WAIT-";
  for(let i=0;i<6;i++) out += chars[Math.floor(Math.random()*chars.length)];
  return out;
}

function generateWaitingPickupQR(){
  const select = document.getElementById("wait-stop-select");
  const button = document.getElementById("wait-btn");
  if(!select) return;

  const stop = select.value;
  if(!stop) {
    showToast("Select a stop first");
    return;
  }

  const code = randomWaitingPickupCode();

  const codeEl = document.getElementById("wait-qr-code");
  if(codeEl) codeEl.textContent = code;

  const canvas = document.getElementById("wait-qr-canvas");
  if(canvas) {
    // Different style color from walk-in QR (reuse drawFakeQR via seeded drawWalkin...)
    // We'll draw with walk-in QR style but that's visually distinct enough.
    drawWalkinPickupQR(canvas, code.length * 888 + (Date.now() % 1000));
  }

  const resultWrap = document.getElementById("wait-qr-result");
  if(resultWrap) resultWrap.hidden = false;

  // Hide walk-in result if visible
  const walkinResultWrap = document.getElementById("walkin-qr-result");
  if(walkinResultWrap) walkinResultWrap.hidden = true;

  // Update badge and status
  const countEl = document.getElementById("wait-count");
  if(countEl) countEl.textContent = "QR ready";

  const waitStatus = document.getElementById("wait-status");
  if(waitStatus) {
    waitStatus.hidden = false;
    const statusText = document.getElementById("wait-status-text");
    if(statusText) statusText.textContent = `Request sent — waiting at ${stop}`;
  }

  // Simulate driver seeing request via the existing shared waiting list.
  loadWaitingRequests();

  const id = `WRQ-${Math.floor(Math.random()*90000+10000)}`;
  waitRequest = { id, name: "Juan Dela Cruz", stop, accepted: false, status: "waiting", requestedAt: Date.now() };

  waitingRequests = [waitRequest];
  saveWaitingRequests();

  // Disable button while waiting
  if(button) button.disabled = true;

  // After delay, mark accepted and then “passed” when bus passes.
  waitConfirmTimer = setTimeout(() => {
    loadWaitingRequests();
    if(!waitRequest) return;
    waitRequest.accepted = true;

    const idx = waitingRequests.findIndex(r => r.id === waitRequest.id);
    if(idx !== -1) waitingRequests[idx].accepted = true;
    saveWaitingRequests();

    const statusText = document.getElementById("wait-status-text");
    if(statusText) statusText.textContent = `Driver has seen your request`;

    if(button) button.disabled = false;
    showToast("Driver has seen your waiting request");
  }, 2400);
}



/* ---------- Ticket form submit → generate QR ---------- */
document.getElementById("ticket-form").addEventListener("submit", (e)=>{
  e.preventDefault();
  const code = randomCode();
  const seat = `${Math.floor(Math.random()*25)+1}${["A","B","C","D"][Math.floor(Math.random()*4)]}`;

  document.getElementById("qr-code").textContent = code;
  document.getElementById("qr-status").textContent = "Waiting for conductor";
  document.getElementById("qr-seat").textContent = seat;
  document.getElementById("boarding-status").style.display = "none";

  const canvas = document.getElementById("qr-canvas");
  drawFakeQR(canvas, code.length * 777 + Date.now() % 1000);

  goTo("qrticket");
  showToast("QR code generated — show to conductor");

  // Simulate conductor scanning and verifying after a delay
  simulateConductorVerification(code);
});

/* ---------- Simulate conductor scanning QR and verifying boarding ---------- */
let conductorVerifyTimer = null;
function simulateConductorVerification(code){
  clearTimeout(conductorVerifyTimer);
  conductorVerifyTimer = setTimeout(() => {
    document.getElementById("qr-status").textContent = "Boarding confirmed";
    document.getElementById("boarding-status").style.display = "block";
    document.getElementById("boarding-message").textContent = "You have been boarded";
    showToast("Conductor verified your boarding");
    updateWaitingList(code);
  }, 3500);
}

/* ---------- Dark mode toggle ---------- */
const darkToggle = document.getElementById("dark-toggle");
darkToggle.addEventListener("change", ()=>{
  document.body.dataset.theme = darkToggle.checked ? "dark" : "light";
  document.getElementById("app").parentElement.dataset.theme = darkToggle.checked ? "dark" : "light";
  document.getElementById("app").dataset.theme = darkToggle.checked ? "dark" : "light";
});

/* ---------- Notification badge count ---------- */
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
    const n = randomNotifPool[Math.floor(Math.random()*randomNotifPool.length)];
    DB.notifications.unshift({ ...n, time: "Just now" });
    if(DB.notifications.length > 8) DB.notifications.pop();
    refreshBadge();
    if(document.querySelector('.screen[data-screen="notifications"]').classList.contains("active")){
      renderNotifications();
    }
  }
}

/* ---------- Check waiting request status ---------- */
function checkWaitingRequestStatus(){
  loadWaitingRequests();
  
  // Dynamically update the wait card to filter out passed stops as progress ticks
  renderWaitCard();
  
  if(!waitRequest) return;
  
  const currentRequest = waitingRequests.find(r => r.id === waitRequest.id);
  if(!currentRequest) return;
  
  // If request was marked as passed by driver, notify passenger
  if(currentRequest.status === "passed" && waitRequest.status !== "passed"){
    waitRequest.status = "passed";
    waitRequest.passedAt = currentRequest.passedAt;
    
    // Add passenger notification to history
    DB.notifications.unshift({
      type: "warn",
      icon: "fa-bus",
      title: "Bus passed your stop",
      text: `The bus has passed ${waitRequest.stop}. Please wait for another incoming bus.`,
      time: "Just now"
    });
    refreshBadge();
    
    renderWaitCard();
    renderStandingCard();
    renderNotifications();
    showToast("Bus has passed your stop - please wait for the next bus");
  }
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
  renderWaitCard();
  renderStandingCard();
  renderLocationCard();
  const walkinGenBtn = document.getElementById("walkin-generate-btn");
  if(walkinGenBtn){
    walkinGenBtn.addEventListener("click", generateWalkinPickupQR);
  }

  const waitBtn = document.getElementById("wait-btn");
  if(waitBtn){
    waitBtn.addEventListener("click", generateWaitingPickupQR);
  }

  const waitSelect = document.getElementById("wait-stop-select");
  if(waitSelect){
    // Populate from existing passenger stops
    const stops = getPassengerStops().map(s => s.name);
    // Deduplicate while preserving order
    const seen = new Set();
    const uniqueStops = stops.filter(x => (seen.has(x) ? false : (seen.add(x), true)));
    waitSelect.innerHTML = `<option value="">Choose your stop</option>` + uniqueStops.map(n => `<option value="${n}">${n}</option>`).join("");
  }


  document.getElementById("loc-btn").addEventListener("click", requestPassengerLocation);
  document.getElementById("bottom-nav").style.display = "none"; // hidden until home

  setInterval(tickHomeLive, 2200);
  setInterval(tickTracking, 1000);
  setInterval(tickTripProgress, 3000);
  setInterval(rotateWeather, 9000);
  setInterval(maybeInjectNotification, 7000);
  setInterval(checkWaitingRequestStatus, 2000); // Check for status changes every 2s
}
init();

