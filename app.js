/**
 * FlowFind - Menstrual Hygiene Facility Finder
 * Interactive Prototype Application Engine
 */

(function () {
  'use strict';

  // --- STATE MANAGEMENT ---
  const state = {
    currentScreen: 'landing', // 'landing', 'map', 'details', 'help-now', 'add-place', 'community', 'about'
    facilities: [],
    selectedFacilityId: null,
    activeFilter: 'all', // 'all', 'pads', 'changing', 'water', 'disposal', 'open-now'
    searchQuery: '',
    urgentNeeds: {
      pads: true,
      changing: true,
      water: false,
      disposal: false
    },
    userLocation: {
      lat: 40.7549,
      lng: -73.9840,
      name: "Near Times Square / Bryant Park, NY"
    },
    savedFacilityIds: new Set(['fac-3', 'fac-6']),
    userContributions: [],
    stats: {
      placesVerified: 14,
      placesAdded: 3,
      helpfulVotes: 48
    },
    map: null,
    markers: {},
    userMarker: null,
    routePolyline: null,
    activeDirectionsFacility: null,
    deviceMode: 'desktop' // 'desktop' or 'mobile'
  };

  // --- INITIALIZATION ---
  function init() {
    // Load local storage if available
    loadStoredState();

    // Setup DOM Listeners
    setupNavigationListeners();
    setupFilterListeners();
    setupSearchListener();
    setupUrgentHelpListeners();
    setupAddPlaceListeners();
    setupReportModalListeners();
    setupDeviceToggleListeners();

    // Render initial view
    renderScreen(state.currentScreen);
    renderLandingActivity();

    // Initial lucide icons render
    if (window.lucide) {
      lucide.createIcons();
    }
  }

  function loadStoredState() {
    try {
      const storedFacilities = localStorage.getItem('flowfind_facilities');
      if (storedFacilities) {
        state.facilities = JSON.parse(storedFacilities);
      } else {
        state.facilities = [...window.INITIAL_FACILITIES];
      }

      const storedSaved = localStorage.getItem('flowfind_saved');
      if (storedSaved) {
        state.savedFacilityIds = new Set(JSON.parse(storedSaved));
      }

      const storedContribs = localStorage.getItem('flowfind_contribs');
      if (storedContribs) {
        state.userContributions = JSON.parse(storedContribs);
      } else {
        state.userContributions = [...window.USER_CONTRIBUTIONS];
      }

      const storedStats = localStorage.getItem('flowfind_stats');
      if (storedStats) {
        state.stats = JSON.parse(storedStats);
      }
    } catch (e) {
      console.warn("Could not load from localStorage, using defaults", e);
      state.facilities = [...window.INITIAL_FACILITIES];
      state.userContributions = [...window.USER_CONTRIBUTIONS];
    }
  }

  function persistState() {
    try {
      localStorage.setItem('flowfind_facilities', JSON.stringify(state.facilities));
      localStorage.setItem('flowfind_saved', JSON.stringify(Array.from(state.savedFacilityIds)));
      localStorage.setItem('flowfind_contribs', JSON.stringify(state.userContributions));
      localStorage.setItem('flowfind_stats', JSON.stringify(state.stats));
    } catch (e) {
      console.warn("Storage save error:", e);
    }
  }

  // --- NAVIGATION & ROUTING ---
  function navigateTo(screenId, facilityId = null) {
    state.currentScreen = screenId;
    if (facilityId) {
      state.selectedFacilityId = facilityId;
    }

    renderScreen(screenId);

    // Scroll to top of active container
    window.scrollTo({ top: 0, behavior: 'smooth' });

    // Leaflet map needs invalidatesize when made visible
    if (screenId === 'map') {
      setTimeout(() => {
        if (!state.map) {
          initMap();
        } else {
          state.map.invalidateSize();
          updateMapMarkers();
        }
      }, 150);
    }

    // Refresh icons
    setTimeout(() => {
      if (window.lucide) lucide.createIcons();
    }, 50);
  }

  function renderScreen(screenId) {
    // Hide all screens
    const screens = document.querySelectorAll('.screen-container');
    screens.forEach(s => s.classList.add('hidden'));

    // Highlight nav link
    document.querySelectorAll('.nav-link').forEach(btn => {
      const target = btn.getAttribute('data-nav');
      if (target === screenId) {
        btn.classList.add('text-[#F58DB5]', 'font-semibold');
        btn.classList.remove('text-slate-200');
      } else {
        btn.classList.remove('text-[#F58DB5]', 'font-semibold');
        btn.classList.add('text-slate-200');
      }
    });

    // Show target screen
    const targetEl = document.getElementById(`screen-${screenId}`);
    if (targetEl) {
      targetEl.classList.remove('hidden');
      targetEl.classList.add('animate-fade-in');
    }

    // Specific screen renderers
    if (screenId === 'map') {
      renderFacilitiesList();
    } else if (screenId === 'details') {
      renderFacilityDetails(state.selectedFacilityId);
    } else if (screenId === 'community') {
      renderCommunityScreen();
    } else if (screenId === 'landing') {
      renderLandingActivity();
    }
  }

  // --- SCREEN 1: LANDING PAGE LOGIC ---
  function renderLandingActivity() {
    const activityContainer = document.getElementById('landing-recent-activity');
    if (!activityContainer) return;

    activityContainer.innerHTML = window.RECENT_ACTIVITY.slice(0, 3).map(act => `
      <div class="flex items-center gap-3 p-3 bg-white rounded-xl border border-slate-100 shadow-sm text-sm">
        <div class="w-8 h-8 rounded-full bg-[#FDF2F6] flex items-center justify-center text-[#C94C7A] font-bold text-xs shrink-0">
          ${act.user.charAt(0)}
        </div>
        <div class="flex-1 min-w-0">
          <p class="font-medium text-slate-800 truncate"><span class="font-semibold">${act.user}</span> ${act.action}</p>
          <p class="text-xs text-slate-500 truncate">${act.place} · <span class="text-slate-400">${act.time}</span></p>
        </div>
        <span class="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-emerald-50 text-emerald-700">
          Verified
        </span>
      </div>
    `).join('');
  }

  // --- SCREEN 2: NEARBY FACILITIES MAP LOGIC ---
  function initMap() {
    const mapEl = document.getElementById('leaflet-map');
    if (!mapEl) return;

    // Center map around user location
    state.map = L.map('leaflet-map', {
      zoomControl: false,
      attributionControl: false
    }).setView([state.userLocation.lat, state.userLocation.lng], 15);

    // Modern clean tiles (CartoDB Positron for clean healthcare/civic aesthetic)
    L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png', {
      maxZoom: 19,
      subdomains: 'abcd'
    }).addTo(state.map);

    // Zoom controls at top right
    L.control.zoom({ position: 'topright' }).addTo(state.map);

    // Add user marker
    const userIcon = L.divIcon({
      className: 'custom-user-marker',
      html: `<div class="user-location-marker"><div class="user-pulse"></div><div class="user-dot"></div></div>`,
      iconSize: [22, 22],
      iconAnchor: [11, 11]
    });

    state.userMarker = L.marker([state.userLocation.lat, state.userLocation.lng], { icon: userIcon })
      .addTo(state.map)
      .bindPopup(`
        <div class="p-2 text-xs font-semibold text-slate-800">
          📍 You are here
          <p class="font-normal text-slate-500 text-[11px]">${state.userLocation.name}</p>
        </div>
      `);

    updateMapMarkers();
  }

  function getFilteredFacilities() {
    return state.facilities.filter(f => {
      // Search text filter
      if (state.searchQuery.trim() !== '') {
        const q = state.searchQuery.toLowerCase();
        const matchesName = f.name.toLowerCase().includes(q);
        const matchesAddr = f.address.toLowerCase().includes(q);
        const matchesCategory = f.category.toLowerCase().includes(q);
        if (!matchesName && !matchesAddr && !matchesCategory) return false;
      }

      // Chip filters
      if (state.activeFilter === 'pads' && !f.pads.available) return false;
      if (state.activeFilter === 'changing' && !f.changingSpace.available) return false;
      if (state.activeFilter === 'water' && !f.water.available) return false;
      if (state.activeFilter === 'disposal' && !f.disposal.available) return false;
      if (state.activeFilter === 'open-now' && !f.isOpen) return false;

      return true;
    }).sort((a, b) => a.distanceMeters - b.distanceMeters);
  }

  function updateMapMarkers() {
    if (!state.map) return;

    // Clear old markers
    Object.values(state.markers).forEach(m => state.map.removeLayer(m));
    state.markers = {};

    const filtered = getFilteredFacilities();

    filtered.forEach(facility => {
      const isSelected = state.selectedFacilityId === facility.id;
      const hasFreePads = facility.pads.available && facility.pads.priceType === 'Free';

      const customIcon = L.divIcon({
        className: 'custom-facility-marker',
        html: `
          <div class="custom-pin ${isSelected ? 'scale-110' : ''}">
            <div class="pin-bubble ${facility.pads.available ? 'has-pads' : ''}">
              <div class="pin-content">
                ${facility.pads.available
                  ? `<svg class="w-4 h-4 text-pink-300" fill="currentColor" viewBox="0 0 24 24"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-1 15h2v2h-2zm0-10h2v8h-2z"/></svg>`
                  : `<svg class="w-4 h-4 text-white" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>`
                }
              </div>
              ${hasFreePads ? `<div class="pin-badge" title="Free Pads"></div>` : ''}
            </div>
          </div>
        `,
        iconSize: [42, 42],
        iconAnchor: [21, 42],
        popupAnchor: [0, -38]
      });

      const marker = L.marker([facility.lat, facility.lng], { icon: customIcon })
        .addTo(state.map)
        .on('click', () => {
          selectFacility(facility.id, true);
        });

      // Quick popup
      const popupHtml = `
        <div class="p-3 bg-white min-w-[220px]">
          <div class="flex items-center justify-between gap-2 mb-1">
            <span class="text-[10px] font-bold uppercase tracking-wider text-[#C94C7A] bg-[#FDF2F6] px-1.5 py-0.5 rounded">
              ${facility.distance} away
            </span>
            <span class="text-[10px] font-medium ${facility.isOpen ? 'text-emerald-700 bg-emerald-50' : 'text-slate-500 bg-slate-100'} px-1.5 py-0.5 rounded">
              ${facility.openStatus}
            </span>
          </div>
          <h4 class="font-bold text-sm text-[#0F1F38] line-clamp-1 mb-1">${facility.name}</h4>
          <p class="text-xs text-slate-500 line-clamp-1 mb-2">${facility.address}</p>
          <div class="flex flex-wrap gap-1 mb-3">
            ${facility.pads.available ? `<span class="text-[10px] bg-pink-50 text-pink-700 font-semibold px-1.5 py-0.5 rounded">Pads ✓</span>` : ''}
            ${facility.water.available ? `<span class="text-[10px] bg-blue-50 text-blue-700 font-semibold px-1.5 py-0.5 rounded">Water ✓</span>` : ''}
            ${facility.changingSpace.available ? `<span class="text-[10px] bg-slate-100 text-slate-700 font-semibold px-1.5 py-0.5 rounded">Changing ✓</span>` : ''}
          </div>
          <button onclick="window.FlowFind.openFacilityDetails('${facility.id}')" 
            class="w-full py-1.5 bg-[#0F1F38] hover:bg-[#1A3258] text-white rounded-lg text-xs font-medium text-center transition-colors">
            View Details & Directions
          </button>
        </div>
      `;
      marker.bindPopup(popupHtml);
      state.markers[facility.id] = marker;
    });
  }

  function renderFacilitiesList() {
    const listContainer = document.getElementById('facilities-list-cards');
    const countBadge = document.getElementById('facilities-count-badge');
    if (!listContainer) return;

    const filtered = getFilteredFacilities();
    if (countBadge) {
      countBadge.textContent = `${filtered.length} places found`;
    }

    if (filtered.length === 0) {
      listContainer.innerHTML = `
        <div class="text-center py-12 px-4 bg-white rounded-2xl border border-dashed border-slate-200">
          <div class="w-12 h-12 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center mx-auto mb-3">
            <i data-lucide="map-pin-off" class="w-6 h-6"></i>
          </div>
          <h3 class="font-bold text-slate-800 text-base mb-1">No facilities match your filters</h3>
          <p class="text-sm text-slate-500 mb-4">Try clearing filters or broadening your search term.</p>
          <button onclick="window.FlowFind.resetFilters()" class="px-4 py-2 bg-[#0F1F38] text-white rounded-xl text-xs font-semibold hover:bg-[#1A3258]">
            Reset all filters
          </button>
        </div>
      `;
      if (window.lucide) lucide.createIcons();
      return;
    }

    listContainer.innerHTML = filtered.map(f => {
      const isSaved = state.savedFacilityIds.has(f.id);
      const isSelected = state.selectedFacilityId === f.id;
      const isPending = f.pendingVerification;

      return `
        <div class="facility-card bg-white p-4 rounded-2xl border ${isSelected ? 'active-selected' : 'border-slate-200'} cursor-pointer relative"
             onclick="window.FlowFind.selectFacility('${f.id}')" id="card-${f.id}">
          
          <div class="flex items-start justify-between gap-2 mb-1.5">
            <div class="flex items-center gap-2">
              <span class="inline-flex items-center gap-1 text-xs font-bold text-[#0F1F38] bg-[#F1F5F9] px-2.5 py-1 rounded-full">
                <i data-lucide="navigation" class="w-3 h-3 text-[#C94C7A]"></i>
                ${f.distance} away
              </span>
              <span class="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold ${f.isOpen ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'}">
                ${f.openStatus}
              </span>
              ${isPending ? `<span class="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-700 border border-amber-200">Pending verification</span>` : ''}
            </div>

            <button onclick="event.stopPropagation(); window.FlowFind.toggleSave('${f.id}')" 
              class="p-1.5 text-slate-400 hover:text-[#C94C7A] hover:bg-pink-50 rounded-lg transition"
              title="${isSaved ? 'Remove from saved' : 'Save place'}">
              <i data-lucide="bookmark" class="w-4 h-4 ${isSaved ? 'fill-[#C94C7A] text-[#C94C7A]' : ''}"></i>
            </button>
          </div>

          <h3 class="font-bold text-[#0F1F38] text-base leading-tight mb-1">${f.name}</h3>
          <p class="text-xs text-slate-500 mb-3 flex items-center gap-1">
            <i data-lucide="map-pin" class="w-3.5 h-3.5 text-slate-400 shrink-0"></i>
            <span class="truncate">${f.address}</span>
          </p>

          <!-- Available Facilities Chips -->
          <div class="flex flex-wrap items-center gap-1.5 mb-3">
            <span class="badge-tag ${f.pads.available ? 'bg-pink-50 text-pink-800 border border-pink-100' : 'bg-slate-100 text-slate-400'}">
              Pads ${f.pads.available ? `✓ (${f.pads.priceType})` : '✕'}
            </span>
            <span class="badge-tag ${f.water.available ? 'bg-blue-50 text-blue-800 border border-blue-100' : 'bg-slate-100 text-slate-400'}">
              Water ${f.water.available ? '✓' : '✕'}
            </span>
            <span class="badge-tag ${f.changingSpace.available ? 'bg-slate-100 text-slate-800' : 'bg-slate-100 text-slate-400'}">
              Changing Space ${f.changingSpace.available ? '✓' : '✕'}
            </span>
            <span class="badge-tag ${f.disposal.available ? 'bg-slate-100 text-slate-800' : 'bg-slate-100 text-slate-400'}">
              Disposal ${f.disposal.available ? '✓' : '✕'}
            </span>
          </div>

          <!-- Footer Info & Verification -->
          <div class="flex items-center justify-between pt-2 border-t border-slate-100 text-xs text-slate-500">
            <div class="flex items-center gap-1">
              <i data-lucide="check-circle-2" class="w-3.5 h-3.5 text-teal-600"></i>
              <span>Verified ${f.verifiedAgo}</span>
            </div>
            <button onclick="event.stopPropagation(); window.FlowFind.openFacilityDetails('${f.id}')"
              class="text-[#0F1F38] hover:text-[#C94C7A] font-bold flex items-center gap-1 py-1 px-2 hover:bg-pink-50 rounded-lg transition">
              Details & Directions <i data-lucide="chevron-right" class="w-3.5 h-3.5"></i>
            </button>
          </div>
        </div>
      `;
    }).join('');

    if (window.lucide) lucide.createIcons();
  }

  function selectFacility(facilityId, panMap = true) {
    state.selectedFacilityId = facilityId;
    const facility = state.facilities.find(f => f.id === facilityId);
    if (!facility) return;

    if (panMap && state.map) {
      state.map.setView([facility.lat, facility.lng], 16, { animate: true });
      if (state.markers[facilityId]) {
        state.markers[facilityId].openPopup();
      }
    }

    // Highlight card in list
    document.querySelectorAll('.facility-card').forEach(card => card.classList.remove('active-selected'));
    const activeCard = document.getElementById(`card-${facilityId}`);
    if (activeCard) {
      activeCard.classList.add('active-selected');
      activeCard.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }

  // --- SCREEN 3: FACILITY DETAILS VIEW ---
  function renderFacilityDetails(facilityId) {
    const facility = state.facilities.find(f => f.id === facilityId);
    const container = document.getElementById('facility-details-content');
    if (!container || !facility) return;

    const isSaved = state.savedFacilityIds.has(facility.id);

    container.innerHTML = `
      <!-- Back Navigation Header -->
      <div class="mb-4 flex items-center justify-between">
        <button onclick="window.FlowFind.navigateTo('map')" 
          class="inline-flex items-center gap-2 text-sm font-semibold text-[#0F1F38] hover:text-[#C94C7A] bg-white px-3 py-1.5 rounded-xl border border-slate-200 shadow-sm transition">
          <i data-lucide="arrow-left" class="w-4 h-4"></i> Back to map
        </button>
        <div class="flex items-center gap-2">
          <button onclick="window.FlowFind.toggleSave('${facility.id}')" 
            class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:border-pink-300 hover:text-[#C94C7A] shadow-sm transition">
            <i data-lucide="bookmark" class="w-4 h-4 ${isSaved ? 'fill-[#C94C7A] text-[#C94C7A]' : ''}"></i>
            ${isSaved ? 'Saved' : 'Save Place'}
          </button>
          <button onclick="window.FlowFind.openReportModal('${facility.id}')" 
            class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-rose-600 hover:bg-rose-50 shadow-sm transition">
            <i data-lucide="flag" class="w-4 h-4"></i> Report
          </button>
        </div>
      </div>

      <!-- Main Facility Details Card -->
      <div class="bg-white rounded-3xl border border-slate-200 p-6 md:p-8 shadow-sm mb-6">
        
        <!-- Header Banner -->
        <div class="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-slate-100">
          <div>
            <div class="flex flex-wrap items-center gap-2 mb-2">
              <span class="inline-flex items-center gap-1 text-xs font-bold text-[#0F1F38] bg-[#F1F5F9] px-3 py-1 rounded-full">
                <i data-lucide="navigation" class="w-3.5 h-3.5 text-[#C94C7A]"></i>
                ${facility.distance} away
              </span>
              <span class="inline-flex items-center gap-1 text-xs font-semibold text-emerald-800 bg-emerald-50 px-3 py-1 rounded-full">
                <span class="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                ${facility.openStatus}
              </span>
              <span class="text-xs font-medium text-slate-500 bg-slate-100 px-2.5 py-1 rounded-full">
                ${facility.category}
              </span>
            </div>
            <h1 class="text-2xl md:text-3xl font-extrabold text-[#0F1F38] tracking-tight mb-2">${facility.name}</h1>
            <p class="text-slate-600 text-sm flex items-center gap-1.5">
              <i data-lucide="map-pin" class="w-4 h-4 text-slate-400 shrink-0"></i>
              ${facility.address}
            </p>
          </div>

          <div class="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <button onclick="window.FlowFind.openDirections('${facility.id}')" 
              class="px-6 py-3.5 bg-[#0F1F38] hover:bg-[#1A3258] text-white rounded-2xl font-bold text-sm shadow-md hover:shadow-lg flex items-center justify-center gap-2 transition">
              <i data-lucide="map" class="w-4 h-4 text-[#F58DB5]"></i>
              Get Directions
            </button>
          </div>
        </div>

        <!-- Verification Highlight Box -->
        <div class="mt-6 p-4 rounded-2xl bg-gradient-to-r from-[#FDF2F6] to-white border border-[#F9A8C7]/40 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div class="flex items-center gap-3">
            <div class="w-10 h-10 rounded-xl bg-white shadow-sm border border-pink-100 flex items-center justify-center text-[#C94C7A]">
              <i data-lucide="shield-check" class="w-6 h-6"></i>
            </div>
            <div>
              <h4 class="font-bold text-sm text-[#0F1F38]">Verified ${facility.verifiedAgo}</h4>
              <p class="text-xs text-slate-600">Information confirmed by <strong class="text-slate-900">${facility.verifiedUsersCount} community members</strong>.</p>
            </div>
          </div>
          <button onclick="window.FlowFind.verifyFacility('${facility.id}')" 
            class="px-4 py-2 bg-white hover:bg-pink-50 text-[#C94C7A] border border-[#F9A8C7] rounded-xl text-xs font-bold shadow-sm transition flex items-center gap-1.5 shrink-0">
            <i data-lucide="check" class="w-3.5 h-3.5"></i>
            ${facility.isUserVerified ? '✓ You verified this' : 'I can confirm this facility'}
          </button>
        </div>

        <!-- Hygiene Facilities Matrix -->
        <div class="mt-8">
          <h3 class="text-lg font-bold text-[#0F1F38] mb-4 flex items-center gap-2">
            <i data-lucide="sparkles" class="w-5 h-5 text-[#C94C7A]"></i>
            Facility Breakdown & Amenities
          </h3>

          <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
            
            <!-- Pads Availability -->
            <div class="p-4 rounded-2xl border ${facility.pads.available ? 'border-pink-200 bg-pink-50/30' : 'border-slate-200 bg-slate-50/50'}">
              <div class="flex items-center justify-between mb-2">
                <span class="font-bold text-sm text-[#0F1F38] flex items-center gap-2">
                  <i data-lucide="package" class="w-4 h-4 text-[#C94C7A]"></i>
                  Pads & Period Products
                </span>
                <span class="text-xs font-bold px-2 py-0.5 rounded-full ${facility.pads.available ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-700'}">
                  ${facility.pads.available ? `Available (${facility.pads.priceType})` : 'Not Available'}
                </span>
              </div>
              <p class="text-xs text-slate-600 leading-relaxed">${facility.pads.description}</p>
            </div>

            <!-- Private Changing Space -->
            <div class="p-4 rounded-2xl border ${facility.changingSpace.available ? 'border-slate-200 bg-white' : 'border-slate-200 bg-slate-50/50'}">
              <div class="flex items-center justify-between mb-2">
                <span class="font-bold text-sm text-[#0F1F38] flex items-center gap-2">
                  <i data-lucide="lock" class="w-4 h-4 text-blue-600"></i>
                  Private Changing Space
                </span>
                <span class="text-xs font-bold px-2 py-0.5 rounded-full ${facility.changingSpace.available ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-700'}">
                  ${facility.changingSpace.available ? 'Yes · Private' : 'No'}
                </span>
              </div>
              <p class="text-xs text-slate-600 leading-relaxed">${facility.changingSpace.description}</p>
            </div>

            <!-- Running Water -->
            <div class="p-4 rounded-2xl border ${facility.water.available ? 'border-slate-200 bg-white' : 'border-slate-200 bg-slate-50/50'}">
              <div class="flex items-center justify-between mb-2">
                <span class="font-bold text-sm text-[#0F1F38] flex items-center gap-2">
                  <i data-lucide="droplet" class="w-4 h-4 text-sky-500"></i>
                  Running Water & Jet Spray
                </span>
                <span class="text-xs font-bold px-2 py-0.5 rounded-full ${facility.water.available ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-700'}">
                  ${facility.water.available ? 'Available' : 'No'}
                </span>
              </div>
              <p class="text-xs text-slate-600 leading-relaxed">${facility.water.description}</p>
            </div>

            <!-- Disposal Bins -->
            <div class="p-4 rounded-2xl border ${facility.disposal.available ? 'border-slate-200 bg-white' : 'border-slate-200 bg-slate-50/50'}">
              <div class="flex items-center justify-between mb-2">
                <span class="font-bold text-sm text-[#0F1F38] flex items-center gap-2">
                  <i data-lucide="trash-2" class="w-4 h-4 text-slate-600"></i>
                  Sanitary Disposal Bin
                </span>
                <span class="text-xs font-bold px-2 py-0.5 rounded-full ${facility.disposal.available ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-700'}">
                  ${facility.disposal.available ? 'Available' : 'No'}
                </span>
              </div>
              <p class="text-xs text-slate-600 leading-relaxed">${facility.disposal.description}</p>
            </div>

            <!-- Handwashing Facilities -->
            <div class="p-4 rounded-2xl border ${facility.handwash.available ? 'border-slate-200 bg-white' : 'border-slate-200 bg-slate-50/50'}">
              <div class="flex items-center justify-between mb-2">
                <span class="font-bold text-sm text-[#0F1F38] flex items-center gap-2">
                  <i data-lucide="hand" class="w-4 h-4 text-teal-600"></i>
                  Handwashing & Soap
                </span>
                <span class="text-xs font-bold px-2 py-0.5 rounded-full ${facility.handwash.available ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-700'}">
                  ${facility.handwash.available ? 'Available' : 'No'}
                </span>
              </div>
              <p class="text-xs text-slate-600 leading-relaxed">${facility.handwash.description}</p>
            </div>

            <!-- Accessibility & Hours -->
            <div class="p-4 rounded-2xl border border-slate-200 bg-slate-50/60">
              <div class="flex items-center justify-between mb-2">
                <span class="font-bold text-sm text-[#0F1F38] flex items-center gap-2">
                  <i data-lucide="clock" class="w-4 h-4 text-slate-600"></i>
                  Hours & Access
                </span>
                <span class="text-xs font-bold text-slate-700">
                  ${facility.hours}
                </span>
              </div>
              <p class="text-xs text-slate-600 leading-relaxed">${facility.accessibility}</p>
            </div>

          </div>
        </div>

        <!-- Action CTAs Bottom Row -->
        <div class="mt-8 pt-6 border-t border-slate-100 flex flex-wrap items-center justify-between gap-4">
          <div class="flex items-center gap-2 text-xs text-slate-500">
            <i data-lucide="info" class="w-4 h-4 text-slate-400"></i>
            <span>Cleanliness score: <strong class="text-slate-800">${facility.cleanlinessRating} / 5.0</strong> based on verified community check-ins.</span>
          </div>
          <div class="flex items-center gap-3">
            <button onclick="window.FlowFind.openReportModal('${facility.id}')" 
              class="px-4 py-2.5 text-xs font-bold text-rose-600 hover:bg-rose-50 rounded-xl transition">
              Report incorrect information
            </button>
            <button onclick="window.FlowFind.openDirections('${facility.id}')" 
              class="px-5 py-2.5 bg-[#0F1F38] hover:bg-[#1A3258] text-white rounded-xl text-xs font-bold shadow transition flex items-center gap-1.5">
              <i data-lucide="navigation" class="w-3.5 h-3.5 text-[#F58DB5]"></i>
              Start Navigation
            </button>
          </div>
        </div>

      </div>
    `;

    if (window.lucide) lucide.createIcons();
  }

  function verifyFacility(facilityId) {
    const facility = state.facilities.find(f => f.id === facilityId);
    if (!facility) return;

    if (facility.isUserVerified) {
      showToast("You have already verified this facility today.", "info");
      return;
    }

    facility.isUserVerified = true;
    facility.verifiedUsersCount += 1;
    facility.verifiedAgo = "Just now";
    state.stats.placesVerified += 1;
    state.stats.helpfulVotes += 1;

    // Log to user contributions
    state.userContributions.unshift({
      id: facility.id,
      name: facility.name,
      type: "Verified Stock & Access",
      status: "Active & Verified",
      date: "Just now",
      votes: 1
    });

    persistState();
    renderFacilityDetails(facilityId);
    showToast(`✓ Thank you! You verified ${facility.name}.`, "success");
  }

  // --- SCREEN 4: "I NEED HELP NOW" EMERGENCY FLOW ---
  function setupUrgentHelpListeners() {
    const toggleBtns = document.querySelectorAll('.urgent-need-btn');
    toggleBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        const need = btn.getAttribute('data-need');
        state.urgentNeeds[need] = !state.urgentNeeds[need];
        btn.classList.toggle('active-urgent', state.urgentNeeds[need]);

        // Visual update on checkbox/button
        const checkIcon = btn.querySelector('.check-indicator');
        if (checkIcon) {
          checkIcon.classList.toggle('bg-[#0F1F38]', state.urgentNeeds[need]);
          checkIcon.classList.toggle('border-slate-300', !state.urgentNeeds[need]);
          checkIcon.classList.toggle('text-white', state.urgentNeeds[need]);
        }
      });
    });

    const findBtn = document.getElementById('urgent-find-matching-btn');
    if (findBtn) {
      findBtn.addEventListener('click', () => {
        executeUrgentHelp();
      });
    }
  }

  function executeUrgentHelp() {
    // Check if at least one option selected
    const selectedKeys = Object.keys(state.urgentNeeds).filter(k => state.urgentNeeds[k]);
    if (selectedKeys.length === 0) {
      showToast("Please select at least one hygiene requirement.", "error");
      return;
    }

    // Filter facilities that strictly satisfy ALL chosen requirements
    const matching = state.facilities.filter(f => {
      if (state.urgentNeeds.pads && !f.pads.available) return false;
      if (state.urgentNeeds.changing && !f.changingSpace.available) return false;
      if (state.urgentNeeds.water && !f.water.available) return false;
      if (state.urgentNeeds.disposal && !f.disposal.available) return false;
      return true;
    }).sort((a, b) => a.distanceMeters - b.distanceMeters);

    if (matching.length === 0) {
      showToast("No exact match found with all selections. Showing nearest facilities with pads.", "warning");
      state.activeFilter = 'pads';
    } else {
      // Pick closest match
      const bestMatch = matching[0];
      state.selectedFacilityId = bestMatch.id;
      showToast(`Found ${matching.length} matching places! Nearest is ${bestMatch.name} (${bestMatch.distance}).`, "success");
    }

    // Switch to Map Screen and center on the best match
    navigateTo('map');
    if (matching.length > 0) {
      selectFacility(matching[0].id, true);
    }
  }

  // --- SCREEN 5: ADD A PLACE LOGIC ---
  function setupAddPlaceListeners() {
    const useLocBtn = document.getElementById('add-use-current-location-btn');
    const locationInput = document.getElementById('add-place-location-input');
    const form = document.getElementById('add-facility-form');

    if (useLocBtn && locationInput) {
      useLocBtn.addEventListener('click', () => {
        locationInput.value = "Current Location (40.7549, -73.9840) · Near Times Square & 44th St";
        showToast("📍 Attached your current GPS coordinates", "info");
      });
    }

    if (form) {
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        submitNewFacility();
      });
    }
  }

  function submitNewFacility() {
    const nameInput = document.getElementById('add-place-name-input');
    const locationInput = document.getElementById('add-place-location-input');
    const categoryInput = document.getElementById('add-place-category');
    const hoursInput = document.getElementById('add-place-hours');
    const notesInput = document.getElementById('add-place-notes');

    // Facilities Checkboxes
    const hasPads = document.getElementById('facility-check-pads')?.checked || false;
    const hasChanging = document.getElementById('facility-check-changing')?.checked || false;
    const hasWater = document.getElementById('facility-check-water')?.checked || false;
    const hasDisposal = document.getElementById('facility-check-disposal')?.checked || false;
    const hasHandwash = document.getElementById('facility-check-handwash')?.checked || false;

    // Pad Price radio
    const priceRadio = document.querySelector('input[name="pads-pricing"]:checked')?.value || 'Free';

    if (!nameInput.value.trim() || !locationInput.value.trim()) {
      showToast("Please enter both Place Name and Location.", "error");
      return;
    }

    const newId = `fac-user-${Date.now()}`;
    // Generate slight random offset from current location for realistic map placement
    const latOffset = (Math.random() - 0.5) * 0.006;
    const lngOffset = (Math.random() - 0.5) * 0.006;

    const newFacility = {
      id: newId,
      name: nameInput.value.trim(),
      category: categoryInput?.value || "Civic Point",
      address: locationInput.value.trim(),
      lat: state.userLocation.lat + latOffset,
      lng: state.userLocation.lng + lngOffset,
      distance: "220 m",
      distanceMeters: 220,
      openStatus: "Open now",
      hours: hoursInput?.value || "Open 24 Hours",
      isOpen: true,
      pendingVerification: true,
      pads: {
        available: hasPads,
        priceType: priceRadio,
        description: hasPads ? `User added: ${priceRadio} pads available.` : "No pads confirmed yet."
      },
      changingSpace: {
        available: hasChanging,
        description: hasChanging ? "Private lockable changing area reported." : "No changing space."
      },
      water: {
        available: hasWater,
        description: hasWater ? "Clean running water available." : "No running water."
      },
      disposal: {
        available: hasDisposal,
        description: hasDisposal ? "Sanitary waste disposal bin available." : "No disposal bin reported."
      },
      handwash: {
        available: hasHandwash,
        description: hasHandwash ? "Handwashing facilities available." : "No handwash."
      },
      accessibility: notesInput?.value.trim() || "Community submitted facility. Verification in progress.",
      cleanlinessRating: 4.5,
      verifiedAgo: "Pending verification",
      verifiedUsersCount: 1,
      verifiedStatus: "Pending verification",
      isUserVerified: true,
      saved: false,
      directions: [
        { step: 1, text: "Head toward the main entrance", dist: "100 m" },
        { step: 2, text: "Follow signs for restroom area", dist: "120 m" }
      ]
    };

    // Add to facilities state
    state.facilities.unshift(newFacility);
    state.stats.placesAdded += 1;

    // Add to user contributions
    state.userContributions.unshift({
      id: newId,
      name: newFacility.name,
      type: "Added New Point",
      status: "Pending Community Review",
      date: "Just now",
      votes: 1
    });

    persistState();

    // Show modal / toast with explicit message
    const successModal = document.getElementById('submission-success-modal');
    if (successModal) {
      successModal.classList.remove('hidden');
    } else {
      showToast("✓ Facility submitted! This place will be visible after community verification.", "success");
      navigateTo('map');
    }

    // Reset form
    document.getElementById('add-facility-form').reset();
  }

  // --- SCREEN 6: COMMUNITY / PROFILE LOGIC ---
  function renderCommunityScreen() {
    // Update stats counters
    const countVerified = document.getElementById('profile-stat-verified');
    const countAdded = document.getElementById('profile-stat-added');
    const countVotes = document.getElementById('profile-stat-votes');

    if (countVerified) countVerified.textContent = state.stats.placesVerified;
    if (countAdded) countAdded.textContent = state.stats.placesAdded;
    if (countVotes) countVotes.textContent = state.stats.helpfulVotes;

    // Render Contributions
    const contribsContainer = document.getElementById('profile-contributions-list');
    if (contribsContainer) {
      if (state.userContributions.length === 0) {
        contribsContainer.innerHTML = `<p class="text-sm text-slate-500 py-4">No contributions yet. Add or verify a facility to start your civic badge!</p>`;
      } else {
        contribsContainer.innerHTML = state.userContributions.map(c => `
          <div class="flex items-center justify-between p-4 bg-white rounded-2xl border border-slate-200">
            <div>
              <h4 class="font-bold text-sm text-[#0F1F38]">${c.name}</h4>
              <p class="text-xs text-slate-500">${c.type} · <span class="text-slate-400">${c.date}</span></p>
            </div>
            <div class="flex items-center gap-2">
              <span class="px-2.5 py-1 rounded-full text-xs font-semibold ${c.status.includes('Pending') ? 'bg-amber-50 text-amber-700 border border-amber-200' : 'bg-emerald-50 text-emerald-700 border border-emerald-200'}">
                ${c.status}
              </span>
            </div>
          </div>
        `).join('');
      }
    }

    // Render Saved Places
    const savedContainer = document.getElementById('profile-saved-list');
    if (savedContainer) {
      const savedFacilities = state.facilities.filter(f => state.savedFacilityIds.has(f.id));
      if (savedFacilities.length === 0) {
        savedContainer.innerHTML = `<p class="text-sm text-slate-500 py-4">No saved places yet. Tap the bookmark icon on any facility to save it for quick access.</p>`;
      } else {
        savedContainer.innerHTML = savedFacilities.map(f => `
          <div class="flex items-center justify-between p-4 bg-white rounded-2xl border border-slate-200 cursor-pointer hover:border-pink-300 transition"
               onclick="window.FlowFind.openFacilityDetails('${f.id}')">
            <div>
              <h4 class="font-bold text-sm text-[#0F1F38]">${f.name}</h4>
              <p class="text-xs text-slate-500">${f.distance} away · ${f.openStatus} · Pads: ${f.pads.priceType}</p>
            </div>
            <button onclick="event.stopPropagation(); window.FlowFind.openDirections('${f.id}')" 
              class="px-3 py-1.5 bg-[#0F1F38] hover:bg-[#1A3258] text-white text-xs font-semibold rounded-xl transition">
              Directions
            </button>
          </div>
        `).join('');
      }
    }

    // Render City Verification Feed
    const feedContainer = document.getElementById('profile-activity-feed');
    if (feedContainer) {
      feedContainer.innerHTML = window.RECENT_ACTIVITY.map(item => `
        <div class="flex items-start gap-3 py-2.5 border-b border-slate-100 last:border-0 text-xs">
          <div class="w-6 h-6 rounded-full bg-slate-100 flex items-center justify-center text-slate-600 font-bold shrink-0 mt-0.5">
            ${item.user.charAt(0)}
          </div>
          <div class="flex-1">
            <span class="font-bold text-slate-800">${item.user}</span> ${item.action} at <span class="font-semibold text-[#0F1F38]">${item.place}</span>
            <div class="text-[10px] text-slate-400">${item.time}</div>
          </div>
        </div>
      `).join('');
    }

    if (window.lucide) lucide.createIcons();
  }

  // --- MODALS: DIRECTIONS, REPORTING, AND SUCCESS ---
  function openDirections(facilityId) {
    const facility = state.facilities.find(f => f.id === facilityId);
    if (!facility) return;

    state.activeDirectionsFacility = facility;
    const modal = document.getElementById('directions-modal');
    if (!modal) return;

    // Fill details
    document.getElementById('directions-facility-name').textContent = facility.name;
    document.getElementById('directions-facility-address').textContent = facility.address;
    document.getElementById('directions-summary-meta').textContent = `~4 min walk (${facility.distance}) · Open now`;

    const stepsContainer = document.getElementById('directions-steps-list');
    if (stepsContainer && facility.directions) {
      stepsContainer.innerHTML = facility.directions.map((step, idx) => `
        <div class="flex items-start gap-3 relative pb-4 last:pb-0">
          ${idx < facility.directions.length - 1 ? `<div class="absolute left-3.5 top-6 bottom-0 w-0.5 bg-slate-200"></div>` : ''}
          <div class="w-7 h-7 rounded-full bg-[#0F1F38] text-white flex items-center justify-center font-bold text-xs shrink-0 z-10">
            ${step.step}
          </div>
          <div class="flex-1 text-xs">
            <p class="font-semibold text-slate-800 leading-snug">${step.text}</p>
            <span class="text-[11px] text-slate-400">${step.dist}</span>
          </div>
        </div>
      `).join('');
    }

    modal.classList.remove('hidden');

    // Also draw route on map
    drawDirectionsRoute(facility);

    if (window.lucide) lucide.createIcons();
  }

  function closeDirections() {
    const modal = document.getElementById('directions-modal');
    if (modal) modal.classList.add('hidden');
    if (state.routePolyline && state.map) {
      state.map.removeLayer(state.routePolyline);
      state.routePolyline = null;
    }
  }

  function drawDirectionsRoute(facility) {
    if (!state.map) return;
    if (state.routePolyline) {
      state.map.removeLayer(state.routePolyline);
    }

    // Walking path from user location to facility
    const latlngs = [
      [state.userLocation.lat, state.userLocation.lng],
      [state.userLocation.lat + (facility.lat - state.userLocation.lat) * 0.4, state.userLocation.lng],
      [facility.lat, state.userLocation.lng],
      [facility.lat, facility.lng]
    ];

    state.routePolyline = L.polyline(latlngs, {
      color: '#C94C7A',
      weight: 5,
      opacity: 0.85,
      dashArray: '8, 8',
      className: 'route-line'
    }).addTo(state.map);

    state.map.fitBounds(L.latLngBounds(latlngs), { padding: [60, 60] });
  }

  function setupReportModalListeners() {
    const reportForm = document.getElementById('report-facility-form');
    if (reportForm) {
      reportForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const reason = document.getElementById('report-reason-select')?.value;
        const details = document.getElementById('report-details-textarea')?.value;

        showToast("✓ Thank you. Your report has been submitted for community review.", "success");
        closeReportModal();
        reportForm.reset();
      });
    }
  }

  function openReportModal(facilityId) {
    const facility = state.facilities.find(f => f.id === facilityId);
    if (!facility) return;

    const modal = document.getElementById('report-modal');
    const nameEl = document.getElementById('report-facility-title');
    if (nameEl) nameEl.textContent = `Report issue: ${facility.name}`;
    if (modal) modal.classList.remove('hidden');
  }

  function closeReportModal() {
    const modal = document.getElementById('report-modal');
    if (modal) modal.classList.add('hidden');
  }

  // --- FILTERS & SEARCH LISTENERS ---
  function setupFilterListeners() {
    const filterButtons = document.querySelectorAll('.filter-chip-btn');
    filterButtons.forEach(btn => {
      btn.addEventListener('click', () => {
        const filter = btn.getAttribute('data-filter');
        state.activeFilter = filter;

        // Visual toggle
        filterButtons.forEach(b => {
          b.classList.remove('bg-[#0F1F38]', 'text-white', 'border-[#0F1F38]');
          b.classList.add('bg-white', 'text-slate-700', 'border-slate-200');
        });
        btn.classList.remove('bg-white', 'text-slate-700', 'border-slate-200');
        btn.classList.add('bg-[#0F1F38]', 'text-white', 'border-[#0F1F38]');

        renderFacilitiesList();
        updateMapMarkers();
      });
    });
  }

  function setupSearchListener() {
    const searchInput = document.getElementById('map-search-input');
    if (!searchInput) return;

    searchInput.addEventListener('input', (e) => {
      state.searchQuery = e.target.value;
      renderFacilitiesList();
      updateMapMarkers();
    });
  }

  function resetFilters() {
    state.activeFilter = 'all';
    state.searchQuery = '';
    const searchInput = document.getElementById('map-search-input');
    if (searchInput) searchInput.value = '';

    const filterButtons = document.querySelectorAll('.filter-chip-btn');
    filterButtons.forEach(b => {
      if (b.getAttribute('data-filter') === 'all') {
        b.classList.add('bg-[#0F1F38]', 'text-white', 'border-[#0F1F38]');
        b.classList.remove('bg-white', 'text-slate-700', 'border-slate-200');
      } else {
        b.classList.remove('bg-[#0F1F38]', 'text-white', 'border-[#0F1F38]');
        b.classList.add('bg-white', 'text-slate-700', 'border-slate-200');
      }
    });

    renderFacilitiesList();
    updateMapMarkers();
  }

  // --- SAVING BOOKMARKS ---
  function toggleSave(facilityId) {
    if (state.savedFacilityIds.has(facilityId)) {
      state.savedFacilityIds.delete(facilityId);
      showToast("Removed from saved places", "info");
    } else {
      state.savedFacilityIds.add(facilityId);
      showToast("Saved place to your bookmarks", "success");
    }
    persistState();

    if (state.currentScreen === 'map') {
      renderFacilitiesList();
    } else if (state.currentScreen === 'details') {
      renderFacilityDetails(facilityId);
    } else if (state.currentScreen === 'community') {
      renderCommunityScreen();
    }
  }

  // --- NAVIGATION LISTENERS ---
  function setupNavigationListeners() {
    document.querySelectorAll('[data-nav]').forEach(el => {
      el.addEventListener('click', (e) => {
        e.preventDefault();
        const targetScreen = el.getAttribute('data-nav');
        navigateTo(targetScreen);
      });
    });

    // Special handler for hero "Use my current location"
    const heroLocBtn = document.getElementById('hero-use-location-btn');
    if (heroLocBtn) {
      heroLocBtn.addEventListener('click', () => {
        showToast("📍 Located your current position near Bryant Park / Times Square", "info");
        setTimeout(() => {
          if (state.map && state.userMarker) {
            state.map.setView([state.userLocation.lat, state.userLocation.lng], 16);
            state.userMarker.openPopup();
          }
        }, 200);
      });
    }

    // Mobile nav bar toggle if present
    const mobileMenuBtn = document.getElementById('mobile-menu-toggle');
    const mobileMenu = document.getElementById('mobile-menu-dropdown');
    if (mobileMenuBtn && mobileMenu) {
      mobileMenuBtn.addEventListener('click', () => {
        mobileMenu.classList.toggle('hidden');
      });
    }
  }

  // --- DEVICE PREVIEW TOGGLE (DESKTOP / MOBILE FRAME) ---
  function setupDeviceToggleListeners() {
    const desktopBtn = document.getElementById('preview-mode-desktop');
    const mobileBtn = document.getElementById('preview-mode-mobile');
    const appWrapper = document.getElementById('app-viewport-wrapper');

    if (!desktopBtn || !mobileBtn || !appWrapper) return;

    desktopBtn.addEventListener('click', () => {
      state.deviceMode = 'desktop';
      desktopBtn.classList.add('bg-white', 'shadow-sm', 'text-slate-900');
      desktopBtn.classList.remove('text-slate-500');
      mobileBtn.classList.remove('bg-white', 'shadow-sm', 'text-slate-900');
      mobileBtn.classList.add('text-slate-500');

      appWrapper.classList.remove('max-w-[420px]', 'mx-auto', 'border-x', 'border-slate-300', 'shadow-2xl', 'rounded-3xl', 'my-4', 'overflow-hidden');
      if (state.map) state.map.invalidateSize();
    });

    mobileBtn.addEventListener('click', () => {
      state.deviceMode = 'mobile';
      mobileBtn.classList.add('bg-white', 'shadow-sm', 'text-slate-900');
      mobileBtn.classList.remove('text-slate-500');
      desktopBtn.classList.remove('bg-white', 'shadow-sm', 'text-slate-900');
      desktopBtn.classList.add('text-slate-500');

      appWrapper.classList.add('max-w-[420px]', 'mx-auto', 'border-x', 'border-slate-300', 'shadow-2xl', 'rounded-3xl', 'my-4', 'overflow-hidden');
      if (state.map) state.map.invalidateSize();
    });
  }

  // --- TOAST NOTIFICATIONS ---
  function showToast(message, type = 'info') {
    const container = document.getElementById('toast-container');
    if (!container) return;

    const toast = document.createElement('div');
    const bgColors = {
      success: 'bg-[#0F1F38] text-white border-teal-500',
      error: 'bg-rose-900 text-white border-rose-500',
      warning: 'bg-amber-900 text-white border-amber-500',
      info: 'bg-[#0F1F38] text-white border-pink-400'
    };

    toast.className = `flex items-center gap-2.5 px-4 py-3 rounded-2xl shadow-xl border text-xs font-medium animate-fade-in ${bgColors[type] || bgColors.info}`;
    toast.innerHTML = `
      <span class="w-2 h-2 rounded-full ${type === 'success' ? 'bg-[#F58DB5]' : 'bg-white'}"></span>
      <span class="flex-1">${message}</span>
      <button class="opacity-70 hover:opacity-100 ml-2 text-xs">✕</button>
    `;

    toast.querySelector('button').addEventListener('click', () => toast.remove());
    container.appendChild(toast);

    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateY(-10px)';
      toast.style.transition = 'all 0.3s ease';
      setTimeout(() => toast.remove(), 300);
    }, 4000);
  }

  // --- GLOBAL EXPORTS ---
  window.FlowFind = {
    init,
    navigateTo,
    selectFacility,
    openFacilityDetails: (id) => navigateTo('details', id),
    verifyFacility,
    toggleSave,
    openDirections,
    closeDirections,
    openReportModal,
    closeReportModal,
    resetFilters,
    showToast
  };

  // Launch on DOM ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

})();
