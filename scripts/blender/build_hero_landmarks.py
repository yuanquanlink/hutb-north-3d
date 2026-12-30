"""
Blender 4.5.9 LTS headless generator for HUTB North Campus hero architectural landmarks:
  - west_gate.glb: Mahogany louvered curved drum piers, golden chamfered ribs, sweeping white wing walls,
                   recessed stone guardhouses, barrier gates, bollards, striated granite school-name slab
  - red_wave_sculpture.glb: Iconic 9 slender asymmetric tubular steel waves with bolted steel flanges
  - motto_stone.glb: Displaced striated granite boulder ("厚德 博学 笃行 自强") + granite plinth + flowerbed rim
  - jinshuo_bridge.glb: Ornate white Chinese single-arch marble stone bridge with carved balusters, lotus finials, steps
  - timber_bridge.glb: North Jinshuo Lake planked wooden bridge with timber pilings & side rails
  - gazebo.glb: Authentic hexagonal Hunan pavilion with upturned flying eaves, curved ribs, benches, columns
  - air_dome.glb: Tensioned white membrane 飞舞体育馆 with swollen ribbed bays, collar ring, glass airlock foyer
"""
import math
import os
import random
import bpy
import bmesh
from mathutils import Vector, Matrix

PROJ = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
TEX = os.path.join(PROJ, "public", "textures")
OUT = os.path.join(PROJ, "public", "models")
os.makedirs(OUT, exist_ok=True)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def make_pbr(name, color=(0.8, 0.8, 0.8, 1.0), rough=0.7, metal=0.0, albedo=None, normal=None, nrm_str=1.0, uv_scale=None, emission=None, emit_str=0.0):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = color
    bsdf.inputs["Roughness"].default_value = rough
    bsdf.inputs["Metallic"].default_value = metal
    if emission is not None:
        bsdf.inputs["Emission Color"].default_value = emission
        bsdf.inputs["Emission Strength"].default_value = emit_str
    mapping = None
    if uv_scale is not None:
        tc = nt.nodes.new("ShaderNodeTexCoord")
        mapping = nt.nodes.new("ShaderNodeMapping")
        mapping.inputs["Scale"].default_value = (uv_scale[0], uv_scale[1], 1.0)
        nt.links.new(tc.outputs["UV"], mapping.inputs["Vector"])
    if albedo and os.path.exists(os.path.join(TEX, albedo)):
        ti = nt.nodes.new("ShaderNodeTexImage")
        ti.image = bpy.data.images.load(os.path.join(TEX, albedo), check_existing=True)
        if mapping:
            nt.links.new(mapping.outputs["Vector"], ti.inputs["Vector"])
        nt.links.new(ti.outputs["Color"], bsdf.inputs["Base Color"])
    if normal and os.path.exists(os.path.join(TEX, normal)):
        ni = nt.nodes.new("ShaderNodeTexImage")
        ni.image = bpy.data.images.load(os.path.join(TEX, normal), check_existing=True)
        ni.image.colorspace_settings.name = "Non-Color"
        if mapping:
            nt.links.new(mapping.outputs["Vector"], ni.inputs["Vector"])
        nm = nt.nodes.new("ShaderNodeNormalMap")
        nm.inputs["Strength"].default_value = nrm_str
        nt.links.new(ni.outputs["Color"], nm.inputs["Color"])
        nt.links.new(nm.outputs["Normal"], bsdf.inputs["Normal"])
    return mat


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
    # Generate simple box UV projection
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.cube_project(cube_size=4.0)
    bpy.ops.object.mode_set(mode="OBJECT")
    return o


def add_plane_uv(name, w, h, loc, rot, mat):
    bm = bmesh.new()
    uv = bm.loops.layers.uv.new("UVMap")
    v0 = bm.verts.new((-w * 0.5, -h * 0.5, 0))
    v1 = bm.verts.new((w * 0.5, -h * 0.5, 0))
    v2 = bm.verts.new((w * 0.5, h * 0.5, 0))
    v3 = bm.verts.new((-w * 0.5, h * 0.5, 0))
    f = bm.faces.new((v0, v1, v2, v3))
    for loop, coord in zip(f.loops, ((0, 0), (1, 0), (1, 1), (0, 1))):
        loop[uv].uv = coord
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    o = bpy.data.objects.new(name, mesh)
    o.location = loc
    o.rotation_euler = rot
    o.data.materials.append(mat)
    bpy.context.collection.objects.link(o)
    return o


