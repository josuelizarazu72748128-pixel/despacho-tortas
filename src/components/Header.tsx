"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Lock } from "lucide-react";

// En Despacho e Historial el logo va más grande que en el resto de la app
// (ver pedido de rediseño): esas dos pantallas son las que se usan con la
// pantalla llena de productos/despachos, así que al bajar el encabezado se
// sale del flujo normal (no es sticky) y el usuario recupera ese espacio de
// inmediato con solo deslizar un poco, sin necesitar lógica extra de scroll.
const RUTAS_ENCABEZADO_GRANDE = ["/despacho", "/historial"];

export default function Header() {
  const pathname = usePathname();
  const grande = RUTAS_ENCABEZADO_GRANDE.includes(pathname);

  return (
    <header className={`gradient-header px-4 sm:px-6 ${grande ? "py-4 sm:py-5" : "py-3.5"}`}>
      <div className="mx-auto flex max-w-4xl items-center gap-3.5">
        <div
          className={`flex shrink-0 items-center justify-center rounded-full bg-white shadow-card transition-[width,height] duration-200 ${
            grande ? "h-[72px] w-[72px] sm:h-20 sm:w-20" : "h-[54px] w-[54px]"
          }`}
        >
          <Image
            src="/icons/icon-torta.png"
            alt="Logo Gema Pastelería"
            width={64}
            height={64}
            className={`object-contain transition-[width,height] duration-200 ${
              grande ? "h-14 w-14 sm:h-16 sm:w-16" : "h-10 w-10"
            }`}
            priority
          />
        </div>
        <div className="min-w-0 flex-1">
          <h1
            className={`truncate font-heading font-bold leading-tight text-brown-strong transition-[font-size] duration-200 ${
              grande ? "text-[1.4rem] sm:text-[1.7rem]" : "text-[1.15rem] sm:text-[1.3rem]"
            }`}
          >
            Gema Pastelería{!grande && " · Despacho"}
          </h1>
          <p
            className={`truncate font-bold text-brown-strong/75 ${
              grande ? "text-[0.9rem] sm:text-[0.95rem]" : "text-[0.8rem] sm:text-[0.85rem]"
            }`}
          >
            Control de envíos a sucursales
          </p>
        </div>
        <Link
          href="/admin"
          aria-label="Panel administrativo"
          className="flex shrink-0 items-center gap-1.5 rounded-full bg-white/70 px-3 py-2 text-xs font-bold text-brown-strong shadow-card active:scale-95"
        >
          <Lock size={14} />
          <span className="hidden sm:inline">Panel administrativo</span>
        </Link>
      </div>
    </header>
  );
}
