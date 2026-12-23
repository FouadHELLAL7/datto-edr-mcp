import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { organizationsHandler } from '../../domains/organizations.js';
import { clearSwaggerCache } from '../../utils/swagger.js';
import { clearEnv, filterOf, jsonOf, mockFetch, setEnvCreds, type RecordedCall } from '../helpers.js';

function swaggerWith(...roots: string[]) {
  return { paths: Object.fromEntries(roots.map(r => [`/${r}`, { get: {} }])) };
}

beforeEach(() => { setEnvCreds(); clearSwaggerCache(); });
afterEach(() => { clearEnv(); vi.unstubAllGlobals(); });

const SWAGGER = '/explorer/swagger.json';
const noEndpoint = { status: 404, body: { error: { message: 'There is no method to handle GET /Organizations' } } };

describe('organizations domain', () => {
  it('calls the usual endpoints directly, without reading swagger', async () => {
    const { calls } = mockFetch([{ body: [{ id: 'x1', name: 'Acme' }] }]);
    const first = await organizationsHandler.handleCall('datto_edr_organizations_list', { limit: 10 });
    await organizationsHandler.handleCall('datto_edr_organizations_get', { id: 'o1' });
    await organizationsHandler.handleCall('datto_edr_locations_list', {});
    await organizationsHandler.handleCall('datto_edr_locations_get', { id: 'l1' });
    await organizationsHandler.handleCall('datto_edr_integrations_list', {});
    expect(calls.map(c => c.url.pathname)).toEqual([
      '/api/Organizations', '/api/Organizations/o1', '/api/Locations', '/api/Locations/l1', '/api/Integrations',
    ]);
    expect(filterOf(calls[0])).toEqual({ limit: 10, skip: 0 });
    expect(jsonOf(first)).toMatchObject({ model: 'Organizations', count: 1 });
  });

  it('falls back to the name in swagger when the usual endpoint is missing', async () => {
    const { calls } = mockFetch((call: RecordedCall) => {
      if (call.url.pathname === SWAGGER) return { body: swaggerWith('Agents', 'Organization') };
      return call.url.pathname === '/api/Organizations' ? noEndpoint : { body: [{ id: 'o1' }] };
    });
    const result = await organizationsHandler.handleCall('datto_edr_organizations_list', {});
    expect(calls.map(c => c.url.pathname)).toEqual(['/api/Organizations', SWAGGER, '/api/Organization']);
    expect(jsonOf(result)).toMatchObject({ model: 'Organization', count: 1 });
  });

  it('does not read swagger for an unknown id', async () => {
    const { calls } = mockFetch([{ status: 404, body: { error: { message: 'Unknown "Organization" id "nope".' } } }]);
    await expect(organizationsHandler.handleCall('datto_edr_organizations_get', { id: 'nope' }))
      .rejects.toThrow(/Not found \(404\)/);
    expect(calls).toHaveLength(1);
  });

  it('does not read swagger for errors other than 404', async () => {
    const { calls } = mockFetch([{ status: 401 }]);
    await expect(organizationsHandler.handleCall('datto_edr_organizations_list', {})).rejects.toThrow(/401/);
    expect(calls).toHaveLength(1);
  });

  it('explains which related models exist when the expected one is missing', async () => {
    mockFetch([noEndpoint, { body: swaggerWith('Agents', 'OrgSettings', 'organizationUsers') }]);
    await expect(organizationsHandler.handleCall('datto_edr_organizations_list', {}))
      .rejects.toThrow(/does not expose a Organizations\/Organization endpoint. Related models: organizationUsers/);
  });

  it('reports when swagger cannot be read either', async () => {
    mockFetch([{ status: 404 }]);
    await expect(organizationsHandler.handleCall('datto_edr_locations_list', {}))
      .rejects.toThrow(/Could not read acme.infocyte.com\/explorer\/swagger.json/);
  });
});
