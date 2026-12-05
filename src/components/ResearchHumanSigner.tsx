import { useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type { SigningPose } from "@/lib/sign-animations";
import type { Performance, PlayerState } from "@/lib/sign-performance";
import type { HeadTurnDirection } from "@/lib/sign-motion";

function Segment({ a, b, radius, material }: { a: THREE.Vector3; b: THREE.Vector3; radius: number; material: THREE.Material }) {
  const ref = useMemo(() => new THREE.Group(), []);
  useFrame(() => {
    const direction = new THREE.Vector3().subVectors(b, a);
    ref.position.copy(a).add(b).multiplyScalar(0.5);
    ref.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.clone().normalize());
    ref.scale.set(1, Math.max(0.001, direction.length()), 1);
  });
  return <group ref={ref}><mesh material={material}><cylinderGeometry args={[radius, radius, 1, 12]} /></mesh></group>;
}
function Finger({ base, length, flex, spread, material }: { base: [number,number,number]; length:number; flex:number; spread:number; material:THREE.Material }) {
  const group = useMemo(() => new THREE.Group(), []);
  useFrame(() => { group.rotation.x = flex; group.rotation.z = spread; });
  return <group ref={group} position={base}><mesh position={[0,length/2,0]} material={material}><capsuleGeometry args={[0.012,length,3,6]} /></mesh><mesh position={[0,length*0.82,0]} material={material}><sphereGeometry args={[0.014,8,8]} /></mesh></group>;
}
function Hand({ side, pose, skin }: { side:"right"|"left"; pose:SigningPose; skin:THREE.Material }) {
  const frame = pose[side];
  const palm = useMemo(() => new THREE.Group(), []);
  useFrame(() => {
    palm.position.set(...frame.wrist);
    palm.rotation.set(...frame.palm);
  });
  return <group ref={palm}>
    <mesh material={skin} scale={[0.105,0.14,0.035]}><sphereGeometry args={[1,16,12]}/></mesh>
    {frame.handshape.fingers.map((finger,i) => <Finger key={i} base={[(i-1.5)*0.043,0.105,0]} length={0.105-i*0.008} flex={finger.mcp} spread={finger.spread} material={skin}/>)}
    <Finger base={[side==="right"?-0.09:0.09,0.005,0]} length={0.075} flex={frame.handshape.thumb.flexion} spread={frame.handshape.thumb.opposition} material={skin}/>
  </group>;
}
export default function ResearchHumanSigner({ pose, player: _player, queue: _queue, demoTurn: _demoTurn }: { pose:SigningPose; player:React.RefObject<PlayerState>; queue:Performance; demoTurn:{direction:HeadTurnDirection;id:number}|null }) {
  const skin = useMemo(()=>new THREE.MeshStandardMaterial({color:"#b98261",roughness:.78}),[]);
  const shirt = useMemo(()=>new THREE.MeshStandardMaterial({color:"#356b91",roughness:.9}),[]);
  const pants = useMemo(()=>new THREE.MeshStandardMaterial({color:"#303b50",roughness:.95}),[]);
  const hair = useMemo(()=>new THREE.MeshStandardMaterial({color:"#241a16",roughness:.95}),[]);
  const shoulderR = useMemo(()=>new THREE.Vector3(-.2,1.32,0),[]);
  const shoulderL = useMemo(()=>new THREE.Vector3(.2,1.32,0),[]);
  const wristR = useMemo(()=>new THREE.Vector3(),[]);
  const wristL = useMemo(()=>new THREE.Vector3(),[]);
  useFrame(()=>{
    wristR.set(...pose.right.wrist); wristL.set(...pose.left.wrist);
  });
  return <group>
    <mesh position={[0,1.16,0]} material={shirt} scale={[.29,.38,.16]}><capsuleGeometry args={[.5,.55,6,12]}/></mesh>
    <mesh position={[0,.67,0]} material={pants} scale={[.24,.25,.14]}><boxGeometry args={[1,1,1]}/></mesh>
    {[-.105,.105].map((x)=><mesh key={x} position={[x,.34,0]} material={pants}><capsuleGeometry args={[.075,.48,5,10]}/></mesh>)}
    <mesh position={[0,1.69,0]} material={skin}><sphereGeometry args={[.15,24,18]}/></mesh>
    <mesh position={[0,1.79,-.015]} material={hair} scale={[1,.55,1]}><sphereGeometry args={[.155,20,14]}/></mesh>
    <mesh position={[0,1.48,0]} material={skin}><cylinderGeometry args={[.055,.06,.12,12]}/></mesh>
    <Segment a={shoulderR} b={wristR} radius={.052} material={shirt}/>
    <Segment a={shoulderL} b={wristL} radius={.052} material={shirt}/>
    <Hand side="right" pose={pose} skin={skin}/><Hand side="left" pose={pose} skin={skin}/>
  </group>;
}
