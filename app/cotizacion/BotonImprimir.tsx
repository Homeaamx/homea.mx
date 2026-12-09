"use client";

// Imprimir / guardar como PDF la cotización preliminar: el navegador hace el
// PDF (sin dependencia de generación en el servidor). Con `titulo`, ese es el
// nombre que el navegador propone para el PDF ("Cotización HOMEA D14").
export default function BotonImprimir({ titulo }: { titulo?: string }) {
  return (
    <button
      type="button"
      className="btn btn-ghost"
      onClick={() => {
        const antes = document.title;
        if (titulo) document.title = titulo;
        window.print();
        document.title = antes;
      }}
    >
      Imprimir o guardar PDF
    </button>
  );
}
