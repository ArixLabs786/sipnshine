import { F, SIZES } from '@/data/flavours';

export function cartSubtotal(items: { f: number; s: number; q: number }[]) {
  return items.reduce((sum, item) => {
    const flavour = F[item.f];
    const size = SIZES[item.s];
    if (!flavour || !size || !Number.isInteger(item.q) || item.q < 1 || item.q > 99) throw new Error('Invalid drink or quantity');
    return sum + (Math.round(flavour.price * 100) + Math.round(size.add * 100)) * item.q;
  }, 0) / 100;
}

export function deliveryFee(subtotal: number) {
  return subtotal === 0 || subtotal >= 25 ? 0 : 2.99;
}