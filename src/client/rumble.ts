// A short knock in the controller's grips when a hit counts. Browsers without it, and pads without motors, just skip it.
type Motor = { playEffect?: (kind: string, o: object) => Promise<unknown> };
/** strong and weak are 0 to 1, for the heavy motor and the light one */
export function rumble(strong: number, weak: number, ms: number) {
  try { for (const g of navigator.getGamepads?.() ?? []) { const m = g?.connected ? ((g as unknown as { vibrationActuator?: Motor }).vibrationActuator) : null; if (m?.playEffect) { void m.playEffect('dual-rumble', { startDelay: 0, duration: ms, strongMagnitude: strong, weakMagnitude: weak })?.catch(() => {}); return; } } } catch { /* not allowed here */ }
}
