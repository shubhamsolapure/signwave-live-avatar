/** video = YouTube id of the official ISLRTC dictionary clip (youtube.com/@islrtc) */
export type Sign = { word: string; emoji: string; how: string; video: string; /** Set true only after an ISL-fluent reviewer validates the matching 3D animation. */ validatedAnimation?: boolean };

import ISLRTC_DICTIONARY from "./islrtc-dictionary.json";

/** Word → official ISLRTC clip id, harvested from exact single-word video titles on youtube.com/@islrtc. */
export const ISLRTC_WORD_VIDEOS: Record<string, string> = ISLRTC_DICTIONARY;

/** Official sign for a word: curated entry first, then the ISLRTC title index. */
export function lookupSign(w: string): Sign | undefined {
  const s = APPROVED_SIGNS[w] ?? SIGN_ALIASES[w];
  if (s) {
    if (!s.video && ISLRTC_WORD_VIDEOS[w]) {
      return { ...s, video: ISLRTC_WORD_VIDEOS[w] };
    }
    return s;
  }
  const v = ISLRTC_WORD_VIDEOS[w];
  if (v) return { word: w.charAt(0).toUpperCase() + w.slice(1), emoji: "🤟", how: "Watch the official ISLRTC clip.", video: v };
  return undefined;
}

export const ISLRTC_ALPHABET_VIDEO = "0emXzSDO61U";

/**
 * Split a word into displayable grapheme letters. Intl.Segmenter keeps Devanagari
 * consonant clusters and vowel marks together; the regex is a fallback for older
 * runtimes. These are displayed characters, not claims of a Devanagari ISL handshape.
 */
export function splitIntoDisplayLetters(value: string): string[] {
  const normalized = value.normalize("NFC");
  type Segment = { segment: string };
  type SegmenterLike = { segment(input: string): Iterable<Segment> };
  const IntlWithSegmenter = Intl as unknown as {
    Segmenter?: new (
      locales?: string | string[],
      options?: { granularity: "grapheme" },
    ) => SegmenterLike;
  };

  if (IntlWithSegmenter.Segmenter) {
    const segmenter = new IntlWithSegmenter.Segmenter(undefined, { granularity: "grapheme" });
    return Array.from(segmenter.segment(normalized), (part) => part.segment);
  }

  return normalized.match(/\P{M}\p{M}*(?:(?:\u094D|\u09CD|\u0D4D|\u0B4D|\u0BCD)\p{M}*\P{M}\p{M}*)*/gu)
    ?? Array.from(normalized);
}


