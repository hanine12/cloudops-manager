# Security check

## Verified
- No real .env file, private key or AWS access key was found in the Git history.
- The deployment reads the server host, user, SSH key and known hosts from GitHub Secrets.
- The database password and JWT secret are kept in a .env file on the server.
- The seeded account passwords were changed on the deployed application.

## Known limits
- The application is served over HTTP, not HTTPS.
- Example and test passwords appear in the repository. They are for local use and tests only.
- A new, empty database is seeded with default passwords, which must be changed after the first deployment.