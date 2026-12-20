import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient, keepPreviousData } from "@tanstack/react-query";
import { Ban, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";
import { ConfirmButton, PageHeader } from "@/components/admin/ui";
import { OrderStatusBadge } from "@/components/order/order-status-badge";
import { EmptyState, ErrorState, LoadingState } from "@/components/common/states";
import { useOrderStatuses } from "@/hooks/use-order-statuses";
import { qk } from "@/lib/query-keys";
import { readableError } from "@/lib/supabase";
import { formatDate, formatPrice } from "@/lib/site-config";
import { cn } from "@/lib/utils";
import {
  adminCancelOrder,
  adminDeleteOrder,
  adminListOrders,
  formatOrderNumber,
} from "@/services/orderService";

export const Route = createFileRoute("/admin/orders/")({
  validateSearch: z.object({ status: z.string().optional() }),
  component: OrdersPage,
});

function OrdersPage() {
  const { status } = Route.useSearch();
  const { statuses } = useOrderStatuses();
  const orders = useQuery({
    queryKey: qk.admin.orders(status ?? "all"),
    queryFn: () => adminListOrders(status ? { status } : {}),
    placeholderData: keepPreviousData,
  });
  const queryClient = useQueryClient();
  // Orders show up in the admin pages, the dashboard, customers' own lists and
  // product stock, so refresh all of them after a change.
  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ["admin"] });
    void queryClient.invalidateQueries({ queryKey: ["orders"] });
    void queryClient.invalidateQueries({ queryKey: ["products"] });
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Orders"
        description="Every order placed in the shop. Open one to update its status, or cancel or delete it here."
      />

      <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4">
        <FilterChip label="All" active={!status} status={undefined} />
        {statuses.map((s) => (
          <FilterChip key={s.code} label={s.label} active={status === s.code} status={s.code} />
        ))}
      </div>

      {orders.isLoading ? (
        <LoadingState label="Loading orders…" />
      ) : orders.error ? (
        <ErrorState error={orders.error} onRetry={() => orders.refetch()} />
      ) : !orders.data || orders.data.length === 0 ? (
        <EmptyState title={status ? "No orders with this status" : "No orders yet"} />
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-border bg-card">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="text-xs uppercase tracking-wide text-muted-foreground">
              <tr className="border-b border-border">
                <th className="px-4 py-3 font-semibold">Order</th>
                <th className="px-2 py-3 font-semibold">Customer</th>
                <th className="px-2 py-3 font-semibold">Items</th>
                <th className="px-2 py-3 font-semibold">Date</th>
                <th className="px-2 py-3 font-semibold">Status</th>
                <th className="px-2 py-3 text-right font-semibold">Total</th>
                <th className="px-4 py-3 text-right font-semibold">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {orders.data.map((o) => (
                <tr
                  key={o.id}
                  className="border-b border-border last:border-0 hover:bg-secondary/40"
                >
                  <td className="px-4 py-3">
                    <Link
                      to="/admin/orders/$id"
                      params={{ id: o.id }}
                      className="font-semibold text-primary hover:underline"
                    >
                      {formatOrderNumber(o)}
                    </Link>
                  </td>
                  <td className="px-2 py-3">
                    <p>{o.shipping_address.full_name}</p>
                    <p className="text-xs text-muted-foreground">{o.shipping_address.phone}</p>
                  </td>
                  <td className="px-2 py-3 text-muted-foreground">
                    {o.order_items.reduce((n, i) => n + i.quantity, 0)}
                  </td>
                  <td className="px-2 py-3 text-muted-foreground">
                    {formatDate(o.created_at, true)}
                  </td>
                  <td className="px-2 py-3">
                    <OrderStatusBadge status={o.status} />
                  </td>
                  <td className="px-2 py-3 text-right font-semibold tabular-nums">
                    {formatPrice(o.total)}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-1.5">
                      {o.status !== "cancelled" && o.status !== "delivered" && (
                        <ConfirmButton
                          title={`Cancel order ${formatOrderNumber(o)}?`}
                          description="The customer's items go back in stock. A cancelled order can't be reopened."
                          confirmLabel="Cancel order"
                          cancelLabel="Keep order"
                          className="flex h-9 w-9 items-center justify-center rounded-lg border border-border text-muted-foreground hover:bg-accent hover:text-foreground"
                          onConfirm={async () => {
                            try {
                              await adminCancelOrder(o.id);
                              toast.success(
                                `Order ${formatOrderNumber(o)} cancelled — stock returned`,
                              );
                              refresh();
                            } catch (err) {
                              toast.error(readableError(err, "Couldn't cancel the order."));
                            }
                          }}
                        >
                          <Ban
                            className="h-4 w-4"
                            aria-label={`Cancel order ${formatOrderNumber(o)}`}
                          />
                        </ConfirmButton>
                      )}
                      <ConfirmButton
                        title={`Delete order ${formatOrderNumber(o)}?`}
                        description="This removes the order and its items for good. If the items haven't left the shop yet, they go back in stock."
                        confirmLabel="Delete order"
                        cancelLabel="Keep order"
                        className="flex h-9 w-9 items-center justify-center rounded-lg border border-destructive/40 text-destructive hover:bg-destructive/10"
                        onConfirm={async () => {
                          try {
                            await adminDeleteOrder(o.id);
                            toast.success(`Order ${formatOrderNumber(o)} deleted`);
                            refresh();
                          } catch (err) {
                            toast.error(readableError(err, "Couldn't delete the order."));
                          }
                        }}
                      >
                        <Trash2
                          className="h-4 w-4"
                          aria-label={`Delete order ${formatOrderNumber(o)}`}
                        />
                      </ConfirmButton>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function FilterChip({
  label,
  active,
  status,
}: {
  label: string;
  active: boolean;
  status: string | undefined;
}) {
  return (
    <Link
      to="/admin/orders"
      search={status ? { status } : {}}
      className={cn(
        "shrink-0 rounded-full px-4 py-2 text-sm font-medium transition-colors",
        active
          ? "bg-primary text-primary-foreground"
          : "border border-border bg-card text-muted-foreground hover:text-foreground",
      )}
    >
      {label}
    </Link>
  );
}
