"use client";

import { Loader } from "lucide-react";
import { cn } from "@/lib/utils";

export const Spinner = ({ className }: { className?: string }) => {
  return (
    <Loader className={cn("animate-spin text-primary", className)} />
  );
};

export const TableSpinner = ({ colSpan }: { colSpan: number }) => {
    return (
        <tr>
            <td colSpan={colSpan}>
                <div className="flex h-24 items-center justify-center">
                    <Spinner className="size-6" />
                </div>
            </td>
        </tr>
    )
}
