import type { Faq } from "@/lib/seo";
import { TimeText } from "./clock";

/** Structured data. "<" is escaped so text from HRTC can never close the script tag. */
export function JsonLd({ graph }: { graph: object[] }) {
  const json = JSON.stringify({ "@context": "https://schema.org", "@graph": graph }).replaceAll("<", "\\u003c");
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: json }} />;
}

export function FaqList({ faqs }: { faqs: readonly Faq[] }) {
  return (
    <div className="mt-6 grid items-start gap-4 md:grid-cols-2">
      {faqs.map(([question, answer]) => (
        <div key={question} className="raised rounded-2xl p-5">
          <h3 className="font-bold">{question}</h3>
          <p className="mt-1.5 text-muted"><TimeText>{answer}</TimeText></p>
        </div>
      ))}
    </div>
  );
}
