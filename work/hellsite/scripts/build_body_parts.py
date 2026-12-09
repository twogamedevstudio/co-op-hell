"""blender --background --factory-startup --python-exit-code 1 --python build_body_parts.py"""

import json
import math
from pathlib import Path

import bmesh
import bpy
from mathutils import Matrix, Vector


OUT = Path(__file__).resolve().parents[1] / "art" / "models"
PI = math.pi
TAU = math.tau
sin, cos = math.sin, math.cos
bpy.ops.wm.read_factory_settings(use_empty=True)

GOLD = ("c9922c", "efc050", "ffe398")
TEAL = ("237f82", "42c4b8", "8ae6d7")
PURPLE = ("3c1254", "5c207a", "813995")
RED = ("961e20", "c82e2e", "e04642")
CREAM = ("bfb19c", "dfd3c0", "f4e8d2")
LEATHER = ("34242a", "4a3228", "654435")
BELT = ("382625", "5b3a29", "86583a")
TAN = ("c28158", "d99c72", "efb789")
FACE = ("c78462", "e2a87e", "f4c29a")
PEACH = ("d99e8a", "f2c5a6", "ffe0c1")
INK = ("191929", "262436", "3c3752")
BLONDE = ("bc8446", "d9a84e", "f4cf7a")
PANTS = ("2c2838", "3c3849", "50495a")
VIOLET = ("251532", "3a1d54", "532e66")
BOOT = ("361b40", "4d235e", "743c7c")
BRACER = ("302531", "473128", "634940")
RUBY = ("961b3b", "d92638", "ff7166")


def linear(value):
    v = int(value, 16) / 255
    return v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4


def rgba(color):
    return tuple(linear(color[i:i + 2]) for i in (0, 2, 4)) + (1,)


def material(color, flat=False):
    key = ("ink." if flat else "#") + color
    mat = bpy.data.materials.get(key)
    if mat:
        return mat
    mat = bpy.data.materials.new(key)
    mat.diffuse_color = rgba(color)
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    if flat:
        shader = nodes.new("ShaderNodeEmission")
        shader.inputs["Color"].default_value = rgba(color)
        mat.node_tree.links.new(shader.outputs[0], nodes.get("Material Output").inputs["Surface"])
    else:
        shader = nodes.get("Principled BSDF")
        shader.inputs["Base Color"].default_value = rgba(color)
        shader.inputs["Roughness"].default_value = .82
    return mat


def blender(p):
    x, y, z = p
    return (x / 1000, -z / 1000, y / 1000)


class Part:
    def __init__(self):
        self.v, self.f, self.colors = [], [], []
        self.transform = lambda p: p

    def add(self, verts, faces, palette, bevel=0):
        bm = bmesh.new()
        vs = [bm.verts.new(blender(self.transform(p))) for p in verts]
        for f in faces:
            bm.faces.new([vs[i] for i in f])
        bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
        if bevel:
            bmesh.ops.bevel(bm, geom=list(bm.edges), offset=bevel / 1000,
                            segments=1, affect="EDGES")
        bm.normal_update()
        bm.verts.index_update()
        base = len(self.v)
        self.v.extend(tuple(v.co) for v in bm.verts)
        for i,f in enumerate(bm.faces):
            self.f.append([base + v.index for v in f.verts])
            light = f.normal.dot(Vector((-.50, -.38, .72)))
            pal=palette(i) if callable(palette) else palette
            self.colors.append(pal if isinstance(pal, str)
                               else pal[0 if light < -.23 else 2 if light > .66 else 1])
        bm.free()

    def object(self, name, mirror=False):
        mesh = bpy.data.meshes.new(name)
        verts = [(-x, y, z) for x, y, z in self.v] if mirror else self.v
        mesh.from_pydata(verts, [], [f[::-1] for f in self.f] if mirror else self.f)
        mesh.update()
        colors = list(dict.fromkeys(self.colors))
        for color in colors:
            mesh.materials.append(material(color))
        for f, color in zip(mesh.polygons, self.colors):
            f.material_index = colors.index(color)
        return mesh


