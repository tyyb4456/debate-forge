# Hyperframes Composition Brief: DebateAI

## Objective
A short launch-style brag video for DebateAI. `brag-plan.md` is the creative contract.

## Output
- Composition directory: `brag-output/composition/`
- Rendered video: `brag-output/brag.mp4`
- Format: landscape — 1920x1080, 30fps
- Duration: 22s

## Source Material
- Project root: the repository; `frontend/`
- Primary files read: README.md, index.css, Landing.jsx, Debate.jsx, TurnInsights.jsx, ScoreBars.jsx, three/*
- Key visual: TowerScene and TurnStack, rendered frame by frame from the app's own modules into `assets/video/`
- App screen: markup captured from the running app, styled by the app's own compiled stylesheet (`assets/app.css`)
- Copy that must appear verbatim:
  - Will your argument hold up?
  - Then you rebuild it, one turn at a time
  - Pick something you believe

## Creative Direction
- Tone preset: default; "toy blocks, real stakes"
- Avoid: generic SaaS language, abstract filler, redesigning the app

## Audio
- Music: assets/music/bed.mp3 from 13.52s; drop at 2.5s
- SFX: wood impacts for blocks, real key and click sounds for the UI
- Audio-reactive: stage light opacity follows music RMS in the 3D scenes
