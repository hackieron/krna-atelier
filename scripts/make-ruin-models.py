"""Builds the ruin's 3D models in Blender and exports them as GLB.

Usage (Blender as a Python module, no GUI):
    python3 -m venv .venv-blender && .venv-blender/bin/pip install bpy==5.3.1
    .venv-blender/bin/python scripts/make-ruin-models.py [--preview DIR]

Everything is modelled here from primitives and modifiers; nothing is
downloaded. Three models go to src/assets/ruin/:

- knight.glb: the paladin mech, a knight's plate armour on a robot. Its
  parts hang from empties placed at the joints (Hips, Torso, Head, ShoulderL/R,
  ArmL/R, ForeL/R, HandR, ThighL/R, ShinL/R), so the page can pose it with
  plain rotations: no bones. The right hand holds all five agents' tools
  (Prop_clipboard, Prop_brush, Prop_wrench, Prop_magnifier, Prop_book); the
  page keeps one. Materials named Glow and Cloth are re-coloured per agent.
- drone.glb: the orb sentinel that follows the visitor.
- tesseract-base.glb: the projector plinth under the holograms.

With --preview, each model is also rendered to DIR/<name>.png (Cycles, CPU),
front and three-quarter views side by side, to check it by eye.
"""
import math
import sys
from pathlib import Path

import bpy
import bmesh
from mathutils import Matrix, Vector

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "src" / "assets" / "ruin"


# --- scene and materials ---------------------------------------------------

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def material(name, colour, metal=0.0, rough=0.5, emit=None, alpha=1.0):
    m = bpy.data.materials.get(name)
    if m:
        return m
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    p = m.node_tree.nodes["Principled BSDF"]
    p.inputs["Base Color"].default_value = (*colour, 1)
    p.inputs["Metallic"].default_value = metal
    p.inputs["Roughness"].default_value = rough
    if emit:
        p.inputs["Emission Color"].default_value = (*emit, 1)
        p.inputs["Emission Strength"].default_value = 4.0
    if alpha < 1:
        p.inputs["Alpha"].default_value = alpha
    return m


def mats():
    return {
        "steel": material("Steel", (0.62, 0.63, 0.66), metal=1, rough=0.3),
        "bronze": material("Bronze", (0.78, 0.5, 0.22), metal=1, rough=0.38),
        "carbon": material("Carbon", (0.035, 0.035, 0.04), metal=0.4, rough=0.5),
        "cloth": material("Cloth", (0.32, 0.05, 0.05), rough=0.92),
        "glow": material("Glow", (0.02, 0.02, 0.02), rough=0.4, emit=(1, 1, 1)),
        "stone": material("Stone", (0.62, 0.56, 0.47), rough=0.9),
        "glass": material("Glass", (0.6, 0.85, 1.0), metal=0.0, rough=0.05, alpha=0.35),
        "wood": material("Wood", (0.3, 0.18, 0.09), rough=0.7),
    }


# --- building blocks ---------------------------------------------------------

def finish(obj, mat, bevel=0.0, segments=2, smooth=True):
    obj.data.materials.clear()
    obj.data.materials.append(mat)
    if smooth:
        for poly in obj.data.polygons:
            poly.use_smooth = True
    if bevel:
        b = obj.modifiers.new("bevel", "BEVEL")
        b.width = bevel
        b.segments = segments
        b.limit_method = "ANGLE"
        b.angle_limit = math.radians(35)
    if smooth:
        obj.modifiers.new("wn", "WEIGHTED_NORMAL").keep_sharp = True
    return obj


def box(name, size, loc, mat, rot=(0, 0, 0), bevel=0.008):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=rot)
    o = bpy.context.object
    o.name = name
    o.scale = size
    bpy.ops.object.transform_apply(scale=True)
    return finish(o, mat, bevel)


def cyl(name, r1, r2, depth, loc, mat, rot=(0, 0, 0), verts=20, bevel=0.004, caps=True):
    bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=r1, radius2=r2, depth=depth, location=loc, rotation=rot,
                                    end_fill_type="NGON" if caps else "NOTHING")
    o = bpy.context.object
    o.name = name
    return finish(o, mat, bevel)


