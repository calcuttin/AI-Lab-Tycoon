"""Prepare the geographic fields used by descent.cpp. No network access at playback.

Land and shaded relief from Natural Earth (naturalearthdata.com), public domain.
US terrain from Mapzen Terrain Tiles. United States 3DEP (formerly NED) and
global GMTED2010 and SRTM terrain data courtesy of the U.S. Geological Survey.
https://registry.opendata.aws/terrain-tiles/
"""
import gzip
import hashlib
import io
import json
from pathlib import Path
import urllib.request
import zipfile

import numpy as np
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[2]/'art'/'opening'
ROOT.mkdir(parents=True,exist_ok=True)

def dataset(name,url,sha):
    path=ROOT/name
    data=path.read_bytes() if path.is_file() else urllib.request.urlopen(url,timeout=90).read()
    if hashlib.sha256(data).hexdigest()!=sha:
        raise ValueError(f'Unexpected checksum for {name}')
    if not path.is_file(): path.write_bytes(data)
    return data

land=json.loads(dataset('ne_10m_land.geojson',
    'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_10m_land.geojson',
    '1ac90796408bc6ad6911d69448485d3c4dbf2190370080368a09976e1c9f7416'))
relief=dataset('relief.zip','https://naturalearth.s3.amazonaws.com/50m_raster/NE2_50M_SR.zip',
    '0e9838cb3acb10ce4674b74a8f79bd5aae02e4b715185d54f018afaf4d9451f4')
with zipfile.ZipFile(io.BytesIO(relief)) as z:
    img=Image.open(io.BytesIO(z.read('NE2_50M_SR/NE2_50M_SR.tif')))
    assert img.size==(10800,5400)
    np.asarray(img,dtype=np.uint8)[:,:,:3].tofile(ROOT/'topography.rgb')

def coastline(w,h,left,top,step,path):
    # Two geographic levels of detail, in pixels per degree.
    mask=Image.new('L',(w,h))
    draw=ImageDraw.Draw(mask)
    for feature in land['features']:
        g=feature['geometry']
        polys=g['coordinates'] if g['type']=='MultiPolygon' else [g['coordinates']]
        for poly in polys:
            for i,ring in enumerate(poly):
                points=[((lon-left)*step,(top-lat)*step) for lon,lat in ring]
                draw.polygon(points,fill=0 if i else 255)
    np.asarray(mask).tofile(ROOT/path)

coastline(10800,5400,-180,90,30,'land.bin')
coastline(8000,6000,-126,41,1000,'bay.bin')
tiles={
    'N37W122':'7d28cdc456aef1d1fc8143deea5806b2d89e6bcd38c994f679aaf6845913d4d1',
    'N37W123':'420e904f5d8f06edc19130b7cdee44fb04ad8b13ef518e73195ce70bb9930cad',
    'N38W122':'921e495a7bca72efb9fdfc8142e5491c6a384f3117bdafe05de241d0b492b0ee',
    'N38W123':'340ab211e71a8c3752995394c6b1b88d3c05b1a5d711839ec6603ae9b96017a4'}
heights=np.empty((7200,7200),np.int16)
for name,sha in tiles.items():
    tile=dataset(name+'.hgt.gz',f'https://s3.amazonaws.com/elevation-tiles-prod/skadi/{name[:3]}/{name}.hgt.gz',sha)
    x=(123-int(name[-3:]))*3600
    y=(38-int(name[1:3]))*3600
    heights[y:y+3600,x:x+3600]=np.frombuffer(gzip.decompress(tile),'>i2').reshape(3601,3601)[:-1,:-1]
heights.tofile(ROOT/'elevation.bin')


# US Census Bureau, 2024 TIGER/Line Primary and Secondary Roads (California).
# Decode the PolyLine parts directly, retaining separate carriageways.
import struct
roads=dataset('roads.zip','https://www2.census.gov/geo/tiger/TIGER2024/PRISECROADS/tl_2024_06_prisecroads.zip',
              '9f43eed4a60a58481482012ee0f4a7d926b9610c1da848654d5f51f239d8af1a')
with zipfile.ZipFile(io.BytesIO(roads)) as z:
    shp=z.read('tl_2024_06_prisecroads.shp')
routes=Image.new('L',(7200,7200))
pen=ImageDraw.Draw(routes)
pos=100
while pos<len(shp):
    size=struct.unpack_from('>I',shp,pos+4)[0]*2
    pos+=8
    kind,west,south,east,north,nparts,n=struct.unpack_from('<I4dII',shp,pos)
    if kind==3 and west<-121 and east>-123 and south<39 and north>37:
        offsets=struct.unpack_from(f'<{nparts}I',shp,pos+44)+(n,)
        start=pos+44+nparts*4
        for a,b in zip(offsets,offsets[1:]):
            points=[((lon+123)*3600,(39-lat)*3600) for lon,lat in
                    struct.iter_unpack('<dd',shp[start+16*a:start+16*b])]
            pen.line(points,fill=255,width=5)
    pos+=size
np.asarray(routes).tofile(ROOT/'routes.bin')
