# Motion and theme enhancements

- Added a route-level horizontal curtain transition with a dark astronomical primary layer, a coral/purple gradient trailing layer, destination title reveal and reduced-motion handling. The transition is applied to route changes (including browser history) rather than small controls.
- Added a persisted semantic `light` / `dark` theme preference. First launch defaults to light; theme is applied to the document before React's first render. Workspace surfaces, text, borders, form controls and Recharts axes/grid/legend colours use semantic tokens.
- Added restrained card/button/nav transitions without changing existing component geometry or information architecture.
- The Discovery Lab archive was not included in the supplied project upload, so exact source-level comparison of the four original animation implementations could not be performed. The new motion follows the timing, gradient and easing specifications in the implementation brief.
