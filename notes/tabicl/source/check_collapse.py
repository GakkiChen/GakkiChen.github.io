"""
Do rows with the same numbers in a different order get the same output? The numbers behind the
fold-out "Does TabPFN have the same problem?" in the TabICL post.

    pip install tabicl==0.1.4 tabpfn==2.0.9 scikit-learn==1.6.1
    python3 check_collapse.py

Rules
 C1. The data are the 625 rows of the balance scale dataset: every combination of four numbers
     from 1 to 5. All four columns hold the same values equally often.
 C2. The networks are the authors' own, with random weights and no download. What an architecture
     can't tell apart, it can't tell apart with any weights.
 C3. TabPFN v2 gets the 625 rows with their labels as training data, and the same 625 rows without
     labels as test data. Counted are the different outputs for the test rows. It runs with one
     feature per token; the released model puts two into one, which this test leaves out.
 C4. Two outputs count as the same if they differ by less than rounding error.
"""
import itertools, warnings
import torch

warnings.filterwarnings("ignore")
torch.set_default_dtype(torch.float64)
ROWS = torch.tensor(list(itertools.product(range(1, 6), repeat=4)), dtype=torch.float64)      # C1
X = (ROWS - ROWS.mean(0)) / ROWS.std(0)
LABEL = torch.sign(ROWS[:, 2] * ROWS[:, 3] - ROWS[:, 0] * ROWS[:, 1])


def groups(out):
    """Number of different outputs, and whether rows with the same output share the same label."""
    out = ((out - out.mean(0)) / out.std(0) * 1e6).round()                                    # C4
    _, which = torch.unique(out, dim=0, return_inverse=True)
    pure = all(len(LABEL[which == g].unique()) == 1 for g in which.unique())
    return f"{len(which.unique())} different outputs, same output means same label: {pure}"


def tabicl(positions):
    from tabicl.model.embedding import ColEmbedding
    from tabicl.model.interaction import RowInteraction
    torch.manual_seed(0)
    column, row = ColEmbedding(128, 3, 4, 256, 128), RowInteraction(128, 3, 8, 256)
    for p in [*column.parameters(), *row.parameters()]:
        if p.dim() > 1 and not p.any():                 # layers that start at zero would hide everything
            torch.nn.init.normal_(p, std=0.02)
    if not positions:
        row.tf_row.rope = None
    with torch.no_grad():
        return groups(row(column(X[None], train_size=len(X)))[0])


def tabpfn(tags, layers, labels=LABEL):
    from tabpfn.model.encoders import LinearInputEncoderStep, SequentialEncoder
    from tabpfn.model.transformer import PerFeatureTransformer
    torch.manual_seed(1)
    encoder = lambda: SequentialEncoder(LinearInputEncoderStep(num_features=1, emsize=64, replace_nan_by_zero=True, bias=True, in_keys=("main",), out_keys=("output",)))
    net = PerFeatureTransformer(encoder=encoder(), y_encoder=encoder(), ninp=64, nhead=4, nhid=128, nlayers=layers, features_per_group=1, zero_init=False, seed=0,
                                feature_positional_embedding="subspace" if tags else None, decoder_dict={"standard": (None, 3)}).eval()
    with torch.no_grad():                                                                     # C3
        return groups(net(torch.cat([X, X])[:, None], labels[:, None], single_eval_pos=len(X), only_return_standard_out=True).reshape(len(X), -1))


if __name__ == "__main__":
    print("TabICL, no positions:           ", tabicl(False))
    print("TabICL, positions:              ", tabicl(True))
    for n in (1, 2, 3, 6):
        print(f"TabPFN v2, no tags, {n} layer(s):   ", tabpfn(False, n))
    print("TabPFN v2, no tags, equal labels:", tabpfn(False, 3, LABEL * 0))
    for n in (1, 3):
        print(f"TabPFN v2, tags, {n} layer(s):      ", tabpfn(True, n))
