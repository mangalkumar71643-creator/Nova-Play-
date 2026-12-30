import numpy as np, math
from bl import *
import pose
from human import Rig, rot
n=pose.n
def grid(P,closed=False):
    """faces of a grid of points P[a][b]"""
    A,B=P.shape[:2]; F=[]
    for a in range(A if closed else A-1):
        for b in range(B-1): F.append([a*B+b,((a+1)%A)*B+b,((a+1)%A)*B+b+1,a*B+b+1])
    return P.reshape(-1,3),F
def leather(name,col,rough=.42,scale=420):
    m=mat(name,col,rough); nt=m.node_tree; b=nt.nodes['Principled BSDF']; c=nt.nodes.new('ShaderNodeTexCoord')
    v=nt.nodes.new('ShaderNodeTexVoronoi'); v.feature='DISTANCE_TO_EDGE'; v.inputs['Scale'].default_value=scale; nt.links.new(c.outputs['Object'],v.inputs['Vector'])
    z=nt.nodes.new('ShaderNodeTexNoise'); z.inputs['Scale'].default_value=9; z.inputs['Detail'].default_value=5; nt.links.new(c.outputs['Object'],z.inputs['Vector'])
    b1=nt.nodes.new('ShaderNodeBump'); b1.inputs['Strength'].default_value=.35; b1.inputs['Distance'].default_value=.0006; nt.links.new(v.outputs[0],b1.inputs['Height'])
    b2=nt.nodes.new('ShaderNodeBump'); b2.inputs['Strength'].default_value=.35; b2.inputs['Distance'].default_value=.006; nt.links.new(z.outputs[0],b2.inputs['Height']); nt.links.new(b1.outputs[0],b2.inputs['Normal']); nt.links.new(b2.outputs[0],b.inputs['Normal'])
    return m
def cloth(name,col,rough=.85,scale=900,sheen=.4):
    m=mat(name,col,rough,Sheen_Weight=sheen,Sheen_Roughness=.5); return bump(m,scale,.25,.0006,2)
def stadium(hw,hd,N=160,pw=2.6):
    t=np.linspace(0,2*np.pi,N,endpoint=False); c,s=np.cos(t),np.sin(t)
    return np.stack([hw*np.sign(c)*np.abs(c)**(2/pw),hd*np.sign(s)*np.abs(s)**(2/pw)],1)
def table(cy=.90,z=.76,hw=1.40,hd=.60):
    objs=[]
    def ring(prof,m,name):
        # prof: list of (inset from the table's edge, height)
        P=np.stack([np.concatenate([stadium(hw-i,hd-i)+[0,cy],np.full((160,1),z+h)],1) for i,h in prof],1); V,F=grid(P,True); return mesh(name,V,F,m)
    felt=cloth('felt',(.125,.003,.010),.95,700,.18)
    # the line and the card boxes are painted on the felt
    ring([(.135,.0),(.16,.0)]+[(a,0) for a in np.linspace(.2,.5,8)],felt,'felt'); q=stadium(hw-.5,hd-.5); mesh('fill',[(a,b+cy,z) for a,b in q],[list(range(len(q)))],felt,False)
    ln=mat('line',(.62,.42,.30),.8); ring([(.300,.0007),(.309,.0007)],ln,'line')
    wood=mat('wood',(.17,.055,.022),.28,Coat_Weight=.6,Coat_Roughness=.15); nt=wood.node_tree; w=nt.nodes.new('ShaderNodeTexNoise'); w.inputs['Scale'].default_value=14; w.inputs['Detail'].default_value=8; mp=nt.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value=(.25,9,1); c=nt.nodes.new('ShaderNodeTexCoord'); nt.links.new(c.outputs['Object'],mp.inputs[0]); nt.links.new(mp.outputs[0],w.inputs['Vector']); r=nt.nodes.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].color=(.05,.012,.006,1); r.color_ramp.elements[1].color=(.36,.13,.05,1); r.color_ramp.elements[0].position=.3; r.color_ramp.elements[1].position=.72; nt.links.new(w.outputs[0],r.inputs[0]); nt.links.new(r.outputs[0],nt.nodes['Principled BSDF'].inputs['Base Color'])
    ring([(.088,.002),(.137,.002)],wood,'race')
    gold=mat('gold',(.85,.52,.20),.25,1); ring([(.134,.0),(.134,.0045),(.140,.0045),(.140,0)],gold,'trim')
    rail=leather('rail',(.030,.008,.014),.38)
    a=np.linspace(-.35*np.pi,1.02*np.pi,18); ring([(.046-.047*math.cos(x),.006+.030*math.sin(x)) for x in a],rail,'rail')
    ring([(.03,-.03),(.05,-.10),(.10,-.16),(.4,-.18)],mat('apron',(.03,.006,.01),.5),'apron')
    return z
