import { createFileRoute } from "@tanstack/react-router";
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { ClientOnly } from "@tanstack/react-router";
import { Button } from '@/components/ui/button';
import { ChevronLeft, ChevronRight, Play, Pause, RotateCcw } from 'lucide-react';
import { SIGN_ANIMATIONS } from '@/lib/sign-animations';
import type { SequenceToken } from '@/lib/sign-performance';
import ISLGloss from "@/components/ISLGloss";
const Signer3D = lazy(() => import("@/components/Signer3D"));
import { translate, APPROVED_SIGNS, ISLRTC_ALPHABET_VIDEO, type Step } from "@/lib/isl";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "SignWave Live Avatar — Voice & Text to ISL" },
      { name: "description", content: "Create AI-assisted ISL gloss drafts from messages, match official ISLRTC clips, and flag unsupported signs with SignWave." },
      { property: "og:title", content: "SignWave Live Avatar — Voice & Text to ISL" },
      { property: "og:description", content: "Create AI-assisted ISL gloss drafts, view matched official signer clips, and identify unsupported signs." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Index,
});

const OFFICIAL_ISL_LOOKUPS: Record<string, { label: string; url: string }> = {
  "accident": { label: "Accident", url: "https://divyangjan.depwd.gov.in/islrtc/search.php?id=29&search=Accident&type=list" },
  "pain": { label: "Ache / Pain", url: "https://divyangjan.depwd.gov.in/islrtc/search.php?id=40&search=Ache%2C+Pain&type=list" },
  "able": { label: "Able / Can", url: "https://divyangjan.depwd.gov.in/islrtc/search.php?id=13&search=Able%2C+Can&type=list" },
  "afternoon": { label: "Afternoon", url: "https://divyangjan.depwd.gov.in/islrtc/search.php?id=89&search=Afternoon&type=list" },
  "airport": { label: "Airport", url: "https://divyangjan.depwd.gov.in/islrtc/search.php?id=117&search=Airport&type=list" },
  "allergy": { label: "Allergy", url: "https://divyangjan.depwd.gov.in/islrtc/search.php?id=139&search=Allergy&type=list" },
  "ambulance": { label: "Ambulance", url: "https://divyangjan.depwd.gov.in/islrtc/search.php?id=165&search=Ambulance&type=list" },
  "answer": { label: "Answer", url: "https://divyangjan.depwd.gov.in/islrtc/search.php?id=184&search=Answer&type=list" },
  "apple": { label: "Apple", url: "https://divyangjan.depwd.gov.in/islrtc/search.php?id=195&search=Apple&type=list" },
  "ask": { label: "Ask / Question", url: "https://divyangjan.depwd.gov.in/islrtc/search.php?id=244&search=Ask%2C+Question&type=list" },
  "aunt": { label: "Aunt", url: "https://divyangjan.depwd.gov.in/islrtc/search.php?id=273&search=Aunt&type=list" },
  "available": { label: "Available", url: "https://divyangjan.depwd.gov.in/islrtc/search.php?id=279&search=Available&type=list" },
  "award": { label: "Award / Prize", url: "https://divyangjan.depwd.gov.in/islrtc/search.php?id=283&search=Award%2C+Prize&type=list" },
  "man": { label: "Man", url: "https://divyangjan.depwd.gov.in/islrtc/search.php?id=2055&search=Man&type=list" },
  "mango": { label: "Mango", url: "https://divyangjan.depwd.gov.in/islrtc/search.php?id=2058&search=Mango&type=list" },
  "market": { label: "Market", url: "https://divyangjan.depwd.gov.in/islrtc/search.php?id=2067&search=Market&type=list" },
  "medicine": { label: "Medicine", url: "https://divyangjan.depwd.gov.in/islrtc/search.php?id=2102&search=Medicine&type=list" },
  "message": { label: "Message", url: "https://divyangjan.depwd.gov.in/islrtc/search.php?id=2116&search=Message&type=list" },
  "metro": { label: "Metro", url: "https://divyangjan.depwd.gov.in/islrtc/search.php?id=2124&search=Metro&type=list" },
  "milk": { label: "Milk", url: "https://divyangjan.depwd.gov.in/islrtc/search.php?id=2137&search=Milk&type=list" },
  "morning": { label: "Morning", url: "https://divyangjan.depwd.gov.in/islrtc/search.php?id=2176&search=Morning&type=list" },
  "mother": { label: "Mother", url: "https://divyangjan.depwd.gov.in/islrtc/search.php?id=2181&search=Mother&type=list" },
  "my": { label: "My", url: "https://divyangjan.depwd.gov.in/islrtc/search.php?id=2212&search=My&type=list" },
  "air pollution": { label: "Air pollution", url: "https://divyangjan.depwd.gov.in/islrtc/search.php?id=113&search=Air+Pollution&type=list" },

  // Expanded official-video discovery catalog. These are search links, not pre-verified individual clips.
  "you": { label: "You", url: "https://www.youtube.com/@deafenabledfoundation/search?query=you" },
  "water": { label: "Water", url: "https://www.youtube.com/@deafenabledfoundation/search?query=water" },
  "food": { label: "Food", url: "https://www.youtube.com/@deafenabledfoundation/search?query=food" },
  "eat": { label: "Eat", url: "https://www.youtube.com/@deafenabledfoundation/search?query=eat" },
  "drink": { label: "Drink", url: "https://www.youtube.com/@deafenabledfoundation/search?query=drink" },
  "father": { label: "Father", url: "https://www.youtube.com/@deafenabledfoundation/search?query=father" },
  "family": { label: "Family", url: "https://www.youtube.com/@deafenabledfoundation/search?query=family" },
  "friend": { label: "Friend", url: "https://www.youtube.com/@deafenabledfoundation/search?query=friend" },
  "school": { label: "School", url: "https://www.youtube.com/@deafenabledfoundation/search?query=school" },
  "teacher": { label: "Teacher", url: "https://www.youtube.com/@deafenabledfoundation/search?query=teacher" },
  "student": { label: "Student", url: "https://www.youtube.com/@deafenabledfoundation/search?query=student" },
  "book": { label: "Book", url: "https://www.youtube.com/@deafenabledfoundation/search?query=book" },
  "bus": { label: "Bus", url: "https://www.youtube.com/@deafenabledfoundation/search?query=bus" },
  "train": { label: "Train", url: "https://www.youtube.com/@deafenabledfoundation/search?query=train" },
  "toilet": { label: "Toilet", url: "https://www.youtube.com/@deafenabledfoundation/search?query=toilet" },
  "bathroom": { label: "Bathroom", url: "https://www.youtube.com/@deafenabledfoundation/search?query=bathroom" },
  "tomorrow": { label: "Tomorrow", url: "https://www.youtube.com/@deafenabledfoundation/search?query=tomorrow" },
  "yesterday": { label: "Yesterday", url: "https://www.youtube.com/@deafenabledfoundation/search?query=yesterday" },
  "today": { label: "Today", url: "https://www.youtube.com/@deafenabledfoundation/search?query=today" },
  "now": { label: "Now", url: "https://www.youtube.com/@deafenabledfoundation/search?query=now" },
  "later": { label: "Later", url: "https://www.youtube.com/@deafenabledfoundation/search?query=later" },
  "time": { label: "Time", url: "https://www.youtube.com/@deafenabledfoundation/search?query=time" },
  "day": { label: "Day", url: "https://www.youtube.com/@deafenabledfoundation/search?query=day" },
  "hungry": { label: "Hungry", url: "https://www.youtube.com/@deafenabledfoundation/search?query=hungry" },
  "thirsty": { label: "Thirsty", url: "https://www.youtube.com/@deafenabledfoundation/search?query=thirsty" },
  "tired": { label: "Tired", url: "https://www.youtube.com/@deafenabledfoundation/search?query=tired" },
  "sick": { label: "Sick", url: "https://www.youtube.com/@deafenabledfoundation/search?query=sick" },
  "fine": { label: "Fine", url: "https://www.youtube.com/@deafenabledfoundation/search?query=fine" },
  "okay": { label: "Okay", url: "https://www.youtube.com/@deafenabledfoundation/search?query=okay" },
  "see": { label: "See", url: "https://www.youtube.com/@deafenabledfoundation/search?query=see" },
  "look": { label: "Look", url: "https://www.youtube.com/@deafenabledfoundation/search?query=look" },
  "hear": { label: "Hear", url: "https://www.youtube.com/@deafenabledfoundation/search?query=hear" },
  "speak": { label: "Speak", url: "https://www.youtube.com/@deafenabledfoundation/search?query=speak" },
  "talk": { label: "Talk", url: "https://www.youtube.com/@deafenabledfoundation/search?query=talk" },
  "know": { label: "Know", url: "https://www.youtube.com/@deafenabledfoundation/search?query=know" },
  "think": { label: "Think", url: "https://www.youtube.com/@deafenabledfoundation/search?query=think" },
  "feel": { label: "Feel", url: "https://www.youtube.com/@deafenabledfoundation/search?query=feel" },
  "like": { label: "Like", url: "https://www.youtube.com/@deafenabledfoundation/search?query=like" },
  "love": { label: "Love", url: "https://www.youtube.com/@deafenabledfoundation/search?query=love" },
  "happy": { label: "Happy", url: "https://www.youtube.com/@deafenabledfoundation/search?query=happy" },
  "sad": { label: "Sad", url: "https://www.youtube.com/@deafenabledfoundation/search?query=sad" },
  "angry": { label: "Angry", url: "https://www.youtube.com/@deafenabledfoundation/search?query=angry" },
  "afraid": { label: "Afraid", url: "https://www.youtube.com/@deafenabledfoundation/search?query=afraid" },
  "cold": { label: "Cold", url: "https://www.youtube.com/@deafenabledfoundation/search?query=cold" },
  "hot": { label: "Hot", url: "https://www.youtube.com/@deafenabledfoundation/search?query=hot" },
  "rain": { label: "Rain", url: "https://www.youtube.com/@deafenabledfoundation/search?query=rain" },
  "sun": { label: "Sun", url: "https://www.youtube.com/@deafenabledfoundation/search?query=sun" },
  "work": { label: "Work", url: "https://www.youtube.com/@deafenabledfoundation/search?query=work" },
  "play": { label: "Play", url: "https://www.youtube.com/@deafenabledfoundation/search?query=play" },
  "open": { label: "Open", url: "https://www.youtube.com/@deafenabledfoundation/search?query=open" },
  "close": { label: "Close", url: "https://www.youtube.com/@deafenabledfoundation/search?query=close" },
  "sit": { label: "Sit", url: "https://www.youtube.com/@deafenabledfoundation/search?query=sit" },
  "stand": { label: "Stand", url: "https://www.youtube.com/@deafenabledfoundation/search?query=stand" },
  "money": { label: "Money", url: "https://www.youtube.com/@deafenabledfoundation/search?query=money" },
  "police": { label: "Police", url: "https://www.youtube.com/@deafenabledfoundation/search?query=police" },
  "emergency": { label: "Emergency", url: "https://www.youtube.com/@deafenabledfoundation/search?query=emergency" },
  "call": { label: "Call", url: "https://www.youtube.com/@deafenabledfoundation/search?query=call" },
  "phone": { label: "Phone", url: "https://www.youtube.com/@deafenabledfoundation/search?query=phone" },
  "finished": { label: "Finished", url: "https://www.youtube.com/@deafenabledfoundation/search?query=finished" },
  "learn": { label: "Learn", url: "https://www.youtube.com/@deafenabledfoundation/search?query=learn" },
  "again": { label: "Again", url: "https://www.youtube.com/@deafenabledfoundation/search?query=again" },
  "safe": { label: "Safe", url: "https://www.youtube.com/@deafenabledfoundation/search?query=safe" },
  "danger": { label: "Danger", url: "https://www.youtube.com/@deafenabledfoundation/search?query=danger" },
  "goodbye": { label: "Goodbye", url: "https://www.youtube.com/@deafenabledfoundation/search?query=goodbye" },
  "welcome": { label: "Welcome", url: "https://www.youtube.com/@deafenabledfoundation/search?query=welcome" },
  "sorry": { label: "Sorry", url: "https://www.youtube.com/@deafenabledfoundation/search?query=sorry" },
  "please": { label: "Please", url: "https://www.youtube.com/@deafenabledfoundation/search?query=please" },
  "yes": { label: "Yes", url: "https://www.youtube.com/@deafenabledfoundation/search?query=yes" },
  "no": { label: "No", url: "https://www.youtube.com/@deafenabledfoundation/search?query=no" },
};

