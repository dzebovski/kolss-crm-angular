import { parseV2ProjectsQuery, toV2ProjectsQueryParams } from './v2-projects-query';

describe('v2 projects list query', () => {
  it('parses known statuses in chip order and drops unknown ones', () => {
    const query = parseV2ProjectsQuery({
      view: 'kanban',
      sort: 'activity',
      q: 'kow',
      manager: 'm-1',
      status: 'installation,bogus,production,measurement_design',
    });
    expect(query).toEqual({
      view: 'kanban',
      sort: 'activity',
      q: 'kow',
      manager: 'm-1',
      statuses: ['measurement_design', 'installation'],
    });
  });

  it('falls back to the list and empty filters', () => {
    expect(parseV2ProjectsQuery({ view: 'grid', sort: 'name' })).toEqual({
      view: 'list',
      sort: 'created',
      q: '',
      manager: '',
      statuses: [],
    });
  });

  it('drops defaults from the query params', () => {
    expect(
      toV2ProjectsQueryParams({
        view: 'list',
        sort: 'created',
        q: '  ',
        manager: '',
        statuses: [],
      }),
    ).toEqual({
      view: null,
      sort: null,
      q: null,
      manager: null,
      status: null,
    });
    expect(
      toV2ProjectsQueryParams({
        view: 'list',
        sort: 'activity',
        q: ' W02 ',
        manager: 'm-1',
        statuses: ['factory_approval', 'cancelled'],
      }),
    ).toEqual({
      view: null,
      sort: 'activity',
      q: 'W02',
      manager: 'm-1',
      status: 'factory_approval,cancelled',
    });
  });
});
