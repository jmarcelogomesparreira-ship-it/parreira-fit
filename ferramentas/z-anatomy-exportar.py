import bpy, bmesh, json
mapa=json.load(open('/home/claude/za/mapa.json'))
bpy.ops.wm.open_mainfile(filepath='/home/claude/za/sub.blend')
sc=bpy.context.scene; dg=bpy.context.evaluated_depsgraph_get()
grupos={}
def assar(o):
    e=o.evaluated_get(dg); m=bpy.data.meshes.new_from_object(e); m.transform(o.matrix_world); return m
for o in list(sc.objects):
    if o.type!='MESH': continue
    if 'region' in o.name.lower() or 'fascia' in o.name.lower(): continue
    g=mapa.get(o.name,'ossos')
    chave = g if g=='ossos' else (g, o.name[:-2])
    grupos.setdefault(chave,[]).append(assar(o))
nomes={}
ordem=sorted(grupos.keys(), key=lambda k: (k if isinstance(k,str) else k[0]+'|'+k[1]))
# junta por grupo e reduz
novos=[]
for i,k in enumerate(ordem):
    ms=grupos[k]; bm=bmesh.new()
    for m in ms: bm.from_mesh(m)
    nm = 'ossos' if k=='ossos' else f'{k[0]}__{i:03d}'
    if k!='ossos': nomes[nm]=k[1]
    me=bpy.data.meshes.new(nm); bm.to_mesh(me); bm.free()
    ob=bpy.data.objects.new(nm,me); novos.append(ob)
json.dump(nomes,open('/home/claude/za/nomes_musculos.json','w'),ensure_ascii=False,indent=0)
for o in list(bpy.data.objects):
    if o not in novos: bpy.data.objects.remove(o, do_unlink=True)
for ob in novos: sc.collection.objects.link(ob)
for ob in novos:
    r = 0.05 if ob.name=='ossos' else 0.2
    mod=ob.modifiers.new('dec','DECIMATE'); mod.ratio=r
    bpy.context.view_layer.objects.active=ob; ob.select_set(True)
    bpy.ops.object.modifier_apply(modifier='dec'); ob.select_set(False)
    for p in ob.data.polygons: p.use_smooth=True
tot=0
for ob in novos:
    n=sum(len(p.vertices)-2 for p in ob.data.polygons); tot+=n; print(ob.name, n)
print('TOTAL', tot)
for ob in novos: ob.select_set(True)
try:
    bpy.ops.export_scene.gltf(filepath='/home/claude/za/musculos.glb', export_format='GLB', use_selection=True, export_apply=True, export_normals=True, export_materials='NONE', export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=7)
    print('draco ok')
except Exception as e:
    print('sem draco', e)
    bpy.ops.export_scene.gltf(filepath='/home/claude/za/musculos.glb', export_format='GLB', use_selection=True, export_apply=True, export_materials='NONE')
