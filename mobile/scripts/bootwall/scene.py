import sys; from parts import *; from human import Rig
from mathutils.bvhtree import BVHTree; from mathutils import Vector
from scipy.spatial import cKDTree
out=sys.argv[-1]; opt=dict(a.split('=') for a in sys.argv[1:-1]); spp=int(opt.get('spp',32)); pct=int(opt.get('pct',60)); hairN=int(opt.get('hair',60000)); only=opt.get('view','a')
pose.RF={1:([.10,.35,.30],0),2:([.22,.42,.25],.06),3:([.30,.50,.28],-.10),4:([.62,.80,.45],-.03),5:([.75,.85,.5],0)}
pose.LF={1:([.05,.15,.15],0),2:([.15,.28,.2],.05),3:([.18,.32,.2],0),4:([.22,.36,.2],-.03),5:([.26,.40,.2],-.08)}
rig=pose.posed(); BV=rig.verts(); _p0,_p1=rig.H('neck01'),rig.H('head'); _t=np.clip((BV[:,2]-_p0[2]+.005)/(_p1[2]-_p0[2]),0,1)*(np.abs(BV[:,0])<.16)*(BV[:,1]<.45); _t=_t*_t*(3-2*_t); BV=BV+(BV-(_p0+[0,-.012,0]))*(.13*_t)[:,None]
bodyF=[f for f,g in zip(rig.F,rig.G) if g=='body']; H=rig.H
z=np.load('suit.npz',allow_pickle=True); JV,JF=z['V'].astype(float),[list(f) for f in z['F']]
reset(); sc=bpy.context.scene
skin=mat('skin',(.50,.245,.155),.48,Subsurface_Weight=.12,Subsurface_Scale=.02); bump(skin,260,.12,.0006,3)
bo=mesh('body',BV,bodyF,skin,sub=2); bpy.context.view_layer.update(); ev=bo.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); eV=[tuple(v.co) for v in ev.vertices]; eF=[tuple(p.vertices) for p in ev.polygons]; eb=BVHTree.FromPolygons(eV,eF)
wool=cloth('wool',(.013,.015,.030),.72,1100,.35)
_c=np.array([JV[f].mean(0) for f in JF]); _k=np.ones(len(JF),bool)
for s_ in 'LR':
    a_,b_=H('lowerarm02.'+s_),H('wrist.'+s_); x_=n(b_-a_); _k&=~(((_c-b_)@x_>-.012)&(np.linalg.norm(_c-b_,axis=1)<.10))
JF=[f for f,k_ in zip(JF,_k) if k_]
jk=mesh('jacket',JV,JF,wool,sub=2); jk.modifiers.new('so','SOLIDIFY').thickness=.003
if 'rest' in z.files:
    rc=z['rest']; at=jk.data.attributes.new('rest','FLOAT_VECTOR','POINT'); at.data.foreach_set('vector',rc.astype(float).ravel())
bb=BVHTree.FromPolygons([tuple(v) for v in BV],bodyF); jb=BVHTree.FromPolygons([tuple(v) for v in JV],JF)
nt=wool.node_tree; at_=nt.nodes.new('ShaderNodeAttribute'); at_.attribute_name='rest'; sx=nt.nodes.new('ShaderNodeSeparateXYZ'); nt.links.new(at_.outputs['Vector'],sx.inputs[0])
def M(op,a,b=None,c=None):
    m_=nt.nodes.new('ShaderNodeMath'); m_.operation=op
    for k_,v_ in enumerate((a,b,c)):
        if v_ is None: continue
        if isinstance(v_,(int,float)): m_.inputs[k_].default_value=v_
        else: nt.links.new(v_,m_.inputs[k_])
    return m_.outputs[0]