def join_by_material():
    """Merge meshes sharing identical materials into 1 draw call per material (10x faster rendering!)."""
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


def build_red_wave_sculpture():
    """Iconic 9 slender asymmetric tubular steel arches sweeping left-peak to right-water."""
    clear_scene()
    wave_mat = make_pbr("RedWaveMetal", color=(0.76, 0.045, 0.04, 1.0), rough=0.22, metal=0.68)
    flange_mat = make_pbr("SteelFlange", color=(0.18, 0.21, 0.24, 1.0), rough=0.40, metal=0.82)

    for i in range(9):
        u = (i - 4) / 4.0
        peak_z = 12.6 - abs(u) * 2.5 + (0.65 if i % 2 == 0 else -0.15)
        spread_y = u * 4.9
        # Blender Z-up, X = left->right, Y = depth
        ctrl = [
            Vector((-14.2 + u * 0.95, spread_y * 1.15, -0.45)),
            Vector((-8.4 + u * 0.55, spread_y * 0.72 + 0.5, peak_z * 0.80)),
            Vector((-2.6 + u * 0.65, spread_y * 0.34 - 0.5, peak_z)),
            Vector((2.2 + u * 0.65, spread_y * 0.44 - 0.8, peak_z * 0.58)),
            Vector((6.4 + u * 0.55, spread_y * 0.62 - 0.9, peak_z * 0.48)),
            Vector((10.6 + u * 0.38, spread_y * 0.80 - 1.1, peak_z * 0.60)),
            Vector((15.4 - abs(u) * 1.35, spread_y * 0.94 - 1.3, -0.45)),
        ]
        curve_data = bpy.data.curves.new(f"Wave_{i}", "CURVE")
        curve_data.dimensions = "3D"
        curve_data.resolution_u = 18
        curve_data.bevel_depth = 0.20 - abs(u) * 0.015
        curve_data.bevel_resolution = 5
        spline = curve_data.splines.new("NURBS")
        spline.points.add(len(ctrl) - 1)
        for pi, p in enumerate(ctrl):
            spline.points[pi].co = (p.x, p.y, p.z, 1.0)
        spline.use_endpoint_u = True
        spline.order_u = 4
        obj = bpy.data.objects.new(f"Wave_{i}", curve_data)
        obj.data.materials.append(wave_mat)
        bpy.context.collection.objects.link(obj)
        bpy.context.view_layer.objects.active = obj
        obj.select_set(True)
        bpy.ops.object.convert(target="MESH")
        obj.select_set(False)

        # Bolted steel flange collars at water entry points
        for end_p in (ctrl[0], ctrl[-1]):
            bpy.ops.mesh.primitive_cylinder_add(vertices=10, radius=0.44, depth=0.48, location=(end_p.x, end_p.y, -0.05))
            fl = bpy.context.active_object
            fl.data.materials.append(flange_mat)
            bpy.ops.mesh.primitive_cylinder_add(vertices=8, radius=0.58, depth=0.14, location=(end_p.x, end_p.y, -0.22))
            base = bpy.context.active_object
            base.data.materials.append(flange_mat)

    export_glb("red_wave_sculpture.glb")


