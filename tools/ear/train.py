"""Learns to tell a struck note from everything else, and is examined on players and a guitar it has not heard. usage: train.py <work folder> [key=value ...]"""
import json, math, sys, time
from pathlib import Path
import numpy as np, torch, torch.nn as nn
W = Path(sys.argv[1]); A = dict(a.split('=') for a in sys.argv[2:]); torch.set_num_threads(int(A.get('threads', 6))); torch.manual_seed(int(A.get('seed', 1)))
M = json.load(open(W / 'meta.json')); X = np.concatenate([np.fromfile(W / p['file'], np.uint8).reshape(-1, M['dim']) for p in M['parts']]); R = [r for p in M['parts'] for r in p['rows']]
src = np.array([r[1] for r in R]); who = np.array([r[2] for r in R]); v = np.array([r[3] for r in R]); p = np.array([r[5] for r in R], np.float32); y = np.array([r[6] for r in R], np.float32); kind = np.array([r[7] for r in R]); size = np.array([r[8] for r in R]); quiet = np.array([r[9] for r in R], np.float32)
FR = M['FR']; use = [i for i, d in enumerate(FR) if int(A.get('lo', -12)) <= d <= int(A.get('hi', 14))]; PF = M['PF']; lo_f = [i for i, d in enumerate(range(M['FINE'][0], M['FINE'][1] + 1)) if d <= int(A.get('hi', 14))]; Z = X[:, 9 * PF:].reshape(len(X), -1, 12)[:, lo_f].reshape(len(X), -1); X = X[:, :9 * PF].reshape(len(X), 9, PF)[:, use]; zd = Z.shape[1]; extra = np.stack([(p - 60) / 12, np.maximum(quiet, -60) / 20], 1).astype(np.float32)
test = {'players 4 and 5': (src == 'gs') & (who >= 4), 'unheard guitar': src == 'jazz'}; hold = np.zeros(len(y), bool) if A.get('all') else np.logical_or.reduce(list(test.values())); tr = np.where(~hold)[0]
class Net(nn.Module):
    def __init__(s, T, a, b): super().__init__(); s.a = nn.Linear(PF, a); s.z = nn.Linear(zd, int(A.get('z', 12))); s.b = nn.Linear(T * a + 2 + int(A.get('z', 12)), b); s.c = nn.Linear(b, 1); s.d = nn.Dropout(float(A.get('drop', .15)))
    def forward(s, x, f, e): z = torch.relu(s.a(x)).flatten(1); return s.c(torch.relu(s.b(torch.cat([s.d(z), torch.relu(s.z(f)), e], 1)))).squeeze(1)
net = Net(len(use), int(A.get('a', 16)), int(A.get('b', 32))); opt = torch.optim.AdamW(net.parameters(), lr=2e-3, weight_decay=float(A.get('wd', 1e-3))); E = int(A.get('ep', 10)); B = 512; X = torch.from_numpy(X); Z = torch.from_numpy(Z); ex = torch.from_numpy(extra); Y = torch.from_numpy(y); t0 = time.time()
sch = torch.optim.lr_scheduler.OneCycleLR(opt, 4e-3, total_steps=E * (len(tr) // B + 1)); g = np.random.default_rng(3); w = torch.from_numpy(np.where(y > 0, 1.0, .55).astype(np.float32))
for e in range(E):
    net.train(); perm = g.permutation(tr); tot = 0
    for i in range(0, len(perm), B): k = torch.from_numpy(perm[i:i + B]); x = X[k].float() / 255; sh = torch.randn(len(k), 1, 1) * .04; x = x + sh; l = nn.functional.binary_cross_entropy_with_logits(net(x, Z[k].float() / 255 + sh[:, :, 0], ex[k]), Y[k] * .96 + .02, weight=w[k]); opt.zero_grad(); l.backward(); opt.step(); sch.step(); tot += l.item() * len(k)
def score(idx):
    net.eval()
    with torch.no_grad(): return np.concatenate([net(X[idx[i:i + 4096]].float() / 255, Z[idx[i:i + 4096]].float() / 255, ex[idx[i:i + 4096]]).numpy() for i in range(0, len(idx), 4096)])
print(f'{len(tr)} examples, {sum(q.numel() for q in net.parameters())} weights, {time.time() - t0:.0f}s, loss {tot / len(tr):.3f}')
for name, m in test.items():
    for vv in sorted(set(v[m])):
        i = np.where(m & (v == vv))[0]; s = score(i); pos, neg = s[y[i] > 0], s[y[i] == 0]; auc = (np.argsort(np.argsort(np.concatenate([pos, neg])))[:len(pos)].mean() - (len(pos) - 1) / 2) / len(neg); out = []
        for want in (.99, .97, .95): th = np.quantile(pos, 1 - want); out.append(f'{want:.0%} of right notes pass: false ' + ' '.join(f'{k} {np.mean(s[(kind[i] == k)] > th):.1%}' for k in ('wrong', 'octave', 'ring', 'last', 'still', 'none') if (kind[i] == k).any()))
        print(f'  {name}, disguise {vv}: auc {auc:.4f} | ' + ' | '.join(out))
if A.get('save'): json.dump(dict(FR=[FR[i] for i in use], PF=PF, zlen=zd // 12, z=[net.z.weight.detach().numpy().round(4).tolist(), net.z.bias.detach().numpy().round(4).tolist()], a=[net.a.weight.detach().numpy().round(4).tolist(), net.a.bias.detach().numpy().round(4).tolist()], b=[net.b.weight.detach().numpy().round(4).tolist(), net.b.bias.detach().numpy().round(4).tolist()], c=[net.c.weight.detach().numpy().round(4).tolist(), net.c.bias.detach().numpy().round(4).tolist()]), open(W / A['save'], 'w'))
