export function joystickState(dx, dy) {
  const distance = Math.sqrt(dx * dx + dy * dy)
  const limit = 30
  const scale = distance > limit ? limit / distance : 1
  const x = dx * scale
  return { x, y: dy * scale, left: x < -10, right: x > 10 }
}