def loft(p, rings, palette, bevel=0):
    n, m = len(rings[0]), len(rings)
    faces = [list(range(n)), list(range(n * (m - 1), n * m))]
    for j in range(m - 1):
        for i in range(n):
            k = (i + 1) % n
            faces.append([n * j + i, n * j + k, n * (j + 1) + k, n * (j + 1) + i])
    p.add([v for ring in rings for v in ring], faces, palette, bevel)


def rings(p, specs, palette, n=10, wave=None, section=None):
    shape = section or [(sin((i + .5) * TAU / n), cos((i + .5) * TAU / n)) for i in range(n)]
    result = []
    for j, (x, y, z, w, d) in enumerate(specs):
        result.append([(x + a * w, y + (wave(j, i, a, b) if wave else 0), z + b * d)
                       for i, (a, b) in enumerate(shape)])
    loft(p, result, palette)


def lock(p, path, palette, narrow=False):
    """A swept lozenge: the offset ridge catches a long, calligraphic highlight."""
    rows = []
    for i, (x, y, z, w, d) in enumerate(path):
        prev, nxt = path[max(0, i - 1)], path[min(i + 1, len(path) - 1)]
        dx, dy = nxt[0] - prev[0], nxt[1] - prev[1]
        length = math.hypot(dx, dy)
        a, b = -dy / length, dx / length
        profile = [(-1, 0), (-.23, 1), (1, 0)]
        if not narrow:
            profile.append((.12, -.6))
        rows.append([(x + w * k * a, y + w * k * b, z + h * d) for k, h in profile])
    loft(p, rows, palette)


def frame(p, x, y, z, w, h, tilt=0, metal=GOLD, border=3, bevel=.8):
    c, s = cos(tilt), sin(tilt)
    vs = []
    for depth, inset in [(0, 0), (4, 0), (4, border), (0, border)]:
        for a, b in [(-1, -1), (1, -1), (1, 1), (-1, 1)]:
            u, v = a * (w - inset), b * (h - inset)
            vs.append((x + u * c - v * s, y + u * s + v * c, z + depth))
    fs = [[4*j+i, 4*j+(i+1)%4, 4*((j+1)%4)+(i+1)%4, 4*((j+1)%4)+i]
          for j in range(4) for i in range(4)]
    p.add(vs, fs, metal, bevel)


BODY = [(.60, 1), (1, .49), (.96, -.47), (.57, -.94),
        (-.57, -.94), (-.96, -.47), (-1, .49), (-.60, 1)]


