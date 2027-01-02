# X-Bot Brain

One database of PFLX words. X-Bot, the Brain tab and the flash decks all read `public/xbot-brain/brain.json`.

- Module words come from the portal course files. Change them there.
- Guide and platform words are in `terms.js`.
- `letters.js` says which letter each project word is taught in. One letter is one two-week checkpoint. Add a line there when a new word joins a project with more than one letter; the build tells you which.
- Checkpoints come from the season template, `public/activity-guide/map.json` (PR 29). Until that is merged, pass a copy with `--map`.

Build again after a module, the guide or the template changes:

    node scripts/xbot-brain/build.mjs --portal ../pflx-pathway-portal --draft origin/pe-brandbuilder,origin/gd-2d-depth
    node test_xbot_brain.js

`status: draft` shows only to hosts. Season words turn live when you change `status` in `terms.js`. Module words turn live when the module is on the portal's main branch.
`org: asbgv` marks words that only fit the ASBGV lab and classes.