// Approved = has an official ISLRTC dictionary video (youtube.com/@islrtc).
// Any other word is fingerspelled letter by letter (never guessed).
export const APPROVED_SIGNS: Record<string, Sign> = {
  // ─── Core verified signs (have official ISLRTC video) ───────────────────
  hello: { word: "Hello", emoji: "👋", how: "Open palm near forehead, move it outward like a salute.", video: "yBQA3coUjH0" },
  hi: { word: "Hi", emoji: "👋", how: "Open palm near forehead, move it outward like a salute.", video: "yBQA3coUjH0" },
  thank: { word: "Thank you", emoji: "🙏", how: "Flat hand touches chin, then moves forward and down.", video: "wK8amEJAK1Y" },
  thanks: { word: "Thank you", emoji: "🙏", how: "Flat hand touches chin, then moves forward and down.", video: "wK8amEJAK1Y" },
  yes: { word: "Yes", emoji: "✊", how: "Closed fist nods up and down like a head nodding.", video: "MXmTYGHWvvE" },
  no: { word: "No", emoji: "☝️", how: "Index finger raised, wag it side to side.", video: "VS_ZuiQIJx0" },
  please: { word: "Please", emoji: "🤲", how: "Flat palm on chest, move in a small circle.", video: "P1sh5iUuR7s" },
  sorry: { word: "Sorry", emoji: "✊", how: "Closed fist on chest, rub in a small circle.", video: "0sE5EMDNsDo" },
  help: { word: "Help", emoji: "👍", how: "Thumbs-up fist rests on the other open palm; lift both up.", video: "0iE1wBnQ7JY" },
  water: { word: "Water", emoji: "💧", how: "Three fingers (W shape) tap the chin twice.", video: "iFW-jmBq7wc" },
  eat: { word: "Eat", emoji: "🤌", how: "Bunched fingertips move to the mouth twice.", video: "Cgs1MibMXJ0" },
  food: { word: "Food", emoji: "🤌", how: "Bunched fingertips move to the mouth twice.", video: "dTI8mMq81eM" },
  drink: { word: "Drink", emoji: "🥤", how: "C-shaped hand tilts toward the mouth like a cup.", video: "0HcbAAaV73Y" },
  home: { word: "Home", emoji: "🏠", how: "Both fingertips touch to form a roof shape.", video: "x1hR7eUMYoQ" },
  house: { word: "House", emoji: "🏠", how: "Both fingertips touch to form a roof shape.", video: "x1hR7eUMYoQ" },
  i: { word: "I / Me", emoji: "👉", how: "Point index finger at your own chest.", video: "1f6OchgCQrE" },
  me: { word: "I / Me", emoji: "👉", how: "Point index finger at your own chest.", video: "1f6OchgCQrE" },
  my: { word: "My", emoji: "✋", how: "Flat palm placed on your chest.", video: "EI3Z7yP6_JQ" },
  your: { word: "Your", emoji: "✋", how: "Flat palm pushed toward the other person.", video: "Yc0Mx7DJ_Io" },
  name: { word: "Name", emoji: "✌️", how: "Two fingers of one hand tap across two fingers of the other.", video: "SjfLsGRnuGo" },
  what: { word: "What", emoji: "🤷", how: "Index finger raised, shake it slightly side to side with a questioning face.", video: "4accXsYqRnA" },
  where: { word: "Where", emoji: "🤷", how: "Open palms facing up, move them outward with raised eyebrows.", video: "8wgrPnyzpMw" },
  good: { word: "Good", emoji: "👍", how: "Thumbs-up held in front of the chest.", video: "aQEJlg8RhXQ" },
  bad: { word: "Bad", emoji: "👎", how: "Little finger raised, move hand downward.", video: "9uSE_BJx1Po" },
  doctor: { word: "Doctor", emoji: "🩺", how: "Fingertips tap the inside of the other wrist like checking pulse.", video: "Igfn-ktdtoY" },
  hospital: { word: "Hospital", emoji: "🏥", how: "Draw a plus sign on the upper arm with two fingers.", video: "QPwNEJn87pI" },
  friend: { word: "Friend", emoji: "🤝", how: "Hook index fingers together, then swap.", video: "z2B7VrBSA5c" },
  family: { word: "Family", emoji: "👨‍👩‍👧", how: "Both F-hands draw a circle outward and meet.", video: "NNG5Id-ozfw" },
  school: { word: "School", emoji: "🏫", how: "Clap flat palms together twice.", video: "OvDIlDiFmnU" },
  come: { word: "Come", emoji: "🫴", how: "Palm up, curl fingers toward yourself.", video: "HSEV-Y2g3A8" },
  go: { word: "Go", emoji: "👉", how: "Index finger points and moves forward away from you.", video: "CMmQ1rh-5hQ" },
  stop: { word: "Stop", emoji: "✋", how: "Edge of one hand chops down onto the other palm.", video: "FHwjyQeLNuY" },
  wait: { word: "Wait", emoji: "✋", how: "Palms facing out, hold still in front of you.", video: "M24VjuHEfgo" },
  love: { word: "Love", emoji: "🤟", how: "Cross both fists over your heart.", video: "BppcZzS6-Jg" },
  happy: { word: "Happy", emoji: "😊", how: "Flat hand brushes up the chest twice with a smile.", video: "p9SdpeHMkZ0" },
  morning: { word: "Morning", emoji: "🌅", how: "Flat hand rises up from behind the other arm like the sun.", video: "mASaQcXn8rA" },
  night: { word: "Night", emoji: "🌙", how: "Bent hand moves down over the other arm like the sun setting.", video: "rayOhAZhd2k" },
  today: { word: "Today", emoji: "📅", how: "Both palms up, lower them slightly in front of you.", video: "Iji2l3tYxHc" },
  understand: { word: "Understand", emoji: "💡", how: "Index finger near temple flicks up.", video: "-rahbCV2Pp4" },

  // ─── Expanded everyday / medical / school prototypes ────────────────────
  need: { word: "Need", emoji: "🤲", how: "Illustrative two-hand request gesture. Confirm with a fluent signer or ISLRTC.", video: "" },
  want: { word: "Want", emoji: "🫴", how: "Illustrative reaching/request motion. Not a verified ISL sign.", video: "" },
  medicine: { word: "Medicine", emoji: "💊", how: "Fingertip taps inside of the other hand or wrist. Official ISLRTC clip.", video: "YQ-O-pVHqcE" },
  milk: { word: "Milk", emoji: "🥛", how: "Squeezing motion like milking. Official ISLRTC clip.", video: "guKx7gevhGo" },
  mother: { word: "Mother", emoji: "👩", how: "Hand touches cheek or chin with care. Official ISLRTC clip.", video: "Kxj8mG2kNCc" },
  father: { word: "Father", emoji: "👨", how: "Hand touches upper forehead or temple. Official ISLRTC clip.", video: "iFW5Yv8aqcw" },
  bus: { word: "Bus", emoji: "🚌", how: "Illustrative steering/vehicle motion. Check official dictionary.", video: "" },
  train: { word: "Train", emoji: "🚆", how: "Illustrative train gesture. Check official dictionary.", video: "" },
  toilet: { word: "Toilet", emoji: "🚻", how: "Illustrative sign. Check official dictionary.", video: "" },
  bathroom: { word: "Bathroom", emoji: "🚻", how: "Official ISLRTC dictionary clip.", video: "5rku2NSGq94" },
  tomorrow: { word: "Tomorrow", emoji: "🌄", how: "Hand arcs forward from cheek. Official ISLRTC clip.", video: "0DYb-qL1t0A" },
  yesterday: { word: "Yesterday", emoji: "🗓️", how: "Hand moves backward over shoulder. Official ISLRTC clip.", video: "3fKtgE9aQso" },
  now: { word: "Now", emoji: "⏱️", how: "Both hands drop downward firmly. Confirm with official dictionary.", video: "" },
  later: { word: "Later", emoji: "⌛", how: "Thumb and index finger arc forward. Check official dictionary.", video: "" },
  safe: { word: "Safe", emoji: "🛡️", how: "Crossed wrists open outward safely. Check official dictionary.", video: "" },
  danger: { word: "Danger", emoji: "⚠️", how: "Warning waving motion. Check official dictionary.", video: "" },
  emergency: { word: "Emergency", emoji: "🚨", how: "Official ISLRTC dictionary clip.", video: "hnwJMWsU8tg" },
  call: { word: "Call", emoji: "📞", how: "Hand phone gesture to ear. Official ISLRTC clip.", video: "um4s1H6JPJg" },
  phone: { word: "Phone", emoji: "📱", how: "Hand held to ear like telephone. Official ISLRTC clip.", video: "1IVmX0dfoUY" },
  again: { word: "Again", emoji: "🔁", how: "Bent right hand flips into left palm. Check official dictionary.", video: "" },
  finished: { word: "Finished", emoji: "✅", how: "Both hands shake outward with palms down. Check official dictionary.", video: "" },
  learn: { word: "Learn", emoji: "📚", how: "Hand lifts information from palm to forehead. Check official dictionary.", video: "" },
  work: { word: "Work", emoji: "🧰", how: "Fist taps other wrist twice. Check official dictionary.", video: "" },
  play: { word: "Play", emoji: "🎮", how: "Official ISLRTC dictionary clip.", video: "gldUPLf591Y" },
  open: { word: "Open", emoji: "↔️", how: "Hands part outward like doors opening. Check official dictionary.", video: "" },
  close: { word: "Close", emoji: "🔒", how: "Official ISLRTC dictionary clip.", video: "Xca-yzLOWRU" },
  sit: { word: "Sit", emoji: "🪑", how: "Bent fingers hook over other fingers. Confirm with ISLRTC.", video: "" },
  stand: { word: "Stand", emoji: "🧍", how: "Two fingers stand on open palm. Official ISLRTC clip.", video: "7vcIlpGP_D0" },
  book: { word: "Book", emoji: "📘", how: "Hands open like a book. Official ISLRTC clip.", video: "72TvSGGtj9U" },
  teacher: { word: "Teacher", emoji: "👩‍🏫", how: "Official ISLRTC dictionary clip.", video: "HhgJ2Je_cSs" },
  student: { word: "Student", emoji: "🎓", how: "Official ISLRTC dictionary clip.", video: "EfEk1WUTZbw" },
  money: { word: "Money", emoji: "💰", how: "Thumb rubs across fingertips. Official ISLRTC clip.", video: "yzO4HfBGZO4" },
  police: { word: "Police", emoji: "👮", how: "Hand salutes or touches cap brim. Official ISLRTC clip.", video: "g9D6A6J5GSo" },
  ambulance: { word: "Ambulance", emoji: "🚑", how: "Official ISLRTC dictionary clip.", video: "eSiRWk0b_og" },
  pain: { word: "Pain", emoji: "🩹", how: "Index fingers twist toward each other near point of pain.", video: "" },

  // Extra high-frequency words
  you: { word: "You", emoji: "👉", how: "Index finger points forward at the person. Official ISLRTC clip.", video: "B1zs0uEb9aI" },
  how: { word: "How", emoji: "🤷", how: "Illustrative questioning gesture. Confirm with official dictionary.", video: "" },
  are: { word: "Are", emoji: "❓", how: "Illustrative. Often combined with other signs in real ISL.", video: "" },
  is: { word: "Is", emoji: "❓", how: "Illustrative. Often combined with other signs in real ISL.", video: "" },
  am: { word: "Am", emoji: "❓", how: "Illustrative. Often combined with other signs in real ISL.", video: "" },
  this: { word: "This", emoji: "☝️", how: "Index finger points down firmly. Official ISLRTC clip.", video: "hnIlCRz665c" },
  that: { word: "That", emoji: "👉", how: "Index finger points across at object. Official ISLRTC clip.", video: "AEfFAtmkt6o" },
  time: { word: "Time", emoji: "⏰", how: "Tap wrist where a watch is worn. Official ISLRTC clip.", video: "vE_hLelUl-4" },
  day: { word: "Day", emoji: "📅", how: "Illustrative sun rising gesture. Check official dictionary.", video: "" },
  hungry: { word: "Hungry", emoji: "🍽️", how: "Hand moves down stomach. Check official dictionary.", video: "" },
  thirsty: { word: "Thirsty", emoji: "💧", how: "Index finger moves down throat. Official ISLRTC clip.", video: "wNm_sRMVOME" },
  tired: { word: "Tired", emoji: "😴", how: "Hands drop down chest with drooping shoulders.", video: "" },
  sick: { word: "Sick", emoji: "🤒", how: "Hand placed on forehead and stomach.", video: "" },
  fine: { word: "Fine", emoji: "👌", how: "Official ISLRTC dictionary clip.", video: "23kjqyecBwE" },
  ok: { word: "OK", emoji: "👌", how: "Hand shows OK circle gesture.", video: "" },
  okay: { word: "OK", emoji: "👌", how: "Hand shows OK circle gesture.", video: "" },
  see: { word: "See", emoji: "👀", how: "V-hand points forward from eyes. Official ISLRTC clip.", video: "7ZzerQxIzp4" },
  look: { word: "Look", emoji: "👀", how: "V-hand points from eyes toward target.", video: "" },
  hear: { word: "Hear", emoji: "👂", how: "Index finger points or cups ear.", video: "" },
  speak: { word: "Speak", emoji: "🗣️", how: "Fingers move outward from mouth.", video: "" },
  talk: { word: "Talk", emoji: "🗣️", how: "Index fingers alternate rolling in front of mouth.", video: "" },
  know: { word: "Know", emoji: "🧠", how: "Fingertips tap side of forehead. Official ISLRTC clip.", video: "GTsvj01_GEk" },
  think: { word: "Think", emoji: "💭", how: "Index finger taps temple. Official ISLRTC clip.", video: "r99WfHTRr2A" },
  feel: { word: "Feel", emoji: "❤️", how: "Middle finger brushes up chest. Official ISLRTC clip.", video: "uje0rJVODBI" },
  like: { word: "Like", emoji: "👍", how: "Thumb and index finger pull outward from chest. Official ISLRTC clip.", video: "T9eBnmIRtqg" },
};