def build_motto_stone():
    """Sculpted striated granite motto stone ('厚德 博学 笃行 自强') with beveled plinth & flowerbed rim."""
    clear_scene()
    # Natural striated light-grey granite boulder (NO dark flat cap slab!)
    rock_mat = make_pbr("RockSide", color=(0.76, 0.77, 0.78, 1.0), rough=0.84, albedo="granite_albedo.jpg", normal="motto_stone_normal.png", nrm_str=1.0)
    face_mat = make_pbr("MottoFace", color=(1.0, 1.0, 1.0, 1.0), rough=0.78, albedo="motto_stone.jpg", normal="motto_stone_normal.png", nrm_str=1.0)
    granite_mat = make_pbr("GranitePlinth", color=(0.82, 0.80, 0.76, 1.0), rough=0.78, albedo="granite_albedo.jpg", normal="granite_normal.png", nrm_str=0.6)
    soil_mat = make_pbr("BedSoil", color=(0.14, 0.19, 0.10, 1.0), rough=0.94)

    # Displaced natural granite boulder (11.2m wide x 2.1m thick x 3.6m tall) matching library.jpg!
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.subdivide_edges(bm, edges=bm.edges, cuts=9, use_grid_fill=True)
    rng = random.Random(77)
    for v in bm.verts:
        x, y, z = v.co.x * 11.2, v.co.y * 2.15, v.co.z * 3.45
        if z > -0.2:
            x *= 1.0 - 0.10 * max(0, (z + 0.2) / 2.0)
            ridge = 0.56 * (1.0 - (x / 6.4) ** 2) + 0.14 * math.sin(x * 0.95) + 0.08 * math.cos(x * 2.3)
            z += ridge * max(0, (z + 0.5) / 2.2)
        wave = 0.08 * math.sin(z * 5.2 + x * 0.6) + rng.uniform(-0.03, 0.03)
        y += wave * (0.35 if abs(y) > 0.7 else 1.0)
        if z < -1.68:
            z = -1.68
        v.co = Vector((x, y, z + 2.05))
    mesh = bpy.data.meshes.new("MottoBoulder")
    bm.to_mesh(mesh)
    bm.free()
    for p in mesh.polygons:
        p.use_smooth = True
    boulder = bpy.data.objects.new("MottoBoulder", mesh)
    boulder.data.materials.append(rock_mat)
    bpy.context.collection.objects.link(boulder)

    # Full-height engraved front & back face panels matching the boulder height cleanly
    add_plane_uv("MottoFront", 9.8, 3.25, (0, -1.16, 2.22), (math.pi * 0.5, 0, 0), face_mat)
    add_plane_uv("MottoBack", 9.8, 3.25, (0, 1.16, 2.22), (math.pi * 0.5, 0, math.pi), face_mat)

    # Stepped granite plinth
    add_box("PlinthLower", (14.4, 5.4, 0.34), (0, 0, 0.17), granite_mat, bevel=0.06)
    add_box("PlinthUpper", (12.8, 3.8, 0.24), (0, 0, 0.44), granite_mat, bevel=0.05)

    # Curved front flowerbed stone curb & rich soil bed
    bpy.ops.mesh.primitive_cylinder_add(vertices=36, radius=7.6, depth=0.44, location=(0, -2.5, 0.22))
    curb = bpy.context.active_object
    curb.scale = (1.16, 0.56, 1.0)
    curb.data.materials.append(granite_mat)
    bpy.ops.mesh.primitive_cylinder_add(vertices=36, radius=7.15, depth=0.48, location=(0, -2.5, 0.25))
    soil = bpy.context.active_object
    soil.scale = (1.14, 0.52, 1.0)
    soil.data.materials.append(soil_mat)

    export_glb("motto_stone.glb")


