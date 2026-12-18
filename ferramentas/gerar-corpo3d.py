import numpy as np, re, json, sys
D='/home/claude/makehumancommunity/makehuman/makehuman/data/'
V=[]; faces=[]; grp=None
for ln in open(D+'3dobjs/base.obj'):
    if ln.startswith('v '): V.append([float(x) for x in ln.split()[1:4]])
    elif ln.startswith('g '): grp=ln.split()[1]
    elif ln.startswith('f ') and grp=='body':
        faces.append([int(t.split('/')[0])-1 for t in ln.split()[1:]])
V=np.array(V)
def tgt(name):
    d=np.zeros_like(V)
    for ln in open(D+'targets/'+name):
        if ln.startswith('#') or not ln.strip(): continue
        p=ln.split(); d[int(p[0])]=[float(p[1]),float(p[2]),float(p[3])]
    return d
def corpo(sexo, musc=1.0, peso=0.5):
    g='female' if sexo=='F' else 'male'
    P=V.copy()
    for r in ['african','asian','caucasian']:
        P+=tgt(f'macrodetails/{r}-{g}-young.target')/3
    # mistura de músculo (average->max) e peso
    P+=tgt(f'macrodetails/universal-{g}-young-averagemuscle-averageweight.target')*(1-musc)
    P+=tgt(f'macrodetails/universal-{g}-young-maxmuscle-averageweight.target')*musc*0.45
    P+=tgt(f'macrodetails/universal-{g}-young-maxmuscle-minweight.target')*musc*0.55
    return P
if __name__=='__main__':
    used=sorted({i for f in faces for i in f})
    for sx in 'FM':
        P=corpo(sx)
        B=P[used]
        print(sx,'verts',len(used),'faces',len(faces),'min',B.min(0).round(2),'max',B.max(0).round(2))

import trimesh
W=json.load(open(D+'rigs/default_weights.mhw'))['weights']
nV=len(V); best=np.full(nV,'',dtype=object); bw=np.zeros(nV)
for bone,lst in W.items():
    for i,w in lst:
        if w>bw[i]: bw[i]=w; best[i]=bone
def base(b): return re.sub(r'\.(L|R)$','',b)
def regioes(P):
    tris=[]
    for f in faces:
        if len(f)==4: tris += [[f[0],f[1],f[2]],[f[0],f[2],f[3]]]
        else: tris.append(f[:3])
    tris=np.array(tris)
    m=trimesh.Trimesh(P,tris,process=False)
    N=m.vertex_normals
    ymin,ymax=P[:,1].min(),P[:,1].max(); H=ymax-ymin
    h=(P[:,1]-ymin)/H
    reg=np.full(nV,'',dtype=object)
    for i in set(tris.flatten()):
        b=base(best[i]); nz=N[i,2]; nx=N[i,0]; x=P[i,0]; s=np.sign(x) or 1
        frente = nz>0.05; costas = nz<-0.05
        if b in('upperarm01','upperarm02'):
            if h[i]>0.775: reg[i]='ombro'
            else: reg[i]='biceps' if nz>-0.15 else 'triceps'
        elif b in('shoulder01',):
            reg[i]='ombro' if abs(nx)>0.35 or h[i]<0.8 else 'trapezio'
        elif b=='clavicle': reg[i]='trapezio' if (costas or N[i,1]>0.5) else 'peito'
        elif b in('lowerarm01','lowerarm02'): reg[i]='antebraco'
        elif b=='breast': reg[i]='peito'
        elif b in('spine05','spine04','spine03','spine02','spine01'):
            if frente:
                if h[i]>0.70: reg[i]='peito'
                elif abs(x)< (0.055*H if True else 0) and h[i]>0.53: reg[i]='abdomen'
                elif h[i]>0.53: reg[i]='obliquos'
            elif costas:
                ax=abs(x)/H
                if h[i]>0.76: reg[i]='trapezio' if ax<0.07 else 'dorsais'
                elif h[i]>0.62: reg[i]='trapezio' if ax < 0.008+0.055*(h[i]-0.62)/0.14 else 'dorsais'
                elif h[i]>0.565: reg[i]='lombar' if ax<0.045 else 'dorsais'
                else: reg[i]='lombar'
            else:
                reg[i]='obliquos' if 0.53<h[i]<0.70 else ('dorsais' if h[i]>=0.70 else '')
        elif b in('neck01','neck02','neck03'):
            if costas: reg[i]='trapezio'
        elif b=='pelvis':
            if costas: reg[i]='gluteos' if h[i]<0.56 else ''
            elif abs(nx)>0.6 and h[i]>0.5: reg[i]='gluteo_medio'
            elif frente and h[i]>0.5 and abs(x)<0.06*H: reg[i]='abdomen'
        elif b in('upperleg01','upperleg02'):
            medial = (nx*s < -0.5) and (nz < 0.35)
            if costas and h[i]>0.455 and b=='upperleg01': reg[i]='gluteos'
            elif medial and not costas: reg[i]='adutores'
            elif frente or (abs(nz)<=0.05 and not medial): reg[i]='quadriceps'
            else: reg[i]='posteriores'
        elif b in('lowerleg01','lowerleg02'):
            reg[i]='panturrilha' if nz<0.1 else 'tibial'
    # face -> região pela maioria dos vértices
    fr=[]
    for t in tris:
        r=[reg[k] for k in t]; fr.append(max(set(r),key=r.count))
    return m, np.array(fr,dtype=object)

