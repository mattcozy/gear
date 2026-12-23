# How the operators are made

`python3 ops2.py vesper bulwark static undertow cinder wren` builds each soldier offline and writes `src/art/ops/*.gz` (a close-up version and a phone version).

1. `body.py`, `rig.py`: a human body, shaped and given GEAR's sixteen bones, then put in the menu stance from `pose.json`.
2. `geo.py`, `wear.py`, `k.c`: clothes are cut from the body with room to spare and dropped onto it by a small cloth solver, so the folds are real. Armour, pouches and boots are fitted to the result.
3. `ops1.py`, `vesper.py`, `ops2.py`: the six outfits, plus coats, hoods, faces and hair.
4. `pack.py`: thins the mesh, bakes soft shadows into it and packs it.

The scripts expect to run from `/home/claude/bake` with a copy of MakeHuman's data next door; change the paths at the top of the files to move them. Build the solver with `gcc -O3 -march=native -ffast-math -fno-finite-math-only -shared -fPIC k.c -o k.so -lm`. Python needs numpy, scipy, scikit-image, trimesh, embreex, fast-simplification, pymeshlab and opencv.

## Credit

The bodies underneath start from the MakeHuman base mesh and its shape targets (makehumancommunity.org), released by their authors as CC0 1.0. Everything worn on top is original to this game.