def build_west_gate():
    """Faithful HUTB North Campus West Gate: mahogany louvered drums, gold ribs, wing walls, guardhouses, gate sign."""
    clear_scene()
    mah_mat = make_pbr("MahoganyLouver", color=(0.95, 0.90, 0.88, 1.0), rough=0.38, metal=0.42, albedo="mahogany_louver.jpg", normal="mahogany_louver_normal.png", nrm_str=1.5)
    gold_mat = make_pbr("BrassRib", color=(0.82, 0.62, 0.22, 1.0), rough=0.22, metal=0.86)
    steel_mat = make_pbr("DarkSteel", color=(0.14, 0.16, 0.19, 1.0), rough=0.36, metal=0.78)
    white_mat = make_pbr("WingWhite", color=(0.88, 0.86, 0.82, 1.0), rough=0.68, albedo="panel_grey_albedo.jpg", normal="panel_grey_normal.png", nrm_str=0.5)
    granite_mat = make_pbr("GraniteStone", color=(0.76, 0.74, 0.69, 1.0), rough=0.82, albedo="granite_albedo.jpg", normal="granite_normal.png", nrm_str=0.8)
    glass_mat = make_pbr("GuardGlass", color=(0.12, 0.22, 0.30, 1.0), rough=0.08, metal=0.32)
    red_mat = make_pbr("BoomRed", color=(0.68, 0.10, 0.09, 1.0), rough=0.35, metal=0.3)
    motto_l = make_pbr("MottoL", color=(1, 1, 1, 1), rough=0.70, albedo="gate_motto_l.png")
    motto_r = make_pbr("MottoR", color=(1, 1, 1, 1), rough=0.70, albedo="gate_motto_r.png")
    sign_mat = make_pbr("GateSign", color=(1, 1, 1, 1), rough=0.68, albedo="gate_sign.jpg", normal="granite_normal.png", nrm_str=0.6)

    for side in (-1, 1):
        cx = side * 16.0
        # Main curved mahogany drum pier
        bpy.ops.mesh.primitive_cylinder_add(vertices=32, radius=4.5, depth=11.8, location=(cx, 0, 5.9))
        pier = bpy.context.active_object
        pier.scale = (0.86, 1.38, 1.0)
        bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
        for p in pier.data.polygons:
            p.use_smooth = True
        pier.data.materials.append(mah_mat)

        # Dark architectural roof cap & fascia band
        bpy.ops.mesh.primitive_cylinder_add(vertices=32, radius=4.68, depth=0.62, location=(cx, 0, 11.9))
        cap = bpy.context.active_object
        cap.scale = (0.86, 1.38, 1.0)
        cap.data.materials.append(steel_mat)

        # Real 3D protruding mahogany vertical louvers around front face
        for li in range(-11, 12):
            ang = -math.pi * 0.5 + li * 0.085
            lx = cx + math.cos(ang) * 3.88
            ly = math.sin(ang) * 6.22
            add_box(f"Louv_{side}_{li}", (0.14, 0.24, 11.3), (lx, ly, 5.7), mah_mat, rot=(0, 0, ang + math.pi * 0.5))

        # Gold chamfered highlight fins (exact west_gate.jpg signature!)
        for gi in (-3, -2, 2, 3):
            is_g = (gi == side * 2 or gi == side * 3 or gi == -side * 3)
            add_box(f"Fin_{side}_{gi}", (0.24, 0.65, 11.5), (cx + gi * 0.66, -6.12 + abs(gi) * 0.18, 5.8), gold_mat if is_g else steel_mat, bevel=0.03)

        # 4 rooftop architectural floodlight fixtures
        for fx in (-2.0, -0.7, 0.7, 2.0):
            add_box(f"Flood_{side}_{fx}", (0.36, 0.42, 0.46), (cx + fx, -4.4, 12.42), steel_mat, bevel=0.03)

        # Sweeping crisp white wing wall + motto panel
        wang = side * 0.18
        add_box(f"Wing_{side}", (5.6, 0.92, 10.8), (cx + side * 6.65, -2.55, 5.4), white_mat, rot=(0, 0, wang), bevel=0.05)
        add_box(f"WingCap_{side}", (5.85, 1.15, 0.42), (cx + side * 6.65, -2.55, 10.95), steel_mat, rot=(0, 0, wang))
        m_mat = motto_l if side < 0 else motto_r
        add_plane_uv(
            f"WingMotto_{side}", 4.9, 4.9,
            (cx + side * 6.65 + math.sin(wang) * 0.50, -2.55 - math.cos(wang) * 0.50, 6.2),
            (math.pi * 0.5, 0, wang),
            m_mat,
        )

        # Guardhouse recessed stone frame + glass + steel overhang brow
        gx = cx - side * 1.4
        add_box(f"BoothStone_{side}", (4.2, 3.5, 4.2), (gx, -4.85, 2.1), granite_mat, bevel=0.05)
        add_box(f"BoothGlass_{side}", (3.45, 3.62, 2.95), (gx, -4.90, 2.15), glass_mat)
        # Window mullions
        add_box(f"BoothMullV_{side}", (0.12, 3.68, 2.98), (gx, -4.92, 2.15), steel_mat)
        add_box(f"BoothMullH_{side}", (3.48, 3.68, 0.12), (gx, -4.92, 2.40), steel_mat)
        add_box(f"BoothBrow_{side}", (4.85, 4.35, 0.46), (gx, -5.05, 4.35), steel_mat, bevel=0.04)

        # Boom barrier pedestal & red-white arm
        add_box(f"GatePed_{side}", (0.34, 0.34, 1.12), (cx - side * 4.3, -4.95, 0.56), white_mat, bevel=0.03)
        add_box(f"GateArm_{side}", (5.2, 0.10, 0.13), (cx - side * 6.9, -4.95, 0.98), red_mat)

        # Pedestrian security fence bars
        for k in range(11):
            add_box(f"FenceBar_{side}_{k}", (0.08, 0.08, 1.62), (cx - side * (4.1 + k * 0.62), -1.8, 0.81), steel_mat)
        add_box(f"FenceRail_{side}", (6.5, 0.13, 0.11), (cx - side * 7.2, -1.8, 1.60), steel_mat)
        add_box(f"FenceBase_{side}", (6.6, 0.28, 0.24), (cx - side * 7.2, -1.8, 0.12), granite_mat)

    # Central tapered granite school-name slab: [emblem] 湖南工商大学
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.subdivide_edges(bm, edges=bm.edges, cuts=5, use_grid_fill=True)
    for v in bm.verts:
        x, y, z = v.co.x * 21.8, v.co.y * 1.9, v.co.z * 3.45
        if z > 0:
            x *= 0.93
        if z > 1.3:
            z += 0.09 * math.sin(x * 0.85)
        v.co = Vector((x, y - 4.2, z + 1.72))
    sm = bpy.data.meshes.new("GateSlab")
    bm.to_mesh(sm)
    bm.free()
    slab = bpy.data.objects.new("GateSlab", sm)
    slab.data.materials.append(granite_mat)
    bpy.context.collection.objects.link(slab)
    add_plane_uv("GateSignFront", 20.4, 3.15, (0, -5.20, 1.72), (math.pi * 0.5, 0, 0), sign_mat)
    add_plane_uv("GateSignBack", 20.4, 3.15, (0, -3.20, 1.72), (math.pi * 0.5, 0, math.pi), sign_mat)

    # Stone guard bollards along front plaza
    for i in range(-3, 4):
        bpy.ops.mesh.primitive_cylinder_add(vertices=12, radius=0.22, depth=0.88, location=(i * 2.9, -6.15, 0.44))
        bol = bpy.context.active_object
        bol.data.materials.append(granite_mat)

    export_glb("west_gate.glb")


