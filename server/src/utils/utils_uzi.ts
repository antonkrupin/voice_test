export const prepareTemplate = ({
  researchTemplate = '',
  resolutionTemplate = '',
}: {
  researchTemplate: string;
  resolutionTemplate: string;
}) => {
  let slotCounter = 0;
  const unitsPattern = '(мм\\.рт\\.ст\\.|м\\/сек\\.|мл\\/м\\.кв\\.|г\\/м\\.кв|мм|см|кг|мл|г|%)';
  const numberedResearch = String(researchTemplate)
    .replace(new RegExp(`([а-яёa-z:)-])\\s+${unitsPattern}`, 'gi'), (_match: string, prefix: string, unit: string) => {
      slotCounter += 1;
      return `${prefix} {{${slotCounter}}} ${unit}`;
    })
    .replace(/\((мм|см)\)/gi, (_match: string, unit: string) => {
      slotCounter += 1;
      return `({{${slotCounter}}} ${unit})`;
    })
    .replace(/([а-яёa-z:.])\s{2,}(?=[а-яёa-z(\n]|$)/gi, (_match: string, prefix: string) => {
      slotCounter += 1;
      return `${prefix} {{${slotCounter}}} `;
    });

  return { numberedResearch, numberedResolution: resolutionTemplate };
};

export const assembleResult = ({
  numberedResearch,
  parsed,
}: {
  numberedResearch: string;
  parsed: { slots: Record<string, string>; pathology: string; resolution: string };
}) => {
  const slots = parsed.slots && typeof parsed.slots === 'object' ? parsed.slots : {};

  let assembledResearch = numberedResearch.replace(/\s*\{\{(\d+)\}\}\s*/g, (_match: string, slotNum: string) => {
    const val = slots[slotNum];
    if (val !== undefined && val !== null && String(val).trim() !== '') {
      return ` ${String(val).trim()} `;
    }
    return '  ';
  });

  if (parsed.pathology && String(parsed.pathology).trim() !== '') {
    assembledResearch += `\nДополнительно: ${String(parsed.pathology).trim()}`;
  }

  const rawResolution = Array.isArray(parsed.resolution)
    ? parsed.resolution.join('\n')
    : String(parsed.resolution || '');

  return { assembledResearch, rawResolution };
};