ORDEM=['','peito','ombro','biceps','triceps','antebraco','abdomen','obliquos','quadriceps','adutores','tibial','panturrilha','trapezio','dorsais','lombar','gluteos','gluteo_medio','posteriores']
def vizinhos(tris):
    import collections
    nb=[set() for _ in range(nV)]
    for a,b,c in tris: nb[a]|={b,c}; nb[b]|={a,c}; nb[c]|={a,b}
    return nb
def exportar(sx, out):
    P=corpo(sx)
    P=P-[0,P[:,1].min(),0]; P=P/(P[:,1].max())
    m,fr=regioes(P)
    tris=np.asarray(m.faces)
    # região por vértice (refaz a partir das faces: maioria)
    from collections import Counter
    cnt=[Counter() for _ in range(nV)]
    for t,r in zip(tris,fr):
        for k in t: cnt[k][r]+=1
    used=sorted({int(k) for k in tris.flatten()})
    nb=vizinhos(tris)
    # suaviza busto (tira detalhes) — vértices com peso forte do osso breast
    bw_breast=np.zeros(nV)
    for side in ('breast.L','breast.R'):
        for i,w in W[side]: bw_breast[i]=max(bw_breast[i],w)
    Q=P.copy(); U=np.array(used)
    band=U[(P[U,1]>0.68)&(P[U,1]<0.77)]
    for sgn in (1,-1):
        c=band[np.sign(P[band,0])==sgn]; top=c[np.argmax(P[c,2])]
        zona=[i for i in used if np.linalg.norm(P[i]-P[top])<0.05]
        fo={i:1-np.linalg.norm(P[i]-P[top])/0.05 for i in zona}
        for _ in range(60):
            Q2=Q.copy()
            for i in zona: a=0.7*fo[i]; Q2[i]=(1-a)*Q[i]+a*Q[list(nb[i])].mean(0)
            Q=Q2
    P=Q
    remap=-np.ones(nV,dtype=np.int64); remap[used]=np.arange(len(used))
    pos=P[used].astype(np.float32)
    idx=remap[tris].astype(np.uint16)
    rv={i:cnt[i].most_common(1)[0][0] for i in used}
    for _ in range(6):
        novo={}
        for i in used:
            c=Counter([rv[i],rv[i]]+[rv[j] for j in nb[i] if j in rv]); novo[i]=c.most_common(1)[0][0]
        rv=novo
    reg=np.array([ORDEM.index(rv[i]) for i in used],dtype=np.uint8)
    # eixo principal de cada osso (por lado) para músculos de braço/perna
    eixo={}
    for bone in W:
        ids=[i for i,w in W[bone] if w>0.5]
        if len(ids)<10: continue
        X=P[ids]-P[ids].mean(0); u=np.linalg.svd(X,full_matrices=False)[2][0]
        if u[1]<0: u=-u
        eixo[bone]=u
    TORSO={'abdomen':(0,1,0),'lombar':(0,1,0),'ombro':(0,1,0),'gluteo_medio':(0.15,1,0),
           'peito':(1,0.3,0),'trapezio':(1,-0.45,0),'dorsais':(0.55,1,0),'obliquos':(-0.6,1,0.2),'gluteos':(-0.75,1,0)}
    fib=np.zeros((len(used),3),dtype=np.float32)
    for k,i in enumerate(used):
        r=rv[i]; sgn=1 if P[i,0]>=0 else -1
        if r in TORSO:
            d=np.array(TORSO[r],dtype=float); d[0]*=sgn
        elif best[i] in eixo: d=eixo[best[i]]
        else: d=np.array([0,1,0.0])
        fib[k]=d/np.linalg.norm(d)
    fib8=np.clip(np.round(fib*127),-127,127).astype(np.int8)
    with open(out,'wb') as f:
        f.write(np.array([len(pos),len(idx)*3],dtype=np.uint32).tobytes())
        f.write(pos.tobytes()); f.write(idx.tobytes()); f.write(reg.tobytes()); f.write(fib8.tobytes())
    import os; print(sx, len(pos), len(idx), os.path.getsize(out)//1024,'KB')
exportar('F','/home/claude/corpo3d/corpo-f.bin'); exportar('M','/home/claude/corpo3d/corpo-m.bin')
