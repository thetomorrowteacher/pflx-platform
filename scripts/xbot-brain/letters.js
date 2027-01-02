// Which letter (checkpoint) a project word is taught in. The first letter is where it is taught first; more letters use it again.
// Words of a project with one letter, and words with `letter` in terms.js, need no line here. The build stops if a word has no letter.
const all = {};
const put = (letters, scope, ids) => { for (const id of ids.trim().split(/\s+/)) all[`${scope}.${id}`] = letters.split(' '); };

/* The Alter Ego */
put('Alpha Beta', 'season', 'alter-ego-project');
put('Alpha', 'alter-ego', 'alter-ego personality-trait-inventory character-forge character-prompt character-profile digital-portfolio');
put('Beta', 'alter-ego', 'brand-board brand-name-for-your-board logo slogan vision-statement color-palette hex-code typography');
put('Alpha', 'pe-branding', 'who-are-you what-do-you-stand-for what-is-your-focus what-makes-you-different what-is-your-story an-alter-ego-is');
put('Beta', 'pe-branding', 'what-is-your-style who-do-you-talk-to what-do-you-give how-do-people-see-you build-a-personal-brand you-copy-the-style-of-a-famous-star your-brand-says-kind-your-comments-are-mean you-want-to-put-your-home-address-on-your your-logo-has-7-colors-and-5-fonts a-personal-brand-is the-best-brand-is a-brand-kit-keeps-your');

/* The Digital Citizen */
put('Gamma', 'cs-digital-citizen', 'footprint privacy balance a-friend-posts-a-photo-of-you-you-do a-message-you-won-send-your-password a-digital-footprint-is a-strong-password-is');
put('Gamma Epsilon', 'cs-digital-citizen', 'kindness check-facts credit before-you-share kids-are-mean-to-someone-in-a-chat a-story-sounds-crazy-it-has-no-source you-see-someone-get-bullied-online-you before-you-use-a-picture-you');
put('Delta', 'cs-prompt', 'role task context format limits iterate make-a-prompt-better prompt-write-about-water the-answer-has-words-you-do-not-know you-want-help-with-a-friends-problem homework-says-use-your-own-words context-means the-format-tells-it ai-can-be-wrong-so-you what-never-goes-in-a-prompt');

/* BrandBuilder and SparkLab */
put('Zeta Theta Iota Nu Omicron Pi Rho Sigma Tau Chi', 'season', 'brandbuilder');
put('Theta Iota', 'sparklab', 'sparklab ideate scamper sketching');
put('Theta', 'sparklab', 'flipped-idea ideation-development-form thinktable brainstorming worst-idea mind-mapping brainwriting questioning-assumptions');
put('Iota', 'sparklab', 'concept-art different-angle project-development-infographic');
put('Zeta', 'pe-brandbuilder', 'how-a-brandbuilder-works what-comes-first');
put('Zeta Iota', 'pe-brandbuilder', 'your-idea-is-fun-but-it-does-not-help');

/* Pitch Stage */
put('Kappa Lambda', 'season', 'pitch-stage');
put('Kappa Lambda', 'pitch-stage', 'pitch');
put('Kappa', 'pe-pitch', 'greeting-and-tagline problem solution call-to-action wrap-up people-like-it-they-do-not-know-what-to a-tagline-is the-call-to-action-tells-people before-the-solution-you-show');
put('Lambda', 'pe-pitch', 'give-the-pitch you-read-every-word-from-the-slide you-start-with-um-so-sorry your-pitch-is-4-minutes-you-have-1 how-do-you-get-better');

/* Developer's Workshop 1 and FeedForward */
put('Nu Omicron Pi Rho Sigma Tau Chi', 'workshop', 'daily-growth-log');
put('Nu Omicron Pi Rho', 'pflx', 'entry-number');
put('Nu Omicron Pi', 'workshop', 'developers-workshop checkpoint-5-asbgv');
put('Nu Rho', 'workshop', 'prototype');
put('Nu', 'workshop', 'protodev build-map starting-state x-gem-md-file x-gem-start-prompt design-thinking 3d-modeling animation app-design-ui-ux digital-illustration game-design graphic-design photo-editing robotics sound-design video-production web-design');
put('Omicron', 'workshop', 'adobe-express affinity-by-canva blender cad canva capcut figma fusion-360 garageband-bandlab godot makecode-arcade minecraft-education onshape premiere-pro roblox-studio scratch tinkercad unity vex-aim vexcode vex-go vex-iq');
put('Omicron Pi', 'workshop', 'ending-state');
put('Pi', 'workshop', 'digital-fabrication 3d-printer laser-cutter slicer stl-3mf vector-file-svg-dxf-pdf flashforge-adventurer-5m-pro flashforge-creator-dual-extruder flash-studio trotec-q400 trotec-ruby');
put('Nu Omicron Pi Rho', 'workshop-help', 'i-cant-get-to-my-project-what-now');
put('Omicron Pi Rho', 'workshop-help', 'protodev-keeps-resetting-what-now do-i-start-my-entry-numbers-again');
put('Pi Rho', 'workshop-help', 'my-build-is-finished-what-now i-am-done-early-what-now side-quest');
put('Nu Omicron Pi', 'guide-help', 'i-do-not-have-my-project-with-me-what');
put('Nu', 'storybuilding-nexus', 'theme characters setting plot conflict point-of-view style story-loop stakes big-question head-fake rehook climax story-beats chapter storyboard panel animatic over-the-shoulder point-of-view-shot storyboard-pro');
put('Nu Pi', 'storybuilding-nexus', 'wide-shot medium-shot close-up high-angle low-angle');
put('Nu Rho', 'pe-brandbuilder', 'prototype a-prototype-is');
put('Nu', 'pe-brandbuilder', 'core-pathway main-tool first-step');
put('Nu Omicron Pi Rho', 'pe-brandbuilder', 'what-goes-at-the-end-of-a-growth-log');
put('Omicron', 'pe-brandbuilder', 'sprint you-missed-a-class-your-last-entry-was-number');
put('Pi Rho', 'pe-brandbuilder', 'tester you-finished-your-build-early');
put('Rho', 'pe-brandbuilder', 'two-testers-stop-at-the-same-place');

/* Developer's Workshop 2 */
put('Sigma', 'pe-brandbuilder', 'an-exhibit-that-is-engaging-lets-people');
put('Sigma Tau Chi', 'exhibit', 'exhibit-design');
put('Sigma', 'exhibit', 'exhibit-plan immersive innovative engaging mindful');
put('Chi', 'exhibit', 'pitch-card');
put('Sigma', 'pe-exhibit', 'a-visitors-trip visitors-stand-in-line-the-way-is-blocked visitor-flow-means');
put('Tau', 'pe-exhibit', 'character-poster empathy-poster brand-poster-with-a-code nothing-stands-out your-poster-has-200-words each-poster-has-a-new-style a-focal-point-is');
put('Tau Chi', 'pe-exhibit', 'a-qr-code-lets-people');
put('Chi', 'pe-exhibit', 'a-thing-to-touch exhibition-model how-long-is-your-talk');

/* Creator's Showdown */
put('Xi', 'season', 'creators-showdown');

module.exports = all;
