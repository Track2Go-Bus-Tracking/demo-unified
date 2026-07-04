/* ============================================================
   CommutAI — Conductor App
   All data below is 100% simulated in-memory (no backend/API).
   ============================================================ */

/* ---------- Fake passenger manifest ---------- */
const firstNames = ["Maria","Jose","Ana","Pedro","Rosa","Carlos","Liza","Mark","Grace","Nathan","Erica","Paolo","Divine","Ronnel","Kristine","Allan","Joy","Ferdinand","Angel","Renz"];
const lastNames  = ["Santos","Reyes","Cruz","Bautista","Garcia","Torres","Flores","Ramos","Aquino","Mendoza","Villanueva","Castro","Gonzales","Del Rosario","Pascual"];

// Only Manolo Fortich to Agora route — match driver stops exactly
const destinations = ["Agora"];
const fares = [65];

/* ---------- Shared occupancy state (synced across roles) ---------- */
const OCCUPANCY_STATE_KEY = "commutai-occupancy-state";

function loadOccupancyState(){
  try {
    const stored = localStorage.getItem(OCCUPANCY_STATE_KEY);
    if(stored){
      const state = JSON.parse(stored);
      dashPassengers = state.passengers || dashPassengers;
      dashSeats = state.seats || dashSeats;
      dashStanding = state.standing || dashStanding;
    }
  } catch (_) {}
}

function saveOccupancyState(){
  try {
    const state = {
      passengers: dashPassengers,
      seats: dashSeats,
      standing: dashStanding,
      capacity: DB.capacity,
      standingCapacity: DB.standingCapacity,
      totalCapacity: DB.totalCapacity,
      updatedAt: Date.now()
    };
    localStorage.setItem(OCCUPANCY_STATE_KEY, JSON.stringify(state));
  } catch (_) {}
}

