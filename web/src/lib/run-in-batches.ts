export interface BatchResult {
  done: number;
  failed: number;
}

// Runs a few requests at a time and counts failures instead of stopping at the first one
export const runInBatches = async <T>(items: T[], task: (item: T) => Promise<unknown>, batchSize = 5): Promise<BatchResult> => {
  let failed = 0;

  for (let start = 0; start < items.length; start += batchSize) {
    const results = await Promise.allSettled(items.slice(start, start + batchSize).map(task));
    failed += results.filter(({ status }) => status === 'rejected').length;
  }

  if (items.length && failed === items.length) throw new Error('All requests failed');
  return { done: items.length - failed, failed };
}
