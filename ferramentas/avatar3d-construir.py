"""Monta os avatares 3D do Parreira Fit a partir dos Universal Base Characters (Quaternius, CC0).
Gera, para cada sexo: corpo + roupa de academia + tênis + cabelos + shape keys (gordura, cintura, quadril,
busto, braço, coxa) e um JSON com as circunferências do modelo (para converter medidas reais em influências).
Uso: python avatar3d-construir.py <pasta_entrada> <pasta_saida>"""
import bpy, bmesh, sys, json, math
from mathutils import Vector
IN, OUT = sys.argv[-2], sys.argv[-1]

def limpar():
    bpy.ops.wm.read_factory_settings(use_empty=True)

def importar(f):
    antes = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=f, merge_vertices=True)
    return [o for o in bpy.data.objects if o not in antes]

def gauss(x, c, s): return math.exp(-((x-c)/s)**2)

def peso_grupos(o, v, nomes):
    idx = {g.index for g in o.vertex_groups if g.name in nomes}
    return sum(g.weight for g in v.groups if g.group in idx)

def hull_perim(pts):
    pts = sorted(set((round(p[0],5), round(p[1],5)) for p in pts))
    if len(pts) < 3: return 0
    def cr(o,a,b): return (a[0]-o[0])*(b[1]-o[1])-(a[1]-o[1])*(b[0]-o[0])
    lo=[];
    for p in pts:
        while len(lo)>=2 and cr(lo[-2],lo[-1],p)<=0: lo.pop()
        lo.append(p)
    up=[]
    for p in reversed(pts):
        while len(up)>=2 and cr(up[-2],up[-1],p)<=0: up.pop()
        up.append(p)
    h = lo[:-1]+up[:-1]
    return sum(math.dist(h[i], h[(i+1)%len(h)]) for i in range(len(h)))

def secao(coords, faces, eixo, nivel, filtro):
    """pontos onde as arestas cruzam o plano eixo=nivel (eixo 2=z, 0=x), filtrados"""
    pts=[]
    for f in faces:
        n=len(f)
        for i in range(n):
            a,b = coords[f[i]], coords[f[(i+1)%n]]
            da, db = a[eixo]-nivel, b[eixo]-nivel
            if da*db < 0:
                t = da/(da-db); p = a.lerp(b, t)
                if filtro(p): pts.append(p)
    return pts

def circ(coords, faces, eixo, nivel, filtro):
    pts = secao(coords, faces, eixo, nivel, filtro)
    if eixo==2: return hull_perim([(p.x,p.y) for p in pts])
    return hull_perim([(p.y,p.z) for p in pts])

