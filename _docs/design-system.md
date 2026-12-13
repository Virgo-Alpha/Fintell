# Design system

The interface uses a warm editorial visual style intended for reading and writing long-form articles. Tokens and global typography are defined in `frontend/src/index.css`; Tailwind configuration maps the design colors and type choices for component use.

- **Typography:** Instrument Sans for interface text, Newsreader for editorial headings, and JetBrains Mono for code or technical labels.
- **Color:** parchment-like neutral surfaces, dark text, and a burnt-red accent; dark theme values are also provided.
- **Layout:** responsive navigation and article layouts, with list/grid discovery modes and mobile-friendly authoring controls.
- **Interaction:** forms show validation feedback, article writing supports Markdown preview, and search, filters and pagination expose their state in the interface.

Reusable primitives live in `frontend/src/components/ui`; feature components and pages compose them. Keep visual tokens centralized and preserve keyboard focus, semantic controls and clear contrast when extending the UI.
