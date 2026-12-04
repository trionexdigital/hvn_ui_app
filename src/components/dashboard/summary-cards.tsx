
"use client";

import { useApp } from "@/context/app-context";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Smartphone, CheckCircle, Clock, UploadCloud, DollarSign, LogOut, Bookmark } from "lucide-react";
import { useAuth } from "@/context/auth-context";
import { useMemo } from "react";

export function SummaryCards() {
  const { user, role } = useAuth();
  const { numbers, sales, preBookings } = useApp();

  const totalNumbers = numbers.length;
  const rtpNumbers = numbers.filter(n => n.status === 'RTP').length;
  const nonRtpNumbers = totalNumbers - rtpNumbers;
  const pendingUploads = numbers.filter(n => n.uploadStatus === 'Pending').length;
  const totalSales = sales.length;
  const totalPreBookings = preBookings.length;


  const summaryData = [
    { title: "Total Numbers", value: totalNumbers, icon: Smartphone, color: "text-blue-500" },
    { title: "RTP Numbers", value: rtpNumbers, icon: CheckCircle, color: "text-green-500" },
    { title: "Non-RTP Numbers", value: nonRtpNumbers, icon: Clock, color: "text-red-500" },
    { title: "Pre-Bookings", value: totalPreBookings, icon: Bookmark, color: "text-amber-500" },
    { title: "Sales", value: totalSales, icon: DollarSign, color: "text-indigo-500" },
  ];

  return (
    <div className="grid gap-2.5 min-[360px]:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
      {summaryData.map(item => (
        <Card key={item.title}>
          <CardHeader className="flex flex-row items-start justify-between gap-1.5 space-y-0 pb-1.5">
            <CardTitle className="text-sm font-medium">{item.title}</CardTitle>
            <item.icon className={`size-4 shrink-0 ${item.color}`} />
          </CardHeader>
          <CardContent>
            <div className="text-xl font-semibold tabular-nums">{item.value}</div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
