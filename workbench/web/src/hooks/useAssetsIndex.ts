import { useEffect, useState } from 'react';
import type { AssetsIndexResponse } from '../types';

const EMPTY_INDEX: AssetsIndexResponse = { products: {}, count: 0, totalImages: 0 };

export function useAssetsIndex(refreshKey: number): AssetsIndexResponse {
  const [index, setIndex] = useState<AssetsIndexResponse>(EMPTY_INDEX);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/assets/index')
      .then((r) => (r.ok ? r.json() : EMPTY_INDEX))
      .then((data: AssetsIndexResponse) => {
        if (!cancelled && data && data.products) {
          setIndex(data);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [refreshKey]);

  return index;
}
