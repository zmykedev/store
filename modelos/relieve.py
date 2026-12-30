"""Crea public/modelos/chile-*.webp: colores, alturas y distancia a la costa.
Uso, desde una carpeta temporal, que guarda las descargas: python3 relieve.py /ruta/a/public/modelos/
Necesita curl, numpy, scipy y pillow."""
import json,math,os,subprocess,sys,numpy as np
from concurrent.futures import ThreadPoolExecutor
from PIL import Image,ImageDraw
from scipy import ndimage as nd
OUT=os.path.join(sys.argv[1],'')
Z=7;N=2**Z
Y=lambda la:(1-math.log(math.tan(math.radians(la))+1/math.cos(math.radians(la)))/math.pi)/2*N
X=lambda lo:(lo+180)/360*N
x0,x1,y0,y1=int(X(-77)),int(X(-65.5)),int(Y(-16.8)),int(Y(-56.5))
os.makedirs('t',exist_ok=True)
def get(a):
  x,y=a;f=f't/{x}_{y}.png'
  if not os.path.exists(f) or os.path.getsize(f)<100: subprocess.run(['curl','-sf','--retry','3','-o',f,f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{Z}/{x}/{y}.png'])
  return a,np.asarray(Image.open(f).convert('RGB')).astype(float)
if not os.path.exists('dem.npy'):
  D=np.zeros(((y1-y0+1)*256,(x1-x0+1)*256))
  with ThreadPoolExecutor(16) as e:
    for (x,y),a in e.map(get,[(x,y) for x in range(x0,x1+1) for y in range(y0,y1+1)]):
      D[(y-y0)*256:(y-y0+1)*256,(x-x0)*256:(x-x0+1)*256]=a[...,0]*256+a[...,1]+a[...,2]/256-32768
  np.save('dem.npy',D)
D=np.load('dem.npy')
# sinusoidal en -71; km
R=6371;LO=-71
def proj(lo,la): return math.radians(lo-LO)*R*math.cos(math.radians(la)), math.radians(-la)*R
def chile():
  """Contorno desde world-atlas (Natural Earth, 1:10 millones), sin las islas lejanas ni las muy chicas."""
  import tarfile,io,urllib.request
  z=tarfile.open(fileobj=io.BytesIO(urllib.request.urlopen('https://registry.npmjs.org/world-atlas/-/world-atlas-2.0.2.tgz').read()))
  t=json.load(z.extractfile('package/countries-10m.json'));k,o=t['transform']['scale'],t['transform']['translate']
  def arc(i):
    x=y=0;p=[]
    for dx,dy in t['arcs'][i if i>=0 else ~i]: x+=dx;y+=dy;p.append((x*k[0]+o[0],y*k[1]+o[1]))
    return p if i>=0 else p[::-1]
  area=lambda r:abs(sum(a[0]*b[1]-b[0]*a[1] for a,b in zip(r,r[1:])))/2
  for g in t['objects']['countries']['geometries']:
    if g.get('id')=='152':
      rings=[[p for i in poly[0] for p in arc(i)] for poly in g['arcs']]
      return [r for r in rings if r[0][0]>-77 and area(r)>.004]
rings=chile()
P=[[proj(*p) for p in r] for r in rings]
allp=np.array([p for r in P for p in r]);
KM=2.0;pad=40
X0,Y0=allp.min(0)-pad;X1,Y1=allp.max(0)+pad
W,H=int((X1-X0)/KM),int((Y1-Y0)/KM)
S=4
im=Image.new('L',(W*S,H*S));d=ImageDraw.Draw(im)
for r in P: d.polygon([((x-X0)/KM*S,(y-Y0)/KM*S) for x,y in r],fill=255)
mask=np.asarray(im.resize((W,H),Image.BOX))/255
yy,xx=np.mgrid[0:H,0:W];ky=Y0+(yy+.5)*KM;kx=X0+(xx+.5)*KM
la=-np.degrees(ky/R);lo=LO+np.degrees(kx/(R*np.cos(np.radians(la))))
px=((lo+180)/360*N-x0)*256;py=((1-np.log(np.tan(np.radians(la))+1/np.cos(np.radians(la)))/np.pi)/2*N-y0)*256
E=nd.map_coordinates(D,[py,px],order=1);E=np.maximum(E,0)
print('MAP en chile.ts:',dict(x=X0,y=Y0,km=KM,width=W,height=H))
# color
def ramp(v,st):
  v=np.asarray(v);xs=[s[0] for s in st];return np.stack([np.interp(v,xs,[s[1][i] for s in st]) for i in range(3)],-1)
s=-la
rng=np.random.default_rng(3)
def noise(sig): 
  n=nd.gaussian_filter(rng.standard_normal((H,W)),sig);return n/n.std()
n=noise(3)*.5+noise(10)*.5+noise(1)*.25
low=ramp(s+n*.5,[(17,(214,160,104)),(23,(206,138,88)),(27,(213,163,112)),(30,(196,168,112)),(33,(166,160,92)),(36,(126,146,82)),(39,(78,122,72)),(43,(52,102,70)),(48,(58,100,76)),(52,(118,126,86)),(56,(104,112,84))])
high=ramp(s,[(17,(150,92,66)),(27,(158,104,80)),(33,(138,116,98)),(40,(104,108,92)),(47,(104,116,112)),(56,(98,106,104))])
sn=np.interp(s,[17,22,27,31,34,38,42,46,50,56],[5900,6200,5700,4300,3300,2300,1750,1250,1000,800])
t=np.clip(E/np.interp(s,[17,33,40,56],[4200,3000,1700,900])+n*.06,0,1)[...,None]
C=low*(1-t)+high*t
snow=np.clip((E-sn+n*160)/420,0,1)[...,None];C=C*(1-snow)+np.array([240,246,247])*snow
g=nd.gaussian_filter(E,.7);gy,gx=np.gradient(g,KM*1000);z=7
nx,ny,nz=-gx*z,-gy*z,np.ones_like(gx);l=np.sqrt(nx**2+ny**2+nz**2)
sh=(nx*-.62+ny*-.42+nz*.66)/l
ao=np.clip((E-nd.gaussian_filter(E,9))/900,-1,1)
C=C*(0.60+0.62*np.clip(sh,0,1)[...,None])*(1+.16*ao[...,None])
# agua interior no: borde relleno para no sangrar
m=mask>.4;i=nd.distance_transform_edt(~m,return_distances=False,return_indices=True);C=C[tuple(i)]
C=nd.zoom(C,(1.4,1.4,1),order=1)
Image.fromarray(np.clip(C,0,255).astype('uint8')).save(OUT+'chile-color.webp',quality=74,method=6)
Ef=E[tuple(i)]
data=np.stack([np.sqrt(np.clip(nd.gaussian_filter(Ef,.5)/6900,0,1))*255,mask*255,mask*0],-1)
Image.fromarray(data.round().astype('uint8')).save(OUT+'chile-alturas.webp',lossless=True,method=6,exact=True)
# distancia a la costa, amplia y chica
p=175;k=5
big=np.pad(mask>.5,p);dd=nd.distance_transform_edt(~big)*KM
sea=(np.clip(nd.gaussian_filter(dd,2)[::k,::k]/350,0,1)*255).round().astype('uint8')
Image.fromarray(sea).convert('RGB').save(OUT+'chile-costa.webp',lossless=True,method=6,exact=True)
