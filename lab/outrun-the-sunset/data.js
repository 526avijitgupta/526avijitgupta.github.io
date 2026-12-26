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
    { id: "walk", label: "Walk", kmh: 5, noun: "walking", kept: "Walking", going: "Walking west" },
    { id: "bike", label: "Bike", kmh: 20, noun: "a bike", kept: "The bike", going: "Cycling west" },
    { id: "car", label: "Car", kmh: 130, noun: "a car", kept: "The car", going: "Driving west" },
    { id: "train", label: "Train", kmh: 300, noun: "a train", kept: "The train", going: "Riding west" },
    { id: "airliner", label: "Jet", kmh: 900, source: "https://en.wikipedia.org/wiki/Cruise_phase", sourceName: "Mach 0.85", noun: "a jet", kept: "The jet", going: "Flying west" },
    { id: "concorde", label: "Concorde", kmh: 2180, source: "https://www.flightradar24.com/blog/aircraft-stories/need-for-speed-the-concorde-story/", sourceName: "Mach 2.04", noun: "Concorde", kept: "Concorde", going: "Flying west" }
  ],
  eclipse: {
    minutes: 74,
    year: 1973,
    source: "https://en.wikipedia.org/wiki/1973_Concorde_eclipse_flight"
  },
  latitudeSource: "https://data.iana.org/time-zones/tzdb/zone.tab"
};
