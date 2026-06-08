// weatherContent.js
// All Internal Weather content: question pools, answer pools, rare slots,
// date-seeding, and template engine assembly.
// No React imports — pure JS. Safe to import anywhere.

// ─────────────────────────────────────────────
// DETERMINISTIC DATE SEED
// Same date always produces same questions/options.
// ─────────────────────────────────────────────
export function dateSeed(year, month, day) {
  return year * 10000 + month * 100 + day;
}

export function seededPick(arr, n, seed) {
  const result = [];
  const used = new Set();
  let s = seed;
  while (result.length < Math.min(n, arr.length)) {
    s = (s * 1664525 + 1013904223) & 0xffffffff;
    const idx = Math.abs(s) % arr.length;
    if (!used.has(idx)) { used.add(idx); result.push(arr[idx]); }
  }
  return result;
}

export function seededOne(arr, seed) {
  const s = (seed * 1664525 + 1013904223) & 0xffffffff;
  return arr[Math.abs(s) % arr.length];
}

// ─────────────────────────────────────────────
// CORE SLOTS
// ─────────────────────────────────────────────
export const CORE_SLOTS = [
  {
    key: "morning", icon: "🌅", label: "Morning Atmosphere",
    questions: [
      "How did the emotional weather greet you this morning?",
      "What conditions were present when you first emerged into the day?",
      "What was the atmosphere inside you at sunrise?",
      "How did the day open across your internal horizon?",
      "What kind of sky were you waking beneath?",
      "What was the first weather report from within?",
      "How would you describe the emotional climate of your morning?",
      "What air were you breathing when the day began?",
      "What settled over your landscape at first light?",
      "What conditions shaped the start of your day?",
      "What greeted you at dawn?",
      "What was moving through your skies when you woke?",
      "What tone did the morning arrive with?",
      "What kind of morning atmosphere formed overnight?",
      "How did the forecast feel upon waking?",
      "What was the climate when you first opened your eyes?",
      "How did the dawn break inside your mind today?",
      "What were the early morning conditions in your headspace?",
      "Did today greet you with warmth, chill, or stillness?",
      "What was the first weather pattern you noticed this morning?",
    ],
    options: [
      "Dense fog","Clear and calm","Soft overcast","Charged and electric","Quiet frost",
      "Low cloud cover","Golden sunrise","Thick marine layer","Bright but windy",
      "Unseasonably warm","Mist lifting slowly","Heavy humidity","Cold front arrival",
      "Still air","Early turbulence","Light drizzle","Patchy sunshine",
      "Sharp winter clarity","Restless crosswinds","Warm dawn glow","Grey but stable",
      "Gathering cloudbanks","Sudden clearing","Heavy dew","High-altitude brightness",
      "Atmospheric tension","Stagnant air","Breezy optimism","Storm remnants",
      "Calm after rainfall","A crisp, promising sunrise","Lingering night chill",
      "A sudden downpour of rushing thoughts","Dew-soaked and delicate",
      "Brisk, biting, and motivating","Heavy clouds refusing to break",
      "Soft, hazy, and slow to warm","Still stumbling in the dark",
      "A sudden unexpected gust of energy","A slow-burning quiet dawn",
      "Blanketed in fresh untouched snow",
    ],
  },
  {
    key: "pressure", icon: "🔵", label: "Pressure Systems",
    questions: [
      "What pressures shaped your day?",
      "How did the weight of things sit across your landscape?",
      "Were strong systems influencing your mood today?",
      "What was happening in the pressure field?",
      "How stable or strained did conditions feel?",
      "What forces were pushing or pulling on you?",
      "How did internal pressure behave today?",
      "What kind of atmospheric weight was present?",
      "What systems dominated the forecast?",
      "How steady were conditions beneath the surface?",
      "What was influencing your emotional barometer?",
      "Did pressure build, ease, or shift?",
      "How would you describe today's prevailing system?",
      "What currents were shaping your momentum?",
      "What forces occupied the center of the map?",
      "How did the atmosphere around you feel today?",
      "What was the barometric pressure of your mind?",
      "Did you feel weighed down, grounded, or buoyant?",
      "How would you describe the invisible weight in the air today?",
      "Where did the pressure settle in your body and mind?",
      "What weather woke up with you?",
      "How did the morning land?",
      "What was the sky like at dawn?",
      "Did you wake to frost or fire?",
      "What was the morning's first breeze?",
    ],
    options: [
      "High pressure — focused and productive","Low pressure — heavy and slow",
      "Stable equilibrium","Shifting fronts","Pressure drop — restless",
      "Building pressure","Sustained high pressure","Persistent low system",
      "Alternating highs and lows","Compression zone","Broad stability",
      "Intense concentration","Emotional weight overhead","Light pressure",
      "Unexpected release","Turbulent gradients","Strong headwinds",
      "Tailwinds at your back","Pressure holding steady","Rising barometer",
      "Falling barometer","Atmospheric squeeze","Slow-moving system",
      "Deep low settling in","Clear high-pressure ridge","Unpredictable fluctuations",
      "Balanced conditions","Pressure dissipating","Internal crosscurrents",
      "Calm center surrounded by activity","Oppressively humid and hard to breathe",
      "Light, buoyant, and floating","A building barometric headache",
      "A sudden relieving release of tension","Deeply grounded and immovable",
      "High winds and scattered racing thoughts","A dead heavy calm",
      "Shifting winds — constantly changing direction",
      "Crisp, pressurized, and highly productive","Thick air, moving through molasses",
      "A sudden vacuum — feeling empty or hollow","Crisp and bright",
      "Lingering frost","Sudden downpour","Soft morning dew","Thick overcast",
      "Slow and hazy","Biting cold","Electrically charged","Completely blank",
    ],
  },
  {
    key: "visibility", icon: "👁️", label: "Visibility",
    questions: [
      "How clearly could you see your path today?",
      "What were visibility conditions like?",
      "Could you navigate the terrain ahead?",
      "How much of the landscape was visible?",
      "Did clarity or uncertainty dominate?",
      "How far ahead could you see?",
      "What was the state of your horizon?",
      "Were landmarks easy to identify?",
      "How navigable did things feel?",
      "What obscured or revealed your path?",
      "Was the route ahead illuminated?",
      "How much perspective was available?",
      "What did visibility look like across the day?",
      "Were conditions clear enough for navigation?",
      "How defined was your direction?",
      "Was your mind clear, or were the edges blurred?",
      "How easy was it to navigate your day?",
      "Did the road ahead reveal itself, or stay hidden?",
      "What were the visual conditions of your thoughts?",
      "Could you see the horizon today?",
      "How clear was the path ahead?",
      "Were the edges sharp or blurred?",
      "Did the fog lift, or settle in?",
      "How far ahead could you look?",
    ],
    options: [
      "Crystal clear","Patchy fog","Zero visibility","Clearing toward evening",
      "Hazy but navigable","Bright horizons","Thick fog banks","Intermittent visibility",
      "Long-range clarity","Obscured landmarks","Gradual clearing","Shifting mist",
      "Distorted horizon","Sharp focus","Clouded judgment",
      "Unexpected windows of clarity","Directional uncertainty","Beacon lights visible",
      "Murky conditions","Fog lifting by midday","Glimpses through cloud cover",
      "Visibility improving","Narrow field of view","Open skies ahead","Hidden terrain",
      "Difficult navigation","Clear route established","Low-lying haze",
      "Visibility reduced by turbulence","Excellent conditions",
      "Total whiteout conditions","Occasional glimpses through thick clouds",
      "Obscured by a thick persistent mist","A crisp horizon stretching for miles",
      "Squinting through a harsh blinding glare","Distorted by rising heat waves",
      "Brief sharp moments of sudden clarity","Navigating purely by intuition",
      "Smoke blowing in from a distant fire","Overcast, but bright enough to keep moving",
      "Tunnel vision — only seeing what's directly ahead","Heavy and humid",
      "Light and floating","Building tension","Dead calm","Rapidly dropping",
      "High-pressure focus","Steady pushing breeze","Snapping with static",
    ],
  },
  {
    key: "storm", icon: "⛈️", label: "Storm Activity",
    questions: [
      "Were there storms moving through today?",
      "What turbulence appeared in the forecast?",
      "Did conditions remain calm or become unsettled?",
      "What disruptions crossed your skies?",
      "How active was the storm season today?",
      "Were any weather warnings issued?",
      "What disturbances developed across the day?",
      "Did conflict or intensity emerge?",
      "How rough were conditions?",
      "What weather events demanded attention?",
      "Were your skies peaceful or volatile?",
      "How much atmospheric energy was released?",
      "What systems disrupted stability?",
      "Did any storms make landfall?",
      "What level of turbulence was recorded?",
      "Was there thunder in your chest, or quiet on the radar?",
      "How did you weather today's turbulence?",
      "Did the skies threaten to break open, or actually pour?",
      "What kind of emotional weather hit the hardest today?",
      "Any turbulence in the air today?",
      "Did the skies open up, or hold it in?",
      "How rough was the weather?",
      "Were there any sudden squalls?",
      "Did you hit a storm, or miss it?",
    ],
    options: [
      "Clear skies all day","Isolated thunderstorms","Passing squalls",
      "Sustained turbulence","Threat on the horizon","Brief lightning strike",
      "Storm cells developing","Unexpected downpour","High winds",
      "Emotional hailstorm","Thunder without rain","Distant rumbling",
      "Scattered showers","Severe weather warning","Localized disruption",
      "Widespread instability","Flash flood conditions","Calm after the storm",
      "Storm narrowly avoided","Repeated disturbances","Turbulence at altitude",
      "Heavy weather","Strong gust fronts","Slow-moving storm",
      "Intermittent thunder","Electrical activity overhead","Weather advisory issued",
      "Conditions deteriorated","Temporary shelter required","Rapid clearing afterward",
      "Distant rumblings, nothing struck","A sudden flash flood of overwhelming emotion",
      "Cold hail and sharp sudden impacts","A swirling tornado of anxiety",
      "Steady unrelenting exhausting rain","Lightning strikes of sudden insight",
      "A near miss — the storm passed right by",
      "Sitting quietly in the eye of the hurricane",
      "Thick with static electricity, waiting to spark",
      "A slow drizzle that soaked right to the bone",
      "All wind, no rain — lots of noise, little impact",
      "Flash floods","Distant thunder","All clear","Steady cold rain",
      "Passing showers","Eye of the storm","High wind warnings",
      "Hail and ice","Gathering clouds","Just false alarms",
    ],
  },
  {
    key: "sunny", icon: "🌻", label: "Sunny Spells",
    questions: [
      "Where did the sunlight break through today?",
      "What moments brought warmth or brightness?",
      "Did any clear skies emerge?",
      "What brightened the forecast?",
      "Where did light reach the landscape?",
      "What moments felt sunlit?",
      "How much sunshine found its way through?",
      "Were there breaks in the cloud cover?",
      "What illuminated the day?",
      "Did warmth arrive unexpectedly?",
      "What bright spots deserve mention?",
      "What rays broke through the weather?",
      "How generous was the sunshine?",
      "What moments glowed?",
      "Where did brightness linger?",
      "Did you feel the sun on your face at any point today?",
      "What brought unexpected warmth to your climate?",
      "Were there any breaks in the heavy clouds?",
      "How did the light behave for you today?",
      "Did the sun break through the clouds?",
      "Where did you find the light today?",
      "Were there any moments of warmth?",
      "Did the skies clear for you?",
      "What kind of light hit you today?",
    ],
    options: [
      "Sustained sunshine","Brief but golden","None today","Unexpected warmth",
      "Reflected light only","Long sunny intervals","Gentle sunshine",
      "Sun through broken clouds","Late-afternoon glow","Golden-hour conditions",
      "Bright surprise","Warming trend","Fleeting rays","Shared sunlight",
      "Comforting warmth","Sunshine after rain","Radiant conditions",
      "Small pockets of light","Clear and bright","Sun peeking through",
      "Emotional vitamin D","Warm breeze","Illuminated moment","Bright horizon",
      "Soft sunshine","Light scattered across the day","Hidden but present",
      "Sun emerging late","Strong warming effect","Lasting brightness",
      "Dappled light filtering through leaves","A blindingly beautiful clear noon",
      "Warmth radiating up from the pavement",
      "Just enough sun to melt the morning ice",
      "A spectacular sunset setting the clouds on fire",
      "Constantly chasing fleeting sunbeams",
      "A sun shower — crying but feeling the warmth",
      "Radiant open and completely unbothered","A pale distant winter sun",
      "Basking in a golden hour glow",
      "Artificial light — finding warmth where I had to create it",
      "Not a cloud","Golden hour glow","Pale winter sun","Sun showers",
      "Fleeting sunbeams","Dappled light","Breaking clouds","Warm and radiant",
      "Chasing the sun","Total eclipse",
    ],
  },
  {
    key: "evening", icon: "🌙", label: "Evening Forecast",
    questions: [
      "How do conditions look as night approaches?",
      "What forecast accompanies the close of the day?",
      "How are the skies settling this evening?",
      "What weather remains after sunset?",
      "How does today's system conclude?",
      "What conditions are expected overnight?",
      "What is the outlook from here?",
      "How does the atmosphere rest tonight?",
      "What remains in the forecast?",
      "What weather are you carrying into tomorrow?",
      "How are conditions stabilizing?",
      "What does the overnight report suggest?",
      "What settles across the landscape now?",
      "How does the horizon look at day's end?",
      "What final forecast would you issue?",
      "How is your internal weather settling tonight?",
      "What does the twilight bring as the day closes?",
      "As the sun sets, what climate remains behind?",
      "What is the nighttime forecast for your mind?",
      "How are you preparing for tomorrow's weather?",
      "How does the night fall?",
      "What is the climate before sleep?",
      "How are things cooling down?",
      "What is rolling in with the dark?",
      "How does the weather settle?",
    ],
    options: [
      "Calm and clear","Still processing","Gentle resolution","Unsettled overnight",
      "Fading quietly","Clear overnight conditions","Lingering cloud cover",
      "Slow stabilization","Restful skies","Weather improving","Watching the horizon",
      "Light winds overnight","Storms moving offshore","Conditions remain variable",
      "Gradual clearing","Cooling trend","Warm evening glow","Low clouds remain",
      "Quiet but uncertain","Recovery underway","Calm after turbulence",
      "Fog expected by morning","Stable outlook","Atmospheric reset",
      "Open skies ahead","Clouds thinning","Waiting for dawn","Overnight reflection",
      "New front approaching","Peaceful conditions prevailing",
      "A cool refreshing breeze finally rolling in",
      "The day's heat refusing to dissipate",
      "Gathering dark clouds for tomorrow",
      "A totally clear vast starry night",
      "Thick fog rolling right back in",
      "The deep exhausted quiet after a storm",
      "Frost forming on the edges of my thoughts",
      "A gentle colorful twilight fade",
      "Crickets still air and deep peace",
      "Restless midnight winds keeping me awake",
      "Boarding up the windows for the night",
      "Clear and starry","Rolling fog","Stifling night heat","Gentle twilight",
      "Restless winds","Post-storm calm","Deep freeze","Quietly fading",
      "Gathering storms","Still and peaceful","Sudden temperature drop",
    ],
  },
];

