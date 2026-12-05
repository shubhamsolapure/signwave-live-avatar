import { HANDSHAPES, LANDMARKS, NEUTRAL, type HandFrame, type SigningPose } from "@/lib/sign-animations";
import type { ParsedResearchSign, ResearchLocation, ResearchMovement, ResearchSide } from "./types";

const LOCATIONS = new Set<ResearchLocation>(["neutral", "chest", "chin", "forehead", "left", "right"]);
const MOVEMENTS = new Set<ResearchMovement>(["hold", "tap", "forward", "circle"]);
const SHAPES = new Set(Object.keys(HANDSHAPES));

/**
 * Deliberately small, safe XML research format. This is NOT a complete HamNoSys
 * or SiGML parser. It provides an isolated adapter while the canonical notation
 * and licensed/reference-backed SiGML mapping are researched.
 */
export function parseResearchSignXml(xml: string): ParsedResearchSign {
  if (typeof DOMParser === "undefined") throw new Error("XML parsing is unavailable in this environment.");
  if (xml.length > 8000) throw new Error("Research notation exceeds the 8 KB limit.");
  const doc = new DOMParser().parseFromString(xml, "application/xml");
  if (doc.querySelector("parsererror")) throw new Error("Malformed research XML.");
  const root = doc.documentElement;
  if (root.tagName !== "research-sign") throw new Error("Expected <research-sign> root.");
  const allowed = new Set(["research-sign", "hand"]);
  for (const node of Array.from(doc.getElementsByTagName("*"))) {
    if (!allowed.has(node.tagName)) throw new Error(`Unsupported XML element: ${node.tagName}`);
    for (const attr of Array.from(node.attributes)) {
      const permitted = node.tagName === "research-sign"
        ? ["id", "label", "provenance"]
        : ["side", "handshape", "location", "movement", "repetitions"];
      if (!permitted.includes(attr.name)) throw new Error(`Unsupported attribute: ${attr.name}`);
    }
  }
  const hands = Array.from(root.children);
  if (hands.length !== 1 || hands[0].tagName !== "hand") throw new Error("Exactly one <hand> element is required.");
  const el = hands[0];
  const side = (el.getAttribute("side") || "right") as ResearchSide;
  const handshape = el.getAttribute("handshape") || "";
  const location = (el.getAttribute("location") || "") as ResearchLocation;
  const movement = (el.getAttribute("movement") || "") as ResearchMovement;
  const repetitions = Number(el.getAttribute("repetitions") || "1");
  if (side !== "right" && side !== "left") throw new Error("Unsupported hand side.");
  if (!SHAPES.has(handshape)) throw new Error("Unsupported handshape token.");
  if (!LOCATIONS.has(location)) throw new Error("Unsupported body-relative location.");
  if (!MOVEMENTS.has(movement)) throw new Error("Unsupported movement token.");
  if (repetitions !== 1 && repetitions !== 2) throw new Error("Repetitions must be 1 or 2.");
  const id = root.getAttribute("id") || "unnamed-research-fixture";
  const label = root.getAttribute("label") || "Synthetic movement";
  const provenance = root.getAttribute("provenance") || "Synthetic parser fixture; not validated ISL.";
  const target = LANDMARKS[location];
  const shape = HANDSHAPES[handshape as keyof typeof HANDSHAPES];
  const start: HandFrame = { wrist: [...NEUTRAL[side].wrist], palm: [...NEUTRAL[side].palm], handshape: shape };
  const end: HandFrame = { wrist: [...target], palm: [0, 0, 0], handshape: shape };
  const frames = [];
  const cycles = repetitions;
  const duration = movement === "hold" ? 0.8 : 0.55 * cycles;
  frames.push({ ...NEUTRAL, [side]: start, t: 0, phase: "prep" as const });
  for (let i = 1; i <= cycles * 2; i++) {
    const outward = i % 2 === 1;
    const progress = i / (cycles * 2);
    const wrist: [number, number, number] = [...(outward ? end.wrist : start.wrist)];
    if (movement === "forward") wrist[2] += outward ? 0.08 : 0;
    if (movement === "tap") wrist[2] += outward ? 0.035 : 0;
    if (movement === "circle") wrist[0] += outward ? 0.045 : -0.045;
    const frameHand: HandFrame = { ...end, wrist };
    frames.push({ ...NEUTRAL, [side]: frameHand, t: progress * duration, phase: outward ? "stroke" as const : "retract" as const });
  }
  if (movement === "hold") frames.push({ ...NEUTRAL, [side]: end, t: duration, phase: "hold" as const });
  const pose: SigningPose = { right: side === "right" ? end : NEUTRAL.right, left: side === "left" ? end : NEUTRAL.left };
  return {
    id, label, status: "experimental", provenance,
    notation: { handshape: handshape as keyof typeof HANDSHAPES, location, movement, repetitions: repetitions as 1 | 2, side },
    pose,
    validation: { valid: true, messages: ["XML structure and supported research tokens validated.", "This synthetic fixture is not a verified ISL sign."] },
  };
}