CHIPS={'red':(.42,.012,.02),'green':(.012,.16,.07),'blue':(.015,.05,.28),'orange':(.55,.20,.03),'black':(.012,.012,.016),'gold':(.55,.36,.08),'purple':(.16,.03,.26)}
_ch={}
def chipmesh(k):
    if k in _ch: return _ch[k]
    N=48; r=.0215; h=.0036; V=[];F=[];M=[]
    prof=[(0,-h/2),(r*.60,-h/2),(r*.66,-h/2),(r-.0006,-h/2),(r,-h/2+.0006),(r,h/2-.0006),(r-.0006,h/2),(r*.66,h/2),(r*.60,h/2),(0,h/2)]
    for a in range(N):
        for x,z in prof: V.append((x*math.cos(2*math.pi*a/N),x*math.sin(2*math.pi*a/N),z))
    B=len(prof)
    for a in range(N):
        for b in range(B-1):
            F.append([a*B+b,((a+1)%N)*B+b,((a+1)%N)*B+b+1,a*B+b+1]); spot=(a%8)<3
            M.append(1 if b in(1,7) else (1 if spot and b in (2,3,4,5,6) else 0))
    me=bpy.data.meshes.new('chip'+k); me.from_pydata(V,[],F); me.materials.append(mat('c'+k,CHIPS[k],.34)); me.materials.append(mat('w'+k,(.72,.68,.62),.36)); me.polygons.foreach_set('material_index',M); me.update(); _ch[k]=me; return me
rng=np.random.default_rng(4)
def stack(x,y,z,k,cnt):
    me=chipmesh(k)
    for i in range(cnt):
        o=bpy.data.objects.new('chip',me); o.location=(x+rng.normal(0,.0007),y+rng.normal(0,.0007),z+.0019+i*.00375); o.rotation_euler=(0,0,rng.uniform(0,6.28)); o.scale=(1.42,1.42,1.12) ; o.location.z=z+.0022+i*.0042; bpy.context.scene.collection.objects.link(o)
def lone(x,y,z,k): stack(x,y,z,k,1)
def card(x,y,z,i,rz=0,w=.088):
    h=w*1.4; img=bpy.data.images.load('cards.png',check_existing=True); m=bpy.data.materials.new('card'); m.use_nodes=True; nt=m.node_tree; t=nt.nodes.new('ShaderNodeTexImage'); t.image=img; b=nt.nodes['Principled BSDF']; b.inputs['Roughness'].default_value=.35; nt.links.new(t.outputs[0],b.inputs['Base Color'])
    # rounded corners
    pts=[]; r=.006
    for cx,cy,a0 in [(w/2-r,h/2-r,0),(-w/2+r,h/2-r,90),(-w/2+r,-h/2+r,180),(w/2-r,-h/2+r,270)]:
        for a in np.linspace(a0,a0+90,6): pts.append((cx+r*math.cos(math.radians(a)),cy+r*math.sin(math.radians(a))))
    c,s=math.cos(rz),math.sin(rz); V=[(x+c*p-s*q,y+s*p+c*q,z+.0012) for p,q in pts]
    o=mesh('card',V,[list(range(len(V)))],m,False); uv=o.data.uv_layers.new(); 
    for l in o.data.loops: p,q=pts[l.vertex_index]; uv.data[l.index].uv=((i+(p/w+.5))/5,q/h+.5)
    so=o.modifiers.new('t','SOLIDIFY'); so.thickness=.0008; so.offset=1; return o
def chair(y=-.255,top=1.00,w=.90,lean=.10):
    L=leather('chair',(.028,.008,.012),.36,260); objs=[]
    def cushion(cx,cy,cz,sx,sy,sz,rx=0,puff=.0,rad=.055,name='cu'):
        bpy.ops.mesh.primitive_cube_add(size=1,location=(cx,cy,cz)); o=bpy.context.object; o.scale=(sx,sy,sz); bpy.ops.object.transform_apply(location=False,scale=True,rotation=False); o.rotation_euler=(rx,0,0)
        b=o.modifiers.new('b','BEVEL'); b.width=rad; b.segments=6; o.modifiers.new('s','SUBSURF').render_levels=2; o.data.materials.append(L); o.data.polygons.foreach_set('use_smooth',[True]*len(o.data.polygons)); return o
    cushion(0,y,top-.075,w,.155,.15,lean,rad=.06); cushion(0,y+.012,top-.40,w*.985,.13,.50,lean,rad=.05)
    # piping between the head roll and the back
    return L
