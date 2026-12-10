# Model brand icons

SVG brand marks used by `src/components/shared/ModelIcon.tsx` in model pickers.

| File             | Used for                                     | Source                                           |
| ---------------- | -------------------------------------------- | ------------------------------------------------ |
| `gemini.svg`     | Gemini family (chat, live, TTS, robotics, …) | Lobe Icons recreation of official Gemini sparkle |
| `gemma.svg`      | Gemma models                                 | Lobe Icons / DeepMind Gemma icon                 |
| `lyria.svg`      | Lyria music generation models                | [Google DeepMind][lyria-icon]                    |
| `nanobanana.svg` | Nano Banana (Gemini image models)            | Lobe Icons community mark                        |

[lyria-icon]: https://storage.googleapis.com/gdm-deepmind-com-prod-public/media/original_images/nav__dm__lyria__large.svg

Prefer SVG. Keep files small and square (`viewBox="0 0 24 24"` when possible).

Broader brand reference assets (wordmarks, mono variants, etc.) live in `docs/model-logos/`.

---

## Cherry Studio icon catalog

The `cherry-models/` and `cherry-models-dark/` directories contain model marks. The `providers/cherry/` and `providers/cherry-dark/` directories contain provider marks. These assets and the matching rules originate from [Cherry Studio](https://github.com/kangfenmao/cherry-studio), whose upstream project uses AGPL-3.0.

### Rendering and lookup

`ModelIcon.tsx` first resolves native brands using model capabilities and IDs. It renders the root `lyria.svg` for music, `nanobanana.svg` for image generation, `gemma.svg` for Gemma, and `gemini.svg` for Gemini and research models.

For other models, `modelIconRegistry.ts` resolves a model-specific icon, then a model's inferred provider, then its configured provider or template alias. Custom channels can also match the user-defined model display name. Unknown entries return `providers/custom.png` from the registry. `ModelIcon.tsx` can instead render a generic Box or a Sparkles icon for an unresolved pinned model.

Callers that use `resolveIconRef` directly receive Lyria and native image overrides first. Other Gemini and Gemma matches use the Cherry catalog. This lookup differs from `ModelIcon.tsx`'s root-brand rendering.

Vite's eager `import.meta.glob` builds URL maps for light and dark SVGs. The SVG images are fetched when rendered, and available dark variants switch with the theme.

### Attribution

The repository root `LICENSE` currently contains the project's MIT license. Upstream icon licenses and trademarks still apply to their respective resources. Consult each source's license when redistributing its assets or matching logic.