def construir(sexo):
    limpar()
    novos = importar(f'{IN}/{"Female" if sexo=="F" else "Male"}.glb')
    arm = [o for o in novos if o.type=='ARMATURE'][0]
    body = max([o for o in novos if o.type=='MESH'], key=lambda o: len(o.data.vertices))
    for o in novos:
        if o.type=='MESH' and o.name.startswith('Icosphere'): bpy.data.objects.remove(o)
    body.name = 'Corpo'
    B = lambda n: arm.matrix_world @ arm.data.bones[n].head_local
    zPel, zSp1, zSp2, zSp3, zNeck = B('pelvis').z, B('spine_01').z, B('spine_02').z, B('spine_03').z, B('neck_01').z
    zThigh, zKnee = B('thigh_l').z, B('calf_l').z
    xSh = B('upperarm_l').x
    zWaist = (zSp1+zSp2)/2 if sexo=='F' else zSp1+0.02
    zHip = zPel - 0.03
    zBust = zSp3 - 0.03
    zArm = B('upperarm_l').z; xArm = (B('upperarm_l').x + B('lowerarm_l').x)/2
    zCoxa = zThigh - 0.12
    me = body.data
    me.update()
    base = [v.co.copy() for v in me.vertices]
    nrm = [v.normal.copy() for v in me.vertices]
    faces = [tuple(p.vertices) for p in me.polygons]
    torso = {'pelvis','spine_01','spine_02','spine_03'}
    def wt(v, nomes): return min(1.0, peso_grupos(body, v, nomes))
    def tronco_ok(co): return abs(co.x) < xSh+0.02 and co.z < zNeck
    # ---- máscaras por região
    M = {k: [0.0]*len(base) for k in ['gordura','barriga','pneu','cintura','quadril','busto','braco','coxa']}
    D = {}   # direção extra (barriga vai pra frente e um pouco pra baixo)
    for i,v in enumerate(me.vertices):
        co, n = base[i], nrm[i]
        frente = max(0.0, -n.y); tras = max(0.0, n.y)
        wT = wt(v, torso); wTh = wt(v, {'thigh_l','thigh_r'}); wUA = wt(v, {'upperarm_l','upperarm_r'})
        wN = wt(v, {'neck_01'}); wCl = wt(v, {'clavicle_l','clavicle_r'})
        lado = abs(n.x)
        # gordura geral: leve no corpo todo (rosto/pescoço, braços, coxas, quadril, peito)
        g = 0.0
        g += wT * gauss(co.z, zWaist-0.02, 0.14) * 0.45
        g += (wT+wTh) * gauss(co.z, zHip-0.03, 0.10) * (0.35 + (0.35 if sexo=='F' else 0.1)*tras)
        g += wTh * (0.22 + (0.25 if sexo=='F' else 0.08)*gauss(co.z, zCoxa, 0.12))
        g += wUA * 0.3 + wCl*0.15
        g += wT * gauss(co.z, zBust, 0.09) * 0.3
        g += wN * 0.5 * gauss(co.z, zNeck+0.02, 0.05)
        M['gordura'][i] = min(1.0, g)
        # barriga: frente, abaixo do umbigo pesa mais
        M['barriga'][i] = (wT + 0.6*wTh*gauss(co.z, zPel, 0.05)) * gauss(co.z, zWaist-0.05, 0.085) * (frente**1.3) * (1.0 if abs(co.x) < 0.16 else 0.5)
        # pneuzinho: laterais e lombar na altura da cintura
        M['pneu'][i] = wT * gauss(co.z, zWaist-0.02, 0.055) * (0.25 + 0.9*lado + 0.45*tras) * (1 - 0.6*frente)
        M['cintura'][i] = wT * gauss(co.z, zWaist, 0.075) * (0.85 + 0.35*frente)
        M['quadril'][i] = (wT+wTh) * gauss(co.z, zHip, 0.075) * (0.8 + 0.5*tras)
        M['busto'][i]   = wT * gauss(co.z, zBust, 0.06) * (frente**1.2 if sexo=='F' else 0.3+0.7*frente) * (1.0 if abs(co.x)<xSh else 0.3)
        M['braco'][i]   = wUA * gauss(co.x if co.x>0 else -co.x, xArm, 0.12)
        M['coxa'][i]    = wTh * gauss(co.z, zCoxa, 0.13)
    AMP = {'gordura':0.035, 'barriga':0.10, 'pneu':0.045, 'cintura':0.04, 'quadril':0.04, 'busto':0.035, 'braco':0.025, 'coxa':0.03}
    # suaviza as máscaras pelos vizinhos (2 passadas)
    viz = [[] for _ in base]
    for e in me.edges: a,b = e.vertices; viz[a].append(b); viz[b].append(a)
    for k in M:
        m = M[k]
        for _ in range(3): m = [0.5*m[i] + 0.5*(sum(m[j] for j in viz[i])/len(viz[i]) if viz[i] else m[i]) for i in range(len(m))]
        M[k] = m
    body.shape_key_add(name='Basis')
    trava = {'Head','neck_01','hand_l','hand_r','foot_l','foot_r','ball_l','ball_r'} | {g.name for g in body.vertex_groups if any(t in g.name for t in ('index','middle','pinky','ring','thumb'))}
    livre = [1.0 - min(1.0, wt(v, trava)) for v in me.vertices]
    liso = [c.copy() for c in base]
    for it in range(24):
        fator = 0.5 if it % 2 == 0 else -0.53
        nova = []
        for i,c in enumerate(liso):
            if not viz[i] or livre[i] <= 0: nova.append(c); continue
            m = Vector((0,0,0))
            for j in viz[i]: m += liso[j]
            m /= len(viz[i])
            nova.append(c + (m - c)*fator*livre[i])
        liso = nova
    sk = body.shape_key_add(name='liso')
    for i in range(len(base)): sk.data[i].co = liso[i]
    for k in M:
        sk = body.shape_key_add(name=k)
        for i in range(len(base)):
            d = nrm[i]*AMP[k]*M[k][i]
            if k=='barriga': d = d*0.55 + Vector((0, -1, -0.25))*AMP[k]*M[k][i]*0.6
            sk.data[i].co = base[i] + d
    # ---- circunferências do modelo (cm) e quanto cada key muda
    def mede(coords):
        return {
          'cintura': circ(coords, faces, 2, zWaist, lambda p: abs(p.x)<xSh-0.02),
          'quadril': circ(coords, faces, 2, zHip, lambda p: abs(p.x)<0.45),
          'busto':   circ(coords, faces, 2, zBust, lambda p: abs(p.x)<xSh-0.01),
          'braco':   circ(coords, faces, 0, xArm, lambda p: abs(p.z-zArm)<0.12),
          'coxa':    circ(coords, faces, 2, zCoxa, lambda p: p.x>0.0),
          'pescoco': circ(coords, faces, 2, zNeck+0.03, lambda p: abs(p.x)<0.12)}
    m0 = mede(base)
    tab = {'base':{k:round(v*100,2) for k,v in m0.items()}, 'keys':{}}
    for kb in body.data.shape_keys.key_blocks[1:]:
        mk = mede([d.co for d in kb.data])
        tab['keys'][kb.name] = {k: round((mk[k]-m0[k])*100,2) for k in m0}
    tab['niveis'] = {'cintura':zWaist,'quadril':zHip,'busto':zBust,'coxa':zCoxa,'pescoco':zNeck+0.03,'braco_x':xArm,'braco_z':zArm,'altura':max(v.z for v in base)}
    print(sexo, json.dumps(tab))
    # ---- roupas: copia faces do corpo, afasta pela normal
    def roupa(nome, cortes, manter, off, cor, uv=None):
        """cortes: planos (co, no) para cortes retos; manter(centro_da_face) decide o que fica"""
        bpy.ops.object.select_all(action='DESELECT'); body.select_set(True); bpy.context.view_layer.objects.active = body
        bpy.ops.object.duplicate(); r = bpy.context.active_object; r.name = nome
        bm = bmesh.new(); bm.from_mesh(r.data)
        for co, no in cortes:
            geom = bm.verts[:] + bm.edges[:] + bm.faces[:]
            bmesh.ops.bisect_plane(bm, geom=geom, plane_co=Vector(co), plane_no=Vector(no), dist=0.0001)
        bm.faces.ensure_lookup_table()
        apagar = [f for f in bm.faces if not manter(f.calc_center_median())]
        bmesh.ops.delete(bm, geom=apagar, context='FACES')
        soltos = [v for v in bm.verts if not v.link_faces]; bmesh.ops.delete(bm, geom=soltos, context='VERTS')
        if uv:
            w, z0, z1 = uv; lay = bm.loops.layers.uv.active
            for f in bm.faces:
                for lp in f.loops:
                    c = lp.vert.co; lp[lay].uv = ((c.x + w)/(2*w), (c.z - z0)/(z1 - z0))
        bm.to_mesh(r.data); bm.free(); r.data.update()
        nr = [v.normal.copy() for v in r.data.vertices]; ps = [v.co.copy() for v in r.data.vertices]
        dd = [off(p) if callable(off) else off for p in ps]
        for kb in r.data.shape_keys.key_blocks:
            for i in range(len(nr)): kb.data[i].co = kb.data[i].co + nr[i]*dd[i]
        mat = bpy.data.materials.new(nome); mat.use_nodes = True
        p = mat.node_tree.nodes['Principled BSDF']; p.inputs['Base Color'].default_value = cor; p.inputs['Roughness'].default_value = 0.8
        if uv:   # textura branca só para o exportador manter as UVs (o app troca pelo logo)
            img = bpy.data.images.get('branco4') or bpy.data.images.new('branco4', 4, 4); img.pixels = [1.0]*64
            tx = mat.node_tree.nodes.new('ShaderNodeTexImage'); tx.image = img
            mat.node_tree.links.new(tx.outputs['Color'], p.inputs['Base Color'])
        r.data.materials.clear(); r.data.materials.append(mat)
        return r
    Z = lambda z: ((0,0,z),(0,0,1)); X = lambda x: ((x,0,0),(1,0,0))
    if sexo=='F':
        zt0, zt1, xt, zf = zBust-0.09, zNeck-0.03, xSh-0.005, zBust+0.08
        def top_ok(c):
            if not (zt0<c.z<zt1): return False
            if c.z<zf: return abs(c.x)<0.30
            if abs(c.x)>=xt: return False
            if c.y<0 and abs(c.x)<0.055 and c.z>zf+0.03: return False      # decote
            return True
        roupa('Top', [Z(zt0), Z(zt1), Z(zf), Z(zf+0.03), X(xt), X(-xt), X(0.055), X(-0.055)], top_ok,
              lambda co: 0.007 + 0.012*gauss(co.z, zBust, 0.05), (1,1,1,1))
        roupa('Faixa', [Z(zt0), Z(zt0+0.022)], lambda c: zt0<c.z<zt0+0.022 and abs(c.x)<0.30, lambda co: 0.010 + 0.012*gauss(co.z, zBust, 0.05), (1,1,1,1))
        roupa('Logo', [Z(zt0+0.026), Z(zt0+0.062), X(0.075), X(-0.075)], lambda c: zt0+0.026<c.z<zt0+0.062 and abs(c.x)<0.075 and c.y<0, lambda co: 0.0105 + 0.012*gauss(co.z, zBust, 0.05), (1,1,1,1), uv=(0.075, zt0+0.026, zt0+0.062))
        zl = zWaist-0.03
        roupa('Legging', [Z(zl), Z(0.115)], lambda c: 0.115<c.z<zl and abs(c.x)<0.42, 0.004, (1,1,1,1))
        roupa('Cos', [Z(zl), Z(zl-0.035)], lambda c: zl-0.035<c.z<zl and abs(c.x)<0.42, 0.007, (1,1,1,1))
    else:
        zr0, zr1, xr, zg = zPel+0.02, zNeck-0.02, xSh-0.03, zSp3+0.05
        def reg_ok(c):
            if not (zr0<c.z<zr1 and abs(c.x)<xr): return False
            if c.z<zg: return True
            return (0.085<abs(c.x)<0.12) or (c.y>0 and abs(c.x)<0.12 and c.z<zg+0.05)
        roupa('Regata', [Z(zr0), Z(zr1), Z(zg), Z(zg+0.05), X(xr), X(-xr), X(0.085), X(-0.085), X(0.12), X(-0.12)], reg_ok, 0.008, (1,1,1,1))
        roupa('Logo', [Z(zBust-0.035), Z(zBust+0.015), X(0.10), X(-0.10)], lambda c: zBust-0.035<c.z<zBust+0.015 and abs(c.x)<0.10 and c.y<0, 0.0115, (1,1,1,1), uv=(0.10, zBust-0.035, zBust+0.015))
        zs0, zs1 = zKnee+0.13, zPel+0.07
        roupa('Short', [Z(zs0), Z(zs1)], lambda c: zs0<c.z<zs1 and abs(c.x)<0.42, lambda co: 0.006+0.012*min(1,max(0,(zPel-co.z)/0.3)), (1,1,1,1))
        roupa('Cos', [Z(zs1), Z(zs1-0.035)], lambda c: zs1-0.035<c.z<zs1 and abs(c.x)<0.42, 0.009, (1,1,1,1))
        roupa('Faixa', [Z(zs0), Z(zs0+0.02)], lambda c: zs0<c.z<zs0+0.02 and abs(c.x)<0.42, lambda co: 0.009+0.012*min(1,max(0,(zPel-co.z)/0.3)), (1,1,1,1))
    roupa('Tenis', [Z(0.095)], lambda c: c.z<0.095 and abs(c.x)<0.42, 0.011, (1,1,1,1))
    roupa('Sola', [Z(0.028)], lambda c: c.z<0.028 and abs(c.x)<0.42, 0.015, (1,1,1,1))
    # ---- cabelos do pacote, presos no esqueleto do corpo
    hs = importar(f'{IN}/Hairs.glb')
    harm = [o for o in hs if o.type=='ARMATURE'][0]
    quer = {'F':['Hair_Long','Hair_Buns','Hair_BuzzedFemale','Hair_SimpleParted'], 'M':['Hair_Buzzed','Hair_SimpleParted','Hair_Beard']}[sexo]
    for o in hs:
        if o.type!='MESH': continue
        if o.name not in quer: bpy.data.objects.remove(o); continue
        for md in o.modifiers:
            if md.type=='ARMATURE': md.object = arm
        mw = o.matrix_world.copy(); o.parent = arm; o.matrix_world = mw
    bpy.data.objects.remove(harm)
    # sobrancelha de homem: troca a do corpo pela "Regular" se existir
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.export_scene.gltf(filepath=f'{OUT}/avatar-{sexo}.glb', export_format='GLB', use_selection=True,
        export_morph=True, export_skins=True, export_animations=False, export_image_format='WEBP', export_apply=False)
    return tab

