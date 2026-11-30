export type RigFinger = "index" | "middle" | "ring" | "pinky" | "thumb";

export type RigSideReport = {
  side: "left" | "right";
  arm: boolean;
  forearm: boolean;
  hand: boolean;
  fingers: Record<RigFinger, [boolean, boolean, boolean]>;
  hasArmChain: boolean;
  hasCompleteHand: boolean;
};

export type SignerRigReport = {
  boneCount: number;
  sides: { right: RigSideReport; left: RigSideReport };
  canAnimateArms: boolean;
  canAnimateBothHands: boolean;
  missingBones: string[];
};

/** Normalize common Mixamo and Blender hierarchy prefixes to stable lookup keys. */
export function normalizeRigBoneName(name: string): string {
  const leaf = name.trim().replace(/\\/g, "/").split(/[|/:]/).pop() ?? "";
  return leaf.replace(/^mixamorig[_-]?/i, "").toLowerCase();
}

const FINGERS: readonly RigFinger[] = ["index", "middle", "ring", "pinky", "thumb"];

export function inspectSignerRig(boneNames: Iterable<string>): SignerRigReport {
  const names = new Set(Array.from(boneNames, normalizeRigBoneName));
  const missingBones: string[] = [];

  const inspectSide = (side: "left" | "right"): RigSideReport => {
    const prefix = side;
    const arm = names.has(`${prefix}arm`);
    const forearm = names.has(`${prefix}forearm`);
    const hand = names.has(`${prefix}hand`);
    for (const [suffix, present] of [["Arm", arm], ["ForeArm", forearm], ["Hand", hand]] as const) {
      if (!present) missingBones.push(`${side}${suffix}`);
    }

    const fingers = {} as RigSideReport["fingers"];
    for (const finger of FINGERS) {
      const joints = [1, 2, 3].map((joint) => {
        const key = `${prefix}hand${finger}${joint}`;
        const exists = names.has(key);
        if (!exists) missingBones.push(key);
        return exists;
      }) as [boolean, boolean, boolean];
      fingers[finger] = joints;
    }

    return {
      side,
      arm,
      forearm,
      hand,
      fingers,
      hasArmChain: arm && forearm && hand,
      hasCompleteHand: hand && FINGERS.every((finger) => fingers[finger].every(Boolean)),
    };
  };

  const right = inspectSide("right");
  const left = inspectSide("left");
  return {
    boneCount: names.size,
    sides: { right, left },
    canAnimateArms: right.hasArmChain && left.hasArmChain,
    canAnimateBothHands: right.hasArmChain && left.hasArmChain && right.hasCompleteHand && left.hasCompleteHand,
    missingBones,
  };
}
