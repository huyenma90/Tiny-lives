# python atlas.py <folder> <out folder>   Makes the map of Europe for the film before the prologue (js/view/atlas.js): assets/atlas/europe.bin and relief.webp.
# <folder> holds ne_10m_admin_1_states_provinces.zip, ne_10m_rivers_lake_centerlines.zip and ne_10m_lakes.zip (Natural Earth, public domain, naturalearth.s3.amazonaws.com)
# and tiles/6-x-y.png (Terrarium heights, elevation-tiles-prod.s3.amazonaws.com/terrarium). MAPSHAPER=<path of the mapshaper program>.  pip install geopandas mapbox_earcut pillow scipy
# The sheet shows the borders of 1937, before Germany moved any of them: today's provinces put together, and cut by hand where the old border ran elsewhere (LINES, in degrees).
import sys, os, json, subprocess, struct, warnings, numpy as np, geopandas as gpd, mapbox_earcut as earcut
from shapely.geometry import LineString, Polygon, Point, box
from shapely.ops import split, unary_union
from pyproj import Transformer
warnings.filterwarnings('ignore'); src, out = sys.argv[1:3]; MS = os.environ.get('MAPSHAPER', 'mapshaper')
PROJ = '+proj=laea +lat_0=52 +lon_0=15 +datum=WGS84'; to = Transformer.from_crs('EPSG:4326', PROJ, always_xy=True).transform; back = Transformer.from_crs(PROJ, 'EPSG:4326', always_xy=True).transform
SHEET = (-2500, -2000, 2500, 2100)  # kilometres from 52 N 15 E

