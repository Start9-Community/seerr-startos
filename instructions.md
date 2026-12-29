# Allseerr

## Documentation

- [Using Allseerr](https://github.com/DanCue44/Allseerr/tree/main/docs/using-seerr) — the upstream guide to settings, service connections, users, permissions and notifications.

## What you get on StartOS

Use Jellyfin accounts to request media for your household. Music and subtitles appear when you connect Lidarr and Bazarr. Each connection is optional except Jellyfin.

## Getting set up

1. Finish Jellyfin setup, create an administrator account and add your media libraries.
2. Run **Connect Jellyfin**. Enter the Jellyfin administrator’s username and password and the email address you want to use for local sign-in.
3. Run **Set Admin Password** and save the generated password separately from your Jellyfin password.
4. Open **Web Interface**. Under **Or sign in with**, choose **Allseerr** (or your own title, if you set one) and sign in with that email and password.
5. Run **Set Primary URL** and choose the address your household uses, so links in notifications and emails open for them. Until you do, messages have no links to Allseerr and people can’t reset a forgotten password by email.
6. Select and sync your libraries in **Settings → Jellyfin**. Import users or allow new Jellyfin sign-ins in the user settings if you want others to request media.

## Using Allseerr

### Connect local services

Configure storage, profiles, indexers and download clients in the services handling requests first. Changes to connections restart Allseerr. Reopen an action after fixing missing choices. Use these actions rather than **Connect your stack** in Allseerr. Allseerr offers to install apps, including NoBookEnds Sync, but cannot do so on StartOS.

- **Connect Radarr**, **Connect Sonarr** and **Connect Lidarr** let you choose the quality profile and root folder for movies, series and music respectively. Lidarr uses the root folder’s default metadata profile. StartOS supplies the API keys.
- **Connect Bazarr** uses the key from Bazarr’s **Settings → General**. Enable the subtitle languages you want in Bazarr. Connecting replaces the existing subtitle server.
- **Connect Audiobookshelf** lets you manage people’s Audiobookshelf accounts from Allseerr. Choose the address they open it at. Then create an API key for an administrator in Audiobookshelf under **Settings → API Keys**, and in Allseerr open **Settings → User Access**, edit Audiobookshelf and enter the key. Disabling the connection clears the key.

Select **Disabled** in the relevant action to disconnect. Reserve names ending in ` (StartOS)` for managed servers. Additional servers and other request options can be configured in **Settings → Services**.

### Manage access and requests

**Set Admin Password** replaces the local owner password and briefly interrupts service. To reconnect a changed Jellyfin administrator, stop Allseerr, run **Connect Jellyfin** and start Allseerr again. Reconnecting preserves requests and disables new Jellyfin sign-ins until you re-enable them.

Search for a title and submit a request. If it fails, open **Settings → Stack** to check the receiving service. Allseerr checks connected apps every 10 minutes by default. Select **Check again** to refresh the results after fixing a problem.

If the service was unreachable, Allseerr retries the request up to three times once the service responds again. Before retrying manually, check for pending retries and look for the title in the receiving service. A timed-out request may have succeeded there. Increase the API request timeout in Allseerr’s network settings if needed.

In **User Access**, **Let new accounts download files** is enabled by default. Turn it off to allow reading and listening without file downloads for new non-admin accounts. Existing accounts keep their permissions. Under **People**, use **Can download files** to override the default for one person in one app.

Discovery contacts online services including TMDB and MusicBrainz. If you publish Allseerr through a tunnel to hide your home IP, route outbound traffic through it too. Otherwise metadata and notification providers can see your home IP.

## Limitations

This package uses Jellyfin. Plex and Emby are unavailable.

Book and audiobook requests are not available: they need a book service, and this package does not connect one.

Switching from Seerr to Allseerr is one-way. To return to Seerr, uninstall Allseerr and restore a Seerr backup made before the switch. An Allseerr backup replaces the Seerr backup in the same place, so keep the Seerr one elsewhere.
