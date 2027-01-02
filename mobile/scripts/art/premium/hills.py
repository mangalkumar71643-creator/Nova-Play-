"""Mountains in the haze, for the skies of several games. Kilometres; seen from a hill 10 km away.
python3 hills.py [dusk snow night day]"""
from kit import *


def ridged(h, w, cx, cy, octaves, seed, gain=.5):
    """Sharp-backed mountains from 0 to 1."""
    r, out, a, s, wt = np.random.RandomState(seed), np.zeros((h, w)), 1., 0., 1.
    import cv2
    for o in range(octaves):
        a_, b_ = int(cy * 2 ** o) + 4, int(cx * 2 ** o) + 4
        g = r.uniform(-1, 1, (a_, b_)).astype(np.float32)
        x = np.linspace(1.5, b_ - 2.5, w, dtype=np.float32)
        y = np.linspace(1.5, a_ - 2.5, h, dtype=np.float32)
        n = (1 - np.abs(cv2.remap(g, *np.meshgrid(x, y), cv2.INTER_CUBIC)) * 1.35) ** 2
        n = np.clip(n, 0, 1)
        out += a * n * wt
        wt = np.clip(n * 1.7, 0, 1)
        s += a
        a *= gain
    return out / s


def rock(name, low, high, top, haze, near, far, snow=None):
    """Rock whose colour goes from foot to peak; the further away, the more it melts into the haze."""
    m = Mat(name, low, .95, 0., Specular_IOR_Level=.1)
    geo, sep = m.node('ShaderNodeNewGeometry'), m.node('ShaderNodeSeparateXYZ')
    m.link(geo.outputs['Position'], sep.inputs[0])
    mr = m.node('ShaderNodeMapRange', From_Min=0., From_Max=top)
    m.link(sep.outputs['Y'], mr.inputs[0])
    c = m.ramp(mr.outputs[0], [(0, low), (1, high)]).outputs[0]
    nz = m.node('ShaderNodeTexNoise', Scale=2.6, Detail=8., Roughness=.66)
    m.link(geo.outputs['Position'], nz.inputs['Vector'])
    c = m.mul(c, m.ramp(nz.outputs[0], [(.3, '#8f8f96'), (.7, '#ffffff')]).outputs[0])
    if snow:
        nr = m.node('ShaderNodeSeparateXYZ')
        m.link(geo.outputs['Normal'], nr.inputs[0])
        st = m.ramp(nr.outputs['Y'], [(.42, '#000000'), (.66, '#ffffff')])
        hi = m.ramp(mr.outputs[0], [(snow - .12, '#000000'), (snow + .12, '#ffffff')])
        f = m.mul(st.outputs[0], hi.outputs[0])
        mx = m.t.nodes.new('ShaderNodeMix')
        mx.data_type = 'RGBA'
        m.link(f, mx.inputs[0])
        m.link(c, mx.inputs[6])
        mx.inputs[7].default_value = (*rgb('#f4f8ff'), 1)
        c = mx.outputs[2]
    m.link(c, m.b.inputs['Base Color'])
    # the haze: light of its own, more of it with the distance
    dist = m.node('ShaderNodeMapRange', From_Min=-near, From_Max=-far)
    m.link(sep.outputs['Z'], dist.inputs[0])
    low_ = m.node('ShaderNodeMapRange', From_Min=0., From_Max=top * .8, To_Min=.34, To_Max=0.)
    m.link(sep.outputs['Y'], low_.inputs[0])
    ad = m.node('ShaderNodeMath', operation='ADD')
    m.link(dist.outputs[0], ad.inputs[0])
    m.link(low_.outputs[0], ad.inputs[1])
    em = m.node('ShaderNodeEmission')
    em.inputs[0].default_value = (*rgb(haze), 1)
    mix = m.node('ShaderNodeMixShader')
    m.link(ad.outputs[0], mix.inputs[0])
    m.link(m.b.outputs[0], mix.inputs[1])
    m.link(em.outputs[0], mix.inputs[2])
    m.link(mix.outputs[0], m.t.nodes['Material Output'].inputs['Surface'])
    return m.m


def land(seed, x0, x1, z0, z1, high, mat, cells, n=(460, 1500), lift=0.):
    """A strip of mountains from x0 to x1, z0 (near) to z1 (far, both negative)."""
    a, b = n
    H = ridged(a, b, cells, cells * (z0 - z1) / (x1 - x0), 7, seed)
    X, Z = np.meshgrid(np.linspace(x0, x1, b), np.linspace(z1, z0, a))
    t = np.linspace(0, 1, a)[:, None]
    H = H * np.sin(np.pi * np.clip(t, .0, 1)) ** .6 * high
    mesh_ = np.stack([X, H + lift, Z], -1)
    return grid(mesh_, mat, name='land')


def scene(name, low, high, haze, sunc, sund, amb, snow, k=3.2, high_=(3.3, 2.3, 1.2), seeds=(4, 12, 21)):
    fresh()
    sky([(0., amb), (.5, amb), (1., amb)], .55)
    sun(sund, k, sunc, 2.)
    for i, (z0, z1, hh, cells, w) in enumerate(((-21, -32, high_[0], 9, 19), (-13, -20, high_[1], 9, 14), (-7.6, -12, high_[2], 9, 9.5))):
        land(seeds[i], -w, w, z0, z1, hh, rock(f'rock{i}', low, high, hh, haze, 5., 40., snow), cells, lift=-.25)
    # a window 960 x 220: the horizon 24 pixels above its foot
    view(name, (-4.8, -.24, 4.8, 1.96), 100, far=10., at=(0, 0, 0), el=.6, exposure=0.)


def dusk():
    scene('hills-dusk', '#3a2450', '#7a4a78', '#b4588c', '#ffb07a', (-.9, .55, -.15), '#4a3a86', None)


def snow():
    scene('hills-snow', '#33506a', '#6f7f92', '#a9cdf0', '#fff2dc', (-.75, .75, .5), '#7fa8e0', .34, 3.0, (3.6, 2.6, 1.0))


def night():
    scene('hills-night', '#121a36', '#26345e', '#20356e', '#9ab4ff', (.7, .8, .2), '#1a2450', .5, 1.6)


def day():
    scene('hills-day', '#2f6b34', '#8fae62', '#bfe2f8', '#fff2dc', (-.6, .8, .5), '#8fc0ee', None, 3.0, (2.4, 1.7, .8), (7, 15, 3))


if __name__ == '__main__':
    run({'dusk': dusk, 'snow': snow, 'night': night, 'day': day})
