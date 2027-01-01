# Activity Guide map

`public/activity-guide/map.json` places each Activity Guide item (1 to 14) in a season project, a two-week PFLX checkpoint and one turn-in task. Mission Control > Activity Guide compares the map with the live records. The page is host-only and read only.

## Letters and numbers

- PFLX and Helm share the same two-week windows. PFLX gives each window a Greek letter (`windows` in the map). Helm gives it a number.
- The letters, dates and the project in each window are suggestions. Change them only in `map.json`.
- The five existing `cp-2027-*` records already cover these five windows, so they keep their ids and only their names change. An id's letter does not match its new name: `cp-2027-gamma` becomes Beta.
- Guide numbers 1 to 14 stay as a reference, because Google Classroom and past grades use them. Helm's window numbers must not reuse them. Continuing from 15 avoids a clash.
- The split of Guide 4 to 13 across SparkLab, Developer's Workshop and FeedForward is proposed, not settled.

## One route for each grade

1. A player submits the checkpoint's turn-in task in Mission Control.
2. A host approves it in Mission Control, or in Helm. Helm sends its decision to Mission Control, which records it.
3. Trellis reads the approved Mission Control submission and records it once (`mc:<taskId>|<standard>`).

Helm also sends live polls and markups to Trellis. Those are formative and are not checkpoint scores.

## Rules

- Each Guide item has one turn-in task. Only that task carries standards. Step ids are `CP5.1`, `CP5.2` and so on, in the order Helm lists them.
- Connect checkpoints through tasks (`roundId`). A project in several checkpoints' `projectIds` has its tasks counted in each of them, except tasks due after that checkpoint ends (`pflxPlayerCheckpointProgress`).

## What Mission Control needs at go-live

- `guideCheckpointId` on each turn-in task, such as `CP5`. This is a new field. Before writing it, check that the task form and cloud sync keep fields they do not know.
- Ten new turn-in tasks (Guide 2 and 5 to 13), five new projects, four checkpoint renames and seven task moves. The page lists each one.

## What Helm needs to provide

- Return each task's `guideCheckpointId` in `helm.mc_feed`, so a Guide checkpoint opens its own waiting submissions.
- Use `map.json` for the project and task behind each Guide checkpoint.
- Post no `checkpoint` score to Trellis for a task in the map.
- Correct two items in `guide/data.json`: the Guide 13 due date (Helm 17 December, Guide 18 December) and the Guide 14 step numbers (29 to 37, while the Guide uses 29 to 33 for 13).

## What Trellis needs to provide

- The Mission Control connection switched on (`school/setup/connect`).
- A standard, type and level for each turn-in task in its task map (`pmap`), and for no other task in the map.

## Open reporting: any user to any organization

What exists: Trellis stores a result only for a learner linked to an institution that has switched the source on. Each learner record belongs to one institution. `trellis.evidence` has no institution of its own, and `POST /v1/evidence` uses one matching link when a student has several.

What it needs:

1. A person asks to report to an organization, and an admin there accepts. Nothing is sent before both agree.
2. For a minor, a parent or guardian, or the school acting for them, agrees first. Check each organization's legal requirements before launch.
3. Each result records the organization it was shared with, so the same work can go to two organizations without either seeing the other's records.
4. Only the result goes: task, standard, level and date. No PIN, no email address, no chat and no other organization's grades.
5. Sharing can be stopped, and the organization's copy removed. Every grant and stop is logged.
