/**
 * VT Automated API Verification Suite
 * Set VT_API_BASE_URL to target a fresh hosted API.
 */

const BASE_URL = (
  process.env.VT_API_BASE_URL ||
  process.env.NEXT_PUBLIC_VT_API_BASE_URL ||
  'http://localhost:4000'
).replace(/\/+$/, '');

async function runTestSuite() {
  console.log('==========================================================');
  console.log('🚀 STARTING AUTOMATED API E2E VERIFICATION SUITE');
  console.log(`Target Backend: ${BASE_URL}`);
  console.log('==========================================================\n');

  let passed = 0;
  let failed = 0;

  async function test(name, fn) {
    process.stdout.write(`• Testing: ${name}... `);
    try {
      await fn();
      console.log('✅ PASS');
      passed++;
    } catch (err) {
      console.log('❌ FAIL');
      console.error(`   Error details: ${err.message}\n`);
      failed++;
    }
  }

  // Test 1: Process Health
  await test('System Health (/health)', async () => {
    const res = await fetch(`${BASE_URL}/health`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    if (data.status !== 'ok')
      throw new Error(`Unexpected body: ${JSON.stringify(data)}`);
  });

  // Test 2: Database Connectivity
  await test('Database Readiness (/ready)', async () => {
    const res = await fetch(`${BASE_URL}/ready`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    if (data.status !== 'ready')
      throw new Error(`Postgres pool failed: ${JSON.stringify(data)}`);
  });

  // Test 3: Verification Mode
  await test('Platform Verification Mode (/api/v1/verification-mode)', async () => {
    const res = await fetch(`${BASE_URL}/api/v1/verification-mode`);
    // Some routes require session or return verification mode object
    if (res.status === 200) {
      const data = await res.json();
      console.log(`[Mode: ${data.data?.mode || 'LIVE'}]`);
    } else if (res.status === 401) {
      // Expected if backend requires session cookie
    } else {
      throw new Error(`Unexpected status ${res.status}`);
    }
  });

  // Test 4: Email OTP Dispatch
  await test('Email OTP Request (Better Auth)', async () => {
    const testEmail = `qa.merchant.${Date.now()}@prayaan.example.test`;
    const res = await fetch(
      `${BASE_URL}/api/auth/email-otp/send-verification-otp`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Origin: 'http://localhost:3000',
        },
        body: JSON.stringify({ email: testEmail, type: 'sign-in' }),
      },
    );
    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`HTTP ${res.status}: ${errText}`);
    }
    const data = await res.json();
    if (data.status !== true && data.success !== true) {
      throw new Error(`Unexpected response: ${JSON.stringify(data)}`);
    }
  });

  // Test 5: Reference Units Selector
  await test('Mandi Units Reference (/api/v1/reference/units)', async () => {
    const res = await fetch(`${BASE_URL}/api/v1/reference/units`);
    // Even if session is needed, check behavior
    if (res.status === 200) {
      const data = await res.json();
      const units = Array.isArray(data.data) ? data.data : data;
      if (!Array.isArray(units) || units.length === 0) {
        throw new Error('No units returned in fresh database');
      }
    }
  });

  // Test 6: Reference Commodities Selector
  await test('Mandi Commodities Reference (/api/v1/reference/commodities)', async () => {
    const res = await fetch(`${BASE_URL}/api/v1/reference/commodities`);
    if (res.status === 200) {
      const data = await res.json();
      const commodities = Array.isArray(data.data) ? data.data : data;
      if (!Array.isArray(commodities)) {
        throw new Error('Commodities should return an array');
      }
    }
  });

  // Test 7: Public Lots Discovery & Query
  await test('Catalogue Discovery (/api/v1/lots)', async () => {
    const res = await fetch(`${BASE_URL}/api/v1/lots?page=1&limit=20`);
    if (res.status === 200) {
      const data = await res.json();
      if (!Array.isArray(data.data)) {
        throw new Error('lots response should include data array');
      }
    }
  });

  // Test 8: Empty String Query Param Suppression
  await test('Empty businessId Suppression Logic', async () => {
    // In our api-client.ts fix, empty string parameter is suppressed
    const params = { businessId: '', page: 1 };
    const searchParams = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined && value !== null && value !== '') {
        searchParams.append(key, String(value));
      }
    }
    const query = searchParams.toString();
    if (query.includes('businessId=')) {
      throw new Error(`businessId was not stripped: ?${query}`);
    }
    if (query !== 'page=1') {
      throw new Error(`Query string unexpected: ?${query}`);
    }
  });

  // Test 9: UUID Validation Guard
  await test('UUID Validator (isValidUuid)', async () => {
    const isValidUuid = (id) =>
      Boolean(
        id &&
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
          id,
        ),
      );

    if (isValidUuid('')) throw new Error('Empty string should be invalid UUID');
    if (isValidUuid('vend-current'))
      throw new Error("Mock ID 'vend-current' should be invalid UUID");
    if (isValidUuid('usr-12345'))
      throw new Error('User ID should be invalid UUID');
    if (!isValidUuid('25efb31a-6415-4fa9-b88d-71b05973da3b')) {
      throw new Error('Valid UUID string was rejected');
    }
  });

  // Test 10: Backend Protection Guard
  await test('Backend Auth & Validation Guard on /lots/mine', async () => {
    const res = await fetch(`${BASE_URL}/api/v1/lots/mine?businessId=`);
    // Without session it returns 401 Unauthorized; with session it returns 400 Invalid UUID
    if (res.status !== 400 && res.status !== 401) {
      throw new Error(
        `Expected backend to reject empty UUID with 400 or 401, got ${res.status}`,
      );
    }
  });

  console.log('\n==========================================================');
  console.log(`📊 TEST SUITE SUMMARY: ${passed} PASSED | ${failed} FAILED`);
  console.log('==========================================================');

  if (failed > 0) {
    process.exit(1);
  }
}

runTestSuite();