def ball(name, scale, loc, mat, segs=20, rings=12, rot=(0, 0, 0), cut=None):
    """An ellipsoid; `cut` keeps only the part above (+1) or below (-1) its local z = 0."""
    bpy.ops.mesh.primitive_uv_sphere_add(segments=segs, ring_count=rings, radius=1, location=(0, 0, 0))
    o = bpy.context.object
    o.name = name
    if cut:
        bm = bmesh.new()
        bm.from_mesh(o.data)
        drop = [v for v in bm.verts if v.co.z * cut < -1e-4]
        bmesh.ops.delete(bm, geom=drop, context="VERTS")
        bm.to_mesh(o.data)
        bm.free()
        sol = o.modifiers.new("solid", "SOLIDIFY")
        sol.thickness = 0.04
    o.scale = scale
    o.rotation_euler = rot
    o.location = loc
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    return finish(o, mat)


def ring(name, major, minor, loc, mat, rot=(0, 0, 0), segs=28, arc=None):
    bpy.ops.mesh.primitive_torus_add(major_radius=major, minor_radius=minor, major_segments=segs, minor_segments=8,
                                     location=loc, rotation=rot)
    o = bpy.context.object
    o.name = name
    if arc:
        # keep a fraction of the ring, measured round its local z axis from +x
        bm = bmesh.new()
        bm.from_mesh(o.data)
        drop = [v for v in bm.verts if (math.atan2(v.co.y, v.co.x) % (2 * math.pi)) > arc]
        bmesh.ops.delete(bm, geom=drop, context="VERTS")
        bm.to_mesh(o.data)
        bm.free()
    return finish(o, mat)


def pivot(name, loc, parent=None):
    e = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(e)
    e.location = loc
    e.empty_display_size = 0.05
    if parent:
        attach(e, parent)
    return e


def attach(child, parent):
    bpy.context.view_layer.update()
    mw = child.matrix_world.copy()
    child.parent = parent
    child.matrix_world = mw


def group(objs, name, parent):
    """Join meshes into one object (keeping their materials) under `parent`."""
    bpy.context.view_layer.update()
    for o in objs:
        bpy.context.view_layer.objects.active = o
        for m in list(o.modifiers):
            bpy.ops.object.modifier_apply(modifier=m.name)
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    if len(objs) > 1:
        bpy.ops.object.join()
    o = bpy.context.object
    o.name = name
    attach(o, parent)
    return o


# --- the knight --------------------------------------------------------------
# Blender is z-up and the model faces -y; the glTF exporter turns that into
# three.js's y-up, facing +z. Feet at z = 0, crown at about 2 m.

