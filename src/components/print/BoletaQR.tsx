"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";

// Base fija de produccion (no window.location.origin): la boleta debe abrir
// siempre el despacho real en el sistema, incluso si se genero en preview/local.
const BASE_URL = "https://despacho-tortas.vercel.app";

// QR generado en el navegador (libreria "qrcode", sin servicios externos),
// negro puro y con poco margen para que salga nitido en la termica.
export default function BoletaQR({ despachoId, codigo }: { despachoId: string; codigo: string }) {
  const [dataUrl, setDataUrl] = useState<string | null>(null);

  useEffect(() => {
    let vigente = true;
    QRCode.toDataURL(`${BASE_URL}/despachos/${despachoId}`, {
      margin: 1,
      scale: 6,
      color: { dark: "#000000", light: "#ffffff" },
    })
      .then((url) => {
        if (vigente) setDataUrl(url);
      })
      .catch(() => {});
    return () => {
      vigente = false;
    };
  }, [despachoId]);

  if (!dataUrl) return null;

  return (
    <div className="ticket-qr">
      {/* eslint-disable-next-line @next/next/no-img-element -- data: URL generado en el cliente, no una imagen optimizable por next/image */}
      <img src={dataUrl} alt="" className="ticket-qr-img" />
      <p className="ticket-qr-codigo">{codigo}</p>
    </div>
  );
}
