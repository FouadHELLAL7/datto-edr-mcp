import { defineDomain, defineTool } from '../utils/tooling.js';
import { assertIdSegment, buildFilter, idShape, listPage, listShape } from '../utils/filter.js';
import { withModel } from '../utils/swagger.js';

// Organizations and Locations arrived in Datto EDR in October 2023 and are not
// used by any public API client. The first name of each list was confirmed on a
// live instance and is called directly; if an instance answers 404 for it,
// withModel looks the name up in that instance's swagger description.
const ORGANIZATION_MODELS = ['Organizations', 'Organization'];
const LOCATION_MODELS = ['Locations', 'Location'];
const INTEGRATION_MODELS = ['Integrations', 'Integration'];

const resolvedNote = 'If this instance does not expose the usual endpoint, it is looked up in /explorer/swagger.json, and the error lists related models to query with datto_edr_raw_request.';

const tools = [
  defineTool({
    name: 'datto_edr_organizations_list',
    description: `List Datto EDR organizations (tenants/customers). ${resolvedNote}`,
    shape: listShape,
    handler: async (args, client) => withModel(client, ORGANIZATION_MODELS, 'organization', model =>
      listPage(client, model, buildFilter(args, args.where))),
  }),
  defineTool({
    name: 'datto_edr_organizations_get',
    description: `Get one Datto EDR organization by id. ${resolvedNote}`,
    shape: idShape,
    handler: async ({ id }, client) => withModel(client, ORGANIZATION_MODELS, 'organization', model =>
      client.get(`${model}/${assertIdSegment(id)}`)),
  }),
  defineTool({
    name: 'datto_edr_locations_list',
    description: `List Datto EDR locations (sites inside organizations). Filter by organization through "where" once you know the field name (datto_edr_api_models). ${resolvedNote}`,
    shape: listShape,
    handler: async (args, client) => withModel(client, LOCATION_MODELS, 'location', model =>
      listPage(client, model, buildFilter(args, args.where))),
  }),
  defineTool({
    name: 'datto_edr_locations_get',
    description: `Get one Datto EDR location by id. ${resolvedNote}`,
    shape: idShape,
    handler: async ({ id }, client) => withModel(client, LOCATION_MODELS, 'location', model =>
      client.get(`${model}/${assertIdSegment(id)}`)),
  }),
  defineTool({
    name: 'datto_edr_integrations_list',
    description: `List configured integrations (RMM, PSA, RocketCyber...). ${resolvedNote}`,
    shape: listShape,
    handler: async (args, client) => withModel(client, INTEGRATION_MODELS, 'integration', model =>
      listPage(client, model, buildFilter(args, args.where))),
  }),
];

export const organizationsHandler = defineDomain(tools);
