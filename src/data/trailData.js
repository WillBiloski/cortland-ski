// Trail and lift data mirroring greekpeak.net/ski-ride/current-conditions/
// The app fetches live data from the site via a CORS proxy and falls back to this snapshot.

export const DIFFICULTY = {
  GREEN: 'green',
  BLUE: 'blue',
  BLACK: 'black',
  DOUBLE_BLACK: 'double_black',
};

// Snapshot from greekpeak.net — last captured from the conditions page
export const TRAIL_SNAPSHOT = {
  updatedAt: 'Tue, 1/6 1:47pm',
  snowDepthNatural: '5-9"',
  snowDepthSnowmaking: '28-56"',
  newSnow24hr: '0"',
  weather: 'Cloudy',
  surface: 'MG, PP',
  daysOpen: 34,
  inspectionTime: '12:00 PM',
};

export const LIFT_SNAPSHOT = [
  { name: 'Visions Express', dayOpen: '10:00 AM', nightClose: '9:00 PM', status: 'open' },
  { name: 'Lift 3', dayOpen: '9:30 AM', nightClose: '9:00 PM', status: 'open' },
  { name: 'Lift 4', dayOpen: '10:30 AM', nightClose: '8:30 PM', status: 'open' },
  { name: 'Magic Carpet', dayOpen: '9:45 AM', nightClose: '8:00 PM', status: 'open' },
  { name: 'Boardwalk', dayOpen: '9:45 AM', nightClose: '8:30 PM', status: 'open' },
  { name: 'Lift 1', dayOpen: null, nightClose: null, status: 'closed' },
  { name: 'Lift 2', dayOpen: null, nightClose: null, status: 'closed' },
  { name: 'Lift 5', dayOpen: null, nightClose: null, status: 'closed' },
];