LINES = {
 # Germany and Poland, from the Baltic to Moravia
 'de-pl': [(18.12, 54.95), (18.1, 54.78), (18.05, 54.72), (17.98, 54.6), (17.93, 54.5), (17.85, 54.42), (17.7, 54.36), (17.6, 54.28), (17.62, 54.15), (17.5, 54.05), (17.3, 53.98), (17.28, 53.85), (17.45, 53.72), (17.47, 53.62), (17.42, 53.5), (17.28, 53.4), (17.2, 53.3), (17.05, 53.24), (16.9, 53.12), (16.85, 53.08), (16.73, 53.05), (16.55, 52.93), (16.35, 52.85), (16.1, 52.88), (15.95, 52.82), (15.85, 52.68), (15.8, 52.6), (15.72, 52.52), (15.85, 52.44), (15.9, 52.32), (15.87, 52.21), (15.98, 52.1), (16.05, 52.0), (16.2, 51.93), (16.42, 51.84), (16.48, 51.75), (16.62, 51.71), (16.75, 51.65), (16.85, 51.58), (17.05, 51.6), (17.22, 51.6), (17.4, 51.58), (17.55, 51.57), (17.65, 51.48), (17.76, 51.4), (17.85, 51.28), (17.8, 51.14), (18.0, 51.12), (18.17, 51.16), (18.33, 51.12), (18.44, 51.045), (18.5, 50.95), (18.62, 50.9), (18.65, 50.8), (18.62, 50.72), (18.55, 50.62), (18.56, 50.54), (18.7, 50.47), (18.85, 50.41), (18.95, 50.36), (18.89, 50.31), (18.78, 50.27), (18.7, 50.24), (18.58, 50.22), (18.44, 50.17), (18.36, 50.09), (18.3, 50.03), (18.34, 49.95), (18.34, 49.85)],
 # East Prussia, from the fork of the Vistula to Lithuania
 'east-prussia': [(18.96, 54.1), (18.93, 53.93), (18.92, 53.9), (18.9, 53.8), (18.85, 53.7), (18.87, 53.62), (19.0, 53.58), (19.15, 53.56), (19.35, 53.55), (19.55, 53.53), (19.75, 53.56), (19.93, 53.46), (20.0, 53.36), (20.1, 53.32), (20.2, 53.28), (20.36, 53.3), (20.5, 53.28), (20.65, 53.34), (20.85, 53.33), (21.0, 53.36), (21.08, 53.42), (21.25, 53.47), (21.45, 53.45), (21.75, 53.48), (22.0, 53.52), (22.15, 53.58), (22.35, 53.67), (22.47, 53.69), (22.6, 53.74), (22.62, 53.82), (22.7, 53.95), (22.58, 54.08), (22.55, 54.2), (22.57, 54.27), (22.72, 54.31), (22.79, 54.36), (22.79, 54.5)],
 # Poland and the Soviet Union (peace of Riga), only through today's Belarus; in Ukraine the provinces still end there
 'riga': [(27.6, 55.95), (27.62, 55.79), (27.95, 55.72), (28.2, 55.58), (28.33, 55.45), (28.25, 55.35), (28.15, 55.2), (28.08, 55.05), (27.95, 54.95), (27.85, 54.8), (27.72, 54.68), (27.6, 54.58), (27.47, 54.45), (27.37, 54.28), (27.27, 54.12), (27.15, 53.98), (27.02, 53.85), (26.95, 53.7), (26.97, 53.55), (26.93, 53.4), (26.98, 53.25), (26.9, 53.1), (27.0, 52.95), (27.05, 52.8), (27.15, 52.6), (27.3, 52.45), (27.55, 52.35), (27.65, 52.2), (27.58, 52.05), (27.4, 51.98), (27.35, 51.8), (27.2, 51.6), (27.2, 51.4)],
 # Lithuania and Poland: Vilnius was Polish
 'vilnius': [(22.7, 54.37), (22.79, 54.36), (23.05, 54.31), (23.35, 54.24), (23.5, 54.08), (23.7, 54.0), (23.9, 54.07), (24.1, 54.12), (24.4, 54.2), (24.62, 54.33), (24.74, 54.52), (24.78, 54.67), (24.87, 54.8), (24.97, 54.94), (25.15, 55.04), (25.37, 55.14), (25.6, 55.2), (25.85, 55.32), (26.05, 55.5), (26.3, 55.62), (26.5, 55.68), (26.7, 55.75)],
 # The Soviet and the German part of Poland, 28 September 1939
 'bug-san': [(21.9, 53.6), (21.86, 53.45), (21.85, 53.23), (21.57, 53.08), (21.75, 52.9), (22.03, 52.7), (22.4, 52.58), (22.7, 52.42), (23.17, 52.28), (23.6, 52.1), (23.64, 51.9), (23.55, 51.7), (23.56, 51.5), (23.68, 51.28), (23.95, 50.9), (24.03, 50.7), (24.1, 50.5), (23.75, 50.4), (23.45, 50.36), (23.2, 50.3), (22.85, 50.2), (22.73, 50.03), (22.8, 49.8), (22.45, 49.7), (22.22, 49.55), (22.45, 49.35), (22.7, 49.15), (22.9, 49.02), (22.95, 48.9)],
 'suwalki': [(22.5, 53.9), (22.75, 53.87), (23.1, 53.84), (23.45, 53.9), (23.7, 53.95)],
 # The land of Memel, taken back in March 1939
 'memel': [(22.62, 55.0), (22.56, 55.08), (22.42, 55.15), (22.1, 55.25), (21.85, 55.4), (21.55, 55.55), (21.35, 55.7), (21.25, 55.86), (21.15, 55.95), (20.9, 55.95)],
 # Italy and Yugoslavia
 'julian': [(13.68, 46.6), (13.72, 46.5), (13.84, 46.38), (13.93, 46.25), (14.02, 46.17), (14.13, 46.05), (14.2, 45.93), (14.3, 45.83), (14.38, 45.72), (14.48, 45.6), (14.46, 45.45), (14.45, 45.32), (14.58, 45.1), (14.6, 44.8), (14.55, 44.4), (14.3, 44.3)],
 # Romania reached to the Dniester
 'dniester': [(29.95, 46.75), (30.05, 46.6), (30.25, 46.4), (30.35, 46.2), (30.5, 46.05), (30.7, 45.9)],
 # France, June 1940: the part that was occupied and the part that was not
 'vichy': [(6.3, 46.1), (5.95, 46.15), (5.85, 46.4), (5.7, 46.75), (5.5, 47.08), (5.15, 46.92), (4.87, 46.78), (4.45, 46.65), (4.0, 46.48), (3.6, 46.5), (3.33, 46.57), (3.05, 46.8), (2.6, 46.95), (2.1, 47.2), (1.6, 47.28), (1.05, 47.28), (0.9, 47.0), (0.78, 46.6), (0.65, 46.3), (0.45, 45.9), (0.25, 45.65), (0.15, 45.3), (0.1, 44.9), (-0.25, 44.55), (-0.42, 44.1), (-0.48, 43.85), (-0.75, 43.5), (-1.0, 43.3), (-1.23, 43.16), (-1.3, 42.9)],
}
# Land that has changed hands since and is no province of its own today
DANZIG = [(18.57, 54.46), (18.45, 54.42), (18.43, 54.28), (18.48, 54.2), (18.6, 54.13), (18.8, 54.08), (18.86, 53.98), (18.93, 53.92), (19.05, 54.03), (19.2, 54.15), (19.33, 54.24), (19.3, 54.36), (19.35, 54.5), (18.9, 54.6)]
VIIPURI = [(27.8, 60.55), (28.6, 60.0), (29.95, 60.17), (30.15, 60.33), (30.45, 60.5), (30.55, 60.75), (31.4, 61.0), (32.3, 61.1), (32.75, 61.3), (32.75, 61.6), (32.3, 62.0), (31.95, 62.5), (31.5, 62.9), (29.5, 61.7)]; PETSAMO = [(28.45, 68.2), (28.9, 68.55), (30.0, 68.75), (30.15, 69.05), (30.9, 69.25), (31.6, 69.55), (32.1, 69.8), (32.2, 70.1), (30.9, 70.0), (30.7, 69.75), (28.9, 69.1)]; SALLA = [(28.9, 67.75), (29.95, 67.7), (30.15, 67.2), (30.1, 66.75), (29.6, 66.5), (28.9, 66.9)]
PETSERI = [(27.3, 57.95), (27.9, 57.97), (27.97, 57.75), (27.6, 57.5), (27.25, 57.5)]; ABRENE = [(27.3, 57.52), (27.85, 57.42), (27.95, 57.0), (27.7, 56.8), (27.4, 56.9)]; DODECANESE = [(26.2, 36.7), (26.7, 37.5), (27.4, 37.5), (28.6, 36.6), (28.4, 35.7), (26.8, 35.2)]