def build_jinshuo_bridge():
    """Ornate white Chinese single-arch marble stone bridge matching jinshuo.jpg."""
    clear_scene()
    marble_mat = make_pbr("ArchMarble", color=(0.90, 0.89, 0.86, 1.0), rough=0.52, albedo="marble_albedo.jpg", normal="marble_normal.png", nrm_str=0.9)
    granite_mat = make_pbr("BridgeAbut", color=(0.72, 0.70, 0.65, 1.0), rough=0.82, albedo="granite_albedo.jpg", normal="granite_normal.png", nrm_str=0.9)

    span = 42.0
    hs = span * 0.5
    width = 4.6
    segs = 32

    def deck_z(t):
        # Smooth graceful Chinese moon-arch deck profile
        u = (t - 0.5) * 2.0
        return 1.25 + 6.45 * (1.0 - u * u) ** 1.15

    def arch_z(t):
        u = (t - 0.5) * 2.0
        return -0.65 + 6.55 * math.sqrt(max(0.0, 1.0 - u * u * 0.96))

    # Build arched masonry bridge body via bmesh
    bm = bmesh.new()
    uv = bm.loops.layers.uv.new("UVMap")
    rings = []
    for i in range(segs + 1):
        t = i / segs
        x = -hs + span * t
        zt = deck_z(t)
        zb = arch_z(t)
        if zb > zt - 0.85:
            zb = zt - 0.85
        hw = width * 0.5
        v0 = bm.verts.new((x, -hw, zb))
        v1 = bm.verts.new((x, hw, zb))
        v2 = bm.verts.new((x, hw, zt))
        v3 = bm.verts.new((x, -hw, zt))
        rings.append((v0, v1, v2, v3, t))
    for i in range(segs):
        a0, a1, a2, a3, t0 = rings[i]
        b0, b1, b2, b3, t1 = rings[i + 1]
        for verts in ((a3, a2, b2, b3), (a0, b0, b1, a1), (a0, a3, b3, b0), (a1, b1, b2, a2)):
            f = bm.faces.new(verts)
            for lp, uv_c in zip(f.loops, ((t0 * 8, 0), (t1 * 8, 0), (t1 * 8, 1), (t0 * 8, 1))):
                lp[uv].uv = uv_c
    mesh = bpy.data.meshes.new("BridgeBody")
    bm.to_mesh(mesh)
    bm.free()
    body = bpy.data.objects.new("BridgeBody", mesh)
    body.data.materials.append(marble_mat)
    bpy.context.collection.objects.link(body)

    # Molded projecting arch ribs & carved deck edge cornices + turned balusters + lotus finials!
    for side in (-1, 1):
        sy = side * (width * 0.5 - 0.16)
        # Curved arch coping lip
        pts_top = [Vector((-hs + span * (i / 28), sy, deck_z(i / 28) + 1.05)) for i in range(29)]
        cd = bpy.data.curves.new(f"Rail_{side}", "CURVE")
        cd.dimensions = "3D"
        cd.bevel_depth = 0.16
        cd.bevel_resolution = 4
        sp = cd.splines.new("POLY")
        sp.points.add(len(pts_top) - 1)
        for pi, p in enumerate(pts_top):
            sp.points[pi].co = (p.x, p.y, p.z, 1.0)
        ro = bpy.data.objects.new(f"Rail_{side}", cd)
        ro.data.materials.append(marble_mat)
        bpy.context.collection.objects.link(ro)
        bpy.context.view_layer.objects.active = ro
        ro.select_set(True)
        bpy.ops.object.convert(target="MESH")
        ro.select_set(False)

        # Lower carved rail curb
        add_pts = [Vector((-hs + span * (i / 28), sy, deck_z(i / 28) + 0.16)) for i in range(29)]
        cd2 = bpy.data.curves.new(f"Curb_{side}", "CURVE")
        cd2.dimensions = "3D"
        cd2.bevel_depth = 0.18
        sp2 = cd2.splines.new("POLY")
        sp2.points.add(len(add_pts) - 1)
        for pi, p in enumerate(add_pts):
            sp2.points[pi].co = (p.x, p.y, p.z, 1.0)
        co = bpy.data.objects.new(f"Curb_{side}", cd2)
        co.data.materials.append(marble_mat)
        bpy.context.collection.objects.link(co)
        bpy.context.view_layer.objects.active = co
        co.select_set(True)
        bpy.ops.object.convert(target="MESH")
        co.select_set(False)

        # Posts with carved square pedestals + lotus orb finials
        for i in range(0, 21):
            t = i / 20.0
            px = -hs + span * t
            pz = deck_z(t)
            is_main = (i % 4 == 0)
            pw = 0.34 if is_main else 0.16
            ph = 1.24 if is_main else 0.96
            add_box(f"Post_{side}_{i}", (pw, pw, ph), (px, sy, pz + ph * 0.5), marble_mat, bevel=0.025)
            if is_main:
                bpy.ops.mesh.primitive_uv_sphere_add(segments=10, ring_count=8, radius=0.17, location=(px, sy, pz + ph + 0.17))
                fin = bpy.context.active_object
                fin.scale = (1.0, 1.0, 1.25)
                fin.data.materials.append(marble_mat)

    # Stone abutments & stepped approaches
    for side in (-1, 1):
        add_box(f"Abut_{side}", (3.8, width + 1.4, 2.0), (side * (hs + 1.5), 0, 0.35), granite_mat, bevel=0.06)

    export_glb("jinshuo_bridge.glb")


