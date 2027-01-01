# G8 — vestiti dell'atleta (usato da tools/blender/atleta.py): orli, taglio dei pantaloncini, pesi presi dalla
# pelle e zona del corpo nascosta sotto ogni capo. Tutto in Blender, stessa topologia in tutte le varianti delle forme.
import bpy
import bmesh
import os
from mathutils import kdtree
from mathutils.bvhtree import BVHTree
from bl_ext.user_default.mpfb.services.humanservice import HumanService
from bl_ext.user_default.mpfb.services.materialservice import MaterialService
import g8_mpfb as mp


def _delete_under(base, garment, name, max_dist, min_z=None):
    """Zona del corpo nascosta da un capo (C3): nasconde i vertici della pelle coperti dal capo.
    Serve per i capi MPFB senza blocco "delete" nel file .mhclo (polo, pantaloncini, t-shirt): senza questa
    maschera la pelle resta fuori dal vestito e lo copre (in Blender e nel gioco). I vertici sono scelti con un raggio
    dal vertice della pelle lungo la sua normale: se incontra il capo entro max_dist, la pelle lì è coperta."""
    if base.vertex_groups.get(name) is not None:
        return
    saved = [(m, m.show_viewport) for m in base.modifiers]
    for m, _ in saved:
        m.show_viewport = False
    bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get()
    ev = base.evaluated_get(dg)
    me = ev.to_mesh()
    mw = base.matrix_world
    nmat = mw.to_3x3().inverted().transposed()
    pts = [(mw @ v.co, (nmat @ v.normal).normalized()) for v in me.vertices]
    ev.to_mesh_clear()
    for m, s in saved:
        m.show_viewport = s
    bpy.context.view_layer.update()
    gm = garment.data
    gpts = [garment.matrix_world @ v.co for v in gm.vertices]
    gpolys = [tuple(p.vertices) for p in gm.polygons]
    tree = BVHTree.FromPolygons(gpts, gpolys)
    hit_idx = [i for i, (p, n) in enumerate(pts) if tree.ray_cast(p + n * 0.002, n, max_dist)[0] is not None
               and (min_z is None or p.z >= min_z)]
    vg = base.vertex_groups.new(name=name)
    if hit_idx:
        vg.add(hit_idx, 1.0, "REPLACE")
    if not any(m.type == "MASK" and m.vertex_group == name for m in base.modifiers):
        mod = base.modifiers.new(name=name, type="MASK")
        mod.vertex_group = name
        mod.invert_vertex_group = True
    print("MASCHERA", name, len(hit_idx), "vertici su", len(pts))


def _transfer_weights(body, cloth):
    """I vestiti seguono la pelle: ogni vertice del capo prende i pesi dei vertici del corpo più vicini alla stessa
    altezza (posa di riposo), mediati con l'inverso della distanza. Così l'orlo dei pantaloncini si muove come la
    coscia e la maglia come busto e braccia: nelle pose la pelle non esce più dal tessuto a punte."""
    bones = set(mp._rig_of(body).data.bones.keys())
    mwb = body.matrix_world
    mwc = cloth.matrix_world
    # Il corpo MPFB contiene anche la geometria di servizio (HelperGeometry: cubi delle articolazioni e simili,
    # con pesi che non c'entrano con la pelle): i pesi si prendono solo dai vertici della pelle vera.
    hg = body.vertex_groups.get("HelperGeometry")
    hgi = hg.index if hg else -1
    pelle = [v for v in body.data.vertices if not any(g.group == hgi and g.weight > 0.5 for g in v.groups)]
    kd = kdtree.KDTree(len(pelle))
    pz = {}
    for v in pelle:
        co = mwb @ v.co
        pz[v.index] = co.z
        kd.insert(co, v.index)
    kd.balance()
    gname = {g.index: g.name for g in body.vertex_groups}
    dst = {g.name: g for g in cloth.vertex_groups}
    fatti = 0
    for v in cloth.data.vertices:
        wc = mwc @ v.co
        # Pesi della pelle alla stessa altezza (i 3 vertici di pelle piu' vicini nella fascia +-4,5 cm), mediati con
        # l'inverso della distanza: il bordo del capo prende i pesi della pelle che ha davanti a sé, non di quella
        # piu' vicina in assoluto (che per l'orlo dei pantaloncini poteva essere l'inguine, pesato sul bacino).
        vicini = [(d, idx) for _co, idx, d in kd.find_n(wc, 48) if abs(pz[idx] - wc.z) <= 0.045]
        if not vicini:
            _co, idx, d = kd.find(wc)
            vicini = [(d, idx)]
        vicini.sort()
        acc = {}
        for d, idx in vicini[:3]:
            wi = 1.0 / (d + 0.01)
            for g in body.data.vertices[idx].groups:
                n = gname[g.group]
                if n in bones and g.weight > 1e-4:
                    acc[n] = acc.get(n, 0.0) + g.weight * wi
        tot = sum(acc.values()) or 1.0
        weights = [(n, w / tot) for n, w in acc.items() if w / tot > 1e-3]
        for g in cloth.vertex_groups:
            g.remove([v.index])
        for name, w in weights:
            if name not in dst:
                dst[name] = cloth.vertex_groups.new(name=name)
            dst[name].add([v.index], w, "REPLACE")
        fatti += 1
    print("PESI", cloth.name, "dal corpo:", fatti, "vertici su", len(cloth.data.vertices))


