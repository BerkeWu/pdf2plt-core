import sys,re,numpy as np
from scipy import ndimage as ndi
def load(f):
    pts=[];segs=[];cur=None
    for tok in re.split(r';\s*',open(f).read()):
        if tok.startswith('PU') and len(tok)>2:
            x,y=map(int,tok[2:].split(','));cur=(x/40,y/40)
        elif tok.startswith('PD') and len(tok)>2 and cur:
            for p in tok[2:].split(',') and re.findall(r'-?\d+,-?\d+',tok[2:]):
                x,y=map(int,p.split(','));n=(x/40,y/40);segs.append((cur,n));cur=n
    return segs
def raster(segs,H,W,S):
    im=np.zeros((int(H*S)+3,int(W*S)+3),bool)
    for a,b in segs:
        n=int(max(abs(a[0]-b[0]),abs(a[1]-b[1]))*S*2)+2
        t=np.linspace(0,1,n);xs=((a[0]+(b[0]-a[0])*t)*S).astype(int);ys=((a[1]+(b[1]-a[1])*t)*S).astype(int)
        m=(xs>=0)&(ys>=0)&(xs<im.shape[1])&(ys<im.shape[0]);im[ys[m],xs[m]]=1
    return im
A=load(sys.argv[1]);B=load(sys.argv[2]);S=4
W=max(max(p[0] for s in A+B for p in s),1)+5;H=max(max(p[1] for s in A+B for p in s),1)+5
ra=raster(A,H,W,S);rb=raster(B,H,W,S)
best=None
for dy in range(-12,13,2):
  for dx in range(-12,13,2):
    sh=np.roll(np.roll(rb,dy,0),dx,1);sc=(ra&ndi.binary_dilation(sh,iterations=2)).sum()
    if best is None or sc>best[0]:best=(sc,dx,dy)
_,dx,dy=best;rb=np.roll(np.roll(rb,dy,0),dx,1)
print('shift(mm)',dx/S,dy/S)
for tol_mm in (0.25,0.5,1.0):
    it=int(round(tol_mm*S))
    da=ndi.distance_transform_edt(~ra);db=ndi.distance_transform_edt(~rb)
    rec=(db[ra]<=it).mean();pre=(da[rb]<=it).mean()
    print(f'tol {tol_mm}mm  recall(ref covered by test) {rec*100:.2f}%  precision(test on ref) {pre*100:.2f}%')
print('ref len mm',sum(((a[0]-b[0])**2+(a[1]-b[1])**2)**.5 for a,b in A),'test len mm',sum(((a[0]-b[0])**2+(a[1]-b[1])**2)**.5 for a,b in B))
