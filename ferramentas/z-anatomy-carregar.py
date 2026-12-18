import bpy, json, sys
p='/home/claude/za/Z-Anatomy/Startup.blend'
mapa=json.load(open('/home/claude/za/mapa.json'))
bpy.ops.wm.read_factory_settings(use_empty=True)
with bpy.data.libraries.load(p, link=False) as (src, dst):
    dst.objects=[n for n in src.objects if n in mapa]
    dst.collections=['Skeletal system']
sc=bpy.context.scene
for o in dst.objects:
    if o: sc.collection.objects.link(o)
ossos=[]
col=dst.collections[0]
for o in col.all_objects:
    if o.type=='MESH' and o.name not in sc.collection.objects:
        sc.collection.objects.link(o); ossos.append(o.name)
dg=bpy.context.evaluated_depsgraph_get()
def tris(o):
    e=o.evaluated_get(dg); m=e.to_mesh(); m.calc_loop_triangles(); n=len(m.loop_triangles); e.to_mesh_clear(); return n
tm=sum(tris(o) for o in dst.objects if o and o.type=='MESH')
tb=sum(tris(bpy.data.objects[n]) for n in ossos)
print('musculos',len(dst.objects),'tris',tm,'| ossos',len(ossos),'tris',tb)
print('tipos', {o.type for o in dst.objects if o})
print('mods', {m.type for o in dst.objects if o for m in o.modifiers})
o=bpy.data.objects.get('Gluteus maximus muscle.l'); print(o.location, o.dimensions, o.parent)
bpy.ops.wm.save_as_mainfile(filepath='/home/claude/za/sub.blend')
