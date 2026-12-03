import { ORNOVA_SYMBOL_MARKUP } from "@/lib/constants/ornova-symbol";

type Props = { className?: string };

export const ORNOVA_BRAND_MARKUP = `${ORNOVA_SYMBOL_MARKUP}
  <span class="ornova-script-wordmark">ornova</span>
  <span class="ornova-english-motto">more than metal, this is my design.</span>
`;

export function OrnovaSymbol({ className }: Props) {
  return <span className={className} aria-hidden="true" dangerouslySetInnerHTML={{ __html: ORNOVA_SYMBOL_MARKUP }} />;
}

export function OrnovaBrandMark({ className }: Props) {
  return (
    <div
      className={className ? `ornova-brand-mark ${className}` : "ornova-brand-mark"}
      role="img"
      aria-label="نشان اُرنوا؛ more than metal, this is my design."
      dangerouslySetInnerHTML={{ __html: ORNOVA_BRAND_MARKUP }}
    />
  );
}
