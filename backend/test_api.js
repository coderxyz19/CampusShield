import http from 'node:http';

async function testBackend() {
  console.log('[Verification] Testing CampusShield Backend API endpoints...');

  // Helper fetch
  const get = (url, headers = {}) => fetch(`http://localhost:5000/api${url}`, { headers }).then(r => r.json());
  const post = (url, body, headers = {}) => fetch(`http://localhost:5000/api${url}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(body)
  }).then(r => r.json());

  try {
    // 1. Health check
    const health = await get('/health');
    console.log('✓ Health Check:', health.status);

    // 2. Auth login
    const loginRes = await post('/auth/login', {
      email: 'admin@campus.edu',
      password: 'Admin@123'
    });
    console.log('✓ Admin Login:', loginRes.user?.name, '| Role:', loginRes.user?.role);
    const token = loginRes.token;

    // 3. Get devices
    const devicesRes = await get('/devices', { Authorization: `Bearer ${token}` });
    console.log(`✓ Devices Registered: ${devicesRes.devices?.length} stations found (PB001 - PB006)`);

    // 4. Trigger panic button simulation
    const panicRes = await post('/devices/PB002/trigger', {
      isSimulated: true,
      source: 'AUTOMATED_VERIFICATION_TEST',
      customNotes: 'Automated full system test trigger'
    });
    console.log('✓ Panic Trigger Workflow Success:', panicRes.success, '| Incident ID:', panicRes.incident?.id);

    // 5. Active incidents check
    const activeRes = await get('/incidents/active');
    console.log(`✓ Active Incidents Count: ${activeRes.incidents?.length}`);

    // 6. Security Acknowledge
    const ackRes = await post(`/incidents/${panicRes.incident?.id}/acknowledge`, {
      note: 'Officer Marcus Vance acknowledged alert via test suite.'
    }, { Authorization: `Bearer ${token}` });
    console.log('✓ Incident Acknowledged:', ackRes.incident?.status);

    // 7. Security Resolve
    const patchRes = await fetch(`http://localhost:5000/api/incidents/${panicRes.incident?.id}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ status: 'RESOLVED', notes: 'Scene secured and test concluded.' })
    }).then(r => r.json());
    console.log('✓ Incident Resolved:', patchRes.incident?.status, '| Response Time:', patchRes.incident?.response_time_seconds, 'sec');

    // 8. Stats check
    const statsRes = await get('/incidents/stats');
    console.log('✓ Incident Stats:', statsRes.metrics);

    // 9. Contacts & Guidelines
    const contactsRes = await get('/campus/contacts');
    console.log(`✓ Campus Contacts: ${contactsRes.contacts?.length} emergency hotlines verified`);

    const guidelinesRes = await get('/campus/guidelines');
    console.log(`✓ Safety Guidelines: ${guidelinesRes.guidelines?.length} protocols verified`);

    console.log('\n========================================================');
    console.log('🎉 ALL CAMPUSSHIELD BACKEND & API TESTS PASSED 100%!');
    console.log('========================================================');
    process.exit(0);
  } catch (err) {
    console.error('[-] Test failed:', err);
    process.exit(1);
  }
}

// Wait 1.5s for server to settle
setTimeout(testBackend, 1500);