// DEF video IDs are mapped only when a specific relevant video was found.
// Other terms use the DEF channel's search page instead of inventing a video ID.
const DEF_ISL_VIDEO_LOOKUPS: Record<string, { label: string; video: string }> = {
  // Exact topic videos confirmed from Deaf Enabled Foundation's public posts.
  "family": { label: "Draw your family big with ISL · Deaf Enabled Foundation", video: "FQZGP0nSyOI" },
  "hello": { label: "Test Your Greetings Skills · Deaf Enabled Foundation", video: "erJK6HGuKkQ" },
  "hi": { label: "Test Your Greetings Skills · Deaf Enabled Foundation", video: "erJK6HGuKkQ" },
  "how are you": { label: "Test Your Greetings Skills · Deaf Enabled Foundation", video: "erJK6HGuKkQ" },
  "flick": { label: "Flick (verb) · Indian Sign Language · Deaf Enabled Foundation", video: "J7pMMOn53O0" },
  // These are instructional clips covering several verbs, not isolated word-only clips.
  "squeeze": { label: "Make Sentences With These Action Verbs · Deaf Enabled Foundation", video: "38tk8mtAUA8" },
  "pour": { label: "Make Sentences With These Action Verbs · Deaf Enabled Foundation", video: "38tk8mtAUA8" },
  "rub": { label: "Make Sentences With These Action Verbs · Deaf Enabled Foundation", video: "38tk8mtAUA8" },
  "spill": { label: "Make Sentences With These Action Verbs · Deaf Enabled Foundation", video: "38tk8mtAUA8" },
  "apply": { label: "Make Sentences With These Action Verbs · Deaf Enabled Foundation", video: "38tk8mtAUA8" },
};

