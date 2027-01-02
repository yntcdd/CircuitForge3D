"""Makes the wood, earth and rock textures in web/assets/backdrops from the original Poly Haven files (CC0, polyhaven.com).
The places themselves are modelled in blender/places.py; bark.py makes the bark.
    python tools/backdrops/make.py FOLDER     FOLDER has wood_table_worn_diff/nor/rough.jpg, forrest_ground_01_*, rock_tile_floor_*"""
import sys
from pathlib import Path
from PIL import Image

SRC, OUT = Path(sys.argv[1]), Path(__file__).resolve().parents[2] / 'web/assets/backdrops'
OUT.mkdir(parents=True, exist_ok=True)
for t, name in {'wood_table_worn': 'wood', 'forrest_ground_01': 'earth', 'rock_tile_floor': 'rock'}.items():
    for part, q in (('diff', 80), ('nor', 78), ('rough', 70)):
        Image.open(SRC / f'{t}_{part}.jpg').convert('RGB').resize((1536, 1536), Image.LANCZOS).save(OUT / f'{name}-{part}.webp', quality=q, method=6)