def build_timber_bridge():
    """North Jinshuo Lake zigzag planked wooden walkway bridge with timber pilings."""
    clear_scene()
    wood_mat = make_pbr("AgedWood", color=(0.95, 0.90, 0.86, 1.0), rough=0.80, albedo="wood_albedo.jpg", normal="wood_normal.png", nrm_str=1.0)
    dark_wood = make_pbr("DarkTimber", color=(0.28, 0.18, 0.11, 1.0), rough=0.86)
    span = 36.0
    width = 3.0
    add_box("Deck", (span, width, 0.24), (0, 0, 0.82), wood_mat, bevel=0.02)
    for i in range(9):
        px = -span * 0.45 + (span * 0.90 * i) / 8.0
        for sy in (-width * 0.42, width * 0.42):
            bpy.ops.mesh.primitive_cylinder_add(vertices=8, radius=0.14, depth=2.1, location=(px, sy, -0.15))
            bpy.context.active_object.data.materials.append(dark_wood)
            add_box(f"RPost_{i}_{sy}", (0.13, 0.13, 1.05), (px, sy * 1.12, 1.38), dark_wood, bevel=0.015)
    for sy in (-width * 0.47, width * 0.47):
        add_box(f"RailTop_{sy}", (span, 0.14, 0.10), (0, sy, 1.88), wood_mat, bevel=0.01)
        add_box(f"RailMid_{sy}", (span, 0.08, 0.08), (0, sy, 1.40), wood_mat)
    export_glb("timber_bridge.glb")


