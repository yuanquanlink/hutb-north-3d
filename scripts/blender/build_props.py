"""
Blender 4.5.9 LTS headless generator for photorealistic campus props & vehicles:
  - lamp_double.glb: Vintage campus double-lantern avenue lamp (octagonal base, fluted pole, twin scrolled arms, caged brass lanterns, warm glass)
  - bench_park.glb: Cast-iron scrolled legs & warm wood slat park bench
  - sedan_hero.glb: Beveled modern sedan with recessed tinted cabin, mirrors, headlights, taillights, alloy rims + tires
  - boulder_bank.glb: Displaced mossy lakeside granite rock cluster
"""
import math
import os
import random
import bpy
import bmesh
from mathutils import Vector

PROJ = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
TEX = os.path.join(PROJ, "public", "textures")
OUT = os.path.join(PROJ, "public", "models")
os.makedirs(OUT, exist_ok=True)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def make_pbr(name, color=(0.8, 0.8, 0.8, 1.0), rough=0.5, metal=0.0, emission=None, emit_str=0.0):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = color
    bsdf.inputs["Roughness"].default_value = rough
    bsdf.inputs["Metallic"].default_value = metal
    if emission is not None:
        bsdf.inputs["Emission Color"].default_value = emission
        bsdf.inputs["Emission Strength"].default_value = emit_str
    return mat


def join_by_material():
    by_mat = {}
    for obj in list(bpy.context.scene.objects):
        if obj.type != "MESH":
            continue
        mat = obj.data.materials[0] if obj.data.materials else None
        key = mat.name if mat else "__none__"
        by_mat.setdefault(key, []).append(obj)
    bpy.ops.object.select_all(action="DESELECT")
    for key, objs in by_mat.items():
        if len(objs) <= 1:
            continue
        for o in objs:
            o.select_set(True)
        bpy.context.view_layer.objects.active = objs[0]
        bpy.ops.object.join()
        objs[0].name = f"Merged_{key}"
        bpy.ops.object.select_all(action="DESELECT")


def export_glb(filename):
    join_by_material()
    fp = os.path.join(OUT, filename)
    bpy.ops.export_scene.gltf(
        filepath=fp,
        export_format="GLB",
        export_apply=True,
        export_normals=True,
        export_materials="EXPORT",
        export_yup=True,
    )
    print(f"Exported {filename} => {os.path.getsize(fp)//1024} KB")


def add_box(name, size, loc, mat, rot=(0, 0, 0), bevel=0.0):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=loc, rotation=rot)
    o = bpy.context.active_object
    o.name = name
    o.scale = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if bevel > 0:
        mod = o.modifiers.new("Bevel", "BEVEL")
        mod.width = bevel
        mod.segments = 2
        bpy.ops.object.modifier_apply(modifier="Bevel")
    o.data.materials.append(mat)
    return o


