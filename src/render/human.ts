// Realistic human character: a rigged GLB (Grab3D, CC0; see assets/CREDITS.md) driven by the pure poses.
// Canonical frame: +x forward, +y up, +z right. The model itself faces +Z with its left side at +X.
import * as THREE from 'three';
import { gltfLoader } from './gltf.ts';
import { dressGlb } from './glbDress.ts';
import { ARM, BODY, type ArmPose, type LegPose, type Pose, type Vec3 } from './anim.ts';
import { loadRacket } from './racket.ts';
import { attachHands, type HandsInfo } from './hands.ts';
import { setupCloth, type ClothRig } from './cloth.ts';
import type { GripName } from './grip.ts';
import { createRetargeter, type AimTarget } from './retarget.ts';
import type { Frame } from './mocapClips.ts';

export type HumanOptions = { url: string; x: number; facing: 1 | -1; racket: number; racketUrl?: string; tint?: number; clothDebug?: boolean };
export type FrameOptions = { grip?: GripName; aim?: AimTarget; ankleRest?: number };
/** Shown pelvis and leg joints for the replay legs: Hips local transform and 8 world-space joints (hip, knee,
 *  ankle, toe for each leg). Playback interpolates the world joint points, so a fast step or a fast pivot turn
 *  never dips a foot through the floor, and the replay shows the same legs the game showed. */
export type LegRigPose = {
  ry: number; // root facing (rad)
  hq: [number, number, number, number]; hp: [number, number, number];
  j: [number, number, number][]; // world (m): L UpLeg, Leg, Foot, ToeBase (0-3); R same (4-7)
};
export type Human = {
  root: THREE.Group;
  /** pose procedurali (senza mocap); grip = impugnatura della mano destra. */
  apply(pose: Pose, blend?: number, grip?: GripName): void;
  applyFrame(frame: Frame, blend?: number, opts?: FrameOptions): void;
  /** Mix: u = 0 procedural pose, u = 1 mocap frame (used while running). */
  applyMix(pose: Pose, frame: Frame, u: number, opts?: FrameOptions, blend?: number): void;
  /** Shown pelvis/leg transforms, and playback (u = 0 a, 1 b) for the slow-motion replay. */
  captureLegs(): LegRigPose;
  applyLegs(a: LegRigPose, b: LegRigPose, u: number): void;
  hands: HandsInfo;
  cloth: ClothRig; // V2: six cloth springs and shader uniforms (ready, no per-frame call from the rig)
  triangles: number;
};

