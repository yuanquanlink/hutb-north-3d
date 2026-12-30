"""
Blender 4.5.9 LTS headless generator for photorealistic branching trees, shrubs, and grass tufts.
Key realism features:
  - Recursive tapered curved bark trunks with flared roots + primary/secondary/tertiary branches
  - Dense organically oriented curved twig+leaf alpha-cutout cards clustered at branch tips
  - Spherical-bent vertex normals on canopy cards so low golden sunlight wraps smoothly like UE5 foliage
  - Baked vertex-color AO (COLOR_0) darkening deep inner canopy & brightening outer sunlit tips
Exports compact glTF 2.0 (.glb) directly to public/models/.
"""
import math
import os
import random
import bpy
import bmesh
from mathutils import Vector, Matrix, Euler

PROJ = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
TEX = os.path.join(PROJ, "public", "textures")
OUT = os.path.join(PROJ, "public", "models")
os.makedirs(OUT, exist_ok=True)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def make_bark_mat():
    mat = bpy.data.materials.new("BarkMat")
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes["Principled BSDF"]
    bsdf.inputs["Roughness"].default_value = 0.92
    tex_path = os.path.join(TEX, "bark_albedo.jpg")
    nrm_path = os.path.join(TEX, "bark_normal.png")
    if os.path.exists(tex_path):
        img = nt.nodes.new("ShaderNodeTexImage")
        img.image = bpy.data.images.load(tex_path, check_existing=True)
        nt.links.new(img.outputs["Color"], bsdf.inputs["Base Color"])
    if os.path.exists(nrm_path):
        nimg = nt.nodes.new("ShaderNodeTexImage")
        nimg.image = bpy.data.images.load(nrm_path, check_existing=True)
        nimg.image.colorspace_settings.name = "Non-Color"
        nmap = nt.nodes.new("ShaderNodeNormalMap")
        nmap.inputs["Strength"].default_value = 0.85
        nt.links.new(nimg.outputs["Color"], nmap.inputs["Color"])
        nt.links.new(nmap.outputs["Normal"], bsdf.inputs["Normal"])
    return mat


def make_leaf_mat(name, atlas_file):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes["Principled BSDF"]
    bsdf.inputs["Roughness"].default_value = 0.72
    mat.use_backface_culling = False
    path = os.path.join(TEX, atlas_file)
    if os.path.exists(path):
        img = nt.nodes.new("ShaderNodeTexImage")
        img.image = bpy.data.images.load(path, check_existing=True)
        nt.links.new(img.outputs["Color"], bsdf.inputs["Base Color"])
        nt.links.new(img.outputs["Alpha"], bsdf.inputs["Alpha"])
    return mat


def add_branch_tube(bm, uv_layer, points, radii, segs=6):
    rings = []
    cum_len = 0.0
    for i, (pt, rad) in enumerate(zip(points, radii)):
        if i > 0:
            cum_len += (pt - points[i - 1]).length
        if i == 0:
            tangent = (points[1] - points[0]).normalized()
        elif i == len(points) - 1:
            tangent = (points[-1] - points[-2]).normalized()
        else:
            tangent = (points[i + 1] - points[i - 1]).normalized()
        up = Vector((0, 0, 1)) if abs(tangent.z) < 0.92 else Vector((1, 0, 0))
        side = tangent.cross(up).normalized()
        fwd = side.cross(tangent).normalized()
        ring = []
        for s in range(segs):
            a = (s / segs) * math.tau
            offset = (side * math.cos(a) + fwd * math.sin(a)) * rad
            ring.append(bm.verts.new(pt + offset))
        rings.append((ring, cum_len))

    for i in range(len(rings) - 1):
        r0, l0 = rings[i]
        r1, l1 = rings[i + 1]
        for s in range(segs):
            s2 = (s + 1) % segs
            f = bm.faces.new((r0[s], r0[s2], r1[s2], r1[s]))
            f.smooth = True
            u0, u1 = s / segs, (s + 1) / segs
            v0, v1 = l0 * 0.45, l1 * 0.45
            for loop, uv in zip(f.loops, ((u0, v0), (u1, v0), (u1, v1), (u0, v1))):
                loop[uv_layer].uv = uv


