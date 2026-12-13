'use client';
import { useState } from 'react';
import { Button } from './button';
import { Card, CardContent, CardHeader, CardTitle } from './card';
import { Textarea } from './textarea';

export interface AddressChangeRequest {
  id: string;
  consignment_id: string;
  buyer_business_id: string;
  trip_id: string | null;
  initiator_business_id: string;
  location_side: 'ORIGIN' | 'DESTINATION';
  version: number;
  status: 'PENDING' | 'APPLIED' | 'REJECTED' | 'CANCELLED';
  previous_location: Record<string, unknown>;
  proposed_location: Record<string, unknown>;
  reason: string;
  created_at: string;
  participant_business_ids: string[];
  participants?: { id: string; name: string }[];
  decisions: {
    business_id: string;
    decision: string;
    note: string;
    created_at: string;
  }[];
}
export interface AddressChangeDecision {
  businessId: string;
  expectedVersion: number;
  decision: 'APPROVE' | 'REJECT' | 'CANCEL';
  note: string;
  acknowledgeInvalidation: true;
}
export function addressLabel(value: Record<string, unknown>) {
  return (
    ['locationName', 'address', 'city', 'state', 'pincode']
      .map((key) => value[key])
      .filter(
        (part): part is string => typeof part === 'string' && part.length > 0,
      )
      .join(', ') || 'Unresolved legacy address'
  );
}
export function AddressChangeReview({
  request,
  businessId,
  busy,
  canDecide = true,
  onDecision,
}: {
  request: AddressChangeRequest;
  businessId: string;
  busy: boolean;
  canDecide?: boolean;
  onDecision: (id: string, input: AddressChangeDecision) => void;
}) {
  const [note, setNote] = useState('');
  const [acknowledged, setAcknowledged] = useState(false);
  const alreadyDecided = request.decisions.some(
    (d) => d.business_id === businessId,
  );
  const valid = note.trim().length >= 20 && acknowledged && !busy && canDecide;
  const decide = (decision: AddressChangeDecision['decision']) =>
    onDecision(request.id, {
      businessId,
      expectedVersion: request.version,
      decision,
      note: note.trim(),
      acknowledgeInvalidation: true,
    });
  return (
    <Card>
      <CardHeader>
        <CardTitle>
          {request.location_side === 'ORIGIN' ? 'Pickup' : 'Delivery'} gate
          change · {request.status}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <dl className="space-y-2 text-sm">
          <div>
            <dt className="font-semibold">
              Booked{' '}
              {request.location_side === 'ORIGIN' ? 'pickup' : 'delivery'} gate
            </dt>
            <dd>{addressLabel(request.previous_location)}</dd>
          </div>
          <div>
            <dt className="font-semibold">Proposed confirmed gate</dt>
            <dd>{addressLabel(request.proposed_location)}</dd>
            <dd>
              Pin: {String(request.proposed_location.latitude)},{' '}
              {String(request.proposed_location.longitude)}. Location version{' '}
              {String(request.proposed_location.sourceLocationVersion)}.
            </dd>
          </div>
          <div>
            <dt className="font-semibold">Reason</dt>
            <dd>{request.reason}</dd>
          </div>
          <div>
            <dt className="font-semibold">Booking identity</dt>
            <dd className="break-all">{request.consignment_id}</dd>
          </div>
        </dl>
        <ul className="space-y-1 text-sm" aria-label="Business approvals">
          {request.participant_business_ids.map((id) => {
            const decision = request.decisions.find(
              (d) => d.business_id === id,
            );
            return (
              <li key={id}>
                {request.participants?.find((p) => p.id === id)?.name ?? id}:{' '}
                {decision?.decision ?? 'Waiting for approval'}
                {decision && (
                  <p className="text-muted-foreground">{decision.note}</p>
                )}
              </li>
            );
          })}
        </ul>
        {request.status === 'APPLIED' && (
          <p role="status">
            The new gate is booked. Recalculate and accept freight, review e-way
            applicability, then rebuild the road route before dispatch. Previous
            payment and document records remain history.
          </p>
        )}
        {request.status === 'PENDING' && (
          <div className="space-y-3">
            <p className="text-sm">
              Owners of every affected business must approve. No change is
              applied until the final approval. Changes after handover or
              loading are blocked.
            </p>
            {!canDecide ? (
              <p>Only the selected business owner can approve or cancel.</p>
            ) : (
              <>
                <label className="block text-sm">
                  Review note (20–1,000 characters)
                  <Textarea
                    aria-label="Review note"
                    minLength={20}
                    maxLength={1000}
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    disabled={busy}
                  />
                </label>
                <label className="flex gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={acknowledged}
                    onChange={(e) => setAcknowledged(e.target.checked)}
                    disabled={busy}
                  />
                  I reviewed this exact gate and acknowledge that applying it
                  invalidates affected routes, freight, pickup codes and e-way
                  evidence.
                </label>
                <div className="flex flex-wrap gap-2">
                  {!alreadyDecided && (
                    <>
                      <Button
                        disabled={!valid}
                        onClick={() => decide('APPROVE')}
                      >
                        Approve for selected business
                      </Button>
                      <Button
                        variant="destructive"
                        disabled={!valid}
                        onClick={() => decide('REJECT')}
                      >
                        Reject
                      </Button>
                    </>
                  )}
                  {request.initiator_business_id === businessId && (
                    <Button
                      variant="outline"
                      disabled={!valid}
                      onClick={() => decide('CANCEL')}
                    >
                      Cancel proposal
                    </Button>
                  )}
                </div>
              </>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
