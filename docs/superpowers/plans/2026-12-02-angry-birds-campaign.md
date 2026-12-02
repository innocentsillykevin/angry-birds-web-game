# Angry Birds Campaign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans task-by-task. Track progress with tests and commits.

**Goal:** Expand the existing three-level slingshot game into a nine-level campaign with three birds, four materials, abilities, TNT, local progress, and GitHub Pages deployment.

**Architecture:** Keep the browser-only Canvas and Matter.js stack. Put immutable campaign content in `dist/game-data.js`, storage helpers in `dist/progress.js`, deterministic physics and rules in `dist/game-core.js`, and DOM/input/rendering in `dist/game.js`. Treat `dist/` as the only runtime source.

**Tech Stack:** Vanilla JavaScript, Canvas 2D, Matter.js 0.20, Node test runner, GitHub Pages Actions.

## Global Constraints

- No framework, bundler, backend, account, multiplayer, external art, audio, or fonts.
- Preserve the forest visual direction, “Angry Birds” and “Pull and Launch”.
- Sound remains off by default; touch, mouse, keyboard, reduced motion, and offline play remain supported.
- Each phase ends with a green full test suite and a dedicated commit.

## Tasks

1. Data foundation: create bird/material/level modules, queue-driven spawning, damage, yellow ability, levels 1–3, and Pages workflow.
2. Advanced physics: add stone, blue split, multi-projectile settle, TNT/explosions, effects, and levels 4–6.
3. Campaign: add levels 7–9, stars, persistent unlocks, level picker, accessible controls, final documentation, and deployment verification.

## Review Focus

- Ability activation must be idempotent and must not consume an extra shot.
- Blue split must wait for every active projectile to settle or leave the world.
- Damage and TNT scoring must happen exactly once per destroyed body.
- Corrupt or unavailable storage must not prevent play.
- Pointer taps must activate abilities without turning drags into accidental activations.

