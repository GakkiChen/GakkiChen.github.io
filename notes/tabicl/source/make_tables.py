"""
Draw figures/mine-generated-tables.webp: six synthetic tables from the authors' own generator.

    pip install tabicl==0.1.4 xgboost matplotlib pillow
    python3 make_tables.py ../figures/mine-generated-tables.webp

Rules
 M1. Tables have two features and 600 rows, so that they can be drawn. Everything else is left at
     the settings of the released code.
 M2. Four batches of eight tables are generated, with fixed random seeds. PICK names the six that
     are shown. They were chosen because they show clear patterns, and the caption says so.
 M3. Columns with few different values are spread a little, so that the dots don't cover each other.
"""
import random, sys, warnings
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
import torch
from PIL import Image
from tabicl.prior.dataset import PriorDataset

warnings.filterwarnings("ignore")
PICK = [("mlp_scm", 1, 6), ("mlp_scm", 2, 1), ("mlp_scm", 2, 2), ("tree_scm", 2, 0), ("tree_scm", 1, 7), ("tree_scm", 1, 4)]
COLOUR, MARKER = ["#1f5f99", "#b4530f", "#6f8f3a", "#7a1f1f"], ["o", "s", "^", "D"]


def tables(kind, seed, n=8):                                                                  # M1, M2
    random.seed(seed); np.random.seed(seed); torch.manual_seed(seed)
    data = PriorDataset(batch_size=n, batch_size_per_gp=1, min_features=2, max_features=2, max_classes=4, min_seq_len=None, max_seq_len=600,
                        min_train_size=.5, max_train_size=.9, prior_type=kind, n_jobs=1, device="cpu")
    X, y = [v.to_padded_tensor(0.) if getattr(v, "is_nested", False) else v for v in data.get_batch()[:2]]
    return X.numpy(), y.numpy()


batches, (fig, axes) = {}, plt.subplots(1, 6, figsize=(15.6, 2.75))
for ax, (kind, seed, i) in zip(axes, PICK):
    if (kind, seed) not in batches:
        batches[kind, seed] = tables(kind, seed)
    X, y = batches[kind, seed]
    x, c, rng = X[i], y[i].astype(int), np.random.default_rng(0)
    for j in (0, 1):
        if len(np.unique(x[:, j].round(4))) < 30:                                             # M3
            x[:, j] += rng.uniform(-.035, .035, len(x)) * np.ptp(x[:, j])
    for k in np.unique(c):
        ax.scatter(x[c == k, 0], x[c == k, 1], c=COLOUR[k], marker=MARKER[k], s=11, linewidths=0, alpha=.8)
    ax.set_xticks([]); ax.set_yticks([])
    for spine in ax.spines.values():
        spine.set_color("#cfc6bc")
plt.subplots_adjust(left=.004, right=.996, top=.985, bottom=.015, wspace=.06)
fig.savefig("tables.png", dpi=160, facecolor="white")
Image.open("tables.png").convert("RGB").save(sys.argv[1], quality=88, method=6)