def knight(M):
    root = pivot("Knight", (0, 0, 0))
    hips = pivot("Hips", (0, 0, 0.96), root)

    for side, sx in (("L", 1), ("R", -1)):
        thigh = pivot(f"Thigh{side}", (sx * 0.12, 0, 0.94), hips)
        parts = [
            cyl("cuisse", 0.092, 0.078, 0.36, (sx * 0.12, 0, 0.74), M["steel"]),
            cyl("thighcarbon", 0.07, 0.07, 0.42, (sx * 0.12, 0.01, 0.73), M["carbon"], verts=12),
            ring("cuissetrim", 0.093, 0.01, (sx * 0.12, 0, 0.9), M["bronze"]),
            cyl("piston", 0.012, 0.012, 0.36, (sx * 0.12 + sx * 0.06, 0.06, 0.74), M["steel"], verts=8),
        ]
        group(parts, f"ThighMesh{side}", thigh)
        shin = pivot(f"Shin{side}", (sx * 0.12, 0, 0.54), thigh)
        parts = [
            ball("knee", (0.085, 0.08, 0.07), (sx * 0.12, -0.035, 0.54), M["steel"]),
            ring("kneetrim", 0.07, 0.01, (sx * 0.12, -0.05, 0.54), M["bronze"], rot=(math.pi / 2, 0, 0)),
            cyl("greave", 0.07, 0.085, 0.4, (sx * 0.12, -0.005, 0.32), M["steel"]),
            box("greaveridge", (0.02, 0.03, 0.36), (sx * 0.12, -0.085, 0.32), M["bronze"]),
            cyl("calfpiston", 0.014, 0.014, 0.38, (sx * 0.12, 0.08, 0.33), M["carbon"], verts=8),
            box("sabaton", (0.13, 0.27, 0.08), (sx * 0.12, -0.06, 0.05), M["steel"], bevel=0.02),
            box("toe", (0.1, 0.08, 0.06), (sx * 0.12, -0.2, 0.04), M["steel"], rot=(0.3, 0, 0), bevel=0.015),
            box("heel", (0.1, 0.06, 0.06), (sx * 0.12, 0.07, 0.05), M["carbon"]),
        ]
        group(parts, f"ShinMesh{side}", shin)

    # fauld (the skirt of plates), belt and tabard on the hips
    parts = []
    for k, z in enumerate((1.0, 0.94, 0.88)):
        r = 0.2 + k * 0.012
        parts.append(cyl(f"lame{k}", r - 0.02, r, 0.08, (0, 0, z), M["steel"], verts=24, caps=False))
        parts.append(ring(f"lametrim{k}", r, 0.008, (0, 0, z - 0.04), M["bronze"]))
    parts.append(cyl("belt", 0.205, 0.205, 0.05, (0, 0, 1.06), M["carbon"], verts=24))
    parts.append(box("buckle", (0.08, 0.02, 0.06), (0, -0.21, 1.06), M["bronze"]))
    for y, nm in ((-0.215, "tabardF"), (0.215, "tabardB")):
        bpy.ops.mesh.primitive_grid_add(x_subdivisions=8, y_subdivisions=10, size=1)
        t = bpy.context.object
        t.name = nm
        for v in t.data.vertices:
            x, yy = v.co.x, v.co.y
            v.co = Vector((x * 0.3, 0, (yy + 0.5) * 0.62))
            if yy < -0.45:  # a ragged hem
                v.co.z -= 0.05 * (1 + math.sin(x * 37)) * 0.8
        t.location = (0, y, 0.43)
        t.rotation_euler = (0.04 * (1 if y < 0 else -1), 0, 0)
        bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
        sol = t.modifiers.new("s", "SOLIDIFY")
        sol.thickness = 0.012
        finish(t, M["cloth"])
        parts.append(t)
    group(parts, "HipsMesh", hips)

    torso = pivot("Torso", (0, 0, 1.08), hips)
    parts = [
        ball("cuirass", (0.25, 0.18, 0.3), (0, 0, 1.36), M["steel"], segs=28, rings=16),
        box("keel", (0.025, 0.04, 0.42), (0, -0.175, 1.32), M["steel"], bevel=0.01),
        ball("plackart", (0.22, 0.16, 0.13), (0, -0.01, 1.14), M["steel"]),
        ring("necktrim", 0.13, 0.016, (0, 0, 1.6), M["bronze"]),
        ring("waisttrim", 0.2, 0.012, (0, 0, 1.1), M["bronze"]),
        cyl("corering", 0.075, 0.075, 0.03, (0, -0.19, 1.38), M["bronze"], rot=(math.pi / 2, 0, 0), verts=24),
        box("backpack", (0.32, 0.14, 0.34), (0, 0.2, 1.38), M["carbon"], bevel=0.02),
        cyl("exhaustL", 0.035, 0.03, 0.2, (0.1, 0.28, 1.5), M["steel"], verts=12),
        cyl("exhaustR", 0.035, 0.03, 0.2, (-0.1, 0.28, 1.5), M["steel"], verts=12),
    ]
    for k in range(4):  # vents on the reactor pack
        parts.append(box(f"vent{k}", (0.24, 0.01, 0.02), (0, 0.275, 1.28 + k * 0.045), M["steel"]))
    for k in range(5):  # the cable spine down the back
        parts.append(cyl(f"spine{k}", 0.03, 0.03, 0.04, (0, 0.17, 1.12 + k * 0.05), M["carbon"], verts=10))
    group(parts, "TorsoMesh", torso)
    core = cyl("Core", 0.055, 0.055, 0.03, (0, -0.2, 1.38), M["glow"], rot=(math.pi / 2, 0, 0), verts=24)
    for m in list(core.modifiers):
        bpy.context.view_layer.objects.active = core
        bpy.ops.object.modifier_apply(modifier=m.name)
    attach(core, torso)
    rune = [
        box("runeV", (0.012, 0.01, 0.22), (0, -0.19, 1.27), M["glow"], bevel=0),
        box("runeH", (0.16, 0.01, 0.012), (0, -0.175, 1.3), M["glow"], bevel=0),
    ]
    group(rune, "Rune", torso)

    # neck with pistons, then the great-helm
    neck = [cyl("neck", 0.06, 0.07, 0.1, (0, 0, 1.64), M["carbon"], verts=14)]
    for sx in (1, -1):
        neck.append(cyl(f"neckpiston{sx}", 0.01, 0.01, 0.12, (sx * 0.06, -0.02, 1.64), M["steel"], verts=8))
    group(neck, "NeckMesh", torso)
    head = pivot("Head", (0, 0, 1.66), torso)
    helm = [
        cyl("helm", 0.135, 0.125, 0.27, (0, 0, 1.82), M["steel"], verts=28, bevel=0.01),
        ball("dome", (0.135, 0.135, 0.09), (0, 0, 1.955), M["steel"], segs=28, rings=10, cut=1),
        ring("brow", 0.136, 0.012, (0, 0, 1.9), M["bronze"], segs=32),
        ring("chin", 0.128, 0.01, (0, 0, 1.69), M["bronze"], segs=32),
        box("visorframe", (0.2, 0.02, 0.05), (0, -0.128, 1.85), M["carbon"], bevel=0.004),
        box("noseframe", (0.05, 0.02, 0.14), (0, -0.128, 1.77), M["carbon"], bevel=0.004),
    ]
    for k in range(5):  # breaths: rows of small holes, as a strip of bars
        helm.append(box(f"breath{k}", (0.008, 0.012, 0.05), (0.05 + k * 0.012, -0.125, 1.74), M["carbon"], bevel=0))
    # the crest: a fin from brow to nape
    bpy.ops.mesh.primitive_cylinder_add(vertices=24, radius=0.16, depth=0.016, location=(0, 0.0, 1.88), rotation=(0, math.pi / 2, 0))
    fin = bpy.context.object
    bm = bmesh.new()
    bm.from_mesh(fin.data)
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.x < 0.04], context="VERTS")
    bm.to_mesh(fin.data)
    bm.free()
    finish(fin, M["bronze"], bevel=0.004)
    fin.name = "crest"
    helm.append(fin)
    group(helm, "HelmMesh", head)
    visor = [
        box("visorH", (0.17, 0.02, 0.022), (0, -0.137, 1.85), M["glow"], bevel=0),
        box("visorV", (0.024, 0.02, 0.11), (0, -0.137, 1.78), M["glow"], bevel=0),
    ]
    group(visor, "Visor", head)

    # arms: pauldrons, rerebrace, couter, vambrace, gauntlet
    for side, sx in (("L", 1), ("R", -1)):
        sh = pivot(f"Shoulder{side}", (sx * 0.28, 0, 1.5), torso)
        parts = [ball("joint", (0.07, 0.07, 0.07), (sx * 0.28, 0, 1.5), M["carbon"], segs=14, rings=8)]
        for k in range(3):
            parts.append(ball(f"pauldron{k}", (0.14 - k * 0.012, 0.13 - k * 0.01, 0.1), (sx * (0.3 + k * 0.02), 0, 1.56 - k * 0.07),
                              M["steel"], segs=22, rings=10, rot=(0, sx * -0.45, 0), cut=1))
            parts.append(ring(f"ptrim{k}", 0.12 - k * 0.01, 0.009, (sx * (0.31 + k * 0.02), 0, 1.53 - k * 0.07), M["bronze"],
                              rot=(0, sx * -0.45, 0)))
        group(parts, f"PauldronMesh{side}", sh)
        arm = pivot(f"Arm{side}", (sx * 0.3, 0, 1.47), sh)
        parts = [
            cyl("rerebrace", 0.062, 0.058, 0.24, (sx * 0.31, 0, 1.33), M["steel"]),
            cyl("bicep", 0.045, 0.045, 0.26, (sx * 0.31, 0.01, 1.33), M["carbon"], verts=10),
        ]
        group(parts, f"ArmMesh{side}", arm)
        fore = pivot(f"Fore{side}", (sx * 0.31, 0, 1.2), arm)
        parts = [
            ball("couter", (0.07, 0.065, 0.06), (sx * 0.31, 0.0, 1.2), M["steel"]),
            ring("coutertrim", 0.06, 0.008, (sx * 0.31, 0, 1.2), M["bronze"], rot=(0, math.pi / 2, 0)),
            cyl("vambrace", 0.055, 0.065, 0.24, (sx * 0.31, 0, 1.06), M["steel"]),
            cyl("forepiston", 0.01, 0.01, 0.24, (sx * 0.31 + sx * 0.05, 0.03, 1.07), M["steel"], verts=8),
        ]
        group(parts, f"ForeMesh{side}", fore)
        hand = pivot(f"Hand{side}", (sx * 0.31, 0, 0.94), fore)
        parts = [
            cyl("cuff", 0.07, 0.05, 0.06, (sx * 0.31, 0, 0.92), M["steel"]),
            box("fist", (0.08, 0.1, 0.1), (sx * 0.31, -0.01, 0.85), M["steel"], bevel=0.02),
            box("knuckles", (0.085, 0.03, 0.08), (sx * 0.31, -0.06, 0.84), M["bronze"], bevel=0.01),
        ]
        group(parts, f"HandMesh{side}", hand)
        if side == "L":
            # a kite shield strapped to the left forearm, facing out
            bpy.ops.mesh.primitive_circle_add(vertices=24, radius=1, fill_type="NGON", location=(0, 0, 0))
            sh_obj = bpy.context.object
            for v in sh_obj.data.vertices:
                x, y = v.co.x, v.co.y
                if y < 0:
                    x *= 1 + y  # taper to a point
                    y *= 1.6
                v.co = Vector((0, x * 0.2, y * 0.2 + 0.02))
            sh_obj.location = (sx * 0.39, -0.04, 1.06)
            bpy.ops.object.transform_apply(location=False)
            s = sh_obj.modifiers.new("s", "SOLIDIFY")
            s.thickness = 0.03
            finish(sh_obj, M["steel"], bevel=0.01)
            sh_obj.name = "shield"
            rim = sh_obj.copy()
            rim.data = sh_obj.data.copy()
            bpy.context.collection.objects.link(rim)
            rim.scale = (1.0, 1.08, 1.08)
            rim.location.x += sx * -0.008
            rim.data.materials.clear()
            rim.data.materials.append(M["bronze"])
            stripe = box("shieldrune", (0.012, 0.03, 0.3), (sx * 0.408, -0.04, 1.03), M["glow"], bevel=0)
            group([rim], "ShieldRim", fore)
            group([sh_obj], "Shield", fore)
            group([stripe], "ShieldRune", fore)

    # the five tools, all in the right hand; each points forward (-y) so a
    # forearm raised 90 degrees holds it upright
    hand = bpy.data.objects["HandR"]
    hx, hz = -0.31, 0.85
    props = {
        "clipboard": [
            box("slate", (0.02, 0.22, 0.3), (hx - 0.05, -0.1, hz + 0.12), M["carbon"], bevel=0.008),
            box("slateframe", (0.024, 0.23, 0.02), (hx - 0.05, -0.1, hz + 0.27), M["bronze"]),
            box("slatescreen", (0.006, 0.18, 0.24), (hx - 0.062, -0.1, hz + 0.12), M["glow"], bevel=0),
        ],
        "brush": [
            cyl("haft", 0.016, 0.016, 0.9, (hx, -0.2, hz), M["wood"], rot=(math.pi / 2, 0, 0), verts=10),
            cyl("ferrule", 0.028, 0.02, 0.08, (hx, -0.66, hz), M["bronze"], rot=(math.pi / 2, 0, 0), verts=14),
            cyl("bristles", 0.03, 0.002, 0.2, (hx, -0.8, hz), M["glow"], rot=(math.pi / 2, 0, 0), verts=14, bevel=0),
            cyl("pommel", 0.026, 0.026, 0.04, (hx, 0.25, hz), M["bronze"], rot=(math.pi / 2, 0, 0), verts=12),
        ],
        "wrench": [
            box("shaft", (0.04, 0.72, 0.022), (hx, -0.24, hz), M["steel"], bevel=0.008),
            ring("jaw", 0.075, 0.03, (hx, -0.66, hz), M["steel"], rot=(0, math.pi / 2, 0), arc=math.radians(290)),
            box("grip", (0.05, 0.18, 0.03), (hx, 0.0, hz), M["carbon"], bevel=0.01),
            box("wrenchrune", (0.006, 0.5, 0.008), (hx, -0.28, hz + 0.013), M["glow"], bevel=0),
        ],
        "magnifier": [
            cyl("handle", 0.022, 0.018, 0.26, (hx, -0.12, hz), M["wood"], rot=(math.pi / 2, 0, 0), verts=12),
            ring("lensring", 0.12, 0.016, (hx, -0.37, hz), M["bronze"], rot=(0, math.pi / 2, 0)),
            ring("lensglow", 0.105, 0.005, (hx, -0.37, hz), M["glow"], rot=(0, math.pi / 2, 0)),
            cyl("lens", 0.108, 0.108, 0.012, (hx, -0.37, hz), M["glass"], rot=(0, math.pi / 2, 0), verts=24, bevel=0),
        ],
        "book": [
            box("codex", (0.07, 0.22, 0.28), (hx - 0.03, -0.1, hz + 0.1), M["cloth"], bevel=0.01),
            box("pages", (0.06, 0.2, 0.26), (hx - 0.031, -0.105, hz + 0.1), M["stone"]),
            box("clasp", (0.074, 0.03, 0.06), (hx - 0.03, -0.215, hz + 0.1), M["bronze"]),
            box("bookrune", (0.004, 0.12, 0.012), (hx - 0.067, -0.1, hz + 0.16), M["glow"], bevel=0),
        ],
    }
    for name, parts in props.items():
        group(parts, f"Prop_{name}", hand)
    return root


