# Project Overview
This repository contains a series of cloud computing exercise focused on containerization, microservices architecture, and modern deployment strategies.
Exercises handouts are taken from https://www.eecg.utoronto.ca/~cying/courses/ece1779-cloud/assignments/ (ECE1779 Cloud Computing at University of Toronto)

## Containerized Microservices (Docker Compose)
This exercise builds a multi-container task management REST API to demonstrate local orchestration and backend architecture.

Architecture: A Node.js/Express API connected to a PostgreSQL database for persistent storage and a Redis instance for caching.

Data Modeling: Utilizes PostgreSQL's JSONB data type to store flexible task data natively.

Orchestration: Fully containerized using Docker and Docker Compose. Configured custom bridge networks for secure service-to-service communication, volume mounts for database persistence, and health checks to ensure proper startup sequencing.

##  Edge Deployment & Serverless PaaS (Fly.io)
This exercise refactors the API into a stateless architecture and deploys it to the public internet using a Platform as a Service (PaaS).

Architecture: A stateless Node.js REST API utilizing in-memory data structures, designed to be ephemeral and easily scalable.

Security: Implemented custom middleware to enforce API key authentication (via Bearer tokens) across protected routes.

Deployment: Containerized the application and deployed it to Fly.io. Configured the app for edge routing and scale-to-zero efficiency to minimize idle compute costs.

##  Kubernetes Orchestration (minikube)
This exercise transitions the stateless API from a PaaS environment into a self-managed Kubernetes cluster, demonstrating enterprise-grade container orchestration.

Architecture: Deployed the Node.js API to a local Kubernetes cluster (minikube) with a multi-replica configuration for high availability.

Kubernetes Manifests: Authored custom YAML manifests to define standard Kubernetes objects:

Deployments: Managed pod replicas and lifecycle.

Services: Configured a LoadBalancer to distribute traffic across active pod instances.

Secrets: Securely injected base64-encoded API keys into the environment.

Reliability: Implemented readiness probes (HTTP GET checks) to ensure traffic is only routed to healthy pods. Added /instance routing logic to track individual pod hostnames behind the load balancer.