"""Deploy the tested, immutable GHCR image through Coolify and wait for its result."""
import json
import os
import sys
import time
import urllib.request
import urllib.error

base = os.environ['COOLIFY_URL'].rstrip('/') + '/api/v1/'
token = os.environ['COOLIFY_TOKEN']
application = os.environ['COOLIFY_APP_UUID']
tag = sys.argv[1]
if len(tag) != 40 or any(c not in '0123456789abcdef' for c in tag):
    raise SystemExit('Expected a full tested Git commit SHA')

def api(path, method='GET', payload=None):
    request = urllib.request.Request(base + path, method=method,
        headers={'Authorization': 'Bearer ' + token, 'Content-Type': 'application/json',
                 'Accept': 'application/json', 'User-Agent': 'Coolify-Deployment/1.0'},
        data=json.dumps(payload).encode() if payload is not None else None)
    try:
        with urllib.request.urlopen(request, timeout=30) as response:
            return json.load(response)
    except urllib.error.HTTPError as error:
        try:
            message = json.load(error).get('message', 'API request rejected')
        except (ValueError, AttributeError):
            message = 'Non-JSON response from ' + error.headers.get('Server', 'server')
        raise RuntimeError(f'Coolify {method} {path}: HTTP {error.code}: {message}') from None

api('applications/' + application, 'PATCH', {'docker_registry_image_tag': tag})
result = api('deploy', 'POST', {'uuid': application})
deployment = result['deployments'][0]['deployment_uuid']
print('Coolify deployment queued:', deployment, flush=True)
for _ in range(90):
    time.sleep(10)
    state = api('deployments/' + deployment)['status']
    if state == 'finished':
        app = api('applications/' + application)
        if app['docker_registry_image_tag'] != tag or app['status'] != 'running:healthy':
            raise SystemExit('Coolify completed without the expected healthy image')
        print('Tested image is healthy on Gravelines:', tag)
        break
    if state in ('failed', 'cancelled', 'canceled'):
        raise SystemExit('Coolify deployment ' + state + ': ' + deployment)
else:
    raise SystemExit('Timed out waiting for Coolify deployment: ' + deployment)
