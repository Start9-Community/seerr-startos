<p align="center">
  <img src="icon.png" alt="Allseerr Logo" width="21%">
</p>

# Allseerr on StartOS

> Everything not listed in this document should behave the same as upstream
> Allseerr. If a feature, setting, or behavior is not mentioned here,
> the upstream documentation is accurate and fully applicable — see the
> Documentation section of `instructions.md` for links.

[Allseerr](https://github.com/DanCue44/Allseerr) is a Seerr fork that adds music requests, subtitles and reading-app accounts. It is the `allseerr` flavor of the `seerr` package, so a server runs one or the other and Seerr's data carries over. It requires Jellyfin and offers five optional connections.

---

## Table of Contents

- [Image and Container Runtime](#image-and-container-runtime)
- [Volume and Data Layout](#volume-and-data-layout)
- [File Models](#file-models)
- [Dependencies](#dependencies)
- [Network Access and Interfaces](#network-access-and-interfaces)
- [Installation and First-Run Flow](#installation-and-first-run-flow)
- [Actions](#actions)
- [Tasks](#tasks)
- [Health Checks](#health-checks)
- [Backups and Restore](#backups-and-restore)
- [Limitations and Differences](#limitations-and-differences)
- [Quick Reference for AI Consumers](#quick-reference-for-ai-consumers)

---

## Image and Container Runtime

The unmodified upstream `ghcr.io/dancue44/allseerr` image, pinned by digest, is published for x86_64 only, and the package is offered only on x86_64 servers. `seerr-sub` runs the upstream tini entrypoint and default npm command as the image’s `node` user. Node listens on IPv6 and IPv4. It receives this server’s root CA through `NODE_EXTRA_CA_CERTS` for manually configured HTTPS notification and service URLs.

A temporary `seerr-maintenance` subcontainer invokes the image’s compiled datasource, user entity, settings model, and Jellyfin API client. It runs schema migrations and applies configuration before the normal daemon starts. No temporary web listener is opened. Password rotation uses the same upstream `User.setPassword` implementation against the existing database, without running migrations or rewriting settings while Allseerr is active. Credentials are passed over stdin, never command arguments. Connection actions read exported API keys in a short-lived `read-integration-key` subcontainer.

## Volume and Data Layout

Allseerr keeps its application data separate from package state. It does not mount media files.

| Volume          | Mount                    | Contents                                                                                                                                                    |
| --------------- | ------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `main`          | `/app/config`            | `settings.json`, SQLite database and session state under `db/`, cache, logs, and generated signing secrets                                                  |
| `startos`       | Unmounted                | `store.json`, with the owner’s email, generated local password, setup completion, primary URL, managed integration choices and the user-supplied Bazarr key |
| Radarr `public` | `/mnt/radarr`, read-only | Exported `api-key` while connected and installed                                                                                                            |
| Sonarr `public` | `/mnt/sonarr`, read-only | Exported `api-key` while connected and installed                                                                                                            |
| Lidarr `public` | `/mnt/lidarr`, read-only | Exported `api-key` while connected and installed                                                                                                            |

Maintenance sets the application volume’s ownership to uid/gid 1000. Only the public volumes of Radarr, Sonarr and Lidarr are mounted. All other connections use the network.

## File Models

The package’s state model is `startos/store.json`. A read-only model of `main/settings.json` reads Jellyfin’s API key for the authenticated health check. Initialization merges defaults. Actions write setup completion, email, password, primary URL and the managed integration settings. These values are watched by `main`, so a changed selection or password restarts the service. Repeating an unchanged connection selection does not trigger a restart.

Allseerr’s own settings model writes `main/settings.json`. Every start enforces Jellyfin as the media-server type, enables local and media-server login, disables upstream version checks, enables reverse-proxy support, and marks the upstream wizard completed. It refreshes Jellyfin’s address from StartOS. Once a primary URL is chosen, every start sets the application URL to it. Until then the package leaves it alone: a URL typed into Allseerr or carried over from Seerr is kept, and an empty one stays empty. Connect Jellyfin disables admission of new Jellyfin users. That permission remains user-controlled until the action runs again. Other settings, including libraries and notification agents, remain user-controlled. The upstream model preserves its generated session secret, API key, and notification signing keys.

The addresses browsers use to open Jellyfin and the connected services (Jellyfin's external URL, each server's external URL) are filled in only while empty: from an HTTPS address, preferring a public domain and then `.local`, or from another enabled address such as an onion one if there is none. They then belong to the user; clear the field and restart to have it filled again.

The package owns `Radarr (StartOS)`, `Sonarr (StartOS)` and `Lidarr (StartOS)`: hostname, port, API key, selected profile, selected root folder, default status for standard requests, and synchronization. Reconciliation preserves their remaining request options and all other server records. Connecting selects that managed server as the default for standard requests. Disconnecting removes only its reserved record and does not select a replacement default. Do not give a manually configured server a reserved name.

Addresses and exported keys are watched reactively. A changed key or bridge address restarts Allseerr and refreshes its settings. An unavailable dependency preserves its last application record until it returns. The package does not store imported Radarr, Sonarr and Lidarr keys in its own desired-state file. Allseerr stores them in its application configuration as required.

Allseerr manages download permissions in **User Access**. The default for new non-admin accounts applies to Audiobookshelf, Kavita, Komga and Grimmory. Per-person app permissions take precedence. The StartOS Audiobookshelf action sets the address only; accounts are created in User Access once an administrator API key is entered there.

## Dependencies

Jellyfin is required and supplies the libraries and media-server authentication. Radarr, Sonarr, Lidarr, Bazarr and Audiobookshelf become running dependencies when selected. All expect their `primary` health checks. Declarations report dependency problems. They do not themselves gate the Allseerr daemon after initial setup.

Connect Jellyfin authenticates an existing Jellyfin administrator using Allseerr’s own client and requests an application API key. The submitted Jellyfin password is not stored by the package. Allseerr retains its media-server session token and application API key. Reconnecting reuses a valid API key for the same server rather than creating another key on every start.

Radarr, Sonarr and Lidarr export their host ids and ports from `startos/utils.ts` and their keys as `public/api-key`. The connection forms read those exports and query each service’s available profiles and root folders. Configure those in the provider first. Missing services or credentials leave empty choices. Reopening the form retries discovery. Disconnection remains available when a provider is offline.

Bazarr exports its host ID and port but no public credential. The connection action validates the user’s key against the local API before saving it to the package store. Allseerr also stores it in its settings.

Connect Audiobookshelf fills in the Audiobookshelf app under User Access. Allseerr reaches it at its StartOS bridge address, and the address chosen in the action is the one people are given. Both are re-asserted on every start. The user enters an administrator API key in Allseerr; the package imports none, and disabling the connection clears it. Bazarr and Audiobookshelf each have a single configuration. Before the first connection their settings stay user-controlled. Once managed, disabling them keeps their connections empty on startup.

File managers, download clients, and Prowlarr belong to the Radarr/Sonarr acquisition chain and are not direct Allseerr dependencies.

Allseerr tracks requests that could not reach their provider in `/app/config/unsent-requests.json`. The `main` volume preserves pending retries across restarts and backups. A slow initial metadata lookup can add a title in Sonarr while Allseerr marks the request failed. Check the provider and pending retries before resubmitting. The package preserves the API request timeout set in Allseerr’s network settings.

## Network Access and Interfaces

One HTTP listener serves the web application and its authenticated REST API. The exported interface is `ui`, type `ui`, on internal port 5055 under host `ui-multi`. API documentation is served at `/api-docs` on that listener. The package adds no other interfaces.

Discovery and metadata use external endpoints including TMDB and MusicBrainz. Notifications reach the providers configured by the user. `NEXT_TELEMETRY_DISABLED` disables Next.js telemetry. Upstream version polling is disabled because updates come through StartOS.

## Installation and First-Run Flow

Initialization seeds the package store and requests the Jellyfin connection. Connect Jellyfin initializes the database, authenticates the selected Jellyfin administrator, and creates or updates Allseerr’s owner with that account’s identity. It completes the upstream wizard before any ordinary listener opens. The next prompt generates a distinct local Allseerr password. A third, optional to starting, asks for the primary URL.

Library selection and synchronization happen inside Allseerr after login. The package does not create libraries, change Jellyfin’s media sources, or choose which libraries a user may access. Restores retain setup and credentials. Normal startup reapplies current dependency addresses and exported keys.

## Actions

Connect Jellyfin is used for first setup and to reconnect a changed administrator. It runs while the normal daemon is stopped, preserves the Allseerr owner’s numeric identity and requests, and updates the owner’s media-server identity and login email. Repeating it authenticates again and preserves an existing valid application key. It does not change Jellyfin’s administrator password.

Set Admin Password generates and returns the local owner’s email and a new random password. It applies the password through Allseerr’s own model before saving desired state. Every invocation replaces the old local password, and changed state briefly restarts Allseerr. Other Jellyfin credentials are unaffected. Password changes made inside Allseerr are restored to the package-managed value on the next start.

Set Primary URL chooses the address used in notification, newsletter and password-reset links, and the one Open UI opens. It is safe to repeat and briefly restarts Allseerr.

Connect Radarr, Connect Sonarr and Connect Lidarr enable, disable, or edit the respective reserved server. Lidarr uses the metadata profile of the chosen root folder. Enabling verifies the selected profile and root folder still exist before storing the selection. Repeating an identical selection is safe. Changes take effect on startup or restart. The actions never alter the provider’s folders, profiles, indexers, or download clients.

Connect Bazarr requires a key each time the connection is enabled or refreshed, and replaces the current subtitle connection. Connect Audiobookshelf accepts only an address Audiobookshelf currently has, and replaces the one given to people. Each action also supports disconnection without the provider. Repeating identical inputs leaves the stored configuration unchanged. Changed settings restart Allseerr.

## Tasks

A critical Connect Jellyfin prompt is raised while `jellyfinConfigured` is false. Successful connection clears it. Once connected, a critical Set Admin Password prompt is raised while no local password is stored. Generating the password clears that prompt. These prompts can return if the corresponding store fields are cleared. An important Set Primary URL prompt is raised while no URL is chosen or the chosen one is no longer an address of the web interface; choosing one clears it. Allseerr runs without it, but while its application URL is empty, emails and notifications carry no links to Allseerr and the sign-in page offers no password reset. Discord's pending-approval link points at `localhost` instead. All occur on Allseerr. No dependency tasks are created.

## Health Checks

`primary` probes `/api/v1/settings/public` and requires a successful HTTP response, with a one-minute startup grace period. Failure means Allseerr’s web server is unavailable. Inspect `seerr-sub` and maintenance logs for migrations, volume permissions, or startup errors.

`jellyfin` probes the resolved Jellyfin system-info endpoint using its provisioned API key after Allseerr is ready. Failure means the required server is absent, unreachable, or rejects its API key. This check does not prove that all selected libraries can be scanned. Authentication and a real library synchronization must be checked inside Allseerr when diagnosing permission problems.

Allseerr’s Stack page checks acquisition services independently of the two StartOS checks. A provider can be unreachable while both StartOS checks pass. Restarting Allseerr clears the displayed outage duration.

## Backups and Restore

StartOS stops Allseerr and copies both own volumes wholesale. The quiescent SQLite database, session state, settings, generated secrets, local password, integration selections, cache, and logs are captured together. No database dump or external engine is needed.

Dependency volumes and media are not captured. Restored application settings can contain cached integration credentials, and current exported Radarr, Sonarr and Lidarr keys replace those on startup. Keep Jellyfin and the providers installed and back them up separately. A revoked Jellyfin key or changed media-server identity requires reconnecting Jellyfin.

A switch from Seerr keeps both volumes, and StartOS warns before the download. It works in one direction only: Allseerr's schema and settings migrations run on startup and cannot be undone. The way back is to uninstall Allseerr and restore a Seerr backup made before the switch, which also rolls back later changes. Both flavors share a package ID, so a backup of Allseerr replaces the Seerr backup on the same target.

## Limitations and Differences

The package supports one managed connection per provider.

1. Jellyfin is required. This package does not offer Plex or Emby selection.
2. Additional or 4K server entries can be configured in Allseerr and must use other names.
3. Allseerr does not supply storage, indexers, or download clients. Their setup remains in the acquisition services.
4. Discovery and metadata depend on internet access. The package does not provide an offline catalog.
5. Book and audiobook requests are unavailable. They need a book service, and the package connects none, so Allseerr hides its book pages.
6. SMTP and other notifications are configured in Allseerr. The package does not consume StartOS system SMTP.
7. Allseerr's offers to install apps (**Connect your stack** and the NoBookEnds Sync page) need Docker and do not work on StartOS. Install services from the marketplace and use the connection actions.
8. Removing Allseerr does not revoke its Jellyfin API key. Revoke an unused Allseerr or inherited Seerr key in Jellyfin when permanently removing the integration.

---

## Quick Reference for AI Consumers

Use these identifiers to inspect the running flavor.

```yaml
package_id: seerr
image: ghcr.io/dancue44/allseerr
flavor: allseerr
architectures: [x86_64]
subcontainers: [seerr-sub, seerr-maintenance, read-integration-key]
volumes:
  main: /app/config
  startos: unmounted
file_models: [startos/store.json, main/settings.json]
startos_managed_env_vars:
  [HOST, PORT, TZ, NODE_EXTRA_CA_CERTS, NEXT_TELEMETRY_DISABLED]
dependencies: [jellyfin, radarr, sonarr, lidarr, bazarr, audiobookshelf]
interfaces:
  ui: { type: ui, port: 5055 }
actions:
  [
    connect-jellyfin,
    set-admin-password,
    set-primary-url,
    connect-radarr,
    connect-sonarr,
    connect-lidarr,
    connect-bazarr,
    connect-audiobookshelf,
  ]
tasks:
  - { action: connect-jellyfin, severity: critical }
  - { action: set-admin-password, severity: critical }
  - { action: set-primary-url, severity: important }
health_checks: [primary, jellyfin]
```