a = gpd.read_file(f'zip://{src}/ne_10m_admin_1_states_provinces.zip')[['adm0_a3', 'name', 'geometry']].cx[-45:75, 24:82]; a['geometry'] = a.geometry.buffer(0); a['name'] = a.name.astype(str)
def land(c, names=None, no=None): q = a[a.adm0_a3.isin(c if isinstance(c, list) else [c])]; q = q[q.name.isin(names)] if names else q; q = q[~q.name.isin(no)] if no else q; assert len(q), (c, names); return unary_union(list(q.geometry)).buffer(0.0004).buffer(-0.0004)
def cut(g, line, *inside):
    """Splits g along a line of LINES: the part in which the given places lie, and the rest."""
    P = list(split(g, LineString(LINES[line])).geoms) if g.geom_type == 'Polygon' else [q for p in g.geoms for q in split(p, LineString(LINES[line])).geoms]; side = lambda p: any(p.contains(Point(i)) for i in inside); yes = [p for p in P if side(p)]; assert yes, line; return unary_union(yes), unary_union([p for p in P if not side(p)])
poly = lambda l: Polygon(l).buffer(0)
pol = land('POL'); west, rest = cut(pol, 'de-pl', (16.9, 51.1), (15.0, 53.0), (17.0, 54.2), (18.2, 50.3)); danzig = rest.intersection(poly(DANZIG)); rest = rest.difference(poly(DANZIG)); prussia, rest = cut(rest, 'east-prussia', (20.5, 53.8), (19.6, 54.3), (19.2, 53.9)); kal = land('RUS', ['Kaliningrad'])
by, ltu = land('BLR'), land('LTU'); by_w, by_e = cut(by, 'riga', (25.0, 53.5), (27.2, 55.5)); ltu_s, ltu_n = cut(ltu, 'vilnius', (25.2, 54.6)); mem, ltu_n = cut(ltu_n, 'memel', (21.4, 55.3), (21.15, 55.7)); ukr_w = land('UKR', ["L'viv", "Ivano-Frankivs'k", "Ternopil'", 'Volyn', 'Rivne']); east = unary_union([rest, by_w, ltu_s, ukr_w])
gg, su = cut(rest, 'bug-san', (21.0, 52.2), (22.5, 51.2)); sv, su2 = cut(su, 'suwalki', (22.95, 54.15)); pl_w = unary_union([gg, sv]); pl_e = unary_union([su2, by_w, ltu_s, ukr_w])
od_w, _ = cut(land('UKR', ['Odessa']), 'dniester', (29.2, 45.7)); dobr = land('BGR', ['Dobrich', 'Silistra']); LEFT = ['Stîngă Nistrului', 'Transnistria', 'Camenca', 'Grigoriopol']; bess = unary_union([land('MDA', no=LEFT), land('UKR', ['Chernivtsi']), od_w]); bess = unary_union([Polygon(p.exterior) for p in getattr(bess, 'geoms', [bess])])
adria = unary_union([land('SVN'), land('HRV')]); julian, yu = cut(adria, 'julian', (13.9, 45.2), (13.7, 46.1), (14.4, 44.95), (14.4, 44.6)); grc = land('GRC'); dod = grc.intersection(poly(DODECANESE)); fr_no, fr_oc = cut(land('FRA'), 'vichy', (3.0, 45.0)); rus = land('RUS', no=['Kaliningrad']); karelia = rus.intersection(unary_union([poly(VIIPURI), poly(PETSAMO), poly(SALLA)])); pet, abr = rus.intersection(poly(PETSERI)), rus.intersection(poly(ABRENE)); corse = land('FRA', ['Haute-Corse', 'Corse-du-Sud']); fr_no = fr_no.union(corse); fr_oc = fr_oc.difference(corse)
# name: (country whose border is printed round it, shape)
R = {
 'de': ('de', unary_union([land('DEU'), west, prussia, kal])), 'at': ('at', land('AUT')), 'cz': ('cs', land('CZE')), 'sk': ('cs', land('SVK')), 'ru': ('cs', land('UKR', ['Transcarpathia'])), 'me': ('lt', mem), 'dz': ('dz', danzig), 'plw': ('pl', pl_w), 'ple': ('pl', pl_e), 'lt': ('lt', ltu_n), 'lv': ('lv', land('LVA').union(abr)), 'ee': ('ee', land('EST').union(pet)),
 'dk': ('dk', land(['DNK', 'FRO'])), 'no': ('no', land('NOR')), 'se': ('se', land('SWE')), 'fi': ('fi', unary_union([land('FIN'), land('ALD') if (a.adm0_a3 == 'ALD').any() else karelia, karelia])), 'nl': ('nl', land('NLD')), 'be': ('be', land('BEL')), 'lu': ('lu', land('LUX')), 'fr': ('fr', fr_oc), 'vi': ('fr', fr_no), 'gb': ('gb', land(['GBR', 'IMN'])), 'ie': ('ie', land('IRL')), 'es': ('es', land(['ESP', 'AND'])), 'pt': ('pt', land('PRT')), 'ch': ('ch', land(['CHE', 'LIE'])), 'it': ('it', unary_union([land(['ITA', 'SMR', 'VAT']), julian, dod])), 'al': ('al', land('ALB')),
 'yu': ('yu', unary_union([yu, land(['BIH', 'SRB', 'MNE', 'MKD', 'KOS'])])), 'gr': ('gr', grc.difference(poly(DODECANESE))), 'hu': ('hu', land('HUN')), 'ro': ('ro', land('ROU').union(dobr)), 'bs': ('ro', bess), 'bg': ('bg', land('BGR', no=['Dobrich', 'Silistra'])), 'tr': ('tr', land('TUR')), 'is': ('is', land('ISL')),
 'su': ('su', unary_union([rus.difference(unary_union([poly(VIIPURI), poly(PETSAMO), poly(SALLA), poly(PETSERI), poly(ABRENE)])), by_e, land('MDA', LEFT).difference(bess), land('UKR', no=["L'viv", "Ivano-Frankivs'k", "Ternopil'", 'Volyn', 'Rivne', 'Transcarpathia', 'Chernivtsi']).difference(od_w), land(['GEO', 'ARM', 'AZE']), land('KAZ')])),
 'af': ('af', land(['MAR', 'DZA', 'TUN', 'LBY', 'EGY'])), 'as': ('as', land(['SYR', 'LBN', 'IRQ', 'IRN', 'CYP', 'CYN', 'ISR', 'PSX', 'JOR', 'SAU', 'KWT'])), }
