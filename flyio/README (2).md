## Rest APIs
- app.js, package.json (provided), Dockefile
- test locally
`docker build -t task-manager-fly .`

`docker run -p 3000:3000 -e API_KEY=ece1779a3apikey task-manager-fly` 
-  maps your computer’s port 3000 to the container’s port 3000, access your app at http://localhost:3000
- runs a container from the image you just built.
- sets an environment variable inside the container.

## deploy to fly.io
- (brew install)
- fly auth login
- fly launch --no-deploy
- edit fly.toml: 
```
[build] dockerfile = "Dockerfile" // Configure [build] to reference your Dockerfile

internal_port = 3000 to match the app’s listening port.
force_https = true to ensure secure connections.
auto_stop_machines = 'stop' to stop idle machines.
auto_start_machines = true to start machines on demand.
min_machines_running = 0 to allow scaling to zero.
processes = ['app'] to define the process group.
```

- set secret: `fly secrets set API_KEY=ece1779a3apikey`: used for authentication — a simple way to protect your REST API endpoints.
- accessed at: https://cloud-a3.fly.dev

- `fly scale count 1 --region yyz`, since app stores tasks in memory (using an array like let tasks = []), which means the data only exists inside the RAM of a single running container. If have two containers running (for scaling), one container’s memory won’t know what’s in the other. So  limit the app to a single machine in the Toronto region. 

## test
### No auth -> should fail
curl https://cloud-a3.fly.dev/tasks

### With auth -> should work (empty list)
curl -H "Authorization: Bearer ece1779a3apikey" https://cloud-a3.fly.dev/tasks

### Add a task
curl -X POST https://cloud-a3.fly.dev/tasks \
     -H "Authorization: Bearer ece1779a3apikey" \
     -H "Content-Type: application/json" \
     -d '{"title":"First Task"}'

# Check count
curl https://cloud-a3.fly.dev/stats

## Remarks
### stateful vs stateless
- stateless: Does not keep any data between requests or restarts. Every request is independent. This app IS stateLESS: Does not keep any data between requests or restarts. Every request is independent.
- stateful: data persistent between restarts or across instances. Needs external storage (DB, Redis, FlyVolume)

### Fly Volume 
- a persistent disk (SSD-backed storage)
- Keeps your data across VM reboots; is mounted into your app container (like /data).