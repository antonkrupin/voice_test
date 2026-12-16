/**
 * Очищает HTML-теги и декодирует HTML-сущности в тексте.
 * Нужно для корректной работы регексов, если шаблон пришёл как HTML
 * (например, при fallback расширения на textarea вместо TinyMCE iframe).
 */
const stripHtml = (text: string): string => {
  return String(text || '')
    .replace(/<[^>]*>/g, '')       // удаляем HTML-теги
    .replace(/&nbsp;/g, ' ')        // неразрывный пробел → обычный
    .replace(/&amp;/g, '&')         // &
    .replace(/&lt;/g, '<')          // <
    .replace(/&gt;/g, '>')          // >
    .replace(/&quot;/g, '"')        // "
    .replace(/&#39;/g, "'")         // '
    .replace(/&[a-zA-Z]+;/g, '')    // прочие entities удаляем
    .trim();
};

export const prepareTemplate = ({
  researchTemplate = '',
  resolutionTemplate = '',
}: {
  researchTemplate: string;
  resolutionTemplate: string;
}) => {
  let slotCounter = 0;
  const nextSlot = () => `{{${++slotCounter}}}`;

  // Очищаем от HTML, чтобы регексы работали независимо от формата входа
  const cleanResearch = stripHtml(researchTemplate);
  const cleanResolution = stripHtml(resolutionTemplate);

  // 1. Разметка поля обследования (researchTemplate)
  let numberedResearch = String(cleanResearch)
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
  let numberedResolution = String(cleanResolution)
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
  // Если в numberedResolution есть слоты {{N}} — заполняем их через LLM-слоты.
  // Если слотов нет — используем parsed.resolution напрямую (LLM кладёт туда
  // текст заключения, когда нет нумерованных полей в шаблоне заключения).
  let rawResolution: string;

  if (numberedResolution.includes('{{')) {
    // Есть слоты — заполняем
    rawResolution = fillSlots(numberedResolution)
      .replace(/\s*\{\{\d+\}\}/g, '')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
  } else if (parsed.resolution && String(parsed.resolution).trim() !== '') {
    // Нет слотов — используем resolution от LLM
    rawResolution = String(parsed.resolution).trim();
  } else {
    rawResolution = '';
  }

  return { assembledResearch, rawResolution };
};