import { useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import { useLayoutEffect, useMemo, useRef, type RefObject } from 'react';
import * as THREE from 'three';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import model from '@/assets/signer_man.glb.asset.json';
import { clamp, createIKResult, safeWrist, sampleHeadTurnDemo, solveTwoBoneIK, type HeadTurnDirection, type Vec3 } from '@/lib/sign-motion';
import { inspectSignerRig, isConnectedRigChain, normalizeRigBoneName, type SignerRigReport } from '@/lib/sign-rig';
import { NEUTRAL, type SigningPose } from '@/lib/sign-animations';
import type { Performance, PlayerState } from '@/lib/sign-performance';

type BoneRig = { bone: THREE.Bone; rest: THREE.Quaternion; flexAxis?: THREE.Vector3; spreadAxis?: THREE.Vector3 };
type AimBasis = { direction: THREE.Vector3; world: THREE.Quaternion };
type ArmRig = {
  side: number;
  arm: THREE.Bone;
  forearm: THREE.Bone;
  hand: THREE.Bone;
  armBasis: AimBasis;
  forearmBasis: AimBasis;
  forearmLocalDir: THREE.Vector3;
  handToForearmRest: THREE.Quaternion;
  upper: number;
  lower: number;
  upright: THREE.Quaternion;
  fingers: (BoneRig | undefined)[][];
  thumb: (BoneRig | undefined)[];
  shoulder: Vec3;
  target: Vec3;
  pole: Vec3;
  ik: ReturnType<typeof createIKResult>;
};
const FINGERS = ['Index', 'Middle', 'Ring', 'Pinky'] as const;
const SIDES = ['right', 'left'] as const;

function createHairMesh(color: string): { group: THREE.Group; geometries: THREE.BufferGeometry[]; material: THREE.Material } {
  const group = new THREE.Group();
  group.name = 'ProceduralHair';
  const material = new THREE.MeshStandardMaterial({
    color: color || '#24170f',
    roughness: 0.86,
    metalness: 0.02,
  });
  const geometries: THREE.BufferGeometry[] = [];

  const crownGeo = new THREE.SphereGeometry(0.101, 24, 18, 0, Math.PI * 2, 0, Math.PI * 0.56);
  crownGeo.scale(0.92, 1.04, 1.06);
  geometries.push(crownGeo);
  const crown = new THREE.Mesh(crownGeo, material);
  crown.position.set(0, 0.128, -0.012);
  crown.rotation.set(-0.18, 0, 0);
  crown.castShadow = true;
  group.add(crown);

  const frontGeo = new THREE.SphereGeometry(0.088, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.45);
  frontGeo.scale(0.94, 0.72, 0.92);
  geometries.push(frontGeo);
  const front = new THREE.Mesh(frontGeo, material);
  front.position.set(0, 0.168, 0.018);
  front.rotation.set(0.15, 0, 0);
  front.castShadow = true;
  group.add(front);

  const backGeo = new THREE.SphereGeometry(0.095, 18, 12, 0, Math.PI * 2, Math.PI * 0.25, Math.PI * 0.45);
  backGeo.scale(0.88, 0.95, 0.85);
  geometries.push(backGeo);
  const back = new THREE.Mesh(backGeo, material);
  back.position.set(0, 0.105, -0.036);
  back.rotation.set(0.25, 0, 0);
  back.castShadow = true;
  group.add(back);

  return { group, geometries, material };
}

/** This GLB exposes mouthOpen/mouthSmile only. Neither is used for invented grammar. */
export default function HumanSigner({ pose, player, queue, demoTurn }: { pose: SigningPose; player: RefObject<PlayerState>; queue: Performance; demoTurn: { direction: HeadTurnDirection; id: number } | null }) {
  const { scene } = useGLTF(model.url);
  const root = useMemo(() => clone(scene), [scene]);
  const bones = useRef<Record<string, BoneRig>>({});
  const arms = useRef<ArmRig[]>([]);
  const ready = useRef(false);
  const completeRig = useRef(false);
  const tmp = useMemo(() => ({ a: new THREE.Vector3(), b: new THREE.Vector3(), c: new THREE.Vector3(), d: new THREE.Vector3(), e1: new THREE.Vector3(), e2: new THREE.Vector3(), m: new THREE.Matrix4(), q: new THREE.Quaternion(), world: new THREE.Quaternion(), parent: new THREE.Quaternion(), e: new THREE.Euler() }), []);
  const cosmetic = useRef(true);
  const demoClock = useRef({ id: 0, elapsed: 0, direction: 'left' as HeadTurnDirection, fromYaw: 0 });
  useLayoutEffect(() => {
    cosmetic.current = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const css = getComputedStyle(document.documentElement);
    const colors = { hair: css.getPropertyValue('--signer-hair').trim(), shirt: css.getPropertyValue('--signer-shirt').trim(), trousers: css.getPropertyValue('--signer-trousers').trim(), shoes: css.getPropertyValue('--signer-shoes').trim() };
    const owned: THREE.Material[] = [];
    const ownedGeometries: THREE.BufferGeometry[] = [];
    let hairGroup: THREE.Group | null = null;
    const rigBoneNames: string[] = [];
    const liveBones: [string, THREE.Object3D][] = [];

    // Classify meshes relative to the full model so generic GLB names such as
    // "Outfit" or "Clothing" still receive a visible, consistent outfit.
    const modelBounds = new THREE.Box3().setFromObject(root);
    const modelHeight = modelBounds.max.y - modelBounds.min.y;

    root.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        o.castShadow = true;
        o.receiveShadow = true;
        o.frustumCulled = false;

        const partBounds = new THREE.Box3().setFromObject(o);
        const centerY = partBounds.getCenter(tmp.a).y;
        const heightRatio = modelHeight > 0 ? (centerY - modelBounds.min.y) / modelHeight : 0.5;

        const sources = Array.isArray(o.material) ? o.material : [o.material];
        const styled = sources.map((mat) => {
          const name = `${o.name} ${mat.name}`.toLowerCase().replace(/[_-]+/g, ' ').replace(/\s+/g, ' ');
          if (/\b(?:headwear|hat|cap)\b/.test(name)) o.visible = false;
          if (!(mat instanceof THREE.MeshStandardMaterial)) return mat;

          const isHair = /hair|scalp|eyebrow|\bbrow\b|beard|moustache|mustache/.test(name);
          const isShirt = /\b(?:outfit )?top\b|\b(?:t[ -]?shirt|shirt|tee|hoodie|sweater|jacket)\b|upper(?: body| clothing)?/.test(name);
          const isTrousers = /\b(?:outfit )?bottom\b|\b(?:trouser|pants?|jeans?|shorts|legwear)\b|lower(?: body| clothing)?/.test(name);
          const isShoes = /footwear|shoes?|sneakers?|boots?/.test(name);
          const isGenericGarment = /\b(?:outfit|clothing|cloth|garment|apparel|fabric)\b/.test(name);

          const color = isHair ? colors.hair
            : isShirt ? colors.shirt
            : isTrousers ? colors.trousers
            : isShoes ? colors.shoes
            : isGenericGarment && heightRatio > 0.56 ? colors.shirt
            : isGenericGarment && heightRatio > 0.13 ? colors.trousers
            : null;

          const next = mat.clone();
          owned.push(next);
          if (color) {
            // Remove source color maps and vertex tint so the outfit color is
            // visible even when the GLB uses textured or vertex-colored fabric.
            next.map = null;
            next.emissiveMap = null;
            next.emissive.setHex(0x000000);
            next.vertexColors = false;
            next.color.set(color);
            next.roughness = isHair ? 0.88 : 0.92;
            next.metalness = 0;
            next.needsUpdate = true;
          } else if (/skin|body/.test(name)) {
            next.roughness = 0.62;
            next.metalness = 0;
          }
          return next;
        });
        const first = styled[0];
        if (first) o.material = Array.isArray(o.material) ? styled : first;
      }
      if (o instanceof THREE.Bone) {
        rigBoneNames.push(o.name);
        liveBones.push([o.name, o]);
        bones.current[normalizeRigBoneName(o.name)] = { bone: o, rest: o.quaternion.clone(), flexAxis: new THREE.Vector3(1, 0, 0), spreadAxis: new THREE.Vector3(0, 0, 1) };
      }
    });

    const headBone = bones.current['head']?.bone;
    if (headBone) {
      const hair = createHairMesh(colors.hair);
      hairGroup = hair.group;
      owned.push(hair.material);
      ownedGeometries.push(...hair.geometries);
      headBone.add(hairGroup);
    }

    // Preserve the original full-body framing and model scale.
    const box = new THREE.Box3().setFromObject(root);
    const height = box.max.y - box.min.y;
    if (height > 0) {
      const scale = 1.7 / height;
      root.scale.setScalar(scale);
      root.position.set(-(box.max.x + box.min.x) * 0.5 * scale, -box.min.y * scale, -(box.max.z + box.min.z) * 0.5 * scale);
    }

    root.updateWorldMatrix(true, true);
    // Calibrate joint axes from the loaded bind-pose geometry instead of assuming
    // every GLB uses the same local X axis for finger flexion.
    for (const side of SIDES) {
      const wrist = bones.current[side + 'hand']?.bone;
      if (!wrist) continue;
      wrist.getWorldQuaternion(tmp.world);
      const palmNormal = new THREE.Vector3(0, 0, 1).applyQuaternion(tmp.world).normalize();
      for (const finger of [...FINGERS, 'Thumb'] as const) {
        for (let joint = 1; joint <= 3; joint++) {
          const key = side + 'hand' + finger.toLowerCase() + joint;
          const current = bones.current[key];
          if (!current) continue;
          const next = bones.current[side + 'hand' + finger.toLowerCase() + (joint + 1)]?.bone;
          current.bone.getWorldPosition(tmp.a);
          if (next) next.getWorldPosition(tmp.b);
          else tmp.b.set(0, 1, 0).applyQuaternion(current.bone.getWorldQuaternion(tmp.world)).add(tmp.a);
          const direction = tmp.b.clone().sub(tmp.a).normalize();
          const worldAxis = new THREE.Vector3().crossVectors(direction, palmNormal).normalize();
          const worldQ = current.bone.getWorldQuaternion(new THREE.Quaternion());
          if (worldAxis.lengthSq() > 1e-8) current.flexAxis = worldAxis.applyQuaternion(worldQ.clone().invert()).normalize();
          current.spreadAxis = palmNormal.clone().applyQuaternion(worldQ.invert()).normalize();
        }
      }
    }

    const rigReport: SignerRigReport = inspectSignerRig(rigBoneNames, liveBones);
    completeRig.current = rigReport.canAnimateBothHands;
    const debugWindow = window as unknown as { __signerRigReport?: SignerRigReport };
    debugWindow.__signerRigReport = rigReport;
    if (!rigReport.canAnimateBothHands) {
      console.warn('[SignWave] The loaded GLB does not expose a complete articulated rig for both hands.', rigReport);
    }

    arms.current = [];
    for (let i = 0; i < SIDES.length; i++) {
      const name = SIDES[i];
      const arm = bones.current[`${name}arm`]?.bone;
      const forearm = bones.current[`${name}forearm`]?.bone;
      const wrist = bones.current[`${name}hand`]?.bone;
      if (!arm || !forearm || !wrist) continue;
      // Bone names alone are insufficient: each arm segment must be in the live skeleton hierarchy.
      if (!isConnectedRigChain([arm, forearm, wrist])) {
        console.warn(`[SignWave] Skipping disconnected ${name} arm bones; no placeholder animation will be used.`);
        continue;
      }
      arm.getWorldPosition(tmp.a); forearm.getWorldPosition(tmp.b); wrist.getWorldPosition(tmp.c);
      const upper = tmp.a.distanceTo(tmp.b), lower = tmp.b.distanceTo(tmp.c);
      if (!Number.isFinite(upper + lower) || upper < 0.0001 || lower < 0.0001) continue;
      const armBasis = { direction: tmp.b.clone().sub(tmp.a).normalize(), world: arm.getWorldQuaternion(new THREE.Quaternion()) };
      const forearmWorld = forearm.getWorldQuaternion(new THREE.Quaternion());
      const forearmDir = tmp.c.clone().sub(tmp.b).normalize();
      const forearmBasis = { direction: forearmDir, world: forearmWorld };
      const forearmLocalDir = forearmDir.clone().applyQuaternion(forearmWorld.clone().invert()).normalize();
      const side = i === 0 ? -1 : 1;
      const mid1 = bones.current[`${name}handmiddle1`]?.bone;
      const idx1 = bones.current[`${name}handindex1`]?.bone;
      const pnk1 = bones.current[`${name}handpinky1`]?.bone;
      wrist.getWorldQuaternion(tmp.world);
      const handToForearmRest = tmp.world.clone().invert().multiply(forearmWorld);
      let upright: THREE.Quaternion;
      if (mid1 && idx1 && pnk1) {
        // ISO/IEC 19774-1 (HAnim) anatomical palm basis from radiocarpal (wrist) & MCP knuckles
        mid1.getWorldPosition(tmp.a);
        idx1.getWorldPosition(tmp.b);
        pnk1.getWorldPosition(tmp.c);
        wrist.getWorldPosition(tmp.e1);
        tmp.d.copy(tmp.a).sub(tmp.e1).normalize();
        // +X in world space: (index - pinky) * side (+1 left, -1 right -> pinky->index on right, index->pinky on left)
        tmp.e2.copy(tmp.b).sub(tmp.c).multiplyScalar(side).normalize();
        // +Z palm forward = +X cross +Y
        tmp.e1.crossVectors(tmp.e2, tmp.d).normalize();
        tmp.e2.crossVectors(tmp.d, tmp.e1).normalize();
        tmp.m.makeBasis(tmp.e2, tmp.d, tmp.e1);
        const restBasis = tmp.q.setFromRotationMatrix(tmp.m);
        upright = restBasis.clone().invert().multiply(tmp.world);
      } else {
        tmp.d.set(0, 1, 0).applyQuaternion(tmp.world).normalize();
        tmp.q.setFromUnitVectors(tmp.d, tmp.b.set(0, 1, 0)).multiply(tmp.world);
        upright = tmp.q.clone();
      }
      arms.current.push({ side, arm, forearm, hand: wrist, armBasis, forearmBasis, forearmLocalDir, handToForearmRest, upper, lower, upright,
        fingers: FINGERS.map((finger) => {
          const chain = [1, 2, 3].map((joint) => bones.current[`${name}hand${finger.toLowerCase()}${joint}`]);
          return isConnectedRigChain([wrist, ...chain.map((joint) => joint?.bone)])
            ? chain : [undefined, undefined, undefined];
        }),
        thumb: (() => {
          const chain = [1, 2, 3].map((joint) => bones.current[`${name}handthumb${joint}`]);
          return isConnectedRigChain([wrist, ...chain.map((joint) => joint?.bone)])
            ? chain : [undefined, undefined, undefined];
        })(), shoulder: [0, 0, 0], target: [0, 0, 0], pole: [0, 0, 0], ik: createIKResult() });
    }
    return () => {
      if (hairGroup && hairGroup.parent) hairGroup.parent.remove(hairGroup);
      for (const geo of ownedGeometries) geo.dispose();
      for (const mat of owned) mat.dispose();
      if (debugWindow.__signerRigReport === rigReport) delete debugWindow.__signerRigReport;
      arms.current = []; bones.current = {}; ready.current = false; completeRig.current = false;
    };
  }, [root, tmp]);

  function rotate(rig: BoneRig | undefined, x: number, y: number, z: number, blend = 1): void {
    if (!rig) return;
    tmp.e.set(x, y, z); tmp.q.setFromEuler(tmp.e);
    tmp.q.premultiply(rig.rest);
    // A short quaternion ease removes tiny mechanical snaps between sampled poses
    // while retaining the exact authored target handshape and joint limits.
    if (blend >= 1) rig.bone.quaternion.copy(tmp.q);
    else rig.bone.quaternion.slerp(tmp.q, clamp(blend, 0, 1));
  }
  function rotateCalibrated(rig: BoneRig | undefined, angle: number, axis: THREE.Vector3 | undefined, blend = 1): void {
    if (!rig || !axis || axis.lengthSq() < 1e-8) return;
    tmp.world.setFromAxisAngle(axis, angle);
    tmp.q.copy(rig.rest).multiply(tmp.world);
    if (blend >= 1) rig.bone.quaternion.copy(tmp.q);
    else rig.bone.quaternion.slerp(tmp.q, clamp(blend, 0, 1));
  }
  function aim(bone: THREE.Bone, basis: AimBasis, target: Vec3, blend: number, twistY = 0): void {
    bone.getWorldPosition(tmp.a);
    tmp.c.set(target[0], target[1], target[2]).sub(tmp.a);
    if (tmp.c.lengthSq() < 1e-12) return;
    tmp.c.normalize();
    // Solve from the cached bind basis, not last frame's axis: no accumulated roll/drift.
    tmp.q.setFromUnitVectors(basis.direction, tmp.c).multiply(basis.world);
    if (bone.parent) { bone.parent.getWorldQuaternion(tmp.parent).invert(); tmp.q.premultiply(tmp.parent); }
    if (twistY !== 0) {
      tmp.e.set(0, twistY, 0);
      tmp.q.multiply(tmp.world.setFromEuler(tmp.e));
    }
    bone.quaternion.slerp(tmp.q, clamp(blend, 0, 1)); bone.updateWorldMatrix(false, true);
  }
  useFrame(({ gl }, delta) => {
    // Frame-rate-independent easing smooths arm and hand transitions without changing
    // the original GLB, body proportions, clothing, materials, or authored sign targets.
    const frameDelta = Math.max(0, Math.min(delta, 0.05));
    const armBlend = 1 - Math.exp(-frameDelta * 18);
    const handBlend = 1 - Math.exp(-frameDelta * 24);
    // Cosmetic motion shares the performance clock, so Pause freezes the entire pose.
    const t = cosmetic.current ? player.current.elapsed : 0;
    const item = queue.items[player.current.index];
    const grammar = item?.nonManual ?? 'none';
    const phase = player.current.time;
    const activeDemoId = demoTurn?.id ?? 0;
    if (demoClock.current.id !== activeDemoId) {
      const currentYaw = demoClock.current.id !== 0
        ? sampleHeadTurnDemo(demoClock.current.direction, demoClock.current.elapsed, demoClock.current.fromYaw)
        : 0;
      demoClock.current.id = activeDemoId;
      demoClock.current.elapsed = 0;
      demoClock.current.direction = demoTurn?.direction ?? 'left';
      demoClock.current.fromYaw = currentYaw;
    }
    const demoYaw = demoTurn ? sampleHeadTurnDemo(demoClock.current.direction, demoClock.current.elapsed, demoClock.current.fromYaw) : 0;
    if (demoTurn && demoClock.current.elapsed < 0.96) demoClock.current.elapsed += Math.max(0, Math.min(delta, 0.05));
    const envelope = Math.sin(Math.min(1, phase / Math.max(0.001, item?.duration ?? 1)) * Math.PI);
    const nod = grammar === 'yes' ? Math.sin(phase * 7) * 0.075 * envelope : grammar === 'question' ? -0.025 * envelope : 0;
    const shake = grammar === 'negation' ? Math.sin(phase * 7) * 0.085 * envelope : 0;
    rotate(bones.current['spine'], Math.sin(t * 1.25) * 0.007, demoYaw * 0.06, 0);
    rotate(bones.current['neck'], nod * 0.35, shake * 0.3 + demoYaw * 0.3, grammar === 'question' ? 0.025 * envelope : 0);
    rotate(bones.current['head'], nod, shake + Math.sin(t * 0.45) * 0.01 + demoYaw * 0.64, grammar === 'question' ? 0.04 * envelope : Math.sin(t * 0.35) * 0.007);
    root.updateWorldMatrix(true, true);
    // Pre-clamp wrist targets with chest clearance and minimum two-hand separation so hands never merge
    for (let i = 0; i < arms.current.length; i++) {
      const rig = arms.current[i], visiblePose = completeRig.current ? pose : NEUTRAL;
      const frame = rig.side < 0 ? visiblePose.right : visiblePose.left;
      safeWrist(frame.wrist, rig.target);
      if (Math.abs(rig.target[0]) < 0.16 && rig.target[1] < 1.38) {
        rig.target[2] = Math.max(rig.target[2], 0.34);
      }
    }
    if (arms.current.length === 2) {
      const rT = arms.current[0].target, lT = arms.current[1].target;
      const dx = rT[0] - lT[0], dy = rT[1] - lT[1], dz = rT[2] - lT[2];
      const dist = Math.hypot(dx, dy, dz);
      const minSep = 0.11;
      if (dist < minSep) {
        const push = (minSep - dist) * 0.5;
        if (dist > 1e-5) {
          rT[0] += (dx / dist) * push; rT[1] += (dy / dist) * push; rT[2] += (dz / dist) * push;
          lT[0] -= (dx / dist) * push; lT[1] -= (dy / dist) * push; lT[2] -= (dz / dist) * push;
        } else {
          rT[0] -= push; lT[0] += push;
        }
      }
    }
    for (let i = 0; i < arms.current.length; i++) {
      const rig = arms.current[i], visiblePose = completeRig.current ? pose : NEUTRAL;
      const frame = rig.side < 0 ? visiblePose.right : visiblePose.left;
      rig.arm.getWorldPosition(tmp.a);
      rig.shoulder[0] = tmp.a.x; rig.shoulder[1] = tmp.a.y; rig.shoulder[2] = tmp.a.z;
      // Keep elbows naturally out to the sides and slightly back so forearms never clip the torso
      rig.pole[0] = rig.side * 0.85; rig.pole[1] = 1.05; rig.pole[2] = -0.35;
      solveTwoBoneIK(rig.shoulder, rig.target, rig.pole, rig.upper, rig.lower, rig.ik);
      aim(rig.arm, rig.armBasis, rig.ik.elbow, armBlend);

      // Compute target world orientation of the hand, then align forearm roll to match it
      // so the forearm pronates/supinates naturally with zero pinched/twisted wrist cuff.
      tmp.e.set(
        clamp(frame.palm[0], -1.35, 1.35),
        clamp(frame.palm[1], -2.6, 2.6),
        clamp(frame.palm[2], -1.35, 1.35),
      );
      const handWorldTarget = tmp.world.setFromEuler(tmp.e).multiply(rig.upright).clone();
      const idealForearmWorld = handWorldTarget.clone().multiply(rig.handToForearmRest);
      rig.forearm.getWorldPosition(tmp.a);
      tmp.c.set(rig.ik.wrist[0], rig.ik.wrist[1], rig.ik.wrist[2]).sub(tmp.a);
      if (tmp.c.lengthSq() > 1e-12) {
        tmp.c.normalize();
        tmp.d.copy(rig.forearmLocalDir).applyQuaternion(idealForearmWorld).normalize();
        tmp.q.setFromUnitVectors(tmp.d, tmp.c).multiply(idealForearmWorld);
        rig.arm.getWorldQuaternion(tmp.parent).invert();
        tmp.q.premultiply(tmp.parent);
        rig.forearm.quaternion.slerp(tmp.q, armBlend);
        rig.forearm.updateWorldMatrix(false, true);
      }

      rig.forearm.getWorldQuaternion(tmp.parent).invert();
      tmp.q.copy(handWorldTarget).premultiply(tmp.parent);
      rig.hand.quaternion.slerp(tmp.q, handBlend);
      // ISO/IEC 19774-1 (HAnim) hand joint mapping on Wolf3D / ReadyPlayerMe skeleton:
      // MCP (1): +X palmar flexion [0..1.57], Z abduction [-0.35..0.35]
      // PIP (2): +X 1-DOF hinge [0..1.85]
      // DIP (3): +X 1-DOF hinge [0..1.35]
      for (let f = 0; f < 4; f++) {
        const finger = frame.handshape.fingers[f], joints = rig.fingers[f];
        const mcp = clamp(finger.mcp, 0, 1.57);
        const pip = clamp(finger.pip, 0, 1.85);
        const dip = clamp(finger.dip, 0, 1.35);
        const spread = clamp(finger.spread, -0.35, 0.35);
        rotateCalibrated(joints[0], mcp, joints[0]?.flexAxis, handBlend);
        rotateCalibrated(joints[0], rig.side * spread, joints[0]?.spreadAxis, handBlend);
        rotateCalibrated(joints[1], pip, joints[1]?.flexAxis, handBlend);
        rotateCalibrated(joints[2], dip, joints[2]?.flexAxis, handBlend);
      }
      const thumb = frame.handshape.thumb;
      const opp = clamp(thumb.opposition, 0, 1.1);
      const flex = clamp(thumb.flexion, 0, 1.3);
      // Thumb CMC (1), MCP (2), IP (3)
      rotateCalibrated(rig.thumb[0], opp * 0.68 + flex * 0.22, rig.thumb[0]?.flexAxis, handBlend);
      rotateCalibrated(rig.thumb[0], rig.side * opp * 0.42, rig.thumb[0]?.spreadAxis, handBlend);
      rotateCalibrated(rig.thumb[1], flex * 0.42, rig.thumb[1]?.flexAxis, handBlend);
      rotateCalibrated(rig.thumb[2], flex * 0.32, rig.thumb[2]?.flexAxis, handBlend);
    }
    if (!ready.current) {
      ready.current = true;
      // Mark after the rendered frame, not while Suspense is still waiting for the GLB.
      requestAnimationFrame(() => { const host = gl.domElement.parentElement; if (host) host.dataset['sceneReady'] = '1'; });
    }
  }, -1);
  return <primitive object={root} />;
}
useGLTF.preload(model.url);
