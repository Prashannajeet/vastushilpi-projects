"""Generate a local textured GLB building mesh for the Mandideep scene.

The texture is procedural and is intentionally labelled as modeled, not surveyed.
The mesh uses a local east/north/up coordinate system so Cesium can place it with
one stable model matrix instead of storing large global coordinates in every vertex.
"""

from __future__ import annotations

import argparse
from pathlib import Path

import geopandas as gpd
import numpy as np
import trimesh
from PIL import Image, ImageDraw
from pyproj import Transformer
from shapely.geometry import MultiPolygon, Polygon
from trimesh.visual.texture import TextureVisuals

DEFAULT_INPUT = Path("mandideep_cesium_3d_scene/data/mandideep_buildings_merged_3d_wgs84.geojson")
DEFAULT_OUTPUT = Path("mandideep_cesium_3d_scene/data/mandideep_photorealistic_buildings.glb")
DEFAULT_TEXTURE = Path("mandideep_cesium_3d_scene/data/mandideep_facade_procedural.png")
ORIGIN_LON = 77.5415
ORIGIN_LAT = 23.0895
MAX_HEIGHT_M = 60.0
MIN_HEIGHT_M = 6.0


def make_facade_texture(path: Path, size: int = 1024) -> None:
    """Create a repeatable industrial facade texture atlas."""
    image = Image.new("RGB", (size, size), "#adb5bd")
    draw = ImageDraw.Draw(image)
    for y in range(0, size, 128):
        draw.rectangle((0, y, size, y + 8), fill="#6c757d")
        draw.rectangle((0, y + 12, size, y + 18), fill="#ced4da")
        for x in range(12, size, 72):
            draw.rectangle((x, y + 34, x + 38, y + 92), fill="#354052")
            draw.rectangle((x + 4, y + 38, x + 34, y + 88), fill="#9ed0dc")
            draw.line((x + 19, y + 38, x + 19, y + 88), fill="#dbe7e9", width=2)
    draw.rectangle((0, size - 44, size, size), fill="#495057")
    image.save(path, optimize=True)


def polygon_parts(geometry: Polygon | MultiPolygon) -> list[Polygon]:
    """Return polygon parts while ignoring empty geometry."""
    if isinstance(geometry, Polygon):
        return [geometry] if not geometry.is_empty else []
    return [part for part in geometry.geoms if not part.is_empty]


def add_polygon_mesh(
    polygon: Polygon,
    height: float,
    transformer: Transformer,
    origin_x: float,
    origin_y: float,
    vertices: list[list[float]],
    faces: list[list[int]],
    uvs: list[list[float]],
) -> None:
    """Append one textured extruded polygon to mesh buffers."""
    coords = list(polygon.exterior.coords)[:-1]
    if len(coords) < 3:
        return
    xy = [transformer.transform(lon, lat) for lon, lat in coords]
    xy = [(x - origin_x, y - origin_y) for x, y in xy]
    base = len(vertices)
    perimeter = [0.0]
    for first, second in zip(xy, xy[1:] + xy[:1]):
        perimeter.append(perimeter[-1] + float(np.hypot(second[0] - first[0], second[1] - first[1])))
    for index, (x, y) in enumerate(xy):
        u = (perimeter[index] / 14.0) % 1.0
        # glTF is Y-up. Cesium applies the standard Y-up -> Z-up correction
        # before the ENU model matrix, so encode local coordinates as
        # [east, up, -north]. This preserves east/north/up in the scene.
        vertices.extend([[x, 0.0, -y], [x, height, -y]])
        uvs.extend([[u, 0.02], [u, 0.98]])
    for index in range(len(xy)):
        nxt = (index + 1) % len(xy)
        a, b, c, d = base + index * 2, base + nxt * 2, base + nxt * 2 + 1, base + index * 2 + 1
        faces.extend([[a, b, c], [a, c, d]])
    top = trimesh.creation.triangulate_polygon(polygon, engine="earcut")
    if top is None:
        return
    top_vertices, top_faces = top
    top_base = len(vertices)
    for lon, lat in top_vertices:
        x, y = transformer.transform(lon, lat)
        vertices.extend([[x - origin_x, height, -(y - origin_y)]])
        uvs.append([0.5, 0.5])
    for tri in np.asarray(top_faces):
        faces.append([top_base + int(tri[0]), top_base + int(tri[1]), top_base + int(tri[2])])


def generate(input_path: Path, output_path: Path, texture_path: Path, limit: int | None = None) -> int:
    """Generate the textured mesh and return the number of buildings written."""
    gdf = gpd.read_file(input_path)
    if gdf.crs is None or gdf.crs.to_epsg() != 4326:
        raise ValueError(f"Expected EPSG:4326 input, found {gdf.crs!s}")
    if limit is not None:
        gdf = gdf.head(limit)
    transformer = Transformer.from_crs("EPSG:4326", "EPSG:32643", always_xy=True)
    origin_x, origin_y = transformer.transform(ORIGIN_LON, ORIGIN_LAT)
    vertices: list[list[float]] = []
    faces: list[list[int]] = []
    uvs: list[list[float]] = []
    for row in gdf.itertuples(index=False):
        geometry = row.geometry
        height = float(getattr(row, "display_height_m", 12.0) or 12.0)
        height = max(MIN_HEIGHT_M, min(MAX_HEIGHT_M, height))
        for polygon in polygon_parts(geometry):
            add_polygon_mesh(polygon, height, transformer, origin_x, origin_y, vertices, faces, uvs)
    mesh = trimesh.Trimesh(vertices=np.asarray(vertices), faces=np.asarray(faces), process=False)
    mesh.visual = TextureVisuals(uv=np.asarray(uvs), image=Image.open(texture_path))
    output_path.parent.mkdir(parents=True, exist_ok=True)
    mesh.export(output_path, file_type="glb")
    return len(gdf)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--input", type=Path, default=DEFAULT_INPUT)
    parser.add_argument("--output", type=Path, default=DEFAULT_OUTPUT)
    parser.add_argument("--texture", type=Path, default=DEFAULT_TEXTURE)
    parser.add_argument("--limit", type=int, default=None, help="Optional small test subset")
    args = parser.parse_args()
    make_facade_texture(args.texture)
    count = generate(args.input, args.output, args.texture, args.limit)
    print(f"Generated {count:,} building records -> {args.output}")


if __name__ == "__main__":
    main()
