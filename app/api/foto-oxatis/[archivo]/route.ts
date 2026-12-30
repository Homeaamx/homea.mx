// /api/foto-oxatis/<archivo> — destino de las fotos del sitio anterior
// (/Files/119914/Img/…). proxy.ts reescribe aquí; el visitante no ve esta ruta.
// 301 a la foto vigente del mismo modelo, o 404 (lib/shopify/fotoOxatis.ts).

import { fotoVigente } from "@/lib/shopify/fotoOxatis";

export const runtime = "nodejs";

// El nombre va en la ruta y no en el query: tras el rewrite, request.url sigue
// siendo la dirección vieja.
export async function GET(_request: Request, { params }: { params: Promise<{ archivo: string }> }) {
  const { archivo } = await params;
  try {
    const url = archivo.length <= 200 ? await fotoVigente(archivo) : null;
    // El CDN guarda la respuesta un día: los buscadores piden miles de fotos.
    const cache = { "Cache-Control": "public, max-age=0, s-maxage=86400" };
    if (!url) return new Response(null, { status: 404, headers: cache });
    return new Response(null, { status: 301, headers: { ...cache, Location: url } });
  } catch (error) {
    console.warn(`[foto-oxatis] ${archivo}:`, (error as Error).message);
    // Shopify no contestó: que lo intenten más tarde, sin guardar la respuesta.
    return new Response(null, { status: 503, headers: { "Cache-Control": "no-store", "Retry-After": "3600" } });
  }
}
