# AI Lab Tycoon

A satirical tycoon game where you build an AI startup in Silicon Valley. Inspired by Game Dev Tycoon and the HBO series *Silicon Valley*, you'll hire engineers, ship AI products, outmaneuver competitors, and chase the dream of AGI — all while burning through venture capital.

Built with React, TypeScript, Zustand, Three.js, and Tailwind CSS. Runs entirely in the browser.

---

## The founder workspace

A charcoal-and-sage management interface surrounds a live 3D office. Hire staff, assign projects, furnish the garage, and watch the company evolve from a dubious incubator to a campus. The UI keeps the HBO *Silicon Valley* premise through mentor dialogue, startup satire, and the original story events.

See [the UI and 3D system notes](docs/UI_SYSTEM.md) for the component architecture, asset library, and validation steps.

---

## Features

### Cinematic Silicon Valley Intro
The **24-second opening** descends from Earth to San Francisco Bay and sweeps past a commuter train through a miniature Valley where rivals race to raise capital, go public and put their buildings up for lease. The rooftop title cuts to the last four seconds of the Garage 404 arrival from **Found a startup**. The game picks a landscape or portrait camera at launch. The film includes a stereo score, eight chapter stops, pause, skip, replay and reduced-motion support.

**Found a startup** takes an eight-second trip from downtown to garage 404. A pin drops onto the roof, the door rolls up and the lights come on. Enter the garage early with the skip button. Continuing a save goes straight to the office.

### Core Gameplay Loop
- **Hire your team** — Start with nothing and recruit engineers, researchers, designers, and managers
- **Ship AI products** — Build chatbots, image generators, code copilots, agent systems, and chase AGI
- **Research new tech** — Unlock a branching research tree from basic transformers to artificial general intelligence
- **Upgrade your office** — Install slot-based workstation, amenity, and infrastructure upgrades
- **Outcompete rivals** — Scout five founders in The Valley and beat each one in a single run to earn Valley Champion

### After the first launch

The next product to ship faces the current rival. Check the forecast in the project planner, then open **Projects** to read the reviews. A patch costs $1,200 and adds $40 per day. A free Q&A adds $10 per day and three reputation points. Each launch gets one response.

Open **The Valley** with **M** to scout rivals, see the standings and return to a pending meeting. Investors approach after 1, 3, 6 and 10 releases. A four-star rating on any of the latest three releases or enough reputation improves your counteroffer. You can defer a decision or pass for 14 game days.

Visit **Headquarters** to move from the garage to the studio, loft, penthouse and campus. Your furnishings travel with you. The trophy shelf records releases, rival victories and signed deals.

### Systems
| System | Details |
|--------|---------|
| **Projects** | 17 project types with varying complexity, team requirements, and revenue potential |
| **Employees** | 5 roles, 4 skill axes, morale tracking, trait system, training |
| **Research** | Branching tech tree with prerequisites and unlock chains |
| **Office** | Slot-based upgrades with layout progression and amenity bonuses |
| **The Valley** | Rival scouting, challenge records, changing market share, funding history and news |
| **Product reviews** | Three reviews per launch, followed by a paid patch or a free user Q&A |
| **Investors** | Seed through Series C, counteroffers, dilution and a founder bonus at prestige |
| **Contracts** | Client contracts with deadlines and bonus payouts |
| **Policies** | Company-wide policies that affect morale, productivity, and costs |
| **Achievements** | 40+ achievements for milestones and secret discoveries |
| **Statistics** | Revenue, morale, and reputation history with sparkline charts |
| **Events** | Random story events with character dialogue and branching choices |