def build_lamp_double():
    clear_scene()
    iron = make_pbr("CastIron", color=(0.08, 0.085, 0.095, 1.0), rough=0.38, metal=0.76)
    glass = make_pbr("WarmLanternGlass", color=(1.0, 0.88, 0.62, 1.0), rough=0.18, emission=(1.0, 0.72, 0.34, 1.0), emit_str=4.0)

    # Molded octagonal pedestal base
    bpy.ops.mesh.primitive_cylinder_add(vertices=8, radius=0.28, depth=0.18, location=(0, 0, 0.09))
    bpy.context.active_object.data.materials.append(iron)
    bpy.ops.mesh.primitive_cylinder_add(vertices=8, radius=0.20, depth=0.68, location=(0, 0, 0.50))
    bpy.context.active_object.data.materials.append(iron)
    bpy.ops.mesh.primitive_cone_add(vertices=8, radius1=0.22, radius2=0.11, depth=0.24, location=(0, 0, 0.96))
    bpy.context.active_object.data.materials.append(iron)

    # Fluted tapering pole
    bpy.ops.mesh.primitive_cone_add(vertices=10, radius1=0.095, radius2=0.062, depth=3.45, location=(0, 0, 2.72))
    bpy.context.active_object.data.materials.append(iron)
    bpy.ops.mesh.primitive_uv_sphere_add(segments=10, ring_count=6, radius=0.095, location=(0, 0, 4.52))
    bpy.context.active_object.data.materials.append(iron)

    # Twin curved bracket arms + caged tapered lantern heads (along Y in Blender -> Z in Three.js)
    for side in (-1, 1):
        cd = bpy.data.curves.new(f"Arm_{side}", "CURVE")
        cd.dimensions = "3D"
        cd.bevel_depth = 0.036
        sp = cd.splines.new("NURBS")
        pts = [
            Vector((0, 0, 4.08)),
            Vector((0, side * 0.34, 4.24)),
            Vector((0, side * 0.72, 4.18)),
        ]
        sp.points.add(len(pts) - 1)
        for pi, p in enumerate(pts):
            sp.points[pi].co = (p.x, p.y, p.z, 1.0)
        sp.use_endpoint_u = True
        ao = bpy.data.objects.new(f"Arm_{side}", cd)
        ao.data.materials.append(iron)
        bpy.context.collection.objects.link(ao)
        bpy.context.view_layer.objects.active = ao
        ao.select_set(True)
        bpy.ops.object.convert(target="MESH")
        ao.select_set(False)

        ly = side * 0.72
        # Bottom collar
        bpy.ops.mesh.primitive_cone_add(vertices=6, radius1=0.08, radius2=0.16, depth=0.12, location=(0, ly, 4.22))
        bpy.context.active_object.data.materials.append(iron)
        # Warm glowing hexagonal frosted glass lantern core
        bpy.ops.mesh.primitive_cone_add(vertices=6, radius1=0.135, radius2=0.185, depth=0.46, location=(0, ly, 4.50))
        go = bpy.context.active_object
        go.name = f"LanternGlow_{side}"
        go.data.materials.append(glass)
        # Corner cage bars
        for c in range(6):
            ca = (c / 6.0) * math.tau
            add_box(f"Cage_{side}_{c}", (0.018, 0.018, 0.48), (math.cos(ca) * 0.165, ly + math.sin(ca) * 0.165, 4.50), iron)
        # Flared top cap & finial
        bpy.ops.mesh.primitive_cone_add(vertices=6, radius1=0.25, radius2=0.05, depth=0.18, location=(0, ly, 4.82))
        bpy.context.active_object.data.materials.append(iron)
        bpy.ops.mesh.primitive_uv_sphere_add(segments=8, ring_count=6, radius=0.045, location=(0, ly, 4.94))
        bpy.context.active_object.data.materials.append(iron)

    export_glb("lamp_double.glb")


def build_bench_park():
    clear_scene()
    iron = make_pbr("BenchIron", color=(0.11, 0.12, 0.13, 1.0), rough=0.42, metal=0.72)
    wood = make_pbr("BenchWood", color=(0.36, 0.21, 0.11, 1.0), rough=0.72)
    for sx in (-0.82, 0.82):
        add_box(f"LegF_{sx}", (0.06, 0.07, 0.44), (sx, -0.22, 0.22), iron, bevel=0.01)
        add_box(f"LegB_{sx}", (0.06, 0.07, 0.86), (sx, 0.22, 0.42), iron, rot=(0.16, 0, 0), bevel=0.01)
        add_box(f"SeatArm_{sx}", (0.06, 0.50, 0.05), (sx, 0.0, 0.43), iron, bevel=0.01)
        add_box(f"Elbow_{sx}", (0.06, 0.46, 0.05), (sx, -0.02, 0.62), iron, bevel=0.01)
    for i in range(4):
        add_box(f"SlatS_{i}", (1.92, 0.095, 0.036), (0, -0.22 + i * 0.13, 0.46), wood, bevel=0.008)
    for i in range(3):
        add_box(f"SlatB_{i}", (1.92, 0.036, 0.095), (0, 0.24 + i * 0.022, 0.60 + i * 0.125), wood, rot=(0.16, 0, 0), bevel=0.008)
    export_glb("bench_park.glb")


