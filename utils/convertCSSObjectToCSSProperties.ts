import { CSSObject } from '@mantine/core';

export function convertCSSObjectToCSSProperties(cssObject: CSSObject): React.CSSProperties {
  return Object.entries(cssObject).reduce((acc: Record<string, unknown>, [key, value]) => {
    const camelCaseKey = key.replace(/-([a-z])/g, (g) => g[1].toUpperCase());
    acc[camelCaseKey] = value;
    return acc;
  }, {});
}
