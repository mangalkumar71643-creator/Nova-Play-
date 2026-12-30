import numpy as np
from human import Rig, rot, align
n=lambda v: np.asarray(v,float)/np.linalg.norm(v)
RF={1:([.30,.35,.35],0),2:([.30,.50,.30],0.05),3:([.42,.62,.35],-0.04),4:([.85,.95,.55],0),5:([1.05,1.0,.6],0)}
LF={1:([.1,.2,.2],0),2:([.2,.3,.2],0),3:([.25,.35,.2],0),4:([.3,.4,.2],0),5:([.35,.45,.2],0)}
RU,RD,RT,RHD,RH=(.17,.12,-.20),(.20,.16,.96),.85,(.02,.22,.97),.25
LU,LD,LT,LHD,LH=(-.20,.07,-.20),(-.16,.90,-.36),-.9,(.05,.98,-.10),-.3
def posed(t=1.0,rig=None):
    r=rig or Rig()
    for b in r.bones: r.R[b]=np.eye(3); r.T[b]=np.zeros(3)
    r.turn('root',rot([1,0,0],-0.12*t))
    r.turn('neck01',rot([1,0,0],-0.06*t)); r.turn('head',rot([0,0,1],-0.05*t))
    r.move('root',np.array([0,0,0.62])-r.H('root'))
    def toward(b,e,d):
        P=r.H(b); c=n(r.H(e)-P); r.aim(b,e,P+n((1-t)*c+t*n(d)))
    def arm(s,ud,fd,tw,hd,htw):
        toward('upperarm01.'+s,'lowerarm01.'+s,ud); toward('lowerarm01.'+s,'wrist.'+s,fd)
        r.twist('lowerarm02.'+s,'wrist.'+s,t*tw*.6)
        W=r.H('wrist.'+s); r.turn('wrist.'+s,rot(W-r.H('lowerarm02.'+s),t*tw*.4))
        toward('wrist.'+s,'finger3-1.'+s,hd); r.twist('wrist.'+s,'finger3-1.'+s,t*htw)
    arm('R',RU,RD,RT,RHD,RH); arm('L',LU,LD,LT,LHD,LH)
    def curl(s,f,angs,spread=0):
        ax=n(r.H('finger5-1.'+s)-r.H('finger2-1.'+s)); d=n(r.H(f'finger{f}-2.{s}')-r.H(f'finger{f}-1.{s}')); pn=n(np.cross(ax,d)); sg=-1 if s=='R' else 1
        if spread: r.turn(f'finger{f}-1.{s}',rot(pn,t*spread))
        for k,a in enumerate(angs):
            if f==1:
                a1=n(np.cross(n(r.H('finger3-1.'+s)-r.H('wrist.'+s)),ax)); axx=n(np.cross(a1,n(r.H(f'finger1-2.{s}')-r.H(f'finger1-1.{s}'))))
            else: axx=ax
            r.turn(f'finger{f}-{k+1}.{s}',rot(axx,t*sg*a))
    for f,a in RF.items(): curl('R',f,*a)
    for f,a in LF.items(): curl('L',f,*a)
    return r
