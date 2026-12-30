import bpy, numpy as np, math, mathutils
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
def mesh(name,V,F,mat=None,smooth=True,sub=0):
    me=bpy.data.meshes.new(name); me.from_pydata([tuple(v) for v in V],[],[tuple(f) for f in F]); me.update()
    o=bpy.data.objects.new(name,me); bpy.context.scene.collection.objects.link(o)
    if smooth: me.polygons.foreach_set('use_smooth',[True]*len(me.polygons))
    if mat: me.materials.append(mat)
    if sub: m=o.modifiers.new('s','SUBSURF'); m.levels=sub; m.render_levels=sub
    return o
def mat(name,color=(.5,.5,.5),rough=.5,metal=0,**k):
    m=bpy.data.materials.new(name); m.use_nodes=True; b=m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value=(*color,1); b.inputs['Roughness'].default_value=rough; b.inputs['Metallic'].default_value=metal
    for a,v in k.items(): b.inputs[a.replace('_',' ')].default_value=v
    return m
def bump(m,scale=200,strength=.2,dist=.001,detail=4,kind='NOISE',coord='Object'):
    nt=m.node_tree; b=nt.nodes['Principled BSDF']; t=nt.nodes.new('ShaderNodeTexNoise' if kind=='NOISE' else 'ShaderNodeTexVoronoi'); t.inputs['Scale'].default_value=scale
    if kind=='NOISE': t.inputs['Detail'].default_value=detail
    c=nt.nodes.new('ShaderNodeTexCoord'); nt.links.new(c.outputs[coord],t.inputs['Vector'])
    bm=nt.nodes.new('ShaderNodeBump'); bm.inputs['Strength'].default_value=strength; bm.inputs['Distance'].default_value=dist
    nt.links.new(t.outputs[0],bm.inputs['Height']); nt.links.new(bm.outputs[0],b.inputs['Normal']); return m
def look(o,t):
    d=mathutils.Vector(t)-o.location; o.rotation_euler=d.to_track_quat('-Z','Y').to_euler()
def camera(loc,target,width_at,dist_pt,res):
    c=bpy.data.cameras.new('c'); o=bpy.data.objects.new('c',c); o.location=loc; look(o,target); bpy.context.scene.collection.objects.link(o)
    d=(mathutils.Vector(dist_pt)-o.location).length; c.sensor_fit='HORIZONTAL'; c.angle_x=2*math.atan(width_at/2/d); s=bpy.context.scene; s.camera=o; s.render.resolution_x,s.render.resolution_y=res; return o
def area(loc,target,size,power,color=(1,1,1),sy=None):
    l=bpy.data.lights.new('l','AREA'); l.energy=power; l.color=color; l.size=size
    if sy: l.shape='RECTANGLE'; l.size_y=sy
    o=bpy.data.objects.new('l',l); o.location=loc; look(o,target); o.visible_camera=False; bpy.context.scene.collection.objects.link(o); return o
def render(path,samples=64,transparent=True,pct=100):
    s=bpy.context.scene; s.render.engine='CYCLES'; s.cycles.device='CPU'; s.cycles.samples=samples; s.cycles.use_denoising=True; s.cycles.denoiser='OPENIMAGEDENOISE'; s.cycles.use_adaptive_sampling=True
    s.render.film_transparent=transparent; s.render.resolution_percentage=pct; s.render.image_settings.file_format='PNG'; s.render.image_settings.color_mode='RGBA'; s.view_settings.view_transform='AgX'; s.render.threads_mode='AUTO'
    s.render.filepath=path; bpy.ops.render.render(write_still=True)
