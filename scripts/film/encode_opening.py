"""Assemble the city, garage and stereo cue into the browser master."""
import bpy, struct, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
ART = ROOT/'art'/'opening'
OUT = ROOT/'public'/'intro'
portrait='--portrait' in sys.argv
reel='--reel' in sys.argv
moves=['house','small','half','medium','large','building','campus']
master='--master' in sys.argv
founding='--founding' in sys.argv
stem=('founding' if founding else 'opening')+('-portrait' if portrait else '')
folder=stem if founding else ('portrait' if portrait else 'frames')
cue='founding' if founding else 'land-rush'
move=sys.argv[sys.argv.index('--move')+1] if '--move' in sys.argv else None
if move:
    assert move in moves
    stem=folder=cue=move
    OUT=OUT/'moves'
    OUT.mkdir(exist_ok=True)
scene = bpy.context.scene
strips = scene.sequence_editor_create().strips
city=[ART/folder/f'city-{i:04}.png' for i in range(1,145 if move else 193 if founding else 337)]
scene.render.fps=24
scene.render.resolution_x=720 if portrait else 1920
scene.render.resolution_y=1280 if portrait else 1080
scene.render.resolution_percentage=100
scene.render.use_sequencer=True
scene.view_settings.view_transform='Standard'
scene.view_settings.look='None'
scene.frame_start=1
scene.frame_end=144 if move else 192 if founding else 576
clips=[('City',city,1)]
if not founding and not move and not reel:
    descent=[ART/folder/f'zoom-{i:04}.png' for i in range(1,157)]
    clips=[('Earth to the Bay',descent[:144],1),('City',city,145),
           ('Cloud bank',descent[144:],145)]
    # Share the last four seconds of Found a startup, including its portrait camera.
    arrival=OUT/('founding-portrait.mp4' if portrait else 'founding.mp4')
    garage=strips.new_movie('Garage 404',str(arrival),channel=1,frame_start=385)
    assert garage.frame_duration==192 and abs(garage.fps-24)<.01
    garage.frame_offset_start=96
    assert garage.frame_final_start==481 and garage.frame_final_end==577
if reel:
    assert not portrait and not move and not founding
    stem=cue='office-journey'
    clips=[(tier,[ART/tier/f'city-{i:04}.png' for i in range(1,145)],1+144*k)
           for k,tier in enumerate(moves)]
    scene.frame_end=144*len(moves)
for name,frames,start in clips:
    for path in frames:
        if not path.is_file():raise FileNotFoundError(path)
    overlay=name=='Cloud bank'
    strip=strips.new_image(name,str(frames[0]),channel=3 if overlay else 1,frame_start=start)
    if overlay:
        strip.blend_type='ALPHA_OVER'
        strip.alpha_mode='STRAIGHT'
    for path in frames[1:]:strip.elements.append(path.name)
    assert strip.frame_final_duration==len(frames)
if reel:
    for name,_,start in clips:
        strips.new_sound(name,str(ART/(name+'.wav')),channel=2,frame_start=start).frame_final_duration=144
else:
    strips.new_sound('Original score',str(ART/(cue+'.wav')),channel=2,frame_start=1)
# Use a lightweight, frame-matched poster while the first video segment buffers.
scene.render.image_settings.file_format='JPEG'
scene.render.image_settings.quality=90
posters=[(1,stem)]
if not move and not founding and not reel:
    posters.append((576,'day-one-portrait' if portrait else 'day-one'))
for frame,poster in ([] if reel else posters):
    scene.frame_set(frame)
    scene.render.filepath=str(OUT/(poster+'.jpg'))
    bpy.ops.render.render(write_still=True)

scene.render.image_settings.file_format='FFMPEG'
codec=scene.render.ffmpeg
codec.format='MPEG4'
codec.codec='H264'
codec.constant_rate_factor='HIGH' if master else 'MEDIUM'
codec.ffmpeg_preset='GOOD'
codec.gopsize=48
codec.audio_codec='AAC'
codec.audio_bitrate=192
codec.audio_mixrate=48000
codec.audio_channels='STEREO'
raw=ART/(stem+'-encoded.mp4')
scene.render.filepath=str(raw)
bpy.ops.render.render(animation=True)

# Put the index before the media so a browser can play on a single request.
def boxes(data,offset=0):
    while offset<len(data):
        length,kind=struct.unpack_from('>I4s',data,offset)
        assert 8<=length<=len(data)-offset
        yield kind,offset,length
        offset+=length

def relocate(data,delta):
    result=bytearray(data)
    for kind,offset,size in boxes(result,8):
        if kind in (b'trak',b'mdia',b'minf',b'stbl'):
            result[offset:offset+size]=relocate(result[offset:offset+size],delta)
        elif kind in (b'stco',b'co64'):
            fmt='>I' if kind==b'stco' else '>Q'
            count=struct.unpack_from('>I',result,offset+12)[0]
            for i in range(count):
                pos=offset+16+i*struct.calcsize(fmt)
                value=struct.unpack_from(fmt,result,pos)[0]
                struct.pack_into(fmt,result,pos,value+delta)
    return result

data=raw.read_bytes()
table={kind:(pos,n) for kind,pos,n in boxes(data)}
idx,length=table[b'moov']
media=table[b'mdat'][0]
if idx>media:
    moov=relocate(data[idx:idx+length],length)
    data=data[:media]+moov+data[media:idx]+data[idx+length:]
assert b'avc1' in data and b'mp4a' in data
path=ART/(cue+('-portrait' if portrait else '-1080p')+'.mp4') if master or reel else OUT/(stem+'.mp4')
path.write_bytes(data)
print('Wrote',path,len(data),'bytes')
