"""Original stereo cues for the opening and --founding. Run with Python 3 and NumPy."""
import sys, wave
from pathlib import Path
import numpy as np

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT/'art'/'opening'
OUT.mkdir(parents=True,exist_ok=True)
SR=48000
founding='--founding' in sys.argv
moves=['house','small','half','medium','large','building','campus']
move=sys.argv[sys.argv.index('--move')+1] if '--move' in sys.argv else None
seconds=6 if move else 8 if founding else 18
mix=np.zeros((seconds*SR,2))
rng=np.random.default_rng(711)
pi=np.pi

def clock(seconds):
    return np.arange(round(SR*seconds))/SR
def put(at,signal,pan=0):
    start=round(at*SR)
    stop=min(len(mix),start+len(signal))
    if start<stop:
        mix[start:stop]+=signal[:stop-start,None]*np.sqrt([1-pan,1+pan])
def osc(cycles):
    return np.sin(2*pi*cycles)
def noise(t,low,high):
    band=np.fft.rfftfreq(len(t),1/SR)
    return np.fft.irfft(np.fft.rfft(rng.normal(size=len(t)))*
                        np.exp(-(band/high)**4)*(1-np.exp(-(band/low)**4)),n=len(t))
def fade(t,attack=.003,release=.02):
    return np.minimum(1,t/attack)*np.minimum(1,(t[-1]-t)/release)
def hz(n):
    return 440*2**((n-69)/12)
def bass(at,n,d=.21,vol=1):
    t=clock(d)
    phase=hz(n)*t+.051*(1-np.exp(-96*t))
    sound=np.tanh(1.5*osc(phase)+.49*osc(2*phase)+.5*np.exp(-23*t)*osc(4*phase))
    put(at,.25*vol*fade(t,.005,.04)*np.exp(-2.1*t)*sound)
def tone(at,n,d=.26,pan=0,vol=.077,bell=False):
    t=clock(d)
    phase=hz(n)*(t+.00014*osc(t*4.7))
    env=fade(t,.004,.048)*np.exp(-t*(5.7 if bell else 4.7))
    wave=osc(phase+.128*osc(phase*(2.005 if bell else 1))*np.exp(-14*t))
    wave+=.49*osc(phase*1.006)+.32*osc(phase*2.003)*np.exp(-6*t)
    put(at,vol*env*wave,pan)
    put(at+.1875,vol*.14*env*wave,-pan)
def kick(at,v):
    t=clock(.33)
    put(at,v*.52*fade(t,.0009)*np.exp(-13*t)*np.tanh(1.6*osc(52*t+2.85*(1-np.exp(-49*t)))))
def snap(at,v):
    t=clock(.29)
    body=osc(175*t+.82*(1-np.exp(-65*t)))
    s=.22*body*np.exp(-34*t)+.38*noise(t,800,9000)*np.exp(-23*t)
    for dt in [0,.009,.021]:
        s+=.2*noise(t,1300,4100)*np.exp(-119*np.maximum(0,t-dt))*(t>=dt)
    put(at,v*s*fade(t,.0008),.11)
def hat(at,d,v):
    t=clock(d)
    put(at,v*.11*noise(t,6150,15500)*fade(t,.0008,.008)*np.exp(-5*t/d),-.29)
def rush(at,d,v,pan):
    t=clock(d)
    wind=noise(t,180,2400)
    put(at,v*wind*np.sin(pi*t/d)**3,pan)
    put(at+.037,v*.56*wind*np.sin(pi*t/d)**3,-pan)

def garage_door(offset):
    t=clock(1.55)
    put(offset+4.94,fade(t,.14,.13)*(.038*osc(91*t+.1*osc(17*t))+.062*noise(t,85,480)))
    for at in [4.96,5.08,5.26,5.41,5.56,5.7,5.85,6.01,6.19,6.38]:
        t=clock(.114)
        put(offset+at,fade(t,.002)*np.exp(-32*t)*(.18*noise(t,380,4100)+.08*osc(t*311)),.22)

