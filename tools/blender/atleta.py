# G8 — atleta vero fatto in Blender con MPFB (Fasi 0-2 del piano docs/PIANO-G8.md).
# Uso:  blender -b -P tools/blender/atleta.py -- [--no-render] [--no-export] [--only m|f]
# Costruisce uomo (1,85 m) e donna (1,75 m) atletici in posa T (riposo identico per mesh e scheletro),
# con scheletro MPFB game_engine rinominato coi nomi fissi del gioco (docs/SCHELETRO.md), vestiti,
# capelli, occhi; salva art/atleta.blend, esporta i GLB in public/models/characters/g8/ e i provini
# in docs/g8/blender/. Tutto quello che si vede viene da qui: il gioco non tocca mai la mesh.
import bpy
import json
import os
import sys
import math
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, "..", ".."))
sys.path.insert(0, HERE)
import g8_mpfb as mp  # noqa: E402
import g8_forme as forme  # noqa: E402
import g8_vestiti as vestiti  # noqa: E402
import g8_glb as glb  # noqa: E402

ART = os.path.join(ROOT, "art")
OUT = os.path.join(ROOT, "public", "models", "characters", "g8")
SHOTS = os.path.join(ROOT, "docs", "g8", "blender")

ARGS = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
ONLY = ARGS[ARGS.index("--only") + 1] if "--only" in ARGS else None
DO_RENDER = "--no-render" not in ARGS
DO_EXPORT = "--no-export" not in ARGS

# Aspetto: colori come parametri (C3). Modificabili senza toccare la geometria.
ASETTO = {
    "uomo": {
        "altezza": 1.85, "genere": 1.0, "muscolo": 0.82, "peso": 0.46, "proporzioni": 0.72, "eta": 0.52,
        "skin": "young_caucasian_male", "hair": "short02", "viso": {},
        "maglia": ("Polo", "namuhekam_male_polo_shirt", (0.93, 0.94, 0.96)),       # bianco
        "pantaloncini": ("Shorts", "cortu_cargo_pants", (0.10, 0.16, 0.30)),      # blu notte
        "taglio": 0.50, "scarpe": ("Shoes", "shoes05", None),
        "colori": {"pelle": None, "capelli": None},
    },
    "donna": {
        "altezza": 1.75, "genere": 0.0, "muscolo": 0.72, "peso": 0.42, "proporzioni": 0.65, "eta": 0.52,
        "skin": "young_caucasian_female", "hair": "ponytail01", "viso": {},
        "maglia": ("Tee", "joepal_crude_t-shirt_female", (0.93, 0.94, 0.96)),
        "pantaloncini": ("Shorts", "cortu_cargo_pants", (0.10, 0.16, 0.30)),
        "taglio": 0.62, "scarpe": ("Shoes", "shoes06", None),
        "colori": {"pelle": None, "capelli": None},
    },
}


# I valori vengono da art/aspetto.json (C3): altezza, muscolo, peso, proporzioni, pelle, capelli, kit e colori.
# I numeri qui sopra sono solo i valori di partenza se il file manca o un campo è vuoto.
def _carica_aspetto():
    path = os.path.join(ART, "aspetto.json")
    if not os.path.exists(path):
        return
    with open(path, encoding="utf-8") as f:
        dati = json.load(f).get("personaggi", {})
    for k, a in dati.items():
        if k not in ASETTO:
            continue
        d = ASETTO[k]
        for campo, chiave in (("altezza", "altezza"), ("muscolo", "muscolo"), ("peso", "peso"),
                              ("proporzioni", "proporzioni"), ("eta", "eta"), ("skin", "pelle"), ("hair", "capelli")):
            if a.get(chiave) is not None:
                d[campo] = a[chiave]
        d["genere"] = 1.0 if a.get("genere") == "uomo" else 0.0
        for campo, chiave in (("maglia", "maglia"), ("pantaloncini", "pantaloncini"), ("scarpe", "scarpe")):
            capo = a.get(chiave) or {}
            etichetta, tipo, colore = d[campo]
            if capo.get("tipo"):
                tipo = capo["tipo"]
            if capo.get("colore"):
                colore = tuple(capo["colore"])
            d[campo] = (etichetta, tipo, colore)
        if (a.get("pantaloncini") or {}).get("taglio") is not None:
            d["taglio"] = a["pantaloncini"]["taglio"]
        d["colori"] = {"pelle": a.get("colore_pelle"), "capelli": a.get("colore_capelli")}


_carica_aspetto()

# Prove rapide (sviluppo): G8_HAIR_UOMO / G8_HAIR_DONNA cambiano acconciatura senza toccare il file.
if os.environ.get("G8_HAIR_UOMO"):
    ASETTO["uomo"]["hair"] = os.environ["G8_HAIR_UOMO"]
