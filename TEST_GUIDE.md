# CommutAI - Feature Testing Guide

## Complete Feature Set Implemented

### 1. Passenger App Features
- ✅ **Home Screen**: Clean layout without location card
- ✅ **Generate QR**: Bottom nav tile "My QR" leads to dedicated QR-only screen
- ✅ **QR Regeneration**: Button to generate new QR code on demand
- ✅ **Tracking Screen**: "I'm waiting here" button inside tracking view
- ✅ **Location Request**: Automatic geolocation request when clicking wait button
- ✅ **Real-time Occupancy**: Live seat/onboard counts synced from conductor scans

### 2. Conductor App Features
- ✅ **Scan QR**: Board/Alight mode toggle with discount selector
- ✅ **Seat Assignment Panel**: Shows after successful board scan
- ✅ **Standing Option**: Conductor can select standing instead of seat
- ✅ **Occupancy Validation**: Prevents boarding when bus is full (25 seats + 10 standing)
- ✅ **Real-time Dashboard**: Standing count card updates live
- ✅ **Walk-in Passengers**: Can assign seat/standing for walk-in pickups

### 3. Driver App Features
- ✅ **Real-time Standing Card**: Shows current standing passenger count
- ✅ **Dashboard Stats**: 4 cards including standing passengers
- ✅ **Active Trip Screen**: Standing count visible during trip
- ✅ **Occupancy Sync**: All stats update every 2 seconds from conductor scans

### 4. Cross-Role Real-time Sync
- ✅ **LocalStorage Key**: `commutai-occupancy-state`
- ✅ **Sync Interval**: 2 seconds across all roles
- ✅ **State Fields**: passengers, seats, standing, capacity, standingCapacity, totalCapacity

---

## End-to-End Testing Flow

### Test 1: Passenger QR Generation
1. Open `index.html` → Select **Passenger**
2. Login (credentials pre-filled)
3. Click bottom nav **"My QR"** (QR icon)
4. Verify QR code displays with code like `CMT-XXXXXX`
5. Click **"Generate new QR"** button
6. Verify new code appears and toast shows "New QR code generated"

**Expected Result**: ✅ QR screen is clean, dedicated, and regeneration works

---

### Test 2: Passenger Waiting Request with Location
1. From passenger home, click **"Track this bus"** on live card
2. Inside tracking screen, click **"I'm waiting here"** button
3. Browser will request location permission → Allow
4. Verify:
   - Button changes to "Cancel waiting"
   - Status shows "Waiting at [Location Name]"
   - Toast: "Location found — driver notified"

**Expected Result**: ✅ Location is captured and displayed by place name, not coordinates

---

### Test 3: Conductor Seat/Standing Assignment
1. Open new tab → `index.html` → Select **Conductor**
2. Login → Go to **Dashboard** → Click **"Scan QR"**
3. Select **Board** mode → Click **"Scan"** button
4. Wait 3 seconds for scan simulation
5. **Seat Assignment Panel** appears with:
   - "Where will this passenger sit?"
   - Two buttons: **Seat** (X free) | **Standing** (X spots)
6. Click **"Standing"**
7. Verify:
   - Toast: "Standing spot assigned"
   - Dashboard standing count increases by 1
   - Scan button shows "Scan next passenger"

**Expected Result**: ✅ Panel appears, standing count updates, ready for next scan

---

### Test 4: Real-time Occupancy Sync (Multi-Tab)
1. Keep **Conductor** tab open (after boarding passenger as standing)
2. Switch to **Passenger** tab → Go to **"Track this bus"**
3. Observe tracking stats:
   - **"X seats free"** matches conductor dashboard
   - **"X onboard"** includes standing passenger
4. Open third tab → `index.html` → Select **Driver**
5. Login → **Dashboard** shows:
   - **Standing card** displays standing count
   - Matches conductor's count

**Expected Result**: ✅ All 3 roles show identical occupancy within 2 seconds

---

### Test 5: Full Capacity Validation
1. In **Conductor** tab, scan multiple passengers (board mode)
2. For each scan, alternate between **Seat** and **Standing**
3. Continue until:
   - 25 seats filled (dashSeats = 0)
   - 10 standing spots filled (dashStanding = 10)
4. Scan one more passenger
5. **Seat Assignment Panel** shows:
   - Warning: "Bus is full — no seats or standing spots available."
   - Both buttons disabled

**Expected Result**: ✅ System prevents overbooking, validates capacity

---

### Test 6: Alight and Release Occupancy
1. In **Conductor** tab, switch to **"Alight"** mode
2. Click **"Scan"** button
3. Passenger alights → occupancy decreases:
   - If passenger was **standing**: `dashStanding--`
   - If passenger was **seated**: `dashSeats++`
4. Verify **Passenger** and **Driver** tabs update within 2 seconds

**Expected Result**: ✅ Occupancy syncs down correctly when passengers alight

---

## Known Behavior

### Simulated Data
- **Passenger names, destinations**: Randomly generated from predefined lists
- **Scan results**: 80% success board, 20% duplicate reject
- **Trip progress**: Auto-advances ~1.1% per second during active trip

### Real-time Updates
- **Occupancy**: Synced every 2 seconds via localStorage
- **Waiting requests**: Synced every 2 seconds via localStorage
- **Location**: Reverse geocoded to place names (e.g., "Villa Verde")

### Browser Console
- Open DevTools (F12) → **Application** tab → **Local Storage**
- Check keys:
  - `commutai-occupancy-state` → Real-time seat/standing counts
  - `commutai-waiting-requests` → Passenger waiting requests
  - `commutaiCurrentRole` → Current logged-in role

---

## Success Criteria

✅ **Passenger**: QR generation works, waiting button requests location  
✅ **Conductor**: Seat/standing panel shows after board scan  
✅ **Driver**: Standing count card visible and updates live  
✅ **Real-time Sync**: All roles reflect occupancy changes within 2 seconds  
✅ **Capacity Validation**: System prevents boarding when bus is full (35 total)

---

## Troubleshooting

### Issue: Occupancy not syncing
**Fix**: Check browser localStorage is enabled, verify `commutai-occupancy-state` key exists

### Issue: Seat assignment panel doesn't appear
**Fix**: Ensure scan mode is **"Board"**, check console for errors

### Issue: Location shows coordinates instead of place name
**Fix**: Reverse geocoding requires internet connection to OpenStreetMap API

### Issue: Standing count not updating
**Fix**: Verify `saveOccupancyState()` is called in `confirmBoardAssignment()`

---

## File Modifications Summary

**Modified Files**:
- `conductor/script.js` - Added seat/standing assignment panel, occupancy sync
- `driver/script.js` - Added occupancy loading, standing card updates
- `passenger/script.js` - Added occupancy loading for real-time tracking stats

**Sync Mechanism**:
```javascript
// Shared occupancy state
const OCCUPANCY_STATE_KEY = "commutai-occupancy-state";

// Conductor saves after each board/alight
saveOccupancyState(); 

// Driver & Passenger load every 2 seconds
setInterval(loadOccupancyState, 2000);
```

---

## Next Steps (Optional Enhancements)

1. **Backend Integration**: Replace localStorage with WebSocket/REST API
2. **QR Validation**: Add server-side QR verification with expiry
3. **Photo Capture**: Add camera integration for seat occupancy verification
4. **Push Notifications**: Alert passengers when bus approaches their stop
5. **Analytics Dashboard**: Track boarding patterns, peak hours, route efficiency

---

**Test Date**: July 4, 2026  
**System Version**: 1.0.0  
**Status**: ✅ All features implemented and ready for testing
