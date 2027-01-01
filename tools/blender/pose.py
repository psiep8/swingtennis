# G8 Fase 1 — 8 pose estreme dell'atleta, fatte in Blender su art/atleta.blend (niente mesh toccate: solo lo
# scheletro in posa). Ogni posa e' descritta da direzioni nel mondo (il personaggio guarda -Y, la sua sinistra e' +X)
# per le ossa principali; i bambini seguono il genitore. Le scarpe vengono appoggiate a terra (z=0).
# Uso: blender -b -P tools/blender/pose.py -- [--only uomo|donna] [--pose nome]
# Provini: docs/g8/blender/pose/pose-<genere>-<n>-<nome>.jpg (JPEG qualità 88: leggeri ma nitidi) e foglio unico
# 4x2 pose-<genere>-foglio.jpg, composto da tools/foglio-pose.py (Python con PIL, richiamato a fine pose).
import bpy
import os
import sys
import math
import shutil
import subprocess
from mathutils import Vector, Matrix

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, "..", ".."))
OUT = os.path.join(ROOT, "docs", "g8", "blender", "pose")
ARGS = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
ONLY = ARGS[ARGS.index("--only") + 1] if "--only" in ARGS else None
SOLA = ARGS[ARGS.index("--pose") + 1] if "--pose" in ARGS else None


def _aim(rig, nome, direzione, roll=0.0):
    """Ruota l'osso (nel mondo) perche' il suo asse da testa a coda punti lungo direzione; roll = torsione attorno
    all'asse dell'osso prima dell'inclinazione (gradi, positivo = verso sinistra del personaggio)."""
    pb = rig.pose.bones[nome]
    bpy.context.view_layer.update()
    wm = rig.matrix_world @ pb.matrix
    testa = wm.to_translation()
    cur = (wm.to_3x3() @ Vector((0, 1, 0))).normalized()
    tgt = Vector(direzione).normalized()
    R = cur.rotation_difference(tgt).to_matrix().to_4x4()
    if roll:
        R = R @ Matrix.Rotation(math.radians(roll), 4, cur)
    nuovo = Matrix.Translation(testa) @ R @ Matrix.Translation(-testa) @ wm
    pb.matrix = rig.matrix_world.inverted() @ nuovo
    bpy.context.view_layer.update()


def _reset(rig):
    for pb in rig.pose.bones:
        pb.matrix_basis = Matrix.Identity(4)
    rig.location = (0.0, 0.0, 0.0)
    bpy.context.view_layer.update()