if os.environ.get("G8_HAIR_DONNA"):
    ASETTO["donna"]["hair"] = os.environ["G8_HAIR_DONNA"]


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    # In background con factory settings l'estensione MPFB può non essere caricata: la riaccendiamo.
    try:
        bpy.ops.preferences.addon_enable(module="bl_ext.user_default.mpfb")
    except Exception as e:  # noqa: BLE001
        print("MPFB enable:", e)


def look_at(cam, target):
    d = Vector(target) - cam.location
    cam.rotation_euler = d.to_track_quat("-Z", "Y").to_euler()


def build_character(key, aspet=None, tag=None):
    """Costruisce un personaggio. tag=None: l'atleta base (collezione <key>, oggetti <Nome>_<key>);
    tag='peso' ecc.: una variante per le shape key (collezione e suffisso col tag)."""
    aspet = aspet or ASETTO[key]
    col = bpy.data.collections.new(tag or key)
    bpy.context.scene.collection.children.link(col)
    base = mp.create_body(aspet, col)
    mp.rename_rig_to_game(base)
    mp.add_twist_bones(base)
    mp.set_skin(base, aspet["skin"], aspet["colori"]["pelle"])
    mp.add_eyes_brows(base, col)
    # Texture dei capelli con alfa indurito (solo per l'atleta base: le varianti usano quella originale).
    tex = os.path.join(ART, "textures", f"{key}-capelli.png") if tag is None else None
    rampa = mp.HAIR_ALPHA.get(aspet["hair"], (0.08, 0.34))
    mp.add_hair(base, aspet["hair"], col, aspet["colori"]["capelli"], tex_path=tex, alpha_ramp=rampa)
    vestiti.add_clothes(base, aspet, col)
    mp.finish_character(base, aspet)
    # Nomi unici per personaggio: Corpo_uomo, Polo_uomo, ... (parti intercambiabili, C3).
    suffisso = tag or key
    for ob in list(col.objects):
        if ob.name.endswith(".001"):
            ob.name = ob.name[:-4]
    for ob in list(col.objects):
        ob.name = f"{ob.name}_{suffisso}"
        if ob.type == "MESH" and ob.data:
            ob.data.name = ob.name
        if ob.type == "ARMATURE" and ob.data:
            ob.data.name = ob.name
    return base


# Varianti MPFB per le shape key C3: valore 1 = piu' peso, piu' muscolo, viso piu' giovane.
VARIANTI = {
    "peso": lambda a: {"peso": min(1.0, a["peso"] + 0.22)},
    "muscolo": lambda a: {"muscolo": 1.0},
    "viso": lambda a: {"eta": 0.32},
}


def build_varianti(key):
    """Costruisce le varianti MPFB (stessi vertici, stessa numerazione) e torna {forma: {parte: coordinate}}."""
    base_aspet = ASETTO[key]
    out = {}
    for forma, cambia in VARIANTI.items():
        aspet = dict(base_aspet)
        aspet.update(cambia(base_aspet))
        print("=== VARIANTE", key, forma, {k: round(aspet[k], 3) for k in cambia(base_aspet)})
        build_character(key, aspet=aspet, tag=forma)
        col = bpy.data.collections[forma]
        coords = {}
        for ob in list(col.objects):
            if ob.type == "MESH":
                # Il corpo ha le forme MPFB già cotte (vedi create_body): coordinate dirette, senza modificatori.
                coords[ob.name.split("_")[0]] = forme.coords_world(ob) if ob.name.startswith("Corpo") else forme.coords_variante(ob)
        out[forma] = coords
        # Via la variante: resta solo il personaggio base.
        for ob in list(col.objects):
            data = ob.data if ob.type in ("MESH", "ARMATURE") else None
            bpy.data.objects.remove(ob, do_unlink=True)
            if data is not None:
                if isinstance(data, bpy.types.Mesh):
                    bpy.data.meshes.remove(data)
                elif isinstance(data, bpy.types.Armature):
                    bpy.data.armatures.remove(data)
        bpy.data.collections.remove(col)
    return out