def torso(mage):
    p = Part()
    if not mage:
        rings(p, [(0,-207,0,158,94),(0,-157,0,148,95),(-3,-69,0,145,99),
                  (0,48,0,173,117),(0,118,-2,187,99),(0,162,-5,123,76)],
              CREAM, section=BODY, wave=lambda j,i,a,b: [6,-11,12,-8,1,-9,9,-12][i] if not j else 0)
        for coords in [[(-25,28,116,1,1),(-53,-50,105,13,5),(-87,-127,99,16,7),(-117,-196,96,2,2)],
                       [(115,25,98,2,1),(77,-41,104,13,8),(56,-108,99,17,8),(35,-202,95,4,4)],
                       [(-122,112,97,11,4),(-131,66,98,7,5),(-132,17,91,1,1)]]:
            lock(p,coords,CREAM,True)
        loft(p, [[(x-25,y,z),(x-19,y,z+4),(x+22,y,z+4),(x+26,y,z),
                  (x+20,y,z-8),(x-21,y,z-8)] for x,y,z in
                 [(-96,-211,94),(-76,-151,102),(-33,-69,106),(32,48,124),(85,147,93)]], BELT)
        frame(p, 23,31,129,30,23,-.50,("b48737","e6b84c","ffe398"),border=6)
        tail = [(66,135,-51,31,11),(135,167,-95,38,13),(190,146,-125,24,10),(226,172,-134,1,2)]
        lock(p, tail, RED)
        lock(p, [(90,143,-73,21,8),(158,130,-100,26,9),(203,92,-121,2,2)], RED)
        rings(p, [(0,102,0,138,93),(-4,133,0,166,111),(1,157,-2,150,104)], RED, 10,
              wave=lambda j,i,a,b: 31*a-37*max(0,b)*(1-abs(a)) if j<2 else 13*a)
        rings(p, [(1,138,0,141,105),(0,165,-2,155,111),(0,195,-7,126,93),(0,212,-8,96,69)],
              RED, 10, wave=lambda j,i,a,b: (18*a-22*b) * (1-j*.18))
        for y,z,w in [(110,111,19),(155,119,16)]:
            lock(p,[(-135,y+27,52,4,3),(-89,y+3,z-13,w*.78,11),
                    (-29,y-11,z+1,w,13),(44,y+10,z-1,w,10),
                    (96,y+28,z-18,w*.72,9),(133,y+38,51,2,3)],RED)
    else:
        rings(p, [(0,-216,0,164,98),(0,-176,0,149,92),(0,-103,0,127,86),
                  (0,14,0,146,104),(0,110,-3,159,100),(0,158,-6,104,68)], PURPLE, section=BODY)
        rings(p,[(0,-217,0,165,99),(0,-207,0,162,98)],GOLD,section=BODY)
        for s in [-1,1]:
            lock(p, [(s*22,62,80,8,4),(s*41,14,109,9,5),(s*29,-93,91,7,3),
                     (s*54,-205,100,8,3)], GOLD)
        rings(p, [(0,-156,0,148,98),(0,-147,0,149,98),(0,-112,0,139,94)],
              ("37262c","4f362d","705044"), section=BODY)
        frame(p,0,-133,99,21,16,.04,border=5)
        def edge(j,i,a,b):
            return (24*a*a-16*cos(i*3.0)+54*max(0,b)**7) * (1-j*.26)
        for band, pal in [([(0,-15,-1,210,129),(0,-3,-1,210,130)], GOLD),
                          ([(0,-3,-1,210,130),(0,42,-3,187,111),(0,117,-5,143,91),
                            (0,163,-6,96,70)], PURPLE)]:
            rings(p,band,pal,12,wave=lambda j,i,a,b: edge(0 if len(band)==2 else j,i,a,b))
        rings(p, [(0,148,-5,105,78),(0,162,-6,107,76),(0,207,-8,82,61),(0,216,-8,78,59)],
              PURPLE,10,wave=lambda j,i,a,b:-16*b)
        rings(p, [(0,204,-8,84,62),(0,214,-8,80,61)], GOLD,10,wave=lambda j,i,a,b:-16*b)
        for scale,z,pal in [(1,111,GOLD),(.72,123,RUBY)]:
            contour=[(24*scale*sin(i*TAU/8),94+32*scale*cos(i*TAU/8),z) for i in range(8)]
            loft(p,[contour,[(x*.52,94+(y-94)*.56,z+10) for x,y,_ in contour]],pal)
    return p


