import React from "react";
import { Badge } from "@/components/ui/badge";
import { ORDER_STATUS_CONFIG, OrderStatusKey } from "@/lib/theme";
import { Clock, Truck, CheckCircle2, AlertTriangle, XCircle, FileText } from "lucide-react";

interface OrderStatusBadgeProps {
  status: OrderStatusKey | string;
  showIcon?: boolean;
}

export function OrderStatusBadge({ status, showIcon = true }: OrderStatusBadgeProps) {
  const config = ORDER_STATUS_CONFIG[status as OrderStatusKey] || {
    label: status.replace(/_/g, " "),
    variant: "secondary" as const,
    description: "",
  };

  const getIcon = () => {
    switch (status) {
      case "assigned":
        return <FileText className="w-3 h-3" />;
      case "ready_for_dispatch":
        return <Clock className="w-3 h-3" />;
      case "in_transit":
        return <Truck className="w-3 h-3" />;
      case "delivered":
        return <CheckCircle2 className="w-3 h-3" />;
      case "issue_raised":
        return <AlertTriangle className="w-3 h-3" />;
      case "cancelled":
        return <XCircle className="w-3 h-3" />;
      default:
        return null;
    }
  };

  return (
    <Badge variant={config.variant} className="capitalize">
      {showIcon && getIcon()}
      <span>{config.label}</span>
    </Badge>
  );
}

