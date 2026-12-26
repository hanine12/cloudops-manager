# CloudOps Manager user guide

CloudOps Manager helps you keep track of projects, environments, servers,
applications, teams, and alerts. The actions available to you depend on your
account role.

## 1. Sign in or create an account

1. Open CloudOps Manager in your browser. For a local setup, go to
   [http://localhost:3000](http://localhost:3000).
2. Enter your email and password, then select **Sign in**.
3. To register, select **Register** on the sign-in page and enter your name,
   email, and a password of at least eight characters. New accounts start with
   the **Viewer** role and are signed in after registration.

Select **Log out** in the top-right corner when you are finished.

## 2. Roles and permissions

| Action | Viewer | DevOps | Admin |
| --- | :---: | :---: | :---: |
| View the dashboard, projects, servers, applications, teams, and alerts | Yes | Yes | Yes |
| Create or edit projects, servers, applications, teams, and alert rules | No | Yes | Yes |
| Add or remove team members; assign or unassign projects | No | Yes | Yes |
| Resolve incidents | No | Yes | Yes |
| Delete projects, servers, applications, teams, and alert rules | No | No | Yes |
| Manage user accounts (through the API) | No | No | Yes |

The app hides actions your role cannot use, and the API also checks your
permissions. User account management has no page in the web app; Admins can use
the API documentation at `/api/docs`.

## 3. Find your way around

The navigation menu contains **Dashboard**, **Projects**, **Servers**,
**Applications**, **Alerts**, and **Teams**. On a small screen, use **Open
menu** to show the navigation. The top bar shows your name and role.

List pages provide search, filters, and pagination where available. Search
updates after a short pause. Use **Previous** and **Next** to move between
pages. Linked project, server, and team names open their details.

## 4. Dashboard

The dashboard summarizes project, server, and application counts, along with
open alerts. It shows recent fleet CPU and RAM usage, availability, server and
application status breakdowns, alerts by severity, and the five latest
incidents. Use the dashboard filters to change the project or time period where
available. Select a server or **View all** to open its details or the incidents
list.

## 5. Projects and environments

A project groups its environments and servers.

1. Open **Projects** and select **New project** (DevOps or Admin).
2. Enter a name, an optional description, and a status: **Active** or
   **Archived**.
3. Select the project's name to view its details. Use **Edit** to change it.
   Only an Admin can delete it. Deleting a project also deletes its servers,
   environments, and applications; the app asks you to confirm.

Each project can have one **DEV**, one **STAGING**, and one **PROD**
environment. On the project details page, use **Add DEV**, **Add STAGING**, or
**Add PROD**. Only environments that do not already exist are offered. An
Admin can delete an environment; its applications are deleted with it.

## 6. Servers

Servers are inventory records for virtual machines (VMs) or VPS instances; the
app does not provision or connect to the machines.

1. Open **Servers** and select **New server** (DevOps or Admin).
2. Choose a project and enter the server name, provider, region, CPU in vCPUs,
   RAM and storage in GB, and IP address.
3. Choose **Online**, **Offline**, or **Maintenance**, then save.
4. Select the server name to view its details, including its project,
   applications, monitoring data, and alerts.

The form checks that the IP address is valid and shows an error if it is not.
Only an Admin can delete a server.

## 7. Applications

An application record represents an application deployed on a server in one of
that server project's environments.

1. Open **Applications** and select **New application** (DevOps or Admin).
2. Enter the application name and version.
3. Choose a server. Then choose an environment; only environments belonging to
   that server's project are available. If there are none, add one from the
   project details page first.
4. Choose **Running**, **Stopped**, or **Failed**, then save.

Only an Admin can delete an application.

## 8. Teams

Open **Teams** to view teams. DevOps and Admin users can create or rename a team.
On a team's details page:

- **Add a member**: choose a user and optionally enter their role in the team.
- **Assign a project**: choose a project to associate with the team.
- **Remove** a member or **Unassign** a project: this removes only the
  association; it does not delete the user account or project.

Only an Admin can delete a team.

## 9. Alerts and incidents

The **Alerts** page has two sections: **Incidents** and **Rules**. A rule watches
CPU or RAM usage on a server and opens an incident when usage goes above its
threshold. Choose a server, metric, threshold, and severity when creating a
rule. An equal value does not exceed the threshold. DevOps and Admin users can
create and edit rules; only an Admin can delete them.

Incidents show their severity, message, rule, opened time, and status. DevOps
and Admin users can resolve an open incident. The incident list refreshes
automatically. Monitoring samples are collected for Online servers.

## 10. Messages you may see

| Message | Meaning |
| --- | --- |
| Invalid credentials | The email or password is incorrect. |
| Email already in use | An account with this email already exists. |
| You do not have permission for this action | Your role cannot perform this action. Ask an Admin if you need access. |
| Cannot reach the server. Check that the API is running. | The web app cannot reach the API. Check that the API is running. |

If a list or form shows another error, read its message and check that the API
is running before trying again.
