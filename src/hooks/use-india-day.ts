"use client";
import { useEffect, useState } from 'react';
import { billingDay } from '@/lib/postpaid-billing';

export function useIndiaDay() {
  const [day, setDay] = useState(() => billingDay(new Date()));
  useEffect(() => {
    const timer = setInterval(() => setDay(billingDay(new Date())), 60000);
    return () => clearInterval(timer);
  }, []);
  return day;
}