// ─────────────────────────────────────────────
// RARE SEVENTH SLOTS (~15% of days)
// ─────────────────────────────────────────────
export const RARE_SLOTS = [
  {
    key: "wind", icon: "🌬️", label: "Wind Direction",
    questions: [
      "What direction were the prevailing winds?",
      "What forces were steering your course today?",
      "Which way was the wind blowing through your interior?",
      "What drove the day forward — or sideways?",
    ],
    options: [
      "Steady northerly — cold but clarifying","Warm southerly — carrying old memories",
      "Easterly gale — something arriving","Westerly flow — moving toward rest",
      "Variable and shifting — no set course","Dead calm — no direction yet",
      "Crosswinds — competing forces","Trade winds — reliable and consistent",
      "Gusting — unpredictable direction","Offshore breeze — clearing out",
      "Onshore wind — bringing things in","Thermal updraft — rising unexpectedly",
    ],
  },
  {
    key: "climate", icon: "🌍", label: "Climate Outlook",
    questions: [
      "What is the broader climate pattern right now?",
      "Looking at the longer arc — what season are you in?",
      "What larger system is shaping your recent weeks?",
      "How would you describe the climate of this chapter of your life?",
    ],
    options: [
      "Deep winter — enduring and patient","False spring — hopeful but cautious",
      "Monsoon season — intense and cyclical",
      "Indian summer — unexpected warmth late in the year",
      "Shoulder season — between weathers","Drought conditions — waiting for relief",
      "Flood recovery — rebuilding after too much","Early spring — tender and tentative",
      "Peak summer — everything at full intensity","Harvest season — gathering what grew",
      "Climate shift — something structural changing","Stable temperate zone — reliable and quiet",
    ],
  },
  {
    key: "tides", icon: "🌊", label: "Tides",
    questions: [
      "How were the emotional tides moving today?",
      "Were you pulled in, pushed back, or floating between?",
      "What was the tide doing to your inner shoreline?",
      "How did the pull and release of the day feel?",
    ],
    options: [
      "High tide — full and present","Low tide — exposed and a little raw",
      "Spring tide — unusually strong pull","Neap tide — barely moving",
      "Ebb tide — letting go","Flood tide — rushing in",
      "Still water — between tides","Rip current — pulled somewhere unexpected",
      "Tidal bore — a surge against the flow","King tide — once-a-season intensity",
      "Retreating tide — revealing what was hidden","Choppy surf — neither in nor out",
    ],
  },
  {
    key: "aurora", icon: "🌌", label: "Aurora Activity",
    questions: [
      "Were there any unexpected flashes of beauty or wonder today?",
      "What rare light appeared in your sky?",
      "Did anything luminous or surprising break through?",
      "What moved across your sky that you didn't expect?",
    ],
    options: [
      "Strong aurora — vivid and unmistakable","Faint aurora — barely visible, but present",
      "No aurora tonight","Aurora behind cloud cover — sensed but not seen",
      "Sudden solar flare — overwhelming brightness",
      "Quiet magnetosphere — receptive and still",
      "Unexpected color — something new appeared",
      "Northern lights visible for the first time",
      "Flickering — there and then gone",
      "Sustained display — a long beautiful window",
      "Geomagnetic storm — beauty and disruption together",
      "Afterglow only — the peak already passed",
    ],
  },
  {
    key: "seasonal", icon: "🍂", label: "Seasonal Shift",
    questions: [
      "Is there a seasonal turning in the air today?",
      "What is transitioning or shifting around you right now?",
      "What season is trying to arrive, or leave?",
      "What change of light or temperature did you notice today?",
    ],
    options: [
      "First frost of the year","First warm day after a long cold",
      "Equinox energy — balance and tipping point",
      "Solstice conditions — extreme light or dark",
      "Last of summer holding on","Autumn fully arrived","Spring breaking through",
      "Midwinter stillness","The light is changing but the cold hasn't come yet",
      "Something ending","Something beginning","Completely between seasons",
    ],
  },
  {
    key: "barometric", icon: "🧭", label: "Barometric Anomaly",
    questions: [
      "Was there anything unusual in the pressure readings today?",
      "Did you notice something off in the atmospheric conditions?",
      "What anomaly appeared in today's forecast?",
      "Was there a glitch in your personal barometric reading?",
    ],
    options: [
      "Unexplained pressure spike","Barometric drop with no visible cause",
      "Instrument malfunction — can't get a clear reading",
      "Pressure perfectly calibrated — rare and notable",
      "Micro-climate conditions — different in here than out there",
      "Pressure lag — body responding to yesterday's weather",
      "Phantom front — felt like a system that wasn't there",
      "Pressure inversion — the heavy went up, the light went down",
      "Anomalous calm within a larger storm",
      "Reading too high — overestimating conditions",
      "Reading too low — underestimating what's present",
      "No reading available today",
    ],
  },
];

