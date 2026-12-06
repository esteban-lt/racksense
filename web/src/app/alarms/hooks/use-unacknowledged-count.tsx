import { useEffect, useState } from 'react';
import { alarmSocket } from '../api/alarm-socket';

export const useUnacknowledgedCount = () => {
  const [count, setCount] = useState<number>();

  useEffect(() => alarmSocket.subscribeToCount(['ACTIVE', 'UNACK'], setCount), []);

  return count;
}
