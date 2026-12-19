import test from 'node:test';
import assert from 'node:assert';

// Set API key before importing the service
process.env.NGENIC_API_KEY = 'test-api-key-12345';

import NgenicService from './ngenic-service.mjs';

test('TIMEZONE getter - default Europe/Stockholm', () => {
  delete process.env.NGENIC_TIMEZONE;
  assert.strictEqual(NgenicService.TIMEZONE, 'Europe/Stockholm');
});

test('TIMEZONE getter - respects NGENIC_TIMEZONE', () => {
  process.env.NGENIC_TIMEZONE = 'America/New_York';
  assert.strictEqual(NgenicService.TIMEZONE, 'America/New_York');
  delete process.env.NGENIC_TIMEZONE;
});

test('getRooms rejects missing tuneUuid', async () => {
  const service = new NgenicService();
  const result = await service.getRooms('');
  assert.strictEqual(result.success, false);
  assert.strictEqual(result.error, 'tuneUuid är obligatoriskt');
});

test('getRooms rejects undefined tuneUuid', async () => {
  const service = new NgenicService();
  const result = await service.getRooms(undefined);
  assert.strictEqual(result.success, false);
  assert.strictEqual(result.error, 'tuneUuid är obligatoriskt');
});

test('getRoomByUuid rejects missing tuneUuid', async () => {
  const service = new NgenicService();
  const result = await service.getRoomByUuid('', 'room-1');
  assert.strictEqual(result.success, false);
});

test('getMeasurementTypes rejects missing tuneUuid', async () => {
  const service = new NgenicService();
  const result = await service.getMeasurementTypes('', 'node-1');
  assert.strictEqual(result.success, false);
  assert.strictEqual(result.error, 'tuneUuid är obligatoriskt');
});

test('getMeasurementTypes rejects missing nodeUuid', async () => {
  const service = new NgenicService();
  const result = await service.getMeasurementTypes('tune-1', '');
  assert.strictEqual(result.success, false);
  assert.strictEqual(result.error, 'nodeUuid är obligatoriskt');
});

test('getTuneDetails rejects missing tuneUuid', async () => {
  const service = new NgenicService();
  const result = await service.getTuneDetails('');
  assert.strictEqual(result.success, false);
  assert.strictEqual(result.error, 'tuneUuid är obligatoriskt');
});

test('getControlSettings rejects missing tuneUuid', async () => {
  const service = new NgenicService();
  const result = await service.getControlSettings('');
  assert.strictEqual(result.success, false);
  assert.strictEqual(result.error, 'tuneUuid är obligatoriskt');
});

test('getNodeStatus rejects missing tuneUuid', async () => {
  const service = new NgenicService();
  const result = await service.getNodeStatus('');
  assert.strictEqual(result.success, false);
  assert.strictEqual(result.error, 'tuneUuid är obligatoriskt');
});

test('getLatestMeasurement rejects missing tuneUuid', async () => {
  const service = new NgenicService();
  const result = await service.getLatestMeasurement('', 'node-1', 'temperature_C');
  assert.strictEqual(result.success, false);
  assert.strictEqual(result.error, 'tuneUuid är obligatoriskt');
});

test('getLatestMeasurement rejects missing nodeUuid', async () => {
  const service = new NgenicService();
  const result = await service.getLatestMeasurement('tune-1', '', 'temperature_C');
  assert.strictEqual(result.success, false);
  assert.strictEqual(result.error, 'nodeUuid är obligatoriskt');
});

test('getLatestMeasurement rejects missing type', async () => {
  const service = new NgenicService();
  const result = await service.getLatestMeasurement('tune-1', 'node-1', '');
  assert.strictEqual(result.success, false);
  assert.strictEqual(result.error, 'type är obligatoriskt');
});

test('_toStockholmISO formats Date to ISO 8601', () => {
  const service = new NgenicService();
  const date = new Date('2026-12-18T15:41:41Z');
  const result = service._toStockholmISO(date);
  assert.strictEqual(typeof result, 'string');
  assert.ok(result.includes('T'));
  assert.ok(result.includes('+') || result.includes('-'));
});

