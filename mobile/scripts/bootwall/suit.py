"""The jacket: the body's own skin-tight helper, let out, then draped as cloth while the body moves from standing into the seat."""
import sys; from bl import *; import pose
from human import Rig
rig=Rig(); N=60; KEY=46
def ease(x): return x*x*(3-2*x)
keys=[ease(k/12) for k in range(13)]
PV=[pose.posed(t,rig).verts() for t in keys]
reset(); sc=bpy.context.scene
sel=[f for f,g in zip(rig.F,rig.G) if g=='helper-tights']; bod=[f for f,g in zip(rig.F,rig.G) if g=='body']
# jacket faces: above the hips, sleeves to just short of the wrist
rest=rig.V; wr={s:(rig.head['lowerarm01.'+s],rig.head['wrist.'+s]) for s in 'LR'}
def keep(f):
    c=rest[f].mean(0)
    s='R' if c[0]>0 else 'L'; a,b=wr[s]; u=(c-a)@(b-a)/((b-a)@(b-a))
    if abs(c[0])>.33 and u>.93: return False
    if c[2]< -.12 and abs(c[0])<.36: return False
    if c[2]>.705: return False
    return True
jf=[f for f in sel if keep(f)]
ids=sorted({i for f in jf for i in f}); mp={v:k for k,v in enumerate(ids)}
JV=PV[0][ids]; o=mesh('jacket',JV,[[mp[i] for i in f] for f in jf])
bpy.context.view_layer.objects.active=o; o.select_set(True)
m=o.modifiers.new('s','SUBSURF'); m.levels=1; bpy.ops.object.modifier_apply(modifier='s')
me=o.data
# a jacket does not show the muscles: smooth the shape, keep its size
ed=np.array([e.vertices for e in me.edges]); nv=len(me.vertices); deg=np.bincount(ed.ravel(),minlength=nv)[:,None]
from collections import Counter
bc=Counter(); 
for p in me.polygons:
    for k in p.edge_keys: bc[k]+=1
bd=np.zeros(nv,bool)
for k,c0 in bc.items():
    if c0==1: bd[list(k)]=True
co=np.array([v.co for v in me.vertices])
for _ in range(40):
    a=np.zeros_like(co); np.add.at(a,ed[:,0],co[ed[:,1]]); np.add.at(a,ed[:,1],co[ed[:,0]]); a/=deg; a[bd]=co[bd]; co=co*.4+a*.6
me.vertices.foreach_set('co',co.ravel()); me.update()
no=np.array([v.normal for v in me.vertices])
off=PV[0].mean(0)-rest.mean(0); sh=rig.head['upperarm01.R']+off
x=np.abs(co[:,0]); arm=np.clip((x-.20)/.08,0,1)
let=.040*(1-arm)+.026*arm
# shoulder pads: square the shoulder line
pad=np.exp(-((x-.185)/.05)**2)*np.exp(-((co[:,2]-(sh[2]+.045))/.05)**2)
co=co+no*let[:,None]+np.stack([np.sign(co[:,0])*.022*pad,0*pad,.020*pad],1)
me.vertices.foreach_set('co',co.ravel()); me.update()
# collider: the body through its poses
b=mesh('body',PV[0],bod); b.shape_key_add(name='Basis')
for k,P in enumerate(PV[1:],1):
    sk=b.shape_key_add(name='k%d'%k); sk.data.foreach_set('co',P.ravel())
b.data.shape_keys.use_relative=False
kb=b.data.shape_keys.key_blocks
et=b.data.shape_keys; et.eval_time=kb[0].frame; et.keyframe_insert('eval_time',frame=1); et.eval_time=kb[-1].frame; et.keyframe_insert('eval_time',frame=KEY)
try:
    for fc in et.animation_data.action.fcurves:
        for kp in fc.keyframe_points: kp.interpolation='LINEAR'
except Exception as e: print('fc',e)
c=b.modifiers.new('c','COLLISION'); b.collision.thickness_outer=.004; b.collision.cloth_friction=12
top=co[:,2]-(sh[2]+.03); pin=np.clip((co[:,2]-(sh[2]+.055))/.03,0,1)*(x<.10)
g=o.vertex_groups.new(name='pin')
for i in np.nonzero(pin>0)[0]: g.add([int(i)],float(pin[i]),'REPLACE')
cl=o.modifiers.new('cl','CLOTH'); s=cl.settings; s.quality=8; s.mass=.30; s.tension_stiffness=40; s.compression_stiffness=30; s.shear_stiffness=15; s.bending_stiffness=9; s.tension_damping=8; s.compression_damping=8; s.bending_damping=.8; s.air_damping=1
cc=cl.collision_settings; cc.collision_quality=4; cc.distance_min=.006; cc.use_self_collision=False
# pinned verts must follow the body: a soft hook by a surface deform would be ideal; the neck barely moves, so shape keys do it
import json
cl.point_cache.frame_start=1; cl.point_cache.frame_end=N; sc.frame_start=1; sc.frame_end=N
# follow: animate the pinned area with keys from the skinned garment
from scipy.spatial import cKDTree
P0=PV[0]; bi=sorted({i for f in bod for i in f}); tr=cKDTree(P0[bi]); d,ix=tr.query(co,k=6); w=1/(d+1e-4)**2; w/=w.sum(1)[:,None]; bi=np.array(bi)
o.shape_key_add(name='Basis')
for k,P in enumerate(PV[1:],1):
    D=((P-P0)[bi[ix]]*w[...,None]).sum(1); sk=o.shape_key_add(name='k%d'%k); sk.data.foreach_set('co',(co+D).ravel())
o.data.shape_keys.use_relative=False; ek=o.data.shape_keys; kb=ek.key_blocks
ek.eval_time=kb[0].frame; ek.keyframe_insert('eval_time',frame=1); ek.eval_time=kb[-1].frame; ek.keyframe_insert('eval_time',frame=KEY)
s.vertex_group_mass='pin'; s.use_dynamic_mesh=True
for f in range(1,N+1):
    sc.frame_set(f)
dg=bpy.context.evaluated_depsgraph_get(); e=o.evaluated_get(dg).to_mesh()
J=np.array([v.co for v in e.vertices]); FJ=[list(p.vertices) for p in e.polygons]
np.savez('suit.npz',rest=co,V=J,F=np.array(FJ,dtype=object),body=PV[-1],allow_pickle=True)
print('jacket',J.shape,J.min(0),J.max(0),'moved',np.abs(J-co).max())
