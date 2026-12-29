# Canvas: write-up

**The user I had in mind** knows what they want to see but not which model to use or how to prompt it. They judge the app on their first result, and then on their second request, which is almost always "nice, but change this".

## The problems I focused on

1. **A blank box is intimidating.** Four starting points fill in a request to edit and send.
2. **Waiting feels like it is broken.** Each job has a progress card, a timer and a Stop button.
3. **The first result is rarely the last.** Results are numbered, so "make frame 2 warmer" works.
4. **Every mistake costs money.** A refresh or dropped connection must never pay twice, and users can choose to approve each generation.

## Version 1, and why

| Feature | Why it made the cut |
| --- | --- |
| Chat to image, with live progress | It is the product |
| Edit and Download on each result | Most of the value comes after the first result |
| Upload, paste, drag or link photos | People want to work on their own photos |
| Model choice, with plain hints | Control for people who want it, a good default for others |
| Tappable questions, and approvals | Faster than typing, and it protects spending |
| Past chats that survive a refresh | People leave while a job runs, and return |
| Clear failures with a safe Retry | Generation fails sometimes, and trust is lost there |

## Version 2, in order

1. **Video**: the biggest gap; my key allows images only.
2. **User login**: chats follow you across devices.
3. **Per-person spending limits**: needed to open the app to the public.
4. **Saved skills**: repeat a look in one click.
5. **Media library**: find a result without remembering its chat.
6. **Editable plans**: correct a long job before it runs.
7. **Audio and 3D as first-class results**: complete the media types.

**The hardest cut was login.** It adds a step before the first result. Signed links keep chats private to a browser without it, but history does not move between devices, so login comes right after video.

**The app uses only six approved models.** The SDK can prefer a model but not block others, so my server checks the choice, refuses video and stops a run that breaks the rules.

## What I learned

- **Separate starting work from watching it.** Then refresh, reconnect and Retry became simple.
- **Alpha means check the package, not only the docs.** The newest SDK has no agent client, so I pinned an older one.
- **One shared key makes privacy the app's job.** My server has to decide who may open each chat.
- **A fake backend under the real SDK was worth building.** Testing failures was free.

**Testing:** demo mode and the tests run the full flow through the real SDK with sample images. `npm run check:fal -- --full` makes and edits a real image, then lists the models used.
