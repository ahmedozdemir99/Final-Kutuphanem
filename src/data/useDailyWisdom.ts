import { useEffect, useState } from 'react';
import { getNextWisdomChangeAt, getWisdomDay, getWisdomForDate } from './dailyWisdomData';

export function useDailyWisdom() {
  const [date, setDate] = useState(() => new Date());

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;

    const update = () => {
      const now = new Date();
      setDate(prev => getWisdomDay(prev) === getWisdomDay(now) ? prev : now);
      clearTimeout(timer);
      timer = setTimeout(update, getNextWisdomChangeAt(now) - now.getTime() + 20);
    };

    update();
    // Timers may be paused in an Android PWA or during device sleep.
    document.addEventListener('visibilitychange', update);
    window.addEventListener('focus', update);
    window.addEventListener('pageshow', update);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', update);
      window.removeEventListener('focus', update);
      window.removeEventListener('pageshow', update);
    };
  }, []);

  return { date, wisdom: getWisdomForDate(date) };
}