absx=M('ABSOLUTE',sx.outputs[0]); arm_=M('ADD',M('SUBTRACT',absx,.205),M('MULTIPLY',M('SUBTRACT',sx.outputs[2],1.13),-.10))
seam=M('MINIMUM',absx,M('ABSOLUTE',arm_)); h_=M('SMOOTH_MIN',M('DIVIDE',seam,.0035),1,.3)
bp=nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value=.9; bp.inputs['Distance'].default_value=.0022; nt.links.new(h_,bp.inputs['Height']); pb=nt.nodes['Principled BSDF']; old=pb.inputs['Normal'].links[0].from_node; nt.links.new(bp.outputs[0],old.inputs['Normal'])
print('rest z',z['rest'][:,2].min(),z['rest'][:,2].max(),H('upperarm01.R'))
# --- collars
A,B=H('neck01'),H('head'); ax=n(B-A)
def neckr(a,h):
    c=A+ax*h; d=n(rot(ax,a)@n(np.array([1,0,0])-ax*ax[0]))
    hit=bb.ray_cast(Vector(c+d*.3),Vector(-d)); return c,d,(np.linalg.norm(np.array(hit[0])-c) if hit[0] else .06)
def down(p):
    hit=jb.ray_cast(Vector((p[0],p[1],1.6)),Vector((0,0,-1))); return hit[0].z if hit[0] else None
shirt=mat('shirt',(.80,.80,.84),.75); bump(shirt,1500,.15,.0004,2)
P=[]; Q=[]; ang=np.linspace(0,2*np.pi,96,endpoint=False)
for a in ang:
    c,d,r=neckr(a,.030); rr=max(r,.052)
    P.append([c+d*(rr+o)+ax*h for o,h in [(.014,-.055),(.009,-.02),(.006,.004),(.007,.012),(.0105,.013),(.0125,.007),(.0130,-.008),(.0125,-.022)]])
V,F=grid(np.array(P),True); s_=mesh('scollar',V,F,shirt,sub=2)
# the yoke: cloth over the shoulders up to the neck, meeting the jacket
def top_of(p,z,off,jo=.004):
    b_=bb.ray_cast(Vector((p[0],p[1],z)),Vector((0,0,-1)))[0]; j_=jb.ray_cast(Vector((p[0],p[1],z+.03)),Vector((0,0,-1)))[0]
    return max([q.z+o for q,o in ((b_,off),(j_,jo)) if q is not None] or [z-.08])
rs=np.linspace(0,.105,24); RR=np.array([max(neckr(a,.0)[2],.054) for a in ang]); Y=np.zeros((96,24,3))
for i,a in enumerate(ang):
    c,d,_=neckr(a,.0)
    dh=n(d*[1,1,0])
    for k,x in enumerate(rs):
        p=c+dh*(RR[i]+.013+x); Y[i,k]=[p[0],p[1],top_of(p,c[2]+.035,.030-.016*min(1,x/.08)-.02*np.clip((x-.06)/.04,0,1),.0045-.010*np.clip((x-.060)/.035,0,1))]
Z=Y[...,2]; Y0=Z.copy(); ok=np.array([[(bb.ray_cast(Vector((q[0],q[1],1.25)),Vector((0,0,-1)))[0] or Vector((0,0,0))).z>1.0 and np.sin(ang[i])<.62 for q in Y[i]] for i in range(96)])
lo=np.where(rs[None,:]<.062,Y0+.0015,Z-1)
def sm(k=.5): Z[:,1:-1]=Z[:,1:-1]*(1-k)+k/4*(Z[:,2:]+Z[:,:-2]+np.roll(Z,1,0)[:,1:-1]+np.roll(Z,-1,0)[:,1:-1])
for _ in range(60): sm(); Z[:]=np.maximum(Z,lo)
for _ in range(5): sm()
V,F=grid(Y,True); F=[f for f in F if ok.ravel()[f].all()]; yk=mesh('yoke',V,F,wool,sub=2)
bk=np.linspace(np.pi*1.5-2.1,np.pi*1.5+2.1,84)
yt=cKDTree(Y.reshape(-1,3)[:,:2])
def yz(p):
    d_,i_=yt.query(p[:2],k=4); w_=1/(d_+1e-4); return (Y.reshape(-1,3)[i_,2]*w_).sum()/w_.sum()
