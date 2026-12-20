type GetNumberEnvOptions = {
  /**
   * Smallest accepted value (inclusive). Defaults to 1.
   */
  min?: number;
  /**
   * Accept fractions (e.g. hours = 0.5). Defaults to integers only.
   */
  allowFraction?: boolean;
};

/**
 * Reads a numeric env var. Unset, empty or invalid values (not a number, below
 * `min`, a fraction when not allowed) fall back to `defaultValue`, so a typo
 * never removes a limit.
 */
export const getNumberEnv = (
  key: string,
  defaultValue: number,
  { min = 1, allowFraction = false }: GetNumberEnvOptions = {}
): number => {
  const raw = process.env[key]?.trim();

  if (!raw) {
    return defaultValue;
  }

  const value = Number(raw);

  if (!Number.isFinite(value) || value < min || (!allowFraction && !Number.isInteger(value))) {
    return defaultValue;
  }

  return value;
};

/**
 * Like `getNumberEnv`, but unset/empty/invalid means "no value" (`undefined`),
 * for settings whose default is "don't apply anything".
 */
export const getOptionalNumberEnv = (
  key: string,
  options: GetNumberEnvOptions = {}
): number | undefined => {
  const value = getNumberEnv(key, Number.NaN, options);
  return Number.isNaN(value) ? undefined : value;
};
