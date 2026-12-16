'use client';
import { useState } from 'react';
import { Button } from './button';
import { Card, CardContent, CardHeader, CardTitle } from './card';
import { Textarea } from './textarea';
import { useWorkflowMessages } from '@vt/ui/lib/workflow-messages';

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
export function addressLabel(
  value: Record<string, unknown>,
  missing = 'Unresolved legacy address',
) {
  return (
    ['locationName', 'address', 'city', 'state', 'pincode']
      .map((key) => value[key])
      .filter(
        (part): part is string => typeof part === 'string' && part.length > 0,
      )
      .join(', ') || missing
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
  const vt = useWorkflowMessages();

  const stateLabels = {
    PENDING: vt('m331551b0de41'),
    APPLIED: vt('m0c79a9c22284'),
    REJECTED: vt('maea4a04a8042'),
    CANCELLED: vt('md353a99eb455'),
  };
  const decisionLabels: Record<string, string> = {
    APPROVE: vt('m6007acbe30b2'),
    REJECT: vt('mab604a360777'),
    CANCEL: vt('m19766ed6ccb2'),
  };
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
          {request.location_side === 'ORIGIN'
            ? vt('mb685076a6057')
            : vt('m52bfe584a5fc')}{' '}
          {vt('m250951282bfa')} {stateLabels[request.status]}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <dl className="space-y-2 text-sm">
          <div>
            <dt className="font-semibold">
              {vt('mfd1331d7a6cd')}{' '}
              {request.location_side === 'ORIGIN'
                ? vt('m1f64847ea585')
                : vt('mb4af39d5b65a')}{' '}
              {vt('mc974e17b8e73')}
            </dt>
            <dd>
              {addressLabel(request.previous_location, vt('m6b658194bf25'))}
            </dd>
          </div>
          <div>
            <dt className="font-semibold">{vt('m41ee721f924d')}</dt>
            <dd>
              {addressLabel(request.proposed_location, vt('m6b658194bf25'))}
            </dd>
            <dd>
              {vt('m8bfb05bb85b6')} {String(request.proposed_location.latitude)}
              , {String(request.proposed_location.longitude)}
              {vt('m554fe00bcdd7')}{' '}
              {String(request.proposed_location.sourceLocationVersion)}.
            </dd>
          </div>
          <div>
            <dt className="font-semibold">{vt('mf81ab834de5f')}</dt>
            <dd>{request.reason}</dd>
          </div>
          <div>
            <dt className="font-semibold">{vt('m1f86e650d67d')}</dt>
            <dd className="break-all">{request.consignment_id}</dd>
          </div>
        </dl>
        <ul className="space-y-1 text-sm" aria-label={vt('m1858bb65d27d')}>
          {request.participant_business_ids.map((id) => {
            const decision = request.decisions.find(
              (d) => d.business_id === id,
            );
            return (
              <li key={id}>
                {request.participants?.find((p) => p.id === id)?.name ?? id}:{' '}
                {decision
                  ? (decisionLabels[decision.decision] ?? decision.decision)
                  : vt('m10c5739b95bd')}
                {decision && (
                  <p className="text-muted-foreground">{decision.note}</p>
                )}
              </li>
            );
          })}
        </ul>
        {request.status === 'APPLIED' && (
          <p role="status">{vt('m0bfd095d4ce9')}</p>
        )}
        {request.status === 'PENDING' && (
          <div className="space-y-3">
            <p className="text-sm">{vt('m53670f108b52')}</p>
            {!canDecide ? (
              <p>{vt('mc1dad71240e7')}</p>
            ) : (
              <>
                <label className="block text-sm">
                  {vt('m7d1199abe481')}
                  <Textarea
                    aria-label={vt('mc2d4c598bbf1')}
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
                  {vt('mad54d8d05176')}
                </label>
                <div className="flex flex-wrap gap-2">
                  {!alreadyDecided && (
                    <>
                      <Button
                        disabled={!valid}
                        onClick={() => decide('APPROVE')}
                      >
                        {vt('m5d3e8fe57948')}
                      </Button>
                      <Button
                        variant="destructive"
                        disabled={!valid}
                        onClick={() => decide('REJECT')}
                      >
                        {vt('mab604a360777')}
                      </Button>
                    </>
                  )}
                  {request.initiator_business_id === businessId && (
                    <Button
                      variant="outline"
                      disabled={!valid}
                      onClick={() => decide('CANCEL')}
                    >
                      {vt('m15fe0613b59e')}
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