for a in bk:
    c,d,r=neckr(a,.012); rr=max(r,.054); t=abs(a-np.pi*1.5)/2.1; dh=n(d*[1,1,0]); g_=c+d*(rr+.016); base=yz(c+dh*(rr+.018)); top=max(.013-.030*t**2,0)
    row=[g_+[0,0,base-g_[2]-.004],g_+[0,0,(base-g_[2])*.4],g_+ax*top,c+d*(rr+.0195)+ax*(top+.004),c+d*(rr+.0245)+ax*(top-.001)]
    for w_,l_ in ((.036,.016),(.048,.008),(.060,.0045),(.071,.0035)):
        p=c+dh*(rr+w_*(1-.12*t)); row.append(np.array([p[0],p[1],min(yz(p)+l_,row[-1][2]-.002)]))
    Q.append(row)
Q=np.array(Q)
for _ in range(8): Q[1:-1]=Q[1:-1]*.4+.3*(Q[:-2]+Q[2:])
V,F=grid(Q); jc=mesh('jcollar',V,F,wool,sub=2); so=jc.modifiers.new('so','SOLIDIFY'); so.thickness=.004; so.offset=1
# --- cuffs
for s in 'LR':
    w0,w1=H('lowerarm02.'+s),H('wrist.'+s); wx=n(w1-w0); u=n(np.cross(wx,[0,0,1])); v=np.cross(wx,u)
    def rad(a,h,tr):
        c=w1+wx*h; d=np.cos(a)*u+np.sin(a)*v; hit=tr.ray_cast(Vector(c+d*.12),Vector(-d)); return c,d,(np.linalg.norm(np.array(hit[0])-c) if hit[0] and hit[3]<.12 else .034)
    R_=np.array([[rad(a,h,bb)[2] for h in (-.05,-.025,.0,.021)] for a in ang]); R_=np.maximum(R_,.022)
    for _ in range(12): R_=R_*.5+.25*(np.roll(R_,1,0)+np.roll(R_,-1,0))
    P=np.array([[w1+wx*h+(np.cos(a)*u+np.sin(a)*v)*(R_[i,k]+.0065) for k,h in enumerate((-.05,-.025,.0,.021))]+[w1+wx*.021+(np.cos(a)*u+np.sin(a)*v)*(R_[i,3]+.003),w1-wx*.005+(np.cos(a)*u+np.sin(a)*v)*(R_[i,2]+.003)] for i,a in enumerate(ang)])
    V,F=grid(P,True); mesh('cuff',V,F,shirt,sub=2)
# --- hair: short back and sides, longer combed top
hb=H('head'); he=rig.E('head'); tri=[]; 
HC=hb+np.array([0,.0,.085]); yaw=rot([0,0,1],-.05)
bv=BV[sorted({i for f in bodyF for i in f})]; hb=_p0+(hb-_p0)*1.13; HC=_p0+(HC-_p0)*1.13; headtop=bv[bv[:,2]>hb[2]][:,2].max(); front=bv[bv[:,2]>hb[2]][:,1].max(); back=bv[bv[:,2]>hb[2]+.03][:,1].min()
print('head',hb,headtop,front,back)
for f in bodyF:
    c=BV[f].mean(0)
    if c[2]<hb[2]-.075: continue
    q=yaw.T@(c-HC); yy=(q[1]-(back-HC[1]))/(front-back)   # 0 = back of the head, 1 = face
    zt=(c[2]-hb[2])/(headtop-hb[2]); side=abs(q[0])
    line=np.interp(yy,[0,.25,.42,.50,.58,.72,.80,.9,1.],[-.36,-.34,-.10,.20,.30,.62,.80,.93,1.2])
    if side>.080 and zt<.52 and .30<yy<.75: continue
    if zt>line+.02: tri+=[[f[0],f[1],f[2]],[f[0],f[2],f[3]]] if len(f)==4 else [f]
T=BV[np.array(tri)]; nr=np.cross(T[:,1]-T[:,0],T[:,2]-T[:,0]); ar=np.linalg.norm(nr,axis=1); nr/=ar[:,None]
R=np.random.default_rng(7); ix=R.choice(len(T),hairN,p=ar/ar.sum()); u_,v_=R.random(hairN),R.random(hairN); fl=u_+v_>1; u_[fl],v_[fl]=1-u_[fl],1-v_[fl]
def mask(P_):
    q=(P_-HC)@yaw; yy=(q[:,1]-(back-HC[1]))/(front-back); zt=(P_[:,2]-hb[2])/(headtop-hb[2]); ln=np.interp(yy,[0,.25,.42,.50,.58,.72,.80,.9,1.],[-.36,-.34,-.10,.20,.30,.62,.80,.93,1.2])
    m_=np.clip((zt-ln+.02)/.30,0,1); m_[(np.abs(q[:,0])>.080)&(zt<.52)&(yy>.30)&(yy<.75)]=0; return m_
