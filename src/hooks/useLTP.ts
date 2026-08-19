import { useState, useCallback } from 'react';
import type { Exchange } from '../types';

const API_KEY = '815cddaabdaf4e27b3cc9469d64d3353';
const BASE = 'https://api.twelvedata.com';

export function useLTP() {
  const [loading, setLoading] = useState<Record<string, boolean>>({});
  const [prices, setPrices] = useState<Record<string, number>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});

  const fetchPrice = useCallback(
    async (symbol: string, exchange: Exchange): Promise<number | null> => {
      const key = `${symbol}:${exchange}`;
      setLoading((prev) => ({ ...prev, [symbol]: true }));
      setErrors((prev) => ({ ...prev, [symbol]: '' }));
      try {
        const res = await fetch(`${BASE}/price?symbol=${key}&apikey=${API_KEY}`);
        const data = await res.json();
        if (data.price) {
          const price = parseFloat(data.price);
          setPrices((prev) => ({ ...prev, [symbol]: price }));
          return price;
        }
        const msg = data.message ?? 'Failed to fetch price';
        setErrors((prev) => ({ ...prev, [symbol]: msg }));
        return null;
      } catch (e) {
        const msg = e instanceof Error ? e.message : 'Network error';
        setErrors((prev) => ({ ...prev, [symbol]: msg }));
        return null;
      } finally {
        setLoading((prev) => ({ ...prev, [symbol]: false }));
      }
    },
    []
  );

  const fetchAllPrices = useCallback(
    async (
      symbols: Array<{ symbol: string; exchange: Exchange }>
    ): Promise<Record<string, number>> => {
      if (symbols.length === 0) return {};

      symbols.forEach(({ symbol }) => {
        setLoading((prev) => ({ ...prev, [symbol]: true }));
        setErrors((prev) => ({ ...prev, [symbol]: '' }));
      });

      const symbolParam = symbols.map(({ symbol, exchange }) => `${symbol}:${exchange}`).join(',');

      try {
        const res = await fetch(`${BASE}/price?symbol=${symbolParam}&apikey=${API_KEY}`);
        const data = await res.json();
        const results: Record<string, number> = {};

        if (symbols.length === 1) {
          // Single symbol — response is flat { price: "..." } or error object
          const sym = symbols[0].symbol;
          if (data.price) {
            const price = parseFloat(data.price);
            results[sym] = price;
            setPrices((prev) => ({ ...prev, [sym]: price }));
          } else {
            setErrors((prev) => ({ ...prev, [sym]: data.message ?? 'Failed to fetch price' }));
          }
        } else {
          // Batch — response keyed by "SYMBOL:EXCHANGE"
          symbols.forEach(({ symbol, exchange }) => {
            const entry = data[`${symbol}:${exchange}`];
            if (entry?.price) {
              const price = parseFloat(entry.price);
              results[symbol] = price;
              setPrices((prev) => ({ ...prev, [symbol]: price }));
            } else {
              setErrors((prev) => ({
                ...prev,
                [symbol]: entry?.message ?? 'No data returned',
              }));
            }
          });
        }

        return results;
      } catch (e) {
        const msg = e instanceof Error ? e.message : 'Network error';
        symbols.forEach(({ symbol }) =>
          setErrors((prev) => ({ ...prev, [symbol]: msg }))
        );
        return {};
      } finally {
        symbols.forEach(({ symbol }) =>
          setLoading((prev) => ({ ...prev, [symbol]: false }))
        );
      }
    },
    []
  );

  return { fetchPrice, fetchAllPrices, prices, loading, errors };
}
