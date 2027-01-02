# PFLX season template

`public/activity-guide/map.json` is the official PFLX season template: which letter, project, module and turn-in belongs to each checkpoint of four seasons. Mission Control > Activity Guide lays it over a start date. The page is host-only. Its start button stays off until the template's `status` is `ready`.

## Two tracks, kept separate

- **ASBGV Activity Guide.** Stays as it is for the ASBGV classes, with its own numbers (1 to 14) and dates. Its data is `tttps-hub/helm/guide/data.json`.
- **PFLX template.** Has its own ids, such as `sparklab.t1`. `asbgvGuide` on a turn-in only records which ASBGV item the work came from. It must not be used to run a PFLX season.

## Letters, seasons and dates

- One letter is one checkpoint and lasts two weeks. Five letters make a ten-week season. There are four seasons: Alpha to Epsilon, Zeta to Lambda, Nu to Sigma, and Tau to Omega. Ennis set this on 2 January 2027. It replaced one letter a week, two letters a checkpoint and two seasons.
- **Year plan.** `calendar` in `map.json` says when seasons run. Ennis set two things on 2 January 2027: Season 1 starts on the first Sunday in August, and the rotation begins this January with Season 3. `breakWeeks: 3` is Claude's suggestion. Change that one number and every later date moves. Four weeks is the most that fits before the next August, and the page warns if it is longer. Seasons run Sunday to Saturday.
- This January, only Alpha starts on a Monday, because the marketing already says 25 January (Ennis, 2 January 2027): Alpha 25 January to 6 February, Beta 7 to 20 February, Gamma 21 February to 6 March, Delta 7 to 20 March, Epsilon 21 March to Saturday 3 April. The ranges are worked out from Ennis's words. `plan()` does this for any start that is not a Sunday: the first checkpoint is shorter and the rest run Sunday to Saturday.
- With a three-week break: Season 3, 25 January to 3 April 2027. Season 4, 25 April to 3 July 2027. Season 1, 1 August to 9 October 2027. Season 2, 31 October 2027 to 8 January 2028. Season 3, 30 January to 8 April 2028. Season 4, 30 April to 8 July 2028. Season 1 again from 6 August 2028.
- The seasons themselves hold no dates. Each one is offered the runs that open its letters, and a host can type another date. Cohorts running at the same time share a start date.
- **Working defaults, not approved by Ennis yet.** On 25 January everyone starts at Alpha and only Season 1's letters open (`firstRun.opens`). Replays begin with the 25 April run. From then on every run opens all four seasons, August and October included, and a host starts only those that have players. Breaks are three weeks. Each checkpoint has a 200 XC minimum and a 100 XC fine (PR 31).
- **Replays are not built.** The draft can already start several seasons on one date, one per cohort, but it does not work out which season a player belongs in.
- Checkpoint keys are `s1-c1` to `s4-c5`, and each one is a single letter. In format v2 `s1-c1` meant Alpha and Beta together. Now it is Alpha. Season and Helm numbers can be built from the keys. Helm must not show them as ASBGV item numbers.
- Projects have `letters` and turn-ins have `letter`. These replace `weeks` and `week`.
- **A project across two seasons.** Developer's Workshop 2 covers Sigma (Season 3), then Tau and Chi (Season 4). It appears in both seasons with the same `key` and `part` 1 or 2. Each season makes its own project record, so each part is approved on its own and nothing has to stay open between seasons. Part 1 ends with the Exhibit Plan, and Part 2 starts from it. Both open the same course. Identify a project by season and key, not by key alone.
- `Eta`, `Mu`, `Upsilon` and `Phi` are not used, and `Xi` comes after `Chi`, as in the plan.
- Each checkpoint has one turn-in, due on its last day, and Omega has two: 21 in all. They are proposals from the draft official guide and wait for Ennis's review. Work from ASBGV items 10 to 13 becomes short retests inside Developer's Workshop 2, Part 2, with no turn-ins of their own.

## Two cohorts at once

- A new cohort can run Season 1 while another runs a later season. It starts at Alpha, on the same day the other cohort's ten weeks begin. A start partway through another cohort's ten weeks is refused.
- A season cannot be started for PlayerPool. `pflxItemCohortsMatch` shows anything with that tag to every player.
- A cohort cannot be in two seasons at once. A player who belongs to two cohorts could be, and then sees the season listed first.
- The season banner, Season Portal, loot box, prize packs and home notices use the viewer's own season. Their own cohort's season wins over one open to every cohort. Hosts see every open season.
- The loot box uses the signed-in player's record. It used `activeSession.playerId`, which sessions did not carry, so it fell back to the first player in the list.

## When a season ends

