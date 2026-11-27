# Voice-Driven Playback Upgrade

## What changed

- Playground autoplay is now narration-driven instead of using a fixed `setInterval`.
- Each step remains visible until its narration finishes.
- A short, speed-scaled teaching pause occurs before advancing to the next state.
- Voice-off mode uses narration/message length to estimate a natural reading delay.
- Pause/restart/previous/next cancel active narration safely.
- Resuming playback restarts the current explanation rather than skipping a step.
- Existing English/Hinglish selection and voice-rate controls are preserved.

## Main files

- `frontend/app/playground/page.tsx`
- `frontend/lib/voice.ts` (existing async narration support is now used by the player)

## Verification

- TypeScript: `tsc --noEmit` passed.
- Backend: 16 pytest tests passed.
- Full Next production build could not be completed in the isolated verification environment because Next attempted to download its platform SWC binary from npm while network access was unavailable.
