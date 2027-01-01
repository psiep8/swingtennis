# G8 — funzioni MPFB/Blender per costruire l'atleta (usato da tools/blender/atleta.py).
# Richiede Blender 4.2+ con l'estensione MPFB 2.x e il pacchetto CC0 "MakeHuman system assets".
import bpy
import bmesh
import os
import json
import struct
import shutil
import subprocess
import numpy as np

from bl_ext.user_default.mpfb.services.humanservice import HumanService
from bl_ext.user_default.mpfb.services.targetservice import TargetService
from bl_ext.user_default.mpfb.services.assetservice import AssetService
from bl_ext.user_default.mpfb.services.materialservice import MaterialService

# Nomi fissi del gioco (docs/SCHELETRO.md): MPFB game_engine -> nomi usati da human.ts / retarget.ts.
BONE_MAP = {
    "pelvis": "Hips", "spine_01": "Spine", "spine_02": "Spine01", "spine_03": "Spine02",
    "neck_01": "neck", "head": "Head",
    "clavicle_l": "LeftShoulder", "upperarm_l": "LeftArm", "lowerarm_l": "LeftForeArm", "hand_l": "LeftHand",
    "clavicle_r": "RightShoulder", "upperarm_r": "RightArm", "lowerarm_r": "RightForeArm", "hand_r": "RightHand",
    "thigh_l": "LeftUpLeg", "calf_l": "LeftLeg", "foot_l": "LeftFoot", "ball_l": "LeftToeBase",
    "thigh_r": "RightUpLeg", "calf_r": "RightLeg", "foot_r": "RightFoot", "ball_r": "RightToeBase",
}
for _side, _S in (("l", "Left"), ("r", "Right")):
    for _f, _F in (("thumb", "Thumb"), ("index", "Index"), ("middle", "Middle"), ("ring", "Ring"), ("pinky", "Pinky")):
        for _j in (1, 2, 3):
            BONE_MAP[f"{_f}_0{_j}_{_side}"] = f"{_S}Hand{_F}{_j}"

# Ossa di torsione (C3 / Fase 1): figlie dell'osso principale, stesso asse, pesi ripartiti in Blender.
TWISTS = [
    ("LeftArm", "LeftArmTwist1"), ("RightArm", "RightArmTwist1"),
    ("LeftForeArm", "LeftForeArmTwist1"), ("RightForeArm", "RightForeArmTwist1"),
    ("LeftUpLeg", "LeftUpLegTwist1"), ("RightUpLeg", "RightUpLegTwist1"),
]


def _first(paths, name):
    for p in paths:
        if name in str(p).replace("\\", "/").split("/"):
            return str(p)
    raise FileNotFoundError(name)


def mhclo(kind, name):
    return _first(AssetService.list_mhclo_assets(kind), name)


def mhmat(kind, name):
    return _first(AssetService.list_mhmat_assets(kind), name)


def _move_to_collection(ob, col):
    for c in list(ob.users_collection):
        c.objects.unlink(ob)
    col.objects.link(ob)


def _height(ob):
    dg = bpy.context.evaluated_depsgraph_get()
    ev = ob.evaluated_get(dg)
    me = ev.to_mesh()
    zs = [(ob.matrix_world @ v.co).z for v in me.vertices]
    ev.to_mesh_clear()
    return max(zs), min(zs)


