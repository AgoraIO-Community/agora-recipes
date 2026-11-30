// Maps a scroller's metrics to which of its edges hide content, for edge fades.

/**
 * @param {{ scrollTop: number, scrollHeight: number, clientHeight: number }} metrics
 * @returns {"none" | "start" | "middle" | "end"} `none` fits; `start` is at the top with more below;
 *   `middle` hides content on both edges; `end` is at the bottom with more above.
 */
export function scrollOverflowState({ scrollTop, scrollHeight, clientHeight }) {
  // One pixel absorbs subpixel layout and zoom rounding.
  const hidden = scrollHeight - clientHeight
  if (hidden <= 1) return "none"
  if (scrollTop <= 1) return "start"
  if (scrollTop >= hidden - 1) return "end"
  return "middle"
}
