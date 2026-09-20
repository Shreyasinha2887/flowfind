// FlowFind Prototype - Sample Facilities Dataset
// Prototype & demonstration data for safe menstrual hygiene facility finder

window.INITIAL_FACILITIES = [
  {
    id: "fac-1",
    name: "Railway Station – Women’s Facility",
    category: "Transit Hub",
    address: "Concourse Level B, Platform 3-4 Corridor, Central Terminal",
    lat: 40.7527,
    lng: -73.9772,
    distance: "350 m",
    distanceMeters: 350,
    openStatus: "Open now",
    hours: "Open 24 Hours",
    isOpen: true,
    pads: {
      available: true,
      priceType: "Free", // "Free", "Paid", "None", "Unknown"
      description: "Organic pads & regular tampons stocked in wall dispenser near mirror (no coins needed)."
    },
    changingSpace: {
      available: true,
      description: "Full-height lockable cubicle with bench, bag hook, shelf, and full-length mirror."
    },
    water: {
      available: true,
      description: "Continuous running water sink and sanitary jet bidet spray."
    },
    disposal: {
      available: true,
      description: "Touchless foot-pedal sanitary disposal bin with sealed antibacterial liners."
    },
    handwash: {
      available: true,
      description: "Sensor foam soap dispensers, paper towels, and warm air dryers."
    },
    accessibility: "Wheelchair accessible, wide door, step-free access, 24/7 security guard adjacent.",
    cleanlinessRating: 4.8,
    verifiedAgo: "2 hours ago",
    verifiedUsersCount: 4,
    verifiedStatus: "High confidence",
    isUserVerified: false,
    saved: false,
    directions: [
      { step: 1, text: "Head east toward Central Terminal Main Concourse", dist: "120 m" },
      { step: 2, text: "Enter through Entrance C and take escalator to Level B", dist: "80 m" },
      { step: 3, text: "Turn right past the Information Booth toward Platform 3-4", dist: "100 m" },
      { step: 4, text: "The dedicated hygiene facility is on your left with well-lit signage", dist: "50 m" }
    ]
  },
  {
    id: "fac-2",
    name: "Central Metro Concourse – West Wing",
    category: "Subway & Transit",
    address: "West Exit 4, Beneath 8th Avenue & 42nd St",
    lat: 40.7570,
    lng: -73.9890,
    distance: "520 m",
    distanceMeters: 520,
    openStatus: "Open now",
    hours: "5:30 AM – 11:30 PM",
    isOpen: true,
    pads: {
      available: true,
      priceType: "Free",
      description: "Complimentary emergency pad dispenser maintained by Metro Wellness Team."
    },
    changingSpace: {
      available: true,
      description: "Two dedicated private changing stalls with fold-down changing table and hooks."
    },
    water: {
      available: true,
      description: "Running water washbasins with high pressure."
    },
    disposal: {
      available: true,
      description: "Covered sanitary disposal receptacles beside each toilet."
    },
    handwash: {
      available: true,
      description: "Antibacterial soap and automatic hand dryer."
    },
    accessibility: "Elevator access from street level, tactile paving, emergency pull cord inside.",
    cleanlinessRating: 4.5,
    verifiedAgo: "4 hours ago",
    verifiedUsersCount: 7,
    verifiedStatus: "High confidence",
    isUserVerified: false,
    saved: false,
    directions: [
      { step: 1, text: "Walk west on 42nd Street toward 8th Avenue", dist: "250 m" },
      { step: 2, text: "Take West Concourse subway entrance (or elevator)", dist: "150 m" },
      { step: 3, text: "Pass turnstile zone (restrooms accessible before fare gates)", dist: "70 m" },
      { step: 4, text: "Located directly next to the Station Master office", dist: "50 m" }
    ]
  },
  {
    id: "fac-3",
    name: "City Central Library – 2nd Floor Restroom Suite",
    category: "Public Civic Building",
    address: "476 5th Ave (2nd Floor Humanities Wing)",
    lat: 40.7532,
    lng: -73.9822,
    distance: "420 m",
    distanceMeters: 420,
    openStatus: "Open now",
    hours: "9:00 AM – 8:00 PM",
    isOpen: true,
    pads: {
      available: true,
      priceType: "Free",
      description: "Period equity basket on vanity counter + emergency supply at Reference Desk."
    },
    changingSpace: {
      available: true,
      description: "Quiet, spacious changing area with comfortable seating bench outside stalls."
    },
    water: {
      available: true,
      description: "Deep sink with warm and cold water, filtered drinking bottle refill station outside."
    },
    disposal: {
      available: true,
      description: "Metal sanitary disposal bins emptied twice daily by library facilities."
    },
    handwash: {
      available: true,
      description: "Gentle unscented soap, paper towels, and quiet dryers."
    },
    accessibility: "ADA compliant elevator, wide turning radius, sensory-friendly low lighting.",
    cleanlinessRating: 4.9,
    verifiedAgo: "1 hour ago",
    verifiedUsersCount: 9,
    verifiedStatus: "High confidence",
    isUserVerified: true,
    saved: true,
    directions: [
      { step: 1, text: "Enter through the main arches on 5th Avenue", dist: "150 m" },
      { step: 2, text: "Take central marble staircase or elevator to Floor 2", dist: "120 m" },
      { step: 3, text: "Follow signs for Period-Friendly Restroom Wing near Room 217", dist: "150 m" }
    ]
  },
  {
    id: "fac-4",
    name: "Civic Community Health Center – Ground Floor",
    category: "Healthcare & Clinic",
    address: "320 West 46th St (Public Atrium)",
    lat: 40.7602,
    lng: -73.9885,
    distance: "780 m",
    distanceMeters: 780,
    openStatus: "Open now",
    hours: "7:00 AM – 7:00 PM",
    isOpen: true,
    pads: {
      available: true,
      priceType: "Free",
      description: "Medical-grade pads, tampons, and heating patches available free at triage counter."
    },
    changingSpace: {
      available: true,
      description: "Private lockable single-occupancy wellness room with privacy latch."
    },
    water: {
      available: true,
      description: "Medical grade scrub sink with pedal control, hand spray, warm water."
    },
    disposal: {
      available: true,
      description: "Biohazard and sanitary pedal bins, sanitized continuously."
    },
    handwash: {
      available: true,
      description: "Hospital grade sanitizing handwash and disposable linen towels."
    },
    accessibility: "Fully accessible entrance, automatic sliding doors, emergency response nurse on site.",
    cleanlinessRating: 5.0,
    verifiedAgo: "30 mins ago",
    verifiedUsersCount: 12,
    verifiedStatus: "Very high confidence",
    isUserVerified: false,
    saved: false,
    directions: [
      { step: 1, text: "Walk north on 8th Ave, turn left onto W 46th St", dist: "450 m" },
      { step: 2, text: "Enter Civic Health main entrance; no appointment needed for restrooms", dist: "200 m" },
      { step: 3, text: "Atrium wellness room is directly right of the reception lobby", dist: "130 m" }
    ]
  },
  {
    id: "fac-5",
    name: "Grand Central Galleria – Restroom Lounge 3",
    category: "Shopping & Dining",
    address: "Level 3, East Galleria near Food Terrace",
    lat: 40.7512,
    lng: -73.9750,
    distance: "890 m",
    distanceMeters: 890,
    openStatus: "Open now",
    hours: "10:00 AM – 10:00 PM",
    isOpen: true,
    pads: {
      available: true,
      priceType: "Free",
      description: "Automated complimentary hygiene vending unit (tap phone or press button)."
    },
    changingSpace: {
      available: true,
      description: "Spacious private changing suites with vanity mirror, dimmable light, and hanger."
    },
    water: {
      available: true,
      description: "Modern sensor faucet with temperature regulation."
    },
    disposal: {
      available: true,
      description: "Automatic sensor disposal receptacles in each cubicle."
    },
    handwash: {
      available: true,
      description: "Luxury botanical handwash and warm microfiber dryers."
    },
    accessibility: "Step-free mall elevators, family lounge attached, attendant stationed outside.",
    cleanlinessRating: 4.7,
    verifiedAgo: "5 hours ago",
    verifiedUsersCount: 6,
    verifiedStatus: "High confidence",
    isUserVerified: false,
    saved: false,
    directions: [
      { step: 1, text: "Walk southeast to Galleria Main Entrance", dist: "500 m" },
      { step: 2, text: "Take East Wing escalators up to Level 3", dist: "250 m" },
      { step: 3, text: "Restroom lounge is situated behind the Terrace Cafe", dist: "140 m" }
    ]
  },
  {
    id: "fac-6",
    name: "University Student Union – Level 1 Hub",
    category: "Campus & Public",
    address: "55 West 44th St (Main Campus Union)",
    lat: 40.7552,
    lng: -73.9840,
    distance: "310 m",
    distanceMeters: 310,
    openStatus: "Open now",
    hours: "Open 24 Hours",
    isOpen: true,
    pads: {
      available: true,
      priceType: "Free",
      description: "Student Government Free Period Project cabinet, always stocked with pads & tampons."
    },
    changingSpace: {
      available: true,
      description: "Gender-inclusive single-stall privacy suites with secure keycode/push lock."
    },
    water: {
      available: true,
      description: "Clean porcelain sink with cold/warm water control and bidet hose."
    },
    disposal: {
      available: true,
      description: "Regularly emptied stainless steel hygiene bins."
    },
    handwash: {
      available: true,
      description: "Moisturizing hand soap and eco hand dryers."
    },
    accessibility: "Ramp entrance on 44th St, power doors, public access during day.",
    cleanlinessRating: 4.6,
    verifiedAgo: "25 mins ago",
    verifiedUsersCount: 15,
    verifiedStatus: "Very high confidence",
    isUserVerified: true,
    saved: true,
    directions: [
      { step: 1, text: "Walk towards 44th Street between 5th & 6th Avenues", dist: "180 m" },
      { step: 2, text: "Enter glass doors of Student Union", dist: "80 m" },
      { step: 3, text: "Hygiene hub is situated in the main lobby to the left of the info desk", dist: "50 m" }
    ]
  },
  {
    id: "fac-7",
    name: "Riverside Public Park Pavilion",
    category: "Public Park",
    address: "Bryant Park North Pavilion, 42nd St",
    lat: 40.7538,
    lng: -73.9835,
    distance: "460 m",
    distanceMeters: 460,
    openStatus: "Open now",
    hours: "7:00 AM – 9:00 PM",
    isOpen: true,
    pads: {
      available: false,
      priceType: "None",
      description: "No pads in dispenser currently (reported out of stock yesterday)."
    },
    changingSpace: {
      available: true,
      description: "Clean civic restroom with private stalls and fresh flowers."
    },
    water: {
      available: true,
      description: "Running water basin."
    },
    disposal: {
      available: true,
      description: "Sanitary disposal bin provided."
    },
    handwash: {
      available: true,
      description: "Liquid soap dispensers and electric dryers."
    },
    accessibility: "Ground level, ramp access, park attendant on duty.",
    cleanlinessRating: 4.4,
    verifiedAgo: "7 hours ago",
    verifiedUsersCount: 3,
    verifiedStatus: "Moderate confidence",
    isUserVerified: false,
    saved: false,
    directions: [
      { step: 1, text: "Head towards Bryant Park north terrace on 42nd St", dist: "300 m" },
      { step: 2, text: "Walk past the fountain towards the stone pavilion", dist: "110 m" },
      { step: 3, text: "Attended public facility entrance is under the portico", dist: "50 m" }
    ]
  },
  {
    id: "fac-8",
    name: "Civic Square Community Cafe & Cowork",
    category: "Community Cafe",
    address: "108 West 43rd St",
    lat: 40.7562,
    lng: -73.9858,
    distance: "290 m",
    distanceMeters: 290,
    openStatus: "Open now",
    hours: "6:30 AM – 9:30 PM",
    isOpen: true,
    pads: {
      available: true,
      priceType: "Free",
      description: "Aunt Flow organic pad dispenser in all individual gender-neutral restrooms."
    },
    changingSpace: {
      available: true,
      description: "Single-occupancy private lockable room, warm ambient lighting, large counter."
    },
    water: {
      available: true,
      description: "Hot/cold water sink and modern bidet attachment."
    },
    disposal: {
      available: true,
      description: "Covered hygienic bin with biodegradable liners."
    },
    handwash: {
      available: true,
      description: "Local artisan castile soap and recycled paper towels."
    },
    accessibility: "Street level access, wide door, welcoming staff (no purchase required for restroom).",
    cleanlinessRating: 4.9,
    verifiedAgo: "45 mins ago",
    verifiedUsersCount: 11,
    verifiedStatus: "Very high confidence",
    isUserVerified: false,
    saved: false,
    directions: [
      { step: 1, text: "Turn onto 43rd St between 6th & Broadway", dist: "160 m" },
      { step: 2, text: "Look for the green canopy of Civic Cafe", dist: "80 m" },
      { step: 3, text: "Restrooms are located down the hall past the espresso counter", dist: "50 m" }
    ]
  }
];

