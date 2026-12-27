// Every number the page shows comes from here, next to its source.
// Sources were opened and checked on 26 December 2026.
window.OTS_DATA = {
  earth: {
    equatorialRadiusKm: 6378.137,
    solarDayHours: 24,
    source: "https://nssdc.gsfc.nasa.gov/planetary/factsheet/earthfact.html",
    sourceName: "NASA"
  },
  // Every run starts this long before sunset, and time runs this much faster
  // than real life (15 minutes a second). Our own choices, not measurements.
  minutesBeforeSunset: 60,
  timeSpeedUp: 900,
  vehicles: [
    { id: "walk", hold: "Hold to walk", label: "Walk", kmh: 5, kept: "Walking", going: "Walking west, very determined\u2026", verdict: "All that walking bought you {time}." },
    { id: "bike", hold: "Hold to cycle", label: "Bike", kmh: 20, kept: "The bike", going: "Pedalling like you mean it\u2026", verdict: "Strong legs. {time} of bonus sun." },
    { id: "car", hold: "Hold to drive", label: "Car", kmh: 130, kept: "The car", going: "Driving straight into the glare\u2026", verdict: "{time} more sun. Fuel not included." },
    { id: "train", hold: "Hold to ride the train", label: "Train", kmh: 300, kept: "The train", going: "Riding west. Mind the sun.", verdict: "{time} more. Or one train delay." },
    { id: "airliner", hold: "Hold to fly", label: "Jet", kmh: 900, source: "https://en.wikipedia.org/wiki/Cruise_phase", sourceName: "Mach 0.85", kept: "The jet", going: "Flying west. Snacks cost extra.", verdict: "{time} more. It still sets. Rude." },
    { id: "concorde", hold: "Hold to fly Concorde", label: "Concorde", kmh: 2180, source: "https://www.flightradar24.com/blog/aircraft-stories/need-for-speed-the-concorde-story/", sourceName: "Mach 2.04", kept: "Concorde", going: "Supersonic. Hold on to your drink.", verdict: "{time} more. So close." }
  ],
  // The bonus round. Trolley and chair speeds are our own guesses.
  silly: [
    { id: "trolley", hold: "Hold to push the trolley", label: "Shopping trolley", kmh: 6, kept: "The trolley", going: "One wheel disagrees.", verdict: "{time} more. The wheel still squeaks." },
    { id: "chair", hold: "Hold to roll the chair", label: "Office chair", kmh: 10, kept: "The chair", going: "Rolling west. HR has been told.", verdict: "{time} more, from an office chair." },
    { id: "cheetah", hold: "Hold on to the cheetah", label: "Cheetah", kmh: 93, source: "https://ui.adsabs.harvard.edu/abs/2013Natur.498..185W", sourceName: "Nature, 2013", kept: "The cheetah", going: "Riding a cheetah. Unwise.", verdict: "{time} more. The cheetah needs a nap." }
  ],
  // Loaded only when someone opens the city search.
  cities: "cities.js?v=cbae7333",
  citiesSource: "https://www.geonames.org/",
  // "Teleport me" picks one of these: name and latitude, from GeoNames.
  teleport: [
    ["Singapore", 1.3], ["Nairobi", -1.3], ["Lima", -12], ["Mumbai", 19.1],
    ["Mexico City", 19.4], ["Cairo", 30.1], ["Cape Town", -33.9], ["Sydney", -33.9],
    ["Buenos Aires", -34.6], ["Tokyo", 35.7], ["New York", 40.7], ["Rome", 41.9],
    ["London", 51.5], ["Oslo", 59.9], ["Anchorage", 61.2], ["Reykjavik", 64.1]
  ],
  latitudeSource: "https://data.iana.org/time-zones/tzdb/zone.tab"
};
