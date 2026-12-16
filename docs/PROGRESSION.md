# Campaign progression

A new campaign runs at 24 seconds per workday. Use 2× or 4× to speed up, or select Quick play from the game menu for the original one-second day. Older saves keep the original pace until changed. Reading a dialog pauses the clock. The green bar under the controls tracks the current day.

## Playing without outside investment

1. Launch with the founder. A standard chatbot is inexpensive and opens the first pitch. Use **Pause offers** in The Valley to stay independent. Resume later without losing the outstanding terms.
2. Take a small client brief while you recruit. Hire an engineer and a researcher, or have an academic founder lead the first study. One researcher can lead one study at a time. People who split their day between clients, research and product work deliver more slowly.
3. Find a new audience. Reviews, differentiation and market share influence subscription demand. Launching another copy of a product competes for the same subscribers. A live product with customers can enter its first market after 90 days. Later markets open as the company earns sales. Check **Live products** in Projects for the remaining sales target, cost and expected subscribers.
4. Check **Cash flow** before expanding. The forecast counts current subscription receipts, salaries, rent and scheduled debt service. It excludes expected launch or client payments. The previous month's report includes the payroll and rent charged on the first of the new month. Cash is debited once. Switch on quiet reports to pause only for missed bills.
5. Select **Next office** at HQ to see your current progress toward each lease requirement. Keep enough cash for the move and next payroll, and clear any overdue bills. Investor checks do not count toward earned revenue.
6. Once on campus, the IPO route is open to founders with or without private investment. Earn $72 million in lifetime sales and contracts, then check The Valley for remaining requirements and the roadshow. An acquisition is a separate exit. New Game+ preserves a reversible checkpoint and requires a qualifying company with no debt.

## Earning the first two moves

House 404 requires 60 full days in the garage, one hire, one product line, $45,000 in lifetime sales and contracts, and at least $300 in subscription receipts on 28 of the last 30 days. You can have two slow days without losing the month. Client work can cover payroll while you research and ship a second product line. Only subscriptions count toward the 28 days.

Sunset Works requires 28 days in the house, three employees, two product lines and $325,000 in lifetime earnings. This gives the team time to settle in even when the company has earned well above $45,000 before it leaves the garage.

Existing saves keep their office and time there. Older saves combined several income sources, so a company still in the garage starts recording qualifying subscription days when it resumes. Saving and reloading preserves the rolling history from then on.

## Market expansion

Each product rolls out in order. Subscribers arrive gradually. Fast tracking costs more and shortens the rollout to a third of its usual length. Only sales and client work count toward the company targets.

| Market | Lifetime earnings required | Standard days | Fast track days |
| --- | ---: | ---: | ---: |
| Regional launch | First 90 days of product history | 90 | 30 |
| National rollout | $1.25 million | 120 | 40 |
| International launch | $7.5 million | 150 | 50 |
| Enterprise sales | $24 million | 180 | 60 |
| Global licensing | $52 million | 210 | 70 |

Existing saves keep their current office, company phase and completed markets. Research and rollouts already underway keep their original workloads. A roadshow already in progress keeps its original sales qualification. New moves, studies, market expansions and roadshows use the longer progression.

## Handling a cash shortage

Unpaid bills carry forward. A missed payment reduces morale. Half of new operating receipts and challenge rewards automatically service debt, subject to available cash. Pay any remaining balance from HQ. A single emergency bridge offers cash at an 8% fee. A loan increases the balance owed.

If income is too low, shift staff to paying contracts, cut new spending, reduce payroll or move back to a smaller office. Downsizing keeps purchased equipment and clears custom floor plans, finishes and department assignments after confirmation. Solo founders can complete a small brief with no capital. Old companies without staff or a founder can create a founder for free.

## Regression checks

- `npm test` runs the usual unit and UI tests plus two default-founder campaigns through campus.
- `npm run simulate` runs 20 paired seeds from founding through IPO and writes `output/system-review/campaigns.csv`. It also replays Baylight Labs' early two-contract strategy with and without a seed round and writes `output/system-review/baylight.json`. Run this sweep after changing balance.
- The harness uses the real daily store and game actions with isolated in-memory saves. It checks all seven moves in order, a first launch within 12 days, a campus between days 1,500 and 2,550, market rollouts from regional launch through global licensing, payroll coverage, research completion, founder story, contracts, save restoration, the AGI prerequisite, investor choice and a later IPO. These bounds detect unexpected balance changes and do not impose additional rules on players.
- Each background appears in both funding routes. Cautious companies make decisions every five days and run one project at a time. More active companies make decisions every two days and run up to two projects. Teams choose distinct products, invest in rollouts, hire progressively and answer staff requests. Funded active companies can pay for faster distribution. The two strategies are examples of attentive play.
- The scripted player reassigns available teammates in Projects if a departure leaves a project understaffed. Players still manage assignments themselves.
- The table counts elapsed days. HQ labels the opening day as Day 1. Multiply elapsed days by 24 and divide by 3,600 for hours at campaign speed. This excludes time spent in dialogs, cinematics and voluntary pauses.

## Measured campaign pace

These are median elapsed game days for the 20 paired seeds. Both routes start in the Startup Garage. Twelve pairs used the more active strategy and eight used the cautious one. Each pair started with the same founder background and random seed.

| Milestone | Bootstrapped | Four private rounds |
| --- | ---: | ---: |
| First launch | 9 | 9 |
| House 404 | 120 | 122 |
| Sunset Works | 165.5 | 163.5 |
| West Wing | 255 | 250 |
| Garden Loft | 452 | 437 |
| Skyline Floors | 687 | 669 |
| Company tower | 1,118 | 1,093 |
| Innovation Campus | 1,917 | 1,884 |
| IPO | 2,779 | 2,738 |

Median time in the garage increased from 48 to 120 days independently and from 44 to 122 days with investment. At 1× that is 48 minutes and 48 minutes 48 seconds respectively. The house lasted a median of 48 and 47 days. Campus took about 12 hours 47 minutes independently and 12 hours 34 minutes with funding.

The faster Baylight opening earned $53,675 by HQ Day 27, including two $25,000 contracts. Both companies shipped a voice product after 34 days, earned their 28th qualifying subscription day after 62 days and moved on HQ Day 63. Neither needed debt.

All 40 companies covered every monthly bill, completed six founder chapters and all 12 studies, and launched 18 products by IPO. All 280 save and reload checks passed. In every run, enterprise sales began between the tower and campus moves, and global licensing began between campus and IPO. Repeating the sweep produced identical results.

In a separate replay of 232 stress scenarios, all 35 four-hire bootstrapped teams reached Growth in year one. All 35 solo founders repeating quick demos stayed in the garage. None skipped the AGI study. Eight aggressive hiring runs missed at least one payment. All eight cleared their debts before the end of the scenario.

## Where to tune

| System | Source |
| --- | --- |
| Lease qualifications, forecasting, debt | `src/store/operations.ts` |
| Product launch, subscriptions, rollouts | `src/store/demand.ts` |
| Company phases | `src/data/milestones.ts` |
| Investor terms, exits, prestige | `src/store/investors.ts` |
| Research workloads and save restoration | `src/store/gameStore.ts` |
| Team workload and progress | `src/store/labSchedule.ts`, `src/store/projectProgress.ts` |
| Contracts and challenges | `src/data/contracts.ts`, `src/data/challenges.ts` |
| Campaign scenarios | `scripts/progression.test.js` |
