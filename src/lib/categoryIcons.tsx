import { CakeSlice, Cake, PieChart, Disc, Cookie, CupSoda, Package, type LucideIcon } from "lucide-react";

const CATEGORY_ICONS_POR_NOMBRE: Record<string, LucideIcon> = {
  Tortas: CakeSlice,
  "Otras semi especiales": Cake,
  Pays: PieChart,
  Brazos: Disc,
  Masas: Cookie,
  Vasos: CupSoda,
  Otros: Package,
};

export function getCategoryIcon(nombre: string): LucideIcon {
  return CATEGORY_ICONS_POR_NOMBRE[nombre] ?? Package;
}
