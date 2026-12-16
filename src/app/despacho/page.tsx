"use client";

import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { MapPin, ArrowLeftRight, Search, Eraser, UserRound, Truck, Lock, CalendarClock } from "lucide-react";
import { getCategoryIcon } from "@/lib/categoryIcons";
import { formatBs } from "@/lib/format";
import ConfirmDialog from "@/components/ConfirmDialog";
import Toast, { type ToastData } from "@/components/Toast";
import DispatchSummaryModal from "@/components/DispatchSummaryModal";
import ProductCard, { type ColorGrupo } from "@/components/ProductCard";
import CantidadModal from "@/components/CantidadModal";
import { nombreBoton, esCuadrado } from "@/lib/nombreCorto";
import { VARIANTE_TIER, TIER_ORDEN, type Tier } from "@/lib/agruparBoleta";
import { useTopBarOverride } from "@/components/TopBarOverrideContext";
import type {
  CatalogoResponse,
  DespachoDetalle,
  Destino,
  ItemSeleccionado,
  OrigenProducto,
  Persona,
  ProductoCatalogo,
} from "@/lib/types";
import { ORIGENES, ORIGEN_LABEL } from "@/lib/types";

// Titulo y color de cada grupo de "Tortas" en pantalla (ver A3/A4 del
// rediseño de despacho): mas cortos y con un color propio que en la boleta
// impresa, que sigue usando TIER_LABEL de agruparBoleta.ts tal cual.
const TIER_TITULO_PANTALLA: Record<Tier, string> = {
  NORMALES: "Normales",
  SEMI_ESPECIALES: "Semi",
  ESPECIALES: "Especiales",
};
const TIER_COLOR: Record<Tier, ColorGrupo> = {
  NORMALES: "normales",
  SEMI_ESPECIALES: "semi",
  ESPECIALES: "especiales",
};
// Orden de variante dentro de su grupo en pantalla (ej. dentro de "Semi":
// primero SEMI, despues SEMI_PIL). Independiente del orden de la boleta.
const VARIANTE_PRIORIDAD_PANTALLA: Record<string, number> = {
  NORMAL: 1,
  SEMI: 2,
  SEMI_PIL: 3,
  ESPECIAL: 4,
  OREO_MARACUYA: 5,
  ROSA_NEGRA: 6,
};

// Altura aproximada de la barra fija (header + pestañas/categorías) que hay
// que restar al saltar a una sección, para que su título no quede tapado.
const OFFSET_SCROLL = 72;

interface Seccion {
  id: string;
  titulo: string;
  productos: ProductoCatalogo[];
  color: ColorGrupo;
}

function sinAcentos(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();
}

export default function DespachoPage() {
  return (
    <Suspense fallback={<div className="flex-1 px-4 py-10 text-sm font-semibold text-brown-soft">Cargando…</div>}>
      <DespachoPageInner />
    </Suspense>
  );
}

function nowForDatetimeInput(): string {
  const d = new Date();
  d.setSeconds(0, 0);
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 16);
}

function DespachoPageInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const corrigiendoId = searchParams.get("corregir");
  const correctorId = searchParams.get("corrector");
  const modoAdmin = searchParams.get("admin") === "1";

  // Carga con fecha anterior (temporal, mes de prueba): solo si hay sesion
  // admin valida Y el interruptor esta encendido. null = todavia verificando.
  const [adminSesionValida, setAdminSesionValida] = useState<boolean | null>(null);
  const [permitirCarga, setPermitirCarga] = useState<boolean | null>(null);
  const [fechaBackdate, setFechaBackdate] = useState(nowForDatetimeInput());

  useEffect(() => {
    if (!modoAdmin) return;
    fetch("/api/admin/configuracion")
      .then(async (r) => {
        if (!r.ok) {
          setAdminSesionValida(false);
          return;
        }
        const d = await r.json();
        setAdminSesionValida(true);
        setPermitirCarga(Boolean(d.permitirCargaFechaAnterior));
      })
      .catch(() => setAdminSesionValida(false));
  }, [modoAdmin]);

  const [destinos, setDestinos] = useState<Destino[]>([]);
  const [cargandoDestinos, setCargandoDestinos] = useState(true);
  const [destinoId, setDestinoId] = useState<string | null>(null);
  const [showPlaceConfirm, setShowPlaceConfirm] = useState(false);

  const [despachadores, setDespachadores] = useState<Persona[]>([]);
  const [cargandoDespachadores, setCargandoDespachadores] = useState(true);
  const [despachadorId, setDespachadorId] = useState("");

  const [choferes, setChoferes] = useState<Persona[]>([]);
  const [cargandoChoferes, setCargandoChoferes] = useState(true);
  const [choferId, setChoferId] = useState("");

  const [pinDespachadorActivo, setPinDespachadorActivo] = useState(true);
  const [pinChoferActivo, setPinChoferActivo] = useState(false);
  const [precioPorPorcion, setPrecioPorPorcion] = useState(5);

  const [extraMontoTexto, setExtraMontoTexto] = useState("");
  const [extraNota, setExtraNota] = useState("");
  const [porcionesTexto, setPorcionesTexto] = useState("");

  const [seleccionWarning, setSeleccionWarning] = useState<string | null>(null);

  const [catalogo, setCatalogo] = useState<CatalogoResponse | null>(null);
  const [cargandoCatalogo, setCargandoCatalogo] = useState(false);

  const [origenTab, setOrigenTab] = useState<OrigenProducto>("REPOSTERIA");
  const [categoria, setCategoria] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [qty, setQty] = useState<Record<string, number>>({});
  const [productoTeclado, setProductoTeclado] = useState<ProductoCatalogo | null>(null);
  const [showSummary, setShowSummary] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastData | null>(null);
  const qtySnapshotRef = useRef<Record<string, number>>({});

  const { setOverride } = useTopBarOverride();
  const sentinelRef = useRef<HTMLDivElement | null>(null);
  const sectionRefs = useRef<Record<string, HTMLElement | null>>({});
  const [barraFija, setBarraFija] = useState(false);
  const [seccionActivaId, setSeccionActivaId] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/configuracion")
      .then((r) => r.json())
      .then((d) => {
        setPinDespachadorActivo(Boolean(d.pinDespachadorActivo));
        setPinChoferActivo(Boolean(d.pinChoferActivo));
        if (typeof d.precioPorPorcionHeladeria === "number") setPrecioPorPorcion(d.precioPorPorcionHeladeria);
      });
    fetch("/api/destinos")
      .then((r) => r.json())
      .then((data: Destino[]) => setDestinos(data))
      .finally(() => setCargandoDestinos(false));
    fetch("/api/personas?rol=DESPACHADOR")
      .then((r) => r.json())
      .then((data: Persona[]) => {
        setDespachadores(data.filter((p) => p.activo));
        if (correctorId) setDespachadorId(correctorId);
      })
      .finally(() => setCargandoDespachadores(false));
    fetch("/api/personas?rol=CHOFER")
      .then((r) => r.json())
      .then((data: Persona[]) => setChoferes(data.filter((p) => p.activo)))
      .finally(() => setCargandoChoferes(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Modo corrección: precarga destino, cantidades y chofer del despacho anulado.
  useEffect(() => {
    if (!corrigiendoId) return;
    fetch(`/api/despachos/${corrigiendoId}`)
      .then((r) => r.json())
      .then((d: DespachoDetalle) => {
        setChoferId(d.choferId);
        elegirDestino({ id: d.destino.id } as Destino, () => {
          const prefill: Record<string, number> = {};
          d.items.forEach((it) => {
            prefill[it.productoId] = it.cantidad;
          });
          setQty(prefill);
        });
      })
      .catch(() => setError("No se pudo cargar el despacho a corregir."));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [corrigiendoId]);

  const destino = destinos.find((d) => d.id === destinoId) ?? null;
  const esInterno = destino?.grupo === "INTERNO";

  function elegirDestino(d: Destino, onCatalogoListo?: () => void) {
    setDestinoId(d.id);
    setCargandoCatalogo(true);
    if (!onCatalogoListo) {
      setQty({});
      setExtraMontoTexto("");
      setExtraNota("");
      setPorcionesTexto("");
    }
    setOrigenTab("REPOSTERIA");
    setCategoria("all");
    setSearch("");
    setError(null);
    fetch(`/api/catalogo?destinoId=${d.id}`)
      .then((r) => r.json())
      .then((data: CatalogoResponse) => {
        setCatalogo(data);
        onCatalogoListo?.();
      })
      .catch(() => setError("No se pudo cargar el catálogo. Intenta de nuevo."))
      .finally(() => setCargandoCatalogo(false));
  }

  function requestChangePlace() {
    if (puedeGuardar) setShowPlaceConfirm(true);
    else {
      setDestinoId(null);
      setCatalogo(null);
    }
  }

  const productosPorId = useMemo(() => {
    const mapa = new Map<string, ProductoCatalogo>();
    catalogo?.categorias.forEach((c) => c.productos.forEach((p) => mapa.set(p.id, p)));
    return mapa;
  }, [catalogo]);

  const hasQty = Object.values(qty).some((q) => q > 0);

  const itemsSeleccionados: ItemSeleccionado[] = useMemo(() => {
    return Object.entries(qty)
      .map(([productoId, cantidad]) => {
        const info = productosPorId.get(productoId);
        if (!info || cantidad <= 0) return null;
        return {
          productoId,
          nombre: info.nombre,
          origen: info.origen,
          cantidad,
          precioUnitario: info.precio,
          subtotal: info.precio !== null ? Math.round(info.precio * cantidad * 100) / 100 : null,
        };
      })
      .filter((x): x is ItemSeleccionado => x !== null);
  }, [qty, productosPorId]);

  const unitCount = itemsSeleccionados.reduce((acc, it) => acc + it.cantidad, 0);
  const productCount = itemsSeleccionados.length;

  const extraMontoNum = (() => {
    const n = Number(extraMontoTexto.replace(",", "."));
    return extraMontoTexto.trim() !== "" && Number.isFinite(n) && n > 0 ? n : null;
  })();
  const porcionesNum = (() => {
    const n = Number.parseInt(porcionesTexto, 10);
    return porcionesTexto.trim() !== "" && Number.isInteger(n) && n > 0 ? n : null;
  })();
  const porcionesMontoNum = porcionesNum !== null ? Math.round(porcionesNum * precioPorPorcion * 100) / 100 : null;

  const hasExtraOPorciones = extraMontoNum !== null || porcionesNum !== null;
  const puedeGuardar = hasQty || hasExtraOPorciones;

  const total = esInterno
    ? null
    : itemsSeleccionados.reduce((acc, it) => acc + (it.subtotal ?? 0), 0) + (extraMontoNum ?? 0) + (porcionesMontoNum ?? 0);

  // Pestañas de origen: solo las que tienen catalogo cargado y no estan
  // ocultas para este destino (ej. el propio destino "Edificio" oculta la
  // pestaña EDIFICIO).
  const origenesConCatalogo = useMemo(() => {
    const set = new Set<OrigenProducto>();
    catalogo?.categorias.forEach((c) => set.add(c.origen));
    return set;
  }, [catalogo]);
  const origenesVisibles = useMemo(() => {
    const ocultos = destino?.origenesOcultos ?? [];
    return ORIGENES.filter((o) => origenesConCatalogo.has(o) && !ocultos.includes(o));
  }, [origenesConCatalogo, destino]);

  // Si el origen activo no esta entre los visibles para este destino (ej.
  // "Lidia" solo tiene EDIFICIO visible, nunca REPOSTERIA), salta al primer
  // origen que si este disponible en vez de quedarse en una pestana vacia.
  useEffect(() => {
    if (origenesVisibles.length > 0 && !origenesVisibles.includes(origenTab)) {
      setOrigenTab(origenesVisibles[0]);
    }
  }, [origenesVisibles, origenTab]);

  // Tortas se agrupa en 3 bloques por pantalla (Normales, Semi, Especiales -
  // ver A3/A4/A6 del rediseño de despacho), cada uno con su propio color y su
  // propio destino de salto en la barra de categorías. El resto de categorias
  // (Pays, Brazos, Masas, etc.) sigue suelto, una sección por categoría.
  // Los moldes cuadrados (8 Normal/Semi/Semi PIL) se sacan de sus tiers
  // normales en PANTALLA y se juntan en la sección "Cuadradas" junto con las
  // partidas cuadradas 20/25 (con y sin PIL) — ver seccion "Cuadradas" mas
  // abajo. En la boleta impresa esto no cambia: siguen contando dentro de
  // Normales/Semi (ver agruparBoleta.ts, que no se tocó).
  const cuadradoTortaItems: ProductoCatalogo[] = useMemo(() => {
    if (!catalogo) return [];
    const catTortas = catalogo.categorias.find((c) => c.origen === origenTab && c.nombre === "Tortas");
    if (!catTortas) return [];
    const term = sinAcentos(search.trim());
    return catTortas.productos.filter((p) => esCuadrado(p) && (!term || sinAcentos(p.nombre).includes(term)));
  }, [catalogo, search, origenTab]);

  const tierSecciones: Seccion[] = useMemo(() => {
    if (!catalogo) return [];
    const catTortas = catalogo.categorias.find((c) => c.origen === origenTab && c.nombre === "Tortas");
    if (!catTortas || (categoria !== "all" && categoria !== catTortas.id)) return [];
    const term = sinAcentos(search.trim());
    const productosFiltrados = catTortas.productos.filter((p) => !term || sinAcentos(p.nombre).includes(term));

    return TIER_ORDEN.map((tier) => {
      const productos = productosFiltrados
        .filter((p) => p.variante && VARIANTE_TIER[p.variante] === tier && !esCuadrado(p))
        .sort(
          (a, b) =>
            (VARIANTE_PRIORIDAD_PANTALLA[a.variante ?? ""] ?? 99) -
              (VARIANTE_PRIORIDAD_PANTALLA[b.variante ?? ""] ?? 99) ||
            (a.tamanioOrden ?? 99) - (b.tamanioOrden ?? 99) ||
            a.nombre.localeCompare(b.nombre)
        );
      return {
        id: `torta-tier-${tier}`,
        titulo: TIER_TITULO_PANTALLA[tier],
        productos,
        color: TIER_COLOR[tier],
      };
    }).filter((s) => s.productos.length > 0);
  }, [catalogo, categoria, search, origenTab]);

  const otrasSecciones: Seccion[] = useMemo(() => {
    if (!catalogo) return [];
    const catsDelOrigen = catalogo.categorias.filter(
      (c) => c.origen === origenTab && c.nombre !== "Tortas" && c.nombre !== "Cuadradas"
    );
    const cats = categoria === "all" ? catsDelOrigen : catsDelOrigen.filter((c) => c.id === categoria);
    const term = sinAcentos(search.trim());

    const resultado: Seccion[] = [];
    for (const cat of cats) {
      const productosFiltrados = cat.productos.filter((p) => !term || sinAcentos(p.nombre).includes(term));
      if (productosFiltrados.length === 0) continue;
      resultado.push({ id: cat.id, titulo: cat.nombre, productos: productosFiltrados, color: "neutro" });
    }

    // "Cuadradas": junta sus propios productos (si el destino los tiene) con
    // los moldes cuadrados sacados de Normales/Semi. Se calcula aparte (no
    // como una categoria mas del loop de arriba) para que no desaparezca
    // cuando el destino no tiene ninguna partida cuadrada propia incluida
    // pero si tiene algun molde cuadrado.
    const catCuadradas = catalogo.categorias.find((c) => c.origen === origenTab && c.nombre === "Cuadradas");
    if (categoria === "all" || categoria === catCuadradas?.id) {
      const propiasCuadradas = catCuadradas
        ? catCuadradas.productos.filter((p) => !term || sinAcentos(p.nombre).includes(term))
        : [];
      const combinadas = [...propiasCuadradas, ...cuadradoTortaItems].sort(
        (a, b) => (a.tamanioOrden ?? 99) - (b.tamanioOrden ?? 99) || a.nombre.localeCompare(b.nombre)
      );
      if (combinadas.length > 0) {
        resultado.unshift({ id: catCuadradas?.id ?? "cuadradas-virtual", titulo: "Cuadradas", productos: combinadas, color: "neutro" });
      }
    }

    return resultado;
  }, [catalogo, categoria, search, origenTab, cuadradoTortaItems]);

  const secciones: Seccion[] = useMemo(
    () => [...tierSecciones, ...otrasSecciones],
    [tierSecciones, otrasSecciones]
  );

  function registrarSectionRef(id: string, el: HTMLElement | null) {
    sectionRefs.current[id] = el;
  }

  function saltarASeccion(id: string) {
    const el = sectionRefs.current[id];
    if (!el) return;
    const top = el.getBoundingClientRect().top + window.scrollY - OFFSET_SCROLL;
    window.scrollTo({ top, behavior: "smooth" });
  }

  // Mientras se baja en la página, la barra fija de arriba (Inicio/Despacho/
  // Historial) se reemplaza por la barra de categorías; al volver cerca del
  // tope, reaparece la barra normal. También se resalta la sección visible.
  useEffect(() => {
    if (!destino) return;
    let frame = 0;
    function medir() {
      const sentinel = sentinelRef.current;
      setBarraFija(sentinel ? sentinel.getBoundingClientRect().top < 0 : false);

      // Si ya se llegó al fondo de la página, la última sección no siempre
      // alcanza a cruzar el umbral (no hay más contenido abajo para
      // empujarla) — en ese caso se resalta igual como "activa".
      const alFondo = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2;
      let actual: string | null = null;
      for (const s of secciones) {
        const el = sectionRefs.current[s.id];
        if (!el) continue;
        if (el.getBoundingClientRect().top - OFFSET_SCROLL <= 0) actual = s.id;
      }
      if (alFondo && secciones.length > 0) actual = secciones[secciones.length - 1].id;
      setSeccionActivaId(actual);
    }
    function onScroll() {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        medir();
      });
    }
    medir();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [destino, secciones]);

  useEffect(() => {
    if (!destino || !barraFija || secciones.length === 0) {
      setOverride(null);
      return;
    }
    // Sincroniza el contenido de la barra fija de NavBar con la sección
    // visible actual: es la forma prevista de "portar" UI hacia ese slot
    // compartido (ver TopBarOverrideContext), no estado derivado local.
    setOverride(
      <div className="flex w-full gap-2 overflow-x-auto px-4 py-2.5 sm:px-6">
        {secciones.map((s) => {
          const active = seccionActivaId === s.id;
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => saltarASeccion(s.id)}
              className={`shrink-0 whitespace-nowrap rounded-full px-4 py-2.5 text-sm font-bold transition-colors duration-150 active:scale-95 ${
                active ? "gradient-btn text-white shadow-btn" : "bg-white text-brown-strong shadow-card"
              }`}
            >
              {s.titulo}
            </button>
          );
        })}
      </div>
    );
    return () => setOverride(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [destino, barraFija, secciones, seccionActivaId]);

  function setProductQty(productId: string, value: number) {
    setQty((prev) => ({ ...prev, [productId]: value }));
  }

  function handleClearQuantities() {
    qtySnapshotRef.current = qty;
    setQty({});
    setToast({
      message: "Cantidades borradas",
      actionLabel: "Deshacer",
      onAction: () => setQty(qtySnapshotRef.current),
    });
  }

  function handleOpenSummary() {
    const faltantes: string[] = [];
    if (!despachadorId) faltantes.push("un despachador");
    if (!choferId) faltantes.push("un chofer");
    if (modoAdmin && !fechaBackdate) faltantes.push("la fecha real del despacho");
    if (faltantes.length > 0) {
      setSeleccionWarning(`Elige ${faltantes.join(" y ")} antes de continuar.`);
      return;
    }
    setSeleccionWarning(null);
    setError(null);
    setShowSummary(true);
  }

  async function handleConfirmSave(despachadorPin: string, choferPin: string) {
    if (!destino || (itemsSeleccionados.length === 0 && !hasExtraOPorciones) || !despachadorId || !choferId) return;
    setGuardando(true);
    setError(null);
    try {
      const res = await fetch("/api/despachos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          destinoId: destino.id,
          despachadorId,
          despachadorPin: !modoAdmin && pinDespachadorActivo ? despachadorPin : undefined,
          choferId,
          choferPin: !modoAdmin && pinChoferActivo ? choferPin : undefined,
          correccionDeId: corrigiendoId || undefined,
          fechaHora: modoAdmin ? new Date(fechaBackdate).toISOString() : undefined,
          items: itemsSeleccionados.map((it) => ({ productoId: it.productoId, cantidad: it.cantidad })),
          extra:
            destino.extraActivo && extraMontoNum !== null ? { monto: extraMontoNum, nota: extraNota.trim() } : undefined,
          porciones: destino.porcionesActivo && porcionesNum !== null ? porcionesNum : undefined,
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "No se pudo guardar el despacho");
      }
      const data = await res.json();
      router.push(`/despachos/${data.id}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error desconocido");
      setGuardando(false);
    }
  }

  if (!cargandoDestinos && destinos.length === 0) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-3 px-6 py-16 text-center">
        <MapPin size={40} className="text-orange-700" />
        <p className="font-heading text-lg font-bold text-brown-strong">
          Todavía no hay lugares creados
        </p>
        <p className="text-sm font-semibold text-brown-soft">
          Crea un lugar de destino para empezar a registrar despachos.
        </p>
        <Link
          href="/admin"
          className="gradient-btn mt-2 flex h-[52px] items-center justify-center rounded-2xl px-6 text-base font-bold text-white shadow-btn active:scale-95"
        >
          Ir al panel
        </Link>
      </div>
    );
  }

  if (!cargandoDespachadores && despachadores.length === 0) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-3 px-6 py-16 text-center">
        <UserRound size={40} className="text-orange-700" />
        <p className="font-heading text-lg font-bold text-brown-strong">
          Todavía no hay despachadores registrados
        </p>
        <p className="text-sm font-semibold text-brown-soft">
          Agrega al menos un despachador desde el panel para poder despachar.
        </p>
        <Link
          href="/admin"
          className="gradient-btn mt-2 flex h-[52px] items-center justify-center rounded-2xl px-6 text-base font-bold text-white shadow-btn active:scale-95"
        >
          Ir al panel
        </Link>
      </div>
    );
  }

  if (!cargandoChoferes && choferes.length === 0) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-3 px-6 py-16 text-center">
        <Truck size={40} className="text-orange-700" />
        <p className="font-heading text-lg font-bold text-brown-strong">
          Todavía no hay choferes registrados
        </p>
        <p className="text-sm font-semibold text-brown-soft">
          Agrega al menos un chofer desde el panel para poder despachar.
        </p>
        <Link
          href="/admin"
          className="gradient-btn mt-2 flex h-[52px] items-center justify-center rounded-2xl px-6 text-base font-bold text-white shadow-btn active:scale-95"
        >
          Ir al panel
        </Link>
      </div>
    );
  }

  // Carga con fecha anterior: pantalla bloqueada hasta confirmar sesion
  // admin valida y el interruptor encendido. Nadie mas puede ver ni usar
  // esta variante de la pantalla, aunque adivine el parametro admin=1.
  if (modoAdmin && (adminSesionValida === null || (adminSesionValida && permitirCarga === null))) {
    return <div className="flex-1 px-4 py-10 text-center text-sm font-semibold text-brown-soft">Verificando…</div>;
  }
  if (modoAdmin && adminSesionValida === false) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-3 px-6 py-16 text-center">
        <Lock size={40} className="text-orange-700" />
        <p className="font-heading text-lg font-bold text-brown-strong">Esta pantalla requiere el panel admin</p>
        <p className="text-sm font-semibold text-brown-soft">
          Entra primero en el panel administrativo (en otra pestaña) y vuelve a abrir este enlace.
        </p>
        <Link
          href="/admin"
          className="gradient-btn mt-2 flex h-[52px] items-center justify-center rounded-2xl px-6 text-base font-bold text-white shadow-btn active:scale-95"
        >
          Ir al panel
        </Link>
      </div>
    );
  }
  if (modoAdmin && permitirCarga === false) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-3 px-6 py-16 text-center">
        <Lock size={40} className="text-orange-700" />
        <p className="font-heading text-lg font-bold text-brown-strong">
          La carga con fecha anterior está apagada
        </p>
        <p className="text-sm font-semibold text-brown-soft">
          Actívala en Ajustes (panel administrativo) para usar esta pantalla.
        </p>
        <Link
          href="/admin"
          className="gradient-btn mt-2 flex h-[52px] items-center justify-center rounded-2xl px-6 text-base font-bold text-white shadow-btn active:scale-95"
        >
          Ir al panel
        </Link>
      </div>
    );
  }

  // --- Paso 1: elegir lugar ---
  if (!destino) {
    return (
      <div className="flex-1 px-4 py-5 sm:px-6">
        <p className="mb-1 text-sm font-extrabold uppercase tracking-wide text-orange-700">
          Paso 1 de 3
        </p>
        <h2 className="mb-4 font-heading text-xl font-bold text-brown-strong">
          ¿A qué lugar vas a despachar?
        </h2>
        {cargandoDestinos && <p className="text-sm font-semibold text-brown-soft">Cargando…</p>}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
          {destinos.map((d) => (
            <button
              key={d.id}
              type="button"
              onClick={() => elegirDestino(d)}
              disabled={cargandoCatalogo}
              className="flex min-h-[96px] flex-col items-center justify-center gap-2 rounded-[20px] bg-white p-4 text-center shadow-card transition-transform duration-150 active:scale-95 disabled:opacity-50"
            >
              <MapPin size={24} className="text-orange-700" />
              <span className="font-heading text-sm font-bold text-brown-strong">{d.nombre}</span>
            </button>
          ))}
        </div>
        {error && <p className="mt-4 font-semibold text-danger-text">{error}</p>}
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col" style={{ paddingBottom: puedeGuardar ? "96px" : "0" }}>
      <div ref={sentinelRef} aria-hidden className="h-px w-full" />
      <div className="px-4 pt-4 sm:px-6">
        {corrigiendoId && (
          <p className="mb-2 rounded-xl bg-peach-light px-3 py-2 text-xs font-bold text-danger-text">
            Corrigiendo el despacho anulado. Cambia solo lo que estaba mal y confirma.
          </p>
        )}
        {modoAdmin && (
          <p className="mb-2 flex items-center gap-1.5 rounded-xl bg-peach-light px-3 py-2 text-xs font-bold text-danger-text">
            <Lock size={14} /> Modo administrador: carga de despacho con fecha anterior. No pide PIN.
          </p>
        )}
        <div className="flex items-center justify-between gap-3 rounded-2xl bg-peach-soft px-4 py-3">
          <div className="min-w-0">
            <p className="text-xs font-extrabold uppercase tracking-wide text-orange-700">Destino</p>
            <p className="truncate font-heading text-base font-bold text-brown-strong">{destino.nombre}</p>
          </div>
          <button
            type="button"
            onClick={requestChangePlace}
            className="flex shrink-0 items-center gap-1.5 rounded-xl bg-white px-3.5 py-2.5 text-sm font-bold text-orange-700 shadow-card active:scale-95"
          >
            <ArrowLeftRight size={16} />
            Cambiar
          </button>
        </div>

        {esInterno && (
          <p className="mt-2 rounded-xl bg-success-bg px-3 py-2 text-xs font-bold text-success-text">
            Destino interno: no se cobra, solo se registra la cantidad de cada producto.
          </p>
        )}

        {modoAdmin && (
          <div className="mt-3">
            <label className="mb-1 flex items-center gap-1.5 text-sm font-bold text-brown-soft">
              <CalendarClock size={16} /> Fecha y hora real del despacho
            </label>
            <input
              type="datetime-local"
              value={fechaBackdate}
              max={nowForDatetimeInput()}
              onChange={(e) => setFechaBackdate(e.target.value)}
              className="h-12 w-full rounded-2xl border-2 border-border-soft bg-white px-3 text-base font-semibold focus:border-orange-700 focus:outline-none"
            />
          </div>
        )}

        <div className="mt-3 flex items-center justify-between gap-2">
          <p className="flex items-center gap-1.5 text-sm font-bold text-brown-soft">
            <UserRound size={16} /> Despachador
          </p>
          {hasQty && (
            <button
              type="button"
              onClick={handleClearQuantities}
              className="flex items-center gap-1 text-sm font-bold text-danger-text active:scale-95"
            >
              <Eraser size={14} /> Limpiar
            </button>
          )}
        </div>
        <div className="mt-1.5 flex flex-wrap gap-2">
          {despachadores.map((p) => {
            const active = despachadorId === p.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  setSeleccionWarning(null);
                  setDespachadorId(p.id);
                }}
                className={`rounded-full px-4 py-2 text-sm font-bold transition-colors duration-150 active:scale-95 ${
                  active ? "gradient-btn text-white shadow-btn" : "bg-white text-brown-strong shadow-card"
                }`}
              >
                {p.nombre}
              </button>
            );
          })}
        </div>

        <p className="mt-3 flex items-center gap-1.5 text-sm font-bold text-brown-soft">
          <Truck size={16} /> Chofer
        </p>
        <div className="mt-1.5 flex flex-wrap gap-2">
          {choferes.map((p) => {
            const active = choferId === p.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  setSeleccionWarning(null);
                  setChoferId(p.id);
                }}
                className={`rounded-full px-4 py-2 text-sm font-bold transition-colors duration-150 active:scale-95 ${
                  active ? "gradient-btn text-white shadow-btn" : "bg-white text-brown-strong shadow-card"
                }`}
              >
                {p.nombre}
              </button>
            );
          })}
        </div>

        {seleccionWarning && (
          <p className="mt-2 rounded-xl bg-peach-light px-3 py-2 text-xs font-bold text-danger-text">
            {seleccionWarning}
          </p>
        )}

        {!esInterno && destino.extraActivo && (
          <div className="mt-3 rounded-2xl border-2 border-dashed border-orange-700 bg-white p-3">
            <p className="mb-2 text-sm font-bold text-brown-soft">Extra</p>
            <div className="flex gap-2">
              <div className="flex h-12 w-28 shrink-0 items-center rounded-xl border-2 border-border-soft bg-white px-3">
                <span className="mr-1 text-sm font-bold text-brown-soft">Bs</span>
                <input
                  type="text"
                  inputMode="decimal"
                  placeholder="0.00"
                  value={extraMontoTexto}
                  onChange={(e) => setExtraMontoTexto(e.target.value)}
                  className="w-full text-base font-semibold focus:outline-none"
                />
              </div>
              <input
                type="text"
                placeholder="Nota (ej. perlas)"
                value={extraNota}
                onChange={(e) => setExtraNota(e.target.value)}
                className="h-12 flex-1 rounded-xl border-2 border-border-soft bg-white px-3 text-base font-semibold focus:border-orange-700 focus:outline-none"
              />
            </div>
          </div>
        )}

        {!esInterno && destino.porcionesActivo && (
          <div className="mt-3 rounded-2xl border-2 border-dashed border-orange-700 bg-white p-3">
            <p className="mb-2 text-sm font-bold text-brown-soft">Porciones</p>
            <div className="flex items-center gap-3">
              <input
                type="text"
                inputMode="numeric"
                placeholder="Cantidad"
                value={porcionesTexto}
                onChange={(e) => setPorcionesTexto(e.target.value.replace(/[^0-9]/g, ""))}
                className="h-12 w-32 rounded-xl border-2 border-border-soft bg-white px-3 text-base font-semibold focus:border-orange-700 focus:outline-none"
              />
              {porcionesMontoNum !== null && (
                <span className="text-sm font-bold text-brown-soft">
                  {porcionesNum} x {formatBs(precioPorPorcion)} = {formatBs(porcionesMontoNum)}
                </span>
              )}
            </div>
          </div>
        )}

        <div className="relative mt-4">
          <Search size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-brown-soft" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar producto..."
            className="h-12 w-full rounded-2xl border-2 border-border-soft bg-white pl-11 pr-4 text-base font-semibold text-foreground focus:border-orange-700 focus:outline-none"
          />
        </div>

        {origenesVisibles.length > 1 && (
          <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
            {origenesVisibles.map((o) => {
              const active = origenTab === o;
              return (
                <button
                  key={o}
                  type="button"
                  onClick={() => {
                    setOrigenTab(o);
                    setCategoria("all");
                  }}
                  className={`shrink-0 whitespace-nowrap rounded-full px-4 py-2.5 text-sm font-bold transition-colors duration-150 active:scale-95 ${
                    active ? "gradient-btn text-white shadow-btn" : "bg-white text-brown-strong shadow-card"
                  }`}
                >
                  {ORIGEN_LABEL[o]}
                </button>
              );
            })}
          </div>
        )}

        <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setCategoria("all")}
            className={`shrink-0 whitespace-nowrap rounded-full px-4 py-2.5 text-sm font-bold transition-colors duration-150 active:scale-95 ${
              categoria === "all"
                ? "gradient-btn text-white shadow-btn"
                : "bg-white text-brown-strong shadow-card"
            }`}
          >
            Todos
          </button>
          {catalogo?.categorias.filter((cat) => cat.origen === origenTab).map((cat) => {
            const Icon = getCategoryIcon(cat.nombre);
            const active = categoria === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategoria(cat.id)}
                className={`flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-4 py-2.5 text-sm font-bold transition-colors duration-150 active:scale-95 ${
                  active ? "gradient-btn text-white shadow-btn" : "bg-white text-brown-strong shadow-card"
                }`}
              >
                <Icon size={16} />
                {cat.nombre}
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex-1 space-y-4 px-4 py-4 sm:px-6">
        {cargandoCatalogo && (
          <p className="py-10 text-center text-sm font-semibold text-brown-soft">Cargando catálogo…</p>
        )}

        {!cargandoCatalogo && secciones.length === 0 && (
          <p className="py-10 text-center text-sm font-semibold text-brown-soft">
            {search
              ? "No encontramos productos con ese nombre."
              : "Este lugar no tiene productos todavía."}
          </p>
        )}

        {tierSecciones.length > 0 && (
          <div className="grid grid-cols-1 gap-4 min-[900px]:grid-cols-3 min-[900px]:items-start">
            {tierSecciones.map((s) => (
              <TierColumnSection
                key={s.id}
                sectionRef={(el) => registrarSectionRef(s.id, el)}
                label={s.titulo}
                color={s.color}
                products={s.productos}
                esInterno={esInterno}
                qty={qty}
                onQtyChange={setProductQty}
                onOpenKeypad={setProductoTeclado}
              />
            ))}
          </div>
        )}

        {otrasSecciones.map((s) => (
          <GenericCategorySection
            key={s.id}
            sectionRef={(el) => registrarSectionRef(s.id, el)}
            label={s.titulo}
            products={s.productos}
            esInterno={esInterno}
            qty={qty}
            onQtyChange={setProductQty}
            onOpenKeypad={setProductoTeclado}
          />
        ))}
      </div>

      {puedeGuardar && (
        <div className="fixed inset-x-0 bottom-16 z-40 border-t border-border-soft bg-white shadow-[0_-8px_24px_rgba(46,42,38,0.1)] md:bottom-0">
          <div className="mx-auto flex max-w-4xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
            <div className="leading-tight">
              <span className="block text-xs font-extrabold uppercase tracking-wide text-brown-soft">
                {productCount} producto{productCount === 1 ? "" : "s"} · {unitCount} unidad{unitCount === 1 ? "" : "es"}
              </span>
              {total !== null && (
                <strong className="font-heading text-xl font-extrabold text-terracotta-dark">
                  {formatBs(total)}
                </strong>
              )}
            </div>
            <button
              type="button"
              onClick={handleOpenSummary}
              className="gradient-btn flex h-[52px] items-center justify-center rounded-2xl px-6 text-base font-bold text-white shadow-btn active:scale-95"
            >
              Ver resumen
            </button>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={showPlaceConfirm}
        icon={<ArrowLeftRight size={20} />}
        title="¿Qué hacemos con las cantidades?"
        message="Ya marcaste cantidades para este lugar. Puedes mantenerlas o empezar de nuevo."
        actions={[
          {
            label: "Mantener cantidades",
            variant: "primary",
            onClick: () => {
              setShowPlaceConfirm(false);
              setDestinoId(null);
              setCatalogo(null);
            },
          },
          {
            label: "Limpiar y cambiar",
            variant: "danger",
            onClick: () => {
              setQty({});
              setShowPlaceConfirm(false);
              setDestinoId(null);
              setCatalogo(null);
            },
          },
          { label: "Cancelar", variant: "secondary", onClick: () => setShowPlaceConfirm(false) },
        ]}
      />

      <DispatchSummaryModal
        open={showSummary}
        placeName={destino.nombre}
        despachadorNombre={despachadores.find((p) => p.id === despachadorId)?.nombre ?? ""}
        choferNombre={choferes.find((p) => p.id === choferId)?.nombre ?? ""}
        pedirPinDespachador={!modoAdmin && pinDespachadorActivo}
        pedirPinChofer={!modoAdmin && pinChoferActivo}
        items={itemsSeleccionados}
        total={total}
        extra={destino.extraActivo && extraMontoNum !== null ? { monto: extraMontoNum, nota: extraNota.trim() } : null}
        porciones={destino.porcionesActivo && porcionesNum !== null ? { cantidad: porcionesNum, monto: porcionesMontoNum! } : null}
        guardando={guardando}
        error={error}
        onConfirm={handleConfirmSave}
        onClose={() => setShowSummary(false)}
      />

      <CantidadModal
        open={productoTeclado !== null}
        nombre={productoTeclado ? nombreBoton(productoTeclado) : ""}
        value={productoTeclado ? (qty[productoTeclado.id] ?? 0) : 0}
        etiqueta={productoTeclado?.vendidoPorGramo ? "Escribe los gramos" : undefined}
        onConfirm={(valor) => {
          if (productoTeclado) setProductQty(productoTeclado.id, valor);
          setProductoTeclado(null);
        }}
        onClose={() => setProductoTeclado(null)}
      />

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}

function GenericCategorySection({
  label,
  products,
  esInterno,
  qty,
  onQtyChange,
  onOpenKeypad,
  sectionRef,
}: {
  label: string;
  products: ProductoCatalogo[];
  esInterno: boolean;
  qty: Record<string, number>;
  onQtyChange: (productId: string, value: number) => void;
  onOpenKeypad: (producto: ProductoCatalogo) => void;
  sectionRef?: (el: HTMLElement | null) => void;
}) {
  return (
    <section ref={sectionRef}>
      <h2 className="mb-2 px-1 font-heading text-base font-bold text-brown-strong">{label}</h2>
      <div className="grid grid-cols-2 gap-2 min-[500px]:grid-cols-3 min-[700px]:grid-cols-4 min-[1000px]:grid-cols-5 min-[1400px]:grid-cols-6">
        {products.map((p) => (
          <ProductCard
            key={p.id}
            producto={p}
            cantidad={qty[p.id] ?? 0}
            esInterno={esInterno}
            onChange={(val) => onQtyChange(p.id, val)}
            onOpenKeypad={() => onOpenKeypad(p)}
          />
        ))}
      </div>
    </section>
  );
}

// Columna de un grupo de "Tortas" (Normales/Semi/Especiales): en celular y
// tablet vertical es un bloque normal a todo el ancho; desde 900px queda
// lado a lado con las otras dos columnas (ver el grid que la envuelve en
// DespachoPageInner), con su propio color de fondo para reconocerla sin leer.
const TIER_WRAPPER_BG: Record<ColorGrupo, string> = {
  normales: "bg-cream-soft",
  semi: "bg-peach-light",
  especiales: "bg-terracotta-soft",
  neutro: "bg-white",
};

function TierColumnSection({
  label,
  color,
  products,
  esInterno,
  qty,
  onQtyChange,
  onOpenKeypad,
  sectionRef,
}: {
  label: string;
  color: ColorGrupo;
  products: ProductoCatalogo[];
  esInterno: boolean;
  qty: Record<string, number>;
  onQtyChange: (productId: string, value: number) => void;
  onOpenKeypad: (producto: ProductoCatalogo) => void;
  sectionRef?: (el: HTMLElement | null) => void;
}) {
  return (
    <section ref={sectionRef} className={`rounded-[20px] p-2 shadow-card ${TIER_WRAPPER_BG[color]}`}>
      <h2 className="mb-2 px-1 font-heading text-base font-bold text-brown-strong">{label}</h2>
      <div className="grid grid-cols-3 gap-1.5 min-[600px]:grid-cols-4 min-[900px]:grid-cols-1 min-[1300px]:grid-cols-2">
        {products.map((p) => (
          <ProductCard
            key={p.id}
            producto={p}
            cantidad={qty[p.id] ?? 0}
            esInterno={esInterno}
            grupo={color}
            onChange={(val) => onQtyChange(p.id, val)}
            onOpenKeypad={() => onOpenKeypad(p)}
          />
        ))}
      </div>
    </section>
  );
}