def create_body(aspet, col):
    """Corpo MPFB adulto atletico in posa T, scalato esattamente all'altezza richiesta."""
    macro = TargetService.get_default_macro_info_dict()
    macro.update(gender=aspet["genere"], age=aspet.get("eta", 0.52), muscle=aspet["muscolo"], weight=aspet["peso"],
                 proportions=aspet["proporzioni"], height=0.72, cupsize=0.32, firmness=0.6)
    macro["race"] = {"asian": 0.0, "caucasian": 1.0, "african": 0.0}
    # detailed_helpers=True è obbligatorio: crea i cubetti dei giunti con i nomi che MPFB usa per adattare lo scheletro
    # al corpo (joint-pelvis, joint-head, joint-l-shoulder, ...). Con detailed_helpers=False c'è solo un gruppo
    # "JointCubes" e lo scheletro ripiega sulle posizioni di default del rig (ossa schiacciate vicino all'origine).
    base = HumanService.create_human(mask_helpers=True, detailed_helpers=True, extra_vertex_groups=True,
                                     feet_on_ground=True, scale=0.1, macro_detail_dict=macro)
    base.name = "Corpo"
    base.data.name = "Corpo"
    # Altezza esatta: scala uniforme attorno ai piedi e trasformazione applicata alla mesh.
    cur, lo = _height(base)
    k = aspet["altezza"] / cur
    base.scale = (k, k, k)
    base.location = (0, 0, -lo * k)
    bpy.context.view_layer.objects.active = base
    base.select_set(True)
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    base.select_set(False)
    # MPFB tiene le forme (target) come shape key: le cuociamo subito nella mesh, così scheletro, pesi e vestiti
    # lavorano sulle coordinate vere del personaggio (1,85 m) e non sulla sagoma di base, più bassa e diversa.
    if base.data.shape_keys:
        bpy.context.view_layer.objects.active = base
        base.select_set(True)
        bpy.ops.object.shape_key_remove(all=True, apply_mix=True)
        base.select_set(False)
    _move_to_collection(base, col)
    rig = HumanService.add_builtin_rig(base, "game_engine", import_weights=True)
    rig.name = "Scheletro"
    rig.data.name = "Scheletro"
    _move_to_collection(rig, col)
    print("RIG riposo Hips z=", round(rig.data.bones["pelvis"].head_local.z, 3))
    print("CORPO", aspet["altezza"], "m ->", round(_height(base)[0], 4), "tri", _tris(base), "ossa", len(rig.data.bones))
    return base


def _tris(ob):
    me = ob.data
    return sum(max(1, len(p.vertices) - 2) for p in me.polygons)


def _rig_of(base):
    for c in base.children:
        if c.type == "ARMATURE":
            return c
    for m in base.modifiers:
        if m.type == "ARMATURE" and m.object:
            return m.object
    raise RuntimeError("scheletro non trovato")


def _skinned(rig):
    out = []
    for ob in bpy.data.objects:
        if ob.type != "MESH":
            continue
        if any(m.type == "ARMATURE" and m.object == rig for m in ob.modifiers):
            out.append(ob)
    return out


def rename_rig_to_game(base):
    """Rinomina le ossa MPFB game_engine coi nomi fissi del gioco e aggiorna i gruppi di vertici."""
    rig = _rig_of(base)
    bones = rig.data.bones
    for old, new in BONE_MAP.items():
        if old in bones:
            bones[old].name = new
    for ob in _skinned(rig):
        for vg in ob.vertex_groups:
            if vg.name in BONE_MAP:
                vg.name = BONE_MAP[vg.name]
    missing = [n for n in ("Hips", "Spine02", "neck", "Head", "LeftHandIndex1", "RightToeBase") if n not in bones]
    if missing:
        raise RuntimeError("ossa mancanti dopo la rinomina: " + str(missing))


def add_twist_bones(base):
    """Aggiunge le ossa di torsione (braccio, avambraccio, coscia) e ripartisce i pesi in Blender."""
    rig = _rig_of(base)
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode="EDIT")
    eb = rig.data.edit_bones
    lines = {}
    for src, dst in TWISTS:
        b = eb[src]
        t = eb.new(dst)
        t.head = b.head.lerp(b.tail, 0.22)
        t.tail = b.head.lerp(b.tail, 0.90)
        t.parent = b
        t.use_connect = False
        t.use_deform = True
        lines[dst] = (src, b.head.copy(), b.tail.copy())
    bpy.ops.object.mode_set(mode="OBJECT")
    for ob in _skinned(rig):
        me = ob.data
        for dst, (src, head, tail) in lines.items():
            vg_src = ob.vertex_groups.get(src)
            if vg_src is None:
                continue
            vg_new = ob.vertex_groups.get(dst) or ob.vertex_groups.new(name=dst)
            axis = tail - head
            alen2 = axis.length_squared or 1.0
            for v in me.vertices:
                w = 0.0
                for g in v.groups:
                    if g.group == vg_src.index:
                        w = g.weight
                        break
                if w <= 0.0:
                    continue
                t = max(0.0, min(1.0, (v.co - head).dot(axis) / alen2))
                s = max(0.0, min(1.0, (t - 0.15) / 0.7))
                wt = w * (s * s * (3 - 2 * s))
                if wt > 1e-4:
                    vg_new.add([v.index], wt, "REPLACE")
                    vg_src.add([v.index], w - wt, "REPLACE")
    print("TORSIONE", [n for _, n in TWISTS])


