# Endfield tools UI development

Design changes must follow the repository-root DESIGN.md. The approved design is C2, with grayscale surfaces and a yellow action/accent color in light and dark modes.

- Use existing CSS variables; modify DESIGN.md first when changing agreed tokens.
- Do not change solver logic, game data, localStorage keys, functional labels, or existing capabilities for a visual-only task.
- Keep the compact, functional game-tool layout and accessible status labels. Avoid a generic landing-page hero, unnecessary gradients, blur, decoration, oversized rounded cards, invented figures, and meaningless icons.
- After changing UI, run the pinned official design lint: `npx --yes @google/design.md@0.5.0 lint DESIGN.md`. Export tokens as needed and compare to CSS.
- Review the rendered TOP and affected tools at PC and smartphone widths, both themes, and check representative calculations. Run axe against the rendered pages when the environment supports it. Note any test that could not run; do not claim accessibility certification.
- Run `node scripts/verify-ui.mjs` for palette parity, shared font links, and solver/controller regression checks after UI work. This is not an automated full WCAG audit.
