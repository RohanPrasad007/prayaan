/**
 * Exact Schema Entity Interfaces (Difference 3)
 * Conforming directly to data.md PostgreSQL / Supabase Tables:
 * - Table `profiles`
 * - Table `businesses`
 * - Table `business_memberships`
 * - Table `business_capabilities`
 */

/**
 * Table `profiles`
 * Represents an individual authenticated human user.
 */
export interface DbProfile {
  auth_user_id: string; // Primary key (text)
  display_name: string; // User's full name / label
  status: "ACTIVE" | "INACTIVE" | "PENDING";
  created_at: string; // ISO 8601 timestamptz
}

/**
 * Table `businesses`
 * Represents an enterprise merchant / fleet legal entity.
 */
export interface DbBusiness {
  id: string; // Primary key (uuid)
  public_ref: string; // Unique public business reference (e.g. "BUS-SJ-001")
  name: string; // Company / Business legal trade name
  kind: "PROPRIETORSHIP" | "PVT_LTD" | "PARTNERSHIP" | "COOPERATIVE" | "PUBLIC_LTD" | string;
  status: "ACTIVE" | "SUSPENDED" | "PENDING_VERIFICATION";
  created_by: string; // FK to profiles.auth_user_id
  created_at: string; // ISO 8601 timestamptz
  gstin?: string; // Tax ID
  phone?: string;
  city?: string;
  state?: string;
}

/**
 * Table `business_capabilities`
 * Stores multi-tenant operational roles for a business.
 * A single business can possess both BUYER and SELLER capabilities.
 */
export type BusinessCapabilityType = "BUYER" | "SELLER" | "FLEET_OPERATOR";

export interface DbBusinessCapability {
  business_id: string; // Composite Primary Key (uuid)
  capability: BusinessCapabilityType; // Composite Primary Key (text)
  status: "ACTIVE" | "SUSPENDED";
}

/**
 * Table `business_memberships`
 * Maps authenticated user profiles to business organizations with RBAC roles.
 */
export type BusinessMemberRole = "OWNER" | "ADMIN" | "DISPATCHER" | "BUYER_AGENT" | "MEMBER";

export interface DbBusinessMembership {
  id: string; // Primary key (uuid)
  business_id: string; // FK to businesses.id
  auth_user_id: string; // FK to profiles.auth_user_id
  role: BusinessMemberRole; // Role inside business
  status: "ACTIVE" | "INVITED" | "REVOKED";
  created_at: string; // ISO 8601 timestamptz
}