def animacoes():
    limpar()
    novos = importar(f'{IN}/UAL1.glb')
    manter = {'Idle_Loop','Dance_Loop','Walk_Loop','Jog_Fwd_Loop','Punch_Jab','Jump_Start','Interact','Idle_Talking_Loop'}
    for a in list(bpy.data.actions):
        if not any(a.name==m or a.name.startswith(m+'_') or a.name.endswith('|'+m) for m in manter): bpy.data.actions.remove(a)
    for o in novos:
        if o.type=='MESH': bpy.data.objects.remove(o)
    arm = [o for o in bpy.data.objects if o.type=='ARMATURE'][0]
    arm.animation_data_create()
    for t in list(arm.animation_data.nla_tracks): arm.animation_data.nla_tracks.remove(t)
    for a in bpy.data.actions:
        tr = arm.animation_data.nla_tracks.new(); tr.name = next(m for m in manter if a.name==m or a.name.startswith(m+'_') or a.name.endswith('|'+m)); tr.strips.new(tr.name, int(a.frame_range[0]), a)
    arm.animation_data.action = None
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.export_scene.gltf(filepath=f'{OUT}/avatar-animacoes.glb', export_format='GLB', use_selection=True,
        export_animations=True, export_animation_mode='NLA_TRACKS', export_skins=True, export_morph=False)

tabs = {s: construir(s) for s in 'FM'}
json.dump(tabs, open(f'{OUT}/avatar-medidas.json','w'), indent=1)
animacoes()