# Le 8 pose della Fase 1: (nome, didascalia, (az, tz, dist, el), [ (osso, direzione, roll) ... ]).
# Inquadratura: az gradi verso la sinistra del personaggio, tz altezza del bersaglio (frazione dell'altezza),
# distanza della camera, elevazione. Le gambe sono in ordine anca -> coscia -> piede;
# le braccia spalla -> braccio -> avambraccio -> mano.
POSE = [
    ("servizio", "Servizio, braccio alto", (30, 0.50, 3.6, 6), [
        ("Spine", (0, 0.08, 1), 0), ("Spine01", (0, 0.05, 1), 0), ("Spine02", (0, 0.03, 1), 0),
        ("neck", (0, -0.05, 1), 0), ("Head", (0, -0.06, 1), 0),
        ("RightShoulder", (-0.80, 0.02, 0.60), 0),
        ("RightArm", (-0.10, 0.10, 1), 0), ("RightForeArm", (-0.02, 0.20, 1), 0), ("RightHand", (0, 0.16, 1), 0),
        ("LeftShoulder", (0.96, 0.04, 0.10), 0),
        ("LeftArm", (0.22, -0.55, 0.80), 0), ("LeftForeArm", (0.04, -0.40, 0.91), 0), ("LeftHand", (0, -0.3, 0.95), 0),
        ("LeftUpLeg", (0.05, -0.26, -0.96), 0), ("LeftLeg", (0.02, 0.10, -1), 0), ("LeftFoot", (0.02, -0.92, -0.39), 0),
        ("RightUpLeg", (-0.07, 0.20, -0.97), 0), ("RightLeg", (-0.02, -0.10, -1), 0), ("RightFoot", (-0.02, -0.80, -0.60), 0),
    ]),
    ("caricamento", "Caricamento dritto (destro)", (30, 0.49, 3.5, 6), [
        ("Spine", (0, -0.10, 1), -12), ("Spine01", (0, -0.06, 1), -18), ("Spine02", (0, 0.0, 1), -22),
        ("neck", (0, 0.02, 1), 16), ("Head", (0, 0.02, 1), 18),
        ("RightArm", (-0.62, 0.50, -0.60), 0), ("RightForeArm", (-0.15, 0.45, 0.88), 0), ("RightHand", (-0.05, 0.3, 0.95), 0),
        ("LeftArm", (0.20, -0.70, -0.68), 0), ("LeftForeArm", (-0.25, -0.92, 0.30), 0), ("LeftHand", (-0.3, -0.9, 0.3), 0),
        ("LeftUpLeg", (0.06, -0.28, -0.96), 0), ("LeftLeg", (0.02, 0.18, -0.98), 0), ("LeftFoot", (0.02, -0.90, -0.43), 0),
        ("RightUpLeg", (-0.10, 0.20, -0.97), 0), ("RightLeg", (-0.03, -0.20, -0.98), 0), ("RightFoot", (-0.02, -0.85, -0.52), 0),
    ]),
    ("rovescio", "Rovescio a due mani", (30, 0.49, 3.5, 6), [
        ("Spine", (0, -0.08, 1), 12), ("Spine01", (0, -0.04, 1), 18), ("Spine02", (0, 0.0, 1), 22),
        ("neck", (0, 0.0, 1), -18), ("Head", (0, 0.0, 1), -20),
        ("RightArm", (0.30, -0.62, -0.72), 0), ("RightForeArm", (0.70, -0.60, 0.38), 0), ("RightHand", (0.8, -0.55, 0.2), 0),
        ("LeftArm", (0.78, -0.18, -0.60), 0), ("LeftForeArm", (-0.30, -0.86, 0.42), 0), ("LeftHand", (-0.5, -0.85, 0.15), 0),
        ("LeftUpLeg", (0.22, -0.22, -0.95), 0), ("LeftLeg", (0.08, 0.22, -0.97), 0), ("LeftFoot", (0.06, -0.90, -0.43), 0),
        ("RightUpLeg", (-0.22, 0.05, -0.97), 0), ("RightLeg", (-0.10, -0.16, -0.98), 0), ("RightFoot", (-0.06, -0.88, -0.47), 0),
    ]),
    ("affondo", "Affondo in avanti (destro)", (32, 0.40, 3.5, 6), [
        ("Spine", (0, -0.30, 1), -8), ("Spine01", (0, -0.20, 1), -4), ("Spine02", (0, -0.10, 1), 0),
        ("neck", (0, 0.10, 1), 0), ("Head", (0, 0.12, 1), 0),
        ("RightUpLeg", (-0.06, -0.62, -0.78), 0), ("RightLeg", (-0.02, 0.05, -1), 0), ("RightFoot", (-0.02, -0.90, -0.43), 0),
        ("LeftUpLeg", (0.06, 0.42, -0.90), 0), ("LeftLeg", (0.03, 0.30, -0.95), 0), ("LeftFoot", (0.02, -0.72, -0.69), 0),
        ("LeftArm", (0.70, 0.35, -0.62), 0), ("LeftForeArm", (0.80, 0.15, -0.58), 0), ("LeftHand", (0.75, 0.1, -0.65), 0),
        ("RightArm", (-0.40, -0.55, -0.73), 0), ("RightForeArm", (-0.30, -0.90, 0.32), 0), ("RightHand", (-0.25, -0.93, 0.25), 0),
    ]),
    ("scivolata", "Scivolata laterale (destra)", (24, 0.36, 3.5, 6), [
        ("Spine", (-0.25, -0.12, 1), 0), ("Spine01", (-0.15, -0.06, 1), 0), ("Spine02", (-0.08, 0.0, 1), 0),
        ("neck", (0.15, 0.0, 1), 0), ("Head", (0.10, 0.0, 1), 0),
        ("RightUpLeg", (-0.55, -0.05, -0.83), 0), ("RightLeg", (-0.25, 0.10, -0.96), 0), ("RightFoot", (-0.10, -0.80, -0.60), 0),
        ("LeftUpLeg", (0.42, -0.35, -0.84), 0), ("LeftLeg", (0.05, 0.32, -0.95), 0), ("LeftFoot", (0.02, -0.90, -0.43), 0),
        ("LeftArm", (0.85, -0.10, -0.51), 0), ("LeftForeArm", (0.92, 0.0, -0.38), 0), ("LeftHand", (0.9, 0.0, -0.42), 0),
        ("RightArm", (-0.85, -0.15, -0.50), 0), ("RightForeArm", (-0.85, -0.30, -0.42), 0), ("RightHand", (-0.85, -0.3, -0.42), 0),
    ]),
    ("conserte", "Braccia conserte", (28, 0.50, 3.3, 6), [
        ("Spine", (0, 0.03, 1), 0), ("Head", (0, 0.0, 1), 0),
        ("RightArm", (-0.28, -0.30, -0.91), 0), ("RightForeArm", (0.82, -0.18, 0.54), 0), ("RightHand", (0.85, -0.15, 0.5), 0),
        ("LeftArm", (0.28, -0.30, -0.91), 0), ("LeftForeArm", (-0.80, -0.35, 0.48), 0), ("LeftHand", (-0.85, -0.3, 0.42), 0),
        ("LeftUpLeg", (0.06, -0.04, -1), 0), ("LeftFoot", (0.02, -0.90, -0.43), 0),
        ("RightUpLeg", (-0.06, 0.02, -1), 0), ("RightFoot", (-0.02, -0.90, -0.43), 0),
    ]),
    ("accovacciato", "Accovacciato", (30, 0.35, 3.2, 6), [
        ("Spine", (0, -0.25, 1), 0), ("Spine01", (0, -0.12, 1), 0), ("Spine02", (0, -0.05, 1), 0),
        ("neck", (0, 0.10, 1), 0), ("Head", (0, 0.08, 1), 0),
        ("LeftUpLeg", (0.14, -0.93, -0.34), 0), ("LeftLeg", (0.02, 0.35, -0.94), 0), ("LeftFoot", (0.02, -0.90, -0.43), 0),
        ("RightUpLeg", (-0.14, -0.93, -0.34), 0), ("RightLeg", (-0.02, 0.35, -0.94), 0), ("RightFoot", (-0.02, -0.90, -0.43), 0),
        ("LeftArm", (0.22, -0.80, -0.55), 0), ("LeftForeArm", (0.05, -0.96, 0.25), 0), ("LeftHand", (0, -0.98, 0.2), 0),
        ("RightArm", (-0.22, -0.80, -0.55), 0), ("RightForeArm", (-0.05, -0.96, 0.25), 0), ("RightHand", (0, -0.98, 0.2), 0),
    ]),
    ("torsione", "Torsione del busto 60 gradi", (22, 0.50, 3.5, 6), [
        ("Spine", (0, 0.0, 1), 20), ("Spine01", (0, 0.0, 1), 20), ("Spine02", (0, 0.0, 1), 20),
        ("neck", (0, 0.0, 1), -20), ("Head", (0, 0.0, 1), -25),
        ("LeftArm", (0.75, 0.55, -0.35), 0), ("LeftForeArm", (0.88, 0.35, -0.30), 0), ("LeftHand", (0.85, 0.35, -0.3), 0),
        ("RightArm", (-0.70, -0.65, -0.30), 0), ("RightForeArm", (-0.85, -0.50, -0.15), 0), ("RightHand", (-0.85, -0.5, -0.15), 0),
        ("LeftUpLeg", (0.20, -0.10, -0.97), 0), ("LeftLeg", (0.06, 0.10, -0.99), 0), ("LeftFoot", (0.05, -0.90, -0.43), 0),
        ("RightUpLeg", (-0.20, 0.02, -0.98), 0), ("RightLeg", (-0.06, -0.08, -0.99), 0), ("RightFoot", (-0.05, -0.88, -0.47), 0),
    ]),
]


