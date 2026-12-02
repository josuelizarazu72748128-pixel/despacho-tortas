import DetalleDespachoClient from "@/components/DetalleDespachoClient";

export default async function DetalleDespachoPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <DetalleDespachoClient id={id} />;
}