Each checkpoint closes as `completed` the day after its own deadline, and the season the day after its last checkpoint ends. They never go back to `inactive`, because players cannot see inactive checkpoints, and someone returning in the next season may still have work to finish. Unfinished work stays active through the next checkpoint, and then the player's campaign pauses: see [PROGRESS_RULES.md](PROGRESS_RULES.md). Make the two files `ready` together, because without the progress rules a closed checkpoint's work drops off reminders at once.

## Starting a season creates copies

Each start makes a new season, five checkpoints, its projects and its tasks, all with new ids. Work named in `copyFrom`, `copyTurnInFrom` and `copySupportFrom` is copied. The original is never moved, renamed or edited, so its submissions, grades and rewards stay with it. This is also what lets the same template run again later. New ids come from the season, start date and cohort, so the same start cannot be made twice for one cohort. Each turn-in's name begins with its letter, such as `Zeta: ...`, because modules send players to "the Zeta task". Only content is copied: no submissions, completions, rewards, owners or dates.

A player's task page shows a task's description and links, but not its `subtasks`. So `build()` writes the steps into the description as a numbered list, adds their links to the task's links, and leaves `subtasks` empty.

## BrandBuilder: the template's own words

The live BrandBuilder and SparkLab records were written for one class. They send players to Google Classroom, run on fixed dates, and have steps with no link. The live records stay as they are. New seasons use the template's words instead.

- `wording` in `map.json` holds the text, steps and links for a turn-in (by template id) or a copied supporting task (by its old id). `about` on a project replaces its description. `links` holds each address once. The text follows the draft official guide.
- **Turning in.** Every turn-in says what to hand in, on its own PFLX page.
- **Phase 1 race.** The time saved with the turn-in (`submissions[].date`) decides it. The host reads it in Approvals and pays the prizes. Nothing pays them automatically. A new turn-in replaces one that came back, so its time counts. That time comes from the player's device.
- **Approval.** New projects and checkpoints set `skipCompletionApproval` to false. The live BrandBuilder project has it on.
- **Course.** `course` on a project names its Core Pathways node. `build()` puts `pathwayId` and `pathwayNodeId` on the turn-ins, which gives the player the Launch button, but only when Mission Control's copy of the map has that node. Otherwise the page lists the course under Settle first. Leave `pathway` on the project empty: Core Pathways would list its tasks on every node.
- **Moved.** Merging three ideas into one is now Iota work. Self Evaluation is now part of Final Reload in Omega, after Launch Day. The task that sent players to another board for SparkLab is not copied.

Reusing the five hidden `cp-2027-*` checkpoints instead would rename them, move their tasks, and attach their rewards (Beta Tester on Zeta, BrandBuilder and Portfolio Developer on Omega) to different work.

## Suggested instructions

Beta (the Alter Ego Brand Board) and the nine turn-ins in Digital Citizen, Pitch Stage, Creator's Showdown and Final Reload have instructions Claude wrote from the draft official guide and the matching Core Pathways courses. Each has `suggested: true` in `wording`. The Activity Guide tab shows them to hosts under "Suggested instructions". Players never see the mark. To change one, edit its `wording` entry, and take `suggested` off once Ennis approves it. After a season is created, edit the task itself in Mission Control.

## Before go-live

1. Do the live change below. Without it the same cohort has two seasons open together.
2. Point the internship program (`pgm-1786552900931`) at the new season. It points at `season-2027-vision` today. Change its end date to 3 April.
3. Update or remove **Scaffold 10-Week Program**. `pflxScaffoldProgram` deletes an inactive checkpoint that has no tasks, projects or jobs in its own lists when its name contains a retired letter. The match is on any part of the name, so `eta` also matches Beta and Zeta. Every new checkpoint must also list its tasks in `taskIds`.
4. Choose a start date in the future. Scheduled openings that are already due fire at once, and an open checkpoint past its end date applies late fines.
5. Each new record carries its template id (`templateItem`, such as `sparklab.t1`). This is a new field, so check that the task form and cloud sync keep it.
6. Set the rewards. Every new season, checkpoint, project and task starts with none.
7. Set the template's `status` to `ready`, bump `PFLX_PATCH`, and try one start on test data first.
8. Put the five course nodes on the Core Pathways map first (portal PR 20, then PR 18): `pe-brandbuilder`, `pe-sparklab`, `pe-developers-workshop`, `pe-feedforward` and `pe-developers-workshop-2`. Then open Core Pathways once in PFLX, so Mission Control sees them. Turn-ins made before that have no Launch button. A node that is still locked for a player opens but cannot be started.
9. Check that the Canva templates and AI helpers open, and can be copied, for someone outside ASB.
10. Merge x-live PR 3 at the same time as the template goes live, not before. Until then the fallback season's Gamma checkpoint would show Digital Citizen content.