def arm(mage):
    p = Part()
    def bent(q):
        x,y,z=q
        t=max(0,min(1,(-y-115)/60))
        a=.76-.49*t
        return (cos(a)*x-sin(.76)*max(-145,y)-sin(.27)*min(0,y+145),
                sin(a)*x+cos(.76)*max(-145,y)+cos(.27)*min(0,y+145),
                z+.26*max(0,-y-130))
    p.transform = (lambda q: (.858*q[0]-.514*q[1], .514*q[0]+.858*q[1], q[2])) if mage else bent
    if mage:
        rings(p, [(0,29,0,28,32),(0,3,0,56,59),(-2,-81,-3,46,48),
                  (-3,-139,0,51,54),(0,-214,7,64,66),(0,-264,15,82,82)],
              ("44165e","5c207a","77378e"),10,wave=lambda j,i,a,b: (8*a-5*b) if j==5 else 0)
        for a in [-1,1]:
            lock(p, [(a*22,-66,36,1,1),(a*17,-157,53,6,4),(a*27,-242,81,9,6)],
                 ("381743","70288b","96469f"))
        rings(p, [(0,-244,14,76,76),(0,-253,15,81,81),(0,-264,15,83,83),
                  (0,-266,15,71,70)], GOLD,10,wave=lambda j,i,a,b:8*a-5*b)
        rings(p, [(0,-264,15,73,73),(0,-261,15,55,54)], "31143e",10,wave=lambda j,i,a,b:8*a-5*b)
        rings(p, [(0,-250,18,29,31),(0,-276,25,31,32),(2,-300,31,36,29),
                  (4,-321,35,25,23),(5,-329,35,12,13)], PEACH,8)
        lock(p,[(-16,-279,40,12,8),(-27,-301,54,12,10),(-19,-312,59,5,5)], PEACH)
        for i in range(4):
            x=(i-1.5)*12
            lock(p,[(x,-299,59-abs(x)*.18,5,4),(x+1,-314,61-abs(x)*.18,6,4),
                    (x+4,-327+abs(x)*.21,52-abs(x)*.18,3,2)],PEACH,True)
    else:
        rings(p, [(0,34,-2,26,29),(-2,15,-2,55,53),(0,-24,0,62,58),
                  (4,-66,0,51,47),(-1,-104,6,54,52),(-5,-143,5,35,36),
                  (-4,-164,10,40,39)], TAN,10)
        rings(p, [(-4,-152,9,48,45),(-4,-168,11,53,51),(0,-214,15,46,46),
                  (0,-262,20,38,40),(0,-272,22,37,37)], BRACER, 8)
        for y,w,z in [(-171,54,12),(-248,43,20)]:
            rings(p,[(0,y+8,z,w,w-1),(0,y-8,z,w,w-1)],BELT,8)
            frame(p,0,y,z+(w-1)*.924,13,10,0,
                  ("ae762e","d6a33e","f5ce70"),border=3,bevel=.6)
        rings(p,[(0,-264,21,29,27),(-2,-284,28,33,31),(0,-301,33,43,35),
                 (2,-327,35,38,32),(4,-335,35,27,22)],TAN,8)
        for i in range(4):
            x = (i-1.5)*16
            lock(p,[(x,-300,62-abs(x)*.14,6,4),(x+1,-310,66-abs(x)*.14,8,4),
                    (x+3,-319+abs(x)*.13,61-abs(x)*.15,5,2)],TAN)
        lock(p,[(-23,-287,43,12,8),(-30,-303,61,13,9),(-10,-315,65,7,5)], TAN)
    return p


