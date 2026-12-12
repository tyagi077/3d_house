# Modeling a house in Blender for Dreamer City

The city loads each house straight from the `.glb` you upload. Follow these conventions and the house will
stand on its plot, facing the street, at the right size, with no adjustment needed.

## Units, origin and orientation

| Rule | Why |
| --- | --- |
| **1 Blender unit = 1 metre** (Scene Properties → Units: Metric, scale 1.0) | Plots are real-size (residential 14 × 20 m, village 21 × 20 m) |
| **Origin at the centre of the footprint, on the ground** | The plot centre is placed at the origin |
| **Ground floor at Z = 0** (nothing below, except foundations you want buried) | Lowest point sits on the plot surface. *Snap to ground* in the editor fixes small mistakes |
| **The front door faces Blender −Y** | glTF export turns −Y into +Z, which faces the street |
| Apply transforms (Ctrl+A → All Transforms) before export | Unapplied scale/rotation is easy to forget |

A typical house should fit inside **13 × 19 m** on a residential plot (leave ~0.5 m on each side). Bigger homes
go on village plots, or you can scale them down slightly in the editor — the editor tells you whether the
footprint fits.

## Keep it light

The city shows many houses at once, on phones too.

- Aim for **under 30k triangles** per house. The validator warns above 400k; files over the size limit are
  rejected.
- Prefer simple materials (Principled BSDF base colour, roughness). Bake detail into a small texture if needed.
- Textures: 1024 px is plenty for most houses; use JPG for photos-like textures, PNG only when you need alpha.
- Merge objects that share a material. Delete hidden faces (inside walls, under the floor).

## Export settings

File → Export → **glTF 2.0 (.glb/.gltf)**

- **Format: glTF Binary (.glb)** — one self-contained file. `.gltf` + separate files are rejected.
- Include: *Selected Objects* (if you have helpers in the scene), **Apply Modifiers** on.
- Transform: **+Y Up** on (default).
- Geometry: UVs, Normals on; Tangents off unless you use normal maps; Vertex colours only if used.
- Optional: **Compression (Draco)** — smaller downloads, fully supported by the city.
- Animation: off.

Max upload size is set by `MAX_MODEL_BYTES` (50 MB by default) — a good house is usually well under 5 MB.

## Upload checklist

1. Admin → Houses → open the house → **Upload .glb**.
2. Read the validation result: bounds should match the house's real size in metres, triangle count reasonable,
   no errors. Warnings are advice.
3. Pick a plot, check *Model on plot* (orange outline = plot, dark strip = street side) and *In the city*.
4. Adjust **Facing**, **Scale**, **Ground height** or **Offset** only if needed, then **Save placement**.
5. **Publish to the city**.

To fix something later, export again and use **Replace model** — the placement is kept, and a published house
updates in the city immediately.
