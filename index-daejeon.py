"""Build a local, public-building lookup for offline resolution; derived from OSM (ODbL)."""
import sys,json,re
sys.path.insert(0,'tmp/geo')
import osmium
from shapely.geometry import Polygon
from pathlib import Path
def xy(x,y):return [round((x-127.4)*89660),round((36.38-y)*110975)]
entries=[]; points=[]; roads=[]
class Index(osmium.SimpleHandler):
 def way(self,w):
  if not w.nodes:return
  p=w.nodes[0].location
  if not p.valid() or not(127.22<p.lon<127.58 and 36.19<p.lat<36.51):return
  t=w.tags
  if not (t.get('building') or t.get('highway') or t.get('leisure')=='park'):return
  v=[xy(n.lon,n.lat) for n in w.nodes if n.location.valid()]
  if len(v)<2:return
  if not t.get('building'):
   roads.append(['g' if t.get('leisure')=='park' else 'a' if t.get('highway') in ('primary','secondary','trunk') else 'r',0,sum(v,[])]);return
  if len(v)<4 or v[0]!=v[-1]:return
  g=Polygon(v)
  if g.area<18:return
  try:h=round(float(t.get('height') or float(t.get('building:levels','0'))*3.25))
  except:h=0
  flat=[k for a in v for k in a]
  points.append(['b',h,flat])
  road=t.get('addr:street',''); num=t.get('addr:housenumber','')
  name=t.get('name','')
  if road and num or re.search('창업|센터|타운|혁신|벤처|보육|허브|스테이션|빌딩|테크노|사이언스',name):
   p=g.representative_point();entries.append([road+' '+num if road and num else '',name,round(p.x),round(p.y),flat])
Index().apply_file('tmp/kr.osm.pbf',locations=True,idx='flex_mem')
for arr,file in [(entries,'buildings'),(points+roads,'district')]:
 print(file,len(arr));Path('tmp/'+file+'.json').write_text(json.dumps(arr,ensure_ascii=False,separators=(',',':')),encoding='utf8')
print('addresses',sum(bool(e[0]) for e in entries));print([(a,b,c,d) for a,b,c,d,_ in entries if re.search('과학벨트|사이언스센터|경제진흥|스테이션|혁신타운',b)])
import gzip
with gzip.open('daejeon.gz','wt',encoding='utf8') as out:
 json.dump({'rows':[[a,x,y] for a,_,x,y,_ in entries if a],'shapes':points+roads},out,ensure_ascii=False,separators=(',',':'))
