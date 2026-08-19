import { useState, useEffect, useRef } from 'react';
import type { Stock } from '../types';

const API_KEY = '64f37b619b5c4fd582d369abd27e0337';
const TIMEOUT_MS = 5000;

interface TwelveResult {
  symbol: string;
  instrument_name: string;
  exchange: string;
  country: string;
  instrument_type: string;
}

function toStock(r: unknown): Stock | null {
  if (!r || typeof r !== 'object') return null;
  const item = r as Partial<TwelveResult>;
  if (item.country !== 'India') return null;
  if (!item.instrument_type || !['Common Stock', 'ETF'].includes(item.instrument_type)) return null;
  const ex = item.exchange === 'NSE' ? 'NSE' : item.exchange === 'BSE' ? 'BSE' : null;
  if (!ex || !item.symbol || !item.instrument_name) return null;
  return { symbol: item.symbol, name: item.instrument_name, exchange: ex };
}

function fetchWithTimeout(url: string, signal: AbortSignal): Promise<Response> {
  const timeoutId = setTimeout(() => {
    // signal abort via the passed controller — caller owns the controller
  }, TIMEOUT_MS);
  return fetch(url, { signal }).finally(() => clearTimeout(timeoutId));
}

export function useSymbolSearch(query: string) {
  const [results, setResults] = useState<Stock[]>([]);
  const [loading, setLoading] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const controllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (query.length < 2) {
      setResults([]);
      setLoading(false);
      return;
    }

    if (debounceRef.current) clearTimeout(debounceRef.current);

    debounceRef.current = setTimeout(async () => {
      controllerRef.current?.abort();
      const controller = new AbortController();
      controllerRef.current = controller;

      const timeoutId = setTimeout(() => controller.abort(), TIMEOUT_MS);
      setLoading(true);

      try {
        const res = await fetch(
          `https://api.twelvedata.com/symbol_search?symbol=${encodeURIComponent(query)}&outputsize=20&apikey=${API_KEY}`,
          { signal: controller.signal }
        );
        clearTimeout(timeoutId);
        if (!res.ok) { setResults([]); return; }
        const data = await res.json();
        if (controller.signal.aborted) return;
        const items: unknown[] = Array.isArray(data?.data) ? data.data : [];
        const seen = new Set<string>();
        const stocks = items
          .map(toStock)
          .filter((s): s is Stock => s !== null)
          .filter((s) => {
            const key = `${s.symbol}:${s.exchange}`;
            if (seen.has(key)) return false;
            seen.add(key);
            return true;
          });
        setResults(stocks);
      } catch {
        clearTimeout(timeoutId);
        setResults([]);
      } finally {
        setLoading(false);
      }
    }, 300);

    // cleanup: cancel debounce AND any in-flight request
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
      controllerRef.current?.abort();
      controllerRef.current = null;
    };
  }, [query]);

  return { results, loading };
}