test('_formatStockholmTime returns null for null input', () => {
  const service = new NgenicService();
  assert.strictEqual(service._formatStockholmTime(null), null);
});

test('_formatStockholmTime returns null for empty string', () => {
  const service = new NgenicService();
  assert.strictEqual(service._formatStockholmTime(''), null);
});

test('_formatStockholmTime formats valid ISO time', () => {
  const service = new NgenicService();
  const result = service._formatStockholmTime('2026-12-18T15:55:40Z');
  assert.strictEqual(typeof result, 'string');
  assert.ok(result.length > 0);
});

test('_formatStockholmTime handles invalid strings gracefully', () => {
  const service = new NgenicService();
  const result = service._formatStockholmTime('not-a-date');
  assert.strictEqual(result, 'not-a-date');
});

test('_handleError handles 401 Unauthorized', () => {
  const service = new NgenicService();
  const error = { response: { status: 401 }, message: 'Unauthorized' };
  const result = service._handleError(error);
  assert.strictEqual(result.success, false);
  assert.strictEqual(result.statusCode, 401);
  assert.ok(result.error.includes('Unauthorized'));
});

test('_handleError handles 403 Forbidden', () => {
  const service = new NgenicService();
  const error = { response: { status: 403 }, message: 'Forbidden' };
  const result = service._handleError(error);
  assert.strictEqual(result.success, false);
  assert.strictEqual(result.statusCode, 403);
});

test('_handleError handles 404 Not Found', () => {
  const service = new NgenicService();
  const error = { response: { status: 404 }, message: 'Not Found' };
  const result = service._handleError(error);
  assert.strictEqual(result.success, false);
  assert.strictEqual(result.statusCode, 404);
});

test('_handleError handles 429 Too Many Requests', () => {
  const service = new NgenicService();
  const error = { response: { status: 429 }, message: 'Too Many Requests' };
  const result = service._handleError(error);
  assert.strictEqual(result.success, false);
  assert.strictEqual(result.statusCode, 429);
});

test('_handleError handles ECONNABORTED timeout', () => {
  const service = new NgenicService();
  const error = { code: 'ECONNABORTED', message: 'Timeout' };
  const result = service._handleError(error);
  assert.strictEqual(result.success, false);
  assert.strictEqual(result.statusCode, 'TIMEOUT');
});

test('_handleError handles unknown errors', () => {
  const service = new NgenicService();
  const error = new Error('Something went wrong');
  const result = service._handleError(error);
  assert.strictEqual(result.success, false);
  assert.strictEqual(result.error, 'Something went wrong');
  assert.strictEqual(result.statusCode, 'N/A');
});

test('getAvailableEndpoints returns array of endpoint definitions', () => {
  const endpoints = NgenicService.getAvailableEndpoints();
  assert.ok(Array.isArray(endpoints));
  assert.ok(endpoints.length > 0);
  assert.ok(endpoints.some((e) => e.path === '/tunes'));
  assert.ok(endpoints.some((e) => e.path === '/tunes/{tuneUuid}'));
  assert.ok(endpoints.some((e) => e.path === '/tunes/{tuneUuid}/controlsettings'));
  assert.ok(endpoints.some((e) => e.path === '/tunes/{tuneUuid}/nodestatus'));
  assert.ok(
    endpoints.some((e) => e.path === '/tunes/{tuneUuid}/measurements/{nodeUuid}/latest')
  );
});

test('getAvailableEndpoints entries have method, path, description', () => {
  const endpoints = NgenicService.getAvailableEndpoints();
  for (const endpoint of endpoints) {
    assert.ok(endpoint.method);
    assert.ok(endpoint.path);
    assert.ok(endpoint.description);
  }
});

test('constructor throws when NGENIC_API_KEY is not set', () => {
  const originalKey = process.env.NGENIC_API_KEY;
  delete process.env.NGENIC_API_KEY;
  assert.throws(() => new NgenicService(), /NGENIC_API_KEY/);
  process.env.NGENIC_API_KEY = originalKey;
});

test('constructor does not throw when NGENIC_API_KEY is set', () => {
  process.env.NGENIC_API_KEY = 'test-key';
  assert.doesNotThrow(() => new NgenicService());
});