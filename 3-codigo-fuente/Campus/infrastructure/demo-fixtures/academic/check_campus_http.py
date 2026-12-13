"""D04-01 contract over the public API; run once on a fresh synthetic PG fixture."""
import http.cookiejar
import json
import sys
import urllib.error
import urllib.parse
import urllib.request

BASE = sys.argv[1].rstrip('/')


def client():
    return urllib.request.build_opener(urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()))


def request(browser, path, body=None, headers=None, status=200):
    try:
        response = browser.open(urllib.request.Request(BASE + path, body, headers or {}), timeout=10)
    except urllib.error.HTTPError as error:
        response = error
    with response:
        raw = response.read()
        assert response.code == status, (path, status, response.code, raw)
        return json.loads(raw)


def login(username):
    browser = client()
    headers = csrf(browser)
    request(browser, '/api/auth/login', urllib.parse.urlencode(dict(username=username, password='admin')).encode(), headers)
    return browser, csrf(browser)


def csrf(browser):
    token = request(browser, '/api/auth/csrf')
    return {token['headerName']: token['token']}


def lookup(identity, resource, center, key, *, status=200, code=None):
    browser, _ = identity
    query = {'key': json.dumps(key)}
    if center is not None:
        query['centerId'] = center
    actual = request(browser, '/api/academic/records/' + resource + '?' + urllib.parse.urlencode(query),
                     status=status)
    if code:
        assert actual['code'] == code, actual
        assert 'values' not in actual, actual
    return actual


def mutation(identity, resource, center, values, key=None, *, idem, status=200, code=None):
    browser, headers = identity
    payload = dict(centerId=center, values=values, key=key)
    actual = request(browser, '/api/academic/commands/' + resource, json.dumps(payload).encode(),
                     {**headers, 'Content-Type': 'application/json', 'Idempotency-Key': idem}, status)
    if code:
        assert actual['code'] == code, actual
    return actual


unauthenticated = client()
mutation((unauthenticated, csrf(unauthenticated)), 'center', 103, [103, 'SYN-C'], idem='anon', status=401, code='unauthorized')
admin = login('admin')
if len(sys.argv) > 2 and sys.argv[2] == '--read-revoked':
    lookup(admin, 'center', 101, [101], status=403, code='forbidden')
    lookup(admin, 'teaching', 101, [6003], status=403, code='forbidden')
    print('PASS: existing center and teaching rows are denied after grant revocation')
    sys.exit(0)
if len(sys.argv) > 2 and sys.argv[2] == '--disabled':
    lookup(admin, 'center', 101, [101], status=403, code='forbidden')
    mutation(admin, 'center', 103, [103, 'SYN-C'], idem='registry', status=403, code='forbidden')
    print('PASS: academic demo authority is disabled despite a valid demo session')
    sys.exit(0)

lookup((unauthenticated, {}), 'center', 101, [101], status=401, code='unauthorized')
lookup(admin, 'center', 102, [102], status=403, code='forbidden')
lookup(admin, 'center', 101, [102], status=404, code='not_found')
lookup(admin, 'group', 101, [1002], status=404, code='not_found')
lookup(admin, 'group', 101, [1999], status=404, code='not_found')
lookup(admin, 'offer', 101, [102, 1002, 402], status=404, code='not_found')
lookup(admin, 'group', 101, [], status=400, code='invalid_input')
lookup(admin, 'center', 103, [103], status=403, code='forbidden')
lookup(admin, 'stage', 101, ['PRIMARY'], status=403, code='forbidden')
for username in ('prof_normal', 'prof_tutor', 'prof_jefatura', 'fam_normal'):
    other = login(username)
    lookup(other, 'center', 101, [101], status=403, code='forbidden')
    mutation(other, 'center', 101, [101, 'NO'], [101], idem='wrong', status=403, code='forbidden')
mutation(admin, 'center', 102, [102, 'NO'], [102], idem='foreign', status=403, code='forbidden')
mutation(admin, 'center', 104, [104, 'NO'], idem='expired', status=403, code='forbidden')
mutation(admin, 'center', 101, [101, 'NO'], idem='not-registry', status=403, code='forbidden')
mutation(admin, 'group', 101, [1002, 101, '2026/2027', 'PRIMARY', 6, 'MOVE'], [1002], idem='move', status=403, code='forbidden')
for resource, values in (
    ('group', [1003, 101, '1900/1901', 'PRIMARY', 6, 'BAD']),
    ('offer', [101, 1001, 402]),
    ('enrollment', [5003, 101, 1001, 2002, '2026-09-01', '2027-07-01']),
    ('enrollment', [5003, 101, 1001, 2001, '2027-07-01', '2027-07-01']),
    ('teaching', [6003, 3001, 101, 1001, 402, '2026-09-01', '2027-07-01']),
):
    mutation(admin, resource, 101, values, idem='bad-link', status=422, code='invalid_link')

for resource, scope, values, key in (
    ('center', 103, [103, 'SYN-C'], None),
    ('center', 101, [101, 'SYN-A2'], [101]),
    ('stage', None, ['SECONDARY'], None),
    ('grade', None, ['SECONDARY', 1], None),
    ('grade', None, ['SECONDARY', 2], ['SECONDARY', 1]),
    ('year', 101, [101, '2027/2028'], None),
    ('group', 101, [1003, 101, '2027/2028', 'PRIMARY', 6, 'P6-C'], None),
    ('subject', 101, [403, 101, 'SCI'], None),
    ('offer', 101, [101, 1003, 403], None),
    ('student', 101, [2003, 101], None),
    ('enrollment', 101, [5003, 101, 1003, 2003, '2026-09-01', '2027-07-01'], None),
    ('teaching', 101, [6003, 3001, 101, 1003, 403, '2026-09-01', '2027-07-01'], None),
    ('teaching', 101, [6003, 3001, 101, 1003, 403, '2026-09-01', '2027-06-01'], [6003]),
):
    idem = resource + ('-update' if key else '-create') + ('-registry' if scope == 103 else '')
    assert mutation(admin, resource, scope, values, key, idem=idem) == {'replayed': False}
    assert mutation(admin, resource, scope, values, key, idem=idem) == {'replayed': True}
    target_key = {
        'year': values, 'stage': values, 'grade': values, 'offer': values,
    }.get(resource, values[:1])
    if scope == 103:
        lookup(admin, resource, scope, target_key, status=403, code='forbidden')
    else:
        assert lookup(admin, resource, scope, target_key) == {'values': values}
mutation(admin, 'center', 103, [103, 'OTHER'], idem='center-create-registry', status=409, code='idempotency_conflict')
print('PASS: authenticated create/update, replay, conflict, center/registry denials and invalid links')
