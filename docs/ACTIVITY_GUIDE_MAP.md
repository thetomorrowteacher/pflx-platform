# Activity Guide map

`public/activity-guide/map.json` ties each Activity Guide checkpoint (CP3 to CP14) to a Mission Control project, a season checkpoint and one turn-in task. Mission Control > Activity Guide shows the map against the live records. The page is host-only and read only.

## One route for each grade

1. A player submits the checkpoint's turn-in task in Mission Control.
2. A host approves it in Mission Control, or in Helm. Helm sends its decision to Mission Control, which records it.
3. Trellis reads the approved Mission Control submission and records it once (`mc:<taskId>|<standard>`).

Helm also sends live polls and markups to Trellis. Those are formative and are not checkpoint scores.

## Rules

- Guide checkpoint numbers never change, because past grades refer to them. Step ids are `CP5.1`, `CP5.2` and so on, in the order Helm lists them.
- Each checkpoint has one turn-in task. Only that task carries standards.
- Connect season checkpoints through tasks (`roundId`), not by adding BrandBuilder to several checkpoints' `projectIds`. `pflxPlayerCheckpointProgress` would then count BrandBuilder's tasks in every one of them, except tasks due after that checkpoint ends.

## What Mission Control needs at go-live

- `guideCheckpointId` on each turn-in task, such as `CP5`. This is a new field. Before writing it, check that the task form and cloud sync keep fields they do not know.
- The nine new CP5 to CP13 turn-in tasks, in BrandBuilder's `taskIds` and in the season checkpoint's `taskIds`.

## What Helm needs to provide

- Return each task's `guideCheckpointId` in `helm.mc_feed`, so a Guide checkpoint opens its own waiting submissions.
- Use `map.json` for the project and task behind each Guide checkpoint.
- Post no `checkpoint` score to Trellis for a task in the map.
- Correct two items in `guide/data.json`: the CP13 due date (Helm 17 December, Guide 18 December) and the CP14 step numbers (29 to 37, while the Guide uses 29 to 33 for CP13).

## What Trellis needs to provide

- The Mission Control connection switched on (`school/setup/connect`).
- A standard, type and level for each turn-in task in its task map (`pmap`), and for no other BrandBuilder task.
