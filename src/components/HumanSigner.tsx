import { useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import { useLayoutEffect, useMemo, useRef, type RefObject } from 'react';
import * as THREE from 'three';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import model from '@/assets/signer_man.glb.asset.json';
import { createIKResult, safeWrist, solveTwoBoneIK, type Vec3 } from '@/lib/sign-motion';
import type { SigningPose } from '@/lib/sign-animations';
import type { Performance, PlayerState } from '@/lib/sign-performance';

type BoneRig = { bone: THREE.Bone; rest: THREE.Quaternion };
type ArmRig = {
  side: number;
  arm: THREE.Bone;
  armRest: THREE.Quaternion;
  forearm: THREE.Bone;
  forearmRest: THREE.Quaternion;
  hand: THREE.Bone;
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
const SIDES = ['Right', 'Left'] as const;
const SMILE_WORDS = new Set(['hello', 'hi', 'thank you', 'happy', 'love', 'welcome', 'good', 'fine']);

function createHairMesh(color: string): { group: THREE.Group; geometries: THREE.BufferGeometry[]; material: THREE.Material } {
  const group = new THREE.Group();
  group.name = 'ProceduralHair';
  const material = new THREE.MeshStandardMaterial({
    color: color || '#24170f',
    roughness: 0.86,
    metalness: 0.02,
  });
  const geometries: THREE.BufferGeometry[] = [];

  // Main crown cap sculpted to fit Wolf3D_Head cranium
  const crownGeo = new THREE.SphereGeometry(0.101, 24, 18, 0, Math.PI * 2, 0, Math.PI * 0.56);
  crownGeo.scale(0.92, 1.04, 1.06);
  geometries.push(crownGeo);
  const crown = new THREE.Mesh(crownGeo, material);
  crown.position.set(0, 0.128, -0.012);
  crown.rotation.set(-0.18, 0, 0);
  crown.castShadow = true;
  group.add(crown);

  // Textured front-top hair volume
  const frontGeo = new THREE.SphereGeometry(0.088, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.45);
  frontGeo.scale(0.94, 0.72, 0.92);
  geometries.push(frontGeo);
  const front = new THREE.Mesh(frontGeo, material);
  front.position.set(0, 0.168, 0.018);
  front.rotation.set(0.15, 0, 0);
  front.castShadow = true;
  group.add(front);

  // Back/nape taper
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
export default function HumanSigner({ pose, player, queue }: { pose: SigningPose; player: RefObject<PlayerState>; queue: Performance }) {
  const { scene } = useGLTF(model.url);
  const root = useMemo(() => clone(scene), [scene]);
  const bones = useRef<Record<string, BoneRig>>({});
  const arms = useRef<ArmRig[]>([]);
  const headMesh = useRef<THREE.Mesh | null>(null);
  const ready = useRef(false);
  const tmp = useMemo(
    () => ({
      a: new THREE.Vector3(),
      b: new THREE.Vector3(),
      c: new THREE.Vector3(),
      d: new THREE.Vector3(),
      e1: new THREE.Vector3(),
      e2: new THREE.Vector3(),
      m: new THREE.Matrix4(),
      q: new THREE.Quaternion(),
      q2: new THREE.Quaternion(),
      world: new THREE.Quaternion(),
      parent: new THREE.Quaternion(),
      e: new THREE.Euler(),
    }),
    [],
  );
  const cosmetic = useRef(true);
  useLayoutEffect(() => {
    cosmetic.current = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const css = getComputedStyle(document.documentElement);
    const colors = {
      hair: css.getPropertyValue('--signer-hair').trim(),
      shirt: css.getPropertyValue('--signer-shirt').trim(),
      trousers: css.getPropertyValue('--signer-trousers').trim(),
      shoes: css.getPropertyValue('--signer-shoes').trim(),
    };
    const owned: THREE.Material[] = [];
    const ownedGeometries: THREE.BufferGeometry[] = [];
    let hairGroup: THREE.Group | null = null;
    headMesh.current = null;

    // Classify meshes relative to the full model so generic GLB names such as
    // "Outfit" or "Clothing" still receive a visible, consistent outfit.
    const modelBounds = new THREE.Box3().setFromObject(root);
    const modelHeight = modelBounds.max.y - modelBounds.min.y;

    root.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        o.castShadow = true;
        o.receiveShadow = true;
        o.frustumCulled = false;

        if (o.name === 'Wolf3D_Head') {
          headMesh.current = o;
        }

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
            // Remove source color maps, emissive maps, and vertex tint so the outfit color
            // renders cleanly and consistently.
            next.map = null;
            next.emissiveMap = null;
            next.emissive.setHex(0x000000);
            next.vertexColors = false;
            next.color.set(color);
            next.roughness = isHair ? 0.88 : 0.9;
            next.metalness = 0;
            next.needsUpdate = true;
          } else if (/skin|body|head/.test(name)) {
            next.roughness = 0.62;
            next.metalness = 0;
          }
          return next;
        });
        const first = styled[0];
        if (first) o.material = Array.isArray(o.material) ? styled : first;
      }
      if (o instanceof THREE.Bone) bones.current[o.name.replace(/^mixamorig:?/, '')] = { bone: o, rest: o.quaternion.clone() };
    });

    const headBone = bones.current['Head']?.bone;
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
    arms.current = [];
    for (let i = 0; i < SIDES.length; i++) {
      const side = i === 0 ? -1 : 1;
      const name = SIDES[i], arm = bones.current[`${name}Arm`]?.bone, forearm = bones.current[`${name}ForeArm`]?.bone, wrist = bones.current[`${name}Hand`]?.bone;
      if (!arm || !forearm || !wrist) continue;
      arm.getWorldPosition(tmp.a); forearm.getWorldPosition(tmp.b); wrist.getWorldPosition(tmp.c);
      const upper = tmp.a.distanceTo(tmp.b), lower = tmp.b.distanceTo(tmp.c);

      // Compute the true anatomical hand basis from actual knuckle/finger bones so
      // neutral palm [0, 0, 0] has fingers pointing +Y and palm facing +Z (forward).
      const mid1 = bones.current[`${name}HandMiddle1`]?.bone;
      const idx1 = bones.current[`${name}HandIndex1`]?.bone;
      const pnk1 = bones.current[`${name}HandPinky1`]?.bone;
      let upright: THREE.Quaternion;
      if (mid1 && idx1 && pnk1) {
        mid1.getWorldPosition(tmp.a);
        idx1.getWorldPosition(tmp.b);
        pnk1.getWorldPosition(tmp.c);
        // Finger direction (+Y target)
        tmp.d.copy(tmp.a).sub(wrist.getWorldPosition(tmp.e1)).normalize();
        // Across-palm direction from pinky toward index (+X for right, -X for left -> multiply by -side for +X)
        tmp.e2.copy(tmp.b).sub(tmp.c).multiplyScalar(-side).normalize();
        // Palm forward normal (+Z)
        tmp.e1.crossVectors(tmp.e2, tmp.d).normalize();
        tmp.e2.crossVectors(tmp.d, tmp.e1).normalize();
        tmp.m.makeBasis(tmp.e2, tmp.d, tmp.e1);
        const restBasis = tmp.q.setFromRotationMatrix(tmp.m);
        wrist.getWorldQuaternion(tmp.world);
        // upright = restBasis^-1 * world, so rotating upright by palm Euler gives exact world orientation
        upright = restBasis.clone().invert().multiply(tmp.world);
      } else {
        wrist.getWorldQuaternion(tmp.world);
        tmp.d.set(0, 1, 0).applyQuaternion(tmp.world).normalize();
        tmp.q.setFromUnitVectors(tmp.d, tmp.b.set(0, 1, 0)).multiply(tmp.world);
        upright = tmp.q.clone();
      }

      arms.current.push({
        side,
        arm,
        armRest: arm.quaternion.clone(),
        forearm,
        forearmRest: forearm.quaternion.clone(),
        hand: wrist,
        upper,
        lower,
        upright,
        fingers: FINGERS.map((finger) => [1, 2, 3].map((joint) => bones.current[`${name}Hand${finger}${joint}`])),
        thumb: [1, 2, 3].map((joint) => bones.current[`${name}HandThumb${joint}`]),
        shoulder: [0, 0, 0],
        target: [0, 0, 0],
        pole: [0, 0, 0],
        ik: createIKResult(),
      });
    }
    return () => {
      if (hairGroup && hairGroup.parent) hairGroup.parent.remove(hairGroup);
      for (const geo of ownedGeometries) geo.dispose();
      for (const mat of owned) mat.dispose();
      arms.current = [];
      bones.current = {};
      headMesh.current = null;
      ready.current = false;
    };
  }, [root, tmp]);

  function rotate(rig: BoneRig | undefined, x: number, y: number, z: number): void {
    if (!rig) return;
    tmp.e.set(x, y, z); tmp.q.setFromEuler(tmp.e);
    rig.bone.quaternion.copy(rig.rest).multiply(tmp.q);
  }
  function aimFromRest(bone: THREE.Bone, rest: THREE.Quaternion, child: THREE.Bone, target: Vec3, twistZ = 0): void {
    // Reset to rest pose first so twist never accumulates across frames
    bone.quaternion.copy(rest);
    bone.updateWorldMatrix(false, true);
    bone.getWorldPosition(tmp.a); child.getWorldPosition(tmp.b);
    tmp.c.set(target[0], target[1], target[2]).sub(tmp.a).normalize();
    tmp.b.sub(tmp.a).normalize();
    bone.getWorldQuaternion(tmp.world);
    tmp.q.setFromUnitVectors(tmp.b, tmp.c).multiply(tmp.world);
    if (bone.parent) { bone.parent.getWorldQuaternion(tmp.parent).invert(); tmp.q.premultiply(tmp.parent); }
    if (twistZ !== 0) {
      tmp.e.set(0, twistZ, 0);
      tmp.q2.setFromEuler(tmp.e);
      tmp.q.multiply(tmp.q2);
    }
    bone.quaternion.copy(tmp.q); bone.updateWorldMatrix(false, true);
  }
  useFrame(({ clock, gl }) => {
    if (!arms.current.length) return;
    const t = cosmetic.current ? clock.elapsedTime : 0;
    const item = queue.items[player.current.index];
    const grammar = item?.nonManual ?? 'none';
    const wordLabel = (item?.token.sourceWord ?? item?.token.word ?? '').toLowerCase();
    const phase = player.current.time;
    const envelope = Math.sin(Math.min(1, phase / Math.max(0.001, item?.duration ?? 1)) * Math.PI);
    const nod = grammar === 'yes' ? Math.sin(phase * 7) * 0.075 * envelope : grammar === 'question' ? -0.025 * envelope : 0;
    const shake = grammar === 'negation' ? Math.sin(phase * 7) * 0.085 * envelope : 0;
    rotate(bones.current['Spine'], Math.sin(t * 1.25) * 0.008, 0, 0);
    rotate(bones.current['Neck'], nod * 0.35, shake * 0.3, grammar === 'question' ? 0.025 * envelope : 0);
    rotate(bones.current['Head'], nod, shake + Math.sin(t * 0.45) * 0.012, grammar === 'question' ? 0.04 * envelope : Math.sin(t * 0.35) * 0.008);

    // Subtle natural smile only for warm/positive signs; mouthOpen stays 0
    const head = headMesh.current;
    if (head?.morphTargetDictionary && head.morphTargetInfluences) {
      const smileIdx = head.morphTargetDictionary['mouthSmile'];
      if (smileIdx !== undefined) {
        const targetSmile = SMILE_WORDS.has(wordLabel) ? 0.28 * envelope : 0.04;
        head.morphTargetInfluences[smileIdx] += (targetSmile - head.morphTargetInfluences[smileIdx]) * 0.12;
      }
    }

    root.updateWorldMatrix(true, true);
    for (let i = 0; i < arms.current.length; i++) {
      const rig = arms.current[i], frame = rig.side < 0 ? pose.right : pose.left;
      rig.arm.getWorldPosition(tmp.a);
      rig.shoulder[0] = tmp.a.x; rig.shoulder[1] = tmp.a.y; rig.shoulder[2] = tmp.a.z;
      safeWrist(frame.wrist, rig.target);
      rig.pole[0] = rig.side * 0.65; rig.pole[1] = 0.95; rig.pole[2] = 0.2;
      solveTwoBoneIK(rig.shoulder, rig.target, rig.pole, rig.upper, rig.lower, rig.ik);
      aimFromRest(rig.arm, rig.armRest, rig.forearm, rig.ik.elbow);
      aimFromRest(rig.forearm, rig.forearmRest, rig.hand, rig.ik.wrist, frame.palm[2] * 0.35);

      // Apply palm orientation in anatomical signing space relative to forearm
      tmp.e.set(frame.palm[0], frame.palm[1], frame.palm[2]);
      tmp.q.setFromEuler(tmp.e).multiply(rig.upright);
      rig.forearm.getWorldQuaternion(tmp.parent).invert();
      tmp.q.premultiply(tmp.parent);
      rig.hand.quaternion.copy(tmp.q);

      // Wolf3D / ReadyPlayerMe finger axes:
      // +X = palmar flexion (curl inward), Z = abduction/spread (rig.side * spread)
      for (let f = 0; f < 4; f++) {
        const finger = frame.handshape.fingers[f], joints = rig.fingers[f];
        rotate(joints[0], finger.mcp, 0, rig.side * finger.spread);
        rotate(joints[1], finger.pip, 0, 0);
        rotate(joints[2], finger.dip, 0, 0);
      }
      const thumb = frame.handshape.thumb;
      rotate(
        rig.thumb[0],
        thumb.opposition * 0.68 + thumb.flexion * 0.22,
        rig.side * thumb.opposition * 0.32,
        -rig.side * thumb.opposition * 0.42,
      );
      rotate(rig.thumb[1], thumb.flexion * 0.42, 0, -rig.side * thumb.flexion * 0.62);
      rotate(rig.thumb[2], thumb.flexion * 0.32, 0, -rig.side * thumb.flexion * 0.48);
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