def leg(mage):
    p = Part()
    cloth, shoe = (VIOLET,BOOT) if mage else (PANTS,LEATHER)
    rings(p,[(0,22,-2,33,34),(0,2,0,59,62),(2,-53,-2,59,60),(0,-102,-3,49,49),
             (0,-143,3,44,47),(0,-162,2,48,47),(0,-218,-2,37,38),
             (0,-259,-3,32,34)],cloth,9)
    ankle = -223 if mage else -168
    rings(p,[(0,ankle,-1,44,45),(0,ankle-25,-1,49,48),(0,-288,-4,40,44),
             (0,-321,4,46,53)],shoe,9)
    rings(p,[(0,ankle+8,-1,46,47),(0,ankle+1,-1,55,54),(0,ankle-22,-1,52,53),
             (0,ankle-32,-1,45,46)],shoe,9,wave=lambda j,i,a,b:8*a-7*b)
    rings(p,[(0,ankle+7,-1,49,50),(0,ankle+1,-1,55,55)],
          GOLD if mage else BELT,9,wave=lambda j,i,a,b:8*a-7*b)
    shape = [(.42,1),(.88,.78),(1,.23),(.84,-.66),(.63,-1),(-.63,-1),
             (-.84,-.66),(-1,.23),(-.88,.78),(-.42,1)]
    if mage:
        shape = [(x*(.35 if z==1 else .86 if z>.7 else 1),z) for x,z in shape]
    curl=23 if mage else 0
    toe=101 if mage else 84
    rings(p,[(0,-380,31,55,toe-2),(0,-368,32,58,toe),(0,-360,31,58,toe)],
          ("2b202e","3b2a36","604149"),section=shape,wave=lambda j,i,a,b:curl*max(0,b)**5)
    rings(p,[(0,-361,31,58,toe),(0,-342,29,57,toe-3),(0,-324,16,51,64),
             (0,-303,1,43,47)],shoe,section=shape,
          wave=lambda j,i,a,b:curl*max(0,b)**5*(1 if j==0 else .67 if j==1 else 0))
    rings(p,[(0,-305,1,44,48),(0,-292,0,44,48)],GOLD if mage else BELT,9)
    for x in [-1,1]:
        lock(p,[(x*21,-306,46,2,2),(x*31,-329,73,4,3),(x*24,-350,101,3,3)],
             GOLD if mage else BELT,True)
    if mage:
        for s in [-1,1]:
            lock(p,[(6,-271,43,4,4),(6+s*17,-261,48,9,5),(6+s*32,-249,45,3,2)],TEAL)
            lock(p,[(6,-272,44,6,4),(6+s*13,-283,48,6,3),(6+s*16,-297,49,1,1)],TEAL)
        rings(p,[(6,-278,47,6,5),(6,-272,48,9,7),(6,-265,47,6,5)],GOLD,6)
    else:
        frame(p,6,-299,46,13,10,.09,border=3)
        lock(p,[(0,-191,45,9,4),(-2,-243,41,9,4),(0,-285,43,6,3)],BELT)
        for s in [-1,1]:
            lock(p,[(s*39,-37,38,2,1),(s*31,-90,45,6,4),(s*12,-127,50,1,1)],PANTS,True)
    return p


def hoop(p,x,y,z):
    n=7
    contours=[[(x+(13+d)*cos(i*TAU/n),y+(19+d)*sin(i*TAU/n),z+h)
               for i in range(n)] for d,h in [(3,0),(-1,3),(-3,-1)]]
    p.add(sum(contours,[]),[[k*n+i,k*n+(i+1)%n,((k+1)%3)*n+(i+1)%n,((k+1)%3)*n+i]
                            for k in range(3) for i in range(n)],GOLD)


def blank_face(p,mage):
    skin = PEACH if mage else FACE
    rings(p,[(0,-118,-9,34,29),(0,-83,-7,40,35)],skin,6)
    rows=[]
    # The two equal-width front edges make the expression tile part of the skin, not a second surface.
    for y,w,front,back,flat in [(-115,30,39,-25,18),(-98,62,64,-43,38),
                                (-86,83,81,-54,56),(26,106,81,-81,56),
                                (74,82,61,-72,54)]:
        rows.append([(flat,y,front),(.88*w,y,.78*front),(w,y,0),
                     (.6*w,y,back),(-.6*w,y,back),(-w,y,0),(-.88*w,y,.78*front),(-flat,y,front)])
    loft(p,rows,skin)
    for s in [-1,1]:
        rings(p,[(s*97,-58,17,7,9),(s*102,-38,12,13,16),(s*102,-15,9,11,14)],skin,4)
        if mage:
            hoop(p,s*98,-69,25)