def add_curved_card(bm, uv_layer, col_layer, center, dir_vec, size_w, size_h, bend, ao_val, rng, droop=0.0):
    """Build a gently cupped 2x2 subdivided leaf card with vertex color AO."""
    z_axis = dir_vec.normalized()
    ref = Vector((0, 0, 1)) if abs(z_axis.z) < 0.9 else Vector((1, 0, 0))
    x_axis = ref.cross(z_axis).normalized()
    y_axis = z_axis.cross(x_axis).normalized()
    rot = Matrix.Rotation(rng.uniform(-0.85, 0.85), 3, z_axis)
    x_axis = rot @ x_axis
    y_axis = rot @ y_axis

    grid = []
    for iy in range(3):
        v = iy / 2.0
        row = []
        for ix in range(3):
            u = ix / 2.0
            lx = (u - 0.5) * size_w
            ly = (v - 0.18) * size_h
            # Cup slightly + gentle gravity droop on willow/tips
            lz = -bend * ((u - 0.5) ** 2 * 4.0 + (v - 0.5) ** 2 * 2.2) - droop * (v ** 2)
            p = center + x_axis * lx + y_axis * ly + z_axis * lz
            row.append(bm.verts.new(p))
        grid.append(row)

    for iy in range(2):
        for ix in range(2):
            v00, v10 = grid[iy][ix], grid[iy][ix + 1]
            v11, v01 = grid[iy + 1][ix + 1], grid[iy + 1][ix]
            f = bm.faces.new((v00, v10, v11, v01))
            f.smooth = True
            uvs = ((ix * 0.5, iy * 0.5), ((ix + 1) * 0.5, iy * 0.5), ((ix + 1) * 0.5, (iy + 1) * 0.5), (ix * 0.5, (iy + 1) * 0.5))
            tip_boost = [0.90 + 0.14 * iy, 0.90 + 0.14 * iy, 0.90 + 0.14 * (iy + 1), 0.90 + 0.14 * (iy + 1)]
            for loop, uv, tb in zip(f.loops, uvs, tip_boost):
                loop[uv_layer].uv = uv
                c = max(0.64, min(1.0, ao_val * tb))
                loop[col_layer] = (c, c, c, 1.0)


