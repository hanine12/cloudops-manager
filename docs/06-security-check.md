# Security check

## Verified
- No real .env file, private key or AWS access key was found in the Git history.
- The deployment reads the server host, user, SSH key and known hosts from GitHub Secrets.
- The database password and JWT secret are kept in a .env file on the server.

## Known limits
- The deployed demo still uses the seeded account passwords, which are public in the repository. Anyone who can reach the app can log in as admin.
- The application is served over HTTP, not HTTPS.
- Example and test passwords appear in the repository. They are for local use and tests only.
- A new, empty database is seeded with the same default passwords.