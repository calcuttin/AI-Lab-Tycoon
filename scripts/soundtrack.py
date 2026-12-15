"""Render the original Valley Radio score. Requires NumPy and afconvert (macOS).
Run python3 scripts/soundtrack.py [track-slug]. No samples or network access.
"""
import subprocess
import sys
import tempfile
import wave
from pathlib import Path
import numpy as np

SR = 44100
OUT = Path(__file__).resolve().parents[1] / "public" / "music"

# Eight bars per phrase. Each chord has a separate bass note and four
# upper voices. The bridge uses a second set of changes under the same hook.
SONGS = [
    ("borrowed-desks", 94, .133,
     [(31,54,57,59,62), (33,52,55,59,61), (30,52,57,61,66), (35,54,57,61,62),
      (28,52,55,59,62), (33,55,59,62,64), (38,54,57,61,64), (36,52,55,59,62)],
     [0,1,2,3,4,1,6,6, 3,3,0,0,7,4,1,1],
     [[(2,71,2),(5,74,2),(9,78,4),(14,76,2)], [(1,73,4),(7,71,2),(11,69,3)],
      [(0,66,4),(6,69,2),(10,73,3)], [(2,71,6),(12,66,2),(15,69,1)],
      [(1,67,3),(5,71,4),(11,74,2)], [(0,76,5),(9,73,2),(12,69,3)],
      [(2,66,6),(10,64,2),(13,62,5)], []]),
    ("cold-brew", 106, .08,
     [(31,53,57,58,62), (36,52,55,58,62), (29,52,55,57,60), (38,53,57,60,64),
      (34,53,57,60,62), (33,52,55,60,64), (26,54,57,60,63), (39,55,58,62,65)],
     [0,1,2,3,0,1,5,6, 7,7,4,4,5,3,0,1],
     [[(0,70,2),(3,74,3),(8,77,2),(11,74,2),(14,72,1)], [(2,76,3),(8,74,2),(11,70,2)],
      [(2,69,2),(5,72,3),(10,76,2),(13,79,4)], [(4,77,3),(11,72,2),(14,69,2)],
      [(0,67,4),(6,70,2),(9,74,3)], [(0,76,3),(4,74,1),(7,72,2),(10,70,2),(14,67,1)],
      [(0,69,6),(10,72,3)], [(1,69,2),(6,66,4),(14,69,2)]]),
    ("glass-elevators", 116, .02,
     [(28,52,55,59,66), (36,52,55,59,62), (31,50,55,59,62), (38,54,57,62,64),
      (33,52,55,60,64), (35,54,57,59,62), (26,50,57,60,64), (24,52,55,59,64)],
     [0,1,2,3,0,1,4,3, 7,3,0,5,4,1,6,3],
     [[(0,76,5),(6,71,2),(10,78,4)], [(0,79,7),(10,74,4)],
      [(0,71,4),(6,74,3),(12,79,5)], [(4,78,4),(10,76,3),(14,74,2)],
      [(0,71,8),(10,67,4)], [(0,64,5),(8,67,3),(12,71,4)],
      [(2,72,4),(8,76,4),(14,79,2)], [(2,78,5),(8,74,7)]]),
    ("last-train-home", 78, .17,
     [(29,52,55,57,60), (28,50,55,59,62), (33,52,55,59,60), (31,53,57,60,62),
      (38,53,57,60,64), (31,53,57,59,62), (36,52,55,59,62), (34,53,57,60,62)],
     [0,0,1,2,4,5,6,6, 2,2,7,7,0,1,4,3],
     [[(3,69,5),(11,72,4)], [(2,76,8)], [(0,74,5),(9,71,4),(14,67,2)],
      [(2,64,8)], [(3,65,5),(10,69,4)], [(1,71,5),(8,74,2),(12,69,2)],
      [(0,67,5),(7,64,5),(14,62,2)], [(0,60,10)]]),
]


def osc(phase):
    return np.sin(2*np.pi*phase)


def clock(seconds):
    return np.arange(round(seconds*SR))/SR


