import { useEffect, useRef, useState } from 'react';
import { companyLayouts } from '../data/officeLayouts';
import { loadIntroSettings } from '../intro/settings';
import { useGameStore } from '../store/gameStore';
import { ownership } from '../store/investors';
import { playSound } from '../systems/audio';
import CharacterPortrait from './CharacterPortrait';
import './openingBell.css';

const cash = (n: number) => '$' + n.toLocaleString('en-US');

function ExchangeBell() {
  return <svg className="bell-instrument" viewBox="0 0 400 354" aria-hidden="true">
    <defs>
      <linearGradient id="ipo-brass">
        <stop stopColor="#66320f"/><stop offset=".1" stopColor="#d59946"/>
        <stop offset=".23" stopColor="#fff8ce"/><stop offset=".34" stopColor="#ebbb64"/>
        <stop offset=".51" stopColor="#ad661c"/><stop offset=".64" stopColor="#ffda83"/>
        <stop offset=".8" stopColor="#794010"/><stop offset=".93" stopColor="#c3822d"/>
        <stop offset="1" stopColor="#ffe5a0"/>
      </linearGradient>
      <linearGradient id="ipo-relief" x2="0" y2="1">
        <stop stopColor="#fff7ca"/><stop offset=".24" stopColor="#ffcf6b" stopOpacity="0"/>
        <stop offset=".63" stopColor="#431a02" stopOpacity=".34"/>
        <stop offset=".84" stopColor="#ffeda7" stopOpacity=".5"/><stop offset="1" stopColor="#44210f"/>
      </linearGradient>
      <path id="ipo-shell" d="M57 267 C134 218 81 105 153 79 Q200 58 247 79 C319 105 266 218 343 267 Q200 228 57 267Z"/>
    </defs>
    <g className="bell-swing" fill="url(#ipo-brass)" stroke="#633314" strokeWidth="1.5">
      <circle cx="200" cy="48" r="31" fill="none" stroke="url(#ipo-brass)" strokeWidth="15"/>
      <rect x="169" y="58" width="62" height="24" rx="9"/>
      <use href="#ipo-shell"/><use href="#ipo-shell" fill="url(#ipo-relief)"/>
      <path d="M123 111Q200 91 277 111 M108 213Q200 193 292 213 M104 221Q200 201 296 221" fill="none" stroke="#ffe4a0" strokeWidth="4"/>
      <path d="M122 115Q200 95 278 115 M106 218Q200 198 294 218" fill="none" opacity=".6"/>
      <path d="M200 121L208 149 236 157 208 165 200 193 192 165 164 157 192 149Z" fill="#ffe6a1" stroke="#8f511e"/>
      <path d="M46 269Q200 217 354 269V287H46Z"/>
      <ellipse cx="200" cy="285" rx="155" ry="28" fill="#3e1e0e" stroke="url(#ipo-brass)" strokeWidth="10"/>
      <path d="M61 282Q200 239 339 282Q200 253 61 282Z" fill="#a76221"/>
      <g className="bell-clapper">
        <path d="M193 274H207V300H193Z"/>
        <circle cx="200" cy="312" r="24"/>
      </g>
    </g>
  </svg>;
}

