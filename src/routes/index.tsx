import { createFileRoute } from "@tanstack/react-router";
import { Component, lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import type { ErrorInfo, ReactNode } from "react";
import { ClientOnly } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import {
  ChevronLeft,
  ChevronRight,
  Play,
  Pause,
  Square,
  RotateCcw,
  Sparkles,
  ExternalLink,
  Copy,
  Check,
  Search,
  BookOpen,
  Mic,
  MicOff,
  Volume2,
  Globe,
} from "lucide-react";
import { getSignAnimation, isReviewedAnimation } from "@/lib/sign-animations";
import type { SequenceToken } from "@/lib/sign-performance";
import ISLGloss from "@/components/ISLGloss";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import PracticeTracker from "@/components/PracticeTracker";
import SignQuiz from "@/components/SignQuiz";
import GrammarGuide from "@/components/GrammarGuide";
const Signer3D = lazy(() => import("@/components/Signer3D"));
import { translate, APPROVED_SIGNS, ISLRTC_ALPHABET_VIDEO, splitIntoDisplayLetters, type Step } from "@/lib/isl";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "SignWave Live Avatar — Voice & Text to ISL" },
      { name: "description", content: "Create AI-assisted ISL gloss drafts from messages, match official ISLRTC clips, and practice Indian Sign Language with 3D avatar animations." },
      { property: "og:title", content: "SignWave Live Avatar — Voice & Text to ISL" },
      { property: "og:description", content: "Interactive Indian Sign Language learning platform with procedural 3D avatar, official ISLRTC video references, and AI glossing." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

// Official 24 Government of India ISLRTC portal dictionary page entries
const ISLRTC_PORTAL_PAGES: Record<string, { label: string; url: string }> = {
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
};

// Additional reference searches on Deaf Enabled Foundation (DEF) YouTube channel
const DEF_VIDEO_SEARCHES: Record<string, { label: string; url: string }> = {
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

// Combined dictionary lookups for fallback searches
const ALL_DICTIONARY_LOOKUPS: Record<string, { label: string; url: string }> = {
  ...ISLRTC_PORTAL_PAGES,
  ...DEF_VIDEO_SEARCHES,
};

const DEF_ISL_VIDEO_LOOKUPS: Record<string, { label: string; video: string }> = {
  "family": { label: "Draw your family big with ISL · Deaf Enabled Foundation", video: "FQZGP0nSyOI" },
  "hello": { label: "Test Your Greetings Skills · Deaf Enabled Foundation", video: "erJK6HGuKkQ" },
  "hi": { label: "Test Your Greetings Skills · Deaf Enabled Foundation", video: "erJK6HGuKkQ" },
  "how are you": { label: "Test Your Greetings Skills · Deaf Enabled Foundation", video: "erJK6HGuKkQ" },
  "flick": { label: "Flick (verb) · Indian Sign Language · Deaf Enabled Foundation", video: "J7pMMOn53O0" },
  "squeeze": { label: "Make Sentences With These Action Verbs · Deaf Enabled Foundation", video: "38tk8mtAUA8" },
  "pour": { label: "Make Sentences With These Action Verbs · Deaf Enabled Foundation", video: "38tk8mtAUA8" },
  "rub": { label: "Make Sentences With These Action Verbs · Deaf Enabled Foundation", video: "38tk8mtAUA8" },
  "spill": { label: "Make Sentences With These Action Verbs · Deaf Enabled Foundation", video: "38tk8mtAUA8" },
  "apply": { label: "Make Sentences With These Action Verbs · Deaf Enabled Foundation", video: "38tk8mtAUA8" },
};

type Frame = {
  punctuation?: string;
  sourceWord?: string;
  label: string;
  big: string;
  how: string;
  verified: boolean;
  validatedAnimation: boolean;
  illustrativeAnimation?: boolean;
  word: string | null;
  video: string | null;
  lookupUrl: string | null;
  /** Text-only fallback for scripts without a mapped ISL sign or fingerspelling. */
  textOnly?: boolean;
};

function toFrames(steps: Step[]): Frame[] {
  return steps.flatMap((s): Frame[] =>
    s.kind === "sign"
      ? [{
          label: s.sign.word,
          sourceWord: s.source,
          big: s.sign.emoji,
          how: s.sign.how,
          verified: Boolean(s.sign.video),
          // A prototype animation is never evidence of a reviewed ISL sign.
          validatedAnimation: false,
          word: s.sign.word,
          video: s.sign.video || DEF_ISL_VIDEO_LOOKUPS[(s.sign.word || "").toLowerCase()]?.video || null,
          lookupUrl: DEF_ISL_VIDEO_LOOKUPS[(s.sign.word || "").toLowerCase()] || s.sign.video
            ? null
            : (ALL_DICTIONARY_LOOKUPS[(s.sign.word || "").toLowerCase()]?.url ?? `https://www.youtube.com/@deafenabledfoundation/search?query=${encodeURIComponent(s.sign.word)}`),
        }]
      : DEF_ISL_VIDEO_LOOKUPS[s.source.toLowerCase()]
        ? [{
            label: s.source,
            sourceWord: s.source,
            big: s.source.toUpperCase(),
            how: DEF_ISL_VIDEO_LOOKUPS[s.source.toLowerCase()].label,
            verified: false,
            validatedAnimation: false,
            word: s.source,
            video: DEF_ISL_VIDEO_LOOKUPS[s.source.toLowerCase()].video,
            lookupUrl: null,
          }]
        : !/^[A-Za-z0-9]+$/.test(s.source)
        ? splitIntoDisplayLetters(s.source).map((letter, i, letters) => ({
            label: `Letter ${i + 1}/${letters.length} · “${s.source}”`,
            big: letter,
            how: `No ISL sign is mapped for this word. Showing original-script letter ${i + 1} of ${letters.length}.`,
            verified: false,
            validatedAnimation: false,
            word: null,
            sourceWord: s.source,
            textOnly: true,
            video: null,
            lookupUrl: "https://divyangjan.depwd.gov.in/islrtc/",
          }))
        : s.letters.map((l, i) => ({
            label: `Spell "${s.source}" · ${i + 1}/${s.letters.length}`,
            big: l,
            how: `Experimental prototype movement for letter ${l}; this is not verified ISL fingerspelling. Use the official alphabet video reference for accurate handshapes.`,
            verified: false,
            validatedAnimation: false,
            word: null,
            sourceWord: s.source,
            video: null,
            lookupUrl: ALL_DICTIONARY_LOOKUPS[s.source.toLowerCase()]?.url ?? "https://divyangjan.depwd.gov.in/islrtc/",
          })),
  );
}

function toAvatarFrames(message: string): Frame[] {
  return (message.match(/[^,.;!?]+[,.;!?]*/g) ?? []).flatMap((clause) => {
    const punctuation = clause.match(/[,.;!?]+$/)?.[0] ?? "";
    const expanded = toFrames(translate(clause)).flatMap((frame): Frame[] => {
      // These frames already represent one letter; never re-expand their
      // descriptive label into unrelated characters.
      if (frame.textOnly) return [frame];
      if (!frame.word && /^[A-Za-z0-9]$/.test(frame.big)) return [{ ...frame, how: "No reviewed 3D fingerspelling motion is available. The avatar will stay neutral; use the official alphabet video reference for accurate handshapes." }];

      const candidate = frame.sourceWord || frame.word || frame.label;
      const anim = getSignAnimation(candidate);
      if (anim) {
        const reviewed = isReviewedAnimation(anim);
        return [{
          ...frame,
          word: frame.word || candidate,
          validatedAnimation: reviewed,
          illustrativeAnimation: !reviewed,
          how: reviewed
            ? frame.how
            : 'Experimental 3D prototype motion (not verified ISL). Switch to Official video reference for source-backed signing.',
        }];
      }
      const raw = candidate.toUpperCase().replace(/[^A-Z0-9]/g, "");
      if (!raw) {
        const preserved = frame.word || frame.label || "";
        return [{
          ...frame,
          word: null,
          sourceWord: preserved,
          big: preserved,
          label: `Text preserved · ${preserved}`,
          how: "No mapped 3D sign or supported fingerspelling is available for this script. The original text is shown without inventing a gesture.",
          validatedAnimation: false,
          textOnly: true,
        }];
      }
      const letters = raw.split("");
      return letters.map((letter, i) => ({
        ...frame,
        word: null,
        sourceWord: frame.word || frame.label || "",
        big: letter,
        label: `Spell "${frame.word || frame.label}" · ${i + 1}/${letters.length}`,
        how: "No reviewed 3D fingerspelling motion is available. The avatar will stay neutral; use the official alphabet video reference for accurate handshapes.",
        validatedAnimation: false,
        illustrativeAnimation: true,
      }));
    });
    const last = expanded[expanded.length - 1];
    if (last) last.punctuation = punctuation;
    return expanded;
  });
}

class Signer3DErrorBoundary extends Component<
  { children: ReactNode; onUseVideos: () => void },
  { hasError: boolean }
> {
  override state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  override componentDidCatch(error: Error, info: ErrorInfo) {
    // Keep a GLB/WebGL failure inside the avatar panel rather than replacing
    // the entire translator with the root application error screen.
    console.error("SignWave 3D avatar failed", error, info.componentStack);
  }

  override render() {
    if (this.state.hasError) {
      return (
        <div className="grid h-full w-full place-items-center p-6 text-center" role="alert">
          <div className="max-w-sm space-y-3">
            <span className="text-4xl" aria-hidden="true">🤟</span>
            <p className="font-semibold text-foreground">The 3D avatar could not load on this device.</p>
            <p className="text-sm text-muted-foreground">
              Your text translator and original video-reference mode are still available.
            </p>
            <button type="button" className="chip" onClick={this.props.onUseVideos}>
              Use official video references
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

function Index() {
  const [text, setText] = useState("");
  const [frames, setFrames] = useState<Frame[]>([]);
  const [avatarFrames, setAvatarFrames] = useState<Frame[]>([]);
  const [avatarRevision, setAvatarRevision] = useState(0);
  const avatarCompleted = useRef(false);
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
  const [dictTab, setDictTab] = useState<"portal" | "def">("portal");
  const [copied, setCopied] = useState(false);
  const [practicedCount, setPracticedCount] = useState(0);

  const [selectedVoiceLang, setSelectedVoiceLang] = useState<"en-IN" | "hi-IN" | "en-US">("en-IN");
  const [isRecognizing, setIsRecognizing] = useState(false);
  const activeRecognizerRef = useRef<any>(null);
  const recognitionErrorOccurredRef = useRef(false);
  const recognitionPendingRef = useRef(false);
  const manualStopRecognizerRef = useRef<any>(null);

  useEffect(() => {
    try {
      const saved = localStorage.getItem("signwave_practiced_signs");
      if (saved) {
        const parsed: unknown = JSON.parse(saved);
        setPracticedCount(
          Array.isArray(parsed) ? parsed.filter((item) => typeof item === "string").length : 0,
        );
      }
    } catch {}
  }, []);

  useEffect(() => {
    return () => {
      // Clear the ref before aborting so late browser events cannot update state
      // after this page has unmounted.
      const recognizer = activeRecognizerRef.current;
      activeRecognizerRef.current = null;
      recognitionPendingRef.current = false;
      manualStopRecognizerRef.current = null;
      if (recognizer) {
        try {
          recognizer.abort();
        } catch {}
      }
    };
  }, []);

  const toggleVoiceInput = async () => {
    // Stop or cancel the active recognizer before starting another one.
    if (activeRecognizerRef.current) {
      const current = activeRecognizerRef.current;
      try {
        if (isRecognizing) {
          // A deliberate Stop & Sign should use the exact transcript currently
          // visible in the input, including the browser's latest interim words.
          manualStopRecognizerRef.current = current;
          current.stop();
        } else {
          if (manualStopRecognizerRef.current === current) manualStopRecognizerRef.current = null;
          current.abort();
        }
      } catch {
        if (manualStopRecognizerRef.current === current) manualStopRecognizerRef.current = null;
      }
      setIsRecognizing(false);
      return;
    }

    // A permission prompt can take several seconds. Prevent double-clicks from
    // creating overlapping SpeechRecognition instances while it is pending.
    if (recognitionPendingRef.current) return;

    setVoiceError("");
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SR) {
      setVoiceError("Speech recognition is not supported in this browser. Please use Chrome or Edge on the live HTTPS website.");
      setMicOk(false);
      return;
    }

    recognitionPendingRef.current = true;
    try {
      if (navigator.mediaDevices?.getUserMedia) {
        try {
          const permissionStream = await navigator.mediaDevices.getUserMedia({ audio: true });
          // This request checks permission only. SpeechRecognition manages its
          // own audio input, so release this temporary stream immediately.
          permissionStream.getTracks().forEach((track) => track.stop());
        } catch (err: any) {
          if (err?.name === "NotAllowedError" || err?.name === "PermissionDeniedError" || err?.name === "SecurityError") {
            throw new Error("Microphone access was denied. Allow microphone permission for this site in Chrome, then try again.");
          }
          if (err?.name === "NotFoundError" || err?.name === "DevicesNotFoundError") {
            throw new Error("No microphone was found. Connect or enable a microphone, then try again.");
          }
          if (err?.name === "NotReadableError" || err?.name === "TrackStartError") {
            throw new Error("The microphone is already in use by another application. Close that application and try again.");
          }
          throw err;
        }
      }

      // Discard any stale instance before creating a fresh recognizer.
      if (activeRecognizerRef.current) {
        try { activeRecognizerRef.current.abort(); } catch {}
        activeRecognizerRef.current = null;
      }

      const recognizer = new SR();
      recognizer.lang = selectedVoiceLang;
      recognizer.continuous = true;
      recognizer.interimResults = true;
      recognizer.maxAlternatives = 1;

      let recordedTranscript = "";
      let latestTranscript = "";
      recognitionErrorOccurredRef.current = false;

      recognizer.onstart = () => {
        recognitionPendingRef.current = false;
        setIsRecognizing(true);
        setVoiceError("");
      };

      recognizer.onresult = (event: any) => {
        let final = "";
        let interim = "";
        for (let i = 0; i < event.results.length; ++i) {
          const item = event.results[i];
          if (item.isFinal) {
            final += item[0].transcript + " ";
          } else {
            interim += item[0].transcript;
          }
        }

        const finalText = final.replace(/\s+/g, " ").trim();
        const combined = (finalText + " " + interim).replace(/\s+/g, " ").trim();
        // Only submit confirmed final speech. Interim text is shown live but is
        // not silently translated if the recognition service ends unexpectedly.
        if (finalText) recordedTranscript = finalText;
        if (combined) {
          latestTranscript = combined;
          setText(combined);
        }
      };

      recognizer.onerror = (event: any) => {
        console.warn("Speech recognition error:", event?.error);
        if (event?.error === "not-allowed" || event?.error === "service-not-allowed") {
          recognitionErrorOccurredRef.current = true;
          setVoiceError("Microphone access was blocked. Allow microphone permission in your browser settings.");
          setIsRecognizing(false);
        } else if (event?.error === "network") {
          recognitionErrorOccurredRef.current = true;
          setVoiceError("The browser speech service could not be reached. Check your internet connection and try again.");
          setIsRecognizing(false);
        } else if (event?.error === "audio-capture") {
          recognitionErrorOccurredRef.current = true;
          setVoiceError("No usable microphone input was detected. Check your microphone connection.");
          setIsRecognizing(false);
        } else if (event?.error !== "no-speech" && event?.error !== "aborted") {
          setVoiceError(`Voice input error: ${event?.error || "please try again"}`);
        }
      };

      recognizer.onend = () => {
        recognitionPendingRef.current = false;
        // Ignore events from an instance that has already been replaced or
        // cancelled by unmount cleanup.
        if (activeRecognizerRef.current !== recognizer) return;
        activeRecognizerRef.current = null;
        const wasManualStop = manualStopRecognizerRef.current === recognizer;
        if (wasManualStop) manualStopRecognizerRef.current = null;
        setIsRecognizing(false);
        const finalWord = recordedTranscript.trim();
        const transcript = wasManualStop ? (latestTranscript.trim() || finalWord) : finalWord;
        if (transcript && !recognitionErrorOccurredRef.current) {
          go(transcript);
        }
      };

      manualStopRecognizerRef.current = null;
      activeRecognizerRef.current = recognizer;
      recognizer.start();
    } catch (err: any) {
      recognitionPendingRef.current = false;
      activeRecognizerRef.current = null;
      manualStopRecognizerRef.current = null;
      setIsRecognizing(false);
      setVoiceError(err?.message || "Could not start the microphone. Check browser permissions and try again.");
    }
  };

  useEffect(() => {
    if (!playing || mode === "avatar") return;
    if (idx >= frames.length - 1) return setPlaying(false);
    const isClip = mode === "hybrid" && !!frames[idx]?.video && !frames[idx]?.validatedAnimation;
    // YouTube clips have different durations. Use their ended event when
    // available and keep a generous timeout only as a fallback for blocked
    // player messages; never skip a clip after a short fixed 15-second window.
    const t = setTimeout(
      () => setIdx((i) => i + 1),
      (isClip ? 60000 : frames[idx]?.verified ? 2200 : 1100) * (slowPlayback ? 1.8 : 1),
    );
    const onMsg = (e: MessageEvent) => {
      const trustedYouTubeOrigin =
        e.origin === "https://www.youtube-nocookie.com" || e.origin === "https://www.youtube.com";
      if (!isClip || typeof e.data !== "string" || !trustedYouTubeOrigin) return;
      try {
        const d = JSON.parse(e.data);
        const playerState = d?.event === "onStateChange" ? d.info : d?.info?.playerState;
        if (playerState === 0) setIdx((i) => i + 1);
        else if (playerState === 2) setPlaying(false);
      } catch {}
    };
    window.addEventListener("message", onMsg);
    return () => {
      clearTimeout(t);
      window.removeEventListener("message", onMsg);
    };
  }, [playing, idx, frames, mode, slowPlayback]);

  const go = (t = text) => {
    // Keep the user's selected display mode when translating.
    // Avatar mode plays the 3D sequence; video mode plays available reference clips.
    setVoiceError("");
    setTranslationNotice("");
    const f = toFrames(translate(t));
    setFrames(f);
    const nextAvatarFrames = toAvatarFrames(t);
    setAvatarFrames(nextAvatarFrames);
    setAvatarRevision((r) => r + 1);
    avatarCompleted.current = false;
    setIdx(0);
    setPlaying(f.length > 0);
    if (!t.trim()) {
      setTranslationNotice("Enter a word or short message to get started.");
    } else if (f.length === 0) {
      setTranslationNotice("No words could be processed. Try a short phrase using letters and spaces.");
    } else if (mode === "hybrid" && f.some((frame) => frame.video)) {
      setTranslationNotice("Available official reference clips play in sequence. Words without a mapped clip show their dictionary or letter fallback.");
    } else if (mode === "avatar") {
      setTranslationNotice(nextAvatarFrames.some((frame) => frame.validatedAnimation)
        ? "Playing reviewed 3D motions where available. Unsupported words and letters stay neutral."
        : nextAvatarFrames.some((frame) => frame.illustrativeAnimation)
          ? "Playing experimental 3D prototype motions (not verified ISL). Switch to Official video reference for source-backed signer clips."
          : "No reviewed 3D motion is available for this message. The avatar stays neutral; switch to Official video reference for available signer clips.");
    }
  };

  const copyMessage = async () => {
    if (!text) return;
    try {
      if (!navigator.clipboard?.writeText) {
        throw new Error("Clipboard access is unavailable in this browser.");
      }
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setTranslationNotice("Clipboard access was blocked. Select the original message and copy it manually.");
    }
  };

  const displayFrames = mode === "avatar" ? avatarFrames : frames;
  const cur = displayFrames[idx];
  const avatarSequence = useMemo<SequenceToken[]>(
    // Text-only fallback frames remain in sequence order as neutral holds,
    // so the caption index cannot drift from the avatar's playback index.
    () => avatarFrames.map((f) => ({ word: f.word, letter: f.word || f.textOnly ? undefined : f.big, punctuation: f.punctuation, sourceWord: f.sourceWord, textOnly: f.textOnly, experimental: mode === 'avatar' })),
    [avatarFrames, mode],
  );

  const seek = (index: number, play = false) => {
    avatarCompleted.current = false;
    setIdx(index);
    setPlaying(play);
    setAvatarRevision((r) => r + 1);
  };

  const changeMode = (next: "avatar" | "hybrid") => {
    avatarCompleted.current = false;
    setMode(next);
    setIdx(0);
    setAvatarRevision((r) => r + 1);
  };

  const scrollToStage = () => {
    requestAnimationFrame(() => {
      const el = document.getElementById("workspace-section");
      if (el) {
        const y = Math.max(0, el.getBoundingClientRect().top + window.scrollY - 84);
        window.scrollTo({ top: y, behavior: "smooth" });
      } else {
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    });
  };

  const quick = ["Hello", "Thank you", "I need help", "Where is the hospital?"];

  const phraseGroups = [
    { title: "Greetings & introductions", items: ["Hello", "Good morning", "Good night", "What is your name?", "My name is Rahul", "Nice to meet you", "How are you?", "I am happy", "Thank you", "You are my friend"] },
    { title: "Needs & everyday life", items: ["I need help", "I need water", "I want food", "I want to drink water", "Please wait", "Come here", "Please come", "Go there", "Stop please", "I want to go home"] },
    { title: "Health & safety", items: ["Call a doctor", "Where is the hospital?", "I need a doctor", "I am not feeling good", "Please help me", "I need water now", "I am hurt", "Call my family", "I need help now", "Please stop"] },
    { title: "School & social", items: ["Where is the school?", "I love my family", "You are a good friend", "I understand", "I do not understand", "What is this?", "Where are you?", "Please tell me", "See you today", "Thank you for helping me"] },
    { title: "Home & travel", items: ["Where is my home?", "I want to go home", "Come with me", "Go to school", "Where is the bus?", "I need to go now", "Please come here", "Wait for me", "This is my house", "Where should I go?"] },
    { title: "Time & conversation", items: ["What time is it?", "See you tomorrow", "See you later", "I am here today", "Are you okay?", "Yes, I understand", "No, I do not understand", "Please repeat", "Can you help me?", "Thank you very much"] },
  ];

  const visiblePhrases = phraseGroups
    .map((group) => ({
      ...group,
      items: group.items.filter((phrase) => phrase.toLowerCase().includes(phraseQuery.toLowerCase().trim())),
    }))
    .filter((group) => group.items.length > 0);

  const badgeText = (() => {
    if (cur?.textOnly) return "Text preserved · no mapped 3D sign";
    if (mode === "hybrid" && cur?.word && !cur?.video && !/^[A-Za-z0-9]+$/.test(cur.word)) return "Text preserved · dictionary lookup needed";
    if (mode === "hybrid" && cur?.validatedAnimation) return "ISL animation reviewed and validated";
    if (mode === "hybrid" && cur?.video) return "Official reference video · confirm sign & context";
    if (mode === "avatar" && cur?.validatedAnimation) return "Reviewed 3D motion · source recorded";
    if (mode === "avatar" && cur?.illustrativeAnimation) return "Experimental 3D gesture · not verified ISL";
    if (mode === "avatar" && cur?.word && cur?.video) return "Video match · no reviewed 3D animation";
    if (mode === "avatar" && cur?.word) return "3D animation unavailable · use text fallback";
    if (mode === "avatar") return "On-screen letter fallback · avatar neutral";
    return "Fingerspelling · official video reference";
  })();

  const currentActiveWord =
    cur?.sourceWord || cur?.word || (cur?.label ? cur.label.replace(/^Spell ["“]|["”] ·.*$/g, "") : null);

  return (
    <div className="min-h-screen bg-background text-foreground transition-colors flex flex-col">
      <Navbar practicedCount={practicedCount} />

      <main className="flex-1 px-4 py-6 sm:px-6">
        <div className="app-shell mx-auto space-y-8">
          {/* Hero Banner Header */}
          <header className="hero-card space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-xs font-bold uppercase tracking-wider text-primary">
                <Sparkles className="h-3.5 w-3.5" />
                SignWave Live Avatar · ISL Learning Platform
              </span>
              <span className="text-xs text-muted-foreground font-medium">ISLRTC & DEF Compliant Reference</span>
            </div>
            <h1 className="font-display font-bold tracking-tight text-foreground">
              Speak or type. <br className="hidden sm:inline" />See it in sign.
            </h1>
            <p className="max-w-3xl text-sm sm:text-base leading-relaxed text-muted-foreground">
              Explore Indian Sign Language (ISL) using our procedural two-hand 3D avatar alongside official Government of India (ISLRTC) video references. Type messages, use Hindi/Indian-English voice recognition, and generate AI gloss drafts.
            </p>
          </header>

          {/* Interactive Workspace: 2-Column Desktop Grid */}
          <div id="workspace-section" className="scroll-mt-20 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left Column (7 cols): Stage, 3D Avatar / Video Frame, Playback & Original Message */}
            <div className="lg:col-span-7 space-y-4">
              {/* Mode Toggle Controls */}
              <div className="mode-toggle" role="group" aria-label="Choose sign display mode">
                <button
                  type="button"
                  className={mode === "avatar" ? "mode-on" : "mode-off"}
                  onClick={() => changeMode("avatar")}
                >
                  3D Avatar (experimental)
                </button>
                <button
                  type="button"
                  className={mode === "hybrid" ? "mode-on" : "mode-off"}
                  onClick={() => changeMode("hybrid")}
                >
                  Official video reference
                </button>
              </div>

              {/* Visual Display Frame */}
              <div className="avatar-frame">
                {mode === "hybrid" && !cur?.validatedAnimation ? (
                  cur?.video ? (
                    <div className="relative h-full w-full bg-black">
                      <iframe
                        key={cur.video + idx}
                        className="h-full w-full"
                        title={`ISL sign: ${cur.label}`}
                        allow="autoplay; encrypted-media; picture-in-picture"
                        allowFullScreen
                        onLoad={(e) => e.currentTarget.contentWindow?.postMessage(JSON.stringify({ event: "listening", id: cur.video }), "*")}
                        src={`https://www.youtube-nocookie.com/embed/${cur.video}?autoplay=1&mute=1&enablejsapi=1&controls=1&rel=0&modestbranding=1&playsinline=1`}
                      />
                      <a
                        className="absolute bottom-3 right-3 rounded-full bg-background/95 px-3 py-1.5 text-xs font-semibold text-foreground shadow hover:bg-background transition-colors"
                        href={`https://www.youtube.com/watch?v=${cur.video}`}
                        target="_blank"
                        rel="noreferrer"
                      >
                        Open on YouTube ↗
                      </a>
                    </div>
                  ) : cur ? (
                    <div className="relative h-full w-full">
                      {cur.textOnly ? (
                        <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center">
                          <span className="font-display text-7xl font-bold text-foreground">{cur.big}</span>
                          <p className="font-semibold text-foreground">{cur.label}</p>
                          <p className="max-w-md text-xs text-muted-foreground">
                            {cur.how} This character is shown for spelling practice; it is not presented as a verified ISL sign.
                          </p>
                          <a className="chip text-xs" href="https://divyangjan.depwd.gov.in/islrtc/" target="_blank" rel="noreferrer">
                            Check the official ISLRTC dictionary ↗
                          </a>
                        </div>
                      ) : !cur.word ? (
                        <>
                          <iframe
                            key="isl-alphabet-reference"
                            className="h-full w-full bg-black"
                            title="Human ISL alphabet fingerspelling reference"
                            allow="autoplay; encrypted-media; picture-in-picture"
                            allowFullScreen
                            src={`https://www.youtube-nocookie.com/embed/${ISLRTC_ALPHABET_VIDEO}?autoplay=1&mute=1&controls=1&rel=0&modestbranding=1&playsinline=1`}
                          />
                          <a
                            className="absolute top-3 right-3 rounded-full bg-background/95 px-3 py-1.5 text-xs font-semibold text-foreground shadow hover:bg-background transition-colors"
                            href={`https://www.youtube.com/watch?v=${ISLRTC_ALPHABET_VIDEO}`}
                            target="_blank"
                            rel="noreferrer"
                          >
                            Alphabet Lesson ↗
                          </a>
                          <div className="absolute bottom-3 left-3 right-3 rounded-2xl bg-background/95 p-3 text-center shadow border backdrop-blur">
                            <span className="font-display text-4xl font-bold text-foreground">{cur.big}</span>
                            <p className="font-semibold text-foreground text-sm">Fingerspelling · “{cur.label.replace(/^Spell ["“]|["”] ·.*$/g, "")}”</p>
                            <p className="text-xs text-muted-foreground">Fingerspelling letter from two-handed ISL alphabet.</p>
                          </div>
                        </>
                      ) : (
                        <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center">
                          <span className="font-display text-6xl text-foreground">{cur.big}</span>
                          <p className="font-bold text-lg text-foreground">Look up “{cur.word}” in ISLRTC</p>
                          <p className="max-w-md text-xs text-muted-foreground">
                            No direct clip is mapped yet. Open the official ISLRTC dictionary entry or search DEF videos.
                          </p>
                          <div className="flex flex-wrap justify-center gap-2 pt-2">
                            {cur.lookupUrl && (
                              <a className="chip text-xs font-semibold" href={cur.lookupUrl} target="_blank" rel="noreferrer">
                                {cur.lookupUrl.endsWith("/islrtc/") ? "Search official ISLRTC dictionary ↗" : `Open official entry for “${cur.word}” ↗`}
                              </a>
                            )}
                            <a className="chip text-xs" href={`https://www.youtube.com/@deafenabledfoundation/search?query=${encodeURIComponent(cur.word)}`} target="_blank" rel="noreferrer">
                              DEF channel search ↗
                            </a>
                          </div>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="grid h-full place-items-center p-6 text-center text-muted-foreground">
                      <div className="space-y-2">
                        <span className="text-4xl">🤟</span>
                        <p className="text-sm">Type a message or select a phrase to begin signing</p>
                      </div>
                    </div>
                  )
                ) : (
                  <ClientOnly fallback={null}>
                    <Signer3DErrorBoundary onUseVideos={() => changeMode("hybrid")}>
                      <Suspense fallback={<div className="grid h-full place-items-center p-6 text-center text-muted-foreground">Loading 3D avatar…</div>}>
                        <Signer3D
                          sequence={avatarSequence}
                          position={idx}
                          revision={avatarRevision}
                          playing={mode === "avatar" && playing}
                          speed={slowPlayback ? 1 / 1.8 : 1}
                          onSignStart={setIdx}
                          onSignComplete={() => {}}
                          onSequenceComplete={() => { avatarCompleted.current = true; setPlaying(false); }}
                        />
                      </Suspense>
                    </Signer3DErrorBoundary>
                  </ClientOnly>
                )}
                {mode === "avatar" && cur && !cur.word && <span className="avatar-letter">{cur.big}</span>}
              </div>

              {/* Stage Controls & Sign Details */}
              <section className="stage rounded-3xl border bg-card p-5 space-y-3" aria-live="polite">
                {cur ? (
                  <>
                    <div className="flex flex-wrap items-center justify-between gap-2 w-full">
                      <span className={mode === "hybrid" && (cur.validatedAnimation || cur.video) ? "badge-verified" : "badge-spell"}>
                        {badgeText}
                      </span>
                      {cur.word && (
                        <span className="text-xs font-semibold text-muted-foreground">
                          {idx + 1} of {displayFrames.length}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-4 py-1">
                      <div className="key-in text-5xl font-display" key={idx}>{cur.big}</div>
                      <div>
                        <p className="text-2xl font-display font-bold text-foreground">{cur.label}</p>
                        {(mode === "avatar" || !cur.video) && (
                          <p className="text-xs text-muted-foreground leading-relaxed mt-0.5">{cur.how}</p>
                        )}
                      </div>
                    </div>

                    {mode === "avatar" && cur.video && (
                      <button
                        type="button"
                        className="btn-primary w-full py-2.5 text-xs font-semibold"
                        onClick={() => changeMode("hybrid")}
                      >
                        Watch official ISLRTC video clip for “{cur.label}” ↗
                      </button>
                    )}

                    {/* Playback Progress and Controls Bar */}
                    <div className="flex w-full items-center gap-2 pt-2 border-t">
                      <Button
                        variant="outline"
                        size="icon"
                        className="rounded-xl h-9 w-9"
                        onClick={() => seek(Math.max(0, idx - 1))}
                        aria-label="Previous sign"
                        title="Previous sign"
                      >
                        <ChevronLeft className="h-4 w-4" />
                      </Button>

                      <div
                        role="progressbar"
                        aria-label="Sequence progress"
                        aria-valuemin={0}
                        aria-valuemax={displayFrames.length}
                        aria-valuenow={idx + 1}
                        className="h-2 flex-1 rounded-full bg-muted overflow-hidden"
                      >
                        <div
                          className="h-2 rounded-full bg-primary transition-all duration-300"
                          style={{ width: `${((idx + 1) / Math.max(1, displayFrames.length)) * 100}%` }}
                        />
                      </div>

                      <Button
                        variant="outline"
                        size="icon"
                        className="rounded-xl h-9 w-9"
                        onClick={() => seek(Math.min(displayFrames.length - 1, idx + 1))}
                        aria-label="Next sign"
                        title="Next sign"
                      >
                        <ChevronRight className="h-4 w-4" />
                      </Button>

                      <Button
                        variant="outline"
                        size="icon"
                        className="rounded-xl h-9 w-9"
                        onClick={() => {
                          if (!playing && (mode === "avatar" ? avatarCompleted.current : idx >= displayFrames.length - 1)) seek(0, true);
                          else setPlaying(!playing);
                        }}
                        aria-label={playing ? "Pause" : "Play"}
                        title={playing ? "Pause" : "Play"}
                      >
                        {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                      </Button>

                      <Button
                        variant="outline"
                        size="icon"
                        className="rounded-xl h-9 w-9"
                        onClick={() => seek(0, false)}
                        aria-label="Stop"
                        title="Stop"
                      >
                        <Square className="h-4 w-4" />
                      </Button>

                      <Button
                        variant="outline"
                        size="icon"
                        className="rounded-xl h-9 w-9"
                        onClick={() => seek(0, true)}
                        aria-label="Replay from start"
                        title="Replay from start"
                      >
                        <RotateCcw className="h-4 w-4" />
                      </Button>
                    </div>
                  </>
                ) : (
                  <div className="py-4 text-center text-muted-foreground text-sm">
                    Enter text or choose a phrase to see the sign sequence
                  </div>
                )}
              </section>

              {/* Original Message Card */}
              {frames.length > 0 && (
                <section className="rounded-3xl border bg-card p-5 space-y-3" aria-live="polite">
                  <div className="flex items-center justify-between gap-2 border-b pb-2">
                    <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Original Message</p>
                    <button
                      type="button"
                      onClick={copyMessage}
                      className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors"
                      title="Copy text to clipboard"
                    >
                      {copied ? <Check className="h-3.5 w-3.5 text-success" /> : <Copy className="h-3.5 w-3.5" />}
                      <span>{copied ? "Copied" : "Copy"}</span>
                    </button>
                  </div>
                  <p className="text-base font-medium text-foreground break-words">{text}</p>
                  {(() => {
                    const steps = translate(text);
                    if (!steps.length) return null;
                    return (
                      <div className="flex flex-wrap gap-1.5 pt-1" aria-label="Word match breakdown">
                        {steps.map((s, i) =>
                          s.kind === "sign" ? (
                            <span
                              key={`${s.source}-${i}`}
                              className="inline-flex items-center gap-1 rounded-full bg-success/10 border border-success/30 px-2.5 py-0.5 text-xs font-medium text-foreground"
                              title={s.sign.video ? "Matched official ISL sign" : "Matched prototype sign"}
                            >
                              <span className="text-success font-bold">✓</span>
                              <span>{s.sign.word}</span>
                            </span>
                          ) : (
                            <span
                              key={`${s.source}-${i}`}
                              className="inline-flex items-center gap-1 rounded-full bg-muted border px-2.5 py-0.5 text-xs font-medium text-muted-foreground"
                              title={`No direct sign match for "${s.source}"; fallback to letter sequence`}
                            >
                              <span>{s.source}</span>
                              <span aria-hidden="true">→</span>
                              <span className="font-mono font-semibold text-foreground">{s.letters.join("·")}</span>
                            </span>
                          ),
                        )}
                      </div>
                    );
                  })()}
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    This sequence provides word-by-word reference assistance. Full sentence-level ISL grammar uses Time-Topic-Comment structure.
                  </p>
                  <div className="flex flex-wrap gap-2 pt-1">
                    <a className="chip text-xs" href={`https://www.youtube.com/@deafenabledfoundation/search?query=${encodeURIComponent(text.trim())}`} target="_blank" rel="noreferrer">
                      DEF search for message ↗
                    </a>
                    <a className="chip text-xs" href={`https://www.google.com/search?q=${encodeURIComponent(`site:divyangjan.depwd.gov.in/islrtc ${text.trim()}`)}`} target="_blank" rel="noreferrer">
                      Search ISLRTC entries ↗
                    </a>
                  </div>
                  <label className="flex items-center gap-2 pt-2 text-xs font-medium text-foreground cursor-pointer">
                    <input
                      type="checkbox"
                      checked={slowPlayback}
                      onChange={(e) => setSlowPlayback(e.target.checked)}
                      className="rounded border-border text-primary focus:ring-primary"
                    />
                    <span>Slow playback (recommended for learning handshapes)</span>
                  </label>
                </section>
              )}
            </div>

            {/* Right Column (5 cols): Message Input, Voice Mic, Quick Phrases, AI Gloss */}
            <div className="lg:col-span-5 space-y-5">
              <section className="rounded-3xl border bg-card p-5 sm:p-6 space-y-4 shadow-sm">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <label htmlFor="message-input" className="text-sm font-bold text-foreground">
                      Your message
                    </label>
                    <span className="text-xs text-muted-foreground">English or Hindi (हिन्दी)</span>
                  </div>
                  <p id="message-help" className="text-xs text-muted-foreground mt-0.5">
                    Type a message or use the upgraded voice microphone to sign.
                  </p>
                </div>

                <textarea
                  id="message-input"
                  className="field"
                  rows={3}
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  placeholder="For example: Hello, I need help… (or namaste, madad chahiye)"
                  aria-describedby="message-help"
                />

                {/* Live Listening Indicator */}
                {isRecognizing && (
                  <div className="flex items-center justify-between gap-2 rounded-2xl bg-destructive/10 border border-destructive/30 px-3.5 py-2.5 text-xs font-semibold text-destructive animate-pulse">
                    <div className="flex items-center gap-2">
                      <span className="relative flex h-2.5 w-2.5">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-destructive opacity-75"></span>
                        <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-destructive"></span>
                      </span>
                      <span>Listening ({selectedVoiceLang === "hi-IN" ? "Hindi · हिन्दी" : selectedVoiceLang === "en-IN" ? "English · India" : "English · US"})... Speak now</span>
                    </div>
                    <button
                      type="button"
                      onClick={toggleVoiceInput}
                      className="rounded-lg bg-destructive text-primary-foreground px-2 py-1 text-xs font-bold hover:opacity-90 cursor-pointer shadow-sm"
                    >
                      Stop & Sign
                    </button>
                  </div>
                )}

                {translationNotice && (
                  <p role="status" aria-live="polite" className="text-xs font-medium text-muted-foreground">
                    {translationNotice}
                  </p>
                )}
                {voiceError && (
                  <p role="alert" className="text-xs font-medium text-destructive">
                    {voiceError}
                  </p>
                )}

                <div className="flex gap-2.5">
                  <button
                    type="button"
                    className="btn-primary flex-1 text-sm font-semibold py-3.5"
                    onClick={() => go()}
                    disabled={!text.trim() || isRecognizing}
                  >
                    Translate text to sign
                  </button>
                  <button
                    type="button"
                    className={isRecognizing ? "btn-mic btn-mic-on" : "btn-mic"}
                    onClick={toggleVoiceInput}
                    aria-label={isRecognizing ? "Stop voice input" : "Start voice input"}
                    title={isRecognizing ? "Stop voice input" : "Start voice input"}
                  >
                    {isRecognizing ? <MicOff className="h-6 w-6" /> : <Mic className="h-6 w-6" />}
                  </button>
                </div>

                {/* Voice Input Language Selector */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t text-xs text-muted-foreground">
                  <span className="flex items-center gap-1.5 font-medium">
                    <Globe className="h-3.5 w-3.5" />
                    <span>Voice language:</span>
                  </span>
                  <div className="flex gap-1" role="group" aria-label="Select speech language">
                    <button
                      type="button"
                      className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${selectedVoiceLang === "en-IN" ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:text-foreground"}`}
                      onClick={() => setSelectedVoiceLang("en-IN")}
                    >
                      English (India)
                    </button>
                    <button
                      type="button"
                      className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${selectedVoiceLang === "hi-IN" ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:text-foreground"}`}
                      onClick={() => setSelectedVoiceLang("hi-IN")}
                    >
                      हिन्दी (Hindi)
                    </button>
                    <button
                      type="button"
                      className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${selectedVoiceLang === "en-US" ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:text-foreground"}`}
                      onClick={() => setSelectedVoiceLang("en-US")}
                    >
                      EN (US)
                    </button>
                  </div>
                </div>

                {/* Quick Phrase Chips with Active State */}
                <div className="space-y-1.5 pt-1">
                  <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Quick phrases</p>
                  <div className="flex flex-wrap gap-2">
                    {quick.map((q) => {
                      const isActive = text.trim().toLowerCase() === q.toLowerCase();
                      return (
                        <button
                          key={q}
                          type="button"
                          className={isActive ? "chip chip-active" : "chip"}
                          onClick={() => {
                            setText(q);
                            go(q);
                          }}
                        >
                          {q}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* AI-assisted ISL Gloss Section */}
                <ISLGloss
                  message={text}
                  onPlayOnAvatar={(tokens) => {
                    const glossText = tokens.join(" ");
                    setFrames(toFrames(translate(glossText)));
                    setAvatarFrames(toAvatarFrames(glossText));
                    setAvatarRevision((r) => r + 1);
                    avatarCompleted.current = false;
                    setMode("avatar");
                    setIdx(0);
                    setPlaying(tokens.length > 0);
                    setTranslationNotice("Playing AI-glossed ISL token order on 3D avatar.");
                    scrollToStage();
                  }}
                />
              </section>

              {/* Learning Progress Widget in Right Column */}
              <PracticeTracker
                currentWord={currentActiveWord}
                onMarkPracticed={() => setPracticedCount((c) => c + 1)}
                onReset={() => setPracticedCount(0)}
              />
            </div>
          </div>

          {/* Full-Width Section 1: Everyday Phrase Library */}
          <section id="phrases-section" className="rounded-3xl border bg-card p-6 sm:p-8 space-y-6 shadow-sm">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b pb-4">
              <div>
                <div className="flex items-center gap-2">
                  <BookOpen className="h-5 w-5 text-primary" />
                  <h2 className="font-display text-2xl font-bold text-foreground">Everyday Phrase Library</h2>
                </div>
                <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">
                  60 categorized phrases across greetings, medical, school, and daily needs. Click any phrase to translate.
                </p>
              </div>

              <div className="relative sm:w-72">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <input
                  className="field py-2 pl-9 pr-3 text-sm h-10"
                  value={phraseQuery}
                  onChange={(e) => setPhraseQuery(e.target.value)}
                  placeholder="Filter 60 phrases…"
                  aria-label="Filter phrases"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {visiblePhrases.map((group) => (
                <div key={group.title} className="rounded-2xl border bg-muted/20 p-4 space-y-3">
                  <h3 className="text-sm font-bold text-foreground flex items-center justify-between">
                    <span>{group.title}</span>
                    <span className="text-xs font-normal text-muted-foreground">({group.items.length})</span>
                  </h3>
                  <div className="flex flex-wrap gap-1.5">
                    {group.items.map((phrase) => {
                      const isActive = text.trim().toLowerCase() === phrase.toLowerCase();
                      return (
                        <button
                          key={phrase}
                          type="button"
                          className={isActive ? "chip chip-active text-xs" : "chip text-xs"}
                          onClick={() => {
                            setText(phrase);
                            go(phrase);
                            scrollToStage();
                          }}
                        >
                          {phrase}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>

            {visiblePhrases.length === 0 && (
              <p className="text-sm text-muted-foreground py-4 text-center">
                No matching phrases found. Try searching for “water”, “help”, or “doctor”.
              </p>
            )}
          </section>

          {/* Full-Width Section 2: Official ISLRTC Dictionary Explorer (Separated Tabs) */}
          <section id="dictionary-section" className="rounded-3xl border bg-card p-6 sm:p-8 space-y-6 shadow-sm">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b pb-4">
              <div>
                <h2 className="font-display text-2xl font-bold text-foreground">Official ISLRTC Dictionary Explorer</h2>
                <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">
                  Browse verified Indian Sign Language dictionary entries from ISLRTC and Deaf Enabled Foundation.
                </p>
              </div>

              <div className="flex items-center gap-2">
                <Button
                  variant={dictTab === "portal" ? "secondary" : "ghost"}
                  size="sm"
                  onClick={() => setDictTab("portal")}
                  className="rounded-xl text-xs font-semibold"
                >
                  Govt ISLRTC Pages ({Object.keys(ISLRTC_PORTAL_PAGES).length})
                </Button>
                <Button
                  variant={dictTab === "def" ? "secondary" : "ghost"}
                  size="sm"
                  onClick={() => setDictTab("def")}
                  className="rounded-xl text-xs font-semibold"
                >
                  DEF Sign Discoveries ({Object.keys(DEF_VIDEO_SEARCHES).length})
                </Button>
              </div>
            </div>

            <div className="relative max-w-md">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <input
                id="official-entry-search"
                className="field py-2 pl-9 pr-3 text-sm h-10"
                value={officialQuery}
                onChange={(e) => setOfficialQuery(e.target.value)}
                placeholder="Search words like water, hospital, morning…"
                aria-label="Search official dictionary entries"
              />
            </div>

            {dictTab === "portal" ? (
              <div className="space-y-3">
                <p className="text-xs text-muted-foreground">
                  Official Government of India ISLRTC dictionary pages. These open directly on the Department of Empowerment of Persons with Disabilities portal.
                </p>
                <div className="flex flex-wrap gap-2">
                  {Object.entries(ISLRTC_PORTAL_PAGES)
                    .filter(([key, entry]) => `${key} ${entry.label}`.toLowerCase().includes(officialQuery.trim().toLowerCase()))
                    .map(([key, entry]) => (
                      <a key={key} className="chip text-xs gap-1.5" href={entry.url} target="_blank" rel="noreferrer">
                        <span>{entry.label}</span>
                        <ExternalLink className="h-3 w-3 opacity-60" />
                      </a>
                    ))}
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <p className="text-xs text-muted-foreground">
                  Deaf Enabled Foundation (DEF) topic videos and channel searches for everyday communication signs.
                </p>
                <div className="flex flex-wrap gap-2">
                  {Object.entries(DEF_VIDEO_SEARCHES)
                    .filter(([key, entry]) => `${key} ${entry.label}`.toLowerCase().includes(officialQuery.trim().toLowerCase()))
                    .map(([key, entry]) => (
                      <a key={key} className="chip text-xs gap-1.5" href={entry.url} target="_blank" rel="noreferrer">
                        <span>{entry.label}</span>
                        <ExternalLink className="h-3 w-3 opacity-60" />
                      </a>
                    ))}
                </div>
              </div>
            )}

            <div className="pt-2 border-t flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-muted-foreground">
              <span>Looking for more academic, legal, or regional terms?</span>
              <a
                className="inline-flex items-center gap-1.5 font-semibold text-primary hover:underline"
                href="https://divyangjan.depwd.gov.in/islrtc/"
                target="_blank"
                rel="noreferrer"
              >
                Search Full 10,000+ Word ISLRTC Dictionary ↗
              </a>
            </div>
          </section>

          {/* Full-Width Section 3: Interactive Local Dictionary Clips (Clickable Pills) */}
          <details className="rounded-3xl border bg-card p-6 shadow-sm transition-colors group">
            <summary className="cursor-pointer font-bold text-foreground text-lg list-none flex items-center justify-between">
              <span className="flex items-center gap-2">
                <span>Local Dictionary Signs ({new Set(Object.values(APPROVED_SIGNS).map((s) => s.word)).size} signs)</span>
                <span className="text-xs font-normal text-muted-foreground hidden sm:inline">(Click any word to sign)</span>
              </span>
              <span className="text-xs rounded-full bg-muted px-2.5 py-1 text-muted-foreground font-semibold">
                Tap to expand
              </span>
            </summary>
            <div className="mt-4 pt-4 border-t space-y-3">
              <p className="text-xs text-muted-foreground">
                Click any sign below to instantly load and play it in the 3D avatar and official video player:
              </p>
              <div className="flex flex-wrap gap-2">
                {[...new Set(Object.values(APPROVED_SIGNS).map((s) => s.word))].sort().map((w) => (
                  <button
                    key={w}
                    type="button"
                    className="chip text-xs font-medium hover:border-primary hover:text-primary transition-colors cursor-pointer"
                    onClick={() => {
                      setText(w);
                      go(w);
                      scrollToStage();
                    }}
                    title={`Click to sign "${w}"`}
                  >
                    {w}
                  </button>
                ))}
              </div>
            </div>
          </details>

          {/* Full-Width Section 4: Interactive ISL Sign Quiz */}
          <SignQuiz />

          {/* Full-Width Section 5: Indian Sign Language Grammar Guide */}
          <GrammarGuide />
        </div>
      </main>

      <Footer />
    </div>
  );
}
