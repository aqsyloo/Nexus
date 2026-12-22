// Release candidates have a separate installer and never replace stable installations.
export function newerVersion(current: string, candidate: string) {
  const parse = (v: string) =>
    /^(\d+)\.(\d+)\.(\d+)(?:-rc\.([1-9]\d{0,3}))?$/.exec(v);
  const a = parse(current),
    b = parse(candidate);
  if (!a || !b || !!a[4] !== !!b[4]) return false;
  for (let i = 1; i <= 3; i++)
    if (+a[i] !== +b[i]) return !a[4] && +b[i] > +a[i];
  return !!a[4] && +b[4] > +a[4];
}
