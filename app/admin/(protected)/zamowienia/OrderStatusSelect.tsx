"use client";

import { useState, useTransition } from "react";
import { unstable_rethrow } from "next/navigation";
import { ORDER_STATUSES } from "@/lib/order-status";
import { updateOrderStatus } from "./actions";

export default function OrderStatusSelect({
  orderId,
  status,
}: {
  orderId: string;
  status: string;
}) {
  const [isPending, startTransition] = useTransition();
  const [failed, setFailed] = useState(false);

  const change = (next: string) =>
    startTransition(async () => {
      setFailed(false);
      try {
        await updateOrderStatus(orderId, next);
      } catch (error) {
        unstable_rethrow(error);
        setFailed(true);
      }
    });

  return (
    <div className="flex flex-col items-end gap-1">
      <select
        value={status}
        disabled={isPending}
        onChange={(e) => change(e.target.value)}
        className="border border-black/20 bg-white px-3 py-1.5 text-xs tracking-widest uppercase focus:border-black focus:outline-none disabled:opacity-50"
      >
        {ORDER_STATUSES.map((s) => (
          <option key={s} value={s}>
            {s}
          </option>
        ))}
      </select>
      {failed && (
        <span role="alert" className="text-xs text-red-700">
          Nie zapisano — spróbuj ponownie.
        </span>
      )}
    </div>
  );
}
