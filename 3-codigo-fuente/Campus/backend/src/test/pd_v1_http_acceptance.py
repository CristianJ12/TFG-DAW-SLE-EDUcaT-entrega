"""Public HTTP adaptation of f1ae866; run only against a disposable Campus demo."""
import argparse
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime
from http.cookiejar import CookieJar
import json
from pathlib import Path
from urllib.error import HTTPError
from urllib.parse import urlencode
from urllib.request import build_opener, HTTPCookieProcessor, Request

A = '/api/pd/v1/assignments/QA-PD-ASSIGNMENT-A'


class Campus:
    def __init__(self, base, user=None):
        self.base = base
        self.client = build_opener(HTTPCookieProcessor(CookieJar()))
        self.csrf = {}
        if user:
            self.token()
            self.call('/api/auth/login', form={'username': user, 'password': 'admin'})
            self.token()

    def token(self):
        token = self.call('/api/auth/csrf')
        self.csrf = {token['headerName']: token['token']}

    def call(self, path, status=200, code=None, body=None, form=None):
        data, headers = None, {}
        if form is not None:
            data = urlencode(form).encode()
            headers = {'Content-Type': 'application/x-www-form-urlencoded', **self.csrf}
        if body is not None:
            data = json.dumps(body).encode()
            headers = {'Content-Type': 'application/json', **self.csrf}
        try:
            response = self.client.open(Request(self.base + path, data=data, headers=headers), timeout=15)
        except HTTPError as error:
            response = error
        with response:
            observed, result = response.status, json.load(response)
        if isinstance(status, tuple):
            assert observed in status, (path, observed, status)
            return observed, result
        assert observed == status, (path, observed, status)
        if code:
            assert result.get('code') == code, (path, result.get('code'), code)
        return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('base', choices=[
        'http://127.0.0.1:8080',
        'http://127.0.0.1:18080',
        'http://127.0.0.1:18093',
        'http://127.0.0.1:18094',
    ])
    parser.add_argument('phase', choices=['disabled', 'before', 'reopened', 'revoked'])
    parser.add_argument('checkpoint', type=Path)
    args = parser.parse_args()
    Campus(args.base).call(A, 401, 'unauthorized')
    owner = Campus(args.base, 'prof_normal')
    if args.phase == 'disabled':
        owner.call(A, 404, 'unavailable')
        print('OK default-off')
        return
    head = Campus(args.base, 'prof_jefatura')

    def history():
        return owner.call(A + '/history')

    def revise(actor, version, op, action, text=None, status=200, code=None):
        body = dict(expectedRevision=version, operationId=op, action=action)
        if text is not None:
            body['text'] = text
        return actor.call(A + '/revisions', status, code, body)

    def conform(version, op, status=200, code=None):
        return head.call(A + '/jefatura', status, code, dict(expectedRevision=version, operationId=op))

    if args.phase in ('reopened', 'revoked'):
        checkpoint = json.loads(args.checkpoint.read_text())
        assert history() == checkpoint['history']
        if args.phase == 'reopened':
            assert not head.call(A + '/jefatura')['conformable']
            assert conform(1, 'conform') == checkpoint['receipt']
        else:
            head.call(A + '/jefatura', 403, 'forbidden')
            conform(1, 'conform', 403, 'forbidden')
            conform(2, 'revoked', 403, 'forbidden')
        assert history() == checkpoint['history']
        print('OK', args.phase)
        return

    peer = Campus(args.base, 'prof_tutor')
    assert owner.call(A) == dict(assignmentId='QA-PD-ASSIGNMENT-A', teacherId='u-teacher',
        centerId='QA-CENTER', stageId='PRIMARY', year='2026-27', level='3', group='3A', subject='QA-SUBJECT')
    empty = history()
    assert empty['events'] == empty['revisions'] == []
    denied = peer.call(A, 403, 'forbidden')
    assert peer.call(A + '-MISSING', 403, 'forbidden') == denied
    assert peer.call(A + '/history', 403, 'forbidden') == denied
    revise(peer, 0, 'peer', 'saveDraft', 'qa', 403, 'forbidden')
    for scope in ('OTHER-CENTER', 'OTHER-STAGE'):
        assert head.call('/api/pd/v1/assignments/QA-PD-' + scope + '/jefatura', 403, 'forbidden') == denied
    owner.call(A + '/revisions', 400, 'invalid_command', dict(expectedRevision=0,
        operationId='spoof', action='saveDraft', text='qa', actorId='u-head'))
    assert history() == empty
    marker = 'A' * 4000
    second = Campus(args.base, 'prof_normal')
    with ThreadPoolExecutor(2) as pool:
        pending = [pool.submit(revise, actor, 0, op, 'saveDraft', marker, (200, 409))
                   for actor, op in [(owner, 'save-a'), (second, 'save-b')]]
        observed = [result.result() for result in pending]
    assert sorted(status for status, _ in observed) == [200, 409]
    winner = 0 if observed[0][0] == 200 else 1
    saved = observed[winner][1]
    assert observed[1 - winner][1]['code'] == 'revision_conflict'
    assert history() == saved and len(saved['events']) == 1
    assert saved['events'][0]['actorId'] == 'u-teacher'
    conform(1, 'conform', 409, 'review_conflict')
    revise(owner, 0, 'finish', 'finish', status=409, code='revision_conflict')
    assert history() == saved
    closed = revise(owner, 1, 'finish', 'finish')
    assert closed['revisions'] == [{**saved['revisions'][0], 'state': 'CLOSED'}]
    assert len(closed['events']) == 2 and closed['events'][-1]['action'] == 'FINISH'
    assert head.call(A + '/jefatura')['conformable']
    op = ['save-a', 'save-b'][winner]
    assert revise(owner, 0, op, 'saveDraft', marker) == saved
    revise(owner, 0, op, 'saveDraft', 'different', 409, 'idempotency_conflict')
    assert history() == closed
    receipt = conform(1, 'conform')
    event = receipt['events'][-1]
    assert (event['action'], event['actorId'], event['revision']) == ('CONFORM', 'u-head', 1)
    when = event['at']
    assert (isinstance(when, (int, float)) and when > 0) or datetime.fromisoformat(when).utcoffset() is not None
    conform(1, 'duplicate', 409, 'review_conflict')
    assert history() == receipt
    updated = revise(owner, 1, 'save-v2', 'saveDraft', 'synthetic v2')
    assert updated['revisions'][0] == receipt['revisions'][0]
    assert updated['revisions'][1]['state'] == 'DRAFT' and not updated['revisions'][1]['conformed']
    assert updated['events'][:-1] == receipt['events']
    conform(1, 'historic', 409, 'revision_conflict')
    assert history() == updated
    args.checkpoint.write_text(json.dumps(dict(history=updated, receipt=receipt)))
    print('OK assignment, authorization, concurrency, lifecycle and idempotency')


if __name__ == '__main__':
    main()