function getRouteDirection(){
  return localStorage.getItem("commutai-route-direction") || "manilo-to-agora";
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

function buildStopsForConductor(){
  const dir = getRouteDirection();
  const seq = dir === "agora-to-manilo" ? [...STOPS_SEQ_MANILO_TO_AGORA].reverse() : STOPS_SEQ_MANILO_TO_AGORA;
  return seq.map((name, i) => {
    const timeBaseMin = 10 + i * 1.2;
    const hours = 2 + Math.floor(timeBaseMin / 60);
    const minutes = Math.floor(timeBaseMin % 60);
    const hh = String(hours).padStart(2, "0");
    const mm = String(minutes).padStart(2, "0");
    return {
      name,
      time: `${hh}:${mm} PM`,
      state: i === 0 ? "done" : i === Math.floor(seq.length / 3) ? "current" : "",
    };
  });
}


function buildManifest(count){
  const list = [];
  for(let i=0;i<count;i++){
    const name = `${firstNames[Math.floor(Math.random()*firstNames.length)]} ${lastNames[Math.floor(Math.random()*lastNames.length)]}`;
    list.push({
      id: "PSG-" + (1000 + i),
      name,
      destination: destinations[Math.floor(Math.random()*destinations.length)],
      seat: `${Math.floor(Math.random()*25)+1}${["A","B","C","D"][Math.floor(Math.random()*4)]}`,
      fare: fares[Math.floor(Math.random()*fares.length)],
      status: "pending",
      checkinTime: null,
    });
  }
  return list;
}

const DB = {
  vehicle: "Bus 014",
  plate: "KRT-2291",
  route: "Manolo Fortich ⇄ Agora",
  location: "Passing Barangay Alae",
  capacity: 25,
  standingCapacity: 10,
  totalCapacity: 35,
  manifest: buildManifest(24),
  stops: buildStopsForConductor(),
};

// Standing counter — tracks how many boarded via "standing" selection
let dashStanding = 0;

// Pre check-in a handful of passengers so the list/dashboard isn't empty at start
DB.manifest.slice(0, 9).forEach((p, i) => {
  p.status = "checked";
  p.boardingStop = DB.stops[0].name;
  const mins = 9 - i;
  p.checkinTime = `2:${String(10 + i * 2).padStart(2,"0")} PM`;
});

let dashPassengers = DB.manifest.filter(p => p.status === "checked").length;
let dashSeats = DB.capacity - dashPassengers;
let dashProgress = 38;

/* ---------- Navigation ---------- */
function goTo(screenName){
  document.querySelectorAll(".screen").forEach(s => s.classList.remove("active"));
  const target = document.querySelector(`.screen[data-screen="${screenName}"]`);
  if(target){ target.classList.add("active"); target.scrollTop = 0; }
  if(screenName === "passengers") renderPassengerList();
  if(screenName === "tripinfo") renderTimeline();
  if(screenName === "scan") updateScanCurrentStop();
}

function showToast(msg){
  const toast = document.getElementById("toast");
  toast.innerHTML = `<i class="fa-solid fa-circle-check"></i> ${msg}`;
  toast.classList.add("show");
  clearTimeout(showToast._t);
  showToast._t = setTimeout(()=> toast.classList.remove("show"), 2400);
}

document.addEventListener("click", (e)=>{
  const el = e.target.closest("[data-nav]");
  if(!el || el.tagName === "FORM") return;
  e.preventDefault();
  goTo(el.dataset.nav);
  if(el.dataset.toast) showToast(el.dataset.toast);
});

document.addEventListener("submit", (e)=>{
  const form = e.target.closest("form[data-nav]");
  if(!form) return;
  e.preventDefault();
  goTo(form.dataset.nav);
  if(form.dataset.toast) showToast(form.dataset.toast);
});

/* ---------- Dashboard render ---------- */
function renderDashboard(){
  document.getElementById("dash-vehicle").textContent = DB.vehicle;
  document.getElementById("dash-route").textContent = DB.route;
  document.getElementById("dash-location").textContent = DB.location;
  document.getElementById("dash-passengers").textContent = dashPassengers;
  document.getElementById("dash-seats").textContent = dashSeats;
  document.getElementById("dash-progress").style.width = dashProgress + "%";
  document.getElementById("tripinfo-onboard").textContent = dashPassengers;
  // Standing stats
  const standingLeft = Math.max(0, DB.standingCapacity - dashStanding);
  const el_standing = document.getElementById("dash-standing");
  const el_standing_left = document.getElementById("dash-standing-left");
  if(el_standing) el_standing.textContent = dashStanding;
  if(el_standing_left) el_standing_left.textContent = standingLeft;
}

function renderMiniCheckins(){
  const wrap = document.getElementById("mini-checkin-list");
  const recent = DB.manifest.filter(p => p.status === "checked").slice(-4).reverse();
  wrap.innerHTML = recent.map(p => `
    <div class="mini-checkin">
      <div class="mini-checkin-avatar">${initials(p.name)}</div>
      <div class="mini-checkin-body">
        <p class="mini-checkin-name">${p.name}</p>
        <p class="mini-checkin-dest">To ${p.destination} · Seat ${p.seat}</p>
      </div>
      <span class="mini-checkin-time">${p.checkinTime || ""}</span>
    </div>
  `).join("") || `<p style="font-size:12px;color:var(--text-muted);">No check-ins yet.</p>`;
}

function initials(name){
  return name.split(" ").map(n => n[0]).slice(0,2).join("").toUpperCase();
}

/* ---------- Scan QR simulation ---------- */
const scanBtn = document.getElementById("scan-btn");
const scanResult = document.getElementById("scan-result");
const scannerLaser = document.getElementById("scanner-laser");
const scanSuccessBadge = document.getElementById("scan-success-badge");
const scanCurrentStop = document.getElementById("scan-current-stop");
const scanModeButtons = document.querySelectorAll("[data-scan-mode]");
const discountButtons = document.querySelectorAll("[data-discount]");
let scanMode = "board";
let selectedDiscount = "regular";
let scanning = false;
let scanTimer = null;

scanModeButtons.forEach(button => {
  button.addEventListener("click", (e) => {
    e.preventDefault();
    scanModeButtons.forEach(btn => btn.classList.toggle("active", btn === button));
    scanMode = button.dataset.scanMode;
    document.getElementById("scanner-hint").textContent = scanMode === "board"
      ? "Position the passenger's QR ticket inside the frame"
      : "Position the passenger's QR ticket for alighting";
    if(scanTimer){
      clearTimeout(scanTimer);
      scanTimer = null;
    }
    scanning = false;
    if(scanBtn){
      scanBtn.disabled = false;
      scanBtn.textContent = "Scan";
    }
    if(scannerLaser) scannerLaser.classList.remove("scanning");
    if(scanSuccessBadge) scanSuccessBadge.hidden = true;
    if(scanResult) scanResult.hidden = true;
  });
});

/* ---------- Seat/Standing assignment after board scan ---------- */
let pendingBoardPassenger = null;

function showSeatAssignPanel(){
  const panel   = document.getElementById("seat-assign-panel");
  const seatBtn = document.getElementById("seat-opt-seat");
  const standBtn = document.getElementById("seat-opt-standing");
  const warning = document.getElementById("seat-assign-warning");
  if(!panel) return;

  // Load current occupancy from shared state
  loadOccupancyState();

  const seatsLeft    = Math.max(0, DB.capacity - dashPassengers);
  const standingLeft = Math.max(0, DB.standingCapacity - dashStanding);

  document.getElementById("seat-opt-seat-count").textContent    = `${seatsLeft} free`;
  document.getElementById("seat-opt-standing-count").textContent = `${standingLeft} spots`;

  // Disable seat button if no seats left
  seatBtn.disabled  = (seatsLeft === 0);
  // Disable standing button if no standing spots left
  standBtn.disabled = (standingLeft === 0);

  if(seatsLeft === 0 && standingLeft === 0){
    warning.hidden = false;
    warning.textContent = "Bus is full — no seats or standing spots available.";
    seatBtn.disabled  = true;
    standBtn.disabled = true;
  } else if(seatsLeft === 0){
    warning.hidden = false;
    warning.textContent = "No seats left — only standing spots available.";
  } else {
    warning.hidden = true;
  }

  panel.hidden = false;

  // Wire buttons (replace any previous listeners by cloning)
  const newSeatBtn  = seatBtn.cloneNode(true);
  const newStandBtn = standBtn.cloneNode(true);
  seatBtn.parentNode.replaceChild(newSeatBtn, seatBtn);
  standBtn.parentNode.replaceChild(newStandBtn, standBtn);

  // Re-read updated counts after clone
  document.getElementById("seat-opt-seat-count").textContent    = `${seatsLeft} free`;
  document.getElementById("seat-opt-standing-count").textContent = `${standingLeft} spots`;
  document.getElementById("seat-opt-seat").disabled  = (seatsLeft === 0);
  document.getElementById("seat-opt-standing").disabled = (standingLeft === 0);

  document.getElementById("seat-opt-seat").addEventListener("click", () => confirmBoardAssignment("seat"));
  document.getElementById("seat-opt-standing").addEventListener("click", () => confirmBoardAssignment("standing"));
}

function confirmBoardAssignment(type){
  if(!pendingBoardPassenger) return;
  const panel = document.getElementById("seat-assign-panel");

  if(type === "seat"){
    if(dashSeats <= 0){
      showToast("No seats available");
      return;
    }
    pendingBoardPassenger.seatType = "seat";
    dashSeats = Math.max(0, dashSeats - 1);
  } else {
    if(dashStanding >= DB.standingCapacity){
      showToast("No standing spots available");
      return;
    }
    pendingBoardPassenger.seatType = "standing";
    pendingBoardPassenger.seat     = "STD"; // mark as standing in manifest
    dashStanding++;
    // Standing passengers do not occupy a seat
  }

  // Re-count total passengers
  dashPassengers = DB.manifest.filter(p => p.status === "checked").length;
  
  // Save occupancy state to localStorage for real-time sync
  saveOccupancyState();
  
  renderDashboard();
  renderMiniCheckins();

  if(panel) panel.hidden = true;
  pendingBoardPassenger = null;

  const label = type === "seat" ? "Seat assigned — ready to scan next" : "Standing spot assigned — ready to scan next";
  showToast(label);

  // Re-enable scan button so conductor can scan next passenger immediately
  cleanupScan("Scan next passenger");
}

function cleanupScan(label = "Scan another"){
  if(scanTimer){
    clearTimeout(scanTimer);
    scanTimer = null;
  }
  if(scanBtn){
    scanBtn.disabled = false;
    scanBtn.textContent = label;
  }
  if(scannerLaser){
    scannerLaser.classList.remove("scanning");
  }
  scanning = false;
}

function updateScanCurrentStop(){
  if(scanCurrentStop){
    scanCurrentStop.textContent = `Current stop: ${getCurrentStopName()}`;
  }
}

function startScan(){
  if(scanning) return;
  // Hide seat assign panel when starting a new scan
  const panel = document.getElementById("seat-assign-panel");
  if(panel) panel.hidden = true;
  pendingBoardPassenger = null;

  scanning = true;
  scanBtn.disabled = true;
  scanBtn.textContent = "Scanning...";
  if(scannerLaser) scannerLaser.classList.add("scanning");
  if(scanSuccessBadge) scanSuccessBadge.hidden = true;
  if(scanTimer) clearTimeout(scanTimer);

  scanTimer = setTimeout(() => {
    try {
      performScan();
    } catch(err) {
      cleanupScan("Scan another");
    }
  }, 3000);
}

discountButtons.forEach(button => {
  button.addEventListener("click", (e) => {
    e.preventDefault();
    discountButtons.forEach(btn => btn.classList.toggle("active", btn === button));
    selectedDiscount = button.dataset.discount;
  });
});

scanBtn.addEventListener("click", startScan);

function getCurrentStopName(){
  return DB.stops.find(s => s.state === "current")?.name || DB.stops[0].name;
}

function getDiscountMultiplier(discount){
  if(discount === "student") return 0.7;
  if(discount === "pwd") return 0.5;
  return 1.0;
}

function formatDiscountLabel(discount){
  return discount === "student" ? "Student" : discount === "pwd" ? "PWD" : "Regular";
}

function computeFare(boardingStop, destination){
  // Simplified fare model based on the stop sequence for the current direction.
  const routeStops = DB.stops.map(s => s.name);
  const fareTable = routeStops.map((_, i) => {
    return Math.round((i / Math.max(1, routeStops.length - 1)) * 65);
  });

  const boardingIndex = Math.max(0, routeStops.indexOf(boardingStop));
  let destinationIndex = routeStops.indexOf(destination);
  if(destinationIndex === -1) destinationIndex = routeStops.length - 1;

  const boardingFare = fareTable[boardingIndex] || 0;
  const destinationFare = fareTable[destinationIndex] || fareTable[fareTable.length - 1];
  return Math.max(35, destinationFare - boardingFare);
}


function performScan(){
  const pendingList  = DB.manifest.filter(p => p.status === "pending");
  const checkedList  = DB.manifest.filter(p => p.status === "checked");
  const alightedList = DB.manifest.filter(p => p.status === "alighted");
  const now = new Date();

  if(scanMode === "board"){
    const simulateDuplicate = checkedList.length > 0 && Math.random() < 0.2;
    if(simulateDuplicate){
      const passenger = checkedList[Math.floor(Math.random()*checkedList.length)];
      showScanResult(passenger, "duplicate-board");
      cleanupScan("Scan another");
      return;
    }

    if(pendingList.length === 0){
      showToast("All passengers already checked in");
      cleanupScan("Scan another");
      return;
    }

    // Check bus full
    const totalBoarded = dashPassengers; // seats + standing
    if(totalBoarded >= DB.totalCapacity){
      showToast("Bus is full — cannot board more passengers");
      cleanupScan("Scan another");
      return;
    }

    const passenger = pendingList[Math.floor(Math.random()*pendingList.length)];
    passenger.status      = "checked";
    passenger.boardingStop = getCurrentStopName();
    passenger.alightedTime = null;
    passenger.alightFare   = null;
    passenger.checkinTime  = now.toLocaleTimeString("en-PH", { hour: "2-digit", minute: "2-digit" });

    // Don't update dashPassengers/dashSeats yet — wait for seat assignment
    pendingBoardPassenger = passenger;

    showScanResult(passenger, "board-success");
    // Stop laser but keep scan button disabled until seat/standing is selected
    if(scannerLaser) scannerLaser.classList.remove("scanning");
    if(scanBtn){ scanBtn.textContent = "Assign seat first"; }
    scanning = false;

    // Show seat/standing assignment panel
    showSeatAssignPanel();
    return;
  }

  // Alight mode
  const simulateDuplicateAlight = alightedList.length > 0 && Math.random() < 0.2;
  const simulateNeverBoarded    = pendingList.length > 0 && Math.random() < 0.15;

  if(simulateDuplicateAlight){
    const passenger = alightedList[Math.floor(Math.random()*alightedList.length)];
    showScanResult(passenger, "duplicate-alight");
    cleanupScan("Scan another");
    return;
  }

  if(simulateNeverBoarded){
    const passenger = pendingList[Math.floor(Math.random()*pendingList.length)];
    showScanResult(passenger, "never-boarded");
    cleanupScan("Scan another");
    return;
  }

  if(checkedList.length === 0){
    showToast("No boarded passengers available to alight");
    cleanupScan("Scan another");
    return;
  }

  const passenger = checkedList[Math.floor(Math.random()*checkedList.length)];
  passenger.status      = "alighted";
  passenger.alightedTime = now.toLocaleTimeString("en-PH", { hour: "2-digit", minute: "2-digit" });
  passenger.discount    = passenger.discount || selectedDiscount || "regular";
  const baseFare        = computeFare(passenger.boardingStop, passenger.destination);
  passenger.alightFare  = baseFare * getDiscountMultiplier(passenger.discount);
  passenger.checkinTime = passenger.checkinTime || now.toLocaleTimeString("en-PH", { hour: "2-digit", minute: "2-digit" });

  // Release the seat or standing spot
  if(passenger.seatType === "standing"){
    dashStanding = Math.max(0, dashStanding - 1);
  } else {
    dashSeats = Math.min(DB.capacity, dashSeats + 1);
  }

  dashPassengers = DB.manifest.filter(p => p.status === "checked").length;
  
  // Save occupancy state to localStorage for real-time sync
  saveOccupancyState();
  
  renderDashboard();
  renderMiniCheckins();
  showScanResult(passenger, "alight-success");
  showToast("Passenger alighted — fare due shown");
  cleanupScan("Scan another");
}

function setText(id, value){
  const el = document.getElementById(id);
  if(el) el.textContent = value;
}

function setHidden(id, hidden){
  const el = document.getElementById(id);
  if(el) el.hidden = hidden;
}

function showScanResult(passenger, resultType){
  if(scanResult) scanResult.hidden = false;
  const head = document.getElementById("scan-result-head");
  const statusText = document.getElementById("scan-result-status");

  setText("scan-boarding", passenger.boardingStop || "—");
  setText("scan-discount", formatDiscountLabel(passenger.discount || selectedDiscount || "regular"));
  setHidden("fare-due-row", true);
  if(scanSuccessBadge) scanSuccessBadge.hidden = true;

  if(resultType === "duplicate-board"){
    if(head) head.classList.add("error");
    if(head?.querySelector("i")) head.querySelector("i").className = "fa-solid fa-triangle-exclamation";
    if(statusText) statusText.textContent = "Duplicate scan rejected";
    setText("scan-status", "Already checked in");
    setText("scan-time", passenger.checkinTime || "—");
  } else if(resultType === "board-success"){
    if(head) head.classList.remove("error");
    if(head?.querySelector("i")) head.querySelector("i").className = "fa-solid fa-circle-check";
    if(statusText) statusText.textContent = "Checked in successfully";
    setText("scan-status", "Checked in");
    setText("scan-time", passenger.checkinTime);
    if(scanSuccessBadge) scanSuccessBadge.hidden = false;
  } else if(resultType === "duplicate-alight"){
    if(head) head.classList.add("error");
    if(head?.querySelector("i")) head.querySelector("i").className = "fa-solid fa-triangle-exclamation";
    if(statusText) statusText.textContent = "Duplicate alight rejected";
    setText("scan-status", "Already alighted");
    setText("scan-time", passenger.alightedTime || passenger.checkinTime || "—");
  } else if(resultType === "never-boarded"){
    if(head) head.classList.add("error");
    if(head?.querySelector("i")) head.querySelector("i").className = "fa-solid fa-triangle-exclamation";
    if(statusText) statusText.textContent = "Ticket not boarded";
    setText("scan-status", "Not boarded");
    setText("scan-time", "—");
  } else if(resultType === "alight-success"){
    if(head) head.classList.remove("error");
    if(head?.querySelector("i")) head.querySelector("i").className = "fa-solid fa-circle-check";
    if(statusText) statusText.textContent = "Fare due calculated";
    setText("scan-status", "Alighted");
    setText("scan-time", passenger.alightedTime);
    setHidden("fare-due-row", false);
    setText("fare-due", `₱${passenger.alightFare.toFixed(2)}`);
    if(scanSuccessBadge) scanSuccessBadge.hidden = false;
  }

  setText("scan-name", passenger.name);
  setText("scan-dest", passenger.destination);
  setText("scan-seat", passenger.seat);
}

/* ---------- Passenger list ---------- */
let currentFilter = "all";
let currentSearch = "";

function renderPassengerList(){
  const wrap = document.getElementById("passenger-list");
  let list = DB.manifest;
  if(currentFilter === "checked") list = list.filter(p => p.status === "checked");
  if(currentFilter === "pending") list = list.filter(p => p.status === "pending");
  if(currentSearch) list = list.filter(p => p.name.toLowerCase().includes(currentSearch.toLowerCase()));

  wrap.innerHTML = list.map(p => `
    <div class="passenger-card">
      <div class="passenger-avatar">${initials(p.name)}</div>
      <div class="passenger-body">
        <p class="passenger-name">${p.name}</p>
        <div class="passenger-meta">
          <span><i class="fa-solid fa-location-dot"></i> ${p.destination}</span>
          <span><i class="fa-solid fa-chair"></i> ${p.seat}</span>
          ${p.checkinTime ? `<span><i class="fa-solid fa-clock"></i> ${p.checkinTime}</span>` : ""}
        </div>
      </div>
      <div class="passenger-right">
        <p class="passenger-fare">₱${p.fare.toFixed(2)}</p>
        <span class="status-badge ${p.status === 'checked' ? 'status-badge--checked' : 'status-badge--pending'}">
          ${p.status === 'checked' ? 'Checked in' : 'Pending'}
        </span>
      </div>
    </div>
  `).join("") || `<p style="text-align:center;font-size:12.5px;color:var(--text-muted);padding:30px 0;">No passengers found.</p>`;
}

document.getElementById("passenger-search").addEventListener("input", (e)=>{
  currentSearch = e.target.value;
  renderPassengerList();
});

document.querySelectorAll(".filter-chip").forEach(chip=>{
  chip.addEventListener("click", ()=>{
    document.querySelectorAll(".filter-chip").forEach(c=>c.classList.remove("active"));
    chip.classList.add("active");
    currentFilter = chip.dataset.filter;
    renderPassengerList();
  });
});

/* ---------- Trip info timeline ---------- */
function renderTimeline(){
  const wrap = document.getElementById("stop-timeline");
  wrap.innerHTML = DB.stops.map(s => `
    <div class="timeline-item ${s.state}">
      <div class="timeline-dot"></div>
      <div class="timeline-body">
        <strong>${s.name}</strong>
        <span>${s.state === 'current' ? 'Arriving ' + s.time : s.time}</span>
      </div>
    </div>
  `).join("");
}

/* ---------- Emergency modal ---------- */
const emergencyModal = document.getElementById("emergency-modal");
const emergencySentModal = document.getElementById("emergency-sent-modal");

document.getElementById("emergency-open").addEventListener("click", ()=>{
  emergencyModal.classList.add("show");
});
document.getElementById("emergency-cancel").addEventListener("click", ()=>{
  emergencyModal.classList.remove("show");
});
document.getElementById("emergency-confirm").addEventListener("click", ()=>{
  emergencyModal.classList.remove("show");
  setTimeout(()=> emergencySentModal.classList.add("show"), 320);
});
document.getElementById("emergency-close").addEventListener("click", ()=>{
  emergencySentModal.classList.remove("show");
  showToast("Emergency team notified");
});

/* ---------- Dark mode ---------- */
const darkToggle = document.getElementById("dark-toggle");
darkToggle.addEventListener("change", ()=>{
  const theme = darkToggle.checked ? "dark" : "light";
  document.getElementById("app").dataset.theme = theme;
});

/* ---------- Live dashboard simulation ---------- */
const locationPool = [
  "Passing Barangay Alae", "Approaching Sumilao", "Along Sayre Highway",
  "Passing Libona Crossing", "Nearing Agora Terminal",
];
function tickDashboard(){
  if(Math.random() > 0.7){
    DB.location = locationPool[Math.floor(Math.random()*locationPool.length)];
    document.getElementById("dash-location").textContent = DB.location;
  }
  dashProgress = dashProgress >= 96 ? 96 : dashProgress + 1;
  document.getElementById("dash-progress").style.width = dashProgress + "%";
  document.getElementById("tripinfo-progress").style.width = dashProgress + "%";
}

/* ---------- Init ---------- */
function init(){
  loadOccupancyState();
  renderDashboard();
  renderMiniCheckins();
  renderTimeline();
  initWalkin();
  setInterval(tickDashboard, 4000);
  setInterval(loadOccupancyState, 2000); // Sync occupancy every 2s
}
init();

/* ============================================================
   Walk-in Pickup — temporary QR for unregistered passengers
   ============================================================ */

let walkinSelectedType = "Regular";

function initWalkin(){
  // Populate boarding stop dropdown from current route stops
  const stopSel = document.getElementById("walkin-stop");
  if(stopSel){
    DB.stops.forEach(s => {
      const opt = document.createElement("option");
      opt.value = s.name;
      opt.textContent = s.name;
      stopSel.appendChild(opt);
    });
    stopSel.addEventListener("change", updateWalkinFare);
  }

  // Passenger type toggle buttons
  document.querySelectorAll(".walkin-type-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".walkin-type-btn").forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
      walkinSelectedType = btn.dataset.ptype;
      updateWalkinFare();
    });
  });

  // Walk-in form submit
  const walkinForm = document.getElementById("walkin-form");
  if(walkinForm){
    walkinForm.addEventListener("submit", (e) => {
      e.preventDefault();
      generateWalkinQR();
    });
  }

  // QR modal buttons
  document.getElementById("walkin-qr-board").addEventListener("click", confirmWalkinBoarding);
  document.getElementById("walkin-qr-close").addEventListener("click", () => {
    document.getElementById("walkin-qr-modal").classList.remove("show");
  });

  updateWalkinFare();
}

