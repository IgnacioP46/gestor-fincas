import { FAQS } from "@/lib/site";

// Preguntas frecuentes visibles + datos estructurados FAQPage (Google y buscadores de IA)
export default function FaqSection() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: FAQS.map((f) => ({
      "@type": "Question",
      name: f.q,
      acceptedAnswer: { "@type": "Answer", text: f.a },
    })),
  };
  return (
    <section
      className="mx-auto max-w-4xl px-4 py-14 sm:px-6 lg:px-8"
      aria-labelledby="faq"
    >
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <h2 id="faq" className="text-2xl font-bold text-[#263F47] sm:text-3xl">
        Preguntas frecuentes
      </h2>
      <div className="mt-6 divide-y divide-[#CBD0D3] rounded-xl border border-[#CBD0D3]">
        {FAQS.map((f) => (
          <details key={f.q} className="group p-4 sm:p-5">
            <summary className="cursor-pointer list-none font-semibold text-[#263F47] marker:hidden">
              <span className="mr-2 text-[#b8921f] group-open:hidden">+</span>
              <span className="mr-2 hidden text-[#b8921f] group-open:inline">
                −
              </span>
              {f.q}
            </summary>
            <p className="mt-2 text-slate-600">{f.a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
