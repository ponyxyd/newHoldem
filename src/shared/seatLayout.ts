/** Seat indices advance clockwise. Rotate the occupied seats so the viewer is nearest. */
export function getSeatLayout<T extends { id: string; seatIndex: number }>(
  players: readonly T[],
  myPlayerId: string
) {
  const clockwise = [...players].sort((a, b) => a.seatIndex - b.seatIndex);
  const first = Math.max(0, clockwise.findIndex((player) => player.id === myPlayerId));
  return clockwise.map((_, i) => {
    const angle = Math.PI / 2 + (i * Math.PI * 2) / clockwise.length;
    return {
      player: clockwise[(first + i) % clockwise.length],
      angle,
      xPercent: 50 + 39 * Math.cos(angle),
      yPercent: 50 + 40 * Math.sin(angle),
    };
  });
}

// A narrow felt has more room down the sides than along either end.
// Keep the same clockwise order while leaving the ends free for the cards.
export function getCompactFeltPosition(index: number, count: number) {
  if (index === 0) return { xPercent: 50, yPercent: 91, side: 'bottom' as const };
  const hasFarSeat = count % 2 === 0;
  const bankSize = Math.floor((count - 1) / 2);
  if (hasFarSeat && index === bankSize + 1) {
    return { xPercent: 50, yPercent: 12, side: 'top' as const };
  }
  const left = index <= bankSize;
  const rowFromBottom = left ? index - 1 : count - index - 1;
  const fraction = rowFromBottom / Math.max(1, bankSize - 1);
  const end = rowFromBottom === 0 || rowFromBottom === bankSize - 1;
  const inset = !hasFarSeat && rowFromBottom === bankSize - 1 ? 26 : end ? 17 : 12;
  return {
    xPercent: left ? inset : 100 - inset,
    yPercent: 83 - fraction * (hasFarSeat ? 66 : 71),
    side: left ? 'left' as const : 'right' as const,
  };
}