function getWalkinDiscountMultiplier(type){
  if(type === "Student") return 0.80;
  if(type === "Senior Citizen") return 0.80;
  if(type === "PWD") return 0.80;
  return 1.0;
}

function updateWalkinFare(){
  const stopSel = document.getElementById("walkin-stop");
  const fareEl = document.getElementById("walkin-fare-value");
  if(!stopSel || !fareEl) return;
  const selectedStop = stopSel.value;
  const baseFare = computeFare(selectedStop, DB.stops[DB.stops.length - 1].name);
  const fare = baseFare * getWalkinDiscountMultiplier(walkinSelectedType);
  fareEl.textContent = `₱${fare.toFixed(2)}`;
}

function drawWalkinQR(canvas, seed){
  const ctx = canvas.getContext("2d");
  const size = canvas.width;
  const cells = 21;
  const cell = size / cells;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, size, size);
  ctx.fillStyle = "#1565C0";

  let s = seed;
  function rand(){ s = (s * 9301 + 49297) % 233280; return s / 233280; }

  for(let y = 0; y < cells; y++){
    for(let x = 0; x < cells; x++){
      const inTopLeft = x < 7 && y < 7;
      const inTopRight = x >= cells - 7 && y < 7;
      const inBottomLeft = x < 7 && y >= cells - 7;
      if(inTopLeft || inTopRight || inBottomLeft){
        const lx = inTopLeft ? x : inTopRight ? x - (cells - 7) : x;
        const ly = inBottomLeft ? y - (cells - 7) : y;
        const border = lx === 0 || lx === 6 || ly === 0 || ly === 6;
        const core = lx >= 2 && lx <= 4 && ly >= 2 && ly <= 4;
        if(border || core) ctx.fillRect(x * cell, y * cell, cell, cell);
      } else {
        if(rand() > 0.52) ctx.fillRect(x * cell, y * cell, cell, cell);
      }
    }
  }
}