def set_skin(base, skin_name, tint=None):
    """Pelle fotografica MakeHuman (CC0) in materiale game engine (Principled + texture)."""
    path = mhmat("skins", skin_name)
    HumanService.set_character_skin(path, base, bodyproxy=None, skin_type="GAMEENGINE", material_instances=False)
    mat = MaterialService.get_material(base)
    if mat:
        mat.name = "Pelle"


def add_eyes_brows(base, col):
    rig = _rig_of(base)
    for kind, name, label in (("eyes", "low-poly", "Occhi"), ("eyebrows", "eyebrow001", "Sopracciglia"),
                              ("eyelashes", "eyelashes01", "Ciglia")):
        try:
            ob = HumanService.add_mhclo_asset(mhclo("eyes" if kind == "eyes" else kind, name), base,
                                              asset_type=kind, subdiv_levels=0, material_type="GAMEENGINE")
            ob.name = label
            _move_to_collection(ob, col)
            mat = MaterialService.get_material(ob)
            if mat:
                mat.name = label
            print("AGGIUNTO", label, _tris(ob))
        except Exception as e:  # noqa: BLE001
            print("ERRORE", label, e)


def _inflate(ob, dist):
    """Allarga la mesh di dist metri lungo le normali dei vertici (usata per i capelli: stanno fuori dalla pelle)."""
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    bm.normal_update()
    for v in bm.verts:
        v.co += v.normal * dist
    bm.to_mesh(ob.data)
    bm.free()
    ob.data.update()


def _set_alpha(mat, blend="HASHED"):
    try:
        mat.blend_method = blend
    except Exception:  # noqa: BLE001
        pass
    try:
        mat.surface_render_method = "DITHERED"
    except Exception:  # noqa: BLE001
        pass


# Rampa alfa dei capelli (basso, alto): l'alfa della texture diventa quasi tutto 0 o 1, con un bordo sottile
# (antialias). Toglie il velo attorno alla testa dovuto all'alfa basso su una fascia larga (con la soglia bassa
# l'attaccatura resta piena, senza i morsi che una soglia alta apriva nella frangia).
HAIR_ALPHA = {"short02": (0.08, 0.34), "ponytail01": (0.08, 0.30)}


