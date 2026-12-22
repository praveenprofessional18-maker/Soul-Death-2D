export function attackDamage({ heavy, combined, combo, weaponLevel }) {
  if (heavy) return 58 + weaponLevel * 5
  return [24, 34, 52][combo - 1] + weaponLevel * 4 + (combined ? 18 : 0)
}