def tone(note, duration, instrument):
    t = clock(duration)
    p = 440*2**((note-69)/12)*t
    attack, release = .006, min(.08, duration*.32)
    if instrument == "keys":
        # Soft electric piano. The tine's higher partials decay first.
        sound = osc(p + .12*osc(2.002*p)*np.exp(-7*t)) + .22*osc(2*p)*np.exp(-3*t)
        sound *= np.exp(-1.65*t)*(.92+.08*osc(4.1*t))
    elif instrument == "bass":
        phase = p+.045*(1-np.exp(-75*t))
        sound = np.tanh(1.25*osc(phase)+.41*osc(2*phase)+.45*osc(3*phase)*np.exp(-8*t))
        sound *= np.exp(-1.35*t)
    elif instrument == "pad":
        attack, release = .36, .59
        sound = .4*osc(p*1.002)+.4*osc(p*.998)+.16*osc(p*2.003)+.12*osc(p*3)
        sound *= 1+.16*osc(.52*t+note/10)
    elif instrument == "pluck":
        sound = (osc(p)+.46*osc(2.001*p)+.22*osc(3.01*p)+.14*osc(4*p))*np.exp(-9*t)
    elif instrument == "bell":
        sound = osc(p+.13*osc(3.006*p)*np.exp(-5*t))*np.exp(-2.4*t)
    else:
        attack = .034
        phase = p+.022*osc(4.6*t)*(1-np.exp(-4*t))
        sound = (.58*osc(phase)+.48*osc(phase*1.004)+.17*osc(2*phase))*np.exp(-1.5*t)
    return sound*np.minimum(1,t/attack)*np.minimum(1,(t[-1]-t)/release)


