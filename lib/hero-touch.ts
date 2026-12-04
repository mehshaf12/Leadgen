// Mobile hold is intentionally not a tap or a drag. CSS touch-action: pan-y
// leaves vertical scrolling to the browser; a move/cancel stops the preview.
export const TOUCH_HOLD_DELAY_MS = 280;
export const TOUCH_HOLD_SLOP_PX = 12;
export function movedBeyondHoldSlop(x: number, y: number, startX: number, startY: number) {
  return Math.hypot(x - startX, y - startY) > TOUCH_HOLD_SLOP_PX;
}