### Visual Polish
- Shared buttons, badges, SVG icons, dialogs, and responsive management surfaces
- Start in the garage. Expand to House 404 with a garage workshop, a coworking suite, half a floor, a full floor, three floors, a whole tower and a campus. Preview the furnished space before signing, then watch a six-second film for each move. Select any unlocked location in Headquarters to replay its arrival.
- **Customize office** saves your flooring, accent color, planters and lighting across moves. Install equipment in the highlighted areas, move it or swap it with another compatible area. Desks fill as you hire and the trophy shelf tracks company milestones.
- **Edit floor** opens a top-down planner for the current space. Drag desks, paid equipment or pieces from the tray. Select a wall tool and draw a line. Place a meeting room with a sliding door, a lounge sofa, a whiteboard or a plant. Select an item to see its path to the entrance. Use R to rotate, arrow keys to move by 25 cm and Delete to remove placed furniture. Undo and redo are available until you apply or cancel.
- **Apply layout** saves the plan and resumes the previous simulation speed. Desk assignments stay with their studio. Layout edits are free and installed upgrades retain their effects. Empty bays remain available through the area buttons. Earlier moves change floor dimensions and start fresh plans. Skyline Floors, the tower and the campus share plans by floor number. If a larger team or a new purchase no longer fits, the saved plan stays editable while the original layout is in use.
- **Departments** opens the seating plan from Skyline Floors onward. Pick a west or east studio for each role, or leave it on Auto. Dots in the floor selector mark assigned desks. Floor finishes and equipment stay local, while lighting applies across the office.
- **Overview** shows the connected property. The tower keeps floors 7–9 from Skyline Floors. On campus, floors 1–4 become A1–A4, 5–8 become B1–B4 and 9–12 become C1–C4.
- **Visit & follow** sends an employee to another floor while the simulation runs. They'll visit a free colleague when possible, then return to their routine. Cross-building trips use the ground-floor promenade. Reduced motion skips animated travel.
- Follow employees to coffee breaks, table tennis, meetings, server checks and workouts. Select a person in Headquarters or choose **Check in** in Team to see their goals, relationships and memories.
- Give public credit, protect evenings or pair two teammates for a week. Shared work builds friendships, and running low on energy can hurt morale.
- Review requests in **Team** or open a one-on-one. Employees ask for raises, promotions after launches, and paid leave. Resolve disputes before morale and working relationships suffer.
- Employees on leave keep their desks and salaries. Projects resume automatically when they return. Repeated neglect or exhaustion can lead to a resignation warning. The clock pauses when it arrives. After you resume, you have 14 game days to make a retention offer.
- Existing employees keep their original portraits. New hires draw from [50 illustrated portraits](docs/EMPLOYEE_ART.md) with corresponding clothing and hair in the office.
- Camera orbit, zoom, reset, and daylight/evening controls
- Accessible furnishing controls, reduced-motion support, and a WebGL fallback
- Procedural Web Audio API sound effects
- Particle effects for achievements and milestones
- Animated sparkline charts for tracking stats over time
- Keyboard shortcuts for all major actions
- An interactive first-launch checklist, staff portraits, and a first-release report
- Auto-save each in-game day and on browser close (manual save still available)

---

## Quick Start

```bash
# Install dependencies
npm install

# Start dev server
npm run dev

# Run tests
npm test

# Production build
npm run build
```

Open [http://localhost:5173](http://localhost:5173) in your browser.

---

## How to Play

1. **Hire employees** — Compare three candidates in Team, then review the signing cost and monthly salary.
2. **Start a project** — Choose a product, assign staff, and compare Quick demo, Standard and Polished. A demo takes 40% less work and starts one quality point lower. Polished takes 40% more work and starts one point higher. Estimates use your current team and office.
3. **Unpause the game** — Press SPACE or click the play button to start the clock
4. **Research new tech** — Spend money on the RESEARCH tree to unlock better project types
5. **Upgrade your office** — Install workstation, amenity, and infrastructure upgrades in Headquarters
6. **Watch the market** — Track competitors, read industry news, and grow your reputation
7. **Complete contracts** — Take on client work for guaranteed income
8. **Chase AGI** — The ultimate goal. Good luck.

### Keyboard Shortcuts
| Key | Action |
|-----|--------|
| `Space` | Pause / Unpause |
| `1/2/4` | Set game speed (1, 2 or 4) |
| `P` | Projects |
| `R` | Research |
| `E` | Team |
| `T` | Training |
| `O` | Office |
| `M` | Market |

---

## Competitors

| Company | Personality | Catchphrase |
|---------|------------|-------------|
| **Cortex Systems** | Safety-focused | "We'll make AGI safe... eventually" |
| **Ethos AI** | Constitutional | "Constitutional AI experts" |
| **Nexus Intelligence** | Game-solving | "We solve games, not problems" |
| **Collective Labs** | Open source | "Open source everything... except the good stuff" |
| **OmniCorp Research** | Product spam | "We have 50 AI products, pick one" |

Competitors dynamically launch products, secure funding, suffer data breaches, and poach talent — all reported in the in-game Industry News feed.

---

## Tech Stack

| Technology | Purpose |
|-----------|---------|
| React 19 | UI framework |
| TypeScript 5.9 | Type safety |
| Zustand 5 | State management |
| Vite 7 | Build tool & dev server |
| Tailwind CSS 4 | Styling |
| Vitest | Testing |
| Web Audio API | Procedural sound effects |

### Project Structure
```
src/
  components/    # React panels, modals, overlays, cinematic intro
  intro/         # 3D cinematic set, camera edit, audio; legacy Canvas renderer
  store/         # Zustand game state, simulation helpers, persistence
  systems/       # Time system, audio engine, UI feedback bus
  data/          # Game data (projects, research, events, characters, balance)
  hooks/         # Custom React hooks (team assignment)
```

---

## Easter Eggs

The game is packed with Silicon Valley references. A few hints:
- Look for the satirical signs and growing corporate empires in the intro
- Check the dumpsters
- Read every billboard
- Some story events feature familiar characters

---

## License

MIT