def build_tree_variant(out_name, kind, seed, atlas_file):
    clear_scene()
    rng = random.Random(seed)
    bark_mat = make_bark_mat()
    leaf_mat = make_leaf_mat(f"Leaf_{kind}", atlas_file)

    bm_bark = bmesh.new()
    uv_bark = bm_bark.loops.layers.uv.new("UVMap")
    bm_leaf = bmesh.new()
    uv_leaf = bm_leaf.loops.layers.uv.new("UVMap")
    col_leaf = bm_leaf.loops.layers.color.new("Col")

    # Tree dimensions (Blender Z-up -> glTF exporter automatically converts to Three.js Y-up!)
    if kind == "camphor":
        trunk_h = rng.uniform(5.2, 6.2)
        base_r = rng.uniform(0.36, 0.44)
        bough_count = 6
        card_size = 2.45
        crown_center = Vector((0, 0, trunk_h * 1.18))
    elif kind == "ginkgo":
        trunk_h = rng.uniform(6.4, 7.6)
        base_r = rng.uniform(0.28, 0.34)
        bough_count = 7
        card_size = 2.05
        crown_center = Vector((0, 0, trunk_h * 1.10))
    else:  # willow
        trunk_h = rng.uniform(3.9, 4.7)
        base_r = rng.uniform(0.34, 0.42)
        bough_count = 6
        card_size = 2.40
        crown_center = Vector((0, 0, trunk_h * 1.15))

    # Main trunk with organic sway + root flare
    lean_x = rng.uniform(-0.35, 0.35) if kind != "willow" else rng.uniform(0.4, 0.85)
    lean_y = rng.uniform(-0.35, 0.35)
    t_pts = [
        Vector((0, 0, -0.25)),
        Vector((lean_x * 0.08, lean_y * 0.08, 0.55)),
        Vector((lean_x * 0.35, lean_y * 0.35, trunk_h * 0.38)),
        Vector((lean_x * 0.72, lean_y * 0.72, trunk_h * 0.72)),
        Vector((lean_x, lean_y, trunk_h)),
    ]
    t_rads = [base_r * 1.48, base_r * 0.98, base_r * 0.72, base_r * 0.52, base_r * 0.32]
    add_branch_tube(bm_bark, uv_bark, t_pts, t_rads, segs=8)

    # Flared surface roots
    for r_i in range(4):
        ra = (r_i / 4) * math.tau + rng.uniform(-0.3, 0.3)
        r_pts = [
            Vector((math.cos(ra) * base_r * 0.4, math.sin(ra) * base_r * 0.4, 0.65)),
            Vector((math.cos(ra) * base_r * 1.25, math.sin(ra) * base_r * 1.25, 0.14)),
            Vector((math.cos(ra) * base_r * 1.9, math.sin(ra) * base_r * 1.9, -0.18)),
        ]
        add_branch_tube(bm_bark, uv_bark, r_pts, [base_r * 0.38, base_r * 0.24, 0.08], segs=5)

    tips = []
    # Primary & secondary boughs
    for i in range(bough_count):
        az = (i / bough_count) * math.tau + rng.uniform(-0.28, 0.28)
        start_t = rng.uniform(0.56, 0.92) if kind != "ginkgo" else (0.45 + 0.48 * (i / max(1, bough_count - 1)))
        idx_f = start_t * (len(t_pts) - 1)
        i0 = min(len(t_pts) - 2, int(idx_f))
        p_start = t_pts[i0].lerp(t_pts[i0 + 1], idx_f - i0)
        b_len = rng.uniform(2.8, 4.1) if kind == "camphor" else (rng.uniform(1.8, 3.0) if kind == "ginkgo" else rng.uniform(3.2, 4.4))
        elev = rng.uniform(0.45, 0.90) if kind == "camphor" else (rng.uniform(0.65, 1.05) if kind == "ginkgo" else rng.uniform(0.20, 0.55))
        dir_b = Vector((math.cos(az) * math.cos(elev), math.sin(az) * math.cos(elev), math.sin(elev))).normalized()
        p_mid = p_start + dir_b * (b_len * 0.52) + Vector((0, 0, rng.uniform(0.15, 0.45)))
        p_end = p_start + dir_b * b_len + Vector((0, 0, -0.35 if kind == "willow" else rng.uniform(0.2, 0.6)))
        br = base_r * (0.42 if kind != "ginkgo" else 0.34)
        add_branch_tube(bm_bark, uv_bark, [p_start, p_mid, p_end], [br, br * 0.60, br * 0.25], segs=6)
        tips.append((p_end, dir_b))

        # 2–3 secondary forks per bough
        forks = 3 if kind == "camphor" else 2
        for k in range(forks):
            f_start = p_mid.lerp(p_end, 0.35 + 0.55 * (k / max(1, forks - 1)))
            f_az = az + (k - 0.5) * rng.uniform(0.65, 1.05)
            f_el = rng.uniform(0.32, 0.85) if kind != "willow" else rng.uniform(-0.15, 0.45)
            f_dir = Vector((math.cos(f_az) * math.cos(f_el), math.sin(f_az) * math.cos(f_el), math.sin(f_el))).normalized()
            f_len = rng.uniform(1.6, 2.5)
            f_end = f_start + f_dir * f_len
            add_branch_tube(bm_bark, uv_bark, [f_start, f_start.lerp(f_end, 0.5) + Vector((0, 0, 0.18)), f_end], [br * 0.45, br * 0.26, 0.05], segs=5)
            tips.append((f_end, f_dir))

    # Leader top bough for natural rounded silhouette
    top_end = t_pts[-1] + Vector((rng.uniform(-0.5, 0.5), rng.uniform(-0.5, 0.5), rng.uniform(2.4, 3.4)))
    add_branch_tube(bm_bark, uv_bark, [t_pts[-1], t_pts[-1].lerp(top_end, 0.5), top_end], [base_r * 0.34, base_r * 0.20, 0.06], segs=6)
    tips.append((top_end, Vector((0, 0, 1))))

    # Recompute crown center from tips for accurate spherical-bent normals & AO
    crown_center = sum((t[0] for t in tips), Vector((0, 0, 0))) / len(tips)
    max_r = max((t[0] - crown_center).length for t in tips) + 1.2

    # Populate dense layered curved foliage twig cards around every tip
    for tip_pos, tip_dir in tips:
        cards_here = 5 if kind == "camphor" else (4 if kind == "ginkgo" else 5)
        for c_i in range(cards_here):
            jitter = Vector((rng.uniform(-0.95, 0.95), rng.uniform(-0.95, 0.95), rng.uniform(-0.65, 0.85)))
            c_pos = tip_pos + jitter * (0.85 if kind == "camphor" else 0.72)
            out_dir = (c_pos - crown_center)
            if out_dir.length < 0.1:
                out_dir = tip_dir
            out_dir.normalize()
            dist_norm = min(1.0, (c_pos - crown_center).length / max_r)
            ao = 0.68 + 0.32 * (dist_norm * 0.62 + max(0.0, (c_pos.z - crown_center.z + max_r) / (2 * max_r)) * 0.38)
            if kind == "willow":
                # Hanging curtains of weeping willow fronds
                c_pos.z -= rng.uniform(0.3, 1.35)
                sc = rng.uniform(0.88, 1.28)
                add_curved_card(bm_leaf, uv_leaf, col_leaf, c_pos, Vector((out_dir.x, out_dir.y, 0.18)), card_size * sc, card_size * sc * 1.48, 0.35, ao, rng, droop=0.52)
            else:
                sc = rng.uniform(0.84, 1.24)
                add_curved_card(bm_leaf, uv_leaf, col_leaf, c_pos, (out_dir + Vector((0, 0, 0.45))).normalized(), card_size * sc, card_size * sc, 0.42, ao, rng)

    # Finalize bark mesh
    mesh_bark = bpy.data.meshes.new(f"{out_name}_bark")
    bm_bark.to_mesh(mesh_bark)
    bm_bark.free()
    obj_bark = bpy.data.objects.new(f"{out_name}_bark", mesh_bark)
    obj_bark.data.materials.append(bark_mat)
    bpy.context.collection.objects.link(obj_bark)

    # Finalize leaf mesh with SPHERICAL-BENT vertex normals for silky golden backlit shading!
    mesh_leaf = bpy.data.meshes.new(f"{out_name}_leaf")
    bm_leaf.to_mesh(mesh_leaf)
    bm_leaf.free()
    # Apply custom split normals pointing radially outward from crown center blended upward
    custom_normals = []
    for poly in mesh_leaf.polygons:
        for li in poly.loop_indices:
            vi = mesh_leaf.loops[li].vertex_index
            vpos = mesh_leaf.vertices[vi].co
            bent = (vpos - crown_center) + Vector((0, 0, 0.85))
            if bent.length < 1e-4:
                bent = Vector((0, 0, 1))
            custom_normals.append(tuple(bent.normalized()))
    mesh_leaf.normals_split_custom_set(custom_normals)

    obj_leaf = bpy.data.objects.new(f"{out_name}_leaf", mesh_leaf)
    obj_leaf.data.materials.append(leaf_mat)
    bpy.context.collection.objects.link(obj_leaf)

    out_fp = os.path.join(OUT, f"{out_name}.glb")
    bpy.ops.export_scene.gltf(
        filepath=out_fp,
        export_format="GLB",
        export_apply=True,
        export_normals=True,
        export_attributes=True,
        export_materials="EXPORT",
        export_yup=True,
    )
    print(f"Exported {out_name}.glb => {os.path.getsize(out_fp)//1024} KB (bark={len(mesh_bark.polygons)}f, leaf={len(mesh_leaf.polygons)}f)")


