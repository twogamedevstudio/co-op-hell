"""Blender 5.x. Generate the shared flat-shaded cast, facial layers, animated accessories and ten props.
Run with --background --factory-startup --python-exit-code 1 --python build_moon_cast.py
Add -- <path.blend> to save the editable model line-up. Coordinates in this file are mm, Y up, +Z front.
"""
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
from build_body_parts import (Part, loft, lock, rings, frame, build, OUT, GOLD, RED, TEAL, LEATHER,
                              BELT, TAU, sin, cos, math, json, bpy, Vector, blender, material)
from mathutils import Matrix

SILK = ('301645','571965','832779')
PLUM = ('341241','572154','822865')
VELVET = ('241038','421957','672a82')
LACE = ('9962af','d698e3','fed4ff')
SKIN = [('c4785b','f0af81','ffd5a2'), ('dc8a76','ffc6a4','ffe2c0'), ('d47e91','ffc2bf','ffdacb')]
HAIR = [('161421','252238','494162'), ('ad5732','f8b654','ffdf84'), ('805997','cfa8df','ffecff')]
SHINE = ['9287a4','fff1b6','fff1ff']
RUBY = ('931a42','ee3650','ff9474')
GEM = ('6a2380','b843d9','ff98ec')
TRIM = ('a36134','edaa41','ffe08b')
INK = '2b1627'
FUR = ('aa7fb9','ebd2f0','fff5ff')
METAL = ('3b445d','687596','c1deeb')
assets = {}


def put(key,p):
    assets[key]=p.object(key)


def ell(p,x,y,z,w,h,d,color,n=10,m=5):
    rings(p,[(x,y+h*sin(a),z,w*cos(a),d*cos(a))
             for a in [-1.51+3.02*i/m for i in range(m+1)]],color,n)


def prism(p,polygon,z,thickness,col):
    # Ordered convex outline in the XY plane.
    loft(p,[[(x,y,z+depth) for x,y in polygon] for depth in (0,thickness)],col)


def rect(p,x,y,z,w,h,d,col,bevel=0):
    loft(p,[[(x+i*w/2,y+j*h/2,z+k*d/2) for i,j in [(-1,-1),(1,-1),(1,1),(-1,1)]]
            for k in (-1,1)],col,bevel)


def jewel(p,x,y,z,w,h,d,col):
    diamond=[(x,y+h,z),(x+w,y,z),(x,y-h,z),(x-w,y,z)]
    loft(p,[diamond,[(x+(i-x)*.48,y+(j-y)*.55,z+d) for i,j,k in diamond]],col)


def pipe(p,path,r,color,n=6):
    rows=[]
    for j,pos in enumerate(path):
        up=Vector(path[min(j+1,len(path)-1)])-Vector(path[max(0,j-1)])
        up.normalize()
        axis=Vector((0,0,1)) if abs(up.z)<.9 else Vector((0,1,0))
        side=up.cross(axis).normalized()
        front=side.cross(up)
        rad=r[j] if isinstance(r,list) else r
        rows.append([tuple(Vector(pos)+rad*(side*cos(k*TAU/n)+front*sin(k*TAU/n))) for k in range(n)])
    loft(p,rows,color)


def hoop(p,x,y,z,w,h,r,col,n=14):
    pipe(p,[(x+w*sin(i*TAU/n),y+h*cos(i*TAU/n),z) for i in range(n+1)],r,col,5)


def strand(p,path,i,gloss=True):
    lock(p,path,HAIR[i])
    if gloss and len(path)>2:
        small=[(x-w*.18,y,z+d+1,max(.45,w*.11),.8) for x,y,z,w,d in path]
        lock(p,small,SHINE[i],True)