export const TRAIL_SNAPSHOT_LIST = [
  // Beginner (Green)
  { name: 'Alpha', difficulty: DIFFICULTY.GREEN, dayOpen: true, nightOpen: true, surface: 'MG,PP', groomed: true },
  { name: 'Castor', difficulty: DIFFICULTY.GREEN, dayOpen: true, nightOpen: true, surface: 'MG,PP', groomed: true },
  { name: 'Castor Connection', difficulty: DIFFICULTY.GREEN, dayOpen: true, nightOpen: true, surface: 'MG,PP', groomed: true },
  { name: 'Castor Lower', difficulty: DIFFICULTY.GREEN, dayOpen: true, nightOpen: true, surface: 'MG,PP', groomed: true },
  { name: 'Crisaen Way', difficulty: DIFFICULTY.GREEN, dayOpen: false, nightOpen: false, surface: '', groomed: false },
  { name: 'East Alpha', difficulty: DIFFICULTY.GREEN, dayOpen: true, nightOpen: true, surface: 'MG,PP', groomed: true },
  { name: 'East Meadow', difficulty: DIFFICULTY.GREEN, dayOpen: true, nightOpen: true, surface: 'MG,PP', groomed: true },
  { name: 'Epicurus Way', difficulty: DIFFICULTY.GREEN, dayOpen: true, nightOpen: true, surface: 'MG,PP', groomed: true },
  { name: 'Karyatis Way', difficulty: DIFFICULTY.GREEN, dayOpen: true, nightOpen: true, surface: 'MG,PP', groomed: true },
  { name: 'Lambi', difficulty: DIFFICULTY.GREEN, dayOpen: true, nightOpen: true, surface: 'MG,PP', groomed: true },
  { name: 'Ligo', difficulty: DIFFICULTY.GREEN, dayOpen: true, nightOpen: true, surface: 'MG,PP', groomed: true },
  { name: 'Lower Arcadian Gate', difficulty: DIFFICULTY.GREEN, dayOpen: false, nightOpen: false, surface: '', groomed: false },
  { name: 'Lower Pollux', difficulty: DIFFICULTY.GREEN, dayOpen: true, nightOpen: true, surface: 'MG,PP', groomed: true },
  { name: 'Lower Poseidon', difficulty: DIFFICULTY.GREEN, dayOpen: true, nightOpen: false, surface: 'MG,PP', groomed: true },
  { name: 'Marathon', difficulty: DIFFICULTY.GREEN, dayOpen: true, nightOpen: true, surface: 'MG,PP', groomed: true },
  { name: 'Meadow', difficulty: DIFFICULTY.GREEN, dayOpen: true, nightOpen: true, surface: 'MG,PP', groomed: true },
  { name: 'Platonic', difficulty: DIFFICULTY.GREEN, dayOpen: true, nightOpen: true, surface: 'MG,PP', groomed: true },
  { name: 'Platonic Lower', difficulty: DIFFICULTY.GREEN, dayOpen: true, nightOpen: true, surface: 'MG,PP', groomed: true },
  { name: 'Upper Mars Hill', difficulty: DIFFICULTY.GREEN, dayOpen: true, nightOpen: false, surface: 'MG,PP', groomed: false },
  { name: 'Upper Poseidon', difficulty: DIFFICULTY.GREEN, dayOpen: true, nightOpen: false, surface: 'MG,PP', groomed: false },
  { name: 'Zephyr', difficulty: DIFFICULTY.GREEN, dayOpen: false, nightOpen: false, surface: '', groomed: false },
  // Intermediate (Blue)
  { name: "Cristy's Run", difficulty: DIFFICULTY.BLUE, dayOpen: true, nightOpen: true, surface: 'MG,PP', groomed: true },
  { name: 'Elysian Fields', difficulty: DIFFICULTY.BLUE, dayOpen: true, nightOpen: true, surface: 'MG,PP', groomed: true },
  { name: 'Keres', difficulty: DIFFICULTY.BLUE, dayOpen: true, nightOpen: false, surface: 'PP,BS,TC', groomed: false },
  { name: 'Lower Atlas', difficulty: DIFFICULTY.BLUE, dayOpen: true, nightOpen: false, surface: 'PP,TC', groomed: false },
  { name: 'Lower Electra', difficulty: DIFFICULTY.BLUE, dayOpen: true, nightOpen: false, surface: 'PP', groomed: false },
  { name: 'Lower Thanatos', difficulty: DIFFICULTY.BLUE, dayOpen: true, nightOpen: false, surface: 'PP,TC', groomed: false },
  { name: 'Lower Zeus', difficulty: DIFFICULTY.BLUE, dayOpen: true, nightOpen: true, surface: 'MG,PP', groomed: true },
  { name: 'Mars Hill', difficulty: DIFFICULTY.BLUE, dayOpen: false, nightOpen: false, surface: '', groomed: false },
  { name: 'Mars Hill Connection', difficulty: DIFFICULTY.BLUE, dayOpen: false, nightOpen: false, surface: '', groomed: false },
  { name: 'Medusa', difficulty: DIFFICULTY.BLUE, dayOpen: true, nightOpen: false, surface: 'MG,PP', groomed: false },
  { name: 'Stoic', difficulty: DIFFICULTY.BLUE, dayOpen: true, nightOpen: true, surface: 'MG,PP', groomed: true },
  { name: 'Thantos', difficulty: DIFFICULTY.BLUE, dayOpen: true, nightOpen: false, surface: 'PP,TC', groomed: false },
  { name: 'Trojan', difficulty: DIFFICULTY.BLUE, dayOpen: true, nightOpen: true, surface: 'MG,PP', groomed: true },
  { name: 'Upper Arcadian Gate', difficulty: DIFFICULTY.BLUE, dayOpen: false, nightOpen: false, surface: '', groomed: false },
  { name: 'Upper Pollux', difficulty: DIFFICULTY.BLUE, dayOpen: false, nightOpen: false, surface: '', groomed: false },
  // Expert (Black Diamond)
  { name: "Aesop's Glade", difficulty: DIFFICULTY.BLACK, dayOpen: true, nightOpen: false, surface: 'PP,BS,TC', groomed: false },
  { name: 'Alcmene', difficulty: DIFFICULTY.BLACK, dayOpen: true, nightOpen: true, surface: 'MG,PP', groomed: true },
  { name: 'Alcmene Lower', difficulty: DIFFICULTY.BLACK, dayOpen: true, nightOpen: true, surface: 'MG,PP', groomed: true },
  { name: 'Alsos Glade', difficulty: DIFFICULTY.BLACK, dayOpen: false, nightOpen: false, surface: '', groomed: false },
  { name: 'Arethusa Way', difficulty: DIFFICULTY.BLACK, dayOpen: false, nightOpen: false, surface: '', groomed: false },
  { name: 'Atlas', difficulty: DIFFICULTY.BLACK, dayOpen: true, nightOpen: false, surface: 'PP,TC', groomed: false },
  { name: 'Down & Dirty', difficulty: DIFFICULTY.BLACK, dayOpen: true, nightOpen: false, surface: 'PP,TC', groomed: false },
  { name: 'Electra', difficulty: DIFFICULTY.BLACK, dayOpen: true, nightOpen: false, surface: 'PP', groomed: false },
  { name: 'Iliad', difficulty: DIFFICULTY.BLACK, dayOpen: true, nightOpen: true, surface: 'MG,PP', groomed: true },
  { name: 'Khione', difficulty: DIFFICULTY.BLACK, dayOpen: false, nightOpen: false, surface: '', groomed: false },
  { name: 'Middle Pollux', difficulty: DIFFICULTY.BLACK, dayOpen: false, nightOpen: false, surface: '', groomed: false },
  { name: 'Odyssey', difficulty: DIFFICULTY.BLACK, dayOpen: true, nightOpen: true, surface: 'MG,PP', groomed: true },
  { name: 'Trident', difficulty: DIFFICULTY.BLACK, dayOpen: true, nightOpen: false, surface: 'PP,TC', groomed: false },
  { name: 'Trident Lower', difficulty: DIFFICULTY.BLACK, dayOpen: true, nightOpen: false, surface: 'PP,TC', groomed: false },
  { name: "Wendy's Way", difficulty: DIFFICULTY.BLACK, dayOpen: true, nightOpen: true, surface: 'MG,PP', groomed: true },
  { name: 'Zeus', difficulty: DIFFICULTY.BLACK, dayOpen: true, nightOpen: true, surface: 'PP', groomed: false },
  // Double Black Diamond
  { name: 'Hercules', difficulty: DIFFICULTY.DOUBLE_BLACK, dayOpen: true, nightOpen: false, surface: 'PP', groomed: false },
  { name: 'Labyrinth Glade', difficulty: DIFFICULTY.DOUBLE_BLACK, dayOpen: true, nightOpen: false, surface: 'PP,TC', groomed: false },
  { name: 'Nemesis', difficulty: DIFFICULTY.DOUBLE_BLACK, dayOpen: false, nightOpen: false, surface: '', groomed: false },
  { name: 'Olympian', difficulty: DIFFICULTY.DOUBLE_BLACK, dayOpen: true, nightOpen: false, surface: 'PP,BS,TC', groomed: false },
  { name: 'Spartan', difficulty: DIFFICULTY.DOUBLE_BLACK, dayOpen: false, nightOpen: false, surface: '', groomed: false },
];