function randomTmpCode(){
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let out = "TMP-";
  for(let i = 0; i < 6; i++) out += chars[Math.floor(Math.random() * chars.length)];
  return out;
}

let pendingWalkin = null;

function generateWalkinQR(){
  const nameInput = document.getElementById("walkin-name");
  const stopSel = document.getElementById("walkin-stop");
  if(!nameInput || !stopSel) return;

  const name = nameInput.value.trim();
  const stop = stopSel.value;
  if(!name){ showToast("Please enter passenger name"); return; }

  const code = randomTmpCode();
  const baseFare = computeFare(stop, DB.stops[DB.stops.length - 1].name);
  const fare = baseFare * getWalkinDiscountMultiplier(walkinSelectedType);

  pendingWalkin = {
    id: "WLK-" + Math.floor(Math.random() * 90000 + 10000),
    name,
    type: walkinSelectedType,
    stop,
    fare,
    code,
    status: "pending",
  };

  // Populate modal
  document.getElementById("walkin-qr-code").textContent = code;
  document.getElementById("walkin-qr-name").textContent = name;
  document.getElementById("walkin-qr-type").textContent = walkinSelectedType;
  document.getElementById("walkin-qr-stop").textContent = stop;
  document.getElementById("walkin-qr-fare").textContent = `₱${fare.toFixed(2)}`;

  const canvas = document.getElementById("walkin-qr-canvas");
  drawWalkinQR(canvas, code.length * 613 + Date.now() % 999);

  document.getElementById("walkin-qr-modal").classList.add("show");
}

