// Chrome no respeta "size: 80mm auto" (altura automatica): si alguno de los
// dos valores de @page size no es una longitud concreta, ignora la regla
// entera y cae al tamanio de hoja por defecto de la impresora (ej. Carta),
// ancha y con la boleta larga cortada en una pagina siguiente.
//
// Por eso, justo antes de imprimir, medimos el alto real de la boleta en
// pantalla (forzando un display:block momentaneo, ya que ".ticket" esta
// oculta con "hidden" fuera de @media print) e inyectamos un @page con esa
// altura en milimetros, concreta, para que la hoja mida exactamente lo que
// mide la boleta y salga en una sola tira.
const PX_POR_MM = 96 / 25.4;

export function prepararImpresionTicket(): void {
  const ticket = document.querySelector<HTMLElement>(".ticket");
  if (!ticket) return;

  const displayOriginal = ticket.style.display;
  ticket.style.display = "block";
  const alturaPx = ticket.scrollHeight;
  ticket.style.display = displayOriginal;

  const alturaMm = Math.ceil(alturaPx / PX_POR_MM) + 10; // +10mm de colchon

  let estilo = document.getElementById("page-size") as HTMLStyleElement | null;
  if (!estilo) {
    estilo = document.createElement("style");
    estilo.id = "page-size";
    document.head.appendChild(estilo);
  }
  estilo.textContent = `@page { size: 80mm ${alturaMm}mm; margin: 0; }`;
}