LAKES = ['Lake Ladoga', 'Lake Onega', 'Lake Peipus', 'Lake Pskov', 'Lake Ilmen', 'Vänern', 'Vättern', 'Mälaren', 'Lake Balaton', 'Lac Léman', 'Lake Geneva', 'Bodensee', 'Lake Constance', 'Ozero Beloye', 'Inarijärvi', 'Lake Inari', 'IJsselmeer', 'Markermeer', 'Ladozhskoye Ozero', 'Onezhskoye Ozero']
k = gpd.read_file(f'zip://{src}/ne_10m_lakes.zip').cx[-12:50, 34:72]; k = k[k.name.astype(str).isin(LAKES) | k.name_en.astype(str).isin(LAKES)]; print('lakes', sorted(set(k.name.astype(str)))); water = unary_union([g.buffer(0) for g in k.geometry])
frame = box(*[v * 1000 for v in SHEET]); deg = gpd.GeoDataFrame({'id': list(R), 'of': [v[0] for v in R.values()]}, geometry=[v[1].buffer(0).difference(water) for v in R.values()], crs='EPSG:4326')
deg = deg.clip(box(-44, 27, 74, 80)); m = deg.to_crs(PROJ); m['geometry'] = m.geometry.buffer(0).intersection(frame); m = m[~m.geometry.is_empty]; rv = gpd.read_file(f'zip://{src}/ne_10m_rivers_lake_centerlines.zip').cx[-10:52, 36:70]; rv = rv[(rv.scalerank <= 5) & rv.featurecla.isin(['River', 'Lake Centerline'])]; rv = rv.to_crs(PROJ); rv['geometry'] = rv.geometry.intersection(frame); rv = rv[~rv.geometry.is_empty][['name', 'scalerank', 'geometry']]
tmp = f'{src}/atlas'; os.makedirs(tmp, exist_ok=True)
for n, g in (('land', m), ('rivers', rv)): g = g.set_crs(None, allow_override=True); open(f'{tmp}/{n}.json', 'w').write(g.to_json(drop_id=True))
subprocess.run([MS, f'{tmp}/land.json', 'snap', 'snap-interval=900', '-clean', 'gap-fill-area=60000000', 'sliver-control=1', '-simplify', 'weighted', 'interval=1100', 'keep-shapes', '-filter-islands', 'min-area=60000000', 'remove-empty', '-clean', '-o', f'{tmp}/topo.json', 'format=topojson', 'no-quantization', 'force'], check=True)
subprocess.run([MS, f'{tmp}/rivers.json', '-simplify', 'weighted', 'interval=2600', '-o', f'{tmp}/r.json', 'format=geojson', 'force'], check=True)