function confirmWalkinBoarding(){
  if(!pendingWalkin) return;

  const now = new Date();
  const timeStr = now.toLocaleTimeString("en-PH", { hour: "2-digit", minute: "2-digit" });

  // Determine seat vs standing
  let seatType = "seat";
  let seatLabel;
  if(dashSeats <= 0 && dashStanding < DB.standingCapacity){
    seatType  = "standing";
    seatLabel = "STD";
    dashStanding++;
  } else if(dashSeats > 0){
    seatType  = "seat";
    seatLabel = `${Math.floor(Math.random() * 25) + 1}${["A","B","C","D"][Math.floor(Math.random() * 4)]}`;
    dashSeats = Math.max(0, dashSeats - 1);
  } else {
    showToast("Bus is full — cannot board walk-in passenger");
    document.getElementById("walkin-qr-modal").classList.remove("show");
    pendingWalkin = null;
    return;
  }

  // Add to manifest as checked-in walk-in passenger
  DB.manifest.push({
    id: pendingWalkin.id,
    name: pendingWalkin.name,
    destination: DB.stops[DB.stops.length - 1].name,
    seat: seatLabel,
    fare: pendingWalkin.fare,
    status: "checked",
    boardingStop: pendingWalkin.stop,
    checkinTime: timeStr,
    discount: pendingWalkin.type,
    seatType,
    walkin: true,
  });

  dashPassengers = DB.manifest.filter(p => p.status === "checked").length;
  
  // Save occupancy state to localStorage for real-time sync
  saveOccupancyState();
  
  renderDashboard();
  renderMiniCheckins();

  document.getElementById("walkin-qr-modal").classList.remove("show");
  const label = seatType === "standing"
    ? `${pendingWalkin.name} boarded as standing passenger`
    : `${pendingWalkin.name} boarded — seat ${seatLabel}`;
  showToast(label);

  // Reset form
  document.getElementById("walkin-name").value = "";
  document.getElementById("walkin-stop").selectedIndex = 0;
  document.querySelectorAll(".walkin-type-btn").forEach(b => b.classList.remove("active"));
  document.querySelector(".walkin-type-btn[data-ptype='Regular']").classList.add("active");
  walkinSelectedType = "Regular";
  updateWalkinFare();

  pendingWalkin = null;
  goTo("dashboard");
}