at=bo.data.attributes.new('scalp','FLOAT','POINT'); at.data.foreach_set('value',mask(BV)*(BV[:,2]>hb[2]-.09))
nt=skin.node_tree; ab=nt.nodes.new('ShaderNodeAttribute'); ab.attribute_name='scalp'; mx=nt.nodes.new('ShaderNodeMix'); mx.data_type='RGBA'; mx.inputs[6].default_value=nt.nodes['Principled BSDF'].inputs['Base Color'].default_value[:]; mx.inputs[7].default_value=(.012,.008,.007,1); nt.links.new(ab.outputs['Fac'],mx.inputs[0]); nt.links.new(mx.outputs[2],nt.nodes['Principled BSDF'].inputs['Base Color'])
root=T[ix,0]+(T[ix,1]-T[ix,0])*u_[:,None]+(T[ix,2]-T[ix,0])*v_[:,None]; N0=nr[ix]; hs=np.sign((N0*(root-HC)).sum(1)); N0*=hs[:,None]
nn=[eb.find_nearest(Vector(p)) for p in root]; root=np.array([q[0] for q in nn]); N1=np.array([q[1] for q in nn]); N0=N1*np.sign((N1*N0).sum(1))[:,None]
crown=HC+yaw@np.array([.014,-.052,.120]); zt=np.clip((root[:,2]-hb[2])/(headtop-hb[2]),-.4,1); 
# combing: away from the whorl at the crown, down at the back and sides, forward and a little to the right on top
away=root-crown; topw=np.clip((zt-.72)/.22,0,1)[:,None]; fwd=yaw@np.array([.55,.80,.05])
aw=np.linalg.norm(away,axis=1)[:,None]; D=away/aw*np.clip(aw/.035,0,1)+np.clip(1-aw/.05,0,1)*fwd*1.3+np.array([0,0,-.55])*(1-topw)+topw*fwd*.9
D-=N0*(D*N0).sum(1)[:,None]; D/=np.linalg.norm(D,axis=1)[:,None]
L=np.interp(zt,[-.4,-.1,.2,.5,.75,1],[.003,.005,.010,.020,.040,.055])*R.uniform(.75,1.15,hairN)
G=R.choice(hairN,hairN//45,replace=False); gd,gi=cKDTree(root[G]).query(root); lift=np.interp(zt,[-.4,.3,.75,1],[.20,.30,.42,.50])
gj=R.normal(0,.22,(len(G),3)); K=8; ts=np.linspace(0,1,K)
pts=np.zeros((hairN,K,3)); p=root-N0*.001
d=N0*lift[:,None]+D+gj[gi]+R.normal(0,.09,(hairN,3)); d/=np.linalg.norm(d,axis=1)[:,None]
hbv=BVHTree.FromPolygons([tuple(v) for v in BV],bodyF); step=(L/(K-1))[:,None]
for k in range(K):
    pts[:,k]=p; p=p+d*step
    d=d-N0*(.16*lift/.6)[:,None]+np.array([0,0,-.05]); d/=np.linalg.norm(d,axis=1)[:,None]
gp=pts[G][gi]; cl=(np.clip(ts-.15,0,1)**1.2)[None,:,None]*np.interp(L,[.010,.03],[0,.55])[:,None,None]; pts=pts*(1-cl)+(gp+(root-root[G][gi])[:,None]*.55)*cl
hc=bpy.data.hair_curves.new('hair'); hc.add_curves([K]*hairN); hc.attributes['position'].data.foreach_set('vector',pts.reshape(-1,3).ravel())
ra=hc.attributes.get('radius') or hc.attributes.new('radius','FLOAT','POINT'); ra.data.foreach_set('value',np.tile(np.interp(ts,[0,.7,1],[.000085,.00007,.00002])*1.35,hairN))
hm=bpy.data.materials.new('hair'); hm.use_nodes=True; nt=hm.node_tree; hbx=nt.nodes.new('ShaderNodeBsdfHairPrincipled'); hbx.parametrization='COLOR'; hbx.inputs['Color'].default_value=(.0045,.0032,.0030,1); hbx.inputs['Roughness'].default_value=.26; hbx.inputs['Radial Roughness'].default_value=.4; hbx.inputs['IOR'].default_value=1.38; nt.links.new(hbx.outputs[0],nt.nodes['Material Output'].inputs[0])
hc.materials.append(hm); ho=bpy.data.objects.new('hair',hc); sc.collection.objects.link(ho)
# --- cigar, held between the first two fingers
i2=(H('finger2-2.R')+H('finger2-3.R'))/2; m2=(H('finger3-2.R')+H('finger3-3.R'))/2; c0=(i2+m2)/2; fd=n((H('finger2-3.R')-H('finger2-1.R'))+(H('finger3-3.R')-H('finger3-1.R'))); sp=n(m2-i2); cd=n(np.cross(fd,sp)); 
if cd[0]<0: cd=-cd
cd=n(cd+np.array([.15,0,.42])); print('cigar dir',cd,'fd',fd,'gap',np.linalg.norm(m2-i2)); r0=.0088; cs=c0+fd*.004
e1=n(np.cross(cd,[0,0,1.])); e2=np.cross(cd,e1)
def tube(prof,m,name):
    P=np.array([[cs+cd*x+(np.cos(a)*e1+np.sin(a)*e2)*r for x,r in prof] for a in np.linspace(0,2*np.pi,28,endpoint=False)]); V,F=grid(P,True); return mesh(name,V,F,m)
cg=mat('cigar',(.14,.052,.022),.6); bump(cg,120,.5,.001,6)
tube([(-.050,0),(-.050,.0045),(-.046,.0072),(-.036,r0),(.072,r0)],cg,'cig'); tube([(-.030,r0+.0002),(-.030,r0+.0006),(-.016,r0+.0006),(-.016,r0+.0002)],mat('band',(.80,.50,.16),.25,1),'band')
em=mat('ember',(.1,.01,0),.8); em.node_tree.nodes['Principled BSDF'].inputs['Emission Color'].default_value=(1,.18,.02,1); em.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value=14; tube([(.072,r0+.0001),(.0745,r0+.0001)],em,'ember')
ash=mat('ash',(.42,.40,.39),.95); bump(ash,700,1,.002,6); tube([(.0745,r0),(.084,r0-.0004),(.0895,r0-.002),(.091,0)],ash,'ash'); tip=cs+cd*.09
# --- table, chips, cards, chair
z0=table(); cy=.90
for i in range(5): card((i-2)*.128,cy+.155,z0,i,R.normal(0,.02),.100)
for x,y,k,c in [(-.50,1.22,'red',7),(-.43,1.25,'green',15),(-.355,1.26,'orange',17),(-.28,1.26,'blue',16),(-.21,1.23,'red',11),(.21,1.26,'blue',14),(.28,1.24,'red',9),(.52,1.24,'gold',9),(.45,1.25,'purple',12),(-.19,.62,'gold',10),(-.12,.60,'green',7),(.13,.60,'green',9),(.20,.62,'blue',10),(.27,.61,'black',9)]: stack(x,y,z0,k,c)
for x,y,k in [(-.52,.78,'blue'),(.56,.74,'red'),(.60,1.06,'red'),(-.62,1.04,'gold'),(.62,.79,'gold')]: lone(x,y,z0,k)
chair(w=.84)
# --- light: the wall of games in front, a soft key from above, a little from behind the camera
wl=bpy.data.worlds.new('w'); sc.world=wl; wl.node_tree.nodes['Background'].inputs[0].default_value=(.020,.006,.012,1)
img=bpy.data.images.load(opt.get('strip','strip.png')); wm=bpy.data.materials.new('wall'); wm.use_nodes=True; nt=wm.node_tree; t=nt.nodes.new('ShaderNodeTexImage'); t.image=img; e=nt.nodes.new('ShaderNodeEmission'); e.inputs[1].default_value=5.5; nt.links.new(t.outputs[0],e.inputs[0]); nt.links.new(e.outputs[0],nt.nodes['Material Output'].inputs[0])
P=np.array([[[4.2*math.sin(a),4.6*math.cos(a)-.3,h] for h in (.9,3.0)] for a in np.linspace(-.72,.72,25)]); V,F=grid(P); w=mesh('wall',V,F,wm); uv=w.data.uv_layers.new()
for l in w.data.loops: uv.data[l.index].uv=((l.vertex_index//2)/24,l.vertex_index%2)
w.visible_camera=False
area((0,2.6,3.2),(0,.2,1.05),1.6,46,(1,.30,.36),.5)          # red rim from the wall's side
area((-1.7,.9,2.7),(0,.7,.9),.7,26,(1,.78,.70)); area((1.9,.5,2.4),(.3,.2,1.1),.5,30,(1,.62,.62))
area((.9,-2.6,3.0),(0,0,1.0),1.2,17,(.80,.80,1.0)); area((0,1.05,3.1),(0,1.05,.76),.9,30,(1,.74,.66))
cams={'a':((0,-3.3,2.72),(0,.30,1.00),1.27,(0,.1,1.05),(1240,1140)),'f':((0,-3.3,2.72),(0,.30,1.00),1.27,(0,.1,1.05),(1240,1140)),'h':((.45,-1.0,1.55),(.42,.33,1.22),.36,(.42,.33,1.22),(800,800)),'n':((.25,-1.3,1.75),(0,.1,1.25),.50,(0,.1,1.25),(900,800)),'l':((-.35,-1.0,1.8),(-.33,.45,.85),.5,(-.33,.45,.85),(800,800))}
def floor():
    for o in list(sc.objects):
        if o.type in('MESH','CURVES') and o.name!='wall': o.hide_render=True
    fm=mat('floor',(.030,.004,.010),.16,Specular_IOR_Level=.8); nt=fm.node_tree; c=nt.nodes.new('ShaderNodeTexCoord'); bk_=nt.nodes.new('ShaderNodeTexBrick'); bk_.offset=0; bk_.inputs['Scale'].default_value=1; bk_.inputs['Brick Width'].default_value=.62; bk_.inputs['Row Height'].default_value=.62; bk_.inputs['Mortar Size'].default_value=.006; bk_.inputs['Color1'].default_value=(.045,.006,.015,1); bk_.inputs['Color2'].default_value=(.024,.003,.009,1); bk_.inputs['Mortar'].default_value=(.004,.0,.001,1)
    mp=nt.nodes.new('ShaderNodeMapping'); mp.inputs['Rotation'].default_value=(0,0,.785); nt.links.new(c.outputs['Object'],mp.inputs[0]); nt.links.new(mp.outputs[0],bk_.inputs['Vector']); nt.links.new(bk_.outputs[0],nt.nodes['Principled BSDF'].inputs['Base Color']); bump(fm,7,.05,.01,3)
    mesh('floor',[(-9,-3,0),(9,-3,0),(9,4.3,0),(-9,4.3,0)],[[0,1,2,3]],fm,False)
    P=np.array([[[4.2*math.sin(a),4.6*math.cos(a)-.3,h] for h in (.02,3.0)] for a in np.linspace(-.72,.72,25)]); w.data.vertices.foreach_set('co',P.reshape(-1,3).ravel()); w.data.update()
for v in only:
    if v=='f': floor()
    if sc.camera: bpy.data.objects.remove(sc.camera)
    camera(*cams[v]); bpy.context.view_layer.update()
    if v=='a':
        from bpy_extras.object_utils import world_to_camera_view as wc
        for nm,p in [('tip',tip),('wallfoot',(0,4.3,0)),('floorfar',(0,4.3,.9)),('cardL',(-.28,cy,z0))]: q=wc(sc,sc.camera,Vector(p)); print('AT',nm,round(q.x*1240),round((1-q.y)*1080))
    render(f'{out}_{v}.png',spp,True,pct)