def build_shrub(out_name="shrub_cluster", atlas_file="leaf_shrub.png", seed=303):
    clear_scene()
    rng = random.Random(seed)
    leaf_mat = make_leaf_mat(f"Leaf_{out_name}", atlas_file)
    bm = bmesh.new()
    uv = bm.loops.layers.uv.new("UVMap")
    col = bm.loops.layers.color.new("Col")
    center = Vector((0, 0, 0.55))
    for i in range(16):
        az = (i / 16) * math.tau + rng.uniform(-0.2, 0.2)
        el = rng.uniform(0.16, 0.90)
        d = Vector((math.cos(az) * math.cos(el), math.sin(az) * math.cos(el), math.sin(el)))
        p = center + d * rng.uniform(0.32, 0.72)
        ao = 0.74 + 0.26 * (d.z * 0.5 + 0.5)
        add_curved_card(bm, uv, col, p, d, rng.uniform(1.05, 1.48), rng.uniform(0.95, 1.38), 0.28, ao, rng)
    mesh = bpy.data.meshes.new(f"{out_name}_leaf")
    bm.to_mesh(mesh)
    bm.free()
    norms = [tuple(((mesh.vertices[mesh.loops[li].vertex_index].co - Vector((0, 0, 0.2))) + Vector((0, 0, 0.7))).normalized())
             for poly in mesh.polygons for li in poly.loop_indices]
    mesh.normals_split_custom_set(norms)
    obj = bpy.data.objects.new(f"{out_name}_leaf", mesh)
    obj.data.materials.append(leaf_mat)
    bpy.context.collection.objects.link(obj)
    out_fp = os.path.join(OUT, f"{out_name}.glb")
    bpy.ops.export_scene.gltf(filepath=out_fp, export_format="GLB", export_normals=True, export_attributes=True, export_yup=True)
    print(f"Exported {out_name}.glb => {os.path.getsize(out_fp)//1024} KB")