def build_sedan_hero():
    clear_scene()
    body_mat = make_pbr("CarPaint", color=(0.82, 0.84, 0.88, 1.0), rough=0.22, metal=0.68)
    glass_mat = make_pbr("CarGlass", color=(0.06, 0.10, 0.15, 1.0), rough=0.06, metal=0.82)
    tire_mat = make_pbr("CarTire", color=(0.06, 0.06, 0.07, 1.0), rough=0.88)
    rim_mat = make_pbr("AlloyRim", color=(0.72, 0.75, 0.78, 1.0), rough=0.24, metal=0.88)
    head_mat = make_pbr("HeadLED", color=(1, 0.98, 0.92, 1), rough=0.1, emission=(1.0, 0.94, 0.78, 1), emit_str=3.0)
    tail_mat = make_pbr("TailLED", color=(0.85, 0.06, 0.06, 1), rough=0.1, emission=(1.0, 0.12, 0.08, 1), emit_str=3.0)

    # Lower body silhouette (forward = +Y in Blender -> -Z in glTF? Wait: rotated cleanly in Traffic.ts)
    bm = bmesh.new()
    # Profile vertices on YZ plane extruded along X
    prof = [
        (-2.22, 0.30), (-2.30, 0.56), (-2.12, 0.84), (-1.45, 0.90),
        (-0.88, 1.38), (0.62, 1.38), (1.30, 0.86), (2.14, 0.76),
        (2.32, 0.52), (2.18, 0.30),
    ]
    w = 0.88
    left = [bm.verts.new((-w, y, z)) for y, z in prof]
    right = [bm.verts.new((w, y, z)) for y, z in prof]
    bm.faces.new(left)
    bm.faces.new(list(reversed(right)))
    for i in range(len(prof)):
        i2 = (i + 1) % len(prof)
        f = bm.faces.new((left[i], right[i], right[i2], left[i2]))
        f.smooth = True
    cm = bpy.data.meshes.new("SedanBody")
    bm.to_mesh(cm)
    bm.free()
    car = bpy.data.objects.new("SedanBody", cm)
    car.data.materials.append(body_mat)
    bev = car.modifiers.new("Bevel", "BEVEL")
    bev.width = 0.08
    bev.segments = 2
    bpy.context.collection.objects.link(car)
    bpy.context.view_layer.objects.active = car
    bpy.ops.object.modifier_apply(modifier="Bevel")

    # Tinted cabin glass shell slightly proud
    bm2 = bmesh.new()
    gprof = [(-1.38, 0.91), (-0.82, 1.33), (0.56, 1.33), (1.18, 0.88)]
    gl = [bm2.verts.new((-0.82, y, z)) for y, z in gprof]
    gr = [bm2.verts.new((0.82, y, z)) for y, z in gprof]
    bm2.faces.new(gl)
    bm2.faces.new(list(reversed(gr)))
    for i in range(len(gprof)):
        i2 = (i + 1) % len(gprof)
        bm2.faces.new((gl[i], gr[i], gr[i2], gl[i2]))
    gm = bpy.data.meshes.new("SedanGlass")
    bm2.to_mesh(gm)
    bm2.free()
    go = bpy.data.objects.new("SedanGlass", gm)
    go.data.materials.append(glass_mat)
    bpy.context.collection.objects.link(go)

    # 4 rubber tires + alloy rims
    for wx in (-0.86, 0.86):
        for wy in (-1.34, 1.38):
            bpy.ops.mesh.primitive_cylinder_add(vertices=16, radius=0.33, depth=0.24, location=(wx, wy, 0.33), rotation=(0, math.pi * 0.5, 0))
            bpy.context.active_object.data.materials.append(tire_mat)
            bpy.ops.mesh.primitive_cylinder_add(vertices=12, radius=0.20, depth=0.26, location=(wx, wy, 0.33), rotation=(0, math.pi * 0.5, 0))
            bpy.context.active_object.data.materials.append(rim_mat)

    # Headlights & taillights + mirrors
    for sx in (-0.58, 0.58):
        add_box(f"Head_{sx}", (0.34, 0.08, 0.12), (sx, 2.24, 0.56), head_mat, bevel=0.02)
        add_box(f"Tail_{sx}", (0.40, 0.08, 0.12), (sx, -2.24, 0.62), tail_mat, bevel=0.02)
        add_box(f"Mirror_{sx}", (0.18, 0.10, 0.08), (sx * 1.62, 0.72, 0.94), body_mat, bevel=0.02)

    export_glb("sedan_hero.glb")


def build_boulder_bank():
    """Displaced natural mossy lakeside boulder cluster."""
    clear_scene()
    rock = make_pbr("BankRock", color=(0.34, 0.35, 0.32, 1.0), rough=0.88)
    rng = random.Random(515)
    for i, (ox, oy, oz, sc) in enumerate([
        (0, 0, 0.25, (1.4, 0.95, 0.72)),
        (1.1, 0.35, 0.16, (0.85, 0.70, 0.52)),
        (-0.95, -0.25, 0.12, (0.72, 0.65, 0.42)),
    ]):
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=1.0, location=(ox, oy, oz))
        b = bpy.context.active_object
        for v in b.data.vertices:
            n = 1.0 + rng.uniform(-0.18, 0.18)
            v.co.x *= sc[0] * n
            v.co.y *= sc[1] * n
            v.co.z *= sc[2] * n
            if v.co.z < -0.18:
                v.co.z = -0.18
        for p in b.data.polygons:
            p.use_smooth = True
        b.data.materials.append(rock)
    export_glb("boulder_bank.glb")


if __name__ == "__main__":
    build_lamp_double()
    build_bench_park()
    build_sedan_hero()
    build_boulder_bank()
    print("ALL PROPS GLBs EXPORTED!")