def render(index):
    slug, bpm, swing, changes, progression, hook = SONGS[index]
    rng = np.random.default_rng(7923+index)
    step = 15/bpm
    length = 48*16*step+2.4
    mix = np.zeros((round(length*SR),2), dtype=np.float32)
    space = np.zeros_like(mix)
    cache = {}

    def put(at, signal, volume, pan=0, wet=False):
        start = round(max(at,0)*SR)
        frames = min(len(signal),len(mix)-start)
        if frames > 0:
            bus = space if wet else mix
            bus[start:start+frames] += signal[:frames,None]*volume*np.sqrt([1-pan,1+pan])

    def play(at, n, beats, instrument, volume, pan=0):
        key = (n,beats,instrument)
        if key not in cache:
            cache[key] = tone(n,beats*step,instrument).astype(np.float32)
        sound = cache[key]
        put(at,sound,volume,pan,instrument!="bass")
        if instrument in ("lead","bell","pluck"):
            put(at+3*step,sound,volume*.21,-.56,True)
            put(at+6*step,sound,volume*.092,.56,True)

    def noise(t, lo, hi):
        f = np.fft.rfftfreq(len(t),1/SR)
        return np.fft.irfft(np.fft.rfft(rng.normal(size=len(t))) *
                            np.exp(-(f/hi)**4)*(1-np.exp(-(f/lo)**4)),n=len(t))

    t = clock(.44)
    kick = np.tanh(1.45*osc(51*t+2.61*(1-np.exp(-52*t))))*np.exp(-11*t)*np.minimum(t*1700,1)
    snare = (.32*osc(183*t+.52*(1-np.exp(-150*t)))*np.exp(-29*t)
             +.54*noise(t,1100,7300)*np.exp(-19*t))
    for offset in [.003,.012,.024]:
        snare += .22*noise(t,750,3100)*np.exp(-100*np.maximum(0,t-offset))*(t>offset)
    rim = (.45*osc(465*t)+.22*osc(813*t)+noise(t,700,4300))*np.exp(-49*t)
    hats = [noise(t,6400,15100)*np.exp(-decay*t) for decay in (78,52,21)]
    # Intro, first statement, instrumental answer, bridge, reprise and coda.
    for bar in range(48):
        section, j = divmod(bar,8)
        chord = progression[j+(8 if section==3 else 0)]
        root,*keys = changes[chord]
        next_root = changes[progression[(j+1)%8+(8 if section==3 else 0)]][0]
        energy = [.53 if j<4 else .79,1,.87,.72,1,.67 if j<4 else .32][section]
        last = bar==47
        if last:
            root,*keys=changes[[6,2,0,6][index]]

        def at(s):
            return (bar*16+s+(s%2)*swing)*step+.024

        # A little strum across the voicing, with the upbeats played lighter.
        attacks = [[0,7,12],[0,3,7,10,14],[0,6,10],[0,10]][index]
        if section in (0,3,5) or last:
            attacks = [0] if last or j%2==0 else [0,10]
        for s in attacks:
            for k,n in enumerate(keys):
                duration = 21 if last else 10 if len(attacks)<3 else 4
                play(at(s)+k*.011,n,duration,"keys",(.076 if s==0 else .045)*rng.uniform(.84,1.06),-.49+k*.27)
        if section in (0,3,4) or index in (2,3) or last:
            for k,n in enumerate(keys):
                play(at(0),n,21,"pad",.042 if index==2 else .032,(-1)**k*.69)

        if bar>=2 or index==2:
            bass = [[(0,6,0),(7,2,12),(10,4,7)],[(0,3,0),(3,2,12),(6,3,0),(10,2,7),(13,2,12)],
                    [(0,3,0),(4,3,0),(8,3,12),(12,3,7)],[(0,8,0),(10,4,7)]][index]
            if energy<.8 or last:
                bass=[(0,13,0)]
            for s,d,pitch in bass:
                play(at(s),root+pitch,d,"bass",.211 if not pitch else .142)
            if energy>.8 and j%2:
                play(at(15),next_root-1,1,"bass",.104)

        if section in (1,4) or (section==0 and j<4) or (section==5 and j<4):
            voice = ["bell","pluck","lead","bell"][index]
            for s,n,d in hook[j]:
                play(at(s)+.013,n,d+1,voice,.102 if index!=1 else .136,.19)
                if section==4 and j%2==0:
                    play(at(s),n-12,d+1,"lead",.041,-.24)
        elif section in (2,3) or (section==0 and j>=4):
            pattern = [[2,6,9,14],[2,4,8,11,15],[0,2,4,6,8,10,12,14],[1,7,11]][index]
            for i,s in enumerate(pattern):
                n=keys[[0,2,1,3,2,0,3,1][(i+j)%8]]+12
                play(at(s),n,4,"pluck" if index!=3 else "bell",.069 if i%2 else .049,(-1)**i*.43)

        if last or bar<2 or (index==3 and section in (0,5)):
            continue
        kicks = [[0,6,10],[0,3,8,10],[0,4,8,12],[0,10]][index]
        if j%2 and index<2:
            kicks = [0,7,10,14] if not index else [0,6,8,11]
        for s in kicks if energy>.75 else [0,8]:
            put(at(s),kick,.39*energy*(1 if s%4==0 else .76))
        for s in (4,12):
            put(at(s)+.013,rim if index==3 or energy<.8 else snare,.32*energy,.09)
            if j%4==3 and energy>.8:
                put(at(s+2),rim,.086,-.32)
        for s in range(0,16,2):
            off=s%4==2
            put(at(s)+rng.uniform(-.006,.006),hats[2 if s==14 and j%2 else int(off)],
                (.092 if off else .043)*energy*rng.uniform(.78,1.1),-.29)
        if j==7 and section!=5:
            t=clock(step*8)
            put(at(8),noise(t,1900,8700)*np.sin(np.pi*t/t[-1])**2,.044,.45,True)

    # Damped stereo reflections with cross-feed, followed by soft saturation.
    for delay, gain in [(.047,.105),(.071,.112),(.119,.088),(.163,.084),(.211,.075),(.317,.061),(.501,.038)]:
        offset=round(delay*SR)
        mix[offset:] += gain*space[:-offset,::-1]
    mix+=space
    mix=np.tanh(mix*1.46)
    mix/=np.max(np.abs(mix))*1.11
    mix[:SR] *= np.linspace(0,1,SR)[:,None]
    mix[-SR*3:] *= np.linspace(1,0,SR*3)[:,None]
    with tempfile.TemporaryDirectory() as temp:
        path=Path(temp)/"mix.wav"
        with wave.open(str(path),"wb") as output:
            output.setparams((2,2,SR,0,"NONE",""))
            output.writeframes((mix*32767).astype("<i2").tobytes())
        subprocess.run(["afconvert","-f","m4af","-d","aac","-b","128000",str(path),str(OUT/(slug+".m4a"))],check=True)
    print(slug,round(length,1),"seconds, RMS",round(20*np.log10(np.sqrt(np.mean(mix**2))),2),"dB",flush=True)


if __name__=="__main__":
    OUT.mkdir(exist_ok=True)
    for idx, song in enumerate(SONGS):
        if len(sys.argv)==1 or song[0] in sys.argv[1:]:
            render(idx)
