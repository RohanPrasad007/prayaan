# External systems

| System                       | Purpose                              | Authority/limitation                               | Secrets                             |
| ---------------------------- | ------------------------------------ | -------------------------------------------------- | ----------------------------------- |
| Better Auth                  | Email OTP, users, sessions           | Identity only; business/driver auth remains VT     | Auth secret, SMTP server-side       |
| PostgreSQL/Supabase          | Transactional DB and extensions      | SQL migrations and RLS are authoritative           | Owner/runtime URLs server-side      |
| Supabase Storage             | Private media/evidence               | VT API authorizes signed access                    | Service role server-side            |
| Supabase Realtime            | Private Trade Chat invalidation      | Event means refetch; not record authority          | Service/JWT secrets server-side     |
| QStash or approved scheduler | Bounded worker trigger               | Exactly one scheduler                              | Token/signing keys server-side      |
| Geoapify / OpenRouteService  | Geocode and road reference           | Not truck-certified; does not alter agreed freight | API key server-side                 |
| data.gov.in/AGMARKNET        | Market reference                     | Attributed reference only; never reprices supply   | API key server-side                 |
| India Post PIN data          | Address suggestion                   | Not proof of address                               | Snapshot/import controls            |
| SMTP provider                | OTP/action email                     | Delivery channel, not identity authority           | Credentials server-side             |
| Expo push                    | Optional driver signal               | Delivery is not canonical state                    | Access token server-side            |
| Turnstile                    | Optional abuse challenge             | Enable only after every client integrates          | Secret server-side, site key public |
| Upstash Redis                | Optional distributed transient state | Fail behavior must be explicit                     | REST credentials server-side        |
| Sentry/PostHog               | Optional observability               | Privacy/redaction required                         | Project keys per exposure model     |

Provider enablement requires preview verification, documented degradation, and
updated environment/deployment guidance. Historical provider probes do not prove
the fresh VT deployment is configured.