T = json.load(open(f'{tmp}/topo.json')); arcs = [np.array(x, float) / 1000 for x in T['arcs']]; use = {}; shapes = []
if 'transform' in T: raise SystemExit('quantized')
on = lambda p: min(abs(p[0] - SHEET[0]), abs(p[0] - SHEET[2]), abs(p[1] - SHEET[1]), abs(p[1] - SHEET[3])) < 0.5
pts, seen, idx, parts = [], {}, [], []
def vert(p):
    q = (round((p[0] - SHEET[0]) * 13), round((p[1] - SHEET[1]) * 13))
    if q not in seen: seen[q] = len(pts); pts.append(q)
    return seen[q]
for g in next(iter(T['objects'].values()))['geometries']:
    pr = g['properties']; polys = g['arcs'] if g['type'] == 'MultiPolygon' else [g['arcs']]; start = len(idx)
    for P in polys:
        ring = []; ends = []
        for r in P:
            l = []
            for i in r: use.setdefault(i if i >= 0 else ~i, []).append(pr['of']); q = arcs[i] if i >= 0 else arcs[~i][::-1]; l.extend(q[:-1].tolist())
            if len(l) >= 3: ring += l; ends.append(len(ring))
        if not ends: continue
        t = earcut.triangulate_float64(np.array(ring), np.array(ends, np.uint32)); ids = [vert(p) for p in ring]; idx += [ids[i] for i in t]
    parts.append([pr['id'], pr['of'], start, len(idx) - start])
