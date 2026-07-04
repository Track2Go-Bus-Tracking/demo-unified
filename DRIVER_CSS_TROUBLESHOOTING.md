# Driver CSS Not Loading - Troubleshooting Guide

## Status Check ✅
- **File exists**: `driver/style.css` (31,988 bytes, 379 lines)
- **File is complete**: ✅
- **HTML link is correct**: `<link rel="stylesheet" href="style.css">` ✅
- **CSS syntax is valid**: ✅

## Why CSS Might Not Be Displaying

The CSS file is physically present and correct, but the browser might not be loading it due to:

1. **Browser Cache** (Most Common)
2. **CORS/Path Issues**
3. **Browser Security Policy**
4. **Stale Tab Session**

## Solutions

### Solution 1: Hard Refresh Browser (Recommended)
This clears the cache and forces a complete reload:

**Windows Chrome/Edge/Firefox**:
- Press `Ctrl + Shift + Delete` to open Settings
- OR Press `Ctrl + F5` (Force Refresh)
- OR Press `Ctrl + Shift + R` (Hard Reload)

**Mac Chrome/Safari/Firefox**:
- Press `Cmd + Shift + R` (Hard Reload)
- OR Press `Cmd + Option + E` to clear cache

**Steps**:
1. Open DevTools (F12)
2. Go to **Network** tab
3. Check "Disable cache" checkbox
4. Refresh page (Ctrl+F5)
5. Look for `style.css` in Network tab
   - Should show **Status: 200** (success)
   - Should show size like **31.2 KB**

### Solution 2: Close All Tabs and Reopen
Stale sessions sometimes cache CSS:

1. Close ALL tabs with the app
2. Close browser completely
3. Reopen browser
4. Navigate to app again
5. Try again

### Solution 3: Check Browser Console
Open DevTools (F12) → **Console** tab

Look for errors like:
- `Failed to load resource: the server responded with a status of 404`
- `Cross-Origin Request Blocked`
- `Not allowed to load local resource`

If you see these, it indicates a path/CORS issue.

### Solution 4: Verify File Path
Ensure the files are in correct locations:

```
unified-system/
├── driver/
│   ├── index.html ← Must be here
│   ├── style.css ← Must be here (31KB)
│   └── script.js
├── passenger/
├── conductor/
└── [other folders]
```

If files are in wrong location, move them:
```powershell
Move-Item "c:\Users\USER\unified-system\driver\style.css" -Destination "c:\Users\USER\unified-system\driver\style.css"
```

### Solution 5: Use Inline Fallback
If external CSS loading fails, add inline styles to HTML (temporary fix):

```html
<style>
  /* Add CSS inline here as backup */
</style>
```

This is less ideal but ensures styles load.

### Solution 6: Use Absolute Path
Try changing the HTML link from:
```html
<link rel="stylesheet" href="style.css">
```

To absolute path (if served from web):
```html
<link rel="stylesheet" href="/driver/style.css">
```

Or for file:// protocol:
```html
<link rel="stylesheet" href="file:///c:/Users/USER/unified-system/driver/style.css">
```

## CSS File Contents Verification ✅

**File starts with**: CSS variables in `:root` selector
**File ends with**: `.stat-card--standing` rules (standing passengers styling)
**Total size**: 31,988 bytes (complete)
**Total lines**: 379 lines (complete)

### Key CSS Components Included
- ✅ Device shell (390x844 mobile frame)
- ✅ Splash screen animations
- ✅ Dashboard layouts
- ✅ Trip screens
- ✅ Route navigation
- ✅ Modals and toasts
- ✅ Dark theme support
- ✅ Responsive design

## Network Inspection Steps

1. Open DevTools (F12)
2. Go to **Network** tab
3. Refresh page (Ctrl+Shift+R with cache disabled)
4. Look for these files in Network tab:

| File | Expected Size | Expected Status |
|------|----------------|-----------------|
| index.html | ~10-15 KB | 200 |
| style.css | ~31 KB | 200 |
| script.js | ~20-30 KB | 200 |
| fonts from Google | ~50-100 KB each | 200 |
| Font Awesome | ~150-200 KB | 200 |

If `style.css` shows:
- **Status 404**: File not found (check file exists)
- **Status 0**: Cross-origin or blocked (try absolute path)
- **Pending/Failed**: Network issue (check internet connection)

## Quick Checklist

- [ ] Hard refresh done (Ctrl+F5)
- [ ] All browser tabs closed and reopened
- [ ] DevTools Network tab checked for CSS file
- [ ] CSS shows Status 200 in Network tab
- [ ] File path is correct (`driver/style.css`)
- [ ] File size is correct (~31 KB)
- [ ] No console errors showing

## Still Not Working?

Try these nuclear options:

### Option A: Create Backup and Delete Cache
```powershell
# Delete browser cache (Chrome example)
Remove-Item "$env:APPDATA\Google\Chrome\User Data\Default\Cache" -Recurse -Force

# Reopen browser
```

### Option B: Serve via Local Server
Instead of file://, use HTTP server:

```bash
# In driver directory
python -m http.server 8000

# Then open: http://localhost:8000
```

### Option C: Rebuild CSS File
If file is corrupted, rebuild it:

1. Copy CSS content from another role (passenger/style.css)
2. Paste into driver/style.css
3. Adjust theme colors if needed
4. Save and reload

## Success Indicators

Once CSS loads correctly, you should see:

✅ Green gradient background  
✅ Mobile device frame (390x844 with notch)  
✅ Styled buttons and cards  
✅ Proper spacing and layout  
✅ Font rendering (Space Grotesk, Manrope)  
✅ Icons displaying properly  
✅ Dark mode toggling works  

## File Size Benchmarks

If driver/style.css is significantly smaller/larger than these, it may be incomplete:

| App | Expected CSS Size |
|-----|------------------|
| Driver | ~32 KB ✅ |
| Passenger | ~28 KB |
| Conductor | ~30 KB |
| System Admin | ~22 KB |
| Terminal Admin | ~22 KB |

---

**Last Updated**: July 4, 2026  
**CSS Status**: ✅ Complete and Valid  
**File Location**: `c:\Users\USER\unified-system\driver\style.css`

If you've tried all these steps and CSS still doesn't load, please provide:
1. Screenshot of what you're seeing
2. Browser console errors (F12 → Console tab)
3. Network tab showing CSS file status