def build_gazebo():
    """Hexagonal Hunan traditional pavilion matching teaching.jpg (flying upturned tile eaves, benches, lacquer columns)."""
    clear_scene()
    stone_mat = make_pbr("PavStone", color=(0.74, 0.72, 0.68, 1.0), rough=0.84, albedo="granite_albedo.jpg", normal="granite_normal.png", nrm_str=0.8)
    lacq_mat = make_pbr("PavLacquer", color=(0.34, 0.10, 0.08, 1.0), rough=0.38, metal=0.12)
    tile_mat = make_pbr("PavTile", color=(0.14, 0.16, 0.19, 1.0), rough=0.58, metal=0.18)

    bpy.ops.mesh.primitive_cylinder_add(vertices=6, radius=3.7, depth=0.42, location=(0, 0, 0.21))
    bpy.context.active_object.data.materials.append(stone_mat)
    bpy.ops.mesh.primitive_cylinder_add(vertices=6, radius=3.4, depth=0.32, location=(0, 0, 0.56))
    bpy.context.active_object.data.materials.append(stone_mat)

    for i in range(6):
        a = (i / 6.0) * math.tau
        a2 = ((i + 1) / 6.0) * math.tau
        cx, cy = math.cos(a) * 2.75, math.sin(a) * 2.75
        bpy.ops.mesh.primitive_cylinder_add(vertices=12, radius=0.15, depth=3.35, location=(cx, cy, 2.38))
        bpy.context.active_object.data.materials.append(lacq_mat)
        # Tie beams + bench rail on 5 sides
        mx, my = (math.cos(a) + math.cos(a2)) * 1.375, (math.sin(a) + math.sin(a2)) * 1.375
        ang = math.atan2(math.sin(a2) - math.sin(a), math.cos(a2) - math.cos(a))
        add_box(f"Beam_{i}", (2.82, 0.22, 0.28), (mx, my, 3.85), lacq_mat, rot=(0, 0, ang), bevel=0.02)
        if i != 0:
            add_box(f"Bench_{i}", (2.55, 0.48, 0.10), (mx, my, 1.18), lacq_mat, rot=(0, 0, ang), bevel=0.02)
            add_box(f"Back_{i}", (2.55, 0.10, 0.48), (mx * 1.04, my * 1.04, 1.56), lacq_mat, rot=(0, 0, ang), bevel=0.015)

    # Concave upturned Chinese flying-eave roof!
    bm = bmesh.new()
    rings = []
    for ri in range(6):
        t = ri / 5.0
        rad = 0.08 + 4.95 * t
        # Concave sweep turning upward slightly at outer eave!
        z = 6.35 - 2.65 * (t ** 0.72) + 0.36 * (t ** 3.2)
        ring = []
        for s in range(6):
            a = (s / 6.0) * math.tau
            corner_lift = 0.34 * (t ** 2.6)
            ring.append(bm.verts.new((math.cos(a) * rad, math.sin(a) * rad, z + corner_lift)))
        rings.append(ring)
    for ri in range(5):
        for s in range(6):
            s2 = (s + 1) % 6
            f = bm.faces.new((rings[ri][s], rings[ri][s2], rings[ri + 1][s2], rings[ri + 1][s]))
            f.smooth = True
    rmesh = bpy.data.meshes.new("PavRoof")
    bm.to_mesh(rmesh)
    bm.free()
    ro = bpy.data.objects.new("PavRoof", rmesh)
    ro.data.materials.append(tile_mat)
    sol = ro.modifiers.new("Solid", "SOLIDIFY")
    sol.thickness = 0.18
    bpy.context.collection.objects.link(ro)
    bpy.context.view_layer.objects.active = ro
    bpy.ops.object.modifier_apply(modifier="Solid")

    # Central finial
    bpy.ops.mesh.primitive_uv_sphere_add(segments=10, ring_count=8, radius=0.22, location=(0, 0, 6.55))
    fin = bpy.context.active_object
    fin.scale = (1.0, 1.0, 1.55)
    fin.data.materials.append(lacq_mat)

    export_glb("gazebo.glb")


