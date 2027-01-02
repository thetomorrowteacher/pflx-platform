# Project X: players make and publish their own projects

A player makes a project (a game, app, video, story or challenge), a host approves it, and it appears as a stop on a Core Pathways map, as a project in Mission Control, or both.

## How it goes

1. A player opens Project X from Home, from the Project X page in Mission Control, or from "Make your own project" on a Core Pathways map.
2. They save a draft or send it to their host. Nobody else sees it yet.
3. The host finds it on the Home approvals card, in Mission Control > Approvals, or in Mission Control > Project X. Approve unlocks once the host has opened the link.
4. Approve and publish puts it live. Send back and Take down need a note, which the player sees.
5. A player can edit a live project. The approved version stays up until the host approves the new one. A player can also ask to take it down.

XC for finishing it on the map is set by the host, 0 to 1000, and starts at 0. Finished work goes through the normal approvals, so nothing pays by itself.

## Where it is stored (`app_data`)

| Row | What | Written by |
|---|---|---|
| `pflx_projectx_<playerId>` | `{playerId, brand, cohort, items: {id: {status, sent, ok, off, askOff, note, askedAt, by, at}}}` | the player (`sent`), a host (`ok`) |
| `projectPitches` | one record per approved project, `pp-px-<id>`, `projectX: true`, status `live` or `offline`. The map reads this | hosts |
| `pflx_mc_projects` | one project per approved project, `proj-px-<id>`, status `open` or `inactive` | hosts |

`sent` is the player's latest version and `ok` is the approved copy. Only `ok` is ever published. Status is `draft`, `pending`, `returned` or `approved`.

Every save reads the newest row, changes one item and writes it back. Ids come from the project, so approving twice updates and never doubles.

## Rules to keep

- Links must be `https`. Player words are cleaned before they are saved and again on the map.
- Don't put emails, keys or real names in these rows. The public name is the player's brand name.
- On the map the record is the truth: a host can move a stop, but its words, link and XC come from the record, and a stop whose record is not live is removed.

## The Project X entry

Mission Control can also hold one project called Project X (`proj-project-x`), where players start. It is not created by the release. A host adds it with one button: Mission Control > Project X > See and add it. The wording is in `entry()` in `public/project-x/project-x.js`.

## Code and test

- `public/project-x/project-x.js`: the form, the host screens and publishing
- `preview.html`: the places that open it
- `pflx-pathway-portal/pathway.html`, `pflxProjectX`: the stops on the map
- `test_project_x.js`: the whole flow with made-up players and a pretend cloud

```
NODE_PATH=$(npm root -g) PART=pflx node test_project_x.js
NODE_PATH=$(npm root -g) PART=map PORTAL=../pflx-pathway-portal node test_project_x.js
```

## Undo

Take one project down from Mission Control > Project X. To remove the feature, revert the pull request in both repositories. The rows can stay, since nothing else reads them.
