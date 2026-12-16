/**
 * Очищает HTML-теги и декодирует HTML-сущности в тексте.
 */
const stripHtml = (text) => {
  return String(text || '')
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&[a-zA-Z]+;/g, '')
    .trim();
};

export const prepareTemplate = ({ researchTemplate = '', resolutionTemplate = '' }) => {
  let slotCounter = 0;
  const nextSlot = () => `{{${++slotCounter}}}`;

  const cleanResearch = stripHtml(researchTemplate);
  const cleanResolution = stripHtml(resolutionTemplate);

  // 1. Разметка поля обследования (researchTemplate)
  let numberedResearch = String(cleanResearch)
    .replace(
      /((?:Правая|Левая)\s+молочная\s+железа:\s*)ASR\b/gi,
      (_, prefix) => `${prefix}${nextSlot()}`
    )
    .replace(
      /(Кальцинаты:\s*)не определяются,\s*единичные мелкие,\s*множественные\s*\.+/gi,
      (_, prefix) => `${prefix}${nextSlot()}.`
    )
    .replace(
      /(по сравнению с маммографией от)[ \t]*$/gm,
      (_, prefix) => `${prefix} ${nextSlot()}`
    );

  // 2. Разметка поля заключения (resolutionTemplate) — продолжает нумерацию слотов!
  let numberedResolution = String(cleanResolution)
    .replace(
      /(Rg-\s*картина может соответствовать\s+)[\s\S]*?(?=\s*Правая молочная железа\s+BI-RADS)/i,
      (_, prefix) => `${prefix}${nextSlot()}. `
    )
    .replace(
      /((?:Правая|Левая)\s+молочная\s+железа\s+BI-RADS)\s*\./gi,
      (_, prefix) => `${prefix} ${nextSlot()}.`
    );

  return { numberedResearch, numberedResolution };
};

export const assembleResult = ({ numberedResearch, numberedResolution, parsed }) => {
  const slots = parsed.slots && typeof parsed.slots === 'object' ? parsed.slots : {};

  const fillSlots = (text) =>
    String(text || '').replace(/\{\{(\d+)\}\}/g, (match, slotNum) => {
      const val = slots[slotNum];
      if (val !== undefined && val !== null && String(val).trim() !== '') {
        return String(val).trim();
      }
      return match;
    });

  // Сборка основного обследования
  let assembledResearch = fillSlots(numberedResearch)
    .replace(
      /^.*Архив исследован\s*[–-]\s*без отрицательной динамики по сравнению с маммографией от\s*\{\{\d+\}\}[ \t]*\n?/gm,
      ''
    )
    .replace(/\s*\{\{\d+\}\}/g, '')
    .replace(/\n{2,}/g, '\n')
    .trim()

  if (parsed.pathology && String(parsed.pathology).trim() !== '') {
    assembledResearch += `\nДополнительно: ${String(parsed.pathology).trim()}`;
  }

  // Сборка заключения
  let rawResolution;
  if (numberedResolution.includes('{{')) {
    rawResolution = fillSlots(numberedResolution)
      .replace(/\s*\{\{\d+\}\}/g, '')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
  } else if (parsed.resolution && String(parsed.resolution).trim() !== '') {
    rawResolution = String(parsed.resolution).trim();
  } else {
    rawResolution = '';
  }

  return { assembledResearch, rawResolution };
};