def _cut_shorts(ob, cut_z):
    """Accorcia i pantaloni in Blender: via i vertici sotto cut_z, il bordo di ogni gamba viene appiattito a quota
    cut_z (orlo dritto, senza punte a zigzag) e riceve spessore. La topologia resta uguale in tutte le varianti."""
    mw = ob.matrix_world
    inv = mw.inverted()
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if (mw @ v.co).z < cut_z], context="VERTS")
    bnd = set()
    for e in bm.edges:
        if e.is_boundary and all(cut_z <= (mw @ v.co).z < cut_z + 0.10 for v in e.verts):
            bnd.update(e.verts)
    for v in bnd:
        w = mw @ v.co
        w.z = cut_z
        v.co = inv @ w
    # Svasatura dell'orlo: l'orlo e la fascia appena sopra si allargano del 18% attorno all'asse di ogni gamba
    # (pantaloncini morbidi). La pelle sotto resta cosi' dentro il tessuto anche quando la gamba si flette.
    for lato in (-1, 1):
        vs = [v for v in bnd if (mw @ v.co).x * lato > 0]
        if not vs:
            continue
        cx = sum((mw @ v.co).x for v in vs) / len(vs)
        cy = sum((mw @ v.co).y for v in vs) / len(vs)
        for v in bm.verts:
            w = mw @ v.co
            if w.x * lato <= 0 or not (cut_z - 1e-4 <= w.z < cut_z + 0.11):
                continue
            t = min(1.0, max(0.0, (cut_z + 0.11 - w.z) / 0.11))
            s = 1.0 + 0.18 * t
            w.x = cx + (w.x - cx) * s
            w.y = cy + (w.y - cy) * s
            v.co = inv @ w
    # Il tubo di ogni gamba era fatto di poche fasce lunghe (fino a 15 cm): taglio a meta' le fasce verticali tra
    # l'orlo e la fascia dopo. Con i pesi presi dal corpo (sotto) il tessuto segue la curva della coscia e la pelle
    # non esce piu' a punte dal pantaloncino quando la gamba si muove.
    # Scelta solo topologica (uguale in tutte le varianti, cosi' le shape key restano mappabili): E1 = lati che
    # partono dall'orlo, E2 = lati che partono dalla fascia appena sopra l'orlo.
    anello = {v for v in bm.verts if abs((mw @ v.co).z - cut_z) < 1e-4}
    e1 = [e for e in bm.edges if (e.verts[0] in anello) != (e.verts[1] in anello)]
    sopra = {e.other_vert(v) for e in e1 for v in e.verts if v not in anello}
    e2 = [e for e in bm.edges if ((e.verts[0] in sopra) != (e.verts[1] in sopra))
          and e.verts[0] not in anello and e.verts[1] not in anello]
    nuovi = 0
    if e1 or e2:
        res = bmesh.ops.subdivide_edges(bm, edges=e1 + e2, cuts=1, use_grid_fill=True)
        nuovi = sum(1 for g in res["geom"] if isinstance(g, bmesh.types.BMVert))
    bm.to_mesh(ob.data)
    bm.free()
    ob.data.update()
    _add_orlo(ob, 0.006)
    print("TAGLIO", ob.name, "orlo dritto a z", round(cut_z, 3), "vertici", len(bnd), "fascia in piu'", nuovi)


def _clean_hem(ob, z_drop, z_flat, z_hem, flare=1.0):
    """Orlo pulito della maglia: toglie le strisce staccate sotto z_drop (il vecchio orlo del polo, con i due
    rigonfiamenti davanti), appiattisce a z_flat il bordo inferiore (via le punte a zigzag), lo allunga fino a
    z_hem un po' svasato (flare) e gli dà spessore solo sulla costa. La topologia resta uguale in tutte le varianti."""
    mw = ob.matrix_world
    inv = mw.inverted()
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    bm.verts.ensure_lookup_table()
    # Componenti staccati tutti sotto z_drop (es. la striscia d'orlo del polo).
    visti = set()
    doom = []
    for v in bm.verts:
        if v.index in visti:
            continue
        pila = [v]
        visti.add(v.index)
        comp = []
        while pila:
            x = pila.pop()
            comp.append(x)
            for e in x.link_edges:
                y = e.other_vert(x)
                if y.index not in visti:
                    visti.add(y.index)
                    pila.append(y)
        if max((mw @ x.co).z for x in comp) < z_drop:
            doom += comp
    if doom:
        bmesh.ops.delete(bm, geom=doom, context="VERTS")
    edges = [e for e in bm.edges if e.is_boundary and all((mw @ v.co).z < z_flat + 0.06 for v in e.verts)]
    bordi = {v for e in edges for v in e.verts}
    for v in bordi:
        w = mw @ v.co
        w.z = z_flat
        v.co = inv @ w
    nuovi = []
    if edges:
        res = bmesh.ops.extrude_edge_only(bm, edges=edges)
        nuovi = [g for g in res["geom"] if isinstance(g, bmesh.types.BMVert)]
        for v in nuovi:
            w = mw @ v.co
            w.x *= flare
            w.y *= flare
            w.z = z_hem
            v.co = inv @ w
    bm.to_mesh(ob.data)
    bm.free()
    ob.data.update()
    _add_orlo(ob, 0.004, rim_only=True)
    print("ORLO", ob.name, "bordo", len(bordi), "vertici da", round(z_flat, 3), "a", round(z_hem, 3), "nuovi", len(nuovi))


