# G8 — export dei GLB dell'atleta (usato da tools/blender/atleta.py e g8_forme.py).
# GLB completo per genere, parti intercambiabili (C3) e LOD: export Blender, sistema dei modi alfa nel JSON del GLB
# e compressione Meshopt con gltfpack (pacchetto npm del progetto).
import bpy
import os
import json
import struct
import shutil
import subprocess
import g8_mpfb as mp

# Configurazione passata da atleta.py: modi alfa di ciglia/sopracciglia per genere e nomi dei capi.
CARD_MODES = {}
ASETTO_LABEL = {}


def set_card_modes(modes):
    CARD_MODES.update(modes)


def set_labels(labels):
    ASETTO_LABEL.update(labels)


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


def riscrivi_json_glb(path, modifica):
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
    riscrivi_json_glb(path, modifica)


def export(path, objs, card_mode="BLEND", morph=True):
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


def export_glbs(built, out_dir):
    os.makedirs(os.path.join(out_dir, "parti"), exist_ok=True)
    for key, base in built.items():
        rig = mp._rig_of(base)
        meshes = mp._skinned(rig)
        tag = "uomo" if key == "uomo" else "donna"
        card_mode = CARD_MODES.get(key, "BLEND")
        # Un GLB completo per il gioco (tutte le parti insieme, stesso scheletro, con le 4 shape key C3).
        export(os.path.join(out_dir, f"atleta-{key}.glb"), [rig] + meshes, card_mode, morph=True)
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
            export(os.path.join(pdir, f"{part}.glb"), [rig] + objs, card_mode, morph=True)