const HEIGHT = 1.8; // every character is scaled to the reference height the pose math assumes
const UP = new THREE.Vector3(0, 1, 0);
const X_AXIS = new THREE.Vector3(1, 0, 0);
const Z_AXIS = new THREE.Vector3(0, 0, 1);
const A = new THREE.Quaternion().setFromAxisAngle(UP, -Math.PI / 2); // canonical frame -> model frame
const A_INV = A.clone().invert();
const IDENTITY = new THREE.Quaternion();
const BONES = ['Hips', 'Spine02', 'Spine01', 'Spine', 'neck', 'Head', 'LeftShoulder', 'LeftArm', 'LeftForeArm', 'LeftHand', 'RightShoulder', 'RightArm', 'RightForeArm', 'RightHand', 'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'RightUpLeg', 'RightLeg', 'RightFoot'];
const TOES = ['LeftToeBase', 'RightToeBase'];
const ALL_BONES = [...BONES, ...TOES];
// Bones driven by the mocap retargeter (includes the toes); used for the 0.12 s cross-fade.
const RIG_BONES = [...BONES, ...TOES];
// Bones that the procedural poses do not touch: reset to rest so a previous mocap frame cannot bend the torso.
const REST_BONES = ['Spine02', 'Spine01', 'Spine', 'LeftShoulder', 'RightShoulder', 'LeftToeBase', 'RightToeBase'];

// Torso delta in canonical space: lean forward, twist right, roll right, pitch head up.
function qc(lean: number, twist: number, roll: number, pitch = 0): THREE.Quaternion {
  return new THREE.Quaternion()
    .setFromAxisAngle(UP, -twist)
    .multiply(new THREE.Quaternion().setFromAxisAngle(X_AXIS, roll))
    .multiply(new THREE.Quaternion().setFromAxisAngle(Z_AXIS, pitch - lean));
}
const qm = (lean: number, twist: number, roll: number, pitch = 0): THREE.Quaternion => A.clone().multiply(qc(lean, twist, roll, pitch)).multiply(A_INV);

const toM = (v: Vec3): THREE.Vector3 => new THREE.Vector3(-v.z, v.y, v.x); // canonical -> model frame
const dirArm = (yaw: number, tilt: number): Vec3 => ({ x: -Math.sin(tilt) * Math.sin(yaw), y: -Math.cos(tilt), z: -Math.sin(tilt) * Math.cos(yaw) });
const dirLeg = (hip: number, roll: number): Vec3 => ({ x: Math.sin(hip), y: -Math.cos(hip) * Math.cos(roll), z: -Math.cos(hip) * Math.sin(roll) });

export async function createHuman(scene: THREE.Scene, opts: HumanOptions): Promise<Human> {
  const gltf = await gltfLoader().loadAsync(opts.url);
  const model = gltf.scene;
  model.updateMatrixWorld(true);
  // G8 C1: la mesh arriva da Blender già nella posa di riposo dello scheletro. Il gioco non modifica mai i vertici:
  // nessuna correzione di posa e nessuna maschera del corpo (i capi sono già tagliati e cuciti in art/atleta.blend).
  // Retargeter first: it needs the model in its rest pose, not yet added to any parent.
  const rig = createRetargeter(model);
  // Altezza a riposo dai vertici veri (skin compresa): Box3.setFromObject sui modelli compressi (meshopt + quantizzazione)
  // legge i riquadri grezzi delle mesh skinnate (numeri sballati) e sbaglia la scala di tutto il personaggio.
  const box = new THREE.Box3();
  {
    const p = new THREE.Vector3();
    model.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      const sk = mesh as THREE.SkinnedMesh;
      const pos = mesh.geometry.attributes.position!;
      for (let i = 0; i < pos.count; i++) {
        if (sk.isSkinnedMesh) sk.getVertexPosition(i, p);
        else p.fromBufferAttribute(pos as THREE.BufferAttribute, i);
        box.expandByPoint(p.applyMatrix4(mesh.matrixWorld));
      }
    });
  }
  const scale = HEIGHT / (box.max.y - box.min.y);

  const bones: Record<string, THREE.Bone> = {};
  let triangles = 0;
  model.traverse((o) => {
    const b = o as THREE.Bone;
    if (b.isBone && ALL_BONES.includes(b.name)) bones[b.name] = b;
    const mesh = o as THREE.Mesh;
    if (mesh.isMesh) {
      mesh.castShadow = true;
      mesh.frustumCulled = false; // the skinned bounds never follow the pose
      const g = mesh.geometry;
      triangles += (g.index ? g.index.count : g.attributes.position.count) / 3;
    }
  });
  // Ombre ricevute + materiali PBR calibrati (envMapIntensity 1.0, rugosità minima 0.3) su tutte le mesh del GLB.
  dressGlb(model, { roughnessMin: 0.3, depthWriteTransparent: true });
  for (const n of BONES) if (!bones[n]) throw new Error(`Bone ${n} not found in ${opts.url}`);

  // Rest pose in model space (unscaled, before the model goes into the holder).
  const restPos: Record<string, THREE.Vector3> = {};
  const restQ: Record<string, THREE.Quaternion> = {};
  for (const n of ALL_BONES) {
    if (!bones[n]) continue;
    restPos[n] = bones[n].getWorldPosition(new THREE.Vector3());
    restQ[n] = bones[n].getWorldQuaternion(new THREE.Quaternion());
  }
  const restObjs: THREE.Object3D[] = [];
  const restLocal: THREE.Quaternion[] = [];
  for (const n of REST_BONES) {
    const o = model.getObjectByName(n);
    if (o) {
      restObjs.push(o);
      restLocal.push(o.quaternion.clone());
    }
  }
  const armature = bones.Hips.parent as THREE.Object3D;
  const armatureRestQ = armature.getWorldQuaternion(new THREE.Quaternion());
  const armatureScale = armature.getWorldScale(new THREE.Vector3()).y;
  const hipsRestLocal = bones.Hips.position.clone();

  const seg = (a: string, b: string): { dir: THREE.Vector3; len: number } => {
    const d = restPos[b].clone().sub(restPos[a]);
    return { dir: d.clone().normalize(), len: d.length() };
  };
  const armSeg = (p: 'Left' | 'Right') => ({ upper: seg(`${p}Arm`, `${p}ForeArm`), lower: seg(`${p}ForeArm`, `${p}Hand`) });
  const legSeg = (p: 'Left' | 'Right') => ({ upper: seg(`${p}UpLeg`, `${p}Leg`), lower: seg(`${p}Leg`, `${p}Foot`) });
  const arms = { Left: armSeg('Left'), Right: armSeg('Right') };
  const legs = { Left: legSeg('Left'), Right: legSeg('Right') };
  const toes = { Left: bones.LeftToeBase ? seg('LeftFoot', 'LeftToeBase') : null, Right: bones.RightToeBase ? seg('RightFoot', 'RightToeBase') : null };

  // V2 cloth is computed on the loaded GLB in rest pose, before it goes under the scaled/rotated holder:
  // SkinnedMesh.getVertexPosition already includes the holder transform, so after root.add it would be doubled.
  const cloth = setupCloth(model, { debug: opts.clothDebug === true });

  const root = new THREE.Group();
  root.position.set(opts.x, 0, 0);
  root.rotation.y = opts.facing === 1 ? Math.PI / 2 : -Math.PI / 2; // model faces +Z -> face +x or -x
  root.scale.setScalar(scale);
  root.add(model);
  scene.add(root);

  // A1: mani articolate sul personaggio (le vecchie mani del GLB vengono tolte), socket del manico nel palmo.
  const hands = await attachHands(model, { scale, tint: opts.tint });
  scene.add(hands.root);
  rig.setHands(hands.rest);

  // Real racket GLB only (no racket drawn by code): its origin is the grip point, +Y along the shaft.
  let racket: THREE.Group | null = null;
  for (const url of [opts.racketUrl ?? 'models/rackets/racket-sf-yanez.glb', '/models/rackets/racket-sf-yanez.glb']) {
    try {
      racket = await loadRacket(url, opts.racket);
      break;
    } catch {
      racket = null;
    }
  }
  if (!racket) throw new Error('racket model not found');
  hands.holdRacket(racket, 'continental');
  const racketObj: THREE.Group = racket;

  // Pose a bone by its world-space delta rotation D (posed world quat = D * rest world quat).
  const setBone = (name: string, dParent: THREE.Quaternion, parentRestQ: THREE.Quaternion, d: THREE.Quaternion): void => {
    const parentWorld = dParent.clone().multiply(parentRestQ);
    bones[name].quaternion.copy(parentWorld.invert().multiply(d.clone().multiply(restQ[name])));
  };

  // Cross-fade helper: save local bone transforms and the racket, then blend toward the new pose.
  const rigBones = RIG_BONES.map((n) => model.getObjectByName(n)).filter((o): o is THREE.Object3D => !!o);
  // Shown leg joints captured live and played back in the replay (canonical joint points -> bone directions).
  const legJointObjs = ['LeftUpLeg', 'LeftLeg', 'LeftFoot', 'LeftToeBase', 'RightUpLeg', 'RightLeg', 'RightFoot', 'RightToeBase'].map((n) => bones[n] ?? null);
  const legV1 = new THREE.Vector3();
  const legV2 = new THREE.Vector3();
  const legV3 = new THREE.Vector3();
  const legV4 = new THREE.Vector3();
  const legV5 = new THREE.Vector3();
  const legV6 = new THREE.Vector3();
  const legQ1 = new THREE.Quaternion();
  const legQ2 = new THREE.Quaternion();
  const legQ3 = new THREE.Quaternion();
  const legQ4 = new THREE.Quaternion();
  const hipsRestInv = restQ.Hips.clone().invert();
  const saved = new Map<THREE.Object3D, { q: THREE.Quaternion; p: THREE.Vector3 }>();
  const oldRacketP = new THREE.Vector3();
  const oldRacketQ = new THREE.Quaternion();
  const capture = (): void => {
    for (const b of rigBones) saved.set(b, { q: b.quaternion.clone(), p: b.position.clone() });
    oldRacketP.copy(racketObj.position);
    oldRacketQ.copy(racketObj.quaternion);
  };
  // Target of the bone before the blend: slerpQuaternions(qa, qb, t) does this.copy(qa).slerp(qb, t), so the target
  // must be a copy when this is the target too (blending s.q toward b.quaternion in place kept the saved rotation).
  const blendFrom = (u: number): void => {
    const target = new THREE.Quaternion();
    const targetP = new THREE.Vector3();
    for (const b of rigBones) {
      const s = saved.get(b);
      if (!s) continue;
      target.copy(b.quaternion);
      b.quaternion.copy(s.q).slerp(target, u);
      targetP.copy(b.position); // the target must be a copy: lerpVectors(s.p, b.position, u) left the position on s.p
      b.position.lerpVectors(s.p, targetP, u);
    }
    racketObj.position.lerpVectors(oldRacketP, racketObj.position, u);
    target.copy(racketObj.quaternion);
    racketObj.quaternion.copy(oldRacketQ).slerp(target, u);
  };

  // Aim canonical character metres -> model space (unità modello).
  const toSpace = (p: [number, number, number]): [number, number, number] => {
    const t = toM(new THREE.Vector3(p[0], p[1], p[2])).multiplyScalar(1 / scale);
    return [t.x, t.y, t.z];
  };
  const modelAim = (aim?: AimTarget): AimTarget | undefined => {
    if (!aim) return undefined;
    // Spread: twoHandW (M5) and hold / holdW (M5 fix: ball in the left hand) must reach the aimer too.
    return { ...aim, target: aim.target ? toSpace(aim.target) : null, hold: aim.hold ? toSpace(aim.hold) : null };
  };
  function setFrame(frame: Frame, grip: GripName = 'continental', aim?: AimTarget, ankleRest?: number): void {
    rig.apply(frame, { travel: false, aim: modelAim(aim), ankleRest });
    hands.setGrip(grip);
    hands.setPose('R', 'grip');
    hands.setPose('L', aim?.twoHand ? 'grip' : 'open');
  }
  function applyFrame(frame: Frame, blend = 1, opts: FrameOptions = {}): void {
    if (blend < 1) capture();
    setFrame(frame, opts.grip, opts.aim, opts.ankleRest);
    if (blend < 1) blendFrom(blend);
  }

  function setPose(pose: Pose, grip: GripName = 'continental'): void {
      for (let i = 0; i < restObjs.length; i++) restObjs[i]!.quaternion.copy(restLocal[i]!);
      const { torsoLean: L, torsoTwist: T, torsoRoll: R, headPitch: HP, headYaw: HY } = pose;
      const drop = new THREE.Vector3(0, pose.rootY, 0);
      bones.Hips.position.copy(hipsRestLocal).add(drop.clone().applyQuaternion(armatureRestQ.clone().invert()).divideScalar(armatureScale));

      // The whole torso turns at the hips, exactly like the rigid torso the pose math assumes,
      // so the shoulders land where the arm IK expects them. Spine bones keep their rest pose.
      const dHips = qm(L, T, R);
      const dSp = dHips;
      const dNeck = dSp.clone().multiply(qm(0, HY * 0.4, 0, HP * 0.4));
      const dHead = dNeck.clone().multiply(qm(0, HY * 0.6, 0, HP * 0.6));
      setBone('Hips', IDENTITY, armatureRestQ, dHips);
      // Il quat di riposo del padre VERO di neck (in Grab3D è Spine, in MPFB Spine02; entrambi rimessi a riposo).
      const neckParent = bones.neck.parent as THREE.Object3D;
      setBone('neck', dSp, restQ[neckParent.name] ?? armatureRestQ, dNeck);
      setBone('Head', dNeck, restQ.neck, dHead);

      // Arms: the canonical chain (the one the pose IK solved for) fixes where the racket goes.
      // The mesh shoulder and elbow are steered toward that chain, so the hand holds the grip and
      // the racket head lands exactly on the pose's sweet spot.
      const torsoQ = qc(L, T, R);
      const solveArm = (p: 'Left' | 'Right', a: ArmPose, side: 1 | -1): { wrist: THREE.Vector3; dir: THREE.Vector3 } => {
        const u1 = toM(new THREE.Vector3(dirArm(a.yaw, a.tilt).x, dirArm(a.yaw, a.tilt).y, dirArm(a.yaw, a.tilt).z).applyQuaternion(torsoQ));
        const u2 = toM(new THREE.Vector3(dirArm(a.yaw, a.tilt + a.elbow).x, dirArm(a.yaw, a.tilt + a.elbow).y, dirArm(a.yaw, a.tilt + a.elbow).z).applyQuaternion(torsoQ));
        // Canonical poses live in the 1.80 m reference space; model-local units are 1 / scale of that.
        const canonShoulder = toM(new THREE.Vector3(0, BODY.shoulderUp, side * BODY.shoulderZ).applyQuaternion(torsoQ).add(new THREE.Vector3(0, BODY.hipY + pose.rootY, 0))).divideScalar(scale);
        const canonElbow = canonShoulder.clone().addScaledVector(u1, ARM.upper / scale);
        const canonWrist = canonElbow.clone().addScaledVector(u2, ARM.lower / scale);

        const realShoulder = restPos.Hips.clone().add(drop).add(restPos[`${p}Arm`].clone().sub(restPos.Hips).applyQuaternion(dSp));
        // Roll the elbow around the shoulder-wrist axis toward the swinging side: open, readable arms.
        const axis = canonWrist.clone().sub(realShoulder).normalize();
        const raw = canonElbow.clone().sub(realShoulder);
        const optA = raw.clone().applyQuaternion(new THREE.Quaternion().setFromAxisAngle(axis, 0.55));
        const optB = raw.clone().applyQuaternion(new THREE.Quaternion().setFromAxisAngle(axis, -0.55));
        const pushed = side > 0 ? (optA.x < optB.x ? optA : optB) : optA.x > optB.x ? optA : optB; // model right is -x
        const toElbow = pushed.normalize();
        const dArm = new THREE.Quaternion().setFromUnitVectors(arms[p].upper.dir.clone().applyQuaternion(dSp), toElbow).multiply(dSp);
        setBone(`${p}Arm`, dSp, restQ[`${p}Shoulder`], dArm); // the clavicle is untouched, so its delta is dSp
        const realElbow = realShoulder.addScaledVector(toElbow, arms[p].upper.len);
        const toWrist = canonWrist.clone().sub(realElbow).normalize();
        const dFore = new THREE.Quaternion().setFromUnitVectors(arms[p].lower.dir.clone().applyQuaternion(dArm), toWrist).multiply(dArm);
        setBone(`${p}ForeArm`, dArm, restQ[`${p}Arm`], dFore);
        // Right hand: the handle axis, carried by the forearm, is swung onto the pose's racket direction, so the
        // shaft follows the arm (the raw rest axis only works if it already lies along the forearm, as in Grab3D).
        const axis0 = hands.rest.axisR.clone().applyQuaternion(dFore);
        const dHand = p === 'Right' ? new THREE.Quaternion().setFromUnitVectors(axis0, u2).multiply(dFore) : dFore;
        setBone(`${p}Hand`, dFore, restQ[`${p}ForeArm`], dHand);
        return { wrist: canonWrist, dir: u2 };
      };
      solveArm('Right', pose.armR, 1);
      solveArm('Left', pose.armL, -1);
      // Racket is held in the palm socket (hands.ts): only the grip (bevel) changes with the stroke.
      hands.setGrip(grip);
      hands.setPose('R', 'grip');
      hands.setPose('L', 'open');

      // Legs: thigh and shin follow the pose angles; the sole stays flat.
      const solveLeg = (p: 'Left' | 'Right', l: LegPose): void => {
        const u1 = toM(dirLeg(l.hip, l.roll)).applyQuaternion(dHips);
        const u2 = toM(dirLeg(l.hip - l.knee, l.roll)).applyQuaternion(dHips);
        const dUp = new THREE.Quaternion().setFromUnitVectors(legs[p].upper.dir.clone().applyQuaternion(dHips), u1).multiply(dHips);
        setBone(`${p}UpLeg`, dHips, restQ.Hips, dUp);
        const dLeg = new THREE.Quaternion().setFromUnitVectors(legs[p].lower.dir.clone().applyQuaternion(dUp), u2).multiply(dUp);
        setBone(`${p}Leg`, dUp, restQ[`${p}UpLeg`], dLeg);
        setBone(`${p}Foot`, dLeg, restQ[`${p}Leg`], IDENTITY);
      };
      solveLeg('Left', pose.legL);
      solveLeg('Right', pose.legR);
  }

  function apply(pose: Pose, blend = 1, grip?: GripName): void {
    if (blend < 1) capture();
    setPose(pose, grip);
    if (blend < 1) blendFrom(blend);
  }

  return {
    root,
    hands,
    cloth,
    triangles,
    applyFrame,
    apply,
    captureLegs() {
      root.updateMatrixWorld(true);
      const j: [number, number, number][] = [];
      for (let i = 0; i < 8; i++) {
        (legJointObjs[i] ?? legJointObjs[i - 1]!).getWorldPosition(legV1);
        j.push([legV1.x, legV1.y, legV1.z]);
      }
      return {
        ry: root.rotation.y,
        hq: [bones.Hips.quaternion.x, bones.Hips.quaternion.y, bones.Hips.quaternion.z, bones.Hips.quaternion.w],
        hp: [bones.Hips.position.x, bones.Hips.position.y, bones.Hips.position.z],
        j,
      };
    },
    applyLegs(a, b, u) {
      let dyaw = b.ry - a.ry;
      if (dyaw > Math.PI) dyaw -= 2 * Math.PI;
      else if (dyaw < -Math.PI) dyaw += 2 * Math.PI;
      root.rotation.y = a.ry + dyaw * u;
      legQ1.set(b.hq[0], b.hq[1], b.hq[2], b.hq[3]);
      bones.Hips.quaternion.set(a.hq[0], a.hq[1], a.hq[2], a.hq[3]);
      if (u > 0) bones.Hips.quaternion.slerp(legQ1, Math.min(1, u));
      bones.Hips.position.set(
        a.hp[0] + (b.hp[0] - a.hp[0]) * u, a.hp[1] + (b.hp[1] - a.hp[1]) * u, a.hp[2] + (b.hp[2] - a.hp[2]) * u,
      );
      // Hips model-space delta (same convention as setPose/setBone), then leg bones aimed at the world joint points
      // (interpolated in world space and turned into the body frame with the current root orientation).
      const dHips = legQ2.copy(armatureRestQ).multiply(bones.Hips.quaternion).multiply(hipsRestInv);
      const sf = Math.sin(root.rotation.y), cf = Math.cos(root.rotation.y);
      root.updateMatrixWorld(true);
      const pt = (i: number): [number, number, number] => {
        const p = a.j[i]!, q = b.j[i]!;
        return [p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u, p[2] + (q[2] - p[2]) * u];
      };
      const toModel = (out: THREE.Vector3, wx: number, wy: number, wz: number): THREE.Vector3 => {
        const f = wx * sf + wz * cf, r = -wx * cf + wz * sf; // world delta -> body frame -> model units (toM / scale)
        return out.set(-r / scale, wy / scale, f / scale);
      };
      const dirModel = (from: number[], to: number[]): THREE.Vector3 => {
        toModel(legV1, to[0] - from[0], to[1] - from[1], to[2] - from[2]);
        const l = legV1.length();
        if (l > 1e-6) legV1.multiplyScalar(1 / l);
        return legV1;
      };
      for (const p of ['Left', 'Right'] as const) {
        const i = p === 'Left' ? 0 : 4;
        const knee = pt(i + 1), ankle = pt(i + 2), toe = pt(i + 3);
        // Two-bone IK on the interpolated live ankle target (the knee pole comes from the live knee point):
        // the ankle follows the live path exactly and the leg keeps its real bone lengths.
        legJointObjs[i]!.getWorldPosition(legV3); // current rig hip joint (world)
        toModel(legV6, ankle[0] - legV3.x, ankle[1] - legV3.y, ankle[2] - legV3.z); // hip -> ankle target
        const dRaw = legV6.length();
        if (dRaw > 1e-6) legV6.multiplyScalar(1 / dRaw); else legV6.set(0, -1, 0);
        legV4.copy(legV6); // u
        const L1 = legs[p].upper.len, L2 = legs[p].lower.len;
        const d = Math.min(L1 + L2 - 0.002, Math.max(Math.abs(L1 - L2) + 0.002, dRaw));
        toModel(legV5, knee[0] - legV3.x, knee[1] - legV3.y, knee[2] - legV3.z); // pole toward the live knee
        legV5.addScaledVector(legV4, -legV5.dot(legV4));
        if (legV5.lengthSq() < 1e-8) legV5.set(0, 0, 1).addScaledVector(legV4, -legV4.z);
        legV5.normalize();
        const along = (L1 * L1 - L2 * L2 + d * d) / (2 * d);
        const bend = Math.sqrt(Math.max(0, L1 * L1 - along * along));
        legV6.copy(legV4).multiplyScalar(along).addScaledVector(legV5, bend); // knee relative to hip (|K| = L1)
        legV2.copy(legs[p].upper.dir).applyQuaternion(dHips);
        legV1.copy(legV6).normalize();
        legQ3.setFromUnitVectors(legV2, legV1).multiply(dHips); // dUp
        setBone(`${p}UpLeg`, dHips, restQ.Hips, legQ3);
        legV2.copy(legs[p].lower.dir).applyQuaternion(legQ3);
        legV1.copy(legV4).multiplyScalar(d).sub(legV6).normalize(); // shin direction
        legQ4.setFromUnitVectors(legV2, legV1).multiply(legQ3); // dLeg
        setBone(`${p}Leg`, legQ3, restQ[`${p}UpLeg`], legQ4);
        legV2.copy(toes[p] ? toes[p]!.dir : legs[p].lower.dir).applyQuaternion(legQ4);
        const fdir = dirModel(ankle, toe);
        if (fdir.lengthSq() > 0.5) legQ3.setFromUnitVectors(legV2, fdir).multiply(legQ4); // dFoot
        else legQ3.copy(legQ4);
        setBone(`${p}Foot`, legQ4, restQ[`${p}Leg`], legQ3);
        if (bones[`${p}ToeBase`]) setBone(`${p}ToeBase`, legQ3, restQ[`${p}Foot`], legQ3);
      }
    },
    applyMix(pose, frame, u, opts = {}, blend = 1) {
      // blend < 1: the whole mix fades in from the previous on-screen skeleton (back from a mocap frame).
      let outer: Map<THREE.Object3D, { q: THREE.Quaternion; p: THREE.Vector3 }> | null = null;
      let oP: THREE.Vector3 | null = null;
      let oQ: THREE.Quaternion | null = null;
      if (blend < 1) {
        capture();
        outer = new Map();
        for (const [k, v] of saved) outer.set(k, { q: v.q.clone(), p: v.p.clone() });
        oP = oldRacketP.clone();
        oQ = oldRacketQ.clone();
      }
      if (u <= 0) setPose(pose, opts.grip);
      else if (u >= 1) setFrame(frame, opts.grip, opts.aim, opts.ankleRest);
      else {
        capture(); // previous on-screen skeleton
        setPose(pose, opts.grip); // procedural target
        capture(); // cross-fade from the procedural pose toward the mocap frame
        setFrame(frame, opts.grip, opts.aim, opts.ankleRest);
        blendFrom(u);
      }
      if (outer && oP && oQ) {
        saved.clear();
        for (const [k, v] of outer) saved.set(k, v);
        oldRacketP.copy(oP);
        oldRacketQ.copy(oQ);
        blendFrom(blend);
      }
    },
  };
}