# --- the drone ---------------------------------------------------------------

def drone(M):
    root = pivot("Drone", (0, 0, 0))
    shell = []
    for cut, z in ((1, 0.012), (-1, -0.012)):
        shell.append(ball(f"shell{cut}", (0.16, 0.16, 0.15), (0, 0, z), M["steel"], segs=28, rings=14, cut=cut))
    shell.append(cyl("eyecup", 0.07, 0.06, 0.05, (0, -0.15, 0.0), M["carbon"], rot=(math.pi / 2, 0, 0), verts=20))
    for sx in (1, -1):
        shell.append(box(f"fin{sx}", (0.12, 0.08, 0.012), (sx * 0.2, 0.02, 0.0), M["bronze"], rot=(0, sx * 0.25, 0), bevel=0.01))
        shell.append(cyl(f"thruster{sx}", 0.03, 0.022, 0.05, (sx * 0.15, 0.06, -0.06), M["carbon"], verts=12))
    shell.append(cyl("antenna", 0.005, 0.003, 0.12, (0.05, 0.04, 0.2), M["steel"], verts=6))
    group(shell, "Shell", root)
    group([ring("ring", 0.162, 0.008, (0, 0, 0), M["glow"], segs=36)], "Ring", root)
    group([ball("eye", (0.045, 0.02, 0.045), (0, -0.172, 0), M["glow"], segs=16, rings=8)], "Eye", root)
    return root


