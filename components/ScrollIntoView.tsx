'use client';
import { useEffect } from 'react';

/** Brings a section into view when the page loads (used after a search, so the result is on screen). */
export default function ScrollIntoView({ id }: { id: string }) {
  useEffect(() => { document.getElementById(id)?.scrollIntoView({ block: 'start' }); }, [id]);
  return null;
}
