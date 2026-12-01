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
  disconnectedChains: string[];
};

/** Normalize common Mixamo and Blender hierarchy prefixes to stable lookup keys. */
export function normalizeRigBoneName(name: string): string {
  const leaf = name.trim().replace(/\\/g, "/").split(/[|/:]/).pop() ?? "";
  return leaf.replace(/^mixamorig[_-]?/i, "").toLowerCase();
}

const FINGERS: readonly RigFinger[] = ["index", "middle", "ring", "pinky", "thumb"];

export type RigNode = { parent: RigNode | null };
/** Validate real ancestry, including helper nodes; missing, detached or cyclic chains fail closed. */
export function isConnectedRigChain(chain: readonly (RigNode | undefined)[]): boolean {
  if (chain.length < 2 || chain.some((node) => !node)) return false;
  for (let i = 1; i < chain.length; i++) {
    const ancestor = chain[i - 1], child = chain[i];
    if (!ancestor || !child || child === ancestor) return false;
    const visited = new Set<RigNode>();
    let node = child.parent;
    while (node && node !== ancestor && !visited.has(node)) { visited.add(node); node = node.parent; }
    if (node !== ancestor) return false;
  }
  return true;
}

export function inspectSignerRig(boneNames: Iterable<string>, liveBones?: Iterable<readonly [string, RigNode]>): SignerRigReport {
  const names = new Set(Array.from(boneNames, normalizeRigBoneName));
  const nodes = liveBones ? new Map(Array.from(liveBones, ([name, node]) => [normalizeRigBoneName(name), node])) : null;
  const missingBones: string[] = [];
  const disconnectedChains: string[] = [];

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

    const hasArmChain = arm && forearm && hand && (!nodes || isConnectedRigChain([nodes.get(`${side}arm`), nodes.get(`${side}forearm`), nodes.get(`${side}hand`)]));
    const hasCompleteHand = hand && FINGERS.every((finger) => fingers[finger].every(Boolean)
      && (!nodes || isConnectedRigChain([nodes.get(`${side}hand`), ...[1, 2, 3].map((joint) => nodes.get(`${side}hand${finger}${joint}`))])));
    if (nodes && arm && forearm && hand && !hasArmChain) disconnectedChains.push(`${side}arm`);
    if (nodes && hand && !hasCompleteHand) disconnectedChains.push(`${side}hand`);
    return {
      side,
      arm,
      forearm,
      hand,
      fingers,
      hasArmChain,
      hasCompleteHand,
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
    disconnectedChains,
  };
}
