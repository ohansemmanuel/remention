import { isRecord } from '@app/utils/isRecord';

type XApiProblem = {
  detail: string;
  title: string;
  type: string;
  resource_id?: string;
  resource_type?: string;
};

type XApiPartialErrorResponse = {
  data?: unknown;
  errors: XApiProblem[];
};

type XApiErrorResponse = XApiProblem | XApiPartialErrorResponse;

const getStringProperty = (value: Record<string, unknown>, key: string) => {
  const property = value[key];

  if (typeof property !== 'string') {
    return;
  }

  return property;
};

const parseXApiProblem = (value: unknown): XApiProblem | null => {
  if (!isRecord(value)) {
    return null;
  }

  const detail = getStringProperty(value, 'detail');
  const title = getStringProperty(value, 'title');
  const type = getStringProperty(value, 'type');

  if (!detail || !title || !type) {
    return null;
  }

  const resourceId = getStringProperty(value, 'resource_id');
  const resourceType = getStringProperty(value, 'resource_type');

  return {
    detail,
    title,
    type,
    ...(resourceId ? { resource_id: resourceId } : {}),
    ...(resourceType ? { resource_type: resourceType } : {}),
  };
};

const parseXApiPartialErrorResponse = (value: unknown): XApiPartialErrorResponse | null => {
  if (!isRecord(value)) {
    return null;
  }

  const errors = value.errors;

  if (!Array.isArray(errors)) {
    return null;
  }

  const parsedErrors = errors
    .map(parseXApiProblem)
    .filter((error): error is XApiProblem => error !== null);

  if (parsedErrors.length === 0) {
    return null;
  }

  return {
    ...('data' in value ? { data: value.data } : {}),
    errors: parsedErrors,
  };
};

export const getXApiErrorProblem = (value: unknown): XApiProblem | null => {
  const directProblem = parseXApiProblem(value);

  if (directProblem) {
    return directProblem;
  }

  const partialErrorResponse = parseXApiPartialErrorResponse(value);

  if (!partialErrorResponse) {
    return null;
  }

  return partialErrorResponse.errors[0] ?? null;
};

export const getXApiErrorDetail = (value: unknown) => getXApiErrorProblem(value)?.detail;

export type { XApiErrorResponse, XApiProblem };
