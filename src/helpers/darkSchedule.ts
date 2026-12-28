export interface DarkSchedule {
  enabled: boolean;
  /** Local time, HH:MM */
  from: string;
  to: string;
}

/** Whether a schedule wants dark mode. It may run past midnight. */
export function isDarkAt({ from, to }: DarkSchedule, date: Date): boolean {
  const now = date.getHours() * 60 + date.getMinutes();
  const start = toMinutes(from);
  const end = toMinutes(to);

  if (start <= end) return now >= start && now < end;
  return now >= start || now < end;
}

function toMinutes(time: string) {
  const [hours = 0, minutes = 0] = time.split(":").map(Number);
  return hours * 60 + minutes;
}
