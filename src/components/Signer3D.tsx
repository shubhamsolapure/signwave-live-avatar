import { Canvas, useFrame } from '@react-three/fiber';
import { Environment, Lightformer, ContactShadows } from '@react-three/drei';
import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { Button } from '@/components/ui/button';
import { ArrowLeft, ArrowRight, Scan, UserRound } from 'lucide-react';
import HumanSigner from './HumanSigner';
import { blendPose, createSigningPose, NEUTRAL } from '@/lib/sign-animations';
import { advancePlayer, buildPerformance, createPlayer, type PlayerEvents, type SequenceToken } from '@/lib/sign-performance';
import type { HeadTurnDirection } from '@/lib/sign-motion';

export type AvatarProps = PlayerEvents & { sequence: SequenceToken[]; position: number; playing: boolean; speed?: number; revision: number };
type DemoTurn = { direction: HeadTurnDirection; id: number };
function CameraRig({ close }: { close: boolean }) {
  const look = useMemo(() => new THREE.Vector3(), []);
  useFrame(({ camera, size }) => {
    const aspect = Math.max(0.35, size.width / Math.max(1, size.height));
    const perspective = camera instanceof THREE.PerspectiveCamera ? camera : null;
    const halfFovTangent = Math.tan(THREE.MathUtils.degToRad(perspective?.fov ?? 32) / 2);
    // The signer uses a normalized 1.7-unit body and wrist targets up to ±0.55.
    // Fit both hands horizontally as well as the chosen body height, especially in portrait layouts.
    const signingWidth = 1.38;
    const framingHeight = close ? 1.22 : 1.88;
    const horizontalDistance = signingWidth / (2 * halfFovTangent * aspect);
    const verticalDistance = framingHeight / (2 * halfFovTangent);
    const minDistance = close ? 2.65 : 3.35;
    const distance = Math.max(horizontalDistance, verticalDistance, minDistance);
    camera.position.set(0, close ? 1.24 : 0.9, distance);
    look.set(0, close ? 1.22 : 0.88, 0);
    camera.lookAt(look);
  }, -3);
  return null;
}
function Performer(props: AvatarProps & { demoTurn: DemoTurn | null }) {
  const queue = useMemo(() => buildPerformance(props.sequence), [props.sequence]);
  const pose = useMemo(() => { const initial = createSigningPose(); blendPose(NEUTRAL, NEUTRAL, 0, initial); return initial; }, []);
  const player = useRef(createPlayer(props.position));
  const controls = useRef(props); controls.current = props;
  const reported = useRef(props.position);
  const events = useMemo<PlayerEvents>(() => ({
    onSignStart: (index) => { reported.current = index; controls.current.onSignStart?.(index); },
    onSignComplete: (index) => controls.current.onSignComplete?.(index),
    onSequenceComplete: () => controls.current.onSequenceComplete?.(),
  }), []);
  useEffect(() => { player.current = createPlayer(props.position, pose); reported.current = props.position; }, [queue, props.revision, pose]);
  useEffect(() => {
    if (props.position !== reported.current) { player.current = createPlayer(props.position, pose); reported.current = props.position; }
  }, [props.position]);
  useEffect(() => {
    if (!import.meta.env.DEV) return;
    const debug = {
      get state() { return { ...player.current, total: queue.items.length, duration: queue.duration, pose, token: queue.items[player.current.index]?.token }; },
      sim(seconds: number) { for (let t = 0; t < seconds; t += 1 / 60) advancePlayer(queue, player.current, Math.min(1 / 60, seconds - t), controls.current.speed ?? 1, controls.current.playing, pose, events); },
    };
    const host = window as unknown as { __signer?: typeof debug }; host.__signer = debug;
    return () => { if (host.__signer === debug) delete host.__signer; };
  }, [queue, pose, events]);
  useFrame((_state, delta) => {
    const p = controls.current;
    advancePlayer(queue, player.current, Math.min(delta, 0.05), p.speed ?? 1, p.playing, pose, events);
  }, -2);
  return <HumanSigner pose={pose} player={player} queue={queue} demoTurn={props.demoTurn} />;
}
export default function Signer3D(props: AvatarProps) {
  const [close, setClose] = useState(false);
  const [demoTurn, setDemoTurn] = useState<DemoTurn | null>(null);
  const demoCounter = useRef(0);
  const wrapper = useRef<HTMLDivElement>(null);
  const [colors, setColors] = useState({ stage: '', floor: '', fill: '', warm: '' });
  const [webglOk, setWebglOk] = useState(true);
  useEffect(() => {
    setClose(window.matchMedia('(max-width: 767px)').matches);
    try {
      const probe = document.createElement('canvas');
      if (!probe.getContext('webgl2') && !probe.getContext('webgl')) {
        setWebglOk(false);
      }
    } catch {
      setWebglOk(false);
    }
  }, []);
  useEffect(() => {
    if (!wrapper.current) return;
    const css = getComputedStyle(wrapper.current);
    setColors({ stage: css.getPropertyValue('--signer-stage').trim(), floor: css.getPropertyValue('--signer-floor').trim(), fill: css.getPropertyValue('--signer-fill').trim(), warm: css.getPropertyValue('--signer-warm').trim() });
  }, []);
  const triggerDemoTurn = (direction: HeadTurnDirection) => {
    demoCounter.current += 1;
    setDemoTurn({ direction, id: demoCounter.current });
  };
  return <div ref={wrapper} className="relative h-full w-full">
    <div className="absolute left-3 top-3 z-10 flex max-w-[calc(100%-1.5rem)] flex-wrap items-center gap-1 rounded-md bg-background/95 p-1 shadow-sm" role="group" aria-label="Non-signing avatar demonstrations">
      <span className="px-2 text-xs text-muted-foreground">Demo only · not ISL signs</span>
      <Button variant="ghost" size="sm" className="h-9 w-9 px-0" aria-label="Look left, non-signing demo" onClick={() => triggerDemoTurn('left')} title="Turn the character's head left, then return to center"><ArrowLeft /></Button>
      <Button variant="ghost" size="sm" className="h-9 w-9 px-0" aria-label="Look right, non-signing demo" onClick={() => triggerDemoTurn('right')} title="Turn the character's head right, then return to center"><ArrowRight /></Button>
    </div>
    <div className="absolute bottom-3 right-3 z-10 flex gap-1 rounded-md bg-background/95 p-1" role="group" aria-label="Avatar framing">
      <Button variant={close ? 'ghost' : 'secondary'} size="sm" aria-pressed={!close} onClick={() => setClose(false)} title="Full-body framing"><UserRound />Full body</Button>
      <Button variant={close ? 'secondary' : 'ghost'} size="sm" aria-pressed={close} onClick={() => setClose(true)} title="Upper-body framing"><Scan />Upper body</Button>
    </div>
    {!webglOk && (
      <div className="grid h-full place-items-center p-6 text-center text-sm text-muted-foreground">
        WebGL is unavailable in this browser. Switch to Official video reference to view ISL clips.
      </div>
    )}
    {webglOk && colors.stage && <Canvas shadows="basic" camera={{ position: [0, 0.9, 3.8], fov: 32 }} dpr={[1, 1.5]} gl={{ toneMapping: THREE.ACESFilmicToneMapping }}>
      <CameraRig close={close} />
      <color attach="background" args={[colors.stage]} />
      <ambientLight intensity={0.7} />
      <directionalLight position={[2, 4, 3]} intensity={1.8} castShadow shadow-mapSize-width={1024} shadow-mapSize-height={1024} shadow-bias={-0.0002} />
      <directionalLight position={[-3, 2, 2]} intensity={0.8} color={colors.fill} />
      <Environment resolution={128} frames={1}>
        <Lightformer intensity={2} position={[0, 4, 3]} scale={[8, 8, 1]} />
        <Lightformer intensity={1} color={colors.warm} position={[-4, 2, 1]} rotation-y={Math.PI / 2} scale={[8, 5, 1]} />
      </Environment>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.012, 0]} receiveShadow><circleGeometry args={[1.3, 48]} /><meshStandardMaterial color={colors.floor} roughness={0.92} /></mesh>
      <Suspense fallback={null}><Performer {...props} demoTurn={demoTurn} /></Suspense>
      <ContactShadows position={[0, -0.01, 0]} opacity={0.32} blur={2.5} scale={3.2} far={2} resolution={128} frames={1} />
    </Canvas>}
  </div>;
}
