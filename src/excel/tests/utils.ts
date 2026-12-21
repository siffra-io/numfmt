export function getTimeZoneName(): string {
  const ds = new Date().toString();
  return ds.replace(/^.*GMT\+\d{4} \((.*?)\)$/, '$1');
}

export function getTimeZoneOffset(d: Date): number {
  const temp = new Date();
  temp.setUTCFullYear(d.getFullYear(), d.getMonth(), d.getDate());
  temp.setUTCHours(d.getHours(), d.getMinutes(), d.getSeconds(), d.getMilliseconds());
  return (d.getTime() - temp.getTime()) / 60000;
}

export function isLeapYear(year: number): boolean {
  return !!(!(year % 4) && year % 100) || !(year % 400);
}
