# CloudOps Manager

![CI](https://github.com/hanine12/cloudops-manager/actions/workflows/ci.yml/badge.svg)

A web platform to manage cloud projects, servers and applications, watch CPU and RAM, and handle alerts.

**Stack:** Next.js, NestJS, TypeScript, Prisma, PostgreSQL, Docker, GitHub Actions, AWS EC2.

**Features:** JWT login with three roles, projects and environments, teams, servers, applications, monitoring charts, alert rules and incidents, dashboard.

## Documentation

- [User needs](docs/01-user-needs.md)
- [Architecture](docs/02-architecture.md)
- [Data model](docs/03-data-model.md)
- [Use cases](docs/04-use-cases.md)
- [User guide](docs/05-user-guide.md)
- [Security check](docs/06-security-check.md)
- [API and data model proof](docs/07-api-proof.md)
- [Diagrams](docs/08-diagrams.md)

## Run with Docker

The whole platform (PostgreSQL, API and web app) starts with one command. You only need Docker.

### 1. Get the code

```bash
git clone https://github.com/hanine12/cloudops-manager.git
cd cloudops-manager
```

### 2. Create the `.env` file

```bash
cp .env.example .env          # Windows PowerShell: Copy-Item .env.example .env
```

Open `.env` and replace the two secrets: `POSTGRES_PASSWORD` (letters and digits only) and `JWT_SECRET` (a long random string). Never commit this file.

### 3. Start everything

```bash
docker compose up --build -d
```

The first start takes a few minutes. The database schema is created and the demo data is loaded automatically.

### 4. Open the app

| What | Where |
|---|---|
| Web app | http://localhost:3000 |
| API | http://localhost:4000 |
| Swagger (API docs) | http://localhost:4000/api/docs |

Demo accounts (password for all three: `Password123!`):

| Role | Email | Can do |
|---|---|---|
| Admin | admin@cloudops.com | Everything, including deletes and user management |
| DevOps | devops@cloudops.com | Read, create and edit projects and servers |
| Viewer | viewer@cloudops.com | Read only |

These accounts are for the demo only. Change the passwords before any real use.

### Useful commands

```bash
docker compose ps                 # state of the services
docker compose logs -f api        # follow the API logs
docker compose down               # stop (the data is kept)
docker compose down -v            # stop and delete the database
```

### Run the published images

Every merge to `main` publishes ready-to-run images to GitHub Container Registry. To run a published version without building (for example `0.1.0`):

```bash
IMAGE_TAG=0.1.0 docker compose pull
IMAGE_TAG=0.1.0 docker compose up -d --no-build
```

## Tests

Run these in the `backend` folder (Node.js 26, after `npm ci` and `npx prisma generate`):

```bash
npm test                 # unit tests
npm run test:cov         # unit tests with coverage
npm run test:e2e:local   # integration tests (Windows PowerShell and Docker)
```

The API also has a public health check: `GET /health`.

## CI/CD

- Every pull request runs: backend lint, tests and build, backend integration tests, frontend lint and build, and a Docker smoke test that starts the whole stack and logs in.
- Merging to `main` builds and publishes the backend and frontend images to `ghcr.io/hanine12`.
- Releases are tagged `vX.Y.Z`.

## Architecture

![CloudOps Manager on AWS](docs/images/architecture.png)

- Code lives on GitHub. Every pull request runs lint, tests, build and a Docker smoke test.
- A merge to `main` builds the images, publishes them to GitHub Container Registry and deploys them to one AWS EC2 VM over SSH.
- The VM sits in a public subnet of a VPC behind an internet gateway, with an Elastic IP. The security group opens ports 22, 3000 and 4000 only.
- The VM runs `docker-compose.prod.yml`: web (Next.js), api (NestJS), a one-shot migration job and PostgreSQL in a container whose data lives in a Docker volume on the EBS disk.
- The database has no published port: only the API container can reach it.

Live demo: http://52.3.95.30:3000 (reachable only while the Learner Lab session is running).