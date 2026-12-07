# Verify the interaction

Use the actual UI at desktop and representative phone widths. Adapt the checks to the component:

- Exercise its state cycle, including relevant loading, disabled, success, and error states.
- Repeat input during entry and exit; reopen and unmount mid-animation. Check for stale callbacks, duplicate actions, leaked scroll locks, and missing cleanup.
- Use keyboard, touch, and visible focus. For overlays, check Escape, focus return, positioning, and scroll behavior.
- Enable reduced motion. Preserve state changes while removing nonessential travel, scale, blur, and loops; a faster decorative animation is insufficient.
- Check long/empty content, variable height, clipping, horizontal overflow, and console errors.

Run relevant existing type, build, or interaction checks. Compilation and screenshots alone do not establish interactive behavior. Record concise observed results and any skipped or blocked checks. A verify-only request reports issues without editing; implementation requests include scoped fixes and rechecking.