def _poggia(rig, scarpe):
    """Abbassa/alza lo scheletro quanto basta perche' la suola piu' bassa tocchi z=0."""
    bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get()
    ev = scarpe.evaluated_get(dg)
    me = ev.to_mesh()
    zmin = min((scarpe.matrix_world @ v.co).z for v in me.vertices)
    ev.to_mesh_clear()
    rig.location.z -= zmin
    bpy.context.view_layer.update()


def _look_at(ob, punto):
    ob.rotation_euler = (Vector(punto) - ob.location).to_track_quat("-Z", "Y").to_euler()


def _inquadra(cam, rig, tz, az=30, dist=3.3, el=8):
    """Camera a 3/4 davanti, centrata tra i piedi: az gradi verso la sinistra del personaggio."""
    bpy.context.view_layer.update()
    a = rig.matrix_world @ rig.pose.bones["LeftFoot"].head
    b = rig.matrix_world @ rig.pose.bones["RightFoot"].head
    c = (a + b) * 0.5
    tgt = Vector((c.x, c.y, tz))
    ar, er = math.radians(az), math.radians(el)
    d = Vector((math.sin(ar) * math.cos(er), -math.cos(ar) * math.cos(er), math.sin(er)))
    cam.location = tgt + d * dist
    _look_at(cam, tgt)


