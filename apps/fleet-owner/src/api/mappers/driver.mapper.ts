import { Driver } from '@/models';
import { StatusReconciler } from './statusReconciler';

export function mapDriverFromDb(row: any): Driver {
  return {
    id: row.id,
    publicRef:
      row.public_ref ||
      row.publicRef ||
      `DRV-${String(row.id || '').slice(-3)}`,
    ownerBusinessId: row.owner_business_id || row.ownerBusinessId || '',
    fullName: row.full_name || row.fullName || 'Fleet Driver',
    phoneE164:
      row.phone_e164 ||
      row.phoneE164 ||
      row.phoneNumber ||
      row.phone_number ||
      '+91 98230 44812',
    email: row.email || row.driver_email || undefined,
    dutyStatus: row.duty_status || row.dutyStatus || undefined,
    licenseNumber:
      row.license_number || row.licenseNumber || 'OD-0220200000000',
    status: StatusReconciler.reconcileDriverStatus(
      row.duty_status === 'off_duty'
        ? 'OFF_DUTY'
        : row.duty_status === 'on_trip'
          ? 'ON_ASSIGNMENT'
          : row.duty_status === 'on_duty'
            ? 'AVAILABLE'
            : row.status || row.duty_status || row.dutyStatus,
    ),
    kycStatus: StatusReconciler.reconcileDriverKyc(
      row.kyc_status || row.kycStatus,
    ),
    kycIsSimulated:
      (row.kyc_status || row.kycStatus || '').toUpperCase() === 'DEMO',
    associatedVehicleId:
      row.assigned_vehicle_id ||
      row.assignedVehicleId ||
      row.associated_vehicle_id ||
      row.associatedVehicleId ||
      row.standing_vehicle_id ||
      row.standingVehicleId ||
      null,
    associatedVehicleRegistration:
      row.associated_vehicle_registration ||
      row.associatedVehicleRegistration ||
      row.standing_vehicle_registration ||
      row.standingVehicleRegistration ||
      null,
    activeJobRef: row.active_job_ref || row.activeJobRef || '—',
    createdAt: row.created_at || row.createdAt || new Date().toISOString(),
  };
}

export function mapDriverToDb(drv: Partial<Driver>): any {
  return {
    id: drv.id,
    public_ref: drv.publicRef,
    owner_business_id: drv.ownerBusinessId,
    full_name: drv.fullName,
    phone_e164: drv.phoneE164,
    license_number: drv.licenseNumber,
    email: drv.email,
    status: drv.status,
    kyc_status: drv.kycStatus,
    associated_vehicle_id: drv.associatedVehicleId,
  };
}