type Frame = { punctuation?: string; sourceWord?: string; label: string; big: string; how: string; verified: boolean; validatedAnimation: boolean; word: string | null; video: string | null; lookupUrl: string | null };

function toFrames(steps: Step[]): Frame[] {
  return steps.flatMap((s): Frame[] =>
    s.kind === "sign"
      ? [{ label: s.sign.word, big: s.sign.emoji, how: s.sign.how, verified: Boolean(s.sign.video), validatedAnimation: s.sign.validatedAnimation === true, word: s.sign.word, video: s.sign.video || DEF_ISL_VIDEO_LOOKUPS[(s.sign.word || "").toLowerCase()]?.video || null, lookupUrl: DEF_ISL_VIDEO_LOOKUPS[(s.sign.word || "").toLowerCase()] || s.sign.video ? null : `https://www.youtube.com/@deafenabledfoundation/search?query=${encodeURIComponent(s.sign.word)}` }]
      : DEF_ISL_VIDEO_LOOKUPS[s.source.toLowerCase()]
        ? [{
            label: s.source,
            big: s.source.toUpperCase(),
            how: DEF_ISL_VIDEO_LOOKUPS[s.source.toLowerCase()].label,
            verified: false,
            validatedAnimation: false,
            word: s.source,
            video: DEF_ISL_VIDEO_LOOKUPS[s.source.toLowerCase()].video,
            lookupUrl: null,
          }]
        : s.letters.map((l, i) => ({
            label: `Spell "${s.source}" · ${i + 1}/${s.letters.length}`,
            big: l,
            how: `Experimental avatar letter pose for ${l}. Check a human ISL alphabet reference for the correct handshape and movement.`,
            verified: false,
            validatedAnimation: false,
            word: null,
            video: null,
            // Prefer a known official ISLRTC entry; otherwise open its searchable dictionary.
            lookupUrl: OFFICIAL_ISL_LOOKUPS[s.source.toLowerCase()]?.url ?? "https://divyangjan.depwd.gov.in/islrtc/",
          })),
  );
}

