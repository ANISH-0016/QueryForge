# Phase 1 baseline audit

Before editing source, 46 pytest checks and six Playwright journeys passed. Browser diagnostics found no console exceptions or failed HTTP responses on the five initial routes. The recovery archive contains 44 verified files.

| Area | Baseline | Decision |
| --- | --- | --- |
| Trie, cache and fallback | WORKING | Preserve insertion and search internals. Expose the named engine operations. |
| CSV ingestion | PARTIALLY WORKING | A valid two-column file raised an exception. Accept optional fields and preserve identifier case. |
| Search Studio | PARTIALLY WORKING | Preserve debounced search, selection and keyboard navigation. Add prefix history and shared state. |
| IntelliCode | PARTIALLY WORKING | Preserve real filters. Add developer tags, display names and popularity on selection. |
| Adaptive ranking and preferences | WORKING | Keep full-subtree scoring, deterministic ties and local storage. |
| Ranking comparison | PARTIALLY WORKING | Add observed position changes and pairwise explanations. |
| X-Ray and replay | PARTIALLY WORKING | Playback passed. Events exposed only kind, path and detail. Add recorded node metadata and completion state. |
| Performance Arena | PARTIALLY WORKING | Measurements and equivalence checks passed. Retain configuration across route changes. |
| Cross-route search state | MISSING | Replace route-local copies with React Context. |
| Dependencies and build | WORKING | Retain React, Vite, FastAPI and existing rendering libraries. No unused direct runtime package identified. |
