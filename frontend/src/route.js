// The page address after "#". The Back button of the browser works with it.
import { useEffect, useState } from 'react';
const read = () => decodeURIComponent(location.hash.slice(1));
export const go = path => { if (read() === path) return; location.hash = path; };
export function useRoute() {
  const [path, set] = useState(read);
  useEffect(() => { const on = () => { set(read()); scrollTo(0, 0); }; addEventListener('hashchange', on); return () => removeEventListener('hashchange', on); }, []);
  return path;
}