// Avatar-only expansion preserves punctuation and never invents an animation for an unmapped word.
function toAvatarFrames(message: string): Frame[] {
  return (message.match(/[^,.;!?]+[,.;!?]*/g) ?? []).flatMap((clause) => {
    const punctuation = clause.match(/[,.;!?]+$/)?.[0] ?? '';
    const expanded = toFrames(translate(clause)).flatMap((frame): Frame[] => {
      if (!frame.word || SIGN_ANIMATIONS[frame.word]) return [frame];
      const letters = frame.word.toUpperCase().replace(/[^A-Z0-9]/g, '').split('');
      return letters.map((letter, i) => ({ ...frame, word: null, sourceWord: frame.word ?? '', big: letter,
        label: `Spell "${frame.word}" · ${i + 1}/${letters.length}`,
        how: `Experimental avatar letter pose for ${letter}. Check a human ISL alphabet reference for the correct handshape and movement.`, validatedAnimation: false }));
    });
    const last = expanded[expanded.length - 1];
    if (last) last.punctuation = punctuation;
    return expanded;
  });
}

function Index() {
  const [text, setText] = useState("");
  const [frames, setFrames] = useState<Frame[]>([]);
  const [avatarFrames, setAvatarFrames] = useState<Frame[]>([]);
  const [avatarRevision, setAvatarRevision] = useState(0);
  const [idx, setIdx] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [listening, setListening] = useState(false);
  const [mode, setMode] = useState<"hybrid" | "avatar">("hybrid");
  const [micOk, setMicOk] = useState(true);
  const [voiceError, setVoiceError] = useState("");
  const [translationNotice, setTranslationNotice] = useState("");
  const [slowPlayback, setSlowPlayback] = useState(false);
  const [phraseQuery, setPhraseQuery] = useState("");
  const [officialQuery, setOfficialQuery] = useState("");
  const recRef = useRef<any>(null);
  const transcriptRef = useRef("");
  const recognitionErrorRef = useRef(false);

  useEffect(() => {
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SR) return setMicOk(false);
    const r = new SR();
    r.lang = "en-IN";
    r.interimResults = true;
    r.continuous = false;
    r.onresult = (e: any) => {
      const results = Array.from(e.results as ArrayLike<any>);
      const transcript = results.map((x: any) => x[0]?.transcript ?? "").join(" ").replace(/\s+/g, " ").trim();
      transcriptRef.current = transcript;
      setText(transcript);
    };
    r.onerror = (e: any) => {
      recognitionErrorRef.current = true;
      setVoiceError(e?.error === "not-allowed" ? "Microphone access was blocked. Allow microphone access in your browser settings." : `Voice input error: ${e?.error ?? "please try again"}.`);
      setListening(false);
    };
    r.onend = () => {
      setListening(false);
      // Prefer the recognizer's transcript over querying the first textarea in the DOM.
      const finalText = transcriptRef.current.trim();
      if (finalText) go(finalText);
      else if (!recognitionErrorRef.current) setVoiceError("No speech was detected. Try again or type your message.");
    };
    recRef.current = r;
  }, []);

  useEffect(() => {
    if (!playing || mode === "avatar") return;
    if (idx >= frames.length - 1) return setPlaying(false);
    const isClip = mode === "hybrid" && !!frames[idx]?.video && !frames[idx]?.validatedAnimation;
    // Official clips advance the moment YouTube reports "ended"; the timer is only a safety net.
    const t = setTimeout(() => setIdx((i) => i + 1), (isClip ? 15000 : frames[idx]?.verified ? 2200 : 1100) * (slowPlayback ? 1.8 : 1));
    const onMsg = (e: MessageEvent) => {
      if (!isClip || typeof e.data !== "string" || !e.origin.includes("youtube")) return;
      try {
        const d = JSON.parse(e.data);
        if (d?.info?.playerState === 0 || (d?.event === "onStateChange" && d?.info === 0)) setIdx((i) => i + 1);
      } catch { /* ignore non-JSON */ }
    };
    window.addEventListener("message", onMsg);
    return () => { clearTimeout(t); window.removeEventListener("message", onMsg); };
  }, [playing, idx, frames, mode, slowPlayback]);

  const go = (t = text) => {
    setVoiceError("");
    setTranslationNotice("");
    const f = toFrames(translate(t));
    setFrames(f);
    setAvatarFrames(toAvatarFrames(t));
    setAvatarRevision((r) => r + 1);
    setIdx(0);
    setPlaying(f.length > 0);
    if (!t.trim()) {
      setTranslationNotice("Enter a word or short message to get started.");
    } else if (f.length === 0) {
      setTranslationNotice("No words could be processed. Try a short phrase using letters and spaces.");
    } else if (mode === "hybrid" && f.some((frame) => frame.video)) {
      setTranslationNotice("Each word's video plays in order. Use Pause or Slow playback if you need more time.");
    }
  };

  const mic = () => {
    if (!recRef.current) return;
    if (listening) { recRef.current.stop(); return; }
    setVoiceError("");
    transcriptRef.current = "";
    recognitionErrorRef.current = false;
    try {
      recRef.current.start();
      setListening(true);
    } catch {
      setVoiceError("Voice input could not start. Stop any active recording and try again.");
    }
  };

  const displayFrames = mode === 'avatar' ? avatarFrames : frames;
  const cur = displayFrames[idx];
  const avatarSequence = useMemo<SequenceToken[]>(() => avatarFrames.map((f) => ({ word: f.word, letter: f.word ? undefined : f.big, punctuation: f.punctuation, sourceWord: f.sourceWord })), [avatarFrames]);
  const seek = (index: number, play = false) => { setIdx(index); setPlaying(play); setAvatarRevision((r) => r + 1); };
  const changeMode = (next: 'avatar' | 'hybrid') => { setMode(next); setIdx(0); setAvatarRevision((r) => r + 1); };
  const quick = ["Hello", "Thank you", "I need help", "Where is the hospital?"];
  const phraseGroups = [
    { title: "Greetings & introductions", items: ["Hello", "Good morning", "Good night", "What is your name?", "My name is Rahul", "Nice to meet you", "How are you?", "I am happy", "Thank you", "You are my friend"] },
    { title: "Needs & everyday life", items: ["I need help", "I need water", "I want food", "I want to drink water", "Please wait", "Come here", "Please come", "Go there", "Stop please", "I want to go home"] },
    { title: "Health & safety", items: ["Call a doctor", "Where is the hospital?", "I need a doctor", "I am not feeling good", "Please help me", "I need water now", "I am hurt", "Call my family", "I need help now", "Please stop"] },
    { title: "School & social", items: ["Where is the school?", "I love my family", "You are a good friend", "I understand", "I do not understand", "What is this?", "Where are you?", "Please tell me", "See you today", "Thank you for helping me"] },
    { title: "Home & travel", items: ["Where is my home?", "I want to go home", "Come with me", "Go to school", "Where is the bus?", "I need to go now", "Please come here", "Wait for me", "This is my house", "Where should I go?"] },
    { title: "Time & conversation", items: ["What time is it?", "See you tomorrow", "See you later", "I am here today", "Are you okay?", "Yes, I understand", "No, I do not understand", "Please repeat", "Can you help me?", "Thank you very much"] },
  ];
  const visiblePhrases = phraseGroups.map((group) => ({
    ...group,
    items: group.items.filter((phrase) => phrase.toLowerCase().includes(phraseQuery.toLowerCase().trim())),
  })).filter((group) => group.items.length > 0);

  // Clear badge text based on status
  const badgeText = (() => {
    if (mode === "hybrid" && cur?.validatedAnimation) return "ISL animation reviewed and validated";
    if (mode === "hybrid" && cur?.video) return "Reference video · confirm the sign and context";
    if (mode === "avatar" && cur?.word && cur?.video) return "⚠️ Experimental 3D pose/fingerspelling · NOT validated ISL";
    if (mode === "avatar" && cur?.word) return "⚠️ Experimental 3D pose/fingerspelling · NOT verified ISL";
    return "🔤 Fingerspelling · handshape not validated";
  })();

  return (
    <main className="min-h-screen bg-background px-4 py-8">
      <div className="app-shell mx-auto space-y-6">
        <header>
          <p className="text-sm font-semibold uppercase tracking-widest text-primary">SignWave Live Avatar · ISL learning prototype</p>
          <h1 className="font-display text-4xl leading-tight text-foreground">Speak or type.<br />See it in sign.</h1>
          <p className="mt-2 text-muted-foreground">The full-body 3D avatar has a procedural two-hand rig with individually articulated fingers. Its movements are illustrative prototypes, not motion-captured or expert-validated ISL. Reference videos are shown where mapped. Word-by-word output is a learning aid, not a validated sentence-level ISL translation.</p>
        </header>

        <div className="mode-toggle" role="group" aria-label="Choose sign display mode">
          <button className={mode === "avatar" ? "mode-on" : "mode-off"} onClick={() => changeMode("avatar")}>3D Avatar (experimental)</button>
          <button className={mode === "hybrid" ? "mode-on" : "mode-off"} onClick={() => changeMode("hybrid")}>Official video reference</button>
        </div>
        <div className="avatar-frame">
          {mode === "hybrid" && !cur?.validatedAnimation ? (
            cur?.video ? (
              <div className="relative h-full w-full">
                <iframe key={cur.video + idx} className="h-full w-full" title={`ISL sign: ${cur.label}`} allow="autoplay; encrypted-media; picture-in-picture" allowFullScreen
                  onLoad={(e) => e.currentTarget.contentWindow?.postMessage(JSON.stringify({ event: "listening", id: cur.video }), "*")}
                  src={`https://www.youtube-nocookie.com/embed/${cur.video}?autoplay=1&mute=1&enablejsapi=1&controls=1&rel=0&modestbranding=1&playsinline=1`} />
                <a className="absolute bottom-2 right-2 rounded-full bg-background/95 px-3 py-2 text-xs font-semibold text-foreground shadow" href={`https://www.youtube.com/watch?v=${cur.video}`} target="_blank" rel="noreferrer">Video not loading? Open on YouTube ↗</a>
              </div>
            ) : cur ? (
              <div className="relative h-full w-full">
                {!cur.word ? (
                  <>
                    <iframe key="isl-alphabet-reference" className="h-full w-full" title="Human ISL alphabet fingerspelling reference"
                      allow="autoplay; encrypted-media; picture-in-picture" allowFullScreen
                      src={`https://www.youtube.com/embed/${ISLRTC_ALPHABET_VIDEO}?autoplay=1&mute=1&controls=1&rel=0&modestbranding=1&playsinline=1`} />
                    <a className="absolute top-3 right-3 rounded-full bg-background/95 px-3 py-2 text-xs font-semibold text-foreground shadow"
                      href={`https://www.youtube.com/watch?v=${ISLRTC_ALPHABET_VIDEO}`} target="_blank" rel="noreferrer">Open alphabet lesson on YouTube ↗</a>
                    <div className="absolute bottom-3 left-3 right-3 rounded-xl bg-background/95 p-3 text-center shadow">
                      <span className="font-display text-4xl text-foreground">{cur.big}</span>
                      <p className="font-semibold text-foreground">Human alphabet reference · spell “{cur.label.replace(/^Spell ["“]|["”] ·.*$/g, "")}”</p>
                      <p className="text-sm text-muted-foreground">The letter shown is part of fingerspelling, not a word-level sign.</p>
                    </div>
                  </>
                ) : (
                  <div className="flex h-full flex-col items-center justify-center gap-3 p-4 text-center">
                    <span className="font-display text-6xl text-foreground">{cur.big}</span>
                    <p className="font-semibold text-foreground">Look up “{cur.word}” in the official dictionary</p>
                    <p className="max-w-md text-sm text-muted-foreground">No locally mapped video clip is available yet. Open the official ISLRTC dictionary entry, then add a clip only after its exact meaning and usage are checked.</p>
                    {cur.lookupUrl && <a className="chip" href={cur.lookupUrl} target="_blank" rel="noreferrer">{cur.lookupUrl.endsWith("/islrtc/") ? "Search the official ISLRTC dictionary ↗" : `Open official ISLRTC entry for “${cur.word}” ↗`}</a>}
                    <a className="chip" href={`https://www.youtube.com/@deafenabledfoundation/search?query=${encodeURIComponent(cur.word)}`} target="_blank" rel="noreferrer">Explore additional signer references ↗</a>
                    <a className="chip" href="https://def.org.in/def-isl-app/" target="_blank" rel="noreferrer">Explore DEF-ISL reference ↗</a>
                  </div>
                )}
              </div>
            ) : (
              <div className="grid h-full place-items-center p-6 text-center text-muted-foreground">Select a message to explore a reference video or an experimental 3D gesture</div>
            )
          ) : (
          <ClientOnly fallback={null}>
            <Suspense fallback={<div className="grid h-full place-items-center p-6 text-center text-muted-foreground">Loading 3D avatar…</div>}>
              <Signer3D sequence={avatarSequence} position={idx} revision={avatarRevision} playing={mode === 'avatar' && playing} speed={slowPlayback ? 1 / 1.8 : 1}
                onSignStart={setIdx} onSignComplete={() => {}} onSequenceComplete={() => setPlaying(false)} />
            </Suspense>
          </ClientOnly>
          )}
          {mode === "avatar" && cur && !cur.word && <span className="avatar-letter">{cur.big}</span>}
        </div>

        <section className="stage" aria-live="polite">
          {cur ? (
            <>
              <span className={mode === "hybrid" && cur.validatedAnimation ? "badge-verified" : "badge-spell"}>{badgeText}</span>
              <div className="key-in text-5xl font-display" key={idx}>{cur.big}</div>
              <p className="text-2xl font-display text-foreground">{cur.label}</p>
              {mode === "avatar" && cur.video && (
                <button
                  className="btn-primary mt-2"
                  onClick={() => changeMode("hybrid")}
                  aria-label={`Watch official ISLRTC reference for ${cur.label}`}
                >
                  Watch official ISL reference for “{cur.label}” ↗
                </button>
              )}
              {mode === "avatar" && cur.word && (
                <p className="text-xs text-muted-foreground">
                  The 3D movement is experimental and is not a validated ISL translation. Use the official reference video to confirm the handshape, orientation, location and movement.
                </p>
              )}
              {(mode === "avatar" || !cur.video) && <p className="text-muted-foreground">{cur.how}</p>}
              {cur.lookupUrl && (
                <a className="chip" href={cur.lookupUrl} target="_blank" rel="noreferrer">
                  {cur.lookupUrl.endsWith("/islrtc/") ? "Search official ISLRTC dictionary ↗" : "Open official ISLRTC dictionary entry ↗"}
                </a>
              )}
              <div className="flex w-full items-center gap-2 pt-2">
                <Button variant="outline" size="icon" onClick={() => seek(Math.max(0, idx - 1))} aria-label="Previous" title="Previous"><ChevronLeft /></Button>
                <div role="progressbar" aria-label="Sequence progress" aria-valuemin={0} aria-valuemax={displayFrames.length} aria-valuenow={idx + 1} className="h-2 flex-1 rounded-full bg-muted"><div className="h-2 rounded-full bg-primary transition-all" style={{ width: `${((idx + 1) / displayFrames.length) * 100}%` }} /></div>
                <Button variant="outline" size="icon" onClick={() => seek(Math.min(displayFrames.length - 1, idx + 1))} aria-label="Next" title="Next"><ChevronRight /></Button>
                <Button variant="outline" size="icon" onClick={() => { if (idx >= displayFrames.length - 1 && !playing) seek(0, true); else setPlaying(!playing); }} aria-label={playing ? 'Pause' : 'Play'} title={playing ? 'Pause' : 'Play'}>{playing ? <Pause /> : <Play />}</Button>
                <Button variant="outline" size="icon" onClick={() => seek(0, true)} aria-label="Play again" title="Play again"><RotateCcw /></Button>
              </div>
            </>
          ) : (
            <p className="text-muted-foreground">Signs will appear here</p>
          )}
        </section>

        {frames.length > 0 && (
          <section className="rounded-2xl border bg-card p-4 space-y-2" aria-live="polite">
            <p className="text-sm font-semibold text-foreground">Original message (keep this visible)</p>
            <p className="text-lg text-foreground break-words">{text}</p>
            <p className="text-sm text-muted-foreground">This sequence is word-by-word assistance, not a validated ISL sentence. Grammar, negation, questions, names, and context may need a fluent signer.</p>
            <a className="chip inline-flex" href={`https://www.youtube.com/@deafenabledfoundation/search?query=${encodeURIComponent(text.trim())}`} target="_blank" rel="noreferrer">Search Deaf Enabled Foundation videos for the whole message ↗</a>
            <a className="chip inline-flex" href={`https://www.google.com/search?q=${encodeURIComponent(`site:divyangjan.depwd.gov.in/islrtc ${text.trim()}`)}`} target="_blank" rel="noreferrer">Search ISLRTC dictionary entries for the whole message ↗</a>
            <p className="text-xs text-muted-foreground">If there is no exact sentence result, search important words separately. ISL does not always follow English word order.</p>
            <label className="flex items-center gap-2 text-sm text-foreground font-medium">
              <input type="checkbox" checked={slowPlayback} onChange={(e) => setSlowPlayback(e.target.checked)} />
              Slow playback (recommended for learning)
            </label>
          </section>
        )}

        <section className="space-y-3">
          <label htmlFor="message-input" className="text-sm font-semibold text-foreground">Your message</label>
          <textarea id="message-input" className="field" rows={3} value={text} onChange={(e) => setText(e.target.value)} placeholder="For example: Hello, I need help…" aria-describedby="message-help" />
          <p id="message-help" className="text-sm text-muted-foreground">Type a short message or choose a quick phrase below. Then select Translate to view available references.</p>
          {translationNotice && <p role="status" aria-live="polite" className="text-sm text-muted-foreground">{translationNotice}</p>}
          {voiceError && <p role="alert" className="text-sm text-destructive">{voiceError}</p>}
          <div className="flex gap-3">
            <button className="btn-primary flex-1" onClick={() => go()} disabled={!text.trim()}>Translate text to sign</button>
            <button className={listening ? "btn-mic btn-mic-on" : "btn-mic"} onClick={mic} disabled={!micOk} aria-label={listening ? "Stop voice input" : "Start voice input"} title={listening ? "Stop voice input" : "Start voice input"}>{listening ? "■" : "🎤"}</button>
          </div>
          {!micOk && <p className="text-sm text-muted-foreground">Voice input is not supported in this browser. Try Chrome or type your message instead.</p>}
          {micOk && <p className="text-xs text-muted-foreground">Voice recognition uses your browser speech service (English–India). Microphone permission and an internet connection may be required.</p>}
          <div className="flex flex-wrap gap-2">
            {quick.map((q) => <button key={q} className="chip" onClick={() => { setText(q); go(q); }}>{q}</button>)}
          </div>
          <ISLGloss message={text} />
        </section>

        <section className="rounded-2xl border bg-card p-4 space-y-2">
          <h2 className="text-xl font-display text-foreground">Explore the full official ISL dictionary</h2>
          <p className="text-sm text-muted-foreground">This project currently contains a small local set of linked dictionary clips. ISLRTC’s Government of India dictionary provides a much larger searchable collection, including everyday, academic, medical, legal, technical, and regional vocabulary.</p>
          <a className="btn-primary inline-flex items-center justify-center gap-2" href="https://divyangjan.depwd.gov.in/islrtc/" target="_blank" rel="noreferrer">Search official ISLRTC dictionary ↗</a>
          <p className="text-xs text-muted-foreground">The official dictionary opens separately. Its full catalogue is not automatically copied into this app, and only individually sourced clips are counted in the local dictionary.</p>
        </section>

        <section className="rounded-2xl border bg-card p-4 space-y-3">
          <div>
            <h2 className="text-xl font-display text-foreground">Additional official ISLRTC dictionary entries</h2>
            <p className="text-sm text-muted-foreground">Browse 24 more official dictionary entry pages. These open on the Government of India dictionary site; they are not counted as bundled local video clips unless separately imported and checked.</p>
          </div>
          <label htmlFor="official-entry-search" className="text-sm font-semibold text-foreground">Search dictionary entries</label>
          <input id="official-entry-search" className="field" value={officialQuery} onChange={(e) => setOfficialQuery(e.target.value)} placeholder="Search words like water, hospital, morning…" aria-label="Search official dictionary entries" />
          <div className="flex flex-wrap gap-2">
            {Object.entries(OFFICIAL_ISL_LOOKUPS)
              .filter(([key, entry]) => `${key} ${entry.label}`.toLowerCase().includes(officialQuery.trim().toLowerCase()))
              .map(([key, entry]) => (
                <a key={key} className="chip" href={entry.url} target="_blank" rel="noreferrer">{entry.label} ↗</a>
              ))}
          </div>
          {Object.entries(OFFICIAL_ISL_LOOKUPS).filter(([key, entry]) => `${key} ${entry.label}`.toLowerCase().includes(officialQuery.trim().toLowerCase())).length === 0 && (
            <p className="text-sm text-muted-foreground">No matching local links. Try another word or use the full ISLRTC dictionary above.</p>
          )}
        </section>

        <section className="rounded-2xl border bg-card p-4 space-y-4">
          <div>
            <h2 className="text-xl font-display text-foreground">Everyday phrase library</h2>
            <p className="mt-1 text-sm text-muted-foreground">60 ready-to-practice messages across greetings, daily needs, health, and school. Select one to play it through the current dictionary/fingerspelling system.</p>
          </div>
          <input className="field" value={phraseQuery} onChange={(e) => setPhraseQuery(e.target.value)} placeholder="Search phrases…" aria-label="Search phrase library" />
          {visiblePhrases.map((group) => (
            <div key={group.title} className="space-y-2">
              <h3 className="font-semibold text-foreground">{group.title}</h3>
              <div className="flex flex-wrap gap-2">
                {group.items.map((phrase) => (
                  <button key={phrase} className="chip" onClick={() => { setText(phrase); go(phrase); }}>{phrase}</button>
                ))}
              </div>
            </div>
          ))}
          {visiblePhrases.length === 0 && <p className="text-sm text-muted-foreground">No matching phrases. Try “help”, “water”, or “school”.</p>}
          <p className="text-xs text-muted-foreground">These are practice messages, not verified sentence translations. Words without an individual dictionary entry are spelled out; ISL grammar and full-sentence signs require expert review.</p>
        </section>

        <details className="rounded-2xl border bg-card p-4">
          <summary className="cursor-pointer font-semibold text-foreground">Local dictionary clips ({new Set(Object.values(APPROVED_SIGNS).map((s) => s.word)).size} signs)</summary>
          <div className="mt-3 flex flex-wrap gap-2">
            {[...new Set(Object.values(APPROVED_SIGNS).map((s) => s.word))].map((w) => <span key={w} className="chip">{w}</span>)}
          </div>
        </details>
      </div>
    </main>
  );
}