// ─────────────────────────────────────────────
// DAILY SLOT BUILDER
// ─────────────────────────────────────────────
export function buildDaySlots(year, month, day) {
  // month is 1-indexed
  const seed = dateSeed(year, month, day);

  // ~15% chance of rare 7th slot
  const rareCheck = (seed * 6364136223846793005 + 1442695040888963407) & 0xffffffff;
  const showRare = (Math.abs(rareCheck) % 100) < 15;
  const rareSlot = showRare
    ? RARE_SLOTS[Math.abs(seed * 1000003) % RARE_SLOTS.length]
    : null;

  const slots = CORE_SLOTS.map((slot, slotIndex) => {
    const slotSeed = seed + slotIndex * 9999;
    return {
      ...slot,
      question: seededOne(slot.questions, slotSeed),
      displayOptions: seededPick(slot.options, 5, slotSeed + 777),
    };
  });

  if (rareSlot) {
    const rareSeed = seed + 999999;
    slots.push({
      ...rareSlot,
      question: seededOne(rareSlot.questions, rareSeed),
      displayOptions: seededPick(rareSlot.options, 5, rareSeed + 777),
    });
  }

  return slots;
}

// ─────────────────────────────────────────────
// TEMPLATE ENGINE
// ─────────────────────────────────────────────
const FRAGMENTS = {
  morning: {
    "Dense fog": "The day opened under a dense inland fog",
    "Clear and calm": "You began the day with clear skies and still air",
    "Charged and electric": "The morning arrived charged and electric",
    "Soft overcast": "A soft overcast settled in from the start",
    "Quiet frost": "The day broke with a quiet frost across the ground",
    "Low cloud cover": "Low clouds held the morning close to the earth",
    "Golden sunrise": "A golden sunrise laid down its light early",
    "Thick marine layer": "A thick marine layer kept the world soft and muffled",
    "Bright but windy": "The morning came in bright but restless",
    "Unseasonably warm": "An unseasonable warmth arrived before you were ready for it",
    "Mist lifting slowly": "A mist hung over the morning and lifted only gradually",
    "Heavy humidity": "The air was heavy and close from the first breath",
    "Cold front arrival": "A cold front moved through in the early hours",
    "Still air": "The morning arrived in total stillness",
    "Early turbulence": "Turbulence found you before the day had properly begun",
    "Light drizzle": "A light drizzle threaded through the morning hours",
    "Patchy sunshine": "Patches of sun broke through the early clouds",
    "Sharp winter clarity": "The morning had the sharp clarity of deep winter",
    "Restless crosswinds": "Crosswinds kept the morning unsettled from the start",
    "Warm dawn glow": "A warm glow spread across the landscape at dawn",
    "Lingering night chill": "The night's chill was still present when the day began",
    "A sudden downpour of rushing thoughts": "The morning opened to a sudden downpour of thought",
    "Blanketed in fresh untouched snow": "The day began blanketed and still, everything fresh",
    "Storm remnants": "The morning carried the debris of last night's weather",
    "A slow-burning quiet dawn": "The dawn burned slow and low, barely announcing itself",
  },
  pressure: {
    "High pressure — focused and productive": "a high-pressure system keeping conditions sharp and directed",
    "Low pressure — heavy and slow": "a deep low pressing down through every hour",
    "Stable equilibrium": "atmospheric pressure balanced and holding steady",
    "Shifting fronts": "a series of shifting fronts moving through without settling",
    "Pressure drop — restless": "a sudden drop in pressure leaving the air uneasy",
    "Building pressure": "pressure building through the day without release",
    "Unexpected release": "an unexpected release of pressure mid-afternoon",
    "Tailwinds at your back": "a steady tailwind making the work easier",
    "Strong headwinds": "strong headwinds pushing back against forward motion",
    "Deep low settling in": "a deep low-pressure system settling in for the long haul",
    "Emotional weight overhead": "significant atmospheric weight overhead all day",
    "Light, buoyant, and floating": "a buoyant lightness carrying the day forward",
    "Oppressively humid and hard to breathe": "oppressive humidity that made the air hard to move through",
    "Thick air, moving through molasses": "thick air that turned every step into effort",
    "A sudden vacuum — feeling empty or hollow": "a vacuum pressure — hollow, unexplained, present",
    "Deeply grounded and immovable": "a deep groundedness, stable and unshakeable",
    "A building barometric headache": "slowly building pressure like the first signs of a headache",
  },
  visibility: {
    "Crystal clear": "Visibility extended to the horizon",
    "Patchy fog": "Visibility came and went in patches throughout the day",
    "Zero visibility": "Visibility dropped to near zero",
    "Clearing toward evening": "The fog held through midday but began lifting by evening",
    "Hazy but navigable": "Conditions stayed hazy but navigable",
    "Bright horizons": "The horizon was wide and clearly defined",
    "Thick fog banks": "Thick fog banks reduced the visible range to almost nothing",
    "Sharp focus": "Focus arrived sharply and held",
    "Clouded judgment": "Clarity was intermittent at best",
    "Murky conditions": "Murky conditions made navigation a matter of instinct",
    "Long-range clarity": "Unusually long-range clarity made the path ahead legible",
    "Navigating purely by intuition": "Navigation relied entirely on feel, not sight",
    "Total whiteout conditions": "Total whiteout — all landmarks erased",
    "Unexpected windows of clarity": "Brief windows of clarity appeared when least expected",
    "Fog lifting by midday": "The morning fog burned off by midday",
    "Tunnel vision — only seeing what's directly ahead": "A narrowed field of view — only what was immediately present was visible",
  },
  storm: {
    "Clear skies all day": "skies stayed clear of turbulence throughout",
    "Isolated thunderstorms": "an isolated storm moved through unexpectedly",
    "Passing squalls": "several passing squalls brought sharp intensity before clearing",
    "Sustained turbulence": "sustained turbulence made steady ground hard to find",
    "Threat on the horizon": "a system remained on the horizon — not yet arrived, but felt",
    "Thunder without rain": "thunder moved through but delivered nothing",
    "Distant rumbling": "distant rumblings stayed at the edge of awareness",
    "Calm after the storm": "a clean calm settled in after an earlier storm passed",
    "Storm narrowly avoided": "the worst of the weather passed just to one side",
    "Flash flood conditions": "a sudden flood of overwhelming emotional weather",
    "Eye of the storm": "the strange stillness at the center of it",
    "Electrical activity overhead": "an electric charge in the air — unsettled, waiting",
    "A slow drizzle that soaked right to the bone": "a slow persistent emotional rain that soaked through",
    "All wind, no rain — lots of noise, little impact": "plenty of atmospheric noise with little actual precipitation",
    "A near miss — the storm passed right by": "the storm came close but ultimately passed",
    "Sitting quietly in the eye of the hurricane": "a strange stillness at the center of larger turbulence",
  },
  sunny: {
    "Sustained sunshine": "sustained sunshine held the interior hours warm",
    "Brief but golden": "a brief but genuinely golden spell of light broke through",
    "None today": "no sunny spells broke through today",
    "Unexpected warmth": "an unexpected warmth arrived when it was least anticipated",
    "Reflected light only": "light reached only as reflection — secondhand, but present",
    "Long sunny intervals": "long intervals of clear warmth held across the afternoon",
    "Golden-hour conditions": "the late day gave over to golden-hour conditions",
    "Sunshine after rain": "sunshine arrived after the rain had done its work",
    "Dappled light filtering through leaves": "dappled light came through in fragments, quiet and enough",
    "A sun shower — crying but feeling the warmth": "warmth and rain arrived together",
    "Basking in a golden hour glow": "a long golden hour glow that held past its moment",
    "A spectacular sunset setting the clouds on fire": "the close of day lit up in something spectacular",
    "Artificial light — finding warmth where I had to create it": "warmth had to be generated from within",
    "A pale distant winter sun": "a pale sun — present but not quite reaching",
    "Total eclipse": "the usual sources of light were temporarily occluded",
    "Emotional vitamin D": "something genuinely restorative came through the day's light",
  },
  evening: {
    "Calm and clear": "Overnight outlook: calm and clear, with good conditions for rest.",
    "Still processing": "Overnight outlook: the system is still active — processing continues.",
    "Gentle resolution": "Overnight outlook: a gentle resolution moving in from the west.",
    "Unsettled overnight": "Overnight outlook: variable and unsettled, with no clear front.",
    "Fading quietly": "Overnight outlook: fading quietly, pressure easing toward stillness.",
    "Restful skies": "Overnight outlook: restful skies, conditions favorable for recovery.",
    "Fog expected by morning": "Overnight outlook: clear now, but fog expected by dawn.",
    "Gathering dark clouds for tomorrow": "Overnight outlook: a system is building. Tomorrow may be different.",
    "A totally clear vast starry night": "Overnight outlook: the sky is wide open and full of stars.",
    "Frost forming on the edges of my thoughts": "Overnight outlook: a crystallizing cold — clarifying, if sharp.",
    "Restless midnight winds keeping me awake": "Overnight outlook: restless conditions through the night hours.",
    "Boarding up the windows for the night": "Overnight outlook: protective measures in place. Waiting for morning.",
    "The deep exhausted quiet after a storm": "Overnight outlook: the profound quiet that follows real weather.",
    "New front approaching": "Overnight outlook: a new system is already en route.",
    "Crickets still air and deep peace": "Overnight outlook: deep stillness. The kind that restores.",
    "Cooling trend": "Overnight outlook: temperatures dropping — the air clarifying with cold.",
  },
  wind: {
    "Steady northerly — cold but clarifying": "A steady northerly wind brought cold air and unexpected clarity",
    "Warm southerly — carrying old memories": "A warm southerly carried something of the past along with it",
    "Easterly gale — something arriving": "An easterly gale announced that something was arriving",
    "Westerly flow — moving toward rest": "A westerly flow moved the day steadily toward rest",
    "Variable and shifting — no set course": "The wind shifted without pattern, offering no reliable direction",
    "Dead calm — no direction yet": "A dead calm held — no wind yet to show the way",
    "Crosswinds — competing forces": "Crosswinds made every step a negotiation",
    "Gusting — unpredictable direction": "Sudden gusts arrived without warning and from no fixed point",
  },
  climate: {
    "Deep winter — enduring and patient": "The broader climate was deep winter — requiring endurance",
    "False spring — hopeful but cautious": "A false spring in the longer forecast — warmth that may not hold",
    "Shoulder season — between weathers": "The larger pattern was shoulder season, suspended between systems",
    "Drought conditions — waiting for relief": "A longer drought in the climate pattern — waiting for something to give",
    "Early spring — tender and tentative": "The wider arc was early spring — new and not yet certain",
    "Harvest season — gathering what grew": "A harvest quality to the broader season — taking stock of what grew",
    "Climate shift — something structural changing": "Something structural is shifting in the larger forecast",
    "Stable temperate zone — reliable and quiet": "The background climate remained stable, temperate, and quiet",
  },
  tides: {
    "High tide — full and present": "The tides were running high — full, present, and close to shore",
    "Low tide — exposed and a little raw": "Low tide exposed the interior terrain — raw in places, honest",
    "Spring tide — unusually strong pull": "Spring tide conditions — an unusually strong pull through the day",
    "Ebb tide — letting go": "An ebb tide quality — the day releasing its hold",
    "Flood tide — rushing in": "A flood tide moved through — things rushing in unexpectedly",
    "Still water — between tides": "Still water between tides — neither arriving nor leaving",
    "Rip current — pulled somewhere unexpected": "A rip current shifted the day's direction without consent",
    "Retreating tide — revealing what was hidden": "The retreating tide revealed terrain that had been underwater",
  },
  aurora: {
    "Strong aurora — vivid and unmistakable": "A strong aurora broke across the interior sky — vivid and unmistakable",
    "Faint aurora — barely visible, but present": "A faint aurora moved at the edge of perception — barely there, but real",
    "No aurora tonight": "No aurora tonight — the magnetosphere was quiet",
    "Aurora behind cloud cover — sensed but not seen": "An aurora moved behind cloud cover — sensed rather than seen",
    "Unexpected color — something new appeared": "An unexpected color appeared in the sky — something not in the usual forecast",
    "Flickering — there and then gone": "A brief flickering light moved across the dark and was gone",
    "Sustained display — a long beautiful window": "A sustained display opened a long, beautiful window in the evening",
    "Geomagnetic storm — beauty and disruption together": "A geomagnetic event brought beauty and disruption in equal measure",
  },
  seasonal: {
    "First frost of the year": "The first frost of the season arrived, marking a passage",
    "First warm day after a long cold": "The first genuinely warm day after the cold — a threshold crossed",
    "Equinox energy — balance and tipping point": "An equinox quality — balance holding at the tipping point",
    "Autumn fully arrived": "Autumn arrived fully — the shift no longer tentative",
    "Spring breaking through": "Spring broke through the last of the cold",
    "Midwinter stillness": "Midwinter stillness — the deep interior of the season",
    "Something ending": "A seasonal ending moved through the day — something completing",
    "Something beginning": "The first notes of something new arrived in the climate",
    "Completely between seasons": "The day existed in the between — no season fully claiming it",
  },
  barometric: {
    "Unexplained pressure spike": "An unexplained pressure spike registered mid-day, source unknown",
    "Instrument malfunction — can't get a clear reading": "The instruments gave unclear readings — the data was unreliable today",
    "Pressure perfectly calibrated — rare and notable": "Pressure was perfectly calibrated — a rare and notable condition",
    "Micro-climate conditions — different in here than out there": "Micro-climate conditions — the interior weather differed from the external",
    "Pressure lag — body responding to yesterday's weather": "A pressure lag — the body still responding to yesterday's system",
    "Phantom front — felt like a system that wasn't there": "A phantom front moved through — felt, but unconfirmed by the instruments",
    "Anomalous calm within a larger storm": "An anomalous calm registered inside the larger turbulence",
    "No reading available today": "No barometric reading available today — conditions unquantifiable",
  },
};

