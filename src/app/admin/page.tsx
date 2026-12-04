"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Lock, LogOut, ArrowLeft } from "lucide-react";
import Lugares from "@/components/admin/Lugares";
import Precios from "@/components/admin/Precios";
import Productos from "@/components/admin/Productos";
import Categorias from "@/components/admin/Categorias";
import Listas from "@/components/admin/Listas";
import Personas from "@/components/admin/Personas";
import Ajustes from "@/components/admin/Ajustes";
import ReporteCuenta from "@/components/admin/ReporteCuenta";
import Pagos from "@/components/admin/Pagos";

type Tab =
  | "lugares"
  | "precios"
  | "productos"
  | "categorias"
  | "listas"
  | "choferes"
  | "despachadores"
  | "reportes"
  | "pagos"
  | "ajustes";

const TABS: { id: Tab; label: string }[] = [
  { id: "lugares", label: "Lugares" },
  { id: "precios", label: "Precios" },
  { id: "productos", label: "Productos" },
  { id: "categorias", label: "Categorías" },
  { id: "listas", label: "Listas" },
  { id: "choferes", label: "Choferes" },
  { id: "despachadores", label: "Despachadores" },
  { id: "reportes", label: "Cuentas" },
  { id: "pagos", label: "Pagos" },
  { id: "ajustes", label: "Ajustes" },
];

const IDLE_LIMITE_MS = 5 * 60 * 1000; // 5 minutos sin uso

export default function AdminPage() {
  const [verificando, setVerificando] = useState(true);
  const [autenticado, setAutenticado] = useState(false);
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>("lugares");
  const idleTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const salir = useCallback(async () => {
    await fetch("/api/admin/logout", { method: "POST" }).catch(() => {});
    setAutenticado(false);
    setPassword("");
  }, []);

  // Sesión que se cierra sola a los 5 minutos sin uso (actividad en pantalla).
  useEffect(() => {
    if (!autenticado) return;

    function reiniciarTimer() {
      if (idleTimer.current) clearTimeout(idleTimer.current);
      idleTimer.current = setTimeout(() => {
        salir();
      }, IDLE_LIMITE_MS);
    }

    const eventos = ["mousedown", "mousemove", "keydown", "touchstart", "scroll"];
    eventos.forEach((e) => window.addEventListener(e, reiniciarTimer));
    reiniciarTimer();

    return () => {
      eventos.forEach((e) => window.removeEventListener(e, reiniciarTimer));
      if (idleTimer.current) clearTimeout(idleTimer.current);
    };
  }, [autenticado, salir]);

  // Al salir de la pantalla del panel (cerrar pestaña o navegar fuera), se cierra la sesión.
  useEffect(() => {
    if (!autenticado) return;
    return () => {
      fetch("/api/admin/logout", { method: "POST" }).catch(() => {});
    };
  }, [autenticado]);

  useEffect(() => {
    fetch("/api/admin/sesion")
      .then((r) => r.json())
      .then((d) => setAutenticado(Boolean(d.autenticado)))
      .finally(() => setVerificando(false));
  }, []);

  async function entrar(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const res = await fetch("/api/admin/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password }),
    });
    if (res.ok) {
      setAutenticado(true);
    } else {
      setError("Contraseña incorrecta");
    }
  }

  if (verificando) {
    return <main className="flex-1 px-4 py-6 text-brown-soft">Cargando…</main>;
  }

  if (!autenticado) {
    return (
      <main className="flex-1 flex flex-col items-center justify-center px-4 py-10">
        <div className="mb-6 flex h-16 w-16 items-center justify-center rounded-full bg-peach-soft text-orange-700">
          <Lock size={28} />
        </div>
        <h1 className="text-2xl font-extrabold text-terracotta-dark mb-1">Panel administrativo</h1>
        <p className="mb-6 text-sm font-semibold text-brown-soft">Ingresa la contraseña para continuar</p>
        <form onSubmit={entrar} className="w-full max-w-xs flex flex-col gap-3">
          <input
            type="password"
            placeholder="Contraseña"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="h-[52px] rounded-2xl border-2 border-border-soft bg-white px-4 text-center text-xl font-bold tracking-widest focus:border-orange-700 focus:outline-none"
            autoFocus
          />
          {error && <p className="text-danger-text text-sm font-medium text-center">{error}</p>}
          <button
            type="submit"
            className="gradient-btn h-[52px] rounded-2xl text-base font-bold text-white shadow-btn active:scale-95"
          >
            Entrar
          </button>
          <Link href="/despacho" className="mt-2 flex items-center justify-center gap-1 text-center font-semibold text-orange-700">
            <ArrowLeft size={16} /> Volver al despacho
          </Link>
        </form>
      </main>
    );
  }

  return (
    <main className="flex-1 px-4 py-6 pb-10">
      <div className="flex items-center justify-between mb-4 gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-terracotta-dark">Panel administrativo</h1>
          <p className="text-sm font-semibold text-brown-soft">
            Lugares, precios, choferes, despachadores y ajustes
          </p>
        </div>
        <button
          onClick={salir}
          className="flex shrink-0 items-center gap-1.5 rounded-xl bg-peach-light px-3 py-2.5 text-sm font-bold text-danger-text active:scale-95"
        >
          <LogOut size={16} /> Cerrar sesión
        </button>
      </div>

      <div className="flex gap-2 mb-6 overflow-x-auto pb-1">
        {TABS.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`shrink-0 rounded-full px-4 py-2 font-semibold text-sm ${
              tab === t.id ? "bg-orange-600 text-white" : "bg-white border border-border-soft text-brown-strong"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === "lugares" && <Lugares />}
      {tab === "precios" && <Precios />}
      {tab === "productos" && <Productos />}
      {tab === "categorias" && <Categorias />}
      {tab === "listas" && <Listas />}
      {tab === "choferes" && <Personas rol="CHOFER" etiqueta="Choferes" />}
      {tab === "despachadores" && <Personas rol="DESPACHADOR" etiqueta="Despachadores" />}
      {tab === "reportes" && <ReporteCuenta />}
      {tab === "pagos" && <Pagos />}
      {tab === "ajustes" && <Ajustes />}
    </main>
  );
}
