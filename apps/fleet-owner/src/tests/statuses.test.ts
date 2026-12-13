import { describe, it, expect } from 'vitest';
import {
  resolveRequestStatus,
  resolveAssignmentStatus,
  resolveVehicleAvailability,
  resolveVehicleVerification,
  resolveDriverAvailability,
  resolveDriverKyc,
  resolveDocumentStatus,
  resolveSubscriptionStatus,
  resolveTransactionStatus,
  UNKNOWN_STATUS_DESCRIPTOR,
  REQUEST_STATUS_DESCRIPTORS,
  ASSIGNMENT_STATUS_DESCRIPTORS,
} from '@/models';

describe('PRD 0.11 Centralized Status Values', () => {
  describe('Separation of UI labels from stored values', () => {
    it('separates stored request values from user-facing labels', () => {
      const meta = resolveRequestStatus('ACCEPTED');
      expect(meta.value).toBe('ACCEPTED'); // Stored value
      expect(meta.label).toBe('Accepted'); // Human label
      expect(meta.badgeText).toBe('✓ ACCEPTED'); // Display glyph & text
      expect(meta.variant).toBe('success');
    });

    it('separates stored assignment values from user-facing labels', () => {
      const meta = resolveAssignmentStatus('ACK_OVERDUE');
      expect(meta.value).toBe('ACK_OVERDUE');
      expect(meta.label).toBe('Ack overdue');
      expect(meta.badgeText).toBe('✕ ACK OVERDUE');
      expect(meta.variant).toBe('error');
    });
  });

  describe('Centralization of record type statuses', () => {
    it('provides centralized descriptors for transport requests', () => {
      expect(REQUEST_STATUS_DESCRIPTORS['NEW']).toBeDefined();
      expect(REQUEST_STATUS_DESCRIPTORS['REVIEWING']).toBeDefined();
      expect(REQUEST_STATUS_DESCRIPTORS['ACCEPTED']).toBeDefined();
      expect(REQUEST_STATUS_DESCRIPTORS['REJECTED']).toBeDefined();
    });

    it('provides centralized descriptors for assignments', () => {
      expect(ASSIGNMENT_STATUS_DESCRIPTORS['AWAITING_ACK']).toBeDefined();
      expect(ASSIGNMENT_STATUS_DESCRIPTORS['ACK_OVERDUE']).toBeDefined();
      expect(ASSIGNMENT_STATUS_DESCRIPTORS['IN_PROGRESS']).toBeDefined();
      expect(ASSIGNMENT_STATUS_DESCRIPTORS['DISCREPANCY']).toBeDefined();
      expect(ASSIGNMENT_STATUS_DESCRIPTORS['COMPLETED']).toBeDefined();
    });
  });

  describe('Safe handling of unknown or missing values (does not break rendering)', () => {
    it('returns a safe fallback descriptor for null or undefined request status', () => {
      const nullMeta = resolveRequestStatus(null);
      expect(nullMeta).toEqual(UNKNOWN_STATUS_DESCRIPTOR);

      const undefinedMeta = resolveRequestStatus(undefined);
      expect(undefinedMeta).toEqual(UNKNOWN_STATUS_DESCRIPTOR);
    });

    it('returns a safe non-breaking descriptor for unrecognized request strings', () => {
      const bogusMeta = resolveRequestStatus('INVALID_STATUS_VALUE');
      expect(bogusMeta.variant).toBe('info');
      expect(bogusMeta.badgeText).toBe('INVALID_STATUS_VALUE');
      expect(bogusMeta.className).toContain('bg-[#EDE6DF]');
    });

    it('returns a safe fallback descriptor for unknown assignment status', () => {
      const meta = resolveAssignmentStatus('UNKNOWN_TRIP_STAGE');
      expect(meta.variant).toBe('info');
      expect(meta.badgeText).toBe('UNKNOWN_TRIP_STAGE');
    });

    it('returns safe fallback for unknown vehicle availability or verification', () => {
      const availMeta = resolveVehicleAvailability(undefined);
      expect(availMeta).toEqual(UNKNOWN_STATUS_DESCRIPTOR);

      const verifMeta = resolveVehicleVerification(null);
      expect(verifMeta).toEqual(UNKNOWN_STATUS_DESCRIPTOR);
    });

    it('returns safe fallback for unknown driver availability', () => {
      const driverAvailMeta = resolveDriverAvailability(undefined);
      expect(driverAvailMeta).toEqual(UNKNOWN_STATUS_DESCRIPTOR);
    });
  });

  describe('Legacy and case normalization', () => {
    it('normalizes legacy ad-hoc strings like "Ack overdue" to canonical ACK_OVERDUE', () => {
      const meta = resolveAssignmentStatus('Ack overdue');
      expect(meta.value).toBe('ACK_OVERDUE');
      expect(meta.variant).toBe('error');
    });

    it('normalizes legacy vehicle availability strings like "● Available"', () => {
      const meta = resolveVehicleAvailability('● Available');
      expect(meta.value).toBe('AVAILABLE');
      expect(meta.variant).toBe('success');
    });

    it('normalizes driver availability like "● Available" and "On assignment"', () => {
      const availMeta = resolveDriverAvailability('● Available');
      expect(availMeta.value).toBe('AVAILABLE');
      expect(availMeta.variant).toBe('success');

      const onAssignMeta = resolveDriverAvailability('On assignment');
      expect(onAssignMeta.value).toBe('ON_ASSIGNMENT');
      expect(onAssignMeta.variant).toBe('new');
    });

    it('normalizes legacy driver KYC strings like "Uploaded — awaiting review"', () => {
      const meta = resolveDriverKyc('Uploaded — awaiting review');
      expect(meta.value).toBe('UPLOADED_AWAITING_REVIEW');
      expect(meta.variant).toBe('warning');
    });

    it('resolves document and subscription statuses correctly', () => {
      const docMeta = resolveDocumentStatus('VERIFIED');
      expect(docMeta.variant).toBe('success');

      const subMeta = resolveSubscriptionStatus('ACTIVE');
      expect(subMeta.variant).toBe('success');
      expect(subMeta.badgeText).toBe('✓ ACTIVE');

      const txMeta = resolveTransactionStatus('CONFIRMED');
      expect(txMeta.variant).toBe('success');
    });
  });
});