def build_grass_tuft():
    clear_scene()
    rng = random.Random(404)
    mat = bpy.data.materials.new("GrassTuftMat")
    mat.use_nodes = True
    mat.use_backface_culling = False
    bsdf = mat.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = (0.14, 0.26, 0.08, 1.0)
    bsdf.inputs["Roughness"].default_value = 0.78

    bm = bmesh.new()
    col = bm.loops.layers.color.new("Col")
    for i in range(11):
        az = (i / 11) * math.tau + rng.uniform(-0.25, 0.25)
        h = rng.uniform(0.24, 0.48)
        w = rng.uniform(0.035, 0.058)
        bend = rng.uniform(0.09, 0.24)
        bx = math.cos(az) * rng.uniform(0.0, 0.14)
        by = math.sin(az) * rng.uniform(0.0, 0.14)
        side = Vector((-math.sin(az), math.cos(az), 0)) * w
        out = Vector((math.cos(az), math.sin(az), 0))
        b0 = bm.verts.new(Vector((bx, by, -0.02)) - side)
        b1 = bm.verts.new(Vector((bx, by, -0.02)) + side)
        m0 = bm.verts.new(Vector((bx, by, h * 0.55)) + out * (bend * 0.36) - side * 0.6)
        m1 = bm.verts.new(Vector((bx, by, h * 0.55)) + out * (bend * 0.36) + side * 0.6)
        tip = bm.verts.new(Vector((bx, by, h)) + out * bend)
        f1 = bm.faces.new((b0, b1, m1, m0))
        f2 = bm.faces.new((m0, m1, tip))
        for f, shades in ((f1, (0.35, 0.35, 0.78, 0.78)), (f2, (0.78, 0.78, 1.0))):
            for loop, sh in zip(f.loops, shades):
                loop[col] = (sh, sh, sh, 1.0)
    mesh = bpy.data.meshes.new("grass_tuft")
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new("grass_tuft", mesh)
    obj.data.materials.append(mat)
    bpy.context.collection.objects.link(obj)
    out_fp = os.path.join(OUT, "grass_tuft.glb")
    bpy.ops.export_scene.gltf(filepath=out_fp, export_format="GLB", export_normals=True, export_attributes=True, export_yup=True)
    print(f"Exported grass_tuft.glb => {os.path.getsize(out_fp)//1024} KB")


if __name__ == "__main__":
    build_tree_variant("tree_camphor_a", "camphor", 101, "leaf_camphor.png")
    build_tree_variant("tree_camphor_b", "camphor", 209, "leaf_camphor.png")
    build_tree_variant("tree_ginkgo", "ginkgo", 317, "leaf_ginkgo.png")
    build_tree_variant("tree_willow", "willow", 421, "leaf_willow.png")
    build_shrub("shrub_cluster", "leaf_shrub.png", 303)
    build_shrub("flower_cluster", "leaf_flowers.png", 309)
    build_grass_tuft()
    print("ALL BOTANICAL GLBs EXPORTED!")