def _blouse(ob, z_lo, z_hi, k=1.055):
    """Maglia portata fuori dai pantaloncini: sotto z_hi la maglia si allarga di poco (k) attorno all'asse,
    così copre la vita dei pantaloni senza che escano; i pantaloni e il corpo restano intatti."""
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    mw = ob.matrix_world
    inv = mw.inverted()
    for v in bm.verts:
        w = mw @ v.co
        if w.z < z_hi:
            t = min(1.0, max(0.0, (z_hi - w.z) / max(1e-4, z_hi - z_lo)))
            s = 1.0 + (k - 1.0) * t
            w.x *= s
            w.y *= s
            v.co = inv @ w
    bm.to_mesh(ob.data)
    bm.free()
    ob.data.update()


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


def _garment(base, asset, col, label):
    """Aggiunge un capo del pacchetto e dichiara quale zona del corpo nasconde (C3)."""
    path = mp.mhclo("clothes", asset)
    ob = HumanService.add_mhclo_asset(path, base, asset_type="Clothes", subdiv_levels=0, material_type="GAMEENGINE")
    ob.name = label
    mp._move_to_collection(ob, col)
    zone = "Delete." + os.path.basename(path).replace(".mhclo", "").replace(" ", "_")
    ob["nasconde"] = zone
    return ob


def add_clothes(base, aspet, col):
    # Maglia: orlo pulito in Blender (polo: via la striscia d'orlo staccata e il bordo a zigzag; t-shirt: via le punte).
    h = aspet["altezza"]
    label, asset, rgb = aspet["maglia"]
    shirt = _garment(base, asset, col, label)
    if "polo" in asset:
        _clean_hem(shirt, 1.10 / 1.85 * h, 1.015 / 1.85 * h, 0.972 / 1.85 * h, 1.012)
    else:
        _clean_hem(shirt, 1.10 / 1.75 * h, 0.976 / 1.75 * h, 0.969 / 1.75 * h, 1.0)
    _delete_under(base, shirt, "Delete." + asset, 0.08)
    if rgb is not None:
        _tint_material(shirt, label, rgb, 0.80)
    print("AGGIUNTO", label, mp._tris(shirt), [s.material.name for s in shirt.material_slots if s.material])
    # Pantaloncini: pantaloni lunghi tagliati in Blender con un taglio netto.
    label, asset, rgb = aspet["pantaloncini"]
    pants = _garment(base, asset, col, label)
    # Altezza del taglio in metri dal suolo: sopra il ginocchio; donna: metà coscia.
    cut_z = 0.31 * h if aspet["taglio"] <= 0.55 else 0.40 * h
    _cut_shorts(pants, cut_z)
    _transfer_weights(base, pants)
    # Dopo il taglio: la zona nascosta va misurata sui pantaloncini corti, non sui pantaloni lunghi di partenza,
    # altrimenti tolta la pelle delle gambe resta un buco sotto l'orlo. La pelle resta fino a 7 cm dentro l'orlo
    # (min_z): il bordo del taglio sulla pelle sta dentro il tessuto e non si vede quando la gamba si muove.
    _delete_under(base, pants, "Delete." + asset, 0.07, min_z=cut_z + 0.07)
    if rgb is not None:
        _tint_material(pants, label, rgb, 0.78)
    # Maglia portata fuori dai pantaloncini: sotto la vita dei pantaloni la maglia si allarga appena e li copre;
    # la fascia bassa della maglia segue i pesi della pelle sotto (come i pantaloncini) e non scopre la vita.
    hem = min((shirt.matrix_world @ v.co).z for v in shirt.data.vertices)
    waist = max((pants.matrix_world @ v.co).z for v in pants.data.vertices)
    _transfer_weights(base, shirt)
    _blouse(shirt, hem, waist + 0.04, 1.065)
    print("AGGIUNTO", label, "taglio z=", round(cut_z, 3), "orlo maglia", round(hem, 3), "vita", round(waist, 3), "tri", mp._tris(pants))
    # Scarpe (le sneakers del pacchetto includono già i calzini).
    label, asset, rgb = aspet["scarpe"]
    shoes = _garment(base, asset, col, label)
    if rgb is not None:
        _tint_material(shoes, label, rgb, 0.65)
    print("AGGIUNTO", label, mp._tris(shoes))