def head(i):
    p=Part()
    y0=[-53,-55,12][i]
    p.transform=lambda q:(q[0],q[1]+y0,q[2])
    # Continuous cheek planes, a broad face window and narrowed chin.
    rows=[]
    for y,width,z,front in [(-102,24,61,16),(-91,55,88,36),(-65,98,113,70),
                            (-36,119,121,91),(15,127,121,94),(64,122,118,90),
                            (98,99,87,63),(132,44,53,29)]:
        rows.append([(0,y,z),(front,y,z),(.9*width,y,z*.68),(width,y,z*.20),
                     (.94*width,y,-z*.42),(.64*width,y,-z*.76),(0,y,-z*.96),
                     (-.64*width,y,-z*.76),(-.94*width,y,-z*.42),(-width,y,z*.2),
                     (-.9*width,y,z*.68),(-front,y,z)])
    loft(p,rows,SKIN[i])
    rings(p,[(0,-152,-6,47,41),(0,-74,0,38,44)],SKIN[i])
    # Tiny sculpted nose, blush and reflected light on the cheeks.
    jewel(p,0,-21,121,5.6,7.7,5,'ec9d83' if i!=2 else 'e58ca3')
    for s in [-1,1]:
        ell(p,s*122,-19,26,17,28,14,SKIN[i],8,4)
        if i:
            ell(p,s*70,-29,121,17,5.5,1.5,'ff9994' if i==1 else 'f78fa2',8,3)
            for n in range(3):
                pipe(p,[(s*(61+6*n),-33,123.2),(s*(64+6*n),-26,123.2)],.82,'c46476',4)
            if i==2:
                jewel(p,s*124,-44,63,7,8,5,TRIM)
                jewel(p,s*124,-68,64,15,23,5,TRIM)
                jewel(p,s*124,-68,71,10,16,5,GEM)
            else:
                hoop(p,s*120,-62,62,13,18,3,TRIM)
        else:
            pipe(p,[(s*81,-25,122),(s*74,-38,122)],1.23,'bd755d',4)
    if i==2:
        ell(p,80,-37,123,2.6,2.6,1.5,INK,6,3)
    # A solid crown with a lifted hairline, followed by large asymmetric locks.
    rings(p,[(0,-54,-35,121,103),(0,42,-26,144,144),(0,94,-21,137,134),
             (0,139,-23,101,103),(0,163,-31,57,58)],HAIR[i],14,
          wave=lambda j,k,a,b: max(0,b)*[126,46,12,0,0][j])
    if i==0:
        for s in [-1,1]:
            for j,(x,y,tx,ty) in enumerate([(106,-27,144,-67),(118,10,166,-21),
                                           (118,40,181,61),(112,68,206,117),(83,104,183,169)]):
                dx=-15 if s==1 else 5
                strand(p,[(s*(x-43),y+37,11,39,34),(s*x,y+23,25,39-j,29),
                          (s*(tx-28+dx),ty-3,-2,18,13),(s*(tx+dx),ty+dx,-27,1,2)],0,False)
        for n,(x,tx,ty) in enumerate([(-71,-160,193),(-49,-115,220),(-26,-32,217),
                                     (2,51,235),(38,121,216),(72,172,192)]):
            strand(p,[(x-9,81,27,48,38),(x,137,51,39,25),((x+tx)*.56,ty-26,21,21,16),
                      (tx,ty,-8,1,1)],0,n%2==1)
        bangs=[
          [(21,166,66,35,31),(-23,129,103,41,25),(-39,79,138,24,21),(-23,4,143,1,1)],
          [(45,159,64,42,30),(66,108,120,34,21),(94,63,121,19,13),(99,1,109,2,1)],
          [(-2,148,91,31,26),(-74,106,117,32,25),(-106,55,105,23,18),(-103,-22,86,1,1)],
          [(44,149,102,23,14),(25,94,137,24,13),(7,56,137,10,8),(4,24,134,1,1)],
          [(-51,133,69,27,17),(-119,89,95,30,17),(-157,41,46,13,10),(-171,15,27,1,1)],
          [(67,126,79,25,14),(118,93,96,26,12),(153,69,58,12,7),(171,71,37,1,1)]]
    else:
        for s in [-1,1]:
            strand(p,[(s*68,109,74,42,28),(s*108,71,96,32,20),(s*102,28,125,17,14),
                      (s*115,-3,108,13,9),(s*150,5,74,1,1)],i)
            strand(p,[(s*89,113,41,32,24),(s*128,51,24,33,20),(s*123,-8,50,25,24),
                      (s*158,-45,29,17,12),(s*187,-20,11,1,1)],i,False)
        bangs=[
          [(21,144,102,35,24),(-27,121,135,36,22),(-73,82,139,23,17),(-104,34,107,1,1)],
          [(-2,146,110,27,15),(44,116,140,23,14),(82,82,124,17,10),(117,68,95,1,1)],
          [(-12,145,119,17,14),(-4,110,145,19,15),(18,81,135,12,10),(14,52,129,1,1)]]
        if i==2: bangs[-1]=[(-43,146,115,28,18),(-8,109,146,24,16),(3,87,155,13,8),(-8,71,143,1,1)]
    for spec in bangs:strand(p,spec,i)
    return p


def hair_tails(i,side):
    p=Part();s=side
    p.transform=lambda q:(s*q[0],q[1]+(-55 if i==1 else 12),q[2])
    for n in range(3):
        x=84+n*22;z=-40-31*n;dy=-31*n
        strand(p,[(x-20,106,z,44,34),(x,31,z,52,28),(x+28,-36,z-10,47,27),
                  (x+18,-102+dy,z,39,24),(x+61,-150+dy,z+15,42,19),
                  (x+102,-196+dy,z+26,30,23),(x+90,-241+dy,z+32,14,13),
                  (x+45,-232+dy,z+51,1,1)],i)
    if i==1:
        strand(p,[(101,63,51,22,14),(122,14,74,15,11),(103,-43,92,14,12),
                  (114,-91,102,20,12),(155,-121,125,13,11),(132,-152,136,1,1)],i)
    return p