# --- the projector base ------------------------------------------------------

def base(M):
    root = pivot("Base", (0, 0, 0))
    parts = [
        cyl("plinth", 0.5, 0.42, 0.42, (0, 0, 0.21), M["stone"], verts=8, bevel=0.02),
        cyl("cap", 0.38, 0.4, 0.08, (0, 0, 0.46), M["steel"], verts=8, bevel=0.01),
        cyl("emitter", 0.12, 0.16, 0.1, (0, 0, 0.55), M["carbon"], verts=16),
    ]
    for k in range(4):
        a = k * math.pi / 2 + math.pi / 4
        parts.append(box(f"pylon{k}", (0.06, 0.06, 0.34), (math.cos(a) * 0.33, math.sin(a) * 0.33, 0.67), M["bronze"],
                         rot=(0, 0, a), bevel=0.01))
    group(parts, "Plinth", root)
    glow = [ring("channel", 0.43, 0.012, (0, 0, 0.3), M["glow"], segs=8)]
    glow.append(ring("lens", 0.1, 0.02, (0, 0, 0.6), M["glow"], segs=20))
    for k in range(4):
        a = k * math.pi / 2 + math.pi / 4
        glow.append(ball(f"tip{k}", (0.03, 0.03, 0.03), (math.cos(a) * 0.33, math.sin(a) * 0.33, 0.86), M["glow"], segs=10, rings=6))
    group(glow, "Glow", root)
    return root


