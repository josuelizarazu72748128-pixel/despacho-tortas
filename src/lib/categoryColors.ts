// Color por grupo de la pantalla de despacho (pedido del 16 dic 2026): cada
// uno de los 9 grupos de Repostería/Insumos tiene un color fijo por NOMBRE
// (no por orden), bien distinto del resto (ver --color-grp-* en globals.css).
// Las categorías que no están en esta lista (las de Edificio/Heladería, que
// no se pidió recolorear puntualmente) ciclan estos mismos 9 colores según
// su "orden" de catálogo, para que tampoco se confundan entre sí.
export interface ColorGrupo {
  wrapperBg: string; // fondo tenue de toda la columna
  stripeBg: string; // franja solida detras del titulo
  intense: string; // fondo del boton cuando ya tiene cantidad cargada
}

const GRUPOS_NOMBRADOS: Record<string, ColorGrupo> = {
  Normales: { wrapperBg: "bg-grp-normales/35", stripeBg: "bg-grp-normales", intense: "bg-grp-normales-intense" },
  Semi: { wrapperBg: "bg-grp-semi/35", stripeBg: "bg-grp-semi", intense: "bg-grp-semi-intense" },
  Especiales: { wrapperBg: "bg-grp-especiales/35", stripeBg: "bg-grp-especiales", intense: "bg-grp-especiales-intense" },
  Cuadradas: { wrapperBg: "bg-grp-cuadradas/35", stripeBg: "bg-grp-cuadradas", intense: "bg-grp-cuadradas-intense" },
  Brazos: { wrapperBg: "bg-grp-brazos/35", stripeBg: "bg-grp-brazos", intense: "bg-grp-brazos-intense" },
  Pays: { wrapperBg: "bg-grp-pays/35", stripeBg: "bg-grp-pays", intense: "bg-grp-pays-intense" },
  Masas: { wrapperBg: "bg-grp-masas/35", stripeBg: "bg-grp-masas", intense: "bg-grp-masas-intense" },
  Otros: { wrapperBg: "bg-grp-otros/35", stripeBg: "bg-grp-otros", intense: "bg-grp-otros-intense" },
  Insumos: { wrapperBg: "bg-grp-insumos/35", stripeBg: "bg-grp-insumos", intense: "bg-grp-insumos-intense" },
};

const CICLO = Object.values(GRUPOS_NOMBRADOS);

export function colorPorGrupo(nombre: string, ordenParaCiclar: number): ColorGrupo {
  const exacto = GRUPOS_NOMBRADOS[nombre];
  if (exacto) return exacto;
  const idx = ((ordenParaCiclar - 1) % CICLO.length + CICLO.length) % CICLO.length;
  return CICLO[idx];
}
