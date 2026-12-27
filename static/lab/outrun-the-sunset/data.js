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
  // than real life (10 minutes a second). Our own choices, not measurements.
  minutesBeforeSunset: 60,
  timeSpeedUp: 600,
  vehicles: [
    { id: "walk", hold: "Hold to walk", label: "Walk", kmh: 5, kept: "Walking", going: "Walking west" },
    { id: "bike", hold: "Hold to cycle", label: "Bike", kmh: 20, kept: "The bike", going: "Cycling west" },
    { id: "car", hold: "Hold to drive", label: "Car", kmh: 130, kept: "The car", going: "Driving west" },
    { id: "train", hold: "Hold to ride the train", label: "Train", kmh: 300, kept: "The train", going: "Riding west" },
    { id: "airliner", hold: "Hold to fly", label: "Jet", kmh: 900, source: "https://en.wikipedia.org/wiki/Cruise_phase", sourceName: "Mach 0.85", kept: "The jet", going: "Flying west" },
    { id: "concorde", hold: "Hold to fly Concorde", label: "Concorde", kmh: 2180, source: "https://www.flightradar24.com/blog/aircraft-stories/need-for-speed-the-concorde-story/", sourceName: "Mach 2.04", kept: "Concorde", going: "Flying west" }
  ],
  eclipse: {
    minutes: 74,
    year: 1973,
    source: "https://en.wikipedia.org/wiki/1973_Concorde_eclipse_flight"
  },
  // Loaded only when someone opens the city search.
  cities: "cities.js?v=cbae7333",
  citiesSource: "https://www.geonames.org/",
  // Real places for "somewhere silly": name and latitude, from GeoNames.
  silly: [
    ["Hell, Norway", 63.4], ["Batman, Turkey", 37.9], ["Surprise, Arizona", 33.6], ["Okay, Oklahoma", 35.9],
    ["Truth or Consequences, New Mexico", 33.1], ["Peculiar, Missouri", 38.7], ["Santa Claus, Indiana", 38.1],
    ["Silly, Belgium", 50.6], ["Cool, California", 38.9], ["Man, Ivory Coast", 7.4], ["Normal, Illinois", 40.5],
    ["Toast, North Carolina", 36.5], ["Sandwich, Illinois", 41.6], ["Wagga Wagga, Australia", -35.1]
  ],
  latitudeSource: "https://data.iana.org/time-zones/tzdb/zone.tab"
};