export default function OpeningBell({ onClose, replay = false }: { onClose: () => void; replay?: boolean }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const { funding, companyName, founder } = useGameStore();
  const exit = funding.exit!;
  const history = exit.history;
  const name = history?.company ?? companyName;
  const person = history?.founder ?? founder?.name;
  const deal = funding.deals.find(d=>d.round==='ipo');
  const offices = companyLayouts(name);
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const slides = [
    { image: '/images/locations/garage-1600.jpg', label: 'Day 1 · Startup Garage', title: name,
      line: history?.mission || founder?.mission || 'One desk. A borrowed garage. An idea that wouldn’t go away.' },
    { image: '/images/locations/house-1600.jpg', label: 'House 404 · Sunset Works', title: history?.first || 'Our first release',
      line: 'The first customers made room for a team.' },
    { image: '/images/locations/office-1600.jpg', label: 'West Wing · Garden Loft', title: history ? history.launches+' releases' : 'Finding a market',
      line: history ? history.wins+' rival wins by listing day.' : 'A small team took on the Valley.' },
    { image: '/images/locations/headquarters-1600.jpg', label: 'Skyline Floors · '+offices[6].name,
      title: history ? history.contracts+' contracts' : 'Room to grow',
      line: funding.deals.some(d=>d.round!=='ipo' && d.cash>0) ? 'Private backers joined the climb.' : 'Built with customer revenue, all the way to the bell.' },
    { image: '/images/locations/campus-1600.jpg', label: (history ? 'Day '+(history.campusDay+1)+' · ' : '')+'Innovation Campus',
      title: history ? history.employees+' employees' : 'Three buildings. One company.',
      line: history ? cash(history.sales)+' in lifetime sales by listing day.' : 'From the garage to the public market.' },
  ];
  const bell = slides.length;
  const finish = bell + 1;
  const [frame, setFrame] = useState(() => reduced || (!replay && !loadIntroSettings().playMoves) ? finish : 0);
  const [silent, setSilent] = useState(()=>loadIntroSettings().introMuted);
  const muted = useRef(silent);
  const slide = slides[frame];
  useEffect(()=>{
    const el=dialog.current!;
    el.showModal();
    return ()=>el.close();
  },[]);
  useEffect(()=>{
    if (frame>=finish) return;
    const timer = window.setTimeout(()=>setFrame(f=>f+1), frame === bell ? 3200 : 2650);
    const strike = frame===bell ? window.setTimeout(()=>{if(!muted.current) playSound('bell');},550) : undefined;
    return ()=>{ window.clearTimeout(timer); window.clearTimeout(strike); };
  },[bell, finish, frame]);

  return <dialog className="opening-bell" ref={dialog} aria-label="Opening bell" onCancel={onClose}>
    {frame < finish ? <div className="bell-stage">
      <div className="bell-header">
        <span>Opening bell &nbsp; / &nbsp; {String(frame+1).padStart(2,'0')} — 06</span>
        <button onClick={()=>{muted.current=!silent;setSilent(!silent);}}>{silent?'Enable bell':'Mute bell'}</button>
        <button onClick={()=>setFrame(finish)}>Skip film →</button>
      </div>
      {slide ? <div className="bell-shot" data-reverse={frame%2===1} key={frame}>
        <img src={slide.image} alt=""/>
        {slides[frame+1] && <img hidden src={slides[frame+1].image} alt=""/>}
        <div className="bell-caption"><span>{slide.label}</span><h2>{slide.title}</h2><p>{slide.line}</p></div>
      </div> : <div className="bell-floor">
        <div className="bell-rings" aria-hidden="true" />
        <ExchangeBell/>
        <span>Day {exit.day+1} · Now trading</span><h2>{name}</h2>
        <div className="bell-tape" aria-hidden="true">{Array.from({length:6},(_,i)=><span key={i}>
          {name} &nbsp; ▲ &nbsp; {cash(exit.value)} &nbsp; • &nbsp; PUBLIC &nbsp; / &nbsp;
        </span>)}</div>
      </div>}
    </div> : <section className="bell-award">
      <div className="bell-medal">
        <span>Founder achievement</span>
        {person ? <CharacterPortrait id="founder" staff name={person} portraitId={history?.portrait ?? founder?.portrait} className="bell-portrait"/> : <ExchangeBell/>}
        <h2>{person || name}</h2>
        <p>From garage to opening bell</p>
        <strong>+{exit.bonus} Legacy</strong>
      </div>
      <div className="bell-details">
        <span>Public listing &nbsp; / &nbsp; Day {(exit.day+1).toLocaleString()}</span>
        <h2>{name}</h2>
        <p>Opening valuation</p><strong>{cash(exit.value)}</strong>
        <dl>
          {deal && <><dt>Capital raised · {deal.equity}% float</dt><dd>{cash(deal.cash)}</dd></>}
          <dt>Founder stake</dt><dd>{ownership(funding.deals).toFixed(1)}%</dd>
          <dt>Your shares at listing</dt><dd>{cash(exit.founderValue)}</dd>
          {history && <><dt>Team at listing</dt><dd>{history.employees} employees</dd>
            <dt>Products shipped</dt><dd>{history.launches}</dd>
            <dt>Legacy at listing</dt><dd>{history.legacy.toLocaleString()}</dd></>}
        </dl>
        <div className="bell-actions">
          {!reduced && <button onClick={()=>setFrame(0)}>Replay film</button>}
          <button onClick={onClose}>Return to The Valley →</button>
        </div>
      </div>
    </section>}
  </dialog>;
}