def _scena():
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    sc.cycles.device = "CPU"
    sc.cycles.samples = 16
    sc.cycles.use_denoising = True
    sc.view_settings.view_transform = "AgX"
    sc.view_settings.look = "AgX - Medium High Contrast"
    sc.view_settings.exposure = -0.25
    world = bpy.data.worlds.new("Studio pose")
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    bg.inputs[0].default_value = (0.28, 0.30, 0.33, 1.0)
    bg.inputs[1].default_value = 0.55
    sc.world = world
    bpy.ops.mesh.primitive_plane_add(size=40, location=(0, 0, 0))
    floor = bpy.context.object
    floor.name = "Pose_pavimento"
    m = bpy.data.materials.new("Pose_pavimento")
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (0.30, 0.31, 0.33, 1)
    b.inputs["Roughness"].default_value = 0.85
    floor.data.materials.append(m)
    coll = bpy.data.collections.new("Pose_luci")
    sc.collection.children.link(coll)
    for nome, loc, en, size in (("Chiave", (-2.6, -3.4, 3.4), 330, 2.2), ("Riempimento", (3.2, -2.4, 2.2), 95, 3.0),
                                ("Controluce", (1.0, 3.4, 3.2), 170, 2.0)):
        ld = bpy.data.lights.new(nome, "AREA")
        ld.energy = en
        ld.size = size
        ob = bpy.data.objects.new(nome, ld)
        ob.location = loc
        coll.objects.link(ob)
        _look_at(ob, (0, 0, 1.0))
    cd = bpy.data.cameras.new("Pose_camera")
    cam = bpy.data.objects.new("Pose_camera", cd)
    coll.objects.link(cam)
    sc.camera = cam
    sc.render.resolution_x = 720
    sc.render.resolution_y = 900
    sc.render.image_settings.file_format = "JPEG"
    sc.render.image_settings.quality = 88
    return cam


def _foglio(key):
    """Foglio unico delle 8 pose: richiama tools/foglio-pose.py col Python di sistema (Blender non ha PIL)."""
    tool = os.path.join(ROOT, "tools", "foglio-pose.py")
    py = shutil.which("python") or shutil.which("python3")
    if not py:
        print("ATTENZIONE: python non trovato, foglio pose non creato (python tools/foglio-pose.py)")
        return
    r = subprocess.run([py, tool, key], capture_output=True, text=True)
    print((r.stdout or r.stderr).strip())
    if r.returncode != 0:
        print("ATTENZIONE: foglio pose non creato, uscita", r.returncode)


def main():
    bpy.ops.wm.open_mainfile(filepath=os.path.join(ROOT, "art", "atleta.blend"))
    os.makedirs(OUT, exist_ok=True)
    cam = _scena()
    sc = bpy.context.scene
    for key in ("uomo", "donna"):
        if ONLY and key != ONLY:
            continue
        rig = bpy.data.objects[f"Scheletro_{key}"]
        alt = float(bpy.data.objects[f"Corpo_{key}"]["altezza"])
        scarpe = bpy.data.objects[f"Shoes_{key}"]
        for c in bpy.data.collections:
            if c.name in ("uomo", "donna"):
                c.hide_render = c.name != key
                c.hide_viewport = c.name != key
        for i, (nome, _did, (az, tz, dist, el), mosse) in enumerate(POSE, 1):
            if SOLA and nome != SOLA:
                continue
            _reset(rig)
            for osso, direzione, roll in mosse:
                _aim(rig, osso, direzione, roll)
            _poggia(rig, scarpe)
            _inquadra(cam, rig, alt * tz, az, dist, el)
            sc.render.filepath = os.path.join(OUT, f"pose-{key}-{i}-{nome}.jpg")
            bpy.ops.render.render(write_still=True)
            print("POSA", key, i, nome, sc.render.filepath)
        if not SOLA:
            _foglio(key)
        _reset(rig)


main()