lines = {'coast': [], 'border': [], 'river': []}
for i, who in use.items():
    q = arcs[i]; kind = 'coast' if len(who) == 1 else 'border' if len(set(who)) > 1 else None
    if kind == 'coast' and on(q[0]) and on(q[-1]) and len(q) <= 3: continue
    if kind: lines[kind].append(q)
for g in json.load(open(f'{tmp}/r.json')).get('features', []):
    c = g['geometry']; rank = g['properties']['scalerank']
    for l in (c['coordinates'] if c['type'] == 'MultiLineString' else [c['coordinates']]): lines['river'].append(np.array(l, float)[:, :2] / 1000)
def chop(q):  # where the sheet ends there is no coast
    L, c = [], [q[0]]
    for a0, b0 in zip(q[:-1], q[1:]):
        if on(a0) and on(b0): L.append(c); c = [b0]
        else: c.append(b0)
    L.append(c); return [np.array(x) for x in L if len(x) > 1]
coords, head = [], {'sheet': SHEET, 'parts': parts, 'verts': len(pts), 'tris': len(idx)}
for n, L in lines.items(): L = [x for q in L for x in (chop(q) if n == 'coast' else [q])]; head[n] = [len(x) for x in L]; coords += [np.round((x - np.array(SHEET[:2])) * 13) for x in L]
os.makedirs(out, exist_ok=True); assert max(max(p) for p in pts) < 65536; b = np.array(pts, '<u2').tobytes() + np.concatenate(coords).astype('<u2').tobytes() + np.array(idx, '<u2' if len(pts) < 65536 else '<u4').tobytes()
j = json.dumps(head, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4); open(f'{out}/europe.bin', 'wb').write(b'MAP1' + struct.pack('<I', len(j)) + j + b); print(len(pts), 'points', len(idx) // 3, 'triangles', {n: (len(head[n]), sum(head[n])) for n in lines}, (len(j) + len(b)) // 1024, 'KB'); print(parts)

# the lie of the land: heights seen in slanting light from the north-west, on the same sheet
from PIL import Image; from scipy.ndimage import map_coordinates, gaussian_filter
Z, X0, X1, Y0, Y1 = 6, 24, 45, 11, 27; H = np.zeros(((Y1 - Y0) * 256, (X1 - X0) * 256), np.float32)
for x in range(X0, X1):
    for y in range(Y0, Y1): c = np.asarray(Image.open(f'{src}/tiles/{Z}-{x}-{y}.png').convert('RGB'), np.float32); H[(y - Y0) * 256:(y - Y0 + 1) * 256, (x - X0) * 256:(x - X0 + 1) * 256] = c[..., 0] * 256 + c[..., 1] + c[..., 2] / 256 - 32768
W, D = 2048, round(2048 * (SHEET[3] - SHEET[1]) / (SHEET[2] - SHEET[0])); S = 2; gx, gy = np.meshgrid((np.arange(W * S) + .5) / (W * S) * (SHEET[2] - SHEET[0]) + SHEET[0], SHEET[3] - (np.arange(D * S) + .5) / (D * S) * (SHEET[3] - SHEET[1])); lon, lat = back(gx * 1000, gy * 1000)
n = 2 ** Z * 256; px = (lon + 180) / 360 * n - X0 * 256 - .5; py = (1 - np.arcsinh(np.tan(np.radians(lat))) / np.pi) / 2 * n - Y0 * 256 - .5; h = gaussian_filter(np.maximum(map_coordinates(H, [py, px], order=1, mode='nearest'), 0), 1.2)
step = (SHEET[2] - SHEET[0]) * 1000 / (W * S); dy, dx = np.gradient(h, step); k = 34; L = np.array([-.55, .55, .63]); lit = (-dx * k * L[0] + dy * k * L[1] + L[2]) / np.sqrt(1 + (k * dx) ** 2 + (k * dy) ** 2); lit = lit - L[2]; lit = np.where(lit > 0, lit * .9, lit); g = np.clip(.5 + lit * .62, 0, 1).reshape(D, S, W, S).mean((1, 3))
Image.fromarray((g * 255).astype(np.uint8)).save(f'{out}/relief.webp', quality=62, method=6); print('relief', W, D, os.path.getsize(f'{out}/relief.webp') // 1024, 'KB')