### The live change for 25 January

Checked by reading only on 2 January 2027. Nothing live has changed. Nine old records open by themselves, each time a host's browser first has PFLX open after 00:00 UTC (7:00 AM in Bangkok) on the day:

| Opens | Record |
|---|---|
| 25 January | season `season-2027-vision`, checkpoint `cp-2027-alpha`, project `proj-1786963491771` (The Alter Ego) |
| 8 February | checkpoint `cp-2027-gamma`, project `proj-1787740348737` (BrandBuilder) |
| 22 February | checkpoint `cp-2027-delta`, project `proj-1787761718364` (SparkLab) |
| 8 March | checkpoint `cp-2027-zeta` |
| 22 March | checkpoint `cp-2027-omega` |

Ennis agreed on 1 January to turn off the season's and checkpoints' openings once the template is ready. The three projects and the new dates were not part of that question, so they need a yes.

- **New template.** Clear the scheduled opening on all nine. They stay hidden, so their old dates don't matter. Then start Season 1 for Global Digital Intern on 25 January, and do step 2. The season must exist before 00:00 UTC on 25 January.
- **Fallback, if the template or the release is not ready.** No release is needed. Leave the three openings on 25 January and clear the six from 8 February on. End Alpha on a Saturday: `cp-2027-alpha` ends 6 February, The Alter Ego and its six tasks are due 6 February, and the season and the program end 3 April. That is 16 records. Do the dates before 6 February and the openings before 00:00 UTC on 8 February. Players then see the old Alpha, which includes the Brand Board that the new plan puts in Beta.
- **How.** Save a copy of the records first. Edit each one in Mission Control, so it gets a real `updatedAt`. Do not write them by SQL. Clearing the season's opening in its form also drops its 11 April closing entry.
- **Then sync every host device.** Open PFLX once on each. A device that still holds the old copy can fire an opening anyway, and its newer timestamp wins the merge. Check again on the morning of 25 January.
- **Undo.** Put the saved dates and openings back. An opening whose date has passed fires at once. To hide a new season that has started, set the season, its checkpoints and its projects to Inactive; turn-ins are kept.

## One route for each grade

1. A player submits the turn-in task in Mission Control.
2. A host approves it in Mission Control, or in Helm. Helm sends its decision to Mission Control, which records it.
3. Trellis reads the approved Mission Control submission and records it once (`mc:<taskId>|<standard>`).

Helm also sends live polls and markups to Trellis. Those are formative and are not checkpoint scores. Connect checkpoints through tasks, because a project in several checkpoints' `projectIds` has its tasks counted in each of them (`pflxPlayerCheckpointProgress`).

## What X-Live needs

X-Live finds checkpoints by the Greek word in the name (`cpKeyFromName`), and the last record with that word wins. It knows ten letters with fixed content. With this template:

- Epsilon, Pi, Rho, Theta, Iota, Kappa, Lambda, Tau, Chi and Xi match nothing.
- Gamma, Delta and Zeta match, but show the older content (BrandBuilder Phase 1, SparkLab, and Prototype Workshop).
- The hidden `cp-2027-*` checkpoints use some of the same names, such as Checkpoint Alpha, so a match by name can find the wrong one.

X-Live should find the checkpoint by the viewer's cohort, season and template key, and read its content from this template. It only reads Mission Control, so no record is at risk. It had no saved checkpoint setups on 1 January 2027.

## What Helm needs to provide

- Return `templateItem` in `helm.mc_feed`, so a PFLX turn-in opens its own waiting submissions.
- Keep the ASBGV guide and the PFLX template apart, and number PFLX checkpoints by season.
- Post no checkpoint score to Trellis for a task that came from the template.

## What Trellis needs to provide

- The Mission Control connection switched on (`school/setup/connect`).
- A standard, type and level for each turn-in, kept by `templateItem`. Its task map (`pmap`) is keyed by task id, and every started season has new task ids.

## Open reporting: any user to any organization

What exists: Trellis stores a result only for a learner linked to an institution that has switched the source on. Each learner record belongs to one institution. `trellis.evidence` has no institution of its own, and `POST /v1/evidence` uses one matching link when a student has several.

What it needs:

1. A person asks to report to an organization, and an admin there accepts. Nothing is sent before both agree.
2. For a minor, a parent or guardian, or the school acting for them, agrees first. Check each organization's legal requirements before launch.
3. Each result records the organization it was shared with, so the same work can go to two organizations without either seeing the other's records.
4. Only the result goes: task, standard, level and date. No PIN, no email address, no chat and no other organization's grades.
5. Sharing can be stopped, and the organization's copy removed. Every grant and stop is logged.
