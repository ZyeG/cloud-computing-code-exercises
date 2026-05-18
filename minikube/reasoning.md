# Reasoning

## Question 1: What did you expect to be the hardest part of the assignment, and why?
I expected the hardest part of the assignment to be configuring the load balancer and interacting correctly with multiple replicas. Managing the state of an application with an in-memory datastore across multiple pods in a Kubernetes deployment introduces challenges compared to local or single-instance testing. Ensuring requests successfully land and read the same data correctly requires coordinating the replicas effectively.

## Question 2: What was actually the hardest part?
The most challenging part proved to be creating the Kubernetes YAML manifests, particularly maintaining correct indentation and configuring the readiness probe and secret. Validating that `deployment.yaml` accurately mapped the labels, matched the service, consumed the correct Secret environment variables, and didn't attempt to pull the image from a remote registry required careful attention to detail.

## Question 3: How did you use AI tools (if any) to help you?
I used GitHub Copilot to assist in scaffolding the Node.js Express APIs, particularly the authentication middleware and the endpoints. I also used it to quickly generate the baseline structure of the Kubernetes YAML files (Deployment, Service, Secret) based on the assignment description, and modified it to ensure the configurations (e.g., `imagePullPolicy: Never`, base64 encoding for the secret) accurately matched the assignment requirements.