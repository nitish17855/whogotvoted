# Friend Group Wrapped

## Development scope

Build Friend Group Wrapped as a mobile-first New Year 2027 website for looking back on 2026. A host creates a private group in under a minute, shares one invitation link, and friends vote anonymously on funny questions about one another. The payoff is an interactive recap with awards people want to share on WhatsApp and Instagram.

This brief supersedes the earlier requirements. During implementation, work autonomously across the frontend, API, database, illustrations, animation, testing, and deployment configuration. Aim to complete the product in one development day. Verify it locally before production deployment. Keep `TASKS.md` current during implementation.

## Visual direction

Make the first three seconds count. Give the site an original Winter Wonderland × New Year's Eve 2027 identity. Use full-screen storytelling for the recap and familiar story gestures. Give the recap and downloadable cards the most design attention.

- Build depth with a midnight navy and winter blue palette. Use frost white for readable text, ice blue for highlights, and champagne gold for celebration, with red or lavender accents where they fit. Starting colors are `#081426`, `#10284B`, `#F7FAFF`, `#A5E5FF`, `#FFD782`, `#FF5263`, and `#C4ADFF`.
- Use original winter illustrations and a selective mix of layered snow, fairy lights, ornaments, distant fireworks, doodles, ribbons, Polaroid-style frames, and celebratory confetti. Keep decoration clear of text and controls. Custom SVGs, CSS, and lightweight canvas effects are suitable.
- Pick two or three complementary fonts. Use expressive display type, readable body type, occasional handwritten notes, and large countdown and result numerals. Bricolage Grotesque, Fredoka, Plus Jakarta Sans, and Caveat are starting points.
- Favor a compact, illustrated layout with a clear primary action. Use frosted surfaces sparingly and give screens individual compositions.

## Landing page

Open with an illustrated winter scene, falling snow, animated 2027 lettering, and the headline “Your friends have been judging you all year.” Follow with “It’s time to make it official.” Explain that friends can vote anonymously and discover their 2026 awards. Give users two actions, **Create Your Wrapped** and **See a Sample Wrapped**.

Show the countdown to the December 31 results unlock and integrate genuine platform metrics into the scene. Explain the flow in three illustrated steps: add your gang, share one link and vote, then discover your awards. Account for the host-controlled reveal after the scheduled cutoff. Let visitors swipe through clearly labeled sample awards. Keep sample scores separate from platform metrics.

## Create a group

Keep the form on one screen with a sticky mobile **Create My Wrapped** button and local draft recovery.

1. **Name the group.** The group name is optional. Offer a playful placeholder and generate a default if the field is blank.
2. **Add 3–30 friends.** Accept Enter, a plus button, and pasted lists separated by commas or newlines. Show editable, removable name chips with assigned avatars or colors. Prevent accidental duplicates by trimming and comparing names case-insensitively. Hosts add themselves if they want to vote. The roster supplies every question’s answer choices and updates them as names change.
3. **Customize the questions.** Start with 15 predefined questions. The host can edit or delete any question, add custom questions, or restore defaults. Require 3–25 questions at creation. Put default prompts, award titles, and captions in a dedicated, easily edited configuration file. Use temporary prompts until the owner supplies the final set. Present one ready-to-use set on the form.
4. **Create and share.** Freeze the roster and questions on creation. Celebrate success and show **Share on WhatsApp**, **Copy invitation link**, and **Start voting**.

## Join and vote

Use one private, unguessable invitation link per group. Opening it immediately shows the group name and a large, tappable roster. Ask “Okay, who are you?” and start voting when a friend taps their name. Access is based on possession of the group link and self-selection from the roster. There is no signup, login, OTP, personal claim link, identity verification, profile creation, or host approval. Groups are excluded from public discovery and indexing.

Use a lightweight browser identifier to remember progress and selections. Enforce one completed ballot per roster member in PostgreSQL. Name selection is honor-based, so a person holding the link can choose another person’s name. A previously completed member goes to the waiting room with an appropriate message.

- Show one question at a time with large answer targets, visible progress, and smooth transitions. Automatically advance after an answer, support Skip, and let voters go back to change a selection. Keep the list scrollable for large groups.
- Disable self-voting in the UI and reject it on the backend. Validate each answer against the group’s frozen roster and questionnaire.
- Save drafts locally and resume after refresh. After the last question, use one **Lock My Votes** confirmation to submit the ballot. Record completion and apply votes atomically. Retrying an accepted submission must never add votes twice.
- Individual choices must stay private. Store member completion separately from aggregate tallies and keep individual answers out of responses and logs.

## Waiting room and predictions

Celebrate a successful submission and show the group’s completion count, progress bar, and per-member completion status. Include the invitation share action and a create-another-group action. Use a countdown for scheduled groups and a waiting-for-host status for manual groups.

Let participants optionally submit an anonymous short prediction for 2027 about a selected friend. Provide a clear Skip action. Prediction submission is separate from ballot completion. Show predictions with the recap without identifying authors. Validate input and render it as plain text.

