import { Truck } from 'lucide-react';
import type { AggregateOrder } from '@/types/order';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { assignmentLabel } from '../assignment';

export function ConsignmentTransport({ order }: { order: AggregateOrder }) {
  return (
    <Card className="shadow-earth-sm overflow-hidden border border-border bg-card">
      <CardHeader className="border-b border-border bg-muted">
        <CardTitle className="flex items-center gap-2 text-base">
          <Truck aria-hidden="true" className="h-4 w-4 text-primary" />
          Consignment transport
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 p-4">
        {order.consignments.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No consignment details are available.
          </p>
        ) : (
          <ul className="space-y-3">
            {order.consignments.map((consignment) => (
              <li
                key={consignment.consignmentId}
                className="space-y-3 rounded-lg border border-border p-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-semibold">{consignment.supplierName}</h3>
                  <Badge variant="outline" className="capitalize">
                    {consignment.status.replaceAll('_', ' ')}
                  </Badge>
                </div>
                <p className="text-sm">
                  {assignmentLabel(consignment.assignmentView)}
                </p>
                <dl className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
                  <div>
                    <dt className="text-muted-foreground">Pickup origin</dt>
                    <dd>{consignment.originLocation || 'Unavailable'}</dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">
                      Delivery destination
                    </dt>
                    <dd>{consignment.destinationLocation || 'Unavailable'}</dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">
                      Vehicle registration
                    </dt>
                    <dd>{consignment.assignedTruck || 'Unavailable'}</dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Driver</dt>
                    <dd>
                      {consignment.assignedDriverName || 'Name unavailable'}
                      {consignment.assignedDriverPhone &&
                        consignment.sellerDispatch && (
                          <a
                            href={`tel:${consignment.assignedDriverPhone}`}
                            className="ml-2 text-primary underline"
                          >
                            {consignment.assignedDriverPhone}
                          </a>
                        )}
                    </dd>
                  </div>
                </dl>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
