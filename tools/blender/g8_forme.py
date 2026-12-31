# G8 — forme del personaggio (C3) e livelli di dettaglio (Fase 1), tutto fatto in Blender.
# Forme glTF (shape key): altezza, peso, muscolo, viso. Ognuna e' ricavata da una variante MPFB costruita in
# Blender (stessi vertici, stesso ordine) e applicata a TUTTE le parti (corpo, occhi, capelli, maglia,
# pantaloncini, scarpe) cosi' i vestiti seguono il corpo. Valore 0 = atleta di base, 1 = variante (per
# "altezza" 1 = +4% in Z, i piedi restano a terra; valori negativi accorciano).
# LOD: media (max 20.000 triangoli, texture 1K) e bassa (max 10.000 triangoli, texture 512), senza shape key,
# ottenuti con Decimate e riducendo le texture, sempre in Blender.
import os
import json
import struct
import bpy
import bmesh
import numpy as np
import g8_mpfb as mp

FORME = ("altezza", "peso", "muscolo", "viso")
ALTEZZA_FORMA = 1.04
LODS = {"media": (20000, 1024), "bassa": (10000, 512)}


def _a_mondo(ob, co):
    mw = np.array(ob.matrix_world)
    return co @ mw[:3, :3].T + mw[:3, 3]


def coords_world(ob, mix_shape_keys=False):
    """Coordinate mondo della mesh (posa di riposo). Con mix_shape_keys somma le shape key MPFB col loro valore."""
    me = ob.data
    n = len(me.vertices)
    co = np.empty(n * 3, dtype=np.float32)
    kb = me.shape_keys.key_blocks if me.shape_keys else None
    if mix_shape_keys and kb and len(kb) > 1:
        kb[0].data.foreach_get("co", co)
        base = co.copy()
        for k in kb[1:]:
            if abs(k.value) > 1e-6:
                tmp = np.empty(n * 3, dtype=np.float32)
                k.data.foreach_get("co", tmp)
                co += (tmp - base) * k.value
    else:
        me.vertices.foreach_get("co", co)
    return _a_mondo(ob, co.reshape(n, 3).astype(np.float64))


def coords_valutate(ob):
    """Coordinate mondo con i modificatori non-scheletro applicati (es. orlo Solidify), senza l'armatura."""
    arm = [m for m in ob.modifiers if m.type == "ARMATURE"]
    for m in arm:
        m.show_viewport = False
    bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get()
    ev = ob.evaluated_get(dg)
    me = ev.to_mesh()
    n = len(me.vertices)
    co = np.empty(n * 3, dtype=np.float32)
    me.vertices.foreach_get("co", co)
    ev.to_mesh_clear()
    for m in arm:
        m.show_viewport = True
    return _a_mondo(ob, co.reshape(n, 3).astype(np.float64))


def coords_variante(ob):
    """Coordinate di una parte della variante: corpo = forma MPFB finale; capi con orlo = con Solidify."""
    if ob.type != "MESH":
        return None
    if ob.data.shape_keys and len(ob.data.shape_keys.key_blocks) > 1:
        return coords_world(ob, mix_shape_keys=True)
    if any(m.type != "ARMATURE" for m in ob.modifiers):
        return coords_valutate(ob)
    return coords_world(ob)


def _attiva(ob):
    bpy.ops.object.select_all(action="DESELECT")
    ob.select_set(True)
    bpy.context.view_layer.objects.active = ob
    bpy.context.view_layer.update()


def _bake_mpfb_keys(ob):
    if ob.data.shape_keys:
        _attiva(ob)
        bpy.ops.object.shape_key_remove(all=True, apply_mix=True)


def _bake_modificatori(ob):
    """Applica i modificatori che non sono lo scheletro (Solidify dell'orlo)."""
    for m in [m for m in ob.modifiers if m.type != "ARMATURE"]:
        _attiva(ob)
        bpy.ops.object.modifier_apply(modifier=m.name)


