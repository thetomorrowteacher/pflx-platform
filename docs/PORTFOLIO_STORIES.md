# Portfolio project stories

Students tell the whole story of a project as eight slides, inside any of the four portfolio looks or the classic page. Built from Ennis's Canva "Official Digital Portfolio Template" (`DAHLWX1R7Ms`) and from Ennis's list of parts.

| Part | Key in `project.story` | Where the answers can come from |
|---|---|---|
| Project title | `type, audience, purpose, logo` | typed |
| Client profile | `client` | typed, or module answers |
| Empathy map | `empathy` | typed, or module answers |
| Ideation (SparkLab) | `ideas.notes`, `ideas.sketches`, `ideas.big` | typed, or module answers |
| Development | `develop` (infographic, slideshow or pitch) | upload, link, Nexus Studio |
| Timelapse | `log.entries` (daily growth logs) | typed, pasted from Helm, or module answers |
| Improvements | `improve` (before, after, feedback, change) | upload, link, Nexus Studio |
| Final | `final` (trailer or presentation) | upload, link, Nexus Studio |

`portfolio.about` holds two more slides from the template: the character and the brand.

## Files
- `public/portfolio-looks/story.js`, `story.css`: the slides (`PFLXStory.open`).
- `public/portfolio-looks/story-editor.js`: the form (`PFLXStoryEditor.open`).
- `public/pflx-media-viewer.js`, `public/vendor/three/`: plays videos, sound, PDFs, web games and 3D models.
- `preview.html`: search for `portfolioEditStory`. `portfolioModuleAnswers` is the only place that reads `module_saves`.

Old projects are untouched: with no `story`, they look and work as before, and the new files are not loaded on their public page.

## Privacy
- `story.hide[part]` keeps a part off the public page and out of the profile viewer. Client profile, empathy map and anything brought in from modules start hidden.
- Hidden parts stay in the student's own saved portfolio, so they can be shown later.
- The module field `ownname` (a client's real name) is never read into a portfolio.
- Framed links from this site, and student web games, run without access to the login.

## Host approval
Ennis chose this on 2 January 2027: a host approves each story before it goes public.

1. The student presses PUBLISH. The page goes live at once, without any story that is new or changed. Those go to the host.
2. The host finds them in the Approvals card on Home and in Mission Control > Approvals. Approve stays off until the slides are opened. There is no bulk approve for stories.
3. Approve adds the story to the live page. Send back needs a note, which the student reads on the project.

- Until then, only the student and hosts can see the story. Other players see approved stories only.
- After an edit, the approved version stays up until the new one is approved. A part the student hides or empties goes at the next publish, without waiting.
- A link that carries its own page data never shows stories, and PREVIEW no longer puts them in the link.
- The title, description, cover and link of a project work as before and are not part of the approval.
- Hosts' own stories need no approval. Scoped hosts only see students they may approve tasks for.
- Saved in `app_data`, one row per student: `pflx_story_review_<slug>`. Any new rule on that table must let a student write their own row and hosts write all of them.

## Not proven yet
- Module answers: tested with made-up answers only. The field names come from portal PR 18, which is a draft.
- The Nexus Studio list: tested with a made-up reply. No student has saved a creation yet. The Nexus Studio window inside the form asks for its own sign-in.
- Helm has no feed PFLX can read, so growth logs are copied and pasted.

## Going live
Merge after PR 27 (the looks), then bump `PFLX_PATCH`. No database change is needed. To undo, revert the merge: saved stories stay in the student's record and are ignored.

Test: `node test_portfolio_looks.js`