def hat(i):
    p=Part();witch=i==2;s=-1 if witch else 1
    y0=132 if witch else 70
    shade=VELVET if witch else PLUM
    lining=('39134c','621978','943984') if witch else ('370e47','591454','863673')
    n=24
    # Wide, wavy brim curls toward the jewel. Lift its leading edge above the eyes.
    shape=[(sin(k*TAU/n),cos(k*TAU/n)) for k in range(n)]
    def brim(w,d,y,k=1):
        return [(x*w-7,y+y0+k*((40 if witch else -39)*x+21*z+10*sin(x*3.7+z*1.6)),z*d-12)
                for x,z in shape]
    rows=[brim(131,122,-5,.35),brim(235,178,-4,.76),brim(317 if witch else 282,222,6),
          brim(317 if witch else 282,222,14),brim(260,191,14,.89),brim(139,132,32,.31)]
    loft(p,rows,lambda j:[lining,lining,TRIM,shade,shade][max(0,j-2)//n])
    levels=[(0,0,144,129),(s*3,75,131,117),(s*32,132,108,88),(s*75,170,78,64),
            (s*136,193,58,52),(s*192,179,40,34),(s*217,136,25,20),(s*235,99,13,12),(s*265,109,2,2)]
    coils=[]
    for j,(x,y,w,d) in enumerate(levels):
        angle=s*[0,.08,.32,.75,1.38,1.98,2.49,2.23,1.1][j]
        coils.append([(x+a*w*cos(angle),y+y0-a*w*sin(angle),-13+d*b) for a,b in shape[::2]])
    loft(p,coils,shade)
    rings(p,[(0,y0+28,-12,151,136),(s*5,y0+94,-12,135,123)],TRIM if witch else TEAL,16,
          wave=lambda j,k,x,z:-s*22*x+18*z)
    if witch:
        rings(p,[(0,y0+40,-12,154,137),(s*4,y0+79,-12,142,131)],VELVET,16,
              wave=lambda j,k,x,z:22*x+18*z)
        frame(p,-43,y0+87,158,41,34,-.27,TRIM,7,1.6)
        jewel(p,-43,y0+87,164,36,32,12,GEM)
        for k in range(9):
            hoop(p,-96-17*k,y0+129-(34*sin(k*.41)),70-k*7,8,7,2.6,TRIM,8)
        jewel(p,-244,y0+118,23,17,27,9,TRIM)
        jewel(p,-244,y0+118,33,8,16,3,'fff3ae')
    else:
        for j in [-1,1]:
            lock(p,[(72,y0+85,154,13,8),(72+j*36,y0+97,144,24,12),
                    (72+j*58,y0+112,134,25,9),(72+j*48,y0+75,126,5,5)],TEAL)
        jewel(p,73,y0+87,165,22,19,11,TEAL)
        lock(p,[(82,y0+86,139,13,7),(157,y0+79,89,23,12),(244,y0+2,44,19,11),
                (306,y0-58,33,19,12),(296,y0-109,41,11,9),(264,y0-136,32,1,1)],TEAL)
    return p


def eyes(i):
    p=Part()
    pupil=['451b1b','062832','291234'][i]
    iris=['e38014','00a783','aa44d3'][i]
    glint=['fff06e','7bfac0','ff91f7'][i]
    for s in [-1,1]:
        tilt=[.27,.1,.18][i]
        p.transform=lambda q:(s*(46+q[0]),q[1]+q[0]*tilt,q[2])
        h=[15.5,22,17][i]
        contour=[(-30,-3),(-19,h*.77),(0,h+1),(17,h-1),(30,h*.42),
                 (28,-2),(17,-h*.77),(1,-h),(-18,-h*.8)]
        prism(p,contour,121.6,1.3,INK)
        prism(p,[(x*.94,y*.94) for x,y in contour],123,1.1,'fffbf4')
        # The irises are separate coloured facets, readable without texture filtering.
        for z,w,hh,color in [(125,16,h*.97,pupil),(126,14,h*.86,iris),(127,8,h*.81,pupil)]:
            ell(p,0,0,z,w,hh,.76,color,14,4)
        jewel(p,1,-h*.61,128,8,h*.28,1.2,glint)
        ell(p,-s*6,h*.36,128.7,4.9,5.1,1,'fffaff',9,4)
        ell(p,s*7,-h*.26,129.5,2.3,2.5,.9,'ffffe9',7,3)
        pipe(p,[(-30,-3,130),(-20,h*.65,130),(0,h+1,130),(17,h,130),(30,h*.42,130),(39,h*.85,130)],
             [1,2.6,4.3,5.6,4.5,.5],INK,5)
        if i:
            for x in [22,27]:
                prism(p,[(x,h*.52),(x-3,h),(x+10,h+9)],130,.8,INK)
        else:
            pipe(p,[(-23,-h-1,125),(-9,-h-5,125),(2,-h-6,125)],[.3,1,.2],'925646',4)
        pipe(p,[(-31,23 if not i else 28,125),(-9,34,125),(14,37,125),(31,33,125)],
             [.7,5 if not i else 3,4 if not i else 2.8,.4],['251422','8f5038','763e78'][i],5)
    return p


def mouth(i):
    p=Part()
    rise=6 if i!=1 else 3
    pipe(p,[(-24,2,116),(-10,-2,119),(3,-3,119),(17,0,118),(26,rise,117)],[.6,1.6,1.75,2,.6],INK,5)
    return p


def laugh(i):
    p=Part()
    outline=[(-23,3),(-10,5),(11,5),(24,8),(18,-7),(9,-15),(-3,-17),(-13,-13)]
    prism(p,outline,114,3,INK)
    prism(p,[(x*.85,y*.85) for x,y in outline],117,1,'912e51')
    prism(p,[(-18,3),(18,5),(12,0),(-11,-2)],118,1,'fff9df')
    prism(p,[(-10,-9),(1,-6),(12,-8),(6,-12),(-3,-13)],118,1,'ff8895')
    return p


def dress():
    p=Part()
    rings(p,[(0,188,-16,122,96),(0,319,-10,122,98),(0,426,-5,95,80),
             (0,502,3,138,109),(0,554,-2,139,83),(0,576,-4,84,67)],VELVET,16)
    rings(p,[(0,355,0,120,98),(0,409,0,112,90)],SILK,16)
    for y in [353,396]:rings(p,[(0,y,0,123,100),(0,y+10,0,123,100)],TRIM,16)
    jewel(p,0,382,108,28,30,6,TRIM)
    jewel(p,0,382,116,18,23,8,GEM)
    for side in [-1,1]:
        pipe(p,[(side*70,539,88),(side*48,489,110),(side*45,427,84),(side*58,402,92)],5,TRIM)
        for j in range(3):
            pipe(p,[(side*32,504-j*31,116-j*7),(-side*32,481-j*31,113-j*7)],2.4,'fbc9c5',5)
        # Violet boots and gold heel rims peek through a split, scalloped skirt.
        x=side*63
        rings(p,[(x,18,26,47,61),(x,89,7,39,47),(x,173,-9,52,53),(x,290,-11,54,58)],'351539',10)
        rings(p,[(x,39,24,47,59),(x,51,24,48,60)],TRIM)
        jewel(p,x,83,59,13,19,5,TRIM)
        ell(p,x,30,59,43,29,62,SILK)
    # Folded outer skirt. Keep all the creases as real triangles in the cross-engine mesh.
    def wave(j,k,x,z):return (j/4)**2*(17*sin(k*2.7)+143*max(0,z)**5+17*x)
    for dy,material_,reach in [(0,LACE,274),(28,TRIM,277),(40,VELVET,272)]:
        rings(p,[(0,367,-14,119,91),(0,288,-24,162,123),(0,213,-32,204,166),
                 (0,119+dy,-48,reach-22,195),(0,69+dy,-50,reach,213)],material_,24,wave)
    for side in [-1,1]:
        pipe(p,[(side*45,355,80),(side*83,296,101),(side*117,240,120),(side*159,180,123),
                (side*225,127,69)],6,TRIM)
        for k in range(3):
            jewel(p,side*(112+k*21),246-k*23,131,8,13,4,'f8c178')
    # Capelet and a two-layer fur collar.
    for s in [-1,1]:
        lock(p,[(s*42,536,33,49,12),(s*125,450,-31,64,21),(s*186,284,-119,74,27),
                (s*260,133,-131,57,20),(s*350,101,-171,1,1)],SILK)
        for j in range(7):
            x=s*(33+j*21);y=541+23*sin(j*.65)
            z=96-j*13
            lock(p,[(x-s*20,y+18,z,19,17),(x,y+7,z+11,36,20),(x+s*30,y-21,z+17,21,11),
                    (x+s*51,y-33,z+4,1,1)],FUR)
        for j in range(4):
            x=s*(42+j*25)
            lock(p,[(x,553,89-10*j,24,12),(x+s*17,561,104-9*j,28,10),
                    (x+s*47,579,97-11*j,1,1)],FUR)
    jewel(p,0,528,124,31,37,10,TRIM)
    jewel(p,0,528,136,20,25,9,GEM)
    return p


def augment_torso(p,mage):
    if mage:
        for s in [-1,1]:
            lock(p,[(s*19,89,127,9,3),(s*72,65,123,13,6),(s*121,37,102,11,5),
                    (s*165,29,73,3,3)],TRIM)
            lock(p,[(s*107,119,-63,30,13),(s*153,9,-116,55,21),(s*188,-102,-141,41,18),
                    (s*211,-181,-113,30,12),(s*242,-238,-139,1,1)],PLUM)
            for k in range(3):
                jewel(p,s*(73+29*k),-182+7*k,102-k*7,5,9,3,TRIM)
        rings(p,[(0,-247,0,168,105),(0,-219,0,157,94)],LACE,20,
              wave=lambda j,k,x,z:0 if j else 11*(k%2))
        jewel(p,0,93,139,12,17,4,'ff5557')
    else:
        rings(p,[(0,-167,0,155,103),(0,-127,0,154,104)],BELT,12)
        frame(p,0,-146,106,34,24,.03,TRIM,7,1)
        for side in [-1,1]:
            for n in [0,1]:jewel(p,side*(53+n*23),-143,103,4,4,1,TRIM)
        for side in [-1,1]:
            lock(p,[(side*55,106,105,6,2),(side*114,80,104,12,4),
                    (side*153,93,57,17,8),(side*166,49,67,1,1)],'fff4df')
    return p


def scarf():
    p=Part()
    lock(p,[(81,162,-72,35,15),(168,187,-94,41,14),(254,155,-145,49,16),
            (331,172,-159,55,12),(389,217,-128,38,11),(470,186,-165,1,1)],RED)
    lock(p,[(110,142,-85,22,10),(177,129,-110,38,11),(259,74,-112,31,12),
            (319,91,-95,19,10),(404,111,-104,1,1)],RED)
    lock(p,[(118,174,-55,2,1),(190,185,-79,9,4),(272,136,-115,4,2),(337,160,-139,1,1)],'ff6348')
    return p


def salute(mage):
    # Open hands for the high-five. Arms pivot about the same shoulder sockets as the reward meshes.
    p=Part()
    flesh=SKIN[int(mage)]
    if mage:
        pipe(p,[(0,0,0),(60,-17,19),(129,-13,44),(177,12,78),(211,59,108),(227,90,117)],
             [50,52,47,61,72,72],VELVET,10)
        pipe(p,[(216,68,110),(221,74,112),(227,85,117),(228,90,117)], [74,76,76,69],TRIM,10)
        pipe(p,[(228,90,117),(228,92,117)],[65,60],SILK,10)
        pipe(p,[(53,-26,67),(119,-13,92),(167,19,133),(196,52,172)], [3,6,4,6],LACE)
        jewel(p,150,10,129,12,20,6,RUBY)
    else:
        pipe(p,[(-15,2,0),(20,-12,6),(76,-34,21),(123,-32,40),(148,-18,64)],
             [34,60,50,41,34],flesh,9)
        pipe(p,[(124,-32,43),(154,-13,64),(180,21,93),(214,64,113),(228,95,119)],
             [47,51,45,38,36],('301c2e','502333','863b37'),9)
        for b,c,r in [((131,-27,49),(143,-20,55),52),((211,63,113),(219,77,116),41)]:
            pipe(p,[b,c],[r,r-1],TRIM,9)
        jewel(p,172,12,137,13,17,6,TRIM)
    # Palm normal is +X. Four fingers curl slightly at the tips and the thumb spreads behind.
    rings(p,[(228,80,117,25,26),(235,115,130,26,30),(241,143,136,21,42),
             (241,163,135,18,38),(241,172,135,14,34)],flesh,10)
    for j,height in enumerate([207,223,228,215]):
        z=106+19*j
        pipe(p,[(240,158,z),(242,184,z+(j-1)*2),(245,height-6,z+(j-1)*4),(247,height,z+(j-1)*4)],
             [12,11,9,5],flesh,7)
    pipe(p,[(226,123,150),(236,141,172),(246,164,193),(251,173,198)],[17,16,12,7],flesh,7)
    return p.object('mage_salute' if mage else 'swordsman_salute',mirror=mage)


def regalia(side):
    p=Part()
    # Coordinates are relative to the witch's shoulder joint.
    s=side
    pipe(p,[(0,0,0),(s*99,-86,42)], [56,41],VELVET,10)
    ell(p,0,-5,0,62,56,52,SILK)
    pipe(p,[(s*99,-86,42),(s*145,-30,112)], [42,69],SILK,12)
    pipe(p,[(s*145,-30,112),(s*150,-23,118)],[71,71],TRIM,12)
    pipe(p,[(s*153,-20,120),(s*167,6,144)],26,VELVET,9)
    ell(p,s*169,18,156,24,34,18,VELVET)
    for n in range(4):
        x=s*(153+n*10);y=70-3*abs(n-2)
        pipe(p,[(x,22,156),(x,47,160),(x+(n-1)*s*5,y if s>0 else 37,176)],[6,5,4],VELVET,6)
    pipe(p,[(s*151,19,149),(s*130,38,159)],[7,5],VELVET,6)
    if s<0:
        pipe(p,[(-140,-516,176),(-168,32,174),(-185,225,175)],10,BELT,9)
        for y in [-461,168,193]:ell(p,-170 if y>0 else -144,y,174,16,10,16,TRIM,8,3)
        hoop(p,-185,285,175,77,79,8,TRIM,20)
        jewel(p,-185,285,168,41,63,21,GEM)
        jewel(p,-185,285,194,11,37,3,'fff7d7')
    return p


def props():
    p=Part()
    # Horseshoe. Steel feet, alternating pole boots, front enamel faceplate and a coil.
    pipe(p,[(-266,50,0),(-266,516,0),(-241,669,0),(-144,774,0),(0,818,0),
            (144,774,0),(241,669,0),(266,516,0),(266,50,0)],119,RED,10)
    for side in [-1,1]:
        rect(p,266*side,132,0,249,264,242,METAL,20)
        rect(p,266*side,271,0,249,38,240,TRIM,8)
        rect(p,266*side,114,121,115,24,12,'ffe699',3)
    rect(p,266,114,122,24,116,13,'ffe699',3)
    rect(p,0,685,89,572,359,122,TRIM,42)
    rect(p,0,685,139,531,314,66,'ffd591',22)
    for x in [-238,238]:
        ell(p,x,682,168,19,19,12,METAL,6,3)
    for x in [-83,0,83]:
        hoop(p,x,907,-5,38,54,11,TRIM)
    put('magnet',p)
    p=Part()
    rings(p,[(0,102,0,395,367),(0,201,0,447,404),(0,471,0,476,429),
             (0,717,0,448,406),(0,796,0,405,368)],RED,16)
    for h in [125,732]:
        rings(p,[(0,h-44,0,450,411),(0,h+52,0,460,420)],BELT,16)
        for u in [-41,41]:
            rings(p,[(0,h+u,0,466,425),(0,h+u+19,0,466,425)],TRIM,16)
        for k in range(12):
            a=TAU*k/12
            ell(p,449*sin(a),h,419*cos(a),28,28,27,TRIM,6,3)
    for side in [-1,1]:
        for j in range(2):
            x=side*(312+66*j)
            pipe(p,[(x,175,292),(side*(444-j*66),446,200+j*55),(x,694,292)],19,'ffe3ac',5)
        pipe(p,[(side*265,760,-11),(side*454,980,-66)],30,BELT)
        ell(p,side*465,991,-62,69,74,69,TRIM)
    rings(p,[(0,783,0,418,382),(0,804,0,426,383)],'fff2d6',16)
    rect(p,0,435,410,536,388,83,'ffb656',31)
    rect(p,0,435,446,496,350,46,'ffdf97',19)
    put('drum',p)
    p=Part()
    rect(p,0,424,0,53,703,62,TRIM,9)
    pipe(p,[(0,232,0),(0,94,0),(-42,47,0),(-111,52,0),(-152,114,0)],35,BELT)
    ell(p,-151,116,0,44,46,44,TRIM)
    n=16
    rows=[]
    for j,(y,r) in enumerate([(492,551),(557,545),(788,392),(922,177),(948,42)]):
        rows.append([(r*sin(k*TAU/n),y+(65*(k%2) if j==0 else 0),r*.88*cos(k*TAU/n)) for k in range(n)])
    loft(p,rows,lambda k:TRIM if k<18 else TEAL if ((k-2)%16)//2%2 else ('126d82','249cab','33cfd0'))
    for k in range(0,n,2):
        x,y,z=rows[0][k];ell(p,x,y,z,25,31,24,TRIM,7,3)
    jewel(p,0,981,0,50,85,26,TRIM)
    rect(p,0,690,391,475,302,87,TRIM,35)
    rect(p,0,690,436,446,275,64,'b0fff0',24)
    put('umbrella',p)
    p=Part()
    rect(p,0,226,0,86,441,79,LEATHER,21)
    for y in (57,291,332):rect(p,0,y,0,102,28,97,TRIM,8)
    ell(p,0,48,41,19,22,9,INK)
    for r,z,depth,col in [(351,-107,136,METAL),(355,26,34,TRIM),(325,62,28,INK),(294,92,12,'414559')]:
        prism(p,[(r*sin(k*TAU/20),639+r*cos(k*TAU/20)) for k in range(20)],z,depth,col)
    # The pan has a wobbly fried-egg face.
    prism(p,[(k*sin(a),637+k*cos(a)) for a in [TAU*j/24 for j in range(24)]
             for k in [238+23*sin(5*a)]],107,29,'fff6d3')
    ell(p,107,809,150,91,88,47,'ffaf23')
    ell(p,84,847,192,21,16,8,'fff4bd')
    put('pan',p)


OAK = [('6d3329','b4693f','e99d55'),('703333','a85a38','e1965e'),
       ('602d2d','92422f','bf6c43'),('7a4128','b86336','e48b4b')]
STEEL = ('35344b','545571','9bacc2')
ICE = ('179ca8','3fdad2','b2ffff')


def hoop_band(p,y,w,d,h,col=STEEL,n=14):
    rings(p,[(0,y-h,0,w-9,d-9),(0,y-h+9,0,w,d),(0,y+h-9,0,w,d),
             (0,y+h,0,w-9,d-9)],col,n)
    for i in range(0,n,2):
        a=TAU*i/n
        ell(p,w*.974*sin(a),y,d*.974*cos(a),16,16,16,TRIM,6,3)


def cooper(p,rows,n=14):
    # Slightly different facets on each stave. The seams stop cleanly at the lid.
    rings(p,rows,lambda k:OAK[((k-2)%n)%len(OAK)],n)
    for k in range(n):
        a=TAU*(k+.5)/n
        pipe(p,[(w*sin(a),y,d*cos(a)) for x,y,z,w,d in rows],4,'733828',4)


def keepsakes():
    # The barrel rolls on riveted iron tyres. A rag and cork lean out of its bung.
    p=Part()
    cooper(p,[(0,26,0,288,263),(0,186,0,327,300),(0,454,0,363,325),
              (0,712,0,331,302),(0,857,0,290,267)])
    for y in (155,725):
        hoop_band(p,y,346,315,52)
        for j in (-1,1):rings(p,[(0,y+j*45,0,347,315),(0,y+j*45+9,0,347,315)],TRIM,14)
    for y in (38,842):hoop_band(p,y,305,282,21,BELT)
    rings(p,[(0,855,0,260,239),(0,866,0,260,240)],OAK[0],14)
    for k in [-143,0,143]:rect(p,k,867,0,6,4,448-abs(k)*.66,'572b28')
    rings(p,[(-101,863,27,58,53),(-115,930,30,65,61)],BELT,8)
    pipe(p,[(-116,930,31),(-83,987,29),(-32,998,20),(26,972,22)],17,'e6ba78')
    ell(p,28,974,23,27,26,24,RED,6,3)
    for s in (-1,1):
        for i in range(3):jewel(p,s*(219+i*11),381+i*44,251,8,14,6,TRIM)
    # Large pale, sunburst seal leaves space for the animated expression.
    prism(p,[(-223,494),(-197,620),(0,652),(197,620),(223,494),(196,312),(0,279),(-196,312)],240,87,BELT)
    prism(p,[(-206,494),(-186,604),(0,635),(186,604),(206,494),(178,322),(0,295),(-178,322)],321,17,'f8ba6e')
    jewel(p,0,673,300,35,47,13,TRIM)
    put('barrel',p)
    # A coiled lasso with a real twisted bight, a reef knot and a frayed tassel.
    p=Part()
    hemp=('a9562c','eeac58','ffe0a5')
    for row in range(4):
        n=22
        a0=row*.73
        pts=[((289-10*row)*sin(a),78+row*108+12*sin(a+a0),216*cos(a)) for a in [k*TAU/n for k in range(n+1)]]
        pipe(p,pts,67,hemp,7)
        for j in range(14):
            a=TAU*(j+row*.4)/14
            pipe(p,[((289-10*row+dr)*sin(a+w),78+108*row+12*sin(a+a0)+dy,(216+dr)*cos(a+w))
                    for dy,dr,w in [(-46,42,-.067),(0,67,0),(48,41,.067)]],6,'ba713d',4)
    pts=[(-161,371,-62),(-235,540,-47),(-211,762,-22),(-134,902,-12),
         (-7,958,0),(138,891,12),(199,743,29),(177,625,43),(88,462,85)]
    pipe(p,pts,53,hemp,8)
    for x,y,z in pts[2:7]:ell(p,x,y,z,56,54,55,OAK[0],7,3)
    for j in range(3):
        rings(p,[(-37,424+29*j,0,161,117),(-32,449+29*j,0,161,117)],RED,10)
    pipe(p,[(89,474,23),(284,411,56),(277,266,134),(355,151,154)],37,hemp)
    ell(p,350,167,156,46,38,47,TRIM,8,3)
    for i in range(4):lock(p,[(362,154,156,15,19),(346+i*22,107,151,20,20),(330+i*37,47+i*12,174,5,9)],RED)
    rect(p,0,296,228,449,347,118,OAK[0],44)
    rect(p,0,296,282,418,320,48,'ffdb9a',23)
    for s in (-1,1):ell(p,201*s,292,278,29,47,34,TRIM,8,4)
    put('rope',p)
    p=Part()
    # Moon lantern. The blue glass is faceted around two curved window mullions.
    for y in [64,672]:
        rings(p,[(0,y-52,0,247,221),(0,y-5,0,301,257),(0,y+39,0,298,254),(0,y+53,0,252,230)],BELT,12)
        rings(p,[(0,y-17,0,300,261),(0,y+10,0,304,263)],TRIM,12)
    rings(p,[(0,710,0,249,224),(0,789,0,118,108),(0,821,0,73,71)],TRIM,12)
    hoop(p,0,896,0,85,92,23,TRIM,14)
    rings(p,[(0,103,0,182,171),(0,215,0,253,207),(0,407,0,262,237),
             (0,548,0,230,209),(0,650,0,174,163)],ICE,10)
    for s in (-1,1):
        for z in (-91,92):
            pipe(p,[(209*s,83,z),(275*s,297,z),(275*s,490,z),(207*s,673,z)],23,BELT,6)
            ell(p,271*s,389,z,34,28,33,TRIM,7,3)
        lock(p,[(s*223,163,138,3,2),(s*166,240,182,20,5),(s*203,301,166,1,2)],'fcffff')
    jewel(p,0,596,190,69,74,17,TRIM)
    jewel(p,0,598,212,46,54,7,'fff2ac')
    jewel(p,0,142,201,31,40,21,TRIM)
    put('lantern',p)
    # A leaky wooden bucket in a hurry. Bulging water surface, droplets on one side.
    p=Part()
    cooper(p,[(0,20,0,266,230),(0,565,0,347,303),(0,616,0,356,310)])
    for y,w in [(78,294),(536,361),(616,374)]:hoop_band(p,y,w,w*.889,32,METAL)
    rings(p,[(0,638,0,330,292),(0,650,0,324,284),(0,683,0,129,101)],ICE,14,
          wave=lambda j,k,x,z:14*sin(k*2.7)*j)
    for x,y,z,r in [(-268,646,166,50),(-230,605,239,28),(-202,693,167,32),(228,690,-40,35),(181,757,-21,21)]:
        ell(p,x,y,z,r,r*1.3,r,ICE,7,4)
    pipe(p,[(350*sin(a),571+412*cos(a),0) for a in [-1.59+3.18*k/12 for k in range(13)]],21,METAL,7)
    pipe(p,[(-123,963,0),(1,986,0),(117,966,0)],38,BELT,8)
    for s in (-1,1):
        ell(p,s*347,559,0,41,61,57,TRIM,7,4)
        pipe(p,[(s*129,979,0),(s*93,982,0)],43,TRIM,7)
    rect(p,0,322,231,422,332,105,OAK[1],42)
    rect(p,0,322,279,396,314,47,'f4b681',22)
    for s in (-1,1):jewel(p,204*s,322,269,20,32,24,METAL)
    put('bucket',p)
    # Inlaid kite shield with an actual leather grip and a double edge.
    p=Part()
    def kite(scale,z,depth,col):
        prism(p,[(x*scale,520+(y-520)*scale) for x,y in
                 [(0,12),(-246,223),(-343,577),(-347,867),(0,991),
                  (347,867),(343,577),(246,223)]],z,depth,col)
    kite(1,-69,112,STEEL);kite(.984,38,31,TRIM);kite(.905,66,22,PLUM)
    kite(.867,83,21,'393582');kite(.80,99,16,'6251b8')
    for s in [-1,1]:
        for x,y in [(287,806),(275,579),(184,271)]:
            ell(p,s*x,y,109,20,21,13,'fff2c0',6,3)
        lock(p,[(s*52,299,122,14,4),(s*106,313,122,25,5),(s*206,385,122,2,3)],TRIM)
        pipe(p,[(s*100,382,-55),(s*111,405,-136),(s*106,630,-129),(s*102,694,-55)],33,BELT)
    for y,r in [(787,78),(236,65)]:
        jewel(p,0,y,119,r,r*1.36,15,TRIM)
        jewel(p,0,y,137,r*.57,r*.83,12,'c4fcf8')
    rect(p,0,534,117,482,369,53,TRIM,26)
    rect(p,0,534,144,443,338,33,'d6c7ff',16)
    put('shield',p)
    # Bellows: splayed handles and a pleated leather bag. The brass nozzle is the nose.
    p=Part()
    for j in range(5):
        y=186+j*92
        k=(j-2)*.32
        def xy(x,h):return (x,390+h+(x-382)*k*.33)
        prism(p,[xy(-426,-54),xy(-439,0),xy(-406,48),xy(396,44),xy(424,0),xy(397,-48)],-221,461,RED if j%2 else BELT)
    for s in (-1,1):
        pts=[(-702,387+s*409,24),(-285,387+s*310,24),(452,387+s*61,24)]
        pipe(p,pts,48,LEATHER,8)
        for x in [-604,-654]:
            y=387+s*(409-(x+702)*.24)
            ell(p,x,y,24,23,53,54,TRIM,7,4)
        prism(p,[(-455,387+s*249),(-455,387+s*339),(-371,387+s*371),
                 (417,387+s*107),(464,387+s*52),(442,387+s*12)],-261,528,OAK[0])
        pipe(p,[(-421,387+s*327,268),(397,387+s*63,268)],12,TRIM,5)
        for i in range(3):ell(p,-347+i*192,387+s*(280-i*58),272,18,18,15,TRIM,6,3)
    pipe(p,[(374,388,0),(476,388,3),(703,442,0)],[126,114,68],TRIM,10)
    pipe(p,[(601,415,0),(648,428,0)],104,STEEL,10)
    ell(p,410,387,254,93,94,32,STEEL)
    jewel(p,410,387,292,44,46,16,TRIM)
    rect(p,-143,388,208,513,395,136,BELT,53)
    rect(p,-143,388,269,482,356,73,'ffb68e',36)
    for s in (-1,1):jewel(p,-143+s*229,383,312,19,29,8,TRIM)
    put('bellows',p)


def main():
    from build_body_parts import torso
    original=build()
    for i,name in enumerate(['swordsman','mage','witch']):
        put(name+'_head',head(i));put(name+'_eyes',eyes(i));put(name+'_smile',mouth(i));put(name+'_laugh',laugh(i))
        if i:
            put(name+'_hat',hat(i))
            for side,tag in [(-1,'L'),(1,'R')]:
                put(name+'_hair'+tag,hair_tails(i,side))
        if i<2:
            put(name+'_torso',augment_torso(torso(i==1),i==1))
            assets[name+'_salute']=salute(i==1)
    put('swordsman_scarf',scarf());put('witch_dress',dress())
    put('witch_leftArm',regalia(1));put('witch_rightArm',regalia(-1))
    props()
    keepsakes()
    data={}
    for key,mesh in assets.items():
        data[key]={"vertices":[[round(v.co.x,6),round(v.co.z,6),round(-v.co.y,6)] for v in mesh.vertices],
                   "faces":[list(f.vertices) for f in mesh.polygons],
                   "colors":[mesh.materials[f.material_index].name for f in mesh.polygons]}
    (OUT/'moon-cast.json').write_text(json.dumps(data,separators=(',',':'))+'\n',encoding='utf8')
    print('Moon cast:',len(assets),'layers,',sum(len(m.polygons) for m in assets.values()),'faces')
    if '--' in sys.argv:
        from moon_studio import save_stage
        save_stage({**original,**assets},sys.argv[sys.argv.index('--')+1])


if __name__=='__main__':main()