def _maschera_nasconde(ob, mod):
    """Vertici nascosti da un modificatore Mask secondo i pesi del suo gruppo di vertici."""
    n = len(ob.data.vertices)
    hid = np.zeros(n, dtype=bool)
    vg = ob.vertex_groups.get(mod.vertex_group)
    if vg is None:
        return hid
    idx = vg.index
    for v in ob.data.vertices:
        w = 0.0
        for g in v.groups:
            if g.group == idx:
                w = g.weight
                break
        hid[v.index] = (w > 0.5) if mod.invert_vertex_group else (w <= 0.5)
    return hid


def _bake_maschere_corpo(body):
    """Applica i Mask del corpo togliendo i vertici nascosti (sotto i vestiti, aiutanti MPFB). Torna gli indici tenuti."""
    masks = [m for m in body.modifiers if m.type == "MASK"]
    n = len(body.data.vertices)
    if not masks:
        return np.arange(n)
    hid = np.zeros(n, dtype=bool)
    for m in masks:
        hid |= _maschera_nasconde(body, m)
    kept = np.nonzero(~hid)[0]
    prima = coords_world(body)
    bm = bmesh.new()
    bm.from_mesh(body.data)
    bm.verts.ensure_lookup_table()
    bmesh.ops.delete(bm, geom=[bm.verts[i] for i in np.nonzero(hid)[0]], context="VERTS")
    bm.to_mesh(body.data)
    bm.free()
    body.data.update()
    for m in masks:
        body.modifiers.remove(m)
    dopo = coords_world(body)
    if len(dopo) != len(kept) or np.abs(dopo - prima[kept]).max() > 1e-5:
        raise RuntimeError("indici del corpo cambiati dopo le maschere")
    return kept


def applica_forme(base_objs, varianti):
    """base_objs: {nome breve: oggetto} della base (il corpo ha ancora i Mask e le shape key MPFB).
    varianti: {forma: {nome breve: coordinate mondo}} in coordinate mondo, prima delle maschere."""
    for short, ob in base_objs.items():
        if short == "Corpo":
            _bake_mpfb_keys(ob)
            base = coords_world(ob)
            kept = _bake_maschere_corpo(ob)
        else:
            _bake_mpfb_keys(ob)
            _bake_modificatori(ob)
            base = coords_world(ob)
            kept = None
        base_kept = base if kept is None else base[kept]
        ob.shape_key_add(name="Basis", from_mix=False)
        inv = np.array(ob.matrix_world.inverted())
        for forma in FORME:
            kb = ob.shape_key_add(name=forma, from_mix=False)
            if forma == "altezza":
                tgt = base_kept.copy()
                tgt[:, 2] *= ALTEZZA_FORMA
            else:
                t = varianti.get(forma, {}).get(short)
                if t is not None and kept is not None:
                    t = t[kept]
                if t is None or len(t) != len(base_kept):
                    print("ATTENZIONE forma", forma, ob.name, "vertici diversi:", None if t is None else len(t), "!=", len(base_kept))
                    tgt = base_kept
                else:
                    tgt = t
            loc = tgt @ inv[:3, :3].T + inv[:3, 3]
            kb.data.foreach_set("co", np.ascontiguousarray(loc, dtype=np.float32).ravel())
            kb.value = 0.0
        print("FORME", ob.name, "vertici", len(ob.data.vertices), "shape key",
              [k.name for k in ob.data.shape_keys.key_blocks if k.name != "Basis"])


