# Pausing, catching up and the X-Coin minimum

Draft. `public/activity-guide/progress-rules.json` holds the rules and every number. `progress-rules.js` applies them. Until its `status` is `ready`, no player is locked, credited or fined by them, and today's fines work as they do now.

## Ennis's rules (1 January 2027)

1. A checkpoint closes at its deadline. Unfinished tasks stay active through the next checkpoint, next to its new tasks.
2. If a task is still not turned in then, the player's campaign pauses at that letter until the letter is active again in a later season. They cannot start the next letter first.
3. A paused player is offered side quests and challenges, and can keep earning X-Coin.
4. Checkpoint work is logged daily, in the Daily Growth Log in Helm or on the Mission Control task.
5. Each checkpoint has a minimum of X-Coin to earn. Falling short brings an extra fine. The count resets after the season.
6. When the season runs again, finished letters stay completed until the player reaches the one they paused at. They turn that in and move forward.

## Suggestions, not decided

| Setting | Suggestion | In the file |
| --- | --- | --- |
| X-Coin minimum | 200 XC per checkpoint: its one turn-in and one badge, at 100 XC each | `xc.minimum` |
| Fine for falling short | 100 XC, once per checkpoint | `xc.fine` |
| Too far behind | Still unfinished when the next checkpoint closes, two weeks past the deadline | `carryCheckpoints` |
| When a paused letter opens again | The next time the same season runs | `resume` |

`resume` is the open question. One letter is one two-week checkpoint, and there are four ten-week seasons. Beta exists only in Season 1, so `same-letter` means waiting for the next Season 1, about 36 weeks if the four seasons run back to back. `next-season` lets the player finish Beta from the first day of Season 2, about 4 weeks after the pause, before its new work. Changing that one word changes the behavior, and both are tested.

## How each case is handled

- Work that is turned in counts as done, so nobody pauses or is fined while waiting for a host's review. Work that is sent back counts as not turned in.
- The last checkpoint of a season has no next one, so it gets the same two weeks after the season ends.
- A player who joins a running season late is two weeks from a pause on any letter that is already past. Starting at a season's first day avoids this.
- X-Coin counts from the first to the last day of the checkpoint, using the total earned, so spending does not lower it. A player who joined after the count began is not fined for that checkpoint. If no host opened PFLX in the first two days, nobody is. A player with work waiting for review is judged once it is reviewed.
- A paused player still has the X-Coin minimum, because side quests earn X-Coin too.
- A later run of a season has new task ids. Work is matched by its template key, shown as completed, and its project and checkpoint are not paid a second time. Developer's Workshop 2 runs across Seasons 3 and 4 and has one project in each. Those are two pieces of work, and both pay.

## Fines

Once `ready`, for every task:

- a missed-deadline fine skips a player who has turned the work in, waits until the due day is over, and waits until the extra checkpoint is over;
- one sent-back turn-in brings one fine, the smallest that matches. Today it brings two, 500 and 5,000 XC.

## Before go-live

1. Ennis confirms the numbers and `resume`.
2. Give the turn-ins rewards. They have none yet, so 200 XC could only come from badges and other work.
3. Set `status` to `ready` in both `map.json` and `progress-rules.json`.
4. Move the fine to the server, or keep one host device open. Like today's deadline fines it is charged by a host's browser, so two hosts opening PFLX in the same moment could both charge it.
5. Daily logging: Helm keeps the Daily Growth Log in its own store and PFLX cannot read it. Helm needs to send one entry per player per day: player, date, and the template key of the turn-in (such as `sparklab.t1`). Nothing checks daily logging yet.
6. Side quests are offered in the message a paused player sees on a locked task. They do not have a place of their own on the player's home page yet.