def _fix_hair_texture(node_tree, nodes, out_path, lo, hi):
    """Riscrive in Blender la texture dei capelli: alfa indurito con rampa morbida (lo..hi) e colore dei capelli
    steso anche dove l'alfa è zero (niente alone scuro o chiaro quando il filtro della texture mescola i bordi)."""
    old = nodes[0].image
    w, h = old.size
    buf = np.empty(w * h * 4, dtype=np.float32)
    old.pixels.foreach_get(buf)
    px = buf.reshape(h, w, 4)
    al = px[..., 3].copy()
    rgb = px[..., :3].copy()
    pieno = al > 0.6
    colore = rgb[pieno].mean(axis=0) if pieno.any() else np.array([0.3, 0.24, 0.19], dtype=np.float32)
    # Dilatazione del colore pieno nelle zone trasparenti (32 passi bastano per il bordo).
    noto = pieno.copy()
    for _ in range(32):
        if noto.all():
            break
        acc = np.zeros_like(rgb)
        cnt = np.zeros((h, w), dtype=np.float32)
        for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            sf = np.roll(noto, (dy, dx), axis=(0, 1))
            acc += np.roll(rgb, (dy, dx), axis=(0, 1)) * sf[..., None]
            cnt += sf
        nuovi = (~noto) & (cnt > 0)
        if not nuovi.any():
            break
        rgb[nuovi] = acc[nuovi] / cnt[nuovi][:, None]
        noto |= nuovi
    rgb[~noto] = colore
    t = np.clip((al - lo) / max(1e-4, hi - lo), 0.0, 1.0)
    out = np.empty_like(px)
    out[..., :3] = rgb
    out[..., 3] = t * t * (3.0 - 2.0 * t)
    tmp = bpy.data.images.new("_tmp_capelli", w, h, alpha=True)
    tmp.colorspace_settings.name = old.colorspace_settings.name
    tmp.pixels.foreach_set(np.ascontiguousarray(out, dtype=np.float32).ravel())
    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    tmp.filepath_raw = out_path
    tmp.file_format = "PNG"
    tmp.save()
    bpy.data.images.remove(tmp)
    nuova = bpy.data.images.load(out_path, check_existing=False)
    nuova.name = os.path.splitext(os.path.basename(out_path))[0]
    for n in nodes:
        n.image = nuova
    print("TEXTURE capelli", out_path, w, h, "alfa", lo, hi)


def add_hair(base, hair_name, col, tint=None, tex_path=None, alpha_ramp=(0.40, 0.56)):
    ob = HumanService.add_mhclo_asset(mhclo("hair", hair_name), base, asset_type="hair", subdiv_levels=0,
                                      material_type="GAMEENGINE")
    ob.name = "Capelli"
    _move_to_collection(ob, col)
    mat = MaterialService.get_material(ob)
    if mat:
        mat.name = "Capelli"
        _set_alpha(mat, "BLEND")
        if tex_path and mat.use_nodes:
            nodes = [n for n in mat.node_tree.nodes if n.type == "TEX_IMAGE" and n.image and n.image.size[0] > 1]
            if nodes:
                _fix_hair_texture(mat.node_tree, nodes, tex_path, alpha_ramp[0], alpha_ramp[1])
    if tint is not None and mat and mat.use_nodes:
        for n in mat.node_tree.nodes:
            if n.type == "BSDF_PRINCIPLED":
                n.inputs["Base Color"].default_value = (*tint, 1.0)
    # Niente pelle tolta sotto i capelli: la pelle resta e l'attaccatura è la linea morbida dove il volume dei
    # capelli esce dalla testa. I capelli vengono solo allargati di 3 mm lungo le normali, così non finiscono
    # dentro la pelle (senza, la calotta spariva e si vedeva la testa pelata).
    _inflate(ob, 0.003)
    print("AGGIUNTO Capelli", _tris(ob))


def _tint_material(ob, name, rgb, roughness=0.82):
    """Materiale tecnico del capo: colore divisa come parametro, normal map del capo conservata."""
    mat = MaterialService.get_material(ob)
    if mat is None:
        return
    mat.name = name
    nt = mat.node_tree
    bsdf = next((n for n in nt.nodes if n.type == "BSDF_PRINCIPLED"), None)
    if bsdf is None:
        return
    bc = bsdf.inputs["Base Color"]
    for l in list(bc.links):
        nt.links.remove(l)
    bc.default_value = (*rgb, 1.0)
    r = bsdf.inputs["Roughness"]
    for l in list(r.links):
        nt.links.remove(l)
    r.default_value = roughness
    if "Metallic" in bsdf.inputs:
        bsdf.inputs["Metallic"].default_value = 0.0