window.USER_CONTRIBUTIONS = [
  {
    id: "fac-6",
    name: "University Student Union – Level 1 Hub",
    type: "Verified Facility",
    status: "Active & Verified",
    date: "Yesterday",
    votes: 18
  },
  {
    id: "fac-3",
    name: "City Central Library – 2nd Floor Restroom Suite",
    type: "Verified Stock",
    status: "Active & Verified",
    date: "3 days ago",
    votes: 24
  },
  {
    id: "fac-contrib-1",
    name: "St. Jude Community Hall – Family Room",
    type: "Added New Place",
    status: "Community Verified",
    date: "1 week ago",
    votes: 6
  }
];

window.RECENT_ACTIVITY = [
  { user: "Maya R.", action: "Verified pads restocked", place: "Railway Station – Women’s Facility", time: "18m ago" },
  { user: "Elena S.", action: "Confirmed clean changing room", place: "Civic Health Center", time: "42m ago" },
  { user: "Samira P. (You)", action: "Added verification stamp", place: "University Student Union", time: "1h ago" },
  { user: "Priya K.", action: "Reported pads refilled", place: "Civic Cafe Restroom", time: "2h ago" },
  { user: "Jordan T.", action: "Updated closing hours", place: "City Central Library", time: "3h ago" }
];
