# Canvas: write-up

**The user I had in mind** knows what they want to see but not which model to use or how to prompt it. They judge the app on their first result, and then on their second request, which is almost always "nice, but change this".

## The problems I focused on

1. **A blank box is intimidating.** Four starting points fill in a real request that can be edited before sending.
2. **Waiting feels like it is broken.** Each job has a progress card, a timer and a Stop button.
3. **The first result is rarely the last.** Every result has a number, so "make frame 2 warmer" works. The actual frame goes to the agent, not only the words.
4. **Every mistake costs money.** A refresh, a dropped connection or a second click must never pay twice, and cautious users can ask to approve each generation.

## Version 1, and why

| Feature | Why it made the cut |
| --- | --- |
| Chat to image or video, with live progress | It is the product |
| Edit, Animate and Download on each result | Most of the value comes after the first result |
| Upload, paste, drag or link media | People want to work on their own photos |
| Questions as tappable choices, and approvals | Faster than typing, and it protects spending |
| Past chats that survive a refresh | Videos take long enough that people leave and come back |
| Clear failures with a safe Retry | Generation fails sometimes, and trust is lost there |

## Version 2, in order

1. **User login**: chats follow you across devices.
2. **Per-person spending limits**: needed to open the app to the public.
3. **Model selection**: control for people who know the models.
4. **Saved skills**: repeat a look in one click.
5. **Media library**: find a result without remembering its chat.
6. **Editable plans**: correct a long job before it runs.
7. **Audio and 3D as first-class results**: complete the media types.

**The hardest cut was login.** It would have used a large part of the time and added a step before the first result. Signed links keep chats private to a browser without it. The cost is that history does not move between devices, so login is first in Version 2.

**I also cut the model menu.** Choosing a model is the decision a first-time user is least ready to make, and the agent already does it.

## What I learned

- **Separate starting work from watching it.** Once those were two requests, refresh, reconnect and Retry became simple.
- **Alpha means check the package, not only the docs.** The newest SDK release does not contain the agent client. The version in the docs does, so I pinned it exactly.
- **One shared key makes privacy the app's job.** fal would return any chat to my server, so my server has to decide who may ask.
- **A fake backend under the real SDK was worth building.** I could test failures, approvals and lost replies without spending credit.

**Testing status:** I tested the full flow in demo mode, which runs the real SDK with sample media. I have not yet tested a real generation, because my fal account is locked. With an AGENT key from a funded account, the same code calls fal.
