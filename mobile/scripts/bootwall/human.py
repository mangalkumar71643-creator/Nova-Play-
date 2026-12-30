"""Pose the CC0 MakeHuman base body with numpy: a man seated at a table, seen from behind (faces +Y, metres, Z up)."""
import json, numpy as np
MH='mh/'
def load():
    V=[];F=[];G=[];g=None
    for l in open(MH+'base.obj'):
        if l.startswith('v '): V.append([float(x) for x in l.split()[1:4]])
        elif l.startswith('g '): g=l.split()[1]
        elif l.startswith('f '): F.append([int(t.split('/')[0])-1 for t in l.split()[1:]]); G.append(g)
    V=np.array(V)
    for t,w in [('caucasian-male-young.target',1.0),('universal-male-young-averagemuscle-averageweight.target',.65),('universal-male-young-maxmuscle-averageweight.target',.35),('male-young-averagemuscle-averageweight-idealproportions.target',.6)]:
        for l in open(MH+t):
            if l.startswith('#') or not l.strip(): continue
            i,x,y,z=l.split(); V[int(i)]+=w*np.array([float(x),float(y),float(z)])
    return V,F,G
def conv(V): return np.stack([-V[:,0],V[:,2],V[:,1]],1)*0.1
def rot(axis,a):
    axis=np.asarray(axis,float); axis/=np.linalg.norm(axis); K=np.array([[0,-axis[2],axis[1]],[axis[2],0,-axis[0]],[-axis[1],axis[0],0]])
    return np.eye(3)+np.sin(a)*K+(1-np.cos(a))*K@K
def align(a,b):
    a=a/np.linalg.norm(a); b=b/np.linalg.norm(b); c=np.cross(a,b); s=np.linalg.norm(c); d=a@b
    if s<1e-8: return np.eye(3)
    return rot(c/s,np.arctan2(s,d))
class Rig:
    def __init__(s):
        V,s.F,s.G=load(); s.V=conv(V); sk=json.load(open(MH+'default.mhskel')); W=json.load(open(MH+'default_weights.mhw'))['weights']
        J={k:s.V[v].mean(0) for k,v in sk['joints'].items()}
        s.bones=sk['bones']; s.head={b:J[d['head']] for b,d in s.bones.items()}; s.tail={b:J[d['tail']] for b,d in s.bones.items()}
        s.kids={b:[] for b in s.bones}
        for b,d in s.bones.items():
            if d['parent']: s.kids[d['parent']].append(b)
        s.names=list(s.bones); s.W=np.zeros((len(s.V),len(s.names)))
        for k,b in enumerate(s.names):
            if b in W:
                a=np.array(W[b]); s.W[a[:,0].astype(int),k]=a[:,1]
        t=s.W.sum(1); s.W[t>0]/=t[t>0][:,None]; s.un=t==0
        s.R={b:np.eye(3) for b in s.bones}; s.T={b:np.zeros(3) for b in s.bones}  # x' = R x + T
    def sub(s,b):
        o=[b]
        for k in s.kids[b]: o+=s.sub(k)
        return o
    def H(s,b): return s.R[b]@s.head[b]+s.T[b]
    def E(s,b): return s.R[b]@s.tail[b]+s.T[b]
    def turn(s,b,R,only=None):
        p=s.H(b)
        for k in s.sub(b): s.R[k]=R@s.R[k]; s.T[k]=R@(s.T[k]-p)+p
    def move(s,b,d):
        for k in s.sub(b): s.T[k]=s.T[k]+d
    def aim(s,b,end,to):
        """turn bone b so that the joint `end` (a bone's head) lies toward the point/direction `to`"""
        p=s.H(b); s.turn(b,align(s.H(end)-p,np.asarray(to)-p))
    def twist(s,b,end,a): s.turn(b,rot(s.H(end)-s.H(b),a))
    def verts(s):
        R=np.stack([s.R[b] for b in s.names]); T=np.stack([s.T[b] for b in s.names])
        M=np.einsum('vb,bij->vij',s.W,R); t=s.W@T
        o=np.einsum('vij,vj->vi',M,s.V)+t; o[s.un]=s.V[s.un]; return o
if __name__=='__main__':
    r=Rig(); print(r.V.min(0),r.V.max(0)); 
    for b in ['root','spine05','spine01','neck01','head','upperarm01.R','lowerarm01.R','wrist.R','finger1-1.R','finger2-1.R','finger3-1.R','finger5-1.R','shoulder01.R','clavicle.R']: print(b,r.bones[b]['parent'],r.head[b].round(3),r.tail[b].round(3))
    print('unweighted',r.un.sum())