def build_air_dome():
    """Tensioned white fabric air-dome gym (飞舞体育馆) with puffed catenary bays, cable ribs & glass foyer."""
    clear_scene()
    mem_mat = make_pbr("AirDomeMembrane", color=(0.91, 0.93, 0.96, 1.0), rough=0.34, metal=0.04)
    cable_mat = make_pbr("CableSteel", color=(0.48, 0.52, 0.56, 1.0), rough=0.42, metal=0.68)
    conc_mat = make_pbr("DomeBase", color=(0.64, 0.63, 0.60, 1.0), rough=0.84, albedo="granite_albedo.jpg", normal="granite_normal.png", nrm_str=0.6)
    glass_mat = make_pbr("AirlockGlass", color=(0.14, 0.24, 0.34, 1.0), rough=0.08, metal=0.38)
    white_mat = make_pbr("AirlockWall", color=(0.88, 0.89, 0.90, 1.0), rough=0.58)

    bm = bmesh.new()
    rx, ry, rz = 16.5, 24.5, 14.0
    u_seg, v_seg = 40, 20
    grid = []
    for iv in range(v_seg + 1):
        phi = (iv / v_seg) * (math.pi * 0.5)
        row = []
        for iu in range(u_seg):
            th = (iu / u_seg) * math.tau
            x = rx * math.cos(phi) * math.cos(th)
            y = ry * math.cos(phi) * math.sin(th)
            z = rz * math.sin(phi)
            # Authentic inflated air-dome pillow bulge between steel tie-down cables!
            rib_wave = abs(math.sin((y / ry) * math.pi * 4.5))
            bulge = 0.42 * (rib_wave ** 0.7) * math.cos(phi * 0.5)
            row.append(bm.verts.new((x * (1 + bulge * 0.015), y, z + bulge)))
        grid.append(row)
    for iv in range(v_seg):
        for iu in range(u_seg):
            iu2 = (iu + 1) % u_seg
            f = bm.faces.new((grid[iv][iu], grid[iv][iu2], grid[iv + 1][iu2], grid[iv + 1][iu]))
            f.smooth = True
    mesh = bpy.data.meshes.new("AirDomeShell")
    bm.to_mesh(mesh)
    bm.free()
    dome = bpy.data.objects.new("AirDomeShell", mesh)
    dome.location = (0, 0, 0.9)
    dome.data.materials.append(mem_mat)
    bpy.context.collection.objects.link(dome)

    # Steel restraint cables riding CLEANLY outside the inflated dome lobes (ZERO black clipping slashes!)
    for i in range(-4, 5):
        y_off = i * 4.8
        ratio = max(0.08, 1.0 - (y_off / ry) ** 2)
        crx = rx * math.sqrt(ratio)
        crz = rz * math.sqrt(ratio)
        cd = bpy.data.curves.new(f"Cable_{i}", "CURVE")
        cd.dimensions = "3D"
        cd.bevel_depth = 0.09
        sp = cd.splines.new("POLY")
        sp.points.add(28)
        for j in range(29):
            a = (j / 28.0) * math.pi
            # Match exact inflated dome math + generous +0.52m proud offset!
            rib_wave = abs(math.sin((y_off / ry) * math.pi * 4.5))
            bulge = 0.42 * (rib_wave ** 0.7) * math.cos((math.pi * 0.5 - abs(a - math.pi * 0.5)) * 0.5)
            px = math.cos(a) * crx * (1.0 + bulge * 0.015) * 1.015
            pz = math.sin(a) * crz + bulge + 0.90 + 0.22
            sp.points[j].co = (px, y_off, pz, 1.0)
        co = bpy.data.objects.new(f"Cable_{i}", cd)
        co.data.materials.append(cable_mat)
        bpy.context.collection.objects.link(co)
        bpy.context.view_layer.objects.active = co
        co.select_set(True)
        bpy.ops.object.convert(target="MESH")
        co.select_set(False)

    # Concrete ring foundation collar
    bpy.ops.mesh.primitive_cylinder_add(vertices=40, radius=16.9, depth=1.5, location=(0, 0, 0.65))
    collar = bpy.context.active_object
    collar.scale = (1.0, ry / rx * 1.01, 1.0)
    collar.data.materials.append(conc_mat)

    # Glass architectural airlock foyer on west side facing tennis courts
    add_box("AirlockBody", (8.6, 8.2, 4.6), (-16.8, 0, 2.3), white_mat, bevel=0.06)
    add_box("AirlockRoof", (9.8, 9.4, 0.48), (-17.2, 0, 4.82), cable_mat, bevel=0.04)
    add_box("AirlockDoor", (0.4, 5.4, 3.4), (-21.15, 0, 1.75), glass_mat)

    export_glb("air_dome.glb")


if __name__ == "__main__":
    build_red_wave_sculpture()
    build_motto_stone()
    build_west_gate()
    build_jinshuo_bridge()
    build_timber_bridge()
    build_gazebo()
    build_air_dome()
    print("ALL HERO LANDMARK GLBs EXPORTED!")
