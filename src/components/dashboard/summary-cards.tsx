
"use client";

import { useApp } from "@/context/app-context";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Smartphone, CheckCircle, Clock, DollarSign, Bookmark } from "lucide-react";
import Link from "next/link";

export function SummaryCards() {
  const { numbers, sales, preBookings } = useApp();

  const totalNumbers = numbers.length;
  const rtpNumbers = numbers.filter(n => n.status === 'RTP').length;
  const nonRtpNumbers = totalNumbers - rtpNumbers;
  const totalSales = sales.length;
  const totalPreBookings = preBookings.length;


  const summaryData = [
    { title: "Total Numbers", value: totalNumbers, href: "/numbers?status=all", icon: Smartphone, color: "text-blue-500" },
    { title: "RTP Numbers", value: rtpNumbers, href: "/numbers?status=RTP", icon: CheckCircle, color: "text-green-500" },
    { title: "Non-RTP Numbers", value: nonRtpNumbers, href: "/numbers?status=Non-RTP", icon: Clock, color: "text-red-500" },
    { title: "Pre-Bookings", value: totalPreBookings, href: "/pre-booking", icon: Bookmark, color: "text-amber-500" },
    { title: "Sales", value: totalSales, href: "/sales", icon: DollarSign, color: "text-indigo-500" },
  ];

  return (
    <div className="grid gap-2.5 min-[360px]:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
      {summaryData.map(item => (
        <Link
          key={item.title}
          href={item.href}
          className="group block rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
        >
          <Card className="h-full transition-colors group-hover:border-primary/50 group-hover:bg-accent/50">
            <CardHeader className="flex flex-row items-start justify-between gap-1.5 space-y-0 pb-1.5">
              <CardTitle className="text-sm font-medium">{item.title}</CardTitle>
              <item.icon aria-hidden="true" className={`size-4 shrink-0 ${item.color}`} />
            </CardHeader>
            <CardContent>
              <div className="text-xl font-semibold tabular-nums">{item.value}</div>
            </CardContent>
          </Card>
        </Link>
      ))}
    </div>
  );
}
