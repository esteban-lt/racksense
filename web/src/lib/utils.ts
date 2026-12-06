export { cn } from "cn"

export const range = (length: number) => Array.from({ length }, (_, index) => index);

export const parseJson = (value: string): unknown => {
  try {
    return JSON.parse(value);
  } catch {
    return undefined;
  }
};

export const formatDate = (timestamp: number) =>
  new Date(timestamp).toLocaleString('es', { dateStyle: 'short', timeStyle: 'short' });
