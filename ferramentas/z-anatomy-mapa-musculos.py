import re, json
GR = [
 ('peito', [r'head of pectoralis major', r'abdominal part of pectoralis major', r'^pectoralis major muscle']),
 ('ombro', [r'part of deltoid', r'^deltoid muscle']),
 ('biceps', [r'head of biceps brachii', r'^biceps brachii muscle', r'^brachialis muscle', r'^coracobrachialis']),
 ('triceps', [r'head of triceps brachii', r'^anconeus']),
 ('antebraco', [r'^brachioradialis', r'^flexor carpi', r'^extensor carpi', r'^palmaris longus', r'^pronator teres', r'^flexor digitorum superficialis', r'^extensor digitorum muscle', r'^extensor digiti minimi', r'^abductor pollicis longus', r'^extensor pollicis (longus|brevis)']),
 ('abdomen', [r'^rectus abdominis', r'^pyramidalis']),
 ('obliquos', [r'^external abdominal oblique', r'^external oblique', r'^internal abdominal oblique']),
 ('quadriceps', [r'^rectus femoris', r'^vastus (lateralis|medialis|intermedius)']),
 ('adutores', [r'^adductor (longus|brevis|magnus)', r'^gracilis', r'^pectineus']),
 ('tibial', [r'^tibialis anterior', r'^extensor digitorum longus', r'^extensor hallucis longus', r'^fibularis (longus|brevis)', r'^peroneus (longus|brevis)']),
 ('panturrilha', [r'head of gastrocnemius', r'^gastrocnemius', r'^soleus']),
 ('trapezio', [r'part of trapezius', r'^trapezius muscle', r'^rhomboid', r'^levator scapulae']),
 ('dorsais', [r'^latissimus dorsi', r'^teres major', r'^teres minor', r'^infraspinatus']),
 ('lombar', [r'^iliocostalis', r'^longissimus thoracis', r'^spinalis thoracis', r'^iliocostalis lumborum']),
 ('gluteos', [r'^gluteus maximus']),
 ('gluteo_medio', [r'^gluteus medius', r'^tensor fasciae latae']),
 ('posteriores', [r'head of biceps femoris', r'^biceps femoris', r'^semitendinosus', r'^semimembranosus']),
 ('outros', [r'^sartorius', r'^serratus anterior', r'^sternocleidomastoid', r'^splenius capitis', r'^supraspinatus', r'^platysma', r'^occipitofrontalis', r'^temporalis', r'^masseter', r'^plantaris']),
]
d=json.load(open('names.json'))
obj=[o for o in d['objects'] if re.search(r'\.(l|r)$',o)]
res={}
for o in obj:
    base=o[:-2].lower()
    if 'bursa' in base or 'tendon' in base or 'insertion' in base or 'sheath' in base: continue
    for g,pats in GR:
        if any(re.search(p,base) for p in pats): res[o]=g; break
json.dump(res,open('mapa.json','w'),ensure_ascii=False,indent=0)
from collections import Counter; print(Counter(res.values()))
for g in ['peito','ombro','obliquos','abdomen','trapezio','panturrilha','posteriores','quadriceps']:
    print(g, sorted({k[:-2] for k,v in res.items() if v==g}))
