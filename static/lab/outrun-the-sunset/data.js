// Every number the page shows comes from here, next to its source.
// Sources were opened and checked on 26 December 2026.
window.OTS_DATA = {
  earth: {
    equatorialRadiusKm: 6378.137,
    solarDayHours: 24,
    source: "https://nssdc.gsfc.nasa.gov/planetary/factsheet/earthfact.html",
    sourceName: "NASA"
  },
  // How fast time runs on screen. Our own choice, not a measurement.
  timeSpeedUp: 480,
  vehicles: [
    { id: "walk", label: "Walk", kmh: 5, subject: "Walking", icon: "M13 3.5a1.6 1.6 0 1 1 0 3.2 1.6 1.6 0 0 1 0-3.2M12.5 8l-1.2 6 3.2 2.8.8 4.7M11.3 14l-2.8 6.5M12.3 9.2l-3.6 1.6-.7 3M12.6 9.4l2 2.8 2.9.9" },
    { id: "bike", label: "Bike", kmh: 20, subject: "Cycling", icon: "M6 13a4 4 0 1 1 0 8 4 4 0 0 1 0-8M18 13a4 4 0 1 1 0 8 4 4 0 0 1 0-8M6 17l4-7h6l-4 7zM10 10L8.8 7.5h-2M16 10l2 7M16 10l-1-3h2.5" },
    { id: "car", label: "Car", kmh: 130, subject: "Driving", icon: "M3 17v-4.5L5.5 7h13l2.5 5.500V17zM3 12.500h18M7 17v2.500M17 17v2.500M6.500 15h1M16.500 15h1" },
    { id: "train", label: "Train", kmh: 300, subject: "On a high-speed train", icon: "M7 3h10a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2M5 10h14M8.500 14h1M14.500 14h1M9 18l-2.500 3.500M15 18l2.500 3.500" },
    { id: "airliner", label: "Jet", kmh: 900, subject: "In an airliner", source: "https://en.wikipedia.org/wiki/Cruise_phase", sourceName: "Mach 0.85", icon: "M12 2.500c1 0 1.500 1.200 1.500 3V9l8 5v2l-8-2.500V18l2.500 2v1.500L12 20.500l-4 1V20l2.500-2v-4.500L2.500 16v-2l8-5V5.500c0-1.800.500-3 1.500-3z" },
    { id: "concorde", label: "Concorde", kmh: 2180, subject: "On Concorde", source: "https://www.flightradar24.com/blog/aircraft-stories/need-for-speed-the-concorde-story/", sourceName: "Mach 2.04", icon: "M12 1.500l1.200 6 .3 4 7 8v1.500l-7-1.500-.5 3h-2l-.5-3-7 1.500v-1.500l7-8 .3-4z" }
  ],
  eclipse: {
    minutes: 74,
    year: 1973,
    source: "https://en.wikipedia.org/wiki/1973_Concorde_eclipse_flight"
  },
  latitudeSource: "https://data.iana.org/time-zones/tzdb/zone.tab"
};
