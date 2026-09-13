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

// ─────────────────────────────────────────────
// GENERATION GATING
// Pure function so the "when can you generate a report" logic is testable
// without rendering WeatherTab. The daily cap itself is enforced
// server-side (see api/weather.js + docs/sql/2026-09-weather-rate-limit.sql)
// — this only decides whether to show the button as usable.
// ─────────────────────────────────────────────
export function canGenerateReport({ answeredCount, loading, generationCount, required = 4, max = 2 }) {
  const atLimit = generationCount >= max;
  return { atLimit, canGenerate: answeredCount >= required && !loading && !atLimit };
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
export const SEASONAL_SLOTS = {
  spring: [
    {
      key: "morning", icon: "🌅", label: "Morning Atmosphere",
      questions: [
        "How did spring find you this morning?",
        "What was budding in you when you woke?",
        "What thawed first today?",
        "How did you arrive into the new-green morning?",
        "What was still tender when the day began?",
      ],
      options: [
        "Dewy and tentative — still finding my footing",
        "Fresh and expectant — something feels possible",
        "Breezy and scattered — thoughts blooming in all directions",
        "Overcast with green underneath — quiet but alive",
        "Bright and sudden — woke up already in motion",
        "Soft and unhurried — the morning had patience",
        "Restless before I even got up — spring energy arriving early",
        "Misty and unformed — the day hadn't decided what it was yet",
        "Tender — like something new that isn't ready to be named",
        "Charged — like the air before rain",
        "Gentle and slow — no urgency, just presence",
        "Cool and clear — the kind of morning that asks something of you",
        "Already interrupted — the day started mid-thought",
        "Hopeful in a quiet way — nothing dramatic, just open",
        "A little raw — too much feeling too early",
        "Light-flooded — woke into brightness before I was ready",
        "Muddy and transitional — neither winter nor fully spring",
        "Warm under the surface — cold air, warm feeling",
        "Still half-asleep — arrived into the day gradually",
        "Wide open — no ceiling on what today could be",
      ],
    },
    {
      key: "pressure", icon: "🔵", label: "Pressure Systems",
      questions: [
        "What's stirring beneath the surface as things thaw?",
        "What's pushing to break through right now?",
        "What kind of growing pains are you carrying today?",
        "What's the pressure of new things trying to happen?",
        "What forces are shifting in you this spring?",
      ],
      options: [
        "A gentle front — mild pressure, nothing I can't carry",
        "Unsettled air — something is shifting but I can't name it",
        "Rising warmth — energy building, not yet released",
        "Cross-winds — pulled in more than one direction",
        "Clear pressure — I know exactly what's bearing down",
        "Low and steady — nothing acute, just persistent",
        "High pressure holding — stable but a little heavy",
        "Turbulent pocket — localized, not all-consuming",
        "Two fronts colliding — competing needs or feelings",
        "Pressure dropping — relief incoming, not yet arrived",
        "Unexpectedly light — less weight than anticipated",
        "The pressure of potential — too many open possibilities",
        "A slow build — something accumulating without urgency",
        "Seasonal transition pressure — the discomfort of change",
        "Manageable — aware of it, not overwhelmed",
        "Intermittent — comes in waves, then releases",
        "External only — the pressure is circumstantial, not internal",
        "Internal only — everything is fine outside, busy inside",
        "Held pressure — something I haven't let myself feel yet",
        "Dissipating — lighter than this morning than yesterday",
      ],
    },
    {
      key: "visibility", icon: "👁️", label: "Visibility",
      questions: [
        "How far can you see through the new green?",
        "What's still misty about today?",
        "How clear is the path as things come back to life?",
        "What's coming into focus this spring?",
        "How much can you make out now that the fog is lifting?",
      ],
      options: [
        "Misty — the path is there but soft at the edges",
        "Patchy — clear in some directions, obscured in others",
        "Opening up — more visible than yesterday",
        "Sharp and green — everything in focus",
        "Too bright to look directly — overwhelmed by possibility",
        "Fog lifting — clarity arriving slowly",
        "Short range only — just today, nothing further",
        "Surprisingly far — a window of unusual clarity",
        "Blurred by feeling — emotion getting in the way of sight",
        "Selective — clear about some things, deliberately not looking at others",
        "Layered — near things clear, far things uncertain",
        "Obstructed by beauty — too much in bloom to see through",
        "Early morning visibility — improving as the day goes on",
        "Hazy optimism — direction is there, details unclear",
        "Crystal for the small things — lost on the big picture",
        "Wide but soft — no sharp edges, just general orientation",
        "Narrowed by tiredness — can only manage what's right in front of me",
        "New growth in the way — good obstacles blocking old sightlines",
        "Clearing after rain — freshly washed, sharper than before",
        "Uncertain but untroubled — okay with not seeing far today",
      ],
    },
    {
      key: "storm", icon: "⛈️", label: "Storm Activity",
      questions: [
        "Any spring squalls move through today?",
        "What sudden weather caught you off guard?",
        "How much turbulence came with the season's changes?",
        "Were there storms — the kind that clear the way for growth?",
        "What was the intensity of today's changeable weather?",
      ],
      options: [
        "Calm — no disturbances to speak of",
        "Distant rumble — something on the horizon, not here yet",
        "Brief squall — flared up and passed",
        "Intermittent showers — on and off all day",
        "Full spring storm — loud, wet, then suddenly clear",
        "Building slowly — pressure without release yet",
        "Scattered — small disturbances, nothing sustained",
        "Emotional lightning — sudden and illuminating",
        "Storm that wasn't mine — caught in someone else's weather",
        "Passed through clean — turbulence that left clarity behind",
        "Unexpectedly still — braced for a storm that didn't come",
        "Low-grade continuous — not dramatic, just persistently unsettled",
        "Morning storm, clear afternoon — a tale of two halves",
        "Thunder without rain — all the tension, no release",
        "Quick and cleansing — like a spring shower that resets everything",
        "Internal only — everything outside fine, inside turbulent",
        "External only — the chaos was circumstantial, not mine",
        "Held at bay — aware of it, kept it at a manageable distance",
        "Residual — yesterday's storm still in the air",
        "Transformative — the storm changed something",
      ],
    },
    {
      key: "sunny", icon: "🌻", label: "Sunny Spells",
      questions: [
        "Where did the first real warmth reach you?",
        "What bloomed today, even briefly?",
        "Where did new light get in?",
        "What moments felt like the season turning?",
        "Where did spring show up for you today?",
      ],
      options: [
        "None today — but the ground is still thawing",
        "A small window — brief but I noticed it",
        "Dappled moments — light through new leaves",
        "A long warm afternoon — unhurried and open",
        "Radiant stretch — felt genuinely alive in it",
        "An unexpected kindness — warmth from another person",
        "Something finally blooming — a thing I'd been waiting for",
        "A moment of pure presence — nothing past or future",
        "Creative flow — lost in making something",
        "Laughter that arrived without warning",
        "The smell of spring — sensory joy, uncomplicated",
        "A walk that turned into something more",
        "A conversation that left me fuller",
        "Something small that mattered more than it should have",
        "The light itself — literal, late afternoon, golden",
        "Relief — a thing I'd been dreading turned out fine",
        "A quiet hour that belonged entirely to me",
        "Reconnection — with a person, a place, or myself",
        "Energy arriving when I needed it",
        "The feeling of being exactly where I should be",
      ],
    },
    {
      key: "evening", icon: "🌙", label: "Evening Forecast",
      questions: [
        "How are you settling as the light lasts longer?",
        "What's still growing as the day closes?",
        "What's the forecast for tonight's still-cool air?",
        "How does the evening feel with spring just arriving?",
        "What are you carrying into a lighter, later night?",
      ],
      options: [
        "Cooling gently — the day is softening",
        "Still restless — not quite ready to put it down",
        "Pleasantly tired — the good kind of used up",
        "Unresolved — carrying something into tomorrow",
        "Settled and hopeful — spring optimism intact",
        "Reflective — sitting with the day before releasing it",
        "Quietly satisfied — nothing dramatic, just okay",
        "Needing more than I got — the day fell a little short",
        "Tender — something opened today that needs care",
        "Grateful — specific, not general",
        "Wired — the day's energy hasn't finished with me",
        "Ready — the day had a shape and it's complete",
        "Wistful — aware of time passing",
        "Relieved — made it through something",
        "Unfinished but okay with it — tomorrow is for that",
        "Heavy in a productive way — full, not burdened",
        "Lighter than I started — the day took something off me",
        "Curious about tomorrow — spring forward energy",
        "Holding something gently — a feeling I don't want to analyze yet",
        "Peaceful — found stillness somewhere in it",
      ],
    },
  ],
  summer: [
    {
      key: "morning", icon: "🌅", label: "Morning Atmosphere",
      questions: [
        "How did the heat find you this morning?",
        "What was already in motion before you woke?",
        "What was the air like before the day turned bright and loud?",
        "How did you arrive into the day's early warmth?",
        "What was the texture of waking into full summer?",
      ],
      options: [
        "Warm from the start — no transition, just heat",
        "Hazy and slow — the day took time to arrive",
        "Bright and demanding — already a lot before 9am",
        "Still and golden — quiet before the intensity",
        "Electric — charged, awake, ready",
        "Heavy with humidity — thick before I even moved",
        "Blinding — too much light too soon",
        "Languid — the morning had no interest in hurrying",
        "Full — already complete before the day began",
        "Restless — summer energy with nowhere to go yet",
        "Overripe — a feeling of too-much in the air",
        "Clean and early — caught the cool before it burned off",
        "Loud with birds and light — summer announcing itself",
        "Reluctant — the heat makes mornings hard",
        "Expansive — the day stretched out ahead, unhurried",
        "Already mid-conversation — jumped in without preamble",
        "Thick with potential — humid with possibility",
        "Slow burn — nothing dramatic, just warmth accumulating",
        "Bright and social — the kind of morning that wants company",
        "Saturated — color, sound, feeling, all at once",
      ],
    },
    {
      key: "pressure", icon: "🔵", label: "Pressure Systems",
      questions: [
        "What's building under this heat?",
        "What kind of weight are you carrying in the thick of it?",
        "What's the pressure of a season that's supposed to be easy?",
        "What forces are at work on you under all this light?",
        "What's pushing or pulling beneath the surface today?",
      ],
      options: [
        "High pressure holding — stable but heavy",
        "Heat building — something accumulating beneath the surface",
        "Humid and thick — hard to move through",
        "A welcome breeze — brief relief in the middle of it",
        "Thunderhead forming — pressure looking for a release",
        "Sustained and steady — not acute, just continuous",
        "The weight of fullness — too much good or too much of everything",
        "Summer languor — the pressure of having to want things",
        "Heat exhaustion — running low, pressure from depletion",
        "Social pressure — other people's energy bearing down",
        "The pressure of exposure — summer has nowhere to hide",
        "Light and manageable — the good season carrying me",
        "Restless energy — pressure from too much, not too little",
        "Stalled front — something that should have moved, hasn't",
        "The pressure of expectations — summer is supposed to be easy",
        "Release valve open — letting something go today",
        "Comfortable weight — not heavy, just present",
        "Cross-current — wanting two things that pull opposite directions",
        "Pressure I chose — busy in a way I wanted",
        "Ambient — part of the season, not specific to today",
      ],
    },
    {
      key: "visibility", icon: "👁️", label: "Visibility",
      questions: [
        "How far can you see through the heat shimmer?",
        "How clear is your horizon at the height of summer?",
        "What's the visibility like in all this brightness?",
        "How much can you make out through the glare?",
        "What's your range of vision today — inner and outer?",
      ],
      options: [
        "Glaring — too much light, hard to focus",
        "Hazy horizon — long-range thinking blurred out",
        "Crystal clear — summer clarity, everything sharp",
        "Heat shimmer — close things distorted, far things wavering",
        "Wide open — expansive, almost too much to take in",
        "Blinded by brightness — the light is the problem",
        "Short and satisfying — just today, and that's enough",
        "Long and lazy — can see far but not motivated to look",
        "Obstructed by abundance — too much happening to see through",
        "Unusually sharp — something clarified itself today",
        "Distorted by heat — thinking feels slower than usual",
        "Horizon-level — looking forward, not down",
        "Underwater visibility — clear but refracted, dreamlike",
        "High altitude — above it all, perspective intact",
        "Narrow and focused — tunnel vision, but productive",
        "Diffuse — everywhere and nowhere",
        "Golden hour clarity — the specific vision of late afternoon",
        "Social visibility — seeing others clearly, less clear on myself",
        "Inward only — not interested in looking far today",
        "Full spectrum — seeing all of it, the good and the hard",
      ],
    },
    {
      key: "storm", icon: "⛈️", label: "Storm Activity",
      questions: [
        "Any afternoon thunder move through today?",
        "What disturbances broke the long heat?",
        "How much weather did you make or encounter in the thick of summer?",
        "Were there storms — internal or external — under all this heat?",
        "What was the intensity level today, weather or otherwise?",
      ],
      options: [
        "Still — the calm of a long hot day",
        "Afternoon thunderstorm — built fast, hit hard, moved on",
        "Sustained intensity — not a storm, just relentless heat",
        "Lightning without rain — tension without release",
        "Full summer storm — dramatic, drenching, clarifying",
        "Pop-up storm — arrived without warning, gone fast",
        "Heat-induced irritability — not a storm, just friction",
        "The pressure before the storm — not there yet",
        "Storm that cleared the air — necessary and welcome",
        "Ongoing low-grade turbulence — nothing dramatic, just unsettled",
        "Someone else's storm — I was in the path of it",
        "Internal thunderstorm — external calm, internal chaos",
        "Electrical — charged and sparking without full discharge",
        "Calm that felt suspicious — too still before something",
        "Drenching and then done — complete release, complete calm",
        "Barely a disturbance — a ripple, not a wave",
        "Recurring — same storm, different day",
        "Storm I caused — accountability weather",
        "Beautiful turbulence — the kind that feels alive",
        "No storm, just heat — intensity without drama",
      ],
    },
    {
      key: "sunny", icon: "🌻", label: "Sunny Spells",
      questions: [
        "Where did the light get in — or was it everywhere?",
        "What were the bright spots in all this brightness?",
        "Where did ease find you today?",
        "What moments felt like peak summer?",
        "Where did warmth turn into something more?",
      ],
      options: [
        "Everywhere — almost too much of it",
        "A shaded moment — relief and appreciation",
        "Late afternoon gold — the best light of the day",
        "A swim, a laugh, a cold drink — embodied summer ease",
        "One perfect hour — unhurried and fully present",
        "The kind of joy that doesn't need a reason",
        "Physical ease — body feeling good in summer",
        "A long meal that turned into a conversation",
        "Being outside when the light was right",
        "Something I'd been putting off that finally felt easy",
        "The pleasure of doing nothing and meaning it",
        "Connection — with a person, a place, a moment",
        "Creative energy arriving suddenly",
        "Sensory delight — something tasted, heard, felt",
        "The relief of being known — someone who gets it",
        "An unexpected yes — something opened up",
        "Summer abundance — more than enough of something",
        "The feeling of being on the right side of the season",
        "Lightness without cause — just a good hour",
        "Peak aliveness — one of those moments you'll remember",
      ],
    },
    {
      key: "evening", icon: "🌙", label: "Evening Forecast",
      questions: [
        "How are you cooling down as the day finally lets go?",
        "How is the long day closing?",
        "What's the forecast for a warm night?",
        "How does the evening feel once the heat breaks?",
        "What are you carrying into a late, warm sleep?",
      ],
      options: [
        "Still warm — the day isn't really letting go",
        "Finally cooling — relief arriving with the dark",
        "Spent — wrung out in a way that feels complete",
        "Buzzing — too much stimulation to wind down easily",
        "Soft and full — summer evening contentment",
        "Reluctant to end it — the evening is too good to close",
        "Overstimulated — need quiet before I can rest",
        "Satisfied in a physical way — body tired, mind at ease",
        "Social hangover — good time, now need solitude",
        "Winding down slowly — no urgency about the transition",
        "Carrying warmth — literal and figurative",
        "The best kind of tired — earned and complete",
        "Restless — summer nights make it hard to settle",
        "Golden — the day landed somewhere good",
        "Reflective — summer evening as thinking time",
        "Ready for tomorrow — closed this one cleanly",
        "Holding onto a moment — not ready to let the day fully go",
        "Grateful for the long light — summer evenings as gift",
        "Quiet after fullness — the stillness after a complete day",
        "Already half-asleep — summer heat did its work",
      ],
    },
  ],
  autumn: [
    {
      key: "morning", icon: "🌅", label: "Morning Atmosphere",
      questions: [
        "How did the day open as the light turned amber?",
        "What greeted you in the cooling morning?",
        "What was the air like as the season started turning?",
        "How did you arrive into a morning that felt like an ending and a beginning?",
        "What was the texture of waking up as things start to change?",
      ],
      options: [
        "Crisp and clarifying — the air had an edge",
        "Slow and amber — warm light, cool underneath",
        "Grey and inward — the day turned toward itself",
        "Brisk and purposeful — autumn urgency in the air",
        "Still and melancholy — beautiful in a minor key",
        "Cold enough to notice — the season arriving in earnest",
        "Harvest light — low and golden from the start",
        "Reluctant — harder to leave the warmth",
        "Sharp-edged and awake — autumn as alarm clock",
        "Gentle and rueful — aware of what's ending",
        "Layered — had to add something before going out",
        "The smell of it — autumn announced before I saw it",
        "Bright and finite — beautiful because it won't last",
        "Foggy and slow — the valley filling before the sun burns through",
        "Already nostalgic — mourning the morning before it's gone",
        "Purposeful — autumn mornings feel like they mean business",
        "Quiet in a full way — stillness that contains rather than empties",
        "Bittersweet — loving it and grieving it simultaneously",
        "Clean — cool air as clarifying agent",
        "Complicated — too many feelings for 7am",
      ],
    },
    {
      key: "pressure", icon: "🔵", label: "Pressure Systems",
      questions: [
        "What's shifting in you as the season turns?",
        "What kind of weight are you carrying into the harvest?",
        "What's the pressure of wrapping things up before winter?",
        "What forces are at work on you as the light shortens?",
        "What's letting go beneath the surface today?",
      ],
      options: [
        "Cooling front — something is releasing its grip",
        "Seasonal weight — the year is getting heavier",
        "Clear and settled — pressure dropped, easier to breathe",
        "Harvest tension — a lot to finish before the cold",
        "Quiet grief — something ending, felt without drama",
        "The pressure of letting go — harder than it looks",
        "Clarity pressure — seeing things too clearly right now",
        "Productive weight — heavy but pointed at something",
        "The weight of the year — accumulation arriving all at once",
        "Releasing — something I've been holding is loosening",
        "Anticipatory — pressure of what's coming, not what's here",
        "Melancholy as weather — not a problem, just a pressure system",
        "Reckoning — the season for accounting",
        "Surprisingly light — expected more, carrying less",
        "The pressure of beauty — moved by it in a way that costs something",
        "Transition pressure — between one thing and another",
        "Ambient grief — background radiation of endings",
        "The pull inward — autumn asking me to contract",
        "Grounded weight — heavy in a rooted way",
        "Ambivalent — pressure I can't decide how to feel about",
      ],
    },
    {
      key: "visibility", icon: "👁️", label: "Visibility",
      questions: [
        "How far can you see now that the leaves are thinning?",
        "How clear is your inner horizon as the year turns?",
        "What's the visibility like through the falling color?",
        "How much can you make out now that things are stripping back?",
        "What's your range of vision as the season clarifies?",
      ],
      options: [
        "Brilliantly clear — autumn light cuts through everything",
        "Leaf-obscured — beauty in the way, can't see past it",
        "Low fog — familiar but hard to navigate",
        "Long sightlines — trees bare enough to see through",
        "Raking light — things illuminated at a sharp angle",
        "Sudden clarity — something I couldn't see before is obvious now",
        "Melancholy telescoping — seeing too far, too clearly",
        "Short and sufficient — just today, that's all I need",
        "The clarity of endings — things become clear when they're almost over",
        "Obscured by transition — too much changing to see steadily",
        "Retrospective — seeing backwards more clearly than forward",
        "Sharp on the near, hazy on the far",
        "Emotionally clear — knowing what I feel, less sure what to do",
        "Autumnal vision — aware of loss, clear about value",
        "Through bare branches — more visible than last month",
        "Muted but real — the colors lower, the clarity higher",
        "Inner visibility up, outer down — turned inward",
        "Stripped-back clarity — the decorative removed, essentials visible",
        "Gold-tinged — everything seen through warmth and loss",
        "Perfect and temporary — the clarity won't last",
      ],
    },
    {
      key: "storm", icon: "⛈️", label: "Storm Activity",
      questions: [
        "Any turbulence move through as the weather turns?",
        "What disturbances arrived with the changing season?",
        "How much weather did you encounter as things wound down?",
        "Were there storms — the kind that clear things out before winter?",
        "What was the intensity level as the year started closing?",
      ],
      options: [
        "Calm — a still autumn day",
        "Wind without rain — stirred up but not drenched",
        "Cold front moving through — abrupt and clarifying",
        "Emotional squall — arrived fast, left residue",
        "Full autumn storm — dramatic, stripping, necessary",
        "Leaves in the wind — motion without damage",
        "The storm of transition — nothing dramatic, just constant change",
        "Grief squall — unexpected, brief, clarifying",
        "Productive disruption — the storm cleared something out",
        "Sustained wind — not a storm, just constant movement",
        "The turbulence of endings — everything is a little unstable right now",
        "A reckoning — the kind of storm you needed",
        "Quiet disturbance — something underneath, not breaking surface",
        "Release storm — finally let something go, loudly",
        "Old weather revisiting — something from earlier in the year returning",
        "Beautifully turbulent — chaos that has color",
        "Internal only — calm outside, complicated inside",
        "External only — life turbulent, inner life strangely still",
        "Barely a ripple — the season was loud, I was quiet",
        "The storm that strips to the essential — left lighter",
      ],
    },
    {
      key: "sunny", icon: "🌻", label: "Sunny Spells",
      questions: [
        "Where did the light get in before the days got short?",
        "What were the bright spots in the fading light?",
        "Where did warmth find you as the air turned cold?",
        "What moments carried light before winter closes in?",
        "Where did ease or joy show up in all this change?",
      ],
      options: [
        "Nowhere today — grey all the way down",
        "A slant of late sun — fleeting but gold",
        "The colors themselves — beauty doing the work",
        "A warm interior moment — light from inside, not outside",
        "Long and low afternoon — borrowed time, savored",
        "Autumn light doing what it does — irreplaceable, finite",
        "The warmth of a sweater, a mug, a room — small domestic light",
        "Something harvested — the satisfaction of completion",
        "A moment of unexpected humor",
        "The beauty of decay — finding light in what's ending",
        "Nostalgia as warmth — the past lighting the present",
        "A connection that felt like sunshine",
        "Something cozy and unhurried",
        "The pleasure of being inside when it's cold outside",
        "A walk in the color — autumn as immersive light installation",
        "A creative moment that arrived like light",
        "Gratitude — specific and felt",
        "Warmth from memory — a past joy visiting",
        "The gift of the season — beauty I didn't earn, just received",
        "A moment that will become a memory — I knew it as it happened",
      ],
    },
    {
      key: "evening", icon: "🌙", label: "Evening Forecast",
      questions: [
        "How are you heading into rest as the dark comes earlier?",
        "How is the day closing as the light runs out sooner?",
        "What's the forecast for a longer, colder night?",
        "How does the evening feel now that autumn's settled in?",
        "What are you carrying into sleep as the year turns?",
      ],
      options: [
        "Early dark — closing in sooner than I expected",
        "Reflective — the day left things to think about",
        "Cozy and contained — glad to be inside",
        "Wistful — aware of what's passing",
        "Complete — the day had an arc and it landed",
        "The melancholy of autumn evenings — beautiful and a little heavy",
        "Candles and quiet — the season's gift",
        "Ready for sleep early — darkness as invitation",
        "Still processing — the day gave me a lot",
        "Warm inside the cold — appreciating the contrast",
        "Holding something gently — a feeling that deserves care",
        "The satisfaction of a thing concluded — autumn as closure",
        "Unfinished but at peace with it",
        "A little lonely — the dark arriving earlier than I'd like",
        "Grateful for the day — even the hard parts",
        "Resting into the season — letting autumn do its work",
        "Still and deep — the evening has weight and I welcome it",
        "Quietly moved — something from today is still landing",
        "The good kind of tired — ready, willing, complete",
      ],
    },
  ],
  winter: [
    {
      key: "morning", icon: "🌅", label: "Morning Atmosphere",
      questions: [
        "How did the day open in the dark and cold?",
        "What greeted you this morning before the light arrived?",
        "What was the air like in the depth of winter?",
        "How did you arrive into a morning that took its time to lighten?",
        "What was the texture of waking up in the quiet cold?",
      ],
      options: [
        "Dark and slow — light arrived late, if at all",
        "Cold and quiet — the world muffled under silence",
        "Sharp and clear — bright cold, hard edges",
        "Grey and steady — no drama, just winter",
        "Surprisingly soft — a gentleness in the stillness",
        "Still dark when I woke — the day not ready for me",
        "Reluctant — winter mornings require negotiation",
        "Crystalline — cold air as clarifying force",
        "Heavy with quiet — the muffled weight of snow or grey",
        "Demanding in its darkness — winter asking something of me",
        "Intimate — the small radius of a winter morning",
        "Slow to arrive — the day eased in rather than began",
        "Cozy resistance — warm inside, cold outside, and grateful for the distinction",
        "Blue-grey and honest — no pretense in winter light",
        "Monochrome — beautiful in its own stripped-back way",
        "Already retreated — inward before I got started",
        "Stark — winter as truth-teller",
        "The cold as companion — not unwelcome, just present",
        "Deep quiet — the kind that asks you to match it",
        "Minimal — pared down, essential, enough",
      ],
    },
    {
      key: "pressure", icon: "🔵", label: "Pressure Systems",
      questions: [
        "What's moving through you in the stillness of winter?",
        "What kind of weight are you carrying through the dark months?",
        "What's the pressure of waiting for spring?",
        "What forces are at work on you in the depths of the season?",
        "What's pushing or pulling beneath the surface in all this quiet?",
      ],
      options: [
        "Low and heavy — the kind of pressure winter makes",
        "Still — nothing much moving in any direction",
        "Cold front clarity — bracing but honest",
        "Cabin pressure — walls a little closer than usual",
        "Deep freeze — something locked, waiting for thaw",
        "The pressure of stillness — harder than it sounds",
        "Isolation pressure — the weight of winter's narrowed world",
        "Unexpectedly light — winter sometimes lifts what other seasons carry",
        "Dormant — pressure underground, not felt on the surface",
        "The slow pressure of endurance — winter as long game",
        "Compressed — like the cold is squeezing something",
        "The weight of waiting — for light, for warmth, for spring",
        "Quiet grief — winter as natural mourning season",
        "Crystallized — pressure that has solidified into clarity",
        "Held — not moving, but not absent either",
        "Manageable heaviness — I've done winter before",
        "Internal weather only — outside still, inside active",
        "The pressure of inwardness — turned so far in I can feel the walls",
        "Faint — barely registering, mostly numb",
        "Release — something finally letting go in the cold",
      ],
    },
    {
      key: "visibility", icon: "👁️", label: "Visibility",
      questions: [
        "How far can you see through the winter dark?",
        "How clear is your inner horizon in the deep of the season?",
        "What's the visibility like in the low winter light?",
        "How much can you make out with the days this short?",
        "What's your range of vision — inner and outer — in winter?",
      ],
      options: [
        "Whiteout — can't see past the immediate",
        "Short horizon — just today, nothing further",
        "Clear cold distance — winter visibility, stark and real",
        "Snow-softened — everything rounded and diffuse",
        "Interior only — not looking out, looking in",
        "Bleak and honest — can see everything, wish I couldn't",
        "Minimal range — winter keeps the horizon close",
        "Surprisingly far — cold air as clarifying lens",
        "Grey uniformity — hard to find reference points",
        "Inward and deep — the visibility of self-reflection",
        "Obstructed by dark — not enough light to see by",
        "Bare and true — winter strips the landscape to bones",
        "Frozen in place — no movement, no new information",
        "The long view — winter as perspective season",
        "Blurred by cold — thinking slowed, vision narrowed",
        "Starkly clear — no leaves, no heat shimmer, just truth",
        "Close and warm — not trying to see far today",
        "Dim but sufficient — enough to navigate by",
        "Inner clarity, outer obscurity — I know myself better than I know what's ahead",
        "Quiet seeing — slow, patient, not demanding much",
      ],
    },
    {
      key: "storm", icon: "⛈️", label: "Storm Activity",
      questions: [
        "Any turbulence move through the quiet of winter?",
        "What disturbances broke the winter stillness?",
        "How much weather did you make or encounter today?",
        "Were there storms — internal or external — in the deep cold?",
        "What was the intensity level in the middle of winter?",
      ],
      options: [
        "Still — deep winter quiet",
        "Flurries — light disturbance, nothing serious",
        "Ice storm — beautiful and treacherous",
        "Blizzard conditions — full force, stay inside",
        "The aftermath — storm passed, now the silence",
        "A cold snap — sudden intensity, then back to baseline",
        "Nothing — winter stillness, complete",
        "Low-grade turbulence — the restlessness of confinement",
        "Internal storm, external calm — the contrast is disorienting",
        "Storm of feeling — arrived quietly, left slowly",
        "The turbulence of memory — winter as haunting season",
        "Frozen turbulence — everything stirred but unable to move",
        "A brief thaw storm — something loosened and moved quickly",
        "The storm of waiting — anticipatory turbulence",
        "Cabin fever breaking — not a storm, but something needing out",
        "Dormant — nothing moving, nothing disturbing",
        "Ancient turbulence — old feelings in familiar winter light",
        "The storm I avoided — kept it at bay today",
        "Crystalline disturbance — sharp, cold, precise",
        "The quiet storm — everything changed and nothing moved",
      ],
    },
    {
      key: "sunny", icon: "🌻", label: "Sunny Spells",
      questions: [
        "Where did the light get in during the shortest days?",
        "What were the bright spots in all this dark?",
        "Where did warmth find you in the cold?",
        "What moments carried light through the long winter?",
        "Where did ease or joy show up despite the season?",
      ],
      options: [
        "None — dark all day",
        "A candle, a lamp, a warm room — made my own light",
        "Brief winter sun — low, blinding, appreciated",
        "A conversation — human warmth doing the work",
        "Unexpected brightness — caught me off guard, grateful",
        "The blue of winter sky — rare and extraordinary",
        "Something warm to hold — literal comfort doing emotional work",
        "A creative moment in the quiet",
        "The warmth of being known — someone who sees me",
        "Winter light on snow — the reflection making its own brightness",
        "A small ritual that mattered — coffee, a window, five minutes",
        "Humor arriving in the dark — laughter as light source",
        "The warmth of memory — past summers visiting",
        "Something completed — the satisfaction of finishing",
        "An animal, a child, a moment of uncomplicated warmth",
        "Beauty in the starkness — finding the light in the minimal",
        "A text, a call, a reminder that I'm not alone",
        "The pleasure of the interior — home as haven",
        "Winter stars — the compensation for early dark",
        "Gratitude for warmth — appreciating what summer takes for granted",
      ],
    },
    {
      key: "evening", icon: "🌙", label: "Evening Forecast",
      questions: [
        "How are you heading into rest with the dark arriving so early?",
        "How is the day closing in the depth of winter?",
        "What's the forecast for a long, dark night?",
        "How does the evening feel with winter fully settled in?",
        "What are you carrying into a long winter's sleep?",
      ],
      options: [
        "Early and welcome — darkness as permission",
        "Withdrawn — quieter than usual, maybe more than I'd like",
        "Warm inside — contrast with the cold making it sweeter",
        "Unfinished — winter makes things harder to close",
        "Peaceful — stillness found its way in",
        "The long evening — winter's gift of time",
        "Carrying the cold — it got in somewhere",
        "Ready earlier than usual — winter pulls me toward sleep",
        "Cozy in a deliberate way — made warmth on purpose",
        "Heavy but held — the weight is there, but so is something else",
        "Quiet in a full way — not empty, just still",
        "Reflecting on endurance — made it through another one",
        "The solstice feeling — either the darkest or the turning",
        "Slow and close — winter evening as intimate space",
        "Carrying tomorrow's light — thinking about spring already",
        "At peace with the dark — made my terms with winter",
        "Gentle and unhurried — no pressure to be different than this",
        "Holding the warmth I made — not found, made",
        "Still — matching the season",
        "The relief of enclosure — inside, warm, done",
      ],
    },
  ],
};

export function getSeason(month) {
  if (month >= 3 && month <= 5) return "spring";
  if (month >= 6 && month <= 8) return "summer";
  if (month >= 9 && month <= 11) return "autumn";
  return "winter";
}

// ─────────────────────────────────────────────
// RARE SEVENTH SLOTS (~15% of days)
// ─────────────────────────────────────────────
// ─────────────────────────────────────────────
// CHIP LABELS
// Full option text stays the "answer" (saved + sent to the AI prompt);
// the chip button shows a shorter label so pills don't wrap awkwardly.
// ─────────────────────────────────────────────
export function shortenLabel(text, maxLen = 30) {
  const dashIdx = text.indexOf(" — ");
  if (dashIdx !== -1) return text.slice(0, dashIdx);
  if (text.length <= maxLen) return text;
  const cut = text.slice(0, maxLen);
  const lastSpace = cut.lastIndexOf(" ");
  return (lastSpace > 10 ? cut.slice(0, lastSpace) : cut) + "…";
}

// ─────────────────────────────────────────────
// DAILY SLOT BUILDER
// ─────────────────────────────────────────────
export function buildDaySlots(year, month, day, season) {
  const seasonKey = season || getSeason(month);
  const seed = dateSeed(year, month, day);
  return SEASONAL_SLOTS[seasonKey].map((slot, slotIndex) => {
    const promptSeed = seed + slotIndex + 1;
    const optionSeed = seed + slotIndex + 101;
    const picked = seededPick(slot.options, 5, optionSeed);
    return {
      ...slot,
      question: seededOne(slot.questions, promptSeed),
      displayOptions: picked,
      displayLabels: picked.map(o => shortenLabel(o)),
    };
  });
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