const GENERIC = {
  open: "The day arrived in its particular way",
  modifier: "conditions shifted through the hours",
  body: "the day moved through its middle passages",
  sun: "light found its moments",
  close: "Overnight outlook: the forecast continues.",
  rare: "an additional system moved through the margins of the day",
};

const SLOT_POSITION = {
  morning: "open", pressure: "modifier", visibility: "modifier",
  storm: "body", sunny: "sun", evening: "close",
  wind: "rare", climate: "rare", tides: "rare",
  aurora: "rare", seasonal: "rare", barometric: "rare",
};

function capitalize(str) {
  if (!str) return '';
  return str.charAt(0).toUpperCase() + str.slice(1);
}

export function assembleReport(selections, freeTexts, slots) {
  const get = (qIdx) => {
    const slot = slots[qIdx];
    if (!slot) return null;
    const key = slot.key;
    const sel = selections[`q${qIdx}`];
    const ft  = freeTexts[`q${qIdx}`];
    const pos = SLOT_POSITION[key] || "body";
    if (sel && FRAGMENTS[key]?.[sel]) return { pos, text: FRAGMENTS[key][sel], key };
    if (ft) return { pos, text: ft, key };
    return { pos, text: GENERIC[pos] || GENERIC.body, key };
  };

  const parts = slots.map((_, i) => get(i)).filter(Boolean);
  const open     = parts.find(p => p.key === "morning");
  const pressure = parts.find(p => p.key === "pressure");
  const vis      = parts.find(p => p.key === "visibility");
  const storm    = parts.find(p => p.key === "storm");
  const sun      = parts.find(p => p.key === "sunny");
  const close    = parts.find(p => p.key === "evening");
  const rare     = parts.find(p => SLOT_POSITION[p.key] === "rare");

  const s1 = pressure
    ? `${open?.text || GENERIC.open}, shaped by ${pressure.text}.`
    : `${open?.text || GENERIC.open}.`;
  const s2 = vis ? `${vis.text}.` : null;
  const s3 = (storm || sun)
    ? `${storm?.text ? capitalize(storm.text) : ''}${storm && sun ? ', while ' + sun.text + '.' : storm ? '.' : sun ? capitalize(sun.text) + '.' : ''}`
    : null;
  const s4 = rare ? `${capitalize(rare.text)}.` : null;
  const s5 = close?.text || GENERIC.close;

  return [s1, s2, s3, s4, s5].filter(Boolean).join(' ');
}
