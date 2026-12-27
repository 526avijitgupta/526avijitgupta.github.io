// Every number the page shows comes from here, next to its source.
// Sources were opened and checked on 26 December 2026.
window.OTS_DATA = {
  earth: {
    equatorialRadiusKm: 6378.137,
    solarDayHours: 24,
    source: "https://nssdc.gsfc.nasa.gov/planetary/factsheet/earthfact.html",
    sourceName: "NASA"
  },
  // Every run starts this long before sunset. "seconds" is how long each one is
  // held: short when little changes. Our own choices, not measurements.
  minutesBeforeSunset: 60,
  vehicles: [
    { id: "walk", seconds: 2, hold: "Hold to walk", label: "Walk", kmh: 5, kept: "Walking", going: "The sun is not particularly concerned.", verdict: "All that walking. The Earth barely noticed." },
    { id: "bike", seconds: 2, hold: "Hold to cycle", label: "Bike", kmh: 20, kept: "The bike", going: "Professional cyclist. Amateur astronomer.", verdict: "Strong legs. Unimpressed planet." },
    { id: "car", seconds: 2, hold: "Hold to drive", label: "Car", kmh: 130, kept: "The car", going: "The speed limit was not designed for this.", verdict: "Fuel not included." },
    { id: "train", seconds: 2, hold: "Hold to ride the train", label: "Train", kmh: 300, kept: "The train", going: "Assuming the train actually showed up.", verdict: "Or roughly one train delay." },
    { id: "airliner", seconds: 3.5, hold: "Hold to fly", label: "Jet", kmh: 900, source: "https://en.wikipedia.org/wiki/Cruise_phase", sourceName: "Mach 0.85", kept: "The jet", going: "Finally, a reasonable attempt.", verdict: "It still sets. Rude." },
    { id: "concorde", seconds: 4, hold: "Hold to fly Concorde", label: "Concorde", kmh: 2180, source: "https://www.flightradar24.com/blog/aircraft-stories/need-for-speed-the-concorde-story/", sourceName: "Mach 2.04", kept: "Concorde", going: "Supersonic. Hold on to your drink.", verdict: "So close." }
  ],
  // The bonus round. Trolley, chair and racing-car speeds are illustrative guesses.
  silly: [
    { id: "trolley", seconds: 2, hold: "Hold to push the trolley", label: "Shopping trolley", kmh: 6, kept: "The trolley", going: "One wheel disagrees.", verdict: "The wheel still squeaks." },
    { id: "chair", seconds: 2, hold: "Hold to roll the chair", label: "Office chair", kmh: 10, kept: "The chair", going: "Rolling west. HR has been told.", verdict: "This is what working from home has led to." },
    { id: "cheetah", seconds: 2, hold: "Hold on to the cheetah", label: "Cheetah", kmh: 93, source: "https://ui.adsabs.harvard.edu/abs/2013Natur.498..185W", sourceName: "Nature, 2013", kept: "The cheetah", going: "Riding a cheetah. Unwise.", verdict: "The cheetah needs a nap." },
    { id: "racecar", seconds: 2, hold: "Hold to race", label: "F1 car", kmh: 350, kept: "The F1 car", going: "A very long straight. No pit stops.", verdict: "The tyres would like a word." }
  ],
  // Loaded only when someone opens the city search.
  cities: "cities.js?v=cbae7333",
  citiesSource: "https://www.geonames.org/",
  // "Teleport me" picks one of these: name and latitude, from GeoNames.
  teleport: [
    ["Singapore", 1.3], ["Nairobi", -1.3], ["Lima", -12], ["Mumbai", 19.1],
    ["Mexico City", 19.4], ["Cairo", 30.1], ["Cape Town", -33.9], ["Sydney", -33.9],
    ["Buenos Aires", -34.6], ["Tokyo", 35.7], ["New York", 40.7], ["Rome", 41.9],
    ["London", 51.5], ["Oslo", 59.9], ["Anchorage", 61.2], ["Reykjavik", 64.1], ["Tromsø", 69.65]
  ],
  tromsoSource: "https://www.geonames.org/3133895/tromso.html",
  challenges: [
    { name: "Singapore", lat: 1.3, hint: "Hard mode" },
    { name: "Berlin", lat: 52.5, hint: "Middle ground" },
    { name: "Reykjavík", lat: 64.1, hint: "Surprisingly easy" },
    { name: "Tromsø", lat: 69.65, hint: "Suspiciously easy" }
  ],
  latitudeSource: "https://data.iana.org/time-zones/tzdb/zone.tab"
};