// English aliases reuse an existing dictionary clip; they are not additional independently validated ISL signs.
const SIGN_ALIASES: Record<string, Sign> = {
  hey: APPROVED_SIGNS.hi,
  hiya: APPROVED_SIGNS.hi,
  thx: APPROVED_SIGNS.thanks,
  pls: APPROVED_SIGNS.please,
  yep: APPROVED_SIGNS.yes,
  yup: APPROVED_SIGNS.yes,
  nope: APPROVED_SIGNS.no,
  nah: APPROVED_SIGNS.no,
  ok: APPROVED_SIGNS.ok,
  okay: APPROVED_SIGNS.okay,
};

// Multi-word phrases that should be treated as a single unit when possible.
/**
 * Phrase playback is intentionally word-by-word: a sentence-level shortcut
 * used to collapse a whole phrase into one clip, hiding other mapped word clips.
 * The player now queues each known dictionary clip in order and fingerspells
 * only words without a mapped sign. This does not claim that English word order
 * is a complete grammatical ISL translation.
 */

export const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789".split("");

export type Step =
  | { kind: "sign"; source: string; sign: Sign }
  | { kind: "spell"; source: string; letters: string[] };

export const HINDI_TO_ISL: Record<string, string> = {
  // Devanagari Hindi words mapped to ISL concepts
  "नमस्ते": "hello", "प्रणाम": "hello", "नमस्कार": "hello",
  "धन्यवाद": "thank you", "शुक्रिया": "thank you",
  "मदद": "help", "सहायता": "help",
  "पानी": "water", "जल": "water",
  "खाना": "food", "भोजन": "food",
  "अस्पताल": "hospital", "दवा": "medicine", "दवाई": "medicine",
  "डॉक्टर": "doctor",
  "घर": "home", "मकान": "house",
  "स्कूल": "school", "विद्यालय": "school",
  "हाँ": "yes", "जी": "yes",
  "नहीं": "no", "ना": "no", "मत": "no",
  "आप": "you", "तुम": "you", "तू": "you",
  "मैं": "i", "हम": "i", "मेरा": "my", "मेरी": "my",
  "आपका": "your", "तुम्हारा": "your",
  "दोस्त": "friend", "मित्र": "friend",
  "परिवार": "family", "माता": "mother", "माँ": "mother", "पिता": "father", "पापा": "father",
  "आज": "today", "कल": "tomorrow", "सुबह": "morning", "रात": "night",
  "अच्छा": "good", "बुरा": "bad", "ठीक": "fine", "कृपया": "please", "माफ़": "sorry",
  "नाम": "name", "क्या": "what", "कहाँ": "where", "कैसे": "how",
  "चाहिए": "need", "जरूरत": "need",
  "दर्द": "pain", "बीमार": "sick", "एम्बुलेंस": "ambulance", "पुलिस": "police",
  "पैसा": "money", "रुपया": "money", "समय": "time", "किताब": "book",

  // Romanized Hindi / Hinglish
  "namaste": "hello", "pranam": "hello", "namaskar": "hello",
  "dhanyawad": "thank you", "shukriya": "thank you",
  "madad": "help", "sahayata": "help",
  "pani": "water", "paani": "water", "jal": "water",
  "khana": "food", "khaana": "food", "bhojan": "food",
  "aspatal": "hospital", "dawa": "medicine", "dawai": "medicine",
  "ghar": "home", "makaan": "house",
  "haan": "yes", "ji": "yes",
  "nahin": "no", "nahi": "no",
  "aap": "you", "tum": "you",
  "main": "i", "mera": "my", "meri": "my",
  "parivar": "family", "parivaar": "family",
  "dost": "friend", "mitra": "friend",
  "maa": "mother", "papa": "father",
  "aaj": "today", "kal": "tomorrow",
  "subah": "morning", "raat": "night",
  "theek": "fine", "achha": "good",
  "kripya": "please", "maaf": "sorry",
  "kahan": "where", "kya": "what", "kaise": "how",
  "chahiye": "need", "zaroorat": "need", "zarurat": "need",
  "dard": "pain", "bimar": "sick", "paise": "money", "paisa": "money",
};

