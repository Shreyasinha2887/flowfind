/**
 * FlowFind — Menstrual Hygiene Facility Finder
 * Core Application Engine
 * 
 * Flow:
 * Location (Where am I?) -> Nearby Facilities -> What do you need? (In-Map Filter) -> Filter Nearby Facilities
 */

(function () {
  'use strict';

  // --- APPLICATION STATE ---
  const state = {
    // Current user / search location
    userLocation: null, // { lat: number, lng: number, name: string, isActualGps: boolean }
    activeSearchCenter: null, // { lat: number, lng: number, name: string }
    selectedRadiusKm: 2, // 1, 2, 5, 10, 20 (default 2 km)
    
    // In-Map Requirements Filter (AND logic)
    neededFacilities: {
      pads: false,
      changing: false,
      water: false,
      disposal: false,
      handwash: false
    },

    // AI Need Assistant
    aiQuery: "",
    aiRecommendation: null,
    aiIsThinking: false,

    // Facilities database & UI selection
    allFacilities: [],
    selectedFacilityId: null,
    
    // Mapbox instance & markers
    map: null,
    markers: [],
    userMarker: null,
    destinationMarker: null,
    routeStartMarker: null,
    routeArrowMarkers: [],
    mapboxToken: (function() {
      try {
        const urlP = typeof window !== 'undefined' && window.location ? new URLSearchParams(window.location.search) : null;
        const qTok = urlP ? (urlP.get('mapbox_token') || urlP.get('token')) : null;
        const winTok = typeof VITE_MAPBOX_TOKEN !== 'undefined' ? VITE_MAPBOX_TOKEN : (typeof window !== 'undefined' ? window.VITE_MAPBOX_TOKEN : null);
        const storeTok = typeof localStorage !== 'undefined' ? (localStorage.getItem('VITE_MAPBOX_TOKEN') || localStorage.getItem('mapbox_token')) : null;
        return qTok || winTok || storeTok || 'pk.eyJ1IjoicHJvdG90eXBlLXVzZXIiLCJhIjoiY2x6cndnMWV1MDQ0ZDJrcTYzdXhwdHJrMCJ9.demo_token_fallback';
      } catch (_) {
        return 'pk.eyJ1IjoicHJvdG90eXBlLXVzZXIiLCJhIjoiY2x6cndnMWV1MDQ0ZDJrcTYzdXhwdHJrMCJ9.demo_token_fallback';
      }
    })(),
    mapInitialized: false,
    fallbackStyleLoaded: false,

    // In-App Directions state
    activeRoute: null,
    travelMode: 'driving', // 'driving' or 'walking'
    currentRouteRequestId: 0,
    routeAbortController: null,
    stepsExpanded: true,

    // Contributor profile & verification stats
    stats: {
      placesVerified: 14,
      placesAdded: 3,
      helpfulVotes: 48
    },
    userVerifiedPlaceIds: [],
    userContributions: []
  };

  // Fast offline/known coordinates map for instant search responsiveness
  const KNOWN_LOCATIONS = {
    "khordha": { lat: 20.1825, lng: 85.6186, name: "Khordha" },
    "khurda": { lat: 20.1825, lng: 85.6186, name: "Khordha" },
    "bhubaneswar": { lat: 20.2682, lng: 85.8436, name: "Bhubaneswar" },
    "master canteen": { lat: 20.2698, lng: 85.8420, name: "Master Canteen, Bhubaneswar" },
    "patia": { lat: 20.3541, lng: 85.8194, name: "Patia, Bhubaneswar" },
    "khandagiri": { lat: 20.2608, lng: 85.7766, name: "Khandagiri, Bhubaneswar" },
    "jatni": { lat: 20.1602, lng: 85.7078, name: "Jatni, Khordha" },
    "cuttack": { lat: 20.4625, lng: 85.8830, name: "Cuttack" },
    "puri": { lat: 19.8135, lng: 85.8312, name: "Puri" },
    "patna": { lat: 25.5941, lng: 85.1376, name: "Patna" },
    "rourkela": { lat: 22.2604, lng: 84.8536, name: "Rourkela" },
    "berhampur": { lat: 19.3150, lng: 84.7941, name: "Berhampur" },
    "sambalpur": { lat: 21.4669, lng: 83.9812, name: "Sambalpur" },
    "bangalore": { lat: 12.9716, lng: 77.5946, name: "Bangalore" },
    "bengaluru": { lat: 12.9716, lng: 77.5946, name: "Bangalore" },
    "delhi": { lat: 28.6139, lng: 77.2090, name: "New Delhi" },
    "new delhi": { lat: 28.6139, lng: 77.2090, name: "New Delhi" },
    "mumbai": { lat: 19.0760, lng: 72.8777, name: "Mumbai" },
    "kolkata": { lat: 22.5726, lng: 88.3639, name: "Kolkata" },
    "hyderabad": { lat: 17.3850, lng: 78.4867, name: "Hyderabad" },
    "chennai": { lat: 13.0827, lng: 80.2707, name: "Chennai" },
    "isolated ocean point": { lat: 10.0, lng: 70.0, name: "Isolated Ocean Point" },
    "zero island": { lat: 0.0, lng: 0.0, name: "Zero Island" }
  };

  // --- HAVERSINE DISTANCE CALCULATION ---
  function calculateHaversineDistance(lat1, lon1, lat2, lon2) {
    const R = 6371e3; // Earth radius in meters
    const phi1 = (lat1 * Math.PI) / 180;
    const phi2 = (lat2 * Math.PI) / 180;
    const deltaPhi = ((lat2 - lat1) * Math.PI) / 180;
    const deltaLambda = ((lon2 - lon1) * Math.PI) / 180;

    const a =
      Math.sin(deltaPhi / 2) * Math.sin(deltaPhi / 2) +
      Math.cos(phi1) * Math.cos(phi2) * Math.sin(deltaLambda / 2) * Math.sin(deltaLambda / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

    return R * c; // in meters
  }

  function formatDistance(meters) {
    if (meters < 1000) {
      return `${Math.round(meters)} m away`;
    }
    return `${(meters / 1000).toFixed(1)} km away`;
  }

  // --- INITIALIZATION ---
  function init() {
    loadStoredData();
    setupInitialLocation();
    setupEventListeners();

    if (window.lucide) {
      lucide.createIcons();
    }
  }

  function loadStoredData() {
    try {
      const stored = localStorage.getItem('flowfind_custom_places');
      const baseFacilities = window.INITIAL_ALL_FACILITIES || [
        ...(window.BHUBANESWAR_FACILITIES || []),
        ...(window.KHORDHA_FACILITIES || [])
      ];

      if (stored) {
        const parsed = JSON.parse(stored);
        const merged = [...parsed];
        baseFacilities.forEach(bf => {
          if (!merged.some(m => m.id === bf.id)) {
            merged.push(bf);
          }
        });
        state.allFacilities = merged;
      } else {
        state.allFacilities = [...baseFacilities];
      }

      const storedStats = localStorage.getItem('flowfind_stats');
      if (storedStats) {
        state.stats = JSON.parse(storedStats);
      }

      const storedVerifications = localStorage.getItem('flowfind_verified_places');
      if (storedVerifications) {
        state.userVerifiedPlaceIds = JSON.parse(storedVerifications);
      } else {
        state.userVerifiedPlaceIds = [];
      }
    } catch (e) {
      console.warn("Could not load stored data, defaulting to base dataset", e);
      state.allFacilities = window.INITIAL_ALL_FACILITIES || [
        ...(window.BHUBANESWAR_FACILITIES || []),
        ...(window.KHORDHA_FACILITIES || [])
      ];
      state.userVerifiedPlaceIds = [];
    }
  }

  function saveStoredData() {
    try {
      localStorage.setItem('flowfind_custom_places', JSON.stringify(state.allFacilities));
      localStorage.setItem('flowfind_stats', JSON.stringify(state.stats));
      localStorage.setItem('flowfind_verified_places', JSON.stringify(state.userVerifiedPlaceIds));
    } catch (e) {
      console.warn("Storage error", e);
    }
  }

  // Ensure facilities exist for ANY location (Khordha, Bhubaneswar, or dynamically seeded)
  function ensureFacilitiesForLocation(lat, lng, cityName) {
    if (typeof lat !== 'number' || typeof lng !== 'number') return;

    // 1. If near Khordha (within 35 km of 20.18, 85.62), ensure Khordha facilities are present
    const distToKhordha = calculateHaversineDistance(lat, lng, 20.1825, 85.6186);
    if (distToKhordha <= 35000 && window.KHORDHA_FACILITIES) {
      window.KHORDHA_FACILITIES.forEach(kf => {
        if (!state.allFacilities.some(existing => existing.id === kf.id)) {
          state.allFacilities.push(kf);
        }
      });
    }

    // 2. If near Bhubaneswar, ensure Bhubaneswar facilities are present
    const distToBbsr = calculateHaversineDistance(lat, lng, 20.2961, 85.8245);
    if (distToBbsr <= 35000 && window.BHUBANESWAR_FACILITIES) {
      window.BHUBANESWAR_FACILITIES.forEach(bf => {
        if (!state.allFacilities.some(existing => existing.id === bf.id)) {
          state.allFacilities.push(bf);
        }
      });
    }

    // 3. Check how many facilities exist within 15 km of target coordinates
    const countWithin15km = state.allFacilities.filter(f => {
      return calculateHaversineDistance(lat, lng, f.latitude, f.longitude) <= 15000;
    }).length;

    // 4. If fewer than 4 facilities within 15 km (e.g. Cuttack, Puri, Jatni, Bangalore, Mumbai, etc.)
    if (countWithin15km < 4 && window.seedFacilitiesForCoordinates) {
      const dynamicPoints = window.seedFacilitiesForCoordinates(lat, lng, cityName);
      dynamicPoints.forEach(dp => {
        if (!state.allFacilities.some(existing => existing.id === dp.id)) {
          state.allFacilities.push(dp);
        }
      });
    }

    updateFacilitiesDistances();
  }

  // --- GEOLOCATION API: WHERE AM I? ---
  function setupInitialLocation() {
    // Default fallback to Bhubaneswar Central
    const defaultCenter = {
      lat: 20.2682,
      lng: 85.8436,
      name: "Bhubaneswar",
      isActualGps: false
    };

    state.userLocation = defaultCenter;
    state.activeSearchCenter = defaultCenter;
    ensureFacilitiesForLocation(defaultCenter.lat, defaultCenter.lng, defaultCenter.name);
  }

  function requestUserLocation() {
    if (!navigator.geolocation) {
      showLocationErrorModal("Geolocation is not supported by your browser. Please search your area manually.");
      return;
    }

    showToast("📍 Requesting your GPS coordinates...", "info");

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        
        // Reverse geocode to find user's city name
        reverseGeocode(lat, lng).then(cityName => {
          state.userLocation = {
            lat: lat,
            lng: lng,
            name: cityName,
            isActualGps: true
          };
          state.activeSearchCenter = { ...state.userLocation };

          // Automatically ensure multiple facilities exist for user's actual location
          ensureFacilitiesForLocation(lat, lng, cityName);
          updateLocationBanner(cityName);
          
          clearDirectionsRoute();
          
          if (state.map) {
            updateUserMarker();
            renderMapMarkers();
            syncMapViewportWithRadius();
          } else {
            initMapboxMap();
          }

          renderFacilityCards();
          showToast(`✓ Located in ${cityName}! Showing nearby facilities.`, "success");
        });
      },
      (err) => {
        console.warn("Geolocation error", err);
        if (err.code === err.PERMISSION_DENIED) {
          showLocationErrorModal("Location access is off. Allow location access to find menstrual-hygiene facilities near you.");
        } else {
          showLocationErrorModal("We couldn't detect your location. Search your area instead.");
        }
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
    );
  }

  async function reverseGeocode(lat, lng) {
    try {
      const signal = typeof AbortSignal !== 'undefined' && AbortSignal.timeout ? AbortSignal.timeout(3500) : null;
      const resp = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}`, {
        headers: { 'Accept': 'application/json' },
        signal: signal || undefined
      });
      if (resp.ok) {
        const data = await resp.json();
        const city = data.address?.city || data.address?.town || data.address?.county || data.address?.state_district || data.address?.suburb || "Your Area";
        return city;
      }
    } catch (e) {
      console.warn("Reverse geocode failed", e);
    }
    return "Detected Location";
  }

  function updateLocationBanner(cityName) {
    const locText = document.getElementById('detected-location-text');
    const headerTitle = document.getElementById('search-area-label');
    if (locText) {
      locText.innerHTML = `Your location detected: <strong class="text-[#0F1F38]">${cityName}</strong>`;
    }
    if (headerTitle) {
      headerTitle.textContent = `Showing facilities near ${cityName}`;
    }
  }

  function updateFacilitiesDistances() {
    const center = state.activeSearchCenter || state.userLocation;
    if (!center) return;

    state.allFacilities.forEach(f => {
      f.distanceMeters = calculateHaversineDistance(center.lat, center.lng, f.latitude, f.longitude);
      f.distanceFormatted = formatDistance(f.distanceMeters);
      
      // Compute open now status based on hours
      if (f.open_24_hours) {
        f.isOpenNow = true;
      } else if (f.opening_time && f.closing_time) {
        const now = new Date();
        const currentMins = now.getHours() * 60 + now.getMinutes();
        const [oH, oM] = f.opening_time.split(':').map(Number);
        const [cH, cM] = f.closing_time.split(':').map(Number);
        const openMins = oH * 60 + oM;
        const closeMins = cH * 60 + cM;
        f.isOpenNow = currentMins >= openMins && currentMins <= closeMins;
      } else {
        f.isOpenNow = true;
      }
    });

    // Sort by distance
    state.allFacilities.sort((a, b) => a.distanceMeters - b.distanceMeters);
  }

  // --- SMART MATCHING & FILTERING ---
  function getFilteredFacilities() {
    const radiusMeters = state.selectedRadiusKm * 1000;
    const needs = state.neededFacilities;
    const activeNeedsKeys = Object.keys(needs).filter(k => needs[k]);
    const q = (state.aiQuery || "").toLowerCase();

    // 1. Filter by radius first
    const withinRadius = state.allFacilities.filter(f => f.distanceMeters <= radiusMeters);

    // 2. If no requirement selected and no text query, return all within radius
    if (activeNeedsKeys.length === 0 && !q) {
      return {
        hasRequirements: false,
        exactMatches: withinRadius,
        alternatives: [],
        missingNotes: []
      };
    }

    // 3. Strict AND filtering across selected requirements
    let exactMatches = withinRadius.filter(f => {
      const fac = f.facilities;
      if (needs.pads && !fac.pads_available) return false;
      if (needs.changing && !fac.changing_space) return false;
      if (needs.water && !fac.water_available) return false;
      if (needs.disposal && !fac.disposal_available) return false;
      if (needs.handwash && !fac.handwash_available) return false;

      // Text query specific hints (e.g. "free", "pharmacy", "hospital")
      if (q.includes("free") && fac.pads_free !== "Free") return false;
      if (q.includes("pharmacy") && !f.category.toLowerCase().includes("pharmacy") && !f.name.toLowerCase().includes("pharmacy")) return false;
      if (q.includes("hospital") && !f.category.toLowerCase().includes("hospital") && !f.name.toLowerCase().includes("hospital")) return false;

      // General query terms check (for custom keywords or unmatched requirements)
      if (q) {
        const stopwords = new Set(['i', 'need', 'want', 'where', 'can', 'find', 'a', 'the', 'with', 'for', 'in', 'at', 'to', 'and', 'or', 'is', 'are', 'my', 'please', 'emergency', 'urgent', 'help', 'clean', 'room', 'stall', 'place', 'facility', 'point', 'pads', 'pad', 'changing', 'water', 'disposal', 'handwash', 'soap', 'free', 'requirement']);
        const queryWords = q.split(/\s+/).filter(w => w.length > 2 && !stopwords.has(w));
        if (queryWords.length > 0) {
          const searchableText = `${f.name} ${f.category} ${f.address} ${fac.pads_notes || ''} ${fac.changing_notes || ''} ${fac.water_notes || ''} ${fac.disposal_notes || ''} ${fac.handwash_notes || ''}`.toLowerCase();
          const matchesAnyWord = queryWords.some(w => searchableText.includes(w));
          if (!matchesAnyWord) return false;
        }
      }

      return true;
    });

    // 4. If no exact match exists, find closest alternatives and identify missing amenities!
    let alternatives = [];
    let missingNotes = [];

    if (exactMatches.length === 0 && withinRadius.length > 0) {
      // Find facilities matching the MOST criteria
      alternatives = withinRadius.map(f => {
        let matchScore = 0;
        let missing = [];
        const fac = f.facilities;

        if (needs.pads) { if (fac.pads_available) matchScore++; else missing.push("pads"); }
        if (needs.changing) { if (fac.changing_space) matchScore++; else missing.push("private changing space"); }
        if (needs.water) { if (fac.water_available) matchScore++; else missing.push("running water"); }
        if (needs.disposal) { if (fac.disposal_available) matchScore++; else missing.push("sanitary disposal"); }
        if (needs.handwash) { if (fac.handwash_available) matchScore++; else missing.push("handwashing soap"); }

        return { facility: f, matchScore, missing };
      })
      .filter(item => item.matchScore > 0)
      .sort((a, b) => b.matchScore - a.matchScore || a.facility.distanceMeters - b.facility.distanceMeters);

      if (alternatives.length > 0) {
        const top = alternatives[0];
        missingNotes.push(`${alternatives.length} places match partially, but lack confirmed ${top.missing.join(" or ")}.`);
      }
    }

    return {
      hasRequirements: true,
      exactMatches: exactMatches,
      alternatives: alternatives.slice(0, 4).map(a => ({ ...a.facility, missingList: a.missing })),
      missingNotes: missingNotes
    };
  }

  // --- AI NEED ASSISTANT ENGINE (RULE-BASED NLP & TRIAGE) ---
  function syncNeedButtonsUI() {
    document.querySelectorAll('.need-chip-btn').forEach(btn => {
      const need = btn.getAttribute('data-need');
      btn.classList.toggle('selected', Boolean(state.neededFacilities[need]));
    });
  }

  function processAiNeedQuery(rawQuery) {
    const q = (rawQuery || "").trim().toLowerCase();
    state.aiQuery = rawQuery || "";

    const inputEl = document.getElementById('ai-assistant-input');
    const clearInputBtn = document.getElementById('ai-assistant-clear-input-btn');
    if (inputEl && inputEl.value !== rawQuery) {
      inputEl.value = rawQuery;
    }
    if (clearInputBtn) {
      clearInputBtn.classList.toggle('hidden', !q);
    }

    if (!q) {
      // If query cleared, update AI based on active category chips
      const activeNeeds = Object.keys(state.neededFacilities).filter(k => state.neededFacilities[k]);
      if (activeNeeds.length > 0) {
        generateAiRecommendation("", false);
      } else {
        state.aiRecommendation = null;
      }
      renderFacilityCards();
      renderMapMarkers();
      return;
    }

    // Natural Language Tokenizer & Intent Extraction
    const padKeywords = ['pad', 'pads', 'napkin', 'napkins', 'tampon', 'tampons', 'cloth', 'sanitary', 'period', 'bleed', 'blood', 'stain', 'whisper', 'stayfree'];
    const changingKeywords = ['change', 'changing', 'dress', 'clothes', 'pant', 'pants', 'stall', 'cubicle', 'private', 'room', 'mirror', 'lock', 'door', 'privacy'];
    const waterKeywords = ['water', 'tap', 'spray', 'jet', 'wash', 'flush', 'clean', 'bidet', 'faucet', 'running water'];
    const disposalKeywords = ['dispose', 'disposal', 'dustbin', 'bin', 'trash', 'waste', 'throw', 'pedal', 'incinerator'];
    const handwashKeywords = ['soap', 'handwash', 'hand wash', 'sink', 'basin', 'hygiene', 'wash hands', 'sanitizer'];
    const freeKeywords = ['free', 'without cost', 'no money', 'gratis', 'complimentary'];

    const wantsPads = padKeywords.some(kw => q.includes(kw));
    const wantsChanging = changingKeywords.some(kw => q.includes(kw));
    const wantsWater = waterKeywords.some(kw => q.includes(kw));
    const wantsDisposal = disposalKeywords.some(kw => q.includes(kw));
    const wantsHandwash = handwashKeywords.some(kw => q.includes(kw));
    const wantsFree = freeKeywords.some(kw => q.includes(kw));

    let matchedAny = false;
    if (wantsPads) { state.neededFacilities.pads = true; matchedAny = true; }
    if (wantsChanging) { state.neededFacilities.changing = true; matchedAny = true; }
    if (wantsWater) { state.neededFacilities.water = true; matchedAny = true; }
    if (wantsDisposal) { state.neededFacilities.disposal = true; matchedAny = true; }
    if (wantsHandwash) { state.neededFacilities.handwash = true; matchedAny = true; }

    // If query mentioned urgency or help without specific amenity, prioritize emergency pads & changing
    if (!matchedAny && (q.includes('emergency') || q.includes('urgent') || q.includes('help') || q.includes('need'))) {
      state.neededFacilities.pads = true;
      state.neededFacilities.changing = true;
    }

    syncNeedButtonsUI();
    generateAiRecommendation(q, wantsFree);

    renderFacilityCards();
    renderMapMarkers();

    showToast(`✨ AI Assistant processed: "${rawQuery}"`, "info");
  }

  function generateAiRecommendation(queryText, wantsFree) {
    const { exactMatches, alternatives } = getFilteredFacilities();
    const activeNeeds = Object.keys(state.neededFacilities).filter(k => state.neededFacilities[k]);

    const candidateList = exactMatches.length > 0 ? exactMatches : (alternatives.length > 0 ? alternatives : state.allFacilities.slice(0, 3));
    if (candidateList.length === 0) {
      state.aiRecommendation = {
        title: "No facilities found within this radius",
        badge: "Expand Search",
        summary: `No facilities found within ${state.selectedRadiusKm} km matching your request. Tap <strong>Expand radius to 5 km</strong> or search a nearby area.`,
        topFacilityId: null
      };
      return;
    }

    // Pick top recommendation: prioritize free pads if requested, verified facilities, open now, and proximity
    let best = candidateList[0];
    if (wantsFree) {
      const freeMatch = candidateList.find(f => f.facilities?.pads_free === 'Free');
      if (freeMatch) best = freeMatch;
    } else {
      const verifiedOpen = candidateList.find(f => f.verification_status === 'verified' && f.isOpenNow);
      if (verifiedOpen) best = verifiedOpen;
    }

    const needNames = activeNeeds.map(n => {
      if (n === 'pads') return wantsFree ? 'Free Menstrual Pads' : 'Sanitary Pads';
      if (n === 'changing') return 'Private Changing Space';
      if (n === 'water') return 'Running Water';
      if (n === 'disposal') return 'Sanitary Disposal';
      if (n === 'handwash') return 'Handwashing Soap';
      return n;
    });

    const needsLabel = needNames.length > 0 ? needNames.join(' + ') : (queryText || 'Menstrual Hygiene Facilities');

    let responseText = "";
    if (exactMatches.length > 0) {
      responseText = `Based on your request for <strong>${needsLabel}</strong>, found <strong>${exactMatches.length} matching places</strong> within ${state.selectedRadiusKm} km. ` +
        `Top recommendation: <strong>${best.name}</strong> (${best.distanceFormatted}, ${best.isOpenNow ? '🟢 Open now' : 'Closed'}). ` +
        `${best.facilities?.pads_notes || ''} ${best.facilities?.changing_notes || ''}`;
    } else if (alternatives.length > 0) {
      responseText = `No single place in ${state.selectedRadiusKm} km has all selected amenities simultaneously. ` +
        `Closest smart alternative: <strong>${best.name}</strong> (${best.distanceFormatted}) — provides ${best.facilities?.pads_available ? 'pads' : ''} ${best.facilities?.changing_space ? 'changing room' : ''} ${best.facilities?.water_available ? 'running water' : ''}. ` +
        `Expand search radius to 5 km or check pharmacies nearby.`;
    } else {
      responseText = `Showing nearest menstrual hygiene facilities near your location.`;
    }

    state.aiRecommendation = {
      title: "AI Need Assistant Recommendation",
      badge: "Top Recommendation",
      summary: responseText,
      topFacilityId: best.id
    };
  }

  const OPENSTREETMAP_STYLE = {
    version: 8,
    sources: {
      'osm-tiles': {
        type: 'raster',
        tiles: [
          'https://tile.openstreetmap.org/{z}/{x}/{y}.png'
        ],
        tileSize: 256,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors',
        maxzoom: 19
      }
    },
    layers: [{
      id: 'osm-tiles-layer',
      type: 'raster',
      source: 'osm-tiles',
      minzoom: 0,
      maxzoom: 19
    }]
  };

  const RESILIENT_MAP_STYLE = OPENSTREETMAP_STYLE;

  // --- MAPLIBRE GL JS / OPENSTREETMAP INITIALIZATION ---
  function initMapboxMap() {
    const mapContainer = document.getElementById('mapbox-map');
    if (!mapContainer || state.map) return;

    const center = state.activeSearchCenter || state.userLocation || { lat: 20.2682, lng: 85.8436 };

    try {
      if (typeof mapboxgl === 'undefined') {
        throw new Error("MapLibre GL library not loaded yet");
      }

      // Initialize map directly with public OpenStreetMap raster tiles (Zero Token Required)
      state.map = new mapboxgl.Map({
        container: 'mapbox-map',
        style: OPENSTREETMAP_STYLE,
        center: [center.lng, center.lat],
        zoom: 14.2
      });

      // Add Mapbox/MapLibre navigation controls (zoom in/out, compass) to top-right
      try {
        state.map.addControl(new mapboxgl.NavigationControl({ showCompass: true }), 'top-right');
      } catch (e) {
        // Safe fallback in test environments
      }

      // Handle Mapbox / MapLibre events gracefully
      state.map.on('error', (e) => {
        const errObj = e && (e.error || e);
        const errMsg = String((errObj && (errObj.message || errObj.toString())) || '');
        console.warn("Map event error:", errMsg);
      });

      state.map.on('load', () => {
        state.mapInitialized = true;
        if (state.map) state.map.resize();
        updateUserMarker();
        renderMapMarkers();
      });

      state.map.once('idle', () => {
        if (state.map) state.map.resize();
      });

      state.map.on('style.load', () => {
        updateUserMarker();
        renderMapMarkers();
        // If an active route was requested, re-attach layers on style load
        if (state.activeRoute) {
          renderRouteOnMap(
            state.activeRoute.geometry,
            state.activeRoute.startCoords,
            state.activeRoute.destCoords,
            state.activeRoute.requestId
          );
        }
      });

      // Scheduled container size synchronizations to handle DOM/CSS reflows
      setTimeout(() => { if (state.map) state.map.resize(); }, 150);
      setTimeout(() => { if (state.map) state.map.resize(); }, 600);

      if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
        window.addEventListener('resize', () => {
          if (state.map) state.map.resize();
        });
      }

    } catch (err) {
      console.warn("Mapbox GL init error, using resilient fallback", err);
    }
  }

  function updateUserMarker() {
    if (!state.map) return;
    const center = state.userLocation;
    if (!center) return;

    if (state.userMarker) {
      state.userMarker.remove();
    }

    const el = document.createElement('div');
    el.className = 'mapbox-user-marker';
    el.innerHTML = '<div class="mapbox-user-pulse"></div><div class="mapbox-user-dot"></div>';

    state.userMarker = new mapboxgl.Marker({ element: el })
      .setLngLat([center.lng, center.lat])
      .setPopup(
        new mapboxgl.Popup({ offset: 15 }).setHTML(`
          <div class="p-2 text-xs font-semibold text-slate-800">
            📍 You are here
            <p class="font-normal text-slate-500 text-[11px]">${center.name}</p>
          </div>
        `)
      )
      .addTo(state.map);
  }

  function renderMapMarkers() {
    if (!state.map) return;

    // Clear old markers
    state.markers.forEach(m => m.remove());
    state.markers = [];

    const { exactMatches, alternatives, hasRequirements } = getFilteredFacilities();
    const facilitiesToShow = (hasRequirements && exactMatches.length === 0) ? alternatives : exactMatches;

    // Strict Haversine radius filter: NEVER render a marker if distance exceeds selected radius
    const maxRadiusMeters = state.selectedRadiusKm * 1000;
    const strictlyWithinRadius = facilitiesToShow.filter(f => f.distanceMeters <= maxRadiusMeters);

    strictlyWithinRadius.forEach(f => {
      const fac = f.facilities;
      
      // Determine primary pin color based on main facility
      let pinColorClass = 'pin-default';
      let iconEmoji = '🚻';

      const isGovPod = f.is_gov_pod || (
        (f.name && (f.name.toLowerCase().includes('pod') || 
                    f.name.toLowerCase().includes('government') ||
                    f.name.toLowerCase().includes('municipal') ||
                    f.name.toLowerCase().includes('dhh') ||
                    f.name.toLowerCase().includes('chc') ||
                    f.name.toLowerCase().includes('hospital') ||
                    f.name.toLowerCase().includes('railway') ||
                    f.name.toLowerCase().includes('health post') ||
                    f.name.toLowerCase().includes('maternal') ||
                    f.name.toLowerCase().includes('comfort station') ||
                    f.name.toLowerCase().includes('civic'))) ||
        (f.category && (f.category.toLowerCase().includes('pod') || 
                        f.category.toLowerCase().includes('gov') || 
                        f.category.toLowerCase().includes('civic') || 
                        f.category.toLowerCase().includes('hospital') || 
                        f.category.toLowerCase().includes('transit')))
      ) && fac.pads_available && fac.changing_space;

      if (isGovPod) {
        pinColorClass = 'pin-gov-pod'; // Navy with Rose Gold / Pink border
        iconEmoji = '🏛️';
      } else if (fac.pads_available) {
        pinColorClass = 'pin-pad'; // Pink
        iconEmoji = '🩸';
      } else if (fac.changing_space) {
        pinColorClass = 'pin-changing'; // Purple
        iconEmoji = '🚻';
      } else if (fac.water_available) {
        pinColorClass = 'pin-water'; // Sky blue
        iconEmoji = '💧';
      } else if (fac.disposal_available) {
        pinColorClass = 'pin-disposal'; // Green
        iconEmoji = '🗑️';
      }

      const isVerified = f.verification_status === 'verified';
      const isSelected = state.selectedFacilityId === f.id;

      // Create Custom HTML Pin
      const el = document.createElement('div');
      el.className = 'mapbox-facility-pin';
      el.innerHTML = `
        <div class="facility-pin-bubble ${pinColorClass} ${isSelected ? 'scale-125' : ''}">
          <div class="pin-icon-content">${iconEmoji}</div>
          <div class="${isVerified ? 'pin-verify-badge' : 'pin-unverified-badge'}" 
               title="${isVerified ? 'Community Verified' : 'Demo Data · Unverified'}"></div>
        </div>
      `;

      // Popup Content
      const popupHtml = `
        <div class="p-3 bg-white min-w-[220px]">
          <div class="flex items-center justify-between gap-1 mb-1">
            <span class="text-[10px] font-bold text-[#C94C7A] bg-pink-50 px-2 py-0.5 rounded-full">
              ${f.distanceFormatted}
            </span>
            <span class="text-[10px] font-semibold ${f.isOpenNow ? 'text-emerald-700 bg-emerald-50' : 'text-slate-500 bg-slate-100'} px-2 py-0.5 rounded-full">
              ${f.isOpenNow ? 'Open now' : 'Closed'}
            </span>
          </div>

          ${isGovPod ? `<div class="mb-1.5"><span class="text-[10px] bg-[#0F1F38] text-pink-200 font-bold px-2 py-0.5 rounded-full border border-pink-400">🏛️ Gov Hygiene Pod</span></div>` : ''}

          <h4 class="font-bold text-sm text-[#0F1F38] line-clamp-1 mb-1">${f.name}</h4>
          <p class="text-xs text-slate-500 line-clamp-1 mb-2">${f.address}</p>

          <div class="flex flex-wrap gap-1 mb-2.5">
            ${fac.pads_available ? `<span class="text-[10px] bg-pink-50 text-pink-700 font-bold px-1.5 py-0.5 rounded">🩸 Pads (${fac.pads_free})</span>` : ''}
            ${fac.changing_space ? `<span class="text-[10px] bg-purple-50 text-purple-700 font-bold px-1.5 py-0.5 rounded">🚻 Changing</span>` : ''}
            ${fac.water_available ? `<span class="text-[10px] bg-blue-50 text-blue-700 font-bold px-1.5 py-0.5 rounded">💧 Water</span>` : ''}
            ${fac.disposal_available ? `<span class="text-[10px] bg-emerald-50 text-emerald-700 font-bold px-1.5 py-0.5 rounded">🗑️ Disposal</span>` : ''}
          </div>

          <div class="mb-2">
            ${f.data_status === 'demo' && !isVerified ? 
              `<span class="demo-data-badge text-[9px] py-0.5">⚠️ DEMO DATA · Unverified</span>` : 
              `<span class="text-[10px] font-semibold text-emerald-700">✓ Verified ${f.last_verified_at || 'recently'}</span>`
            }
          </div>

          <button onclick="window.FlowFind.openFacilityDetails('${f.id}')" 
            class="w-full py-1.5 bg-[#0F1F38] hover:bg-[#1A3258] text-white rounded-xl text-xs font-bold text-center transition">
            View Details & Directions
          </button>
        </div>
      `;

      const popup = new mapboxgl.Popup({ offset: 25 }).setHTML(popupHtml);

      const marker = new mapboxgl.Marker({ element: el })
        .setLngLat([f.longitude, f.latitude])
        .setPopup(popup)
        .addTo(state.map);

      marker._facilityId = f.id;

      el.addEventListener('click', () => {
        selectFacility(f.id, false);
      });

      state.markers.push(marker);
    });
  }

  // --- RENDER FACILITY CARDS & RESULTS LIST ---
  function renderFacilityCards() {
    const container = document.getElementById('facility-cards-container');
    const countBadge = document.getElementById('search-results-count');
    if (!container) return;

    // Update AI Assistant Recommendation Banner
    const aiBanner = document.getElementById('ai-assistant-banner');
    const aiText = document.getElementById('ai-assistant-summary-text');
    const aiBadge = document.getElementById('ai-match-badge');

    if (aiBanner && aiText) {
      if (state.aiRecommendation && state.aiRecommendation.summary) {
        aiBanner.classList.remove('hidden');
        aiText.innerHTML = state.aiRecommendation.summary;
        if (aiBadge) {
          aiBadge.textContent = state.aiRecommendation.badge || "Top Recommendation";
        }
      } else {
        aiBanner.classList.add('hidden');
      }
    }

    const { hasRequirements, exactMatches, alternatives, missingNotes } = getFilteredFacilities();

    // Update match count badge
    if (countBadge) {
      if (hasRequirements && exactMatches.length > 0) {
        countBadge.textContent = `${exactMatches.length} places match your needs within ${state.selectedRadiusKm} km`;
      } else if (hasRequirements && exactMatches.length === 0) {
        countBadge.textContent = `No exact match within ${state.selectedRadiusKm} km`;
      } else {
        countBadge.textContent = `${exactMatches.length} menstrual-hygiene points found within ${state.selectedRadiusKm} km`;
      }
    }

    // CASE 1: NO EXACT MATCH WITH SELECTED REQUIREMENTS (SMART ALTERNATIVES)
    if (hasRequirements && exactMatches.length === 0) {
      let altHtml = `
        <div class="text-center py-8 px-4 bg-white rounded-2xl border border-dashed border-slate-200 mb-4 animate-fade-in">
          <div class="w-12 h-12 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center mx-auto mb-2.5">
            <i data-lucide="map-pin-off" class="w-6 h-6"></i>
          </div>
          <h3 class="font-bold text-slate-800 text-sm">No facilities found within ${state.selectedRadiusKm} km.</h3>
          <p class="text-xs text-slate-500 mt-1 mb-4 leading-relaxed">Try increasing your search radius to discover more nearby facilities.</p>
          <div class="flex flex-wrap items-center justify-center gap-2">
            <button onclick="window.FlowFind.expandRadius()" 
              class="px-4 py-2 bg-[#0F1F38] text-white rounded-xl text-xs font-bold hover:bg-[#1A3258] transition shadow-sm flex items-center gap-1.5">
              <i data-lucide="maximize-2" class="w-3.5 h-3.5 text-[#F58DB5]"></i>
              <span>Expand Search Radius</span>
            </button>
            <button onclick="window.FlowFind.clearNeedsFilters()" 
              class="px-3.5 py-2 bg-slate-100 text-slate-700 rounded-xl text-xs font-bold hover:bg-slate-200 transition">
              Clear filters
            </button>
          </div>
        </div>
      `;

      if (alternatives.length > 0) {
        altHtml += `
          <div class="p-4 bg-amber-50 rounded-2xl border border-amber-200 mb-3 animate-fade-in">
            <div class="flex items-start gap-2.5">
              <span class="text-xl shrink-0">⚠️</span>
              <div>
                <h4 class="font-extrabold text-sm text-amber-900">Closest alternatives nearby:</h4>
                <p class="text-xs text-amber-800 mt-0.5 leading-relaxed">
                  ${missingNotes[0] || "Found facilities with some of your criteria."}
                </p>
              </div>
            </div>
          </div>
        `;
        altHtml += alternatives.map(f => renderSingleFacilityCard(f, true)).join('');
      }

      container.innerHTML = altHtml;
      if (window.lucide) lucide.createIcons();
      return;
    }

    // CASE 2: REGULAR RESULTS (MATCHES FOUND)
    if (exactMatches.length === 0) {
      container.innerHTML = `
        <div class="text-center py-10 px-4 bg-white rounded-2xl border border-dashed border-slate-200 animate-fade-in">
          <div class="w-12 h-12 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center mx-auto mb-2.5">
            <i data-lucide="map-pin-off" class="w-6 h-6"></i>
          </div>
          <h3 class="font-bold text-slate-800 text-sm">No facilities found within ${state.selectedRadiusKm} km.</h3>
          <p class="text-xs text-slate-500 mt-1 mb-4 leading-relaxed">Try increasing your search radius to discover more nearby facilities.</p>
          <div class="flex flex-wrap items-center justify-center gap-2">
            <button onclick="window.FlowFind.expandRadius()" 
              class="px-4 py-2 bg-[#0F1F38] text-white rounded-xl text-xs font-bold hover:bg-[#1A3258] transition shadow-sm flex items-center gap-1.5">
              <i data-lucide="maximize-2" class="w-3.5 h-3.5 text-[#F58DB5]"></i>
              <span>Expand Search Radius</span>
            </button>
            <button onclick="window.FlowFind.clearNeedsFilters()" 
              class="px-3.5 py-2 bg-slate-100 text-slate-700 rounded-xl text-xs font-bold hover:bg-slate-200 transition">
              Clear filters
            </button>
          </div>
        </div>
      `;
      if (window.lucide) lucide.createIcons();
      return;
    }

    container.innerHTML = exactMatches.map(f => renderSingleFacilityCard(f, false)).join('');
    if (window.lucide) lucide.createIcons();
  }

  function renderSingleFacilityCard(f, isAlternative = false) {
    const fac = f.facilities;
    const isSelected = state.selectedFacilityId === f.id;
    const isVerified = f.verification_status === 'verified';
    const isDemo = f.data_status === 'demo';
    const isTopAiMatch = state.aiRecommendation && state.aiRecommendation.topFacilityId === f.id;

    return `
      <div class="facility-card-item bg-white p-4 rounded-2xl border ${isSelected ? 'active-card' : 'border-slate-200'} cursor-pointer mb-3 relative shadow-sm"
           onclick="window.FlowFind.selectFacility('${f.id}', true)" id="card-${f.id}">
        
        <!-- Header: Distance + Open/Closed + Badges -->
        <div class="flex items-center justify-between gap-2 mb-1.5">
          <div class="flex items-center gap-1.5 flex-wrap">
            <span class="inline-flex items-center gap-1 text-xs font-bold text-[#0F1F38] bg-[#F1F5F9] px-2.5 py-1 rounded-full">
              <i data-lucide="navigation" class="w-3 h-3 text-[#C94C7A]"></i>
              ${f.distanceFormatted}
            </span>
            <span class="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold ${f.isOpenNow ? 'bg-emerald-50 text-emerald-700 border border-emerald-200/50' : 'bg-slate-100 text-slate-600'}">
              ${f.isOpenNow ? '🟢 Open now' : 'Closed'}
            </span>
            ${isTopAiMatch ? `
              <span class="inline-flex items-center gap-1 text-[10px] font-extrabold bg-gradient-to-r from-pink-500 to-rose-600 text-white px-2 py-0.5 rounded-full shadow-sm">
                ✨ Top AI Match
              </span>
            ` : ''}
          </div>

          <!-- Verification Badge -->
          <div>
            ${isVerified ? 
              `<span class="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-800 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200">✓ Verified (${f.verified_users_count || 1})</span>` : 
              `<span class="demo-data-badge text-[10px]">⚠️ Unverified Listing</span>`
            }
          </div>
        </div>

        <!-- Facility Name & Category -->
        <h3 class="font-extrabold text-[#0F1F38] text-base leading-tight mb-0.5">${f.name}</h3>
        <div class="text-[11px] font-semibold text-[#C94C7A] uppercase tracking-wider mb-1">${f.category || 'Hygiene Point'}</div>
        <p class="text-xs text-slate-500 mb-2.5 flex items-center gap-1">
          <i data-lucide="map-pin" class="w-3.5 h-3.5 text-slate-400 shrink-0"></i>
          <span class="truncate">${f.address}</span>
        </p>

        <!-- Missing Warning for Alternatives -->
        ${isAlternative && f.missingList && f.missingList.length > 0 ? `
          <div class="mb-2 px-2.5 py-1 rounded-lg bg-rose-50 border border-rose-100 text-[11px] text-rose-800 font-medium">
            Missing: <strong>${f.missingList.join(", ")}</strong>
          </div>
        ` : ''}

        <!-- Direct Supplies & Space Details Box (Visible directly without clicking View Details) -->
        <div class="bg-slate-50 border border-slate-200/90 rounded-xl p-2.5 mb-2.5 text-xs text-slate-700">
          <div class="flex items-center gap-1.5 font-bold text-[#0F1F38] text-[11px] mb-1.5">
            <span class="text-[#C94C7A]">✨</span>
            <span>Facility Supplies & Room Details:</span>
          </div>
          <div class="space-y-1 text-[11px]">
            <div class="flex items-start gap-1.5">
              <span class="font-bold text-slate-800 shrink-0">🩸 Pads (${fac.pads_free || 'None'}):</span>
              <span class="text-slate-700">${fac.pads_notes || (fac.pads_available ? 'Available' : 'None reported')}</span>
            </div>
            <div class="flex items-start gap-1.5">
              <span class="font-bold text-slate-800 shrink-0">🚻 Changing:</span>
              <span class="text-slate-700">${fac.changing_notes || (fac.changing_space ? 'Lockable space available' : 'No changing space')}</span>
            </div>
            ${fac.water_available ? `
              <div class="flex items-start gap-1.5">
                <span class="font-bold text-slate-800 shrink-0">💧 Water:</span>
                <span class="text-slate-700">${fac.water_notes}</span>
              </div>
            ` : ''}
            ${fac.disposal_available ? `
              <div class="flex items-start gap-1.5">
                <span class="font-bold text-slate-800 shrink-0">🗑️ Disposal:</span>
                <span class="text-slate-700">${fac.disposal_notes}</span>
              </div>
            ` : ''}
          </div>
        </div>

        <!-- Facility Amenity Chips -->
        <div class="flex flex-wrap items-center gap-1.5 mb-3">
          <span class="px-2 py-0.5 rounded-md text-[11px] font-bold ${fac.pads_available ? 'bg-pink-50 text-pink-800 border border-pink-100' : 'bg-slate-100 text-slate-400'}">
            🩸 Pads ${fac.pads_available ? `(${fac.pads_free})` : '✕'}
          </span>
          <span class="px-2 py-0.5 rounded-md text-[11px] font-bold ${fac.changing_space ? 'bg-purple-50 text-purple-800 border border-purple-100' : 'bg-slate-100 text-slate-400'}">
            🚻 Changing ${fac.changing_space ? '✓' : '✕'}
          </span>
          <span class="px-2 py-0.5 rounded-md text-[11px] font-bold ${fac.water_available ? 'bg-blue-50 text-blue-800 border border-blue-100' : 'bg-slate-100 text-slate-400'}">
            💧 Water ${fac.water_available ? '✓' : '✕'}
          </span>
          <span class="px-2 py-0.5 rounded-md text-[11px] font-bold ${fac.disposal_available ? 'bg-emerald-50 text-emerald-800 border border-emerald-100' : 'bg-slate-100 text-slate-400'}">
            🗑️ Disposal ${fac.disposal_available ? '✓' : '✕'}
          </span>
        </div>

        <!-- Action Buttons -->
        <div class="flex items-center justify-between pt-2 border-t border-slate-100 gap-2">
          <button onclick="event.stopPropagation(); window.FlowFind.openFacilityDetails('${f.id}')" 
            class="flex-1 py-1.5 px-3 bg-slate-100 hover:bg-slate-200 text-[#0F1F38] text-xs font-bold rounded-xl transition text-center">
            View Details
          </button>
          
          <button onclick="event.stopPropagation(); window.FlowFind.getDirections('${f.id}')" 
            class="flex-1 py-1.5 px-3 bg-[#0F1F38] hover:bg-[#1A3258] text-white text-xs font-bold rounded-xl transition text-center flex items-center justify-center gap-1.5 shadow-sm">
            <i data-lucide="navigation" class="w-3.5 h-3.5 text-[#F58DB5]"></i>
            Get Directions
          </button>
        </div>

      </div>
    `;
  }

  function selectFacility(facilityId, panMap = true) {
    state.selectedFacilityId = facilityId;
    const facility = state.allFacilities.find(f => f.id === facilityId);
    if (!facility) return;

    if (panMap && state.map) {
      state.map.flyTo({ center: [facility.longitude, facility.latitude], zoom: 15.5 });
      const targetMarker = state.markers.find(m => m._facilityId === facilityId);
      if (targetMarker && targetMarker.getPopup && !targetMarker.getPopup().isOpen()) {
        targetMarker.togglePopup();
      }
    }

    // Highlight card in list
    document.querySelectorAll('.facility-card-item').forEach(c => c.classList.remove('active-card'));
    const targetCard = document.getElementById(`card-${facilityId}`);
    if (targetCard) {
      targetCard.classList.add('active-card');
      targetCard.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }

  // --- FACILITY DETAILS PANEL ---
  function openFacilityDetails(facilityId) {
    const facility = state.allFacilities.find(f => f.id === facilityId);
    if (!facility) return;

    state.selectedFacilityId = facilityId;
    const modal = document.getElementById('facility-details-modal');
    const container = document.getElementById('details-modal-content');
    if (!modal || !container) return;

    const fac = facility.facilities;
    const isVerified = facility.verification_status === 'verified';
    const isDemo = facility.data_status === 'demo';
    const isVerifiedByUser = state.userVerifiedPlaceIds.includes(facility.id);

    container.innerHTML = `
      <!-- Header -->
      <div class="flex items-start justify-between gap-3 pb-4 border-b border-slate-100">
        <div>
          <div class="flex flex-wrap items-center gap-2 mb-1.5">
            <span class="inline-flex items-center gap-1 text-xs font-bold text-[#0F1F38] bg-[#F1F5F9] px-2.5 py-1 rounded-full">
              <i data-lucide="navigation" class="w-3.5 h-3.5 text-[#C94C7A]"></i>
              ${facility.distanceFormatted}
            </span>
            <span class="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold ${facility.isOpenNow ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'}">
              ${facility.isOpenNow ? '🟢 Open now' : 'Closed'}
            </span>
            <span class="text-xs text-slate-500 bg-slate-100 px-2 py-0.5 rounded-full">
              ${facility.category}
            </span>
          </div>

          <h2 class="text-xl sm:text-2xl font-extrabold text-[#0F1F38] tracking-tight mb-1">${facility.name}</h2>
          <p class="text-xs text-slate-500 flex items-center gap-1">
            <i data-lucide="map-pin" class="w-3.5 h-3.5 text-slate-400 shrink-0"></i>
            ${facility.address}
          </p>
        </div>

        <button onclick="window.FlowFind.closeFacilityDetails()" class="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg">
          <i data-lucide="x" class="w-5 h-5"></i>
        </button>
      </div>

      <!-- Demo Data Warning Notice (Essential for Civic Honesty) -->
      ${isDemo && !isVerified ? `
        <div class="my-4 p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-start gap-2.5">
          <span class="text-base shrink-0 mt-0.5">⚠️</span>
          <div>
            <strong class="font-bold block">DEMO DATA — NOT YET COMMUNITY VERIFIED</strong>
            <span>Knowing a place has a toilet does NOT prove it has menstrual pads or safe disposal. Please verify this place if you are on-site!</span>
          </div>
        </div>
      ` : ''}

      <!-- Amenities Matrix Table -->
      <div class="my-5">
        <h3 class="text-sm font-bold text-[#0F1F38] mb-3 flex items-center gap-2">
          <i data-lucide="list-checks" class="w-4 h-4 text-[#C94C7A]"></i>
          Menstrual Hygiene Amenities Breakdown
        </h3>

        <div class="border border-slate-200 rounded-2xl overflow-hidden text-xs">
          <table class="w-full text-left">
            <thead class="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
              <tr>
                <th class="py-2.5 px-3">Facility</th>
                <th class="py-2.5 px-3">Status</th>
                <th class="py-2.5 px-3 hidden sm:table-cell">Notes</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100">
              
              <tr>
                <td class="py-2.5 px-3 font-bold text-slate-800 flex items-center gap-1.5">
                  <span>🩸</span> Pads
                </td>
                <td class="py-2.5 px-3">
                  <span class="px-2 py-0.5 rounded-full text-[11px] font-bold ${fac.pads_available ? 'bg-pink-50 text-pink-700' : 'bg-slate-100 text-slate-500'}">
                    ${fac.pads_available ? `Available (${fac.pads_free})` : 'Not Available'}
                  </span>
                </td>
                <td class="py-2.5 px-3 text-slate-500 hidden sm:table-cell">${fac.pads_notes || '-'}</td>
              </tr>

              <tr>
                <td class="py-2.5 px-3 font-bold text-slate-800 flex items-center gap-1.5">
                  <span>🚻</span> Changing space
                </td>
                <td class="py-2.5 px-3">
                  <span class="px-2 py-0.5 rounded-full text-[11px] font-bold ${fac.changing_space ? 'bg-purple-50 text-purple-700' : 'bg-slate-100 text-slate-500'}">
                    ${fac.changing_space ? 'Available · Private' : 'Not Confirmed'}
                  </span>
                </td>
                <td class="py-2.5 px-3 text-slate-500 hidden sm:table-cell">${fac.changing_notes || '-'}</td>
              </tr>

              <tr>
                <td class="py-2.5 px-3 font-bold text-slate-800 flex items-center gap-1.5">
                  <span>💧</span> Water
                </td>
                <td class="py-2.5 px-3">
                  <span class="px-2 py-0.5 rounded-full text-[11px] font-bold ${fac.water_available ? 'bg-blue-50 text-blue-700' : 'bg-slate-100 text-slate-500'}">
                    ${fac.water_available ? 'Available' : 'No'}
                  </span>
                </td>
                <td class="py-2.5 px-3 text-slate-500 hidden sm:table-cell">${fac.water_notes || '-'}</td>
              </tr>

              <tr>
                <td class="py-2.5 px-3 font-bold text-slate-800 flex items-center gap-1.5">
                  <span>🗑️</span> Disposal bin
                </td>
                <td class="py-2.5 px-3">
                  <span class="px-2 py-0.5 rounded-full text-[11px] font-bold ${fac.disposal_available ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'}">
                    ${fac.disposal_available ? 'Available' : 'No'}
                  </span>
                </td>
                <td class="py-2.5 px-3 text-slate-500 hidden sm:table-cell">${fac.disposal_notes || '-'}</td>
              </tr>

              <tr>
                <td class="py-2.5 px-3 font-bold text-slate-800 flex items-center gap-1.5">
                  <span>🧼</span> Handwash
                </td>
                <td class="py-2.5 px-3">
                  <span class="px-2 py-0.5 rounded-full text-[11px] font-bold ${fac.handwash_available ? 'bg-teal-50 text-teal-700' : 'bg-slate-100 text-slate-500'}">
                    ${fac.handwash_available ? 'Available' : 'No'}
                  </span>
                </td>
                <td class="py-2.5 px-3 text-slate-500 hidden sm:table-cell">${fac.handwash_notes || '-'}</td>
              </tr>

            </tbody>
          </table>
        </div>
      </div>

      <!-- Verification Section -->
      <div class="p-4 rounded-2xl bg-[#F8FAFC] border border-slate-200 mb-6">
        <div class="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div>
            <div class="flex items-center gap-1.5 text-xs font-bold text-[#0F1F38]">
              <i data-lucide="shield-check" class="w-4 h-4 text-emerald-600"></i>
              Last verified: ${facility.last_verified_at || 'Not yet verified'}
            </div>
            <p class="text-[11px] text-slate-500 mt-0.5">
              Verified by <strong class="text-slate-800">${facility.verified_users_count || 0} community members</strong>.
            </p>
          </div>

          ${isVerifiedByUser ? `
            <button class="px-4 py-2 bg-emerald-50 text-emerald-800 border border-emerald-300 rounded-xl text-xs font-bold shadow-sm flex items-center gap-1.5 cursor-default" title="You have already verified this facility" disabled>
              <i data-lucide="check-check" class="w-3.5 h-3.5 text-emerald-600"></i>
              <span>Verified by you</span>
            </button>
          ` : `
            <button onclick="window.FlowFind.verifyPlace('${facility.id}')" 
              class="px-4 py-2 bg-white hover:bg-pink-50 text-[#C94C7A] border border-[#F9A8C7] rounded-xl text-xs font-bold shadow-sm transition flex items-center gap-1.5">
              <i data-lucide="check" class="w-3.5 h-3.5"></i>
              Verify this place
            </button>
          `}
        </div>
      </div>

      <!-- Action Buttons -->
      <div class="flex flex-col sm:flex-row items-center gap-3 pt-2">
        <button onclick="window.FlowFind.getDirections('${facility.id}')" 
          class="w-full sm:flex-1 py-3 bg-[#0F1F38] hover:bg-[#1A3258] text-white rounded-xl text-xs font-bold shadow transition flex items-center justify-center gap-2">
          <i data-lucide="navigation" class="w-4 h-4 text-[#F58DB5]"></i>
          Get Directions
        </button>

        <button onclick="window.FlowFind.openReportModal('${facility.id}')" 
          class="w-full sm:w-auto px-4 py-3 bg-slate-100 hover:bg-rose-50 text-rose-700 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5">
          <i data-lucide="flag" class="w-4 h-4"></i>
          Report incorrect information
        </button>
      </div>
    `;

    modal.classList.remove('hidden');
    if (window.lucide) lucide.createIcons();
  }

  function closeFacilityDetails() {
    const modal = document.getElementById('facility-details-modal');
    if (modal) modal.classList.add('hidden');
  }

  // --- IN-APP MAPBOX DIRECTIONS ENGINE ---
  const ROUTE_SOURCE_ID = 'flowfind-route-source';
  const ROUTE_CASING_LAYER_ID = 'flowfind-route-casing-layer';
  const ROUTE_LINE_LAYER_ID = 'flowfind-route-line-layer';

  function getDirections(facilityId, requestedMode = null) {
    const facility = state.allFacilities.find(f => f.id === facilityId);
    if (!facility) {
      showToast("Facility not found.", "error");
      return;
    }

    // Validate coordinates
    const destLat = parseFloat(facility.latitude);
    const destLng = parseFloat(facility.longitude);
    if (isNaN(destLat) || isNaN(destLng)) {
      showToast("Invalid or missing coordinates for this location.", "error");
      return;
    }

    if (requestedMode) {
      state.travelMode = requestedMode;
    }

    // Close facility details modal so user immediately sees the map
    closeFacilityDetails();

    // Invalidate previous requests and abort any in-flight fetches
    const requestId = ++state.currentRouteRequestId;
    if (state.routeAbortController) {
      try { state.routeAbortController.abort(); } catch (_) {}
    }
    state.routeAbortController = new AbortController();

    // 1. Ask for user's current location using browser Geolocation API
    if (!navigator.geolocation) {
      showToast("Geolocation is not supported by your browser.", "error");
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        // If route request was cancelled or replaced while waiting for GPS, ignore
        if (requestId !== state.currentRouteRequestId) return;

        const userLat = pos.coords.latitude;
        const userLng = pos.coords.longitude;

        // Save current coordinates in state
        state.userLocation = {
          lat: userLat,
          lng: userLng,
          name: state.userLocation?.name || "Your Location",
          isActualGps: true
        };

        // Render distinct user position marker
        updateUserMarker();

        // Calculate and render route directly on FlowFind map
        calculateAndDisplayRoute(userLat, userLng, facility, requestId);
      },
      (err) => {
        // If route request was cancelled while waiting for GPS, ignore
        if (requestId !== state.currentRouteRequestId) return;

        console.warn("Directions geolocation error", err);
        const fallbackLoc = state.userLocation || state.activeSearchCenter;
        if (fallbackLoc) {
          showToast("Using current map location for route navigation", "info");
          calculateAndDisplayRoute(fallbackLoc.lat, fallbackLoc.lng, facility, requestId);
        } else {
          showToast("Location permission is required to calculate directions. Please enable location access and try again.", "error");
        }
      },
      { enableHighAccuracy: true, timeout: 3000, maximumAge: 30000 }
    );
  }

  async function calculateAndDisplayRoute(startLat, startLng, facility, requestId) {
    if (requestId && requestId !== state.currentRouteRequestId) return;

    const destLat = parseFloat(facility.latitude);
    const destLng = parseFloat(facility.longitude);
    const mode = state.travelMode || 'driving';

    let routeData = null;

    // Tier 1: Mapbox Directions API (when valid custom token is provided)
    if (state.mapboxToken && !state.mapboxToken.includes('demo_token_fallback')) {
      try {
        const profile = mode === 'walking' ? 'mapbox/walking' : 'mapbox/driving';
        const mapboxUrl = `https://api.mapbox.com/directions/v5/${profile}/${startLng},${startLat};${destLng},${destLat}?geometries=geojson&overview=full&steps=true&access_token=${state.mapboxToken}`;
        const resp = await fetch(mapboxUrl, {
          signal: state.routeAbortController?.signal
        });
        if (resp.ok) {
          const data = await resp.json();
          if (data.routes && data.routes.length > 0) {
            routeData = data.routes[0];
          }
        }
      } catch (e) {
        if (e.name === 'AbortError') return;
        console.warn("Mapbox directions fetch error", e);
      }
    }

    if (requestId && requestId !== state.currentRouteRequestId) return;

    // Tier 2: Resilient primary OpenStreetMap / OSRM routing engine
    if (!routeData) {
      try {
        const osrmProfile = mode === 'walking' ? 'foot' : 'driving';
        const mirrorProfile = osrmProfile === 'foot' ? 'foot' : 'car';
        const osmUrl = `https://routing.openstreetmap.de/routed-${mirrorProfile}/route/v1/${osrmProfile}/${startLng},${startLat};${destLng},${destLat}?overview=full&geometries=geojson&steps=true`;
        const resp2 = await fetch(osmUrl, {
          signal: state.routeAbortController?.signal
        });
        if (resp2.ok) {
          const data2 = await resp2.json();
          if (data2.routes && data2.routes.length > 0) {
            routeData = data2.routes[0];
          }
        }
      } catch (e2) {
        if (e2.name === 'AbortError') return;
        console.warn("Primary OSM routing error", e2);
      }
    }

    if (requestId && requestId !== state.currentRouteRequestId) return;

    // Tier 3: Secondary public OSRM fallback
    if (!routeData) {
      try {
        const osrmProfile = mode === 'walking' ? 'foot' : 'driving';
        const osrmUrl = `https://router.project-osrm.org/route/v1/${osrmProfile}/${startLng},${startLat};${destLng},${destLat}?overview=full&geometries=geojson&steps=true`;
        const resp3 = await fetch(osrmUrl, {
          signal: state.routeAbortController?.signal
        });
        if (resp3.ok) {
          const data3 = await resp3.json();
          if (data3.routes && data3.routes.length > 0) {
            routeData = data3.routes[0];
          }
        }
      } catch (e3) {
        if (e3.name === 'AbortError') return;
        console.warn("OSRM directions error", e3);
      }
    }

    if (requestId && requestId !== state.currentRouteRequestId) return;

    // If all routing endpoints failed:
    if (!routeData || !routeData.geometry) {
      showToast("Unable to calculate road route right now. Please try again.", "error");
      return;
    }

    const steps = (routeData.legs && routeData.legs[0] && routeData.legs[0].steps) || [];

    state.activeRoute = {
      requestId: requestId,
      facilityId: facility.id,
      facilityName: facility.name,
      facilityAddress: facility.address,
      startName: state.userLocation?.name || "Your Location",
      startCoords: [startLng, startLat],
      destCoords: [destLng, destLat],
      distanceMeters: routeData.distance,
      durationSecs: routeData.duration,
      travelMode: mode,
      geometry: routeData.geometry,
      steps: steps
    };

    // Render directly on Mapbox map
    renderRouteOnMap(routeData.geometry, [startLng, startLat], [destLng, destLat], requestId);

    // Show Route Information Panel with turn-by-turn directions
    renderRouteInfoPanel();
  }

  function computeBearing(lng1, lat1, lng2, lat2) {
    const rad = Math.PI / 180;
    const dLng = (lng2 - lng1) * rad;
    const lat1R = lat1 * rad;
    const lat2R = lat2 * rad;
    const y = Math.sin(dLng) * Math.cos(lat2R);
    const x = Math.cos(lat1R) * Math.sin(lat2R) - Math.sin(lat1R) * Math.cos(lat2R) * Math.cos(dLng);
    return (Math.atan2(y, x) * 180 / Math.PI + 360) % 360;
  }

  function renderDirectionalArrows(coordinates) {
    if (!state.map || !coordinates || coordinates.length < 2) return;
    
    // Clear any previous arrow markers
    if (state.routeArrowMarkers && state.routeArrowMarkers.length > 0) {
      state.routeArrowMarkers.forEach(m => m.remove());
    }
    state.routeArrowMarkers = [];

    // Calculate total route distance
    let totalLineDistance = 0;
    for (let i = 0; i < coordinates.length - 1; i++) {
      const p1 = coordinates[i];
      const p2 = coordinates[i + 1];
      totalLineDistance += calculateHaversineDistance(p1[1], p1[0], p2[1], p2[0]);
    }

    // Target between 4 and 9 arrows along the route
    const targetSpacing = Math.max(70, Math.min(250, totalLineDistance / 6));
    let accumulatedDist = 0;

    for (let i = 0; i < coordinates.length - 1; i++) {
      const p1 = coordinates[i];
      const p2 = coordinates[i + 1];
      const segDist = calculateHaversineDistance(p1[1], p1[0], p2[1], p2[0]);
      accumulatedDist += segDist;

      if (accumulatedDist >= targetSpacing && i < coordinates.length - 1) {
        accumulatedDist = 0;
        const bearing = computeBearing(p1[0], p1[1], p2[0], p2[1]);
        const midLng = (p1[0] + p2[0]) / 2;
        const midLat = (p1[1] + p2[1]) / 2;

        const el = document.createElement('div');
        el.className = 'route-arrow-marker';
        el.innerHTML = `
          <div class="route-arrow-bubble" style="transform: rotate(${Math.round(bearing)}deg)">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none">
              <path d="M5 12h14M12 5l7 7-7 7" stroke="#FFFFFF" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>
          </div>
        `;

        const marker = new mapboxgl.Marker({ element: el, anchor: 'center' })
          .setLngLat([midLng, midLat])
          .addTo(state.map);

        state.routeArrowMarkers.push(marker);
      }
    }
  }

  function updateRouteStartMarker(startCoords, startName) {
    if (!state.map) return;
    if (state.routeStartMarker) {
      state.routeStartMarker.remove();
      state.routeStartMarker = null;
    }
    if (!startCoords) return;

    const el = document.createElement('div');
    el.className = 'mapbox-start-marker';
    el.innerHTML = `
      <div class="start-pin-bubble" title="Start: ${startName || 'Your Location'}">
        <div class="start-pin-core"></div>
        <div class="start-pin-pulse"></div>
      </div>
    `;

    state.routeStartMarker = new mapboxgl.Marker({ element: el, anchor: 'center' })
      .setLngLat(startCoords)
      .setPopup(
        new mapboxgl.Popup({ offset: 15 }).setHTML(`
          <div class="p-2 text-xs font-semibold text-slate-800">
            🟢 Start: ${startName || 'Your Location'}
          </div>
        `)
      )
      .addTo(state.map);
  }

  function updateDestinationMarker(destCoords, facilityName) {
    if (!state.map) return;
    if (state.destinationMarker) {
      state.destinationMarker.remove();
      state.destinationMarker = null;
    }
    if (!destCoords) return;

    const el = document.createElement('div');
    el.className = 'mapbox-destination-marker';
    el.innerHTML = `
      <div class="dest-pin-bubble" title="Destination: ${facilityName || 'Selected Facility'}">
        <span class="dest-pin-icon">🏁</span>
      </div>
    `;

    state.destinationMarker = new mapboxgl.Marker({ element: el, anchor: 'bottom' })
      .setLngLat(destCoords)
      .setPopup(
        new mapboxgl.Popup({ offset: 25 }).setHTML(`
          <div class="p-2 text-xs font-semibold text-slate-800">
            🏁 Destination: ${facilityName || 'Selected Facility'}
          </div>
        `)
      )
      .addTo(state.map);
  }

  function recenterActiveRoute() {
    if (!state.map || !state.activeRoute) return;
    const coords = state.activeRoute.geometry?.coordinates;
    if (coords && coords.length > 0) {
      const bounds = new mapboxgl.LngLatBounds(state.activeRoute.startCoords, state.activeRoute.startCoords);
      coords.forEach(c => {
        if (Array.isArray(c) && Number.isFinite(c[0]) && Number.isFinite(c[1])) {
          bounds.extend(c);
        }
      });
      bounds.extend(state.activeRoute.destCoords);

      const container = state.map.getContainer();
      const cWidth = (container && container.clientWidth) ? container.clientWidth : (window.innerWidth || 400);
      const cHeight = (container && container.clientHeight) ? container.clientHeight : (window.innerHeight || 500);

      const padTop = Math.min(160, Math.max(60, Math.floor(cHeight * 0.22)));
      const padBottom = Math.min(80, Math.max(35, Math.floor(cHeight * 0.12)));
      const padHoriz = Math.min(80, Math.max(35, Math.floor(cWidth * 0.12)));

      state.map.fitBounds(bounds, {
        padding: { top: padTop, bottom: padBottom, left: padHoriz, right: padHoriz },
        maxZoom: 16,
        duration: 600
      });
    }
  }

  function renderRouteOnMap(geometry, startCoords, destCoords, requestId) {
    if (!state.map) return;
    if (requestId && requestId !== state.currentRouteRequestId) return;
    if (!state.activeRoute) return;

    // Ensure map style is loaded before adding layers
    if (!state.map.isStyleLoaded()) {
      state.map.once('style.load', () => {
        if (requestId && requestId !== state.currentRouteRequestId) return;
        if (!state.activeRoute) return;
        renderRouteOnMap(geometry, startCoords, destCoords, requestId);
      });
      return;
    }

    try {
      // Synchronize map dimensions before drawing route
      state.map.resize();

      const geojsonData = {
        type: 'Feature',
        properties: {},
        geometry: geometry
      };

      const existingSource = state.map.getSource(ROUTE_SOURCE_ID);
      if (existingSource) {
        existingSource.setData(geojsonData);
      } else {
        state.map.addSource(ROUTE_SOURCE_ID, {
          type: 'geojson',
          data: geojsonData
        });
      }

      // 2. High-contrast navy casing layer
      if (!state.map.getLayer(ROUTE_CASING_LAYER_ID)) {
        state.map.addLayer({
          id: ROUTE_CASING_LAYER_ID,
          type: 'line',
          source: ROUTE_SOURCE_ID,
          layout: {
            'line-join': 'round',
            'line-cap': 'round'
          },
          paint: {
            'line-color': '#0F1F38',
            'line-width': 8,
            'line-opacity': 0.85
          }
        });
      }

      // 3. Vibrant brand pink/crimson foreground line layer
      if (!state.map.getLayer(ROUTE_LINE_LAYER_ID)) {
        state.map.addLayer({
          id: ROUTE_LINE_LAYER_ID,
          type: 'line',
          source: ROUTE_SOURCE_ID,
          layout: {
            'line-join': 'round',
            'line-cap': 'round'
          },
          paint: {
            'line-color': '#C94C7A',
            'line-width': 5,
            'line-opacity': 0.95
          }
        });
      }

      // 4. Update Prominent Starting Location Marker
      updateRouteStartMarker(startCoords, state.activeRoute.startName);

      // 5. Update Destination Marker
      updateDestinationMarker(destCoords, state.activeRoute.facilityName);

      // 6. Draw Directional Arrows along the route line
      renderDirectionalArrows(geometry.coordinates);

      // 7. Fit map viewport so user, destination, and entire route are visible with safe dynamic padding
      recenterActiveRoute();
    } catch (err) {
      console.warn("Error rendering route on map", err);
    }
  }

  function clearRouteLayersOnly() {
    if (!state.map) return;
    try {
      if (typeof state.map.getLayer === 'function') {
        if (state.map.getLayer(ROUTE_LINE_LAYER_ID)) state.map.removeLayer(ROUTE_LINE_LAYER_ID);
        if (state.map.getLayer(ROUTE_CASING_LAYER_ID)) state.map.removeLayer(ROUTE_CASING_LAYER_ID);
      }
      if (typeof state.map.getSource === 'function') {
        if (state.map.getSource(ROUTE_SOURCE_ID)) state.map.removeSource(ROUTE_SOURCE_ID);
      }
    } catch (e) {
      const src = state.map.getSource && state.map.getSource(ROUTE_SOURCE_ID);
      if (src && typeof src.setData === 'function') {
        src.setData({ type: 'FeatureCollection', features: [] });
      }
    }

    if (state.destinationMarker) {
      state.destinationMarker.remove();
      state.destinationMarker = null;
    }

    if (state.routeStartMarker) {
      state.routeStartMarker.remove();
      state.routeStartMarker = null;
    }

    if (state.routeArrowMarkers && state.routeArrowMarkers.length > 0) {
      state.routeArrowMarkers.forEach(m => m.remove());
      state.routeArrowMarkers = [];
    }
  }

  function clearDirectionsRoute() {
    // 1. Invalidate pending async requests & abort active fetches
    state.currentRouteRequestId++;
    if (state.routeAbortController) {
      try {
        state.routeAbortController.abort();
      } catch (_) {}
      state.routeAbortController = null;
    }

    // 2. Clear route state
    state.activeRoute = null;

    // 3. Remove Mapbox route line, casing layers, directional arrows, and markers
    clearRouteLayersOnly();

    // 4. Immediately hide navigation sidebar panel and top HUD
    const panel = document.getElementById('route-info-panel');
    const hud = document.getElementById('route-next-maneuver-hud');
    const placesView = document.getElementById('sidebar-places-view');
    const needsCard = document.getElementById('floating-needs-card');

    if (panel) panel.classList.add('hidden');
    if (hud) hud.classList.add('hidden');
    if (placesView) placesView.classList.remove('hidden');
    if (needsCard) needsCard.classList.remove('hidden');

    // 5. Recenter map smoothly back on user or search center and sync with radius bounds
    if (state.map) {
      state.map.resize();
      syncMapViewportWithRadius();
    }
  }

  function updateTravelModeButtons(mode) {
    const drivingBtn = document.getElementById('mode-driving-btn');
    const walkingBtn = document.getElementById('mode-walking-btn');

    if (drivingBtn && walkingBtn) {
      if (mode === 'driving') {
        drivingBtn.className = "mode-toggle-btn active px-2.5 py-1.5 rounded-lg font-bold bg-[#0F1F38] text-white flex items-center gap-1 transition shadow-sm";
        walkingBtn.className = "mode-toggle-btn px-2.5 py-1.5 rounded-lg font-bold text-slate-600 hover:text-slate-900 flex items-center gap-1 transition";
      } else {
        walkingBtn.className = "mode-toggle-btn active px-2.5 py-1.5 rounded-lg font-bold bg-[#0F1F38] text-white flex items-center gap-1 transition shadow-sm";
        drivingBtn.className = "mode-toggle-btn px-2.5 py-1.5 rounded-lg font-bold text-slate-600 hover:text-slate-900 flex items-center gap-1 transition";
      }
    }
  }

  function switchTravelMode(mode, fromUserClick = false) {
    const prevMode = state.travelMode;
    state.travelMode = mode;
    updateTravelModeButtons(mode);

    // If a route is active, user clicked to change mode, and mode actually changed:
    if (fromUserClick && state.activeRoute && prevMode !== mode) {
      const facility = state.allFacilities.find(f => f.id === state.activeRoute.facilityId);
      const start = state.userLocation || state.activeSearchCenter;
      if (facility && start) {
        const requestId = ++state.currentRouteRequestId;
        if (state.routeAbortController) {
          try { state.routeAbortController.abort(); } catch (_) {}
        }
        state.routeAbortController = new AbortController();
        calculateAndDisplayRoute(start.lat, start.lng, facility, requestId);
      }
    }
  }

  function getManeuverIcon(type, modifier, mode) {
    if (type === 'arrive') return '🏁';
    if (type === 'depart') return mode === 'walking' ? '🚶' : '🚗';
    if (modifier) {
      if (modifier.includes('sharp left')) return '↰';
      if (modifier.includes('sharp right')) return '↱';
      if (modifier.includes('slight left')) return '↖';
      if (modifier.includes('slight right')) return '↗';
      if (modifier.includes('left')) return '←';
      if (modifier.includes('right')) return '→';
      if (modifier.includes('u-turn')) return '↶';
    }
    return '↑';
  }

  function formatNavigationStep(step, index, totalSteps, destinationName, mode) {
    // If API provided pre-formatted instruction (like Mapbox):
    if (step.maneuver && step.maneuver.instruction) {
      return {
        number: index + 1,
        instruction: step.maneuver.instruction,
        distance: step.distance > 0 ? formatDistance(step.distance) : '',
        icon: getManeuverIcon(step.maneuver.type, step.maneuver.modifier, mode)
      };
    }

    const m = step.maneuver || {};
    const type = m.type || 'turn';
    const modifier = m.modifier || '';
    const road = (step.name && step.name.trim() !== '') ? step.name.trim() : '';

    let text = '';
    if (type === 'depart' || index === 0) {
      const modeVerb = mode === 'walking' ? 'Walk' : 'Head';
      text = road ? `${modeVerb} ${modifier ? modifier + ' ' : ''}on ${road}` : `${modeVerb} ${modifier || 'forward'}`;
    } else if (type === 'arrive' || index === totalSteps - 1) {
      text = `Arrive at ${destinationName || 'destination'}`;
    } else if (type === 'turn') {
      text = `Turn ${modifier || ''} ${road ? 'onto ' + road : ''}`;
    } else if (type === 'end of road') {
      text = `At the end of the road, turn ${modifier || ''} ${road ? 'onto ' + road : ''}`;
    } else if (type === 'new name' || type === 'continue') {
      text = `Continue ${modifier ? modifier + ' ' : ''}${road ? 'onto ' + road : ''}`;
    } else if (type === 'roundabout' || type === 'rotary') {
      text = `Enter roundabout ${road ? 'and take exit onto ' + road : ''}`;
    } else if (type === 'fork') {
      text = `Take ${modifier || ''} fork ${road ? 'onto ' + road : ''}`;
    } else if (type === 'merge') {
      text = `Merge ${modifier ? modifier + ' ' : ''}${road ? 'onto ' + road : ''}`;
    } else {
      text = `${type} ${modifier || ''} ${road ? 'on ' + road : ''}`;
    }

    text = text.replace(/\s+/g, ' ').trim();
    text = text.charAt(0).toUpperCase() + text.slice(1);

    return {
      number: index + 1,
      instruction: text,
      distance: step.distance > 0 ? formatDistance(step.distance) : '',
      icon: getManeuverIcon(type, modifier, mode)
    };
  }

  function toggleRouteSteps() {
    state.stepsExpanded = !state.stepsExpanded;
    const container = document.getElementById('route-steps-container');
    const textEl = document.getElementById('toggle-steps-text');
    const iconEl = document.getElementById('toggle-steps-icon');

    if (container) {
      container.classList.toggle('hidden', !state.stepsExpanded);
    }
    if (textEl) {
      textEl.textContent = state.stepsExpanded ? 'Hide' : 'Show';
    }
    if (iconEl) {
      iconEl.setAttribute('data-lucide', state.stepsExpanded ? 'chevron-up' : 'chevron-down');
      if (window.lucide) lucide.createIcons();
    }
  }

  function renderRouteInfoPanel() {
    const route = state.activeRoute;
    const panel = document.getElementById('route-info-panel');
    const hud = document.getElementById('route-next-maneuver-hud');
    const placesView = document.getElementById('sidebar-places-view');
    const needsCard = document.getElementById('floating-needs-card');
    if (!route || !panel) return;

    // Switch left sidebar from Places View to Navigation View
    if (placesView) placesView.classList.add('hidden');
    if (needsCard) needsCard.classList.add('hidden');
    panel.classList.remove('hidden');

    // Starting location & Destination
    const startEl = document.getElementById('route-start-label');
    const titleEl = document.getElementById('route-destination-title');
    const addrEl = document.getElementById('route-destination-address');
    if (startEl) startEl.textContent = route.startName || "Your Location";
    if (titleEl) titleEl.textContent = `Route to ${route.facilityName}`;
    if (addrEl) addrEl.textContent = route.facilityAddress;

    // Distance in km
    const km = (route.distanceMeters / 1000).toFixed(1);
    const distEl = document.getElementById('route-distance-val');
    if (distEl) distEl.textContent = `${km} km`;

    // Duration & travel mode label
    const mins = Math.max(1, Math.round(route.durationSecs / 60));
    const modeLabel = route.travelMode === 'driving' ? 'by car' : 'on foot';
    const durEl = document.getElementById('route-duration-val');
    if (durEl) durEl.textContent = `${mins} min ${modeLabel}`;

    // Update active mode button styling only (WITHOUT re-triggering calculation)
    updateTravelModeButtons(route.travelMode);

    // Populate turn-by-turn steps
    const stepsContainer = document.getElementById('route-steps-container');
    const stepsCountEl = document.getElementById('route-steps-count');
    const rawSteps = route.steps || [];

    if (stepsCountEl) {
      stepsCountEl.textContent = `${rawSteps.length} steps`;
    }

    if (stepsContainer) {
      if (rawSteps.length === 0) {
        stepsContainer.innerHTML = `
          <div class="py-2 text-slate-500 text-center italic text-[11px]">
            Follow map route line to ${route.facilityName}
          </div>
        `;
      } else {
        const formatted = rawSteps.map((s, idx) => 
          formatNavigationStep(s, idx, rawSteps.length, route.facilityName, route.travelMode)
        );

        stepsContainer.innerHTML = formatted.map((item, idx) => {
          const isLast = idx === formatted.length - 1;
          return `
            <div class="nav-step-item py-1.5 px-1 rounded-lg flex items-start gap-2.5">
              <span class="w-5 h-5 rounded-full ${isLast ? 'bg-emerald-100 text-emerald-800 border-emerald-300' : 'bg-pink-50 text-[#C94C7A] border-pink-200'} text-[10px] font-bold flex items-center justify-center shrink-0 border mt-0.5">
                ${item.icon || (idx + 1)}
              </span>
              <div class="flex-1 min-w-0">
                <p class="${isLast ? 'text-emerald-950 font-bold' : 'text-slate-800 font-semibold'} text-xs leading-snug">
                  ${item.instruction}
                </p>
                ${item.distance ? `<span class="text-[10px] text-slate-500 font-medium">${item.distance}</span>` : ''}
              </div>
            </div>
          `;
        }).join('');
      }
    }

    // Populate and show compact next-maneuver HUD on the map
    if (hud) {
      const hudIconEl = document.getElementById('hud-maneuver-icon');
      const hudDistEl = document.getElementById('hud-maneuver-distance');
      const hudTextEl = document.getElementById('hud-maneuver-text');
      const hudModeEl = document.getElementById('hud-travel-mode-badge');

      const nextStep = rawSteps.length > 1 ? rawSteps[1] : (rawSteps[0] || null);

      if (nextStep) {
        const nextFormatted = formatNavigationStep(nextStep, 1, rawSteps.length, route.facilityName, route.travelMode);
        if (hudIconEl) hudIconEl.textContent = nextFormatted.icon || '↑';
        if (hudDistEl) hudDistEl.textContent = nextFormatted.distance ? `In ${nextFormatted.distance}` : 'Upcoming';
        if (hudTextEl) hudTextEl.textContent = nextFormatted.instruction || `Head to ${route.facilityName}`;
      } else {
        if (hudIconEl) hudIconEl.textContent = '🏁';
        if (hudDistEl) hudDistEl.textContent = `${km} km`;
        if (hudTextEl) hudTextEl.textContent = `Head to ${route.facilityName}`;
      }

      if (hudModeEl) {
        hudModeEl.textContent = route.travelMode === 'walking' ? '🚶 Walking' : '🚗 Driving';
      }

      hud.classList.remove('hidden');
    }

    if (window.lucide) lucide.createIcons();
    if (state.map) {
      setTimeout(() => { if (state.map) state.map.resize(); }, 50);
    }
  }

  // --- VERIFY A PLACE INTERACTION ---
  function verifyPlace(facilityId) {
    const facility = state.allFacilities.find(f => f.id === facilityId);
    if (!facility) return;

    // Prevent duplicate verification by the same user to avoid inflating verification counts
    if (state.userVerifiedPlaceIds.includes(facilityId)) {
      showToast(`You have already verified ${facility.name}.`, "info");
      return;
    }

    state.userVerifiedPlaceIds.push(facilityId);
    facility.verification_status = 'verified';
    facility.last_verified_at = 'Just now';
    facility.verified_users_count = (facility.verified_users_count || 0) + 1;
    state.stats.placesVerified += 1;

    saveStoredData();
    renderFacilityCards();
    renderMapMarkers();
    openFacilityDetails(facilityId); // re-render modal with updated disabled button

    showToast(`✓ Thank you! You verified ${facility.name}.`, "success");
  }

  // --- RADIUS SELECTOR & SYNCHRONIZATION ---
  function setRadius(km) {
    state.selectedRadiusKm = km;
    document.querySelectorAll('.radius-btn').forEach(btn => {
      const bKm = parseInt(btn.getAttribute('data-radius'), 10);
      btn.classList.toggle('active', bKm === km);
    });

    // If an active route was to a facility now outside the new radius, clear it
    if (state.activeRoute) {
      const destFacility = state.allFacilities.find(f => f.id === state.activeRoute.facilityId);
      if (destFacility && destFacility.distanceMeters > km * 1000) {
        clearDirectionsRoute();
      }
    }

    // Re-evaluate AI recommendation for current radius
    if (state.aiQuery || Object.values(state.neededFacilities).some(Boolean)) {
      generateAiRecommendation(state.aiQuery, false);
    }

    renderFacilityCards();
    renderMapMarkers();

    // Synchronize Map Viewport to fit visible markers or radius bounds
    syncMapViewportWithRadius();

    showToast(`Search radius set to ${km} km`, "info");
  }

  function expandRadius() {
    const radiusTiers = [1, 2, 5, 10, 20];
    const currentIndex = radiusTiers.indexOf(state.selectedRadiusKm);
    if (currentIndex >= 0 && currentIndex < radiusTiers.length - 1) {
      setRadius(radiusTiers[currentIndex + 1]);
    } else {
      showToast("Maximum search radius (20 km) reached. Try searching another area.", "info");
    }
  }

  function syncMapViewportWithRadius() {
    if (!state.map) return;
    try {
      state.map.resize();

      const { exactMatches, alternatives, hasRequirements } = getFilteredFacilities();
      const facilitiesToShow = (hasRequirements && exactMatches.length === 0) ? alternatives : exactMatches;
      const maxRadiusMeters = state.selectedRadiusKm * 1000;
      const strictlyWithinRadius = facilitiesToShow.filter(f => f.distanceMeters <= maxRadiusMeters);
      const center = state.activeSearchCenter || state.userLocation;

      if (strictlyWithinRadius.length > 0 && center) {
        const bounds = new mapboxgl.LngLatBounds([center.lng, center.lat], [center.lng, center.lat]);
        strictlyWithinRadius.forEach(f => {
          if (Number.isFinite(f.longitude) && Number.isFinite(f.latitude)) {
            bounds.extend([f.longitude, f.latitude]);
          }
        });

        const container = state.map.getContainer();
        const cWidth = (container && container.clientWidth) ? container.clientWidth : (window.innerWidth || 400);
        const cHeight = (container && container.clientHeight) ? container.clientHeight : (window.innerHeight || 500);
        const pad = Math.min(55, Math.max(25, Math.floor(Math.min(cWidth, cHeight) * 0.12)));

        state.map.fitBounds(bounds, {
          padding: pad,
          maxZoom: 15.5,
          duration: 600
        });
      } else if (center) {
        // Zoom levels calibrated strictly to radius scale when 0 items match
        const zoomMap = { 1: 14.5, 2: 13.5, 5: 12, 10: 11, 20: 10 };
        const targetZoom = zoomMap[state.selectedRadiusKm] || 13;
        state.map.flyTo({
          center: [center.lng, center.lat],
          zoom: targetZoom,
          duration: 600
        });
      }
    } catch (e) {
      console.warn("syncMapViewportWithRadius error", e);
    }
  }

  // --- IN-MAP "AI NEED ASSISTANT" FILTER & QUERY ENGINE ---
  function toggleNeedFilter(needKey) {
    state.neededFacilities[needKey] = !state.neededFacilities[needKey];
    syncNeedButtonsUI();

    const activeNeeds = Object.keys(state.neededFacilities).filter(k => state.neededFacilities[k]);
    if (activeNeeds.length > 0 || state.aiQuery) {
      generateAiRecommendation(state.aiQuery, false);
    } else {
      state.aiRecommendation = null;
    }

    renderFacilityCards();
    renderMapMarkers();
  }

  function clearNeedsFilters() {
    Object.keys(state.neededFacilities).forEach(k => {
      state.neededFacilities[k] = false;
    });
    state.aiQuery = "";
    state.aiRecommendation = null;

    const inputEl = document.getElementById('ai-assistant-input');
    const clearInputBtn = document.getElementById('ai-assistant-clear-input-btn');
    if (inputEl) inputEl.value = "";
    if (clearInputBtn) clearInputBtn.classList.add('hidden');

    syncNeedButtonsUI();
    renderFacilityCards();
    renderMapMarkers();
    showToast("Cleared active filters and AI queries", "info");
  }

  // --- SEARCH LOCATION (MANUAL AUTOCOMPLETE) ---
  async function searchLocation(query) {
    if (!query || query.trim() === '') return;
    const rawQ = query.trim();
    const q = rawQ.toLowerCase();

    showToast(`Searching for "${rawQ}"...`, "info");

    // Fast check: Known locations (works instantly, offline, and avoids Nominatim rate limits)
    for (const [key, loc] of Object.entries(KNOWN_LOCATIONS)) {
      if (q === key || q.includes(key) || key.includes(q)) {
        state.activeSearchCenter = { lat: loc.lat, lng: loc.lng, name: loc.name };
        ensureFacilitiesForLocation(loc.lat, loc.lng, loc.name);
        updateLocationBanner(loc.name);
        clearDirectionsRoute();

        if (state.map) {
          renderMapMarkers();
          syncMapViewportWithRadius();
        }

        renderFacilityCards();
        showToast(`Showing facilities near ${loc.name}`, "success");
        return;
      }
    }

    try {
      const signal = typeof AbortSignal !== 'undefined' && AbortSignal.timeout ? AbortSignal.timeout(3500) : null;
      const resp = await fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(rawQ)}&limit=1`, {
        signal: signal || undefined
      });
      if (resp.ok) {
        const results = await resp.json();
        if (results && results.length > 0) {
          const res = results[0];
          const lat = parseFloat(res.lat);
          const lng = parseFloat(res.lon);
          const name = res.display_name.split(',')[0];

          state.activeSearchCenter = { lat, lng, name };
          ensureFacilitiesForLocation(lat, lng, name);
          updateLocationBanner(name);
          clearDirectionsRoute();

          if (state.map) {
            renderMapMarkers();
            syncMapViewportWithRadius();
          }

          renderFacilityCards();
          showToast(`Showing facilities near ${name}`, "success");
          return;
        }
      }
    } catch (e) {
      console.warn("Location search error", e);
    }

    showToast(`Could not find "${rawQ}". Try searching city name like Bhubaneswar, Khordha, Cuttack, etc.`, "error");
  }

  // --- ADD A PLACE FORM ---
  function submitAddPlaceForm(e) {
    e.preventDefault();

    const name = document.getElementById('new-place-name')?.value;
    const location = document.getElementById('new-place-location')?.value;
    const pads = document.getElementById('new-place-check-pads')?.checked || false;
    const changing = document.getElementById('new-place-check-changing')?.checked || false;
    const water = document.getElementById('new-place-check-water')?.checked || false;
    const disposal = document.getElementById('new-place-check-disposal')?.checked || false;
    const handwash = document.getElementById('new-place-check-handwash')?.checked || false;
    const padsPrice = document.querySelector('input[name="new-pads-price"]:checked')?.value || 'Free';
    const hours = document.getElementById('new-place-hours')?.value || 'Open 24 Hours';
    const notes = document.getElementById('new-place-notes')?.value || '';

    if (!name || !location) {
      showToast("Please provide both place name and location.", "error");
      return;
    }

    const center = state.userLocation || state.activeSearchCenter || { lat: 20.2682, lng: 85.8436 };
    const dLat = (Math.random() - 0.5) * 0.005;
    const dLng = (Math.random() - 0.5) * 0.005;

    const newPlace = {
      id: `custom-${Date.now()}`,
      name: name.trim(),
      category: "Community Contribution",
      address: location.trim(),
      latitude: center.lat + dLat,
      longitude: center.lng + dLng,
      open_24_hours: hours.toLowerCase().includes('24'),
      opening_time: "08:00",
      closing_time: "22:00",
      women_only: false,
      accessible: true,
      verification_status: "unverified",
      data_status: "community",
      last_verified_at: null,
      verified_users_count: 1,
      facilities: {
        pads_available: pads,
        pads_free: padsPrice,
        pads_notes: pads ? `Community reported: ${padsPrice} pads.` : "No pads confirmed.",
        changing_space: changing,
        changing_notes: changing ? "Community reported private changing space." : "No changing space.",
        water_available: water,
        water_notes: water ? "Running water reported." : "No running water.",
        disposal_available: disposal,
        disposal_notes: disposal ? "Sanitary bin reported." : "No disposal bin.",
        handwash_available: handwash,
        handwash_notes: handwash ? "Handwash soap reported." : "No handwash."
      }
    };

    state.allFacilities.unshift(newPlace);
    state.stats.placesAdded += 1;
    saveStoredData();

    // Show required feedback:
    // "Thanks! Your location has been submitted and is awaiting community verification."
    const successModal = document.getElementById('add-success-modal');
    if (successModal) {
      successModal.classList.remove('hidden');
    }

    closeAddPlaceModal();
    updateFacilitiesDistances();
    renderFacilityCards();
    renderMapMarkers();
  }

  function openAddPlaceModal() {
    const modal = document.getElementById('add-place-modal');
    if (modal) modal.classList.remove('hidden');
  }

  function closeAddPlaceModal() {
    const modal = document.getElementById('add-place-modal');
    if (modal) modal.classList.add('hidden');
  }

  function openReportModal(facilityId) {
    const facility = state.allFacilities.find(f => f.id === facilityId);
    if (!facility) return;

    const modal = document.getElementById('report-modal');
    const nameEl = document.getElementById('report-facility-name');
    if (nameEl) nameEl.textContent = facility.name;
    if (modal) modal.classList.remove('hidden');
  }

  function closeReportModal() {
    const modal = document.getElementById('report-modal');
    if (modal) modal.classList.add('hidden');
  }

  // --- LOCATION ERROR MODAL ---
  function showLocationErrorModal(message) {
    const modal = document.getElementById('location-error-modal');
    const msgEl = document.getElementById('location-error-message');
    if (msgEl) msgEl.textContent = message;
    if (modal) modal.classList.remove('hidden');
  }

  function closeLocationErrorModal() {
    const modal = document.getElementById('location-error-modal');
    if (modal) modal.classList.add('hidden');
  }

  // --- TOAST NOTIFICATIONS ---
  let lastToastMessage = '';
  let lastToastTime = 0;

  function showToast(message, type = 'info') {
    if (!message) return;

    // Deduplication / Debouncing: suppress identical messages within 2.5s
    const now = Date.now();
    if (message === lastToastMessage && (now - lastToastTime) < 2500) {
      return;
    }
    lastToastMessage = message;
    lastToastTime = now;

    const container = document.getElementById('toast-container');
    if (!container) return;

    // Limit active visible toasts to 2 to eliminate screen flooding
    const children = container.children || [];
    while (children.length >= 2) {
      container.removeChild(container.firstChild || children[0]);
    }

    const toast = document.createElement('div');
    const bgColors = {
      success: 'bg-[#0F1F38] text-white border-teal-500',
      error: 'bg-rose-900 text-white border-rose-500',
      info: 'bg-[#0F1F38] text-white border-pink-400'
    };

    toast.className = `toast-alert flex items-center gap-2.5 px-4 py-2.5 rounded-2xl shadow-xl border text-xs font-semibold ${bgColors[type] || bgColors.info} transition-all duration-300 ease-out`;
    toast.innerHTML = `
      <span class="w-2 h-2 rounded-full shrink-0 ${type === 'success' ? 'bg-[#F58DB5]' : (type === 'error' ? 'bg-rose-400' : 'bg-white')}"></span>
      <span class="flex-1">${message}</span>
      <button class="opacity-70 hover:opacity-100 ml-2 text-xs shrink-0 p-1" title="Dismiss">✕</button>
    `;

    const dismissBtn = toast.querySelector ? toast.querySelector('button') : null;
    if (dismissBtn) {
      dismissBtn.addEventListener('click', () => {
        toast.style.opacity = '0';
        toast.style.transform = 'translateY(-10px)';
        setTimeout(() => toast.remove(), 250);
      });
    }

    container.appendChild(toast);

    setTimeout(() => {
      if (toast.parentNode) {
        toast.style.opacity = '0';
        toast.style.transform = 'translateY(-10px)';
        toast.style.transition = 'all 0.3s ease';
        setTimeout(() => toast.remove(), 300);
      }
    }, 2600);
  }

  // --- EVENT LISTENERS ---
  function setupEventListeners() {
    // 0. Route Close buttons
    const closeRouteX = document.getElementById('close-route-x-btn');
    if (closeRouteX) closeRouteX.addEventListener('click', clearDirectionsRoute);
    const closeRouteBtn = document.getElementById('close-route-action-btn');
    if (closeRouteBtn) closeRouteBtn.addEventListener('click', clearDirectionsRoute);

    // 1. Primary CTA: "📍 Use my current location"
    const useLocBtn = document.getElementById('hero-use-location-btn');
    if (useLocBtn) {
      useLocBtn.addEventListener('click', requestUserLocation);
    }

    const mapCenterBtn = document.getElementById('map-recenter-btn');
    if (mapCenterBtn) {
      mapCenterBtn.addEventListener('click', () => {
        if (state.activeRoute) {
          recenterActiveRoute();
          showToast("Reframed active route view", "info");
        } else if (state.userLocation && state.map) {
          state.map.flyTo({ center: [state.userLocation.lng, state.userLocation.lat], zoom: 15 });
        } else {
          requestUserLocation();
        }
      });
    }

    // 2. Map Zoom Controls
    const zoomInBtn = document.getElementById('map-zoom-in-btn');
    const zoomOutBtn = document.getElementById('map-zoom-out-btn');
    if (zoomInBtn) zoomInBtn.addEventListener('click', () => state.map && state.map.zoomIn());
    if (zoomOutBtn) zoomOutBtn.addEventListener('click', () => state.map && state.map.zoomOut());

    // 3. Radius Selector
    document.querySelectorAll('.radius-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const r = parseInt(btn.getAttribute('data-radius'), 10);
        setRadius(r);
      });
    });

    // 4. In-Map Needs Chips
    document.querySelectorAll('.need-chip-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const need = btn.getAttribute('data-need');
        toggleNeedFilter(need);
      });
    });

    const clearFiltersBtn = document.getElementById('clear-needs-btn');
    if (clearFiltersBtn) {
      clearFiltersBtn.addEventListener('click', clearNeedsFilters);
    }

    // 4b. AI Need Assistant Collapse / Expand Toggle
    const toggleCollapseBtn = document.getElementById('toggle-needs-collapse-btn');
    const collapsibleContent = document.getElementById('needs-assistant-collapsible-content');
    const collapseIcon = document.getElementById('toggle-needs-collapse-icon');

    if (toggleCollapseBtn && collapsibleContent) {
      toggleCollapseBtn.addEventListener('click', () => {
        const isHidden = collapsibleContent.classList.toggle('hidden');
        if (collapseIcon) {
          collapseIcon.setAttribute('data-lucide', isHidden ? 'chevron-down' : 'chevron-up');
          if (window.lucide) lucide.createIcons();
        }
        if (state.map) state.map.resize();
      });
    }

    // 4a. AI Need Assistant Form & Real-time Input
    const aiForm = document.getElementById('ai-assistant-form');
    const aiInput = document.getElementById('ai-assistant-input');
    const aiClearBtn = document.getElementById('ai-assistant-clear-input-btn');

    if (aiForm && aiInput) {
      aiForm.addEventListener('submit', (e) => {
        e.preventDefault();
        processAiNeedQuery(aiInput.value);
      });

      aiInput.addEventListener('input', () => {
        if (aiClearBtn) {
          aiClearBtn.classList.toggle('hidden', !aiInput.value.trim());
        }
      });
    }

    if (aiClearBtn && aiInput) {
      aiClearBtn.addEventListener('click', () => {
        aiInput.value = "";
        aiClearBtn.classList.add('hidden');
        processAiNeedQuery("");
      });
    }

    // 5. Search Location Input
    const searchForm = document.getElementById('location-search-form');
    const searchInput = document.getElementById('location-search-input');
    if (searchForm && searchInput) {
      searchForm.addEventListener('submit', (e) => {
        e.preventDefault();
        searchLocation(searchInput.value);
      });
    }

    // 6. Add a Place form
    const addForm = document.getElementById('add-place-form');
    if (addForm) {
      addForm.addEventListener('submit', submitAddPlaceForm);
    }

    const useCurrLocAddBtn = document.getElementById('add-use-curr-loc-btn');
    if (useCurrLocAddBtn) {
      useCurrLocAddBtn.addEventListener('click', () => {
        const locInput = document.getElementById('new-place-location');
        if (locInput) {
          locInput.value = state.userLocation ? 
            `${state.userLocation.name} (${state.userLocation.lat.toFixed(4)}, ${state.userLocation.lng.toFixed(4)})` : 
            "Bhubaneswar Central Area";
          showToast("Attached your current GPS coordinates", "info");
        }
      });
    }

    // 7. Report form
    const reportForm = document.getElementById('report-issue-form');
    if (reportForm) {
      reportForm.addEventListener('submit', (e) => {
        e.preventDefault();
        showToast("✓ Thank you. Your report has been submitted for moderation.", "success");
        closeReportModal();
        reportForm.reset();
      });
    }

    // Initial render of list and cards
    updateFacilitiesDistances();
    renderFacilityCards();
    
    // Initialize map on next frame
    setTimeout(() => {
      initMapboxMap();

      // Support automated end-to-end verification via query parameter
      try {
        const urlParams = new URLSearchParams(window.location.search);
        const testRouteId = urlParams.get('test_route');
        if (testRouteId) {
          setTimeout(() => {
            getDirections(testRouteId);
          }, 1200);
        }
      } catch (e) {}
    }, 200);
  }

  // --- GLOBAL EXPORTS ---
  window.FlowFind = {
    init,
    requestUserLocation,
    selectFacility,
    openFacilityDetails,
    closeFacilityDetails,
    getDirections,
    clearDirectionsRoute,
    recenterActiveRoute,
    switchTravelMode,
    toggleRouteSteps,
    verifyPlace,
    setRadius,
    expandRadius,
    syncMapViewportWithRadius,
    toggleNeedFilter,
    clearNeedsFilters,
    processAiNeedQuery,
    ensureFacilitiesForLocation,
    searchLocation,
    openAddPlaceModal,
    closeAddPlaceModal,
    openReportModal,
    closeReportModal,
    closeLocationErrorModal,
    showToast
  };

  // Launch on DOM ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

})();