def _add_orlo(ob, thickness=0.006, rim_only=False):
    """Orlo con spessore verso l'interno (Solidify prima dello scheletro). rim_only: solo la costa di chiusura del
    bordo (maglie), senza raddoppiare tutta la mesh."""
    mod = ob.modifiers.new("Orlo", "SOLIDIFY")
    mod.thickness = thickness
    mod.offset = -1.0
    if rim_only:
        mod.use_rim_only = True
    if [m for m in ob.modifiers if m.type == "ARMATURE"]:
        bpy.context.view_layer.objects.active = ob
        bpy.ops.object.modifier_move_to_index(modifier=mod.name, index=0)


def finish_character(base, aspet):
    """Nomi, proprieta' (parte, altezza) e materiali dei capi."""
    rig = _rig_of(base)
    # Le proprieta' personalizzate finiscono negli extra del GLB (il gioco le legge, non tocca la mesh).
    # La zona nascosta (nasconde) la dichiara gia' _garment per ogni capo.
    for ob in _skinned(rig):
        ob["parte"] = ob.name
    base["altezza"] = aspet["altezza"]
    # Materiali: solo capelli, ciglia e sopracciglia sono ritagli con alfa (MASK, netti, senza trasparenze che si
    # sovrappongono); pelle, occhi, vestiti e scarpe sono opachi. Senza questo, l'export li metteva tutti in BLEND
    # (semitrasparenti, senza scrittura di profondità) e in gioco si vedeva attraverso la pelle.
    for ob in _skinned(rig):
        for slot in ob.material_slots:
            mat = slot.material
            if not mat:
                continue
            cards = mat.name.startswith(("Capelli", "Ciglia", "Sopracciglia"))
            try:
                mat.surface_render_method = "DITHERED"
                mat.blend_method = "CLIP" if cards else "OPAQUE"
                if cards:
                    mat.alpha_threshold = 0.35
            except Exception:  # noqa: BLE001
                pass
    # Corpo più leggero: Decimate NON usato ora (misuriamo prima i triangoli reali).
    total = sum(_tris(o) for o in _skinned(rig))
    print("TOTALE", base.name, "tri", total, "mesh", [o.name for o in _skinned(rig)])


def _select_only(objs):
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]


def _pack(path):
    """Compressione Meshopt + quantizzazione con gltfpack (pacchetto npm del progetto), tenendo nomi, materiali ed extra."""
    root = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
    cli = os.path.join(root, "node_modules", "gltfpack", "cli.js")
    node = shutil.which("node")
    if not node or not os.path.exists(cli):
        print("ATTENZIONE: gltfpack non trovato, GLB non compresso", path)
        return
    raw = path + ".raw.glb"
    os.replace(path, raw)
    args = [node, cli, "-i", raw, "-o", path, "-cc", "-kn", "-km", "-ke", "-si", "1", "-se", "1"]
    for tentativo in range(3):
        # Ogni tanto gltfpack su Windows esce con un errore interno di libuv: si riprova.
        r = subprocess.run(args, capture_output=True, text=True)
        if r.returncode == 0 and os.path.exists(path):
            os.remove(raw)
            return
        print("ATTENZIONE gltfpack tentativo", tentativo + 1, "fallito", r.returncode)
        if os.path.exists(path):
            os.remove(path)
    print("ERRORE gltfpack", r.returncode, (r.stderr or r.stdout)[-300:])
    os.replace(raw, path)


CARD_MODES = {}


def set_card_modes(modes):
    CARD_MODES.update(modes)


def _riscrivi_json_glb(path, modifica):
    """Cambia il JSON di un GLB: modifica(js) lo sistema sul posto, poi il file viene riscritto (chunk a 4 byte)."""
    data = open(path, "rb").read()
    jl = struct.unpack_from("<I", data, 12)[0]
    js = json.loads(data[20:20 + jl].decode("utf-8"))
    modifica(js)
    raw = json.dumps(js, separators=(",", ":")).encode("utf-8")
    raw += b" " * ((4 - len(raw) % 4) % 4)
    rest = data[20 + jl:]
    out = b"glTF" + struct.pack("<II", 2, 20 + len(raw) + len(rest)) + struct.pack("<I", len(raw)) + b"JSON" + raw + rest
    open(path, "wb").write(out)