if move:
    # One ascending theme, seven orchestrations, with a musical accent for
    # each bank of lights and the brass nameplate settling into its mounts.
    level=moves.index(move)
    root=[38,41,43,45,38,41,43][level]
    melody=[12,19,21,24,28,31,33,36]
    for beat in range(12):
        at=beat*.5
        if beat<8:
            bass(at,root+[0,0,7,12,5,5,7,7][beat],.33,.84)
            if beat%2==0:kick(at,.82)
            else:snap(at,.7)
            for j in range(2+level//3):hat(at+j*.125,.09,.66 if j==0 else .39)
        if beat in (0,2,4,6):
            for j,n in enumerate([12,16,19,26]):
                tone(at+.25+.014*j,root+n,.34,-.38+j*.21,.056)
        if beat<7:
            tone(at,root+melody[(beat+level)%7],.48,.18,.095,True)
    rush(.18,1.66,.16,-.61)
    for i in range(5+level):
        tone(1.35+i*.132,root+melody[i%8]+12,.22,-.55+i*.11,.057,True)
    rush(2.8,.8,.22,.48)
    for at,step in [(3.5,7),(4,12)]:
        kick(at,.94)
        bass(at,root+step-12,.89)
        for i,interval in enumerate([0,7,12,16,19,26]):
            tone(at+i*.016,root+step+interval,.98,(i-2)*.15,.082,True)
    for i,n in enumerate([19,24,28,33,36]):
        tone(4.26+i*.151,root+n,.92,-.48+i*.2,.079,True)
        if level>=4:tone(4.26+i*.151,root+n+12,.65,.31,.03,True)
elif founding:
    # A lighter reprise. Leave space for the door rollers and the soft start
    # of the fluorescent bench light as we cross into the garage.
    for bar,(root,chord) in enumerate([(38,[53,60,64,69]),(34,[53,57,60,65]),(36,[55,58,62,67])]):
        for step in [0,3,6,8,11,14]:
            at=bar*2+step*.125
            if at>=4.9:break
            kick(at,.76 if step%2==0 else .33)
            bass(at,root+(12 if step in [3,11] else 0),.28 if step==0 else .175,.86)
        for step in range(16):
            at=bar*2+step*.125
            if at>=4.9:break
            if step in [4,12]:snap(at,.72)
            if step in [2,5,10,15]:
                for j,n in enumerate(chord):tone(at+.012*j,n,.27,-.45+j*.24,.04)
            hat(at,.1,.63 if step%2==0 else .25)
    rush(.65,1.87,.21,.66)
    rush(2.06,1.03,.14,-.57)
    for at,n in [(.01,74),(.375,69),(.75,72),(1.125,76),(1.5,74),(2.25,65),(2.625,69),
                 (3.04,81),(3.14,89),(3.75,77),(4,76),(4.375,72)]:
        tone(at,n,.54,.16,.105,True)
    garage_door(0)
    for at,n in [(5.72,69),(5.93,74),(6.25,76),(6.5,81),(6.875,86)]:
        tone(at,n,.95,-.13,.111,True)
    kick(6.5,.81)
    bass(6.5,38,.92)
    for j,n in enumerate([50,57,65,69,76]):tone(6.5+j*.032,n,1.33,-.34+j*.15,.067)
else:
    # Syncopated electric bass, brushed hats and offbeat chord jabs at 120 BPM.
    progression=[
        (38,[53,60,64,69]), (38,[53,60,64,69]), (34,[53,57,60,65]),
        (36,[55,58,62,67]), (33,[52,55,60,64]), (34,[53,57,60,65]),
        (36,[55,58,62,67])]
    for bar,(root,chord) in enumerate(progression):
        start=bar*2
        def play(at):return not (8.35<=at<9.12 or 10.35<=at<10.7 or at>=13.68)
        for step in [0,3,6,7,9,12,14]:
            at=start+step*.125
            if play(at):
                bass(at,root+{3:12,7:7,9:12,14:10}.get(step,0),.32 if step in [0,9] else .155)
        for step in [0,3,6,8,11,14]:
            at=start+step*.125
            if play(at):kick(at,1 if step%2==0 else .52)
        for step in [4,12]:
            at=start+step*.125
            if play(at):snap(at,1)
        for step in range(16):
            at=start+.125*step+.012*(step%2)
            if play(at):hat(at,.18 if step in [6,14] else .064,.88 if step%2==0 else .42)
        for step in [2,5,10,15]:
            at=start+step*.125
            if play(at):
                for j,n in enumerate(chord):
                    tone(at+.009*j,n,.28 if step!=5 else .15,-.45+j*.24,.042)

    # A short call answered by the passing train, then a rising coin arpeggio.
    for at,n in [(.01,74),(.375,69),(.75,72),(1.125,76),(1.5,74),
                 (2.25,69),(2.75,72),(3,74),(3.375,81),(3.75,77),(4.25,76),(4.625,72),
                 (6.75,79),(7,76),(7.25,74),(7.625,72),(8,73),
                 (9.25,64),(9.5,69),(9.875,72),(10.125,74),
                 (12,79),(12.25,81),(12.75,84),(13,81),(13.375,79)]:
        tone(at,n,.385,.21,.107,True)
    rush(1.25,1.8,.20,-.65)
    for j,n in enumerate([74,77,81,84,86,89]):
        tone(5.4+j*.145,n,.45,-.3+j*.12,.116,True)
        tone(5.4+j*.145,n+12,.28,.43,.036,True)
    # Sign flip, two title impacts and a dry electrical relay as we cut to reality.
    rush(8.3,.65,.33,.45)
    t=clock(.42)
    put(8.77,.18*osc(226*t+4*(1-np.exp(-28*t)))*np.exp(-12*t)*fade(t))
    for at,n in [(10.75,41),(11.28,43),(14,38)]:
        kick(at,.96)
        bass(at,n,.69)
        for i,interval in enumerate([12,19,24,27,31,38]):
            tone(at+i*.006,n+interval,1.3,(i-2)*.14,.072,True)
    rush(9.8,1.19,.16,-.35)
    rush(13.21,.83,.28,.25)
    t=clock(3.99)
    put(14,.03*noise(t,240,1400)*fade(t,.24,.65)+.006*osc(120*t)*fade(t,.5,.8))
    for at,n in [(14.38,69),(14.75,72),(15.125,76),(15.5,74),(16.6,81),(16.775,86)]:
        tone(at,n,1,.05,.081,True)
    for at in [15.71,15.81,15.92]:
        t=clock(.055)
        put(at,noise(t,850,3900)*.21*fade(t,.001,.023)*np.exp(-66*t),.3)

if not move and not founding:
    # Twelve beats from orbit. The existing downbeat lands as the cloud parts.
    seconds+=6
    mix=np.pad(mix,((6*SR,0),(0,0)))
    t=clock(6.16)
    for j,n in enumerate([38,45,50,53,60,64,69]):
        drift=.019*osc(t*.27+j)
        phase=hz(n)*t+drift
        pad=(osc(phase)+.61*osc(phase*1.003))*(.04 if j<3 else .023)
        put(0,fade(t,.34+j*.31,.84)*pad,(-1)**j*.54)
    for at,n in [(0.16,69),(.91,76),(1.66,81),(2.16,77),(2.66,76),(3.27,86),
                 (3.77,81),(4.23,86),(4.64,89),(5.02,93)]:
        tone(at,n,.82,.3*osc(at),.078,True)
    for at,n in [(2,38),(3,38),(4,34),(4.75,36),(5.5,33)]:
        bass(at,n,.4,.62)
    rush(.6,2.8,.137,-.55)
    rush(4.72,1.83,.29,.6)
    t=clock(1.68)
    put(4.51,.1*fade(t,1.42,.21)*(osc(t*37+t*t*19)+noise(t,72,750)))
    # The arrival starts four seconds into the founding film at 20s here.
    garage_door(20-4)
dry=mix.copy()
for lag in [.049,.073,.157,.242,.356]:
    frames=round(SR*lag)
    mix[frames:]+=dry[:-frames,::-1]*.073*np.exp(-lag*3)
mix=np.tanh(mix*1.38)*.93
mix*=fade(clock(seconds),.008,.4)[:,None]
with wave.open(str(OUT/(move+'.wav' if move else 'founding.wav' if founding else 'land-rush.wav')),'wb') as stream:
    stream.setparams((2,2,SR,0,'NONE','NONE'))
    stream.writeframes((32767*mix).astype('<i2').tobytes())
print('peak',abs(mix).max(),'RMS',np.sqrt(np.mean(mix**2)))
