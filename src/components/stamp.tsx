import { Car, Coffee, Croissant, Flower, Gift, Hamburger, PerfumeBottle, Scissors, Utensils } from "lucide-react";
import type { Stamp as StampName } from "@/modules/programs/input";

const stamps = { car: Car, cup: Coffee, croissant: Croissant, flower: Flower, gift: Gift,
  burger: Hamburger, bottle: PerfumeBottle, scissors: Scissors, utensils: Utensils };

export function Stamp({ icon, size = 20 }: { icon: StampName; size?: number }) {
  if (icon === "hanger") return <svg aria-hidden width={size} height={size} viewBox="0 0 24 24"
    fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth="2">
    <path d="M9 6a3 3 0 1 1 4 2.83Q12 9 12 10v1L2.8 17a1.5 1.5 0 0 0 .8 2.75h16.8a1.5 1.5 0 0 0 .8-2.75L12 11" />
  </svg>;
  const Icon = stamps[icon];
  return <Icon aria-hidden size={size} />;
}
