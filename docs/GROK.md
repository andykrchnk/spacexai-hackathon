# Grok and TendonAI

The [product brief](../PRODUCT.md) describes Grok Build as the intended design agent. Today you can use Grok Build as a coding client to review the repository. The browser demo runs locally without a model connection.

## Planned design loop

The intended runtime separates designing a machine from judging it. For the [rover example](../README.md), the engineer should be able to open a failed attempt and see which requirement it missed.

1. Save the distance, time, slope and stability criteria outside the editable design folder. Keep them unchanged across attempts.
2. Give headless Grok Build only Read, Write and Edit tools for design files, including joints and motors. The proposed tool set excludes shell, web search and MCP access.
3. Build the generated CAD with Replicad and OpenCascade in a Docker container with networking disabled and run a headless motion simulation with Rapier. Evaluate the measurements against the saved criteria independently of Grok.
4. Link each verdict to the exact assembly, measurements and recording. On failure, return the evidence to Grok for a revision, with up to three attempts in total.

This checkout contains the browser preview. It has no server running that loop. A motion test alone also leaves material strength unresolved.

## Review the design with Grok Build

The [developer setup](../README.md#personal-setup) describes Grok Build configuration. [AGENTS.md](../AGENTS.md) gives coding agents the workspace conventions. The CLI's `.grok/skills` link points to the shared [skill catalog](../.agents/skills/CATALOG.md).

After [setup](../README.md#run-the-demo), open the checkout in Grok Build and try this read-only review prompt.

> Compare iterations 02 and 03. Run the calculation in docs/EXPERIMENTS.md and trace the cutout counts to the viewport code. How much additional profile area does the pinion change remove? Explain what else you would need to know before recommending that change for a loaded gearbox. Cite the source files and leave the checkout unchanged.

The result can be checked against the [measurement table](EXPERIMENTS.md). This is a suggested development workflow. The presets ship with the app.

## What happens inside the app

Type a request in **Design agent** and press Enter. The [panel](../apps/web/src/widgets/agent-panel/ui/AgentPanel.tsx) calls [sendPrompt](../apps/web/src/features/send-prompt/model/conversation.ts), which stores the message locally and returns a fixed reply after a 900 ms timer. It makes no model request and changes no parts. The [iteration descriptions](../apps/web/src/entities/simulation/model/playback.ts) come from the selected preset.