def _fix_alpha(path, card_mode="BLEND"):
    """Sistema i modi alfa nel GLB: MPFB collega l'alfa della texture a tutti i materiali e Blender li esporta tutti
    in BLEND (semitrasparenti, senza scrittura di profondità): in gioco si vedeva attraverso pelle e vestiti.
    Solo capelli, ciglia e sopracciglia hanno l'alfa; tutto il resto è opaco (OPAQUE).
    Capelli = sempre BLEND: la texture ha l'alfa già indurito in Blender (bordo morbido, niente velo); il velo grigio
    attorno alla testa si toglie in gioco con depthWrite (vedi GlbLook.depthWriteTransparent).
    Ciglia e sopracciglia = MASK per l'uomo (ritaglio netto), BLEND per la donna (carte morbide)."""
    def modifica(js):
        for mat in js.get("materials", []):
            nome = mat.get("name", "")
            if nome.startswith("Capelli"):
                mat["alphaMode"] = "BLEND"
                mat.pop("alphaCutoff", None)
            elif nome.startswith(("Ciglia", "Sopracciglia")):
                if card_mode == "MASK":
                    mat["alphaMode"] = "MASK"
                    mat["alphaCutoff"] = 0.35
                else:
                    mat["alphaMode"] = "BLEND"
                    mat.pop("alphaCutoff", None)
            else:
                mat.pop("alphaMode", None)
                mat.pop("alphaCutoff", None)
    _riscrivi_json_glb(path, modifica)


def _export(path, objs, card_mode="BLEND", morph=True):
    # export_apply=False: restano solo l'armatura (pelle) e le shape key; maschere e orli sono gia' stati
    # applicati in Blender (g8_forme.py), cosi' le forme glTF (morph target) vengono esportate davvero.
    _select_only(objs)
    bpy.ops.export_scene.gltf(
        filepath=path, export_format="GLB", use_selection=True, export_apply=False,
        export_animations=False, export_morph=morph, export_morph_normal=False, export_morph_tangent=False,
        export_skins=True, export_extras=True,
        export_yup=True, export_image_format="WEBP", export_texture_dir="", export_texcoords=True,
        export_normals=True, export_tangents=False, export_materials="EXPORT",
    )
    _fix_alpha(path, card_mode)
    if not os.environ.get("G8_RAW"):
        _pack(path)
    print("GLB", os.path.relpath(path), round(os.path.getsize(path) / 1024), "KB")


def export_glbs(built, out_dir, art_dir):
    os.makedirs(os.path.join(out_dir, "parti"), exist_ok=True)
    for key, base in built.items():
        rig = _rig_of(base)
        meshes = _skinned(rig)
        tag = "uomo" if key == "uomo" else "donna"
        card_mode = CARD_MODES.get(key, "BLEND")
        # Un GLB completo per il gioco (tutte le parti insieme, stesso scheletro, con le 4 shape key C3).
        _export(os.path.join(out_dir, f"atleta-{key}.glb"), [rig] + meshes, card_mode, morph=True)
        # Parti intercambiabili (C3): una per capo, stesso scheletro.
        groups = {
            "corpo": ["Corpo", "Occhi", "Sopracciglia", "Ciglia"],
            "capelli": ["Capelli"], "maglia": [ASETTO_LABEL[key][0]], "pantaloncini": [ASETTO_LABEL[key][1]],
            "scarpe": [ASETTO_LABEL[key][2]],
        }
        for part, names in groups.items():
            wanted = {f"{n}_{key}" for n in names}
            objs = [m for m in meshes if m.name.split(".")[0] in wanted]
            if not objs:
                print("PARTE VUOTA", tag, part)
                continue
            pdir = os.path.join(out_dir, "parti", tag)
            os.makedirs(pdir, exist_ok=True)
            _export(os.path.join(pdir, f"{part}.glb"), [rig] + objs, card_mode, morph=True)


ASETTO_LABEL = {}


def set_labels(labels):
    ASETTO_LABEL.update(labels)