def _copia_per_lod(ob, ratio):
    cp = ob.copy()
    cp.data = ob.data.copy()
    cp.name = "LOD_" + ob.name
    cp.data.name = cp.name
    bpy.context.scene.collection.objects.link(cp)
    _attiva(cp)
    # shape_key_clear (non l'operatore: nella sessione di build la poll dell'operatore falliva sui cloni): le chiavi
    # della copia valgono tutte 0, quindi la mesh base e' gia' la forma base.
    if cp.data.shape_keys:
        cp.shape_key_clear()
    if ratio is not None:
        mod = cp.modifiers.new("LOD", "DECIMATE")
        mod.ratio = ratio
        mod.use_collapse_triangulate = True
        bpy.ops.object.modifier_move_to_index(modifier=mod.name, index=0)
        bpy.ops.object.modifier_apply(modifier=mod.name)
    return cp


def _scala_texture(max_tex):
    for img in bpy.data.images:
        if img.source != "FILE":
            continue
        w, h = img.size
        if w > max_tex or h > max_tex:
            s = max_tex / max(w, h)
            img.scale(max(1, round(w * s)), max(1, round(h * s)))


def _togli_prefisso_lod(path):
    """Rinomina nel GLB i nodi e le mesh dei LOD: LOD_Corpo_uomo -> Corpo_uomo (stessi nomi dell'alta)."""
    data = open(path, "rb").read()
    jl = struct.unpack_from("<I", data, 12)[0]
    js = json.loads(data[20:20 + jl].decode("utf-8"))
    for it in (js.get("nodes") or []) + (js.get("meshes") or []):
        if isinstance(it.get("name"), str) and it["name"].startswith("LOD_"):
            it["name"] = it["name"][4:]
    raw = json.dumps(js, separators=(",", ":")).encode("utf-8")
    raw += b" " * ((4 - len(raw) % 4) % 4)
    rest = data[20 + jl:]
    out = b"glTF" + struct.pack("<II", 2, 20 + len(raw) + len(rest)) + struct.pack("<I", len(raw)) + b"JSON" + raw + rest
    open(path, "wb").write(out)


def export_lods(built, out_dir):
    """Esporta atleta-<genere>-media.glb e atleta-<genere>-bassa.glb (dopo l'alta, che resta quella salvo nel blend)."""
    for level, (max_tris, max_tex) in LODS.items():
        for key, base in built.items():
            # La collezione del personaggio deve essere visibile: se è nascosta (dopo i provini l'ultimo
            # personaggio disegnato resta l'unico visibile) l'export salta lo scheletro e il LOD perde la pelle.
            for c in bpy.data.collections:
                if c.name in ("uomo", "donna"):
                    c.hide_viewport = c.name != key
                    c.hide_render = c.name != key
            bpy.context.view_layer.update()
            rig = mp._rig_of(base)
            meshes = mp._skinned(rig)
            tris = {o.name: mp._tris(o) for o in meshes}
            total = sum(tris.values())
            small = [o for o in meshes if tris[o.name] < 700]
            big = [o for o in meshes if tris[o.name] >= 700]
            fixed = sum(tris[o.name] for o in small)
            ratio = max(0.05, min(0.95, (max_tris * 0.95 - fixed) / max(1, total - fixed)))
            copies = []
            for _ in range(5):
                for cp in copies:
                    me = cp.data
                    bpy.data.objects.remove(cp, do_unlink=True)
                    bpy.data.meshes.remove(me)
                copies = [_copia_per_lod(o, None) for o in small] + [_copia_per_lod(o, ratio) for o in big]
                tot = sum(mp._tris(c) for c in copies)
                if tot <= max_tris:
                    break
                ratio *= 0.90
            _scala_texture(max_tex)
            path = os.path.join(out_dir, f"atleta-{key}-{level}.glb")
            mp._export(path, [rig] + copies, mp.CARD_MODES.get(key, "BLEND"), morph=False)
            _togli_prefisso_lod(path)
            print("LOD", level, key, "tri", tot, "su", total, "rapporto", round(ratio, 3),
                  {c.name.split("_", 1)[1]: mp._tris(c) for c in copies})
            for cp in copies:
                me = cp.data
                bpy.data.objects.remove(cp, do_unlink=True)
                bpy.data.meshes.remove(me)
