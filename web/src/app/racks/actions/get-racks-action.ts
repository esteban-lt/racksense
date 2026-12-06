import type { RackSummary } from '@/interfaces/rack-summary';
import { rackApi } from '../api/rack-api';
import { getRackSummaryAction } from './get-rack-summary-action';
import { getRfidLinksAction } from './get-rfid-links-action';

export const getRacksAction = async (pageSize: number = 50, page: number = 0): Promise<RackSummary[]> => {
  const [assets, links] = await Promise.all([
    rackApi.getAssets(pageSize, page),
    getRfidLinksAction(),
  ]);

  return Promise.all(assets.data.map((asset) => getRackSummaryAction(asset, links)));
}
