"""Offline preparation. Run in v3 with Geofabrik KR and Tilezen Skadi N36E127 in tmp/."""
import sys, json, gzip, os, math, re
from pathlib import Path
sys.path.insert(0,'tmp/geo')
import osmium, numpy as np
from shapely.geometry import Polygon, LineString, Point, box
from shapely import affinity
def xy(x,y):return round((x-127.4)*89660,1),round((36.38-y)*110975,1)
centers=[xy(*v) for v in [(127.4131045,36.4380837),(127.410377,36.438978),(127.4505005,36.3523565),(127.3556605,36.3627694),(127.420948,36.352616),(127.3375,36.3286)]]
def emit(name,obj):Path(name).write_text(json.dumps(obj,separators=(',',':'),ensure_ascii=False),encoding='utf8')
if not Path('tmp/osm-full.json').exists():
 out=[];poi=[]
 class City(osmium.SimpleHandler):
  def way(self,w):
   if not w.nodes:return
   a=w.nodes[0].location
   if not a.valid() or not(127.21<a.lon<127.59 and 36.22<a.lat<36.54):return
   t=w.tags;s=t.get('name','')
   if re.search('캠퍼스타운|다산관|장영실관|안녕센터|혁신타운|산학연혁신허브',s):poi.append((s,xy(a.lon,a.lat)))
   r=t.get('highway');b=t.get('building')
   k='b' if b else 'w' if t.get('waterway') in ('stream','river','canal') or t.get('natural')=='water' else 'g' if t.get('leisure')=='park' or t.get('landuse') in ('forest','grass') else 'a' if r in ('motorway','trunk','primary','secondary') else 'r' if r in ('tertiary','residential','service','unclassified','living_street') else ''
   if not k:return
   pts=[xy(n.lon,n.lat) for n in w.nodes if n.location.valid()]
   if len(pts)<2:return
   x,y=pts[0]
   near=min(math.hypot(x-i,y-j) for i,j in centers)
   if k=='r' and near>1400: return
   if k=='b' and '캠퍼스타운' not in s and near>1400 and not (b=='apartments' or t.get('building:levels')): return
   try:h=float(t.get('height','').split(' ')[0])
   except:
    try:h=float(t.get('building:levels'))*3.25
    except:h=0
   out.append([k,pts,h,s if k=='b' else t.get('waterway','')])
 City().apply_file('tmp/kr.osm.pbf',locations=True,idx='flex_mem')
 print('POI',poi);emit('tmp/osm.json',out)
else:out=json.loads(Path('tmp/osm.json').read_text(encoding='utf8'))
print('osm',len(out),centers)
for i,p in enumerate(centers):
 l=[]
 for k,v,h,n in out:
  if k=='b' and math.dist(v[0],p)<250 and len(v)>3:
   b=Polygon(v);l.append((round(b.distance(Point(p)),1),round(b.area),n,h,list(map(round,b.centroid.coords[0]))))
 print(i,len(l),sorted(l)[:5])
# Overview. Raster only for the relief; detailed vectors stay separate.
from PIL import Image, ImageDraw
dem=np.frombuffer(gzip.open('tmp/dj.hgt.gz').read(),dtype='>i2').reshape(3601,3601)
a=np.linspace(-24000,24000,1441)
e=dem[np.ix_(np.round((.62+a[320:-320]/110975)*3600).astype(int),np.round((.4+a/89660)*3600).astype(int))].astype(float)
dy,dx=np.gradient(e)
blend=np.clip((e-55)/160,0,1)[...,None]
shade=np.clip((dx+dy)*1.45,-32,20)[...,None]
img=Image.fromarray(np.clip([240,236,224]+blend*[-65,-34,-42]+shade,0,255).astype('uint8')).resize((3840,2136))
draw=ImageDraw.Draw(img)
groups=[[] for _ in centers]
for k,v,h,s in sorted(out,key=lambda r:'gbraw'.index(r[0])):
 if len(v)<2:continue
 pv=[(round((x+24000)*.08),round((y+13350)*.08)) for x,y in v]
 closed=v[0]==v[-1]
 if k=='w':
  if closed:draw.polygon(pv,'#88bfd0')
  else:draw.line(pv,'#88bfd0',11 if s=='river' else 2)
 elif k=='a':draw.line(pv,'#fffefd',3)
 elif k=='b' and closed:draw.polygon(pv,'#d5d3c9')
 elif k=='g' and closed and len(v)<260:draw.polygon(pv,'#bed1b6')
 for j,center in enumerate(centers):
  if math.dist(v[0],center)> (960 if k=='b' else 4500):continue
  if k=='b' and (len(v)<4 or not closed): continue
  path=LineString(v).simplify(0.65 if k=='b' else 2)
  if path.distance(Point(center))>860:continue
  if k=='g' and not closed:continue
  if k=='b' and Polygon(v).area<20: continue
  if k=='b' and '캠퍼스타운' in s:print('campus',s,Polygon(v).centroid,Polygon(v).bounds)
  coords=[round(u) for pair in path.coords for u in pair]
  groups[j].append([k if k!='w' or closed else 'l',round(min(h,125)),coords])
img.save('public/relief.webp',quality=87)
for i,g in enumerate(groups):
 emit('public/block'+str(i)+'.json',g)
 print(i,len(g))
