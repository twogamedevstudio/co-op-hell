"""Editable Blender studio. Uses the same front-facing UV windows and blink layers as the game."""
import math
from math import cos, sin, tau
from pathlib import Path
import re

import bpy
from mathutils import Vector


def clip(points, axis, limit, sign):
    """Cut face decals to each original triangle, including rounded lantern glass."""
    result = []
    if not points:
        return result
    a = points[-1]
    before = (a[axis] - limit) * sign
    for b in points:
        after = (b[axis] - limit) * sign
        if (before < 0) != (after < 0):
            result.append(a.lerp(b, before / (before - after)))
        if after >= 0:
            result.append(b)
        a, before = b, after
    return result


class Ink:
    def __init__(self, root):
        atlas = bpy.data.images.load(str(root / 'art' / 'v3' / 'expressions.webp'))
        atlas.pack()
        mat = bpy.data.materials.new('Eight expressions')
        mat.use_nodes = True
        mat.diffuse_color = (.12, .035, .06, 1)
        nodes, links = mat.node_tree.nodes, mat.node_tree.links
        nodes.clear()
        tex = nodes.new('ShaderNodeTexImage')
        tex.image = atlas
        tex.location = (-600, 50)
        mix = nodes.new('ShaderNodeMixShader')
        mix.location = (-50, 100)
        emit = nodes.new('ShaderNodeEmission')
        emit.location = (-300, -80)
        transparent = nodes.new('ShaderNodeBsdfTransparent')
        transparent.location = (-300, 90)
        links.new(tex.outputs['Color'], emit.inputs['Color'])
        links.new(tex.outputs['Alpha'], mix.inputs[0])
        links.new(transparent.outputs[0], mix.inputs[1])
        links.new(emit.outputs[0], mix.inputs[2])
        links.new(mix.outputs[0], nodes.new('ShaderNodeOutputMaterial').inputs[0])
        self.material = mat
        code = (root / 'src' / 'demo-models-3d.js').read_text(encoding='utf8')
        table = code.split('const faceWindows={', 1)[1].split('};', 1)[0]
        self.windows = {k: list(map(float, v.split(','))) for k, v in re.findall(r'(\w+):\[([^\]]+)\]', table)}
        seats = (root / 'src' / 'body-parts.js').read_text(encoding='utf8')
        self.seats = {k: int(v) for k, v in re.findall(r"id:'(\w+)',seat:(\d)", seats)}

    def draw(self, prop):
        x, z, w, h, back = self.windows[prop.name]
        row = 1 - self.seats[prop.name]
        left, bottom = x - w / 2, z - h / 2
        planes = [(0, left, 1), (0, left+w, -1), (2, bottom, 1), (2, bottom+h, -1), (1, -back, -1)]
        vertices, faces = [], []
        prop.data.calc_loop_triangles()
        for tri in prop.data.loop_triangles:
            if tri.normal.y >= 0:
                continue
            points = [prop.data.vertices[i].co for i in tri.vertices]
            for plane in planes:
                points = clip(points, *plane)
            for i in range(1, len(points)-1):
                n = len(vertices)
                vertices += [(v.x, v.y - .002, v.z) for v in (points[0], points[i], points[i+1])]
                faces.append((n, n+1, n+2))
        if not faces:
            raise ValueError('No decal for ' + prop.name)
        mesh = bpy.data.meshes.new(prop.name + '_ink')
        mesh.from_pydata(vertices, [], faces)
        mesh.update()
        mesh.materials.append(self.material)
        uv = mesh.uv_layers.new(name='Expression')
        for i, loop in enumerate(mesh.loops):
            p = mesh.vertices[loop.vertex_index].co
            uv.data[i].uv = (((p.x-left)/w * .994 + .003)/4, ((p.z-bottom)/h * .994 + .003 + row)/2)
        o = bpy.data.objects.new(mesh.name, mesh)
        prop.users_collection[0].objects.link(o)
        o.parent = prop
        o.visible_shadow = False


def key(obj, frame, **channels):
    for path, value in channels.items():
        setattr(obj, path, value)
        obj.keyframe_insert(data_path=path, frame=frame)


