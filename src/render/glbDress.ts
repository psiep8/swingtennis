// Ombre e materiali PBR dei modelli GLB importati (giocatori, racchette): un solo punto di verità.
// Ogni mesh proietta e riceve ombra; i materiali standard mantengono le texture del file ma con
// envMapIntensity neutro (1.0) e una rugosità minima, così nessuna superficie legge come plastica.
// Nota three r188: senza envMap propria il peso della luce d'ambiente è scene.environmentIntensity.
import * as THREE from 'three';

export type GlbLook = {
  castShadow?: boolean;
  receiveShadow?: boolean;
  envMapIntensity?: number; // 1.0 = neutro
  roughnessMin?: number; // clamp della rugosità più bassa (evita l'effetto plastica)
  roughness?: number; // usata solo se il materiale non ha una mappa di rugosità
  // G8: materiali con alfa (capelli, ciglia) in BLEND. glTF non ha depthWrite: three lo spegne per i trasparenti e
  // sui capelli dell'atleta compariva un velo grigio attorno alla testa. Con depthWrite attivo il bordo alfa resta
  // morbido (la texture ha l'alfa già indurito in Blender) senza velo.
  depthWriteTransparent?: boolean;
};

export function dressGlb(root: THREE.Object3D, look: GlbLook = {}): void {
  const cast = look.castShadow ?? true;
  const receive = look.receiveShadow ?? true;
  const env = look.envMapIntensity ?? 1.0;
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.castShadow = cast;
    mesh.receiveShadow = receive;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const m of mats) {
      const std = m as THREE.MeshStandardMaterial | undefined;
      if (!std || std.isMeshStandardMaterial !== true) continue;
      std.envMapIntensity = env;
      if (look.depthWriteTransparent && std.transparent) std.depthWrite = true;
      if (std.roughnessMap) {
        if (look.roughnessMin !== undefined) std.roughness = Math.max(std.roughness, look.roughnessMin);
      } else if (look.roughness !== undefined) std.roughness = look.roughness;
      std.needsUpdate = true;
    }
  });
}
