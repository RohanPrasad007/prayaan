'use client';
import { Truck } from 'lucide-react';
import type { AggregateOrder } from '@/types/order';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { assignmentLabel } from '../assignment';
import {
  useWorkflowMessages,
  useWorkflowPresentation,
} from '@/i18n/workflow-messages';

export function ConsignmentTransport({ order }: { order: AggregateOrder }) {
  const workflowText = useWorkflowPresentation();

  const vt = useWorkflowMessages();

  return (
    <Card className="shadow-earth-sm overflow-hidden border border-border bg-card">
      <CardHeader className="border-b border-border bg-muted">
        <CardTitle className="flex items-center gap-2 text-base">
          <Truck aria-hidden="true" className="h-4 w-4 text-primary" />
          {vt('mb7d77c8da7ff')}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 p-4">
        {order.consignments.length === 0 ? (
          <p className="text-sm text-muted-foreground">{vt('mcfa12e467bf3')}</p>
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
                  {workflowText(assignmentLabel(consignment.assignmentView))}
                </p>
                <dl className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
                  <div>
                    <dt className="text-muted-foreground">
                      {vt('m520aa2dacd56')}
                    </dt>
                    <dd>{consignment.originLocation || vt('mca1844969742')}</dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">
                      {vt('m9c492c8c6bc4')}
                    </dt>
                    <dd>
                      {consignment.destinationLocation || vt('mca1844969742')}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">
                      {vt('m386abf49ab23')}
                    </dt>
                    <dd>{consignment.assignedTruck || vt('mca1844969742')}</dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">
                      {vt('m9fe4c68ec20d')}
                    </dt>
                    <dd>
                      {consignment.assignedDriverName || vt('mc76c65bbcf32')}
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