def save_stage(meshes, path):
    scene = bpy.context.scene
    scene.frame_start, scene.frame_end, scene.render.fps = 1, 120, 30
    scene.render.resolution_x, scene.render.resolution_y = 1920, 1080
    scene.render.resolution_percentage = 100
    scene.render.engine = 'CYCLES'
    scene.cycles.samples = 12
    scene.cycles.use_denoising = True
    scene.cycles.max_bounces = 3
    scene.view_settings.view_transform = 'Standard'
    scene.world = bpy.data.worlds.new('Moonlight')
    scene.world.color = (.08, .042, .15)
    ink = Ink(Path(__file__).resolve().parents[1])

    def collection(name):
        items = bpy.data.collections.new(name)
        scene.collection.children.link(items)
        return items

    def node(label, parent, xyz, scale=1):
        ob = bpy.data.objects.new(label, meshes.get(label))
        group.objects.link(ob)
        ob.parent = parent
        ob.location = xyz[0], -xyz[2], xyz[1]
        ob.scale = (scale,) * 3
        if not ob.data:
            ob.empty_display_size = .05
        return ob

    for i, name in enumerate(['swordsman', 'mage', 'witch']):
        group = collection('0' + str(i+1) + '  ' + name.title())
        root = node(name, None, ([-1.28, 1.28, 0][i], 0, 0))
        head = node(name+'_head', root, (0, .811 if i != 2 else .665, .038 if i == 2 else 0))
        eyes = node(name+'_eyes', head, (0, [-.053, -.055, .012][i], 0))
        chin = (0, [-.103, -.105, -.038][i], 0)
        smile = node(name+'_smile', head, chin)
        laugh = node(name+'_laugh', head, chin)
        for f, b in [(1, 1), (19+i*7, 1), (21+i*7, .07), (24+i*7, 1),
                     (86-i*5, 1), (88-i*5, .08), (91-i*5, 1), (121, 1)]:
            key(eyes, f, scale=(1, 1, b))
        for f, strength in [(1, 0), (41+i*6, 0), (42+i*6, .65), (46+i*6, 1),
                            (52+i*6, .68), (56+i*6, 1), (66+i*6, .65), (67+i*6, 0), (121, 0)]:
            key(laugh, f, scale=(1, 1, strength) if strength else (0, 0, 0))
            key(smile, f, scale=(0, 0, 0) if strength else (1, 1, 1))
        if i:
            hat, hair_l, hair_r = [node(name+'_'+tag, head, (0, 0, 0)) for tag in ['hat','hairL','hairR']]
        arms = []
        if i == 2:
            node('witch_dress', root, (0, 0, 0))
            for side, tag in [(-1, 'right'), (1, 'left')]:
                arms.append(node('witch_'+tag+'Arm', root, (side*.135, .541, 0)))
        else:
            pose = node(name+'_salute', root, (-.145 if i else .145, .552, 0), .94)
            pose.hide_render = pose.hide_viewport = True
            chest = node(name+'_torso', root, (0, .456, 0), .9)
            if not i:
                scarf = node(name+'_scarf', chest, (0, 0, 0))
            for side, tag in [(-1, 'right'), (1, 'left')]:
                arms.append(node(name+'_'+tag+'Arm', root, (side*.145, .552, 0), .94))
                node(name+'_'+tag+'Leg', root, (side*.079, .304, 0), .8)
        for frame in range(1, 122, 3):
            t = (frame-1)/120 * tau
            breath = sin(2*t + i*.6)
            chirp = max(0, cos(t - 2.71 - i*.32)) ** 5
            flutter = sin(4*t-i*.6)
            turn = [-1, 1, -.4][i] * (.13*sin(t) - .08)
            key(root, frame, rotation_euler=(0, 0, turn),
                location=(root.location.x, 0, .012 + .021*breath if i == 2 else 0),
                scale=(1, 1, 1 + .012*breath + .026*chirp*flutter))
            key(head, frame, rotation_euler=(.034*breath - .12*chirp, -.065*sin(t+i), -.069*cos(t+i)))
            if i:
                key(hat, frame, rotation_euler=(-.038*flutter, .031*sin(2*t), .018*breath))
                for side, lock in [(-1, hair_l), (1, hair_r)]:
                    key(lock, frame, rotation_euler=(.048*sin(3*t+side), -.055*sin(t+i-.7), .04*flutter))
            else:
                key(scarf, frame, rotation_euler=(.041*flutter, .045*breath, .038*sin(3*t)))
            for side, arm in [(-1, arms[0]), (1, arms[1])]:
                wave = chirp*(.42+.18*flutter) if side == [-1, 1, 1][i] else 0
                key(arm, frame, rotation_euler=(-.059*breath-.14*chirp, -side*(.048*breath+wave), .072*flutter))

    group = collection('04  Enchanted props')
    for j, name in enumerate(['magnet','drum','umbrella','pan','barrel','rope','lantern','bucket','shield','bellows']):
        ob = node(name, None, (((j%5)-2)*.87, -.615-(j//5)*.72, .21), .53)
        ink.draw(ob)
        origin = ob.location.copy()
        for frame in range(1, 122, 3):
            t = (frame-1)/120 * tau
            pulse = cos(2*t-j*.53)
            hop = max(0, pulse)**3
            squash = .035*sin(2*t-j*.53) + .04*hop
            key(ob, frame, rotation_euler=(.053*sin(2*t), .065*pulse, .17*sin(t-j*.4)),
                location=(origin.x, origin.y, origin.z + .043*hop),
                scale=(.53-.22*squash, .53, .53+.45*squash))

    group = collection('05  Studio')
    for n, (x, y, z, power, hue) in enumerate([(-3, -4, 5, 380, (1,.95,.92)), (3,-2,1.1,160,(.75,.85,1)), (0,2,4,340,(.98,.72,1))]):
        light = bpy.data.lights.new(['Key', 'Fill', 'Rim'][n], 'AREA')
        light.energy, light.size, light.color = power, 3, hue
        lamp = bpy.data.objects.new(light.name, light)
        group.objects.link(lamp)
        lamp.location = (x, y, z)
        lamp.rotation_euler = (Vector((0, 0, .2))-lamp.location).to_track_quat('-Z', 'Y').to_euler()
    camera = bpy.data.cameras.new('Moonlit cast')
    cam = bpy.data.objects.new('Moonlit cast', camera)
    group.objects.link(cam)
    cam.location = (0, -6, .61)
    cam.rotation_euler = (Vector((0, 0, -.135))-cam.location).to_track_quat('-Z', 'Y').to_euler()
    camera.type = 'ORTHO'
    camera.ortho_scale = 5.06
    scene.camera = cam
    scene.frame_set(1)
    for area in bpy.context.screen.areas:
        if area.type == 'VIEW_3D':
            v = area.spaces.active
            v.shading.type = 'MATERIAL'
            v.shading.use_scene_lights = v.shading.use_scene_world = True
            v.overlay.show_overlays = False
            v.region_3d.view_perspective = 'CAMERA'
    bpy.ops.wm.save_as_mainfile(filepath=str(Path(path).resolve()))