# --- export and preview ------------------------------------------------------

def export(name):
    bpy.ops.object.select_all(action="SELECT")
    OUT.mkdir(parents=True, exist_ok=True)
    path = OUT / f"{name}.glb"
    bpy.ops.export_scene.gltf(filepath=str(path), export_format="GLB", use_selection=True, export_apply=True,
                              export_yup=True, export_animations=False, export_extras=False)
    tris = sum(len(p.vertices) - 2 for o in bpy.data.objects if o.type == "MESH" for p in o.data.polygons)
    print(f"wrote {path.name}: {path.stat().st_size // 1024} KB, ~{tris} triangles")


def preview(name, folder, height):
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = 24
    scene.render.resolution_x = 560
    scene.render.resolution_y = 700
    world = bpy.data.worlds.new("w")
    world.use_nodes = True
    world.node_tree.nodes["Background"].inputs[0].default_value = (0.09, 0.07, 0.06, 1)
    world.node_tree.nodes["Background"].inputs[1].default_value = 1.0
    scene.world = world
    for loc, energy, colour in (((2, -3, 3), 900, (1, 0.75, 0.5)), ((-3, -1, 2), 400, (0.6, 0.75, 1)), ((0, 3, 3), 600, (1, 1, 1))):
        l = bpy.data.lights.new("l", "AREA")
        l.energy = energy
        l.size = 2
        l.color = colour
        o = bpy.data.objects.new("l", l)
        o.location = loc
        o.rotation_euler = (Vector((0, 0, height / 2)) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
        scene.collection.objects.link(o)
    cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
    scene.collection.objects.link(cam)
    scene.camera = cam
    shots = []
    for k, angle in enumerate((0, 0.7)):
        d = height * 2.1
        cam.location = (math.sin(angle) * -d * -1, -math.cos(angle) * d, height * 0.55)
        target = Vector((0, 0, height * 0.5))
        cam.rotation_euler = (target - cam.location).to_track_quat("-Z", "Y").to_euler()
        out = Path(folder) / f"{name}-{k}.png"
        scene.render.filepath = str(out)
        bpy.ops.render.render(write_still=True)
        shots.append(out)
    print("preview", *shots)


def main():
    args = sys.argv[1:]
    folder = args[args.index("--preview") + 1] if "--preview" in args else None
    for name, build, height in (("knight", knight, 2.0), ("drone", drone, 0.45), ("tesseract-base", base, 0.9)):
        reset()
        M = mats()
        build(M)
        export(name)
        if folder:
            preview(name, folder, height)


if __name__ == "__main__":
    main()