// Surface condition abbreviation legend from the site
export const SURFACE_KEY = {
  BS: 'Bare spots',
  CL: 'Closed',
  CO: 'Corn',
  FG: 'Frozen granular',
  HP: 'Hard pack',
  IP: 'Ice patches',
  IS: 'Icy surface',
  LG: 'Loose granular',
  O: 'Open',
  P: 'Powder',
  PP: 'Packed powder',
  SC: 'Spring conditions',
  SM: 'Snowmaking',
  TC: 'Thin cover',
  V: 'Variable',
  WG: 'Wet granular',
  WP: 'Wet powder',
  MG: 'Machine groomed',
};

// Weekly specials from greekpeak.net/ski-ride/
export const WEEKLY_SPECIALS = [
  {
    day: 'Monday',
    title: 'Red Jug Pub College Night',
    detail: '$26 night tickets + ½-price wings',
    starts: 'Begins January 5, 2026',
  },
  {
    day: 'Tuesday',
    title: '$48 Lift Tickets',
    detail: '$48 lift tickets all day long',
    starts: 'Begins January 6, 2026',
  },
  {
    day: 'Thursday',
    title: 'MasterTrax (Ages 45+)',
    detail: '8-week program · Thursdays at 10:00 AM · 1.5-hour lesson',
    starts: 'Skills-focused program for skiers 45+',
  },
  {
    day: 'Thursday',
    title: 'Ladies Night',
    detail: '8-week program · Thursdays at 6:30 PM · 90-minute lesson',
    starts: 'Everyone welcome',
  },
];