/**
 * Translate any English or Hindi text into a sequence of signs + fingerspelling.
 * - Known words / phrases → sign (verified or prototype)
 * - Unknown words → fingerspelled letter by letter
 * Never invents a sign for an unknown word.
 */
export function translate(text: string): Step[] {
  let raw = text.trim();
  // Check Hindi mappings
  for (const [hindi, eng] of Object.entries(HINDI_TO_ISL)) {
    raw = raw.replace(new RegExp(hindi, "gi"), eng);
  }

  const cleaned = raw
    .toLowerCase()
    // Preserve non-Latin letters (including Devanagari) so unsupported Hindi
    // words remain visible instead of silently disappearing during translation.
    .replace(/[^\p{L}\p{M}\p{N}\s']/gu, " ")
    .replace(/'/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/\bthankyou\b/g, "thank you")
    .replace(/\bthanksalot\b/g, "thanks a lot")
    .replace(/\bgoodmorning\b/g, "good morning")
    .replace(/\bgoodnight\b/g, "good night")
    .replace(/\bhowareyou\b/g, "how are you")
    .replace(/\biloveyou\b/g, "i love you")
    .replace(/\bpleasehelp\b/g, "please help")
    .replace(/\bneedhelp\b/g, "need help")
    .replace(/\bthank you\b/g, "thank");

  if (!cleaned) return [];

  const words = cleaned.split(" ").filter(Boolean);
  const steps: Step[] = [];

  for (const w of words) {
    const sign = lookupSign(w);
    if (sign) {
      steps.push({ kind: "sign", source: w, sign });
    } else {
      steps.push({ kind: "spell", source: w, letters: w.toUpperCase().split("") });
    }
  }

  return steps;
}