def setup_render_scene():
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    sc.cycles.device = "CPU"
    sc.cycles.samples = 24
    sc.cycles.use_denoising = True
    sc.render.film_transparent = False
    sc.view_settings.view_transform = "AgX"
    sc.view_settings.look = "AgX - Medium High Contrast"
    # Mondo neutro da studio fotografico.
    world = bpy.data.worlds.new("Studio")
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    bg.inputs[0].default_value = (0.28, 0.30, 0.33, 1.0)
    bg.inputs[1].default_value = 0.55
    sc.world = world
    sc.view_settings.exposure = -0.25
    # Pavimento grigio (solo per i provini, non fa parte del personaggio).
    bpy.ops.mesh.primitive_plane_add(size=40, location=(0, 0, 0))
    floor = bpy.context.object
    floor.name = "Provini_pavimento"
    m = bpy.data.materials.new("Provini_pavimento")
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (0.30, 0.31, 0.33, 1)
    b.inputs["Roughness"].default_value = 0.85
    floor.data.materials.append(m)
    coll = bpy.data.collections.new("Provini_luci")
    sc.collection.children.link(coll)
    # Luce chiave (sole morbido), riempimento e controluce.
    def light(name, kind, loc, energy, size, color=(1, 1, 1), target=(0, 0, 1.0)):
        ld = bpy.data.lights.new(name, kind)
        ld.energy = energy
        ld.color = color
        if kind == "AREA":
            ld.size = size
        else:
            ld.angle = math.radians(size)
        ob = bpy.data.objects.new(name, ld)
        ob.location = loc
        coll.objects.link(ob)
        look_at(ob, target)
        return ob
    light("Chiave", "AREA", (-2.6, -3.4, 3.4), 330, 2.2, (1.0, 0.97, 0.92))
    light("Riempimento", "AREA", (3.2, -2.4, 2.2), 95, 3.0, (0.88, 0.92, 1.0))
    light("Controluce", "AREA", (1.0, 3.4, 3.2), 170, 2.0, (1.0, 0.98, 0.95))
    cd = bpy.data.cameras.new("Provini_camera")
    cam = bpy.data.objects.new("Provini_camera", cd)
    coll.objects.link(cam)
    sc.camera = cam
    return cam


def render_views(key, base, cam):
    os.makedirs(SHOTS, exist_ok=True)
    # Altezza esatta del personaggio (in create_body la mesh è scalata a questa misura). Non si misura la mesh qui:
    # dopo il primo personaggio la collezione nascosta non viene valutata e height_of darebbe un valore sbagliato.
    top = ASETTO[key]["altezza"]
    face = top * 0.93  # altezza degli occhi (proporzione umana: ~7,5 teste)
    print("VISTE", key, "altezza", round(top, 3), "viso", round(face, 3))
    D = 5.0 * top / 1.85
    views = {
        "fronte": ((0.0, -D, 0.52 * top), (0.0, 0.0, 0.50 * top), 70, 800, 1000),
        "lato": ((D, 0.0, 0.52 * top), (0.0, 0.0, 0.50 * top), 70, 800, 1000),
        "dietro": ((0.0, D, 0.52 * top), (0.0, 0.0, 0.50 * top), 70, 800, 1000),
        "trequarti": ((0.62 * D, -0.78 * D, 0.58 * top), (0.0, 0.0, 0.50 * top), 70, 800, 1000),
        "viso": ((0.16, -1.02, face + 0.01), (0.0, 0.0, face), 85, 900, 900),
    }
    sc = bpy.context.scene
    # Mostra solo la collezione del personaggio.
    for c in bpy.data.collections:
        if c.name in ("uomo", "donna"):
            c.hide_render = c.name != key
            c.hide_viewport = c.name != key
    for name, (pos, tgt, lens, w, h) in views.items():
        cam.data.lens = lens
        cam.location = pos
        look_at(cam, tgt)
        sc.render.resolution_x = w
        sc.render.resolution_y = h
        sc.render.filepath = os.path.join(SHOTS, f"{key}-{name}.png")
        bpy.ops.render.render(write_still=True)
        print("RENDER", sc.render.filepath)


def main():
    clear_scene()
    os.makedirs(ART, exist_ok=True)
    os.makedirs(OUT, exist_ok=True)
    keys = [k for k in ("uomo", "donna") if ONLY is None or k[0] == ONLY or (ONLY == "m" and k == "uomo") or (ONLY == "f" and k == "donna")]
    built = {}
    for k in keys:
        print("=== COSTRUISCO", k)
        built[k] = build_character(k)
        print("=== VARIANTI PER LE FORME", k)
        varianti = build_varianti(k)
        col = bpy.data.collections[k]
        objs = {o.name.split("_")[0]: o for o in col.objects if o.type == "MESH"}
        forme.applica_forme(objs, varianti)
    if DO_EXPORT:
        glb.set_labels({k: (ASETTO[k]["maglia"][0], ASETTO[k]["pantaloncini"][0], ASETTO[k]["scarpe"][0]) for k in ("uomo", "donna")})
        # Ciglia e sopracciglia: ritaglio netto (MASK) per l'uomo, morbide (BLEND) per la donna; i capelli sono
        # sempre BLEND con la texture ad alfa indurito.
        glb.set_card_modes({k: ("MASK" if ASETTO[k]["hair"].startswith("short") else "BLEND") for k in ("uomo", "donna")})
        glb.export_glbs(built, OUT, ART)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(ART, "atleta.blend"))
    print("SALVATO", os.path.join(ART, "atleta.blend"))
    if DO_RENDER:
        for k, base in built.items():
            cam = setup_render_scene() if k == keys[0] else bpy.context.scene.camera
            render_views(k, base, cam)
    # LOD (media, bassa) in fondo: riducono le texture in memoria, quindi dopo il salvataggio del blend e i provini.
    if DO_EXPORT and ONLY is None:
        forme.export_lods(built, OUT)


if __name__ == "__main__":
    main()
