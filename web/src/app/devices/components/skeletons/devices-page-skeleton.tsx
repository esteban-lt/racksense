import { DevicesHeader } from '../devices-header';
import { DevicesSkeleton } from './devices-skeleton';

export const DevicesPageSkeleton = () => {
  return (
    <>
      <DevicesHeader />
      <DevicesSkeleton />
    </>
  );
}
