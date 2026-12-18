# Grok and Axial

**Grok Build can work on the repository. The web demo runs locally without Grok Bot.**

## Review the design with Grok Build

The [developer setup](../README.md#personal-setup) describes Grok Build configuration. [AGENTS.md](../AGENTS.md) gives coding agents the workspace conventions. The CLI's `.grok/skills` link points to the shared [skill catalog](../.agents/skills/CATALOG.md).

After [setup](../README.md#run-the-demo), open the checkout in Grok Build and try this read-only review prompt.

> Compare iterations 02 and 03. Run the calculation in docs/EXPERIMENTS.md and trace the cutout counts to the viewport code. How much additional profile area does the pinion change remove? Explain what else you would need to know before recommending that change for a loaded gearbox. Cite the source files and leave the checkout unchanged.

The result can be checked against the [measurement table](EXPERIMENTS.md). This is a suggested development workflow. The presets ship with the app.

## What happens inside the app

Type a request in **Design agent** and press Enter. The [panel](../apps/web/src/widgets/agent-panel/ui/AgentPanel.tsx) calls [sendPrompt](../apps/web/src/features/send-prompt/model/conversation.ts), which stores the message locally and returns a fixed reply after a 900 ms timer. It makes no model request and changes no parts. The [iteration descriptions](../apps/web/src/entities/simulation/model/playback.ts) come from the selected preset.

A live design loop would need to generate a revision, run an independent engineering check and record the result that motivated the next change. This demo lets you inspect the revisions manually.