def witch_hat(p):
    n=8
    pattern=[(sin((i+.5)*TAU/n),cos((i+.5)*TAU/n)) for i in range(n)]
    layers = [(0,60,99,79,1),(6,54,214,144,1),(6,58,214,144,1),
              (0,77,115,91,.75),(-2,106,106,83,.67),(-4,123,98,78,.62),
              (4,162,74,61,.4),(29,204,54,46,.2),(62,224,38,33,0),
              (96,214,25,23,0),(117,190,14,15,0),(139,196,8,9,0),(160,181,1,1,0)]
    vs=[]
    for j,(x,y,w,d,warp) in enumerate(layers):
        angle=0 if j<6 else [0,.28,.85,1.68,2.10,1.23,1.98][j-6]
        for a,b in pattern:
            vs.append((x+w*a*cos(angle),y-w*a*sin(angle)+warp*(-33*a+13*b+14*a*b),-8+d*b))
    pals=[("40173c","652550","893459"),GOLD,PURPLE,TEAL,
          ("289e9e","64dbcd","abf2dd"),PURPLE,PURPLE,PURPLE,PURPLE,PURPLE,PURPLE,PURPLE]
    faces=[list(range(n))]
    for j in range(len(layers)-1):
        for i in range(n):
            faces.append([j*n+i,j*n+(i+1)%n,(j+1)*n+(i+1)%n,(j+1)*n+i])
    faces.append([len(vs)-i-1 for i in range(n)])
    p.add(vs,faces,lambda i:pals[min(len(pals)-1,max(0,(i-1)//n))])


def head(mage):
    p=Part()
    blank_face(p,mage)
    hair = BLONDE if mage else INK
    cap=[(0,-54,-10,101,99),(0,22,-9,116,106)]
    cap.extend([(0,80,-8,80,58)] if mage else [(0,74,-11,113,101),(0,112,-16,74,63)])
    rings(p,cap,hair,8,
          wave=lambda j,i,a,b: 95*max(b,0) if j==0 else 39*max(b,0) if j==1 else 0)
    if not mage:
        for s in [-1,1]:
            for y,x,tip in [(-44,93,117),(-5,101,141),(37,99,155),(73,76,138)]:
                lock(p,[(s*(x-25),y+20,-13,27,18),(s*x,y+10,-8,29,22),
                        (s*(tip-16),y+6,-14,14,11),(s*tip,y+(24 if y>0 else -24),-27,1,1)],INK,True)
        for x,y,tx,ty in [(-77,77,-109,145),(-47,94,-64,176),(-15,103,-24,185),
                          (18,93,53,180),(55,80,97,155)]:
            lock(p,[(x-15,y,15,36,25),((x+tx)/2-9,y+25,19,24,19),(tx+11,ty-7,-7,1,1)],INK,True)
        for spec in [[(15,104,51,39,26),(-12,79,86,31,21),(-25,56,92,18,12),(-14,30,88,1,1)],
                     [(21,91,62,29,20),(51,66,85,26,17),(67,47,85,17,10),(81,17,73,1,1)],
                     [(-23,88,64,31,19),(-66,49,83,27,16),(-82,15,73,15,12),(-86,-36,61,1,1)],
                     [(64,78,59,25,16),(92,34,66,20,13),(99,-20,54,1,1)]]:
            lock(p,spec,INK,True)
    else:
        for s in [-1,1]:
            lock(p,[(s*82,52,-15,38,27),(s*113,0,-16,32,24),(s*99,-51,-15,27,20),
                    (s*129,-94,0,33,23),(s*122,-128,18,22,14),(s*94,-149,29,1,1)],BLONDE,True)
            lock(p,[(s*71,69,49,30,18),(s*93,32,68,25,17),(s*85,-2,72,19,12),
                    (s*103,-26,59,13,9),(s*78,-46,69,1,1)],BLONDE,True)
        lock(p,[(-8,87,69,28,17),(-33,67,88,24,15),(-41,48,89,14,9),(-33,30,85,1,1)],BLONDE,True)
        lock(p,[(-8,89,70,24,14),(32,58,91,25,16),(83,31,69,1,1)],BLONDE,True)
        witch_hat(p)
        for s in [-1,1]:
            lock(p,[(66,89,76,3,4),(66+s*19,93,78,10,6),(66+s*31,104,72,7,5),
                    (66+s*21,87,73,3,3)],TEAL,True)
        lock(p,[(70,90,72,9,4),(117,74,66,15,7),(164,76,48,15,6),
                (197,52,42,13,5),(221,34,38,2,1)],TEAL,True)
    # Keep the requested head socket at mid-height, independently of hat/hair volume.
    low, high = min(v[2] for v in p.v), max(v[2] for v in p.v)
    scale = (.46 if mage else .38)/(high-low)
    p.v=[(x*scale,y*scale,(z-(low+high)/2)*scale) for x,y,z in p.v]
    return p


def build():
    meshes={}
    for mage,hero in [(False,"swordsman"),(True,"mage")]:
        for name,factory in [("head",head),("torso",torso),("Arm",arm),("Leg",leg)]:
            part=factory(mage)
            for side in (["left","right"] if name in ("Arm","Leg") else [""]):
                key=f"{hero}_{side}{name}"
                meshes[key]=part.object(key,side=="right")
    return meshes


def export(meshes):
    data={}
    for key,mesh in meshes.items():
        data[key]={
            "vertices":[[round(co,6) for co in (v.co.x,v.co.z,-v.co.y)] for v in mesh.vertices],
            "faces":[list(p.vertices) for p in mesh.polygons],
            "colors":[mesh.materials[p.material_index].name for p in mesh.polygons],
        }
    (OUT/"body-parts-meshes.json").write_text(json.dumps(data,separators=(",",":"))+"\n",encoding="utf-8")
    print("Mesh faces:",{key:len(value["faces"]) for key,value in data.items()},flush=True)


def link(name,data):
    obj=bpy.data.objects.new(name,data)
    bpy.context.scene.collection.objects.link(obj)
    return obj


def matrix(x,y,z,scale,angle=0,tilt=0):
    return (Matrix.Translation((x,y,z)) @ Matrix.Rotation(tilt,4,"X") @
            Matrix.Rotation(angle,4,"Z") @ Matrix.Scale(scale,4))


def card(points,color,depth):
    mesh=bpy.data.meshes.new("Paper")
    mesh.from_pydata([(x,depth,z) for x,z in points],[],[list(range(len(points)))])
    mesh.materials.append(material(color,True))
    return link("Print",mesh)


def rect(x,z,w,h,color,depth):
    card([(x,z),(x+w,z),(x+w,z+h),(x,z+h)],color,depth)


def label(text,x,z,size,color,serif=False,align="LEFT"):
    font=bpy.data.curves.new(text,"FONT")
    font.body=text
    path=Path("C:/Windows/Fonts")/("georgia.ttf" if serif else "segoeuib.ttf")
    if path.is_file():
        font.font=bpy.data.fonts.load(str(path),check_existing=True)
    font.size=size
    font.align_x=align
    obj=link(text,font)
    obj.rotation_euler.x=PI/2
    obj.location=(x,-1.7,z)
    font.materials.append(material(color,True))


def assembly(meshes,hero,x,z,scale):
    offsets={"head":(0,.365,.002),"torso":(0,0,0),
             "leftArm":(.168,.114,-.012),"rightArm":(-.168,.114,-.012),
             "leftLeg":(.081,-.187,0),"rightLeg":(-.081,-.187,-.008)}
    root=matrix(x,-.24,z,scale,-.19,-.045)
    for key,pos in offsets.items():
        geo=meshes[hero+"_"+key]
        obj=link(key,geo)
        rx={"rightArm":-.74 if hero=="swordsman" else -.30,"leftArm":.06,
            "rightLeg":-.17,"leftLeg":.09}.get(key,0)
        ry={"rightArm":.24 if hero=="swordsman" else .09,"leftArm":-.07,
            "rightLeg":.07,"leftLeg":-.07,"head":-.035}.get(key,0)
        obj.matrix_world=(root @ Matrix.Translation((pos[0],-pos[2],pos[1])) @
                          Matrix.Rotation(ry,4,"Y") @ Matrix.Rotation(rx,4,"X"))


def preview(meshes):
    scene=bpy.context.scene
    rect(-8,-4.8,16,9.6,"151827",2.4)
    label("FIELD ATLAS     /     CHARACTER STUDIES",-7.65,4.43,.145,"ddb96c")
    label("Adventurers",-7.66,3.91,.58,"fff0d6",True)
    label("MODEL LIBRARY    /    BODY PARTS",7.63,4.35,.165,"d7d4df",align="RIGHT")
    label("12 MESHES     •     02 VIEWS",7.63,4.03,.14,"a9acbf",align="RIGHT")
    for row,(hero,name,accent,base,halo) in enumerate([
            ("swordsman","Swordsman","edaa79","32252d","49333a"),
            ("mage","Mage","80d3c6","26263c","383750")]):
        top=3.65-row*4.10
        bottom=top-3.99
        rect(-7.65,bottom,3.38,3.99,base,1.62)
        cx,cz=-5.96,bottom+1.75
        card([(cx+1.33*cos(i*TAU/64),cz+1.33*sin(i*TAU/64)) for i in range(64)],halo,1.57)
        for i in [0,1]:
            x=-7.48+i*.12
            card([(x,top-.26),(x+.04,top-.20),(x,top-.14),(x-.04,top-.20)],accent,1.4)
        label("0"+str(row+1)+"    /    ASSEMBLY",-7.19,top-.255,.145,accent)
        label(name,-7.43,top-.72,.48,"fff1dc",True)
        assembly(meshes,hero,cx,bottom+1.65,2.74)
        for i,(key,title) in enumerate([("head","Head"),("torso","Torso"),("leftArm","Left arm"),
                                        ("rightArm","Right arm"),("leftLeg","Left leg"),("rightLeg","Right leg")]):
            left=-4.14+i*1.975
            center=left+.94
            rect(left,bottom,1.91,3.99,"212437",1.6)
            rect(left+.13,top-.52,1.65,.009,"434459",1.5)
            label(title,center,top-.34,.235,"ebe3dc",True,"CENTER")
            mesh=meshes[f"{hero}_{key}"]
            coords=[v.co for v in mesh.vertices]
            origin=Vector([(min(v[j] for v in coords)+max(v[j] for v in coords))/2 for j in range(3)])
            for j,(angle,tilt) in enumerate([(0,0),(-.65,-.12)]):
                size=2.65 if key=="head" and hero=="mage" else 3.0
                obj=link(key,mesh)
                obj.matrix_world=matrix(center,-.22,top-1.36-j*1.69,size,angle,tilt) @ Matrix.Translation(-origin)
                label("FRONT" if j==0 else "THREE-QUARTER",center,top-2.12-j*1.69,.105,
                      "adafc0",align="CENTER")
    cam_data=bpy.data.cameras.new("Plate")
    cam=link("Plate",cam_data)
    cam.location=(0,-18,0)
    cam.rotation_euler=(PI/2,0,0)
    cam_data.type="ORTHO"
    cam_data.ortho_scale=16
    scene.camera=cam
    for name,power,rot in [("Softbox",2.0,(.63,-.48,1.0)),("Fill",.65,(-.85,.20,.64))]:
        data=bpy.data.lights.new(name,"SUN")
        data.energy=power
        data.angle=.30
        obj=link(name,data)
        obj.rotation_euler=Vector((rot[0],1,-rot[2])).to_track_quat("-Z","Y").to_euler()
    scene.world=bpy.data.worlds.new("Ambient")
    scene.world.use_nodes=True
    scene.world.node_tree.nodes["Background"].inputs[0].default_value=(.66,.70,.80,1)
    scene.world.node_tree.nodes["Background"].inputs[1].default_value=.55
    scene.render.engine="CYCLES"
    scene.cycles.samples=8
    scene.cycles.use_denoising=True
    scene.view_settings.view_transform="Standard"
    scene.render.resolution_x=2400
    scene.render.resolution_y=1440
    scene.render.resolution_percentage=100
    scene.render.image_settings.file_format="PNG"
    scene.render.filepath=str(OUT/"body-parts-preview.png")
    bpy.ops.render.render(write_still=True)


if __name__=="__main__":
    parts=build()
    export(parts)
    preview(parts)
