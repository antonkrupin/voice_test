export const prepareTemplate = ({
  researchTemplate = '',
  resolutionTemplate = '',
}: {
  researchTemplate: string;
  resolutionTemplate: string;
}) => {
  let slotCounter = 0;
  const nextSlot = () => `{{${++slotCounter}}}`;

  // 1. Разметка поля обследования (researchTemplate)
  let numberedResearch = String(researchTemplate)
    .replace(
      /((?:Правая|Левая)\s+молочная\s+железа:\s*)ASR\b/gi,
      (_, prefix: string) => `${prefix}${nextSlot()}`
    )
    .replace(
      /(Кальцинаты:\s*)не определяются,\s*единичные мелкие,\s*множественные\s*\.+/gi,
      (_, prefix: string) => `${prefix}${nextSlot()}.`
    )
    .replace(
      /(по сравнению с маммографией от)[ \t]*$/gm,
      (_, prefix: string) => `${prefix} ${nextSlot()}`
    );

  // 2. Разметка поля заключения (resolutionTemplate) — продолжает нумерацию слотов!
  let numberedResolution = String(resolutionTemplate)
    .replace(
      /(Rg-\s*картина может соответствовать\s+)[\s\S]*?(?=\s*Правая молочная железа\s+BI-RADS)/i,
      (_, prefix: string) => `${prefix}${nextSlot()}. `
    )
    .replace(
      /((?:Правая|Левая)\s+молочная\s+железа\s+BI-RADS)\s*\./gi,
      (_, prefix: string) => `${prefix} ${nextSlot()}.`
    );

  return { numberedResearch, numberedResolution };
};

export const assembleResult = ({
  numberedResearch,
  numberedResolution,
  parsed,
}: {
  numberedResearch: string;
  numberedResolution: string;
  parsed: { slots: Record<string, string>; pathology: string; resolution: string };
}) => {
  const slots = parsed.slots && typeof parsed.slots === 'object' ? parsed.slots : {};

  const fillSlots = (text: string) =>
    String(text || '').replace(/\{\{(\d+)\}\}/g, (_match: string, slotNum: string) => {
      const val = slots[slotNum];
      if (val !== undefined && val !== null && String(val).trim() !== '') {
        return String(val).trim();
      }
      return _match;
    });

  // Сборка основного обследования
  let assembledResearch = fillSlots(numberedResearch)
    .replace(
      /^.*Архив исследован\s*[–-]\s*без отрицательной динамики по сравнению с маммографией от\s*\{\{\d+\}\}[ \t]*\n?/gm,
      ''
    )
    .replace(/\s*\{\{\d+\}\}/g, '')
    .replace(/\n{2,}/g, '\n')
    .trim();

  if (parsed.pathology && String(parsed.pathology).trim() !== '') {
    assembledResearch += `\nДополнительно: ${String(parsed.pathology).trim()}`;
  }

  // Сборка заключения
  let rawResolution = fillSlots(numberedResolution)
    .replace(/\s*\{\{\d+\}\}/g, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  return { assembledResearch, rawResolution };
};