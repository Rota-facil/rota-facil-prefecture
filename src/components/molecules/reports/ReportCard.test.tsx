import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import ReportCard from "./ReportCard";

test.each([
  [false, false, "Baixar PDF", false],
  [true, false, "Em breve", true],
  [false, true, "Gerando PDF...", true],
] as const)(
  "exibe a ação de exportação %s %s como %s",
  (disabled, loading, label, blocked) => {
    const html = renderToStaticMarkup(
      <ReportCard
        variant="cancelledTrips"
        disabled={disabled}
        loading={loading}
      />,
    );
    const button = html.match(/<button\b[^>]*>[\s\S]*?<\/button>/)?.[0] ?? "";

    expect(html).toContain(">Viagens canceladas</h2>");
    expect(button).toContain(`>${label}</button>`);
    expect(button.includes('disabled=""')).toBe(blocked);
  },
);