## Reveal and scoring

Use the backend-recorded group creation time to assign the policy. The scheduled cutoff is **December 31, 2026 at 6:00 PM IST** (`2026-12-31T12:30:00Z`).

| Group created | Reveal |
| --- | --- |
| Before the cutoff | Voting closes and results unlock automatically at the cutoff, including for the host. |
| At or after the cutoff | The host confirms a manual reveal, which closes voting and unlocks results. |

Keep manual reveal behind a private browser-stored host credential issued at creation. Keep it out of shared URLs and exports. Use a simple credential flow without adding a recovery system. Authorize the action on the backend.

Check the reveal state on the backend whenever voting or results are requested. Automatic unlock must work even if cleanup or another scheduled job is delayed. Coordinate ballot submission and manual reveal so every accepted ballot is counted once and submissions after closure are rejected.

Use the number of valid answers to each question as that question’s percentage denominator. Exclude skips. Show tied winners together, show a clear no-votes state for zero-answer questions, and show an empty recap state if nobody participated.

## Wrapped recap and exports

Create a full-screen opening with short, expressive copy, snow, fireworks, and large animated typography. Show actual totals for participants, votes, and questions. Where the data supports it, highlight the most unanimous result, closest contest, and member or members with the most awards.

Give every question its own story. Use a coordinated palette with distinct illustrations and animated winner reveals. Display the award title, winner or winners, percentage or count, and a witty caption. Use curated metadata for predefined prompts and an attractive generic award template for custom prompts. Provide forward and back taps, swipes, hold to pause, story progress, and optional autoplay. Also provide visible navigation controls and reduced-motion support.

Offer download and share actions on each award. Close with the award summary, downloadable group poster, replay, share, and **Create Your Own Wrapped**.

- Export each award as a browser-generated **1080 × 1920 PNG**. Keep names, title, vote count or percentage, caption, and small website branding inside comfortable Instagram Story safe areas.
- Use the native Web Share API when it supports the generated file. Provide a download fallback. Export images without private invitation links or host credentials.
- Prefill WhatsApp invitations with the private link and the matching scheduled or host-controlled reveal copy. Use branded Open Graph previews without exposing group details in metadata.

## Real platform statistics and retention

- Show **Currently online** as an estimate of active browsers. Send a heartbeat roughly every 30 seconds, share a lightweight browser ID across tabs where practical, and expire presence after 90 seconds without a heartbeat. Use a shared backend store so instances agree on the count.
- Display real counts for groups created, participants joined, and votes cast. Count a participant once per joined roster slot and a vote once per valid answer on an accepted ballot. Keep genuine zero values and use an unavailable state when metrics cannot be fetched. Use lightweight polling and keep a private analytics dashboard out of the launch scope.
- Publish a short data retention policy and automatically delete group data 30 days after creation, including groups that never reveal. Enforce expiration on reads and writes, and run retryable cleanup for associated records. Retain only aggregate platform counters where needed. Explain that downloaded images stay with their recipients.

## Stack and implementation milestones

Use React, Vite, and JavaScript with Tailwind and custom CSS. Use Motion, CSS, and lightweight canvas selectively. Run the API on Node.js and Express with PostgreSQL through `pg`. Target Neon and a Vercel-compatible deployment. Use parameterized SQL, database constraints, input validation, and reasonable rate limits. Keep infrastructure and dependencies lean. The release needs no AI integration, Redis, or microservices.

1. Design system, winter illustrations, landing page, and sample recap.
2. Group creation and question customization.
3. Database, API, and invitation links.
4. Name selection and voting.
5. Waiting room and countdown.
6. Scoring and animated recap.
7. Story PNGs, group poster, and sharing.
8. Predictions and live footfall.
9. Mobile and desktop review, optimization, and deployment preparation.

## Verification before release

- Create a real test group. Add, edit, remove, and paste names. Edit and restore questions. Verify automatic answer choices and frozen group setup.
- Join from multiple browser sessions. Test local voting resume, back navigation, skips, blocked self-voting, duplicate submissions, completion status, and predictions.
- Test both reveal policies, including the exact cutoff, early access rejection, closing votes, and host authorization. Exercise ties, skipped questions, zero-answer awards, and empty recaps. Use a development-only clock or fixture that cannot bypass production reveal restrictions.
- Download award PNGs and the group poster. Verify WhatsApp copy and links, native sharing or fallback, genuine footfall tallies, and expiry and cleanup.
- Inspect rendered screens with browser automation and screenshots where available. Check iPhone Safari, Android Chrome, and in-app browsers where available, starting at 320 px, as well as desktop. Use readable touch targets, lightweight assets, adaptive particles, and reduced motion. Check loading and error states, layout stability, horizontal overflow, and browser console errors.
- Run the production build. Review the first visual pass and fix weak screens before release. Every visible control should work.
