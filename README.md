# FlowFind — Menstrual Hygiene Facility Finder

> A modern, responsive healthcare and civic-tech web prototype empowering people to find safe, verified places to manage their periods outside home.

---

## 🌸 Core Concept

Millions of people experience period anxiety when outside the home — in transit hubs, downtown streets, public libraries, parks, and campuses. **FlowFind** bridges this critical gap by providing real-time, verified information on nearby menstrual hygiene amenities:

- **Pads & Tampons Availability**: Free vs. paid dispenser status and restock timestamps.
- **Private Changing Spaces**: Lockable cubicles with mirrors, shelves, hooks, and clean surfaces.
- **Continuous Running Water**: Sinks and sanitary jet bidet sprays.
- **Safe Disposal Facilities**: Covered, pedal-operated sanitary disposal bins with antibacterial liners.
- **Handwashing Infrastructure**: Touchless soap dispensers and hand dryers.
- **Accessibility & Safety**: Well-lit entrances, step-free access, and on-site staff presence.

---

## 🎨 Visual Identity & Design System

- **Brand Primary**: Dark Navy (`#0F1F38`) — establishes trust, safety, and civic reliability.
- **Accent Color**: Soft Pink (`#F58DB5`) — warm and welcoming without being overly cutesy.
- **Backgrounds**: Crisp light backgrounds (`#F8FAFC`, `#FFFFFF`) ensuring high-contrast readability.
- **Typography**: Clean modern type stack using **Plus Jakarta Sans** and **Inter**.
- **Aesthetic**: Startup healthcare + civic infrastructure (inspired by OpenStreetMap civic tools, Citymapper, and modern healthcare apps).

---

## 📱 Connected Prototype Screens

1. **Screen 1 — Landing Page**:
   - Hero headline: *"Find a safe place. Manage your period with confidence."*
   - Supporting text: *"Discover nearby menstrual hygiene facilities with real-time information, verified by people like you."*
   - Primary CTA: **"Use my current location"** with geolocation positioning.
   - Secondary Nav: Map · Add a Place · Community · About.
   - Feature Highlights: Pads availability, Safe & private spaces, Real-time verification, Community powered.
   - Live community verification ticker feed.

2. **Screen 2 — Nearby Facilities Map**:
   - Interactive Leaflet map with custom SVG pins (color-coded for free pads & active stock).
   - Real-time search bar: *"Search nearby places..."*.
   - Filter chips: `All · Pads · Changing Space · Water · Disposal · Open Now`.
   - Facility Cards with live distance sorting, amenity badges, and verification status.

3. **Screen 3 — Facility Details**:
   - Comprehensive amenity breakdown for the selected facility (e.g. *Railway Station – Women’s Facility*).
   - Recency stamp: *"Verified 2 hours ago by 4 users"*.
   - Interactive **"Verify This Information"** button that updates live community counts.
   - **"Get Directions"** button triggering turn-by-turn route view and animated map polyline.
   - **"Report incorrect information"** dialog for rapid crowd reporting.

4. **Screen 4 — “I Need Help Now” (Emergency Assistance)**:
   - High-urgency triage mode for rapid decision making.
   - Selectable requirement cards: *Pads*, *Changing space*, *Water*, *Disposal bin*.
   - One-tap matching that calculates the nearest 100% compliant facility and centers navigation.

5. **Screen 5 — Add a Menstrual Hygiene Point**:
   - Community contribution form with GPS coordinate auto-fill.
   - Amenity checkboxes (Pads, Changing space, Water, Disposal bin, Handwash).
   - Pad distribution radio options (Free / Paid / Unknown).
   - Notice: *“This place will be visible after community verification.”*
   - Immediately adds the facility to local state with a *"Pending Verification"* badge and logs to user profile.

6. **Screen 6 — Community / Contributor Profile**:
   - Contributor stats: *Places verified (14)*, *Places added (3)*, *Helpful votes (48)*.
   - Community mission: *“Small contributions create safer spaces for everyone.”*
   - Tabbed views for *My Contributions*, *Saved Places*, *Verification Guidelines*, and *Live Activity*.

---

## 🚀 How to Run the Prototype

No Node/npm installation is needed. You can run the application with Python's built-in HTTP server:

```bash
# Navigate to the project directory
cd /Users/harshsinha/.gemini/antigravity/scratch/flowfind

# Start the web server on port 3000
python3 -m http.server 3000
```

Then open your browser to:
**`http://localhost:3000`**

Alternatively, you can open `index.html` directly in any modern web browser.

---

## 💡 Prototype Testing Guide

Try these interactions to test the full prototype flow:
1. **Hero Flow**: Click **"Use my current location"** on the landing page — smoothly routes to the interactive map.
2. **Emergency Flow**: Click **"I Need Help Now"** in the top bar → select your urgent requirements → click **"Find matching places"** → observe nearest match highlighted.
3. **Map Interaction**: Pan/zoom the Leaflet map, click any custom pin or facility card to preview details.
4. **Filter Testing**: Click chips (`Pads`, `Water`, `Changing Space`, `Open Now`) to watch the list and map filter live.
5. **Facility Detail & Verification**: Click **"Railway Station – Women’s Facility"** → click **"I can confirm this facility"** → see your verification badge update in real-time.
6. **Directions Modal**: Click **"Get Directions"** to see walking route steps and the walking line drawn on the Leaflet map.
7. **Reporting Dialog**: Click **"Report"** → choose an issue type (e.g. out of stock) → submit.
8. **Add a Place**: Navigate to **"Add a Place"** → click **"Use current location"** → check amenities → submit → observe the pending verification card added to the map and your profile!
9. **Responsive Mode**: Use the **"Mobile Phone View"** toggle at the top bar to test the mobile app experience right inside your desktop browser.
