# Updating the upstream version

Allseerr runs the published upstream image `ghcr.io/dancue44/allseerr`, pinned by tag and digest.

## Determining the upstream version

The current pin is `images.seerr.source.dockerTag` in `startos/manifest/index.ts`. The latest stable release is:

```
gh release view -R DanCue44/Allseerr --json tagName -q .tagName
```

Drop the leading `v` and resolve the tag's digest. The image's revision label must be the commit the release tag points at:

```
docker buildx imagetools inspect ghcr.io/dancue44/allseerr:<version>
docker buildx imagetools inspect ghcr.io/dancue44/allseerr:<version> --format '{{index .Image.Config.Labels "org.opencontainers.image.revision"}}'
gh api repos/DanCue44/Allseerr/commits/v<version> --jq .sha
```

The image is `linux/amd64` only. If a release adds `linux/arm64`, add it to `arch` in the manifest and `arm` to `ARCHES` in the `Makefile`.

## Applying the bump

1. Set `images.seerr.source.dockerTag` to `ghcr.io/dancue44/allseerr:<version>@sha256:<digest>`, and the changelog link in `startos/versions/current.ts` to the new tag.
2. The maintenance program in `startos/utils.ts` (`maintenanceScript`) requires the image's compiled modules under `/app/dist` directly. Compare the new release's `server/datasource.ts`, `server/entity/User.ts`, `server/constants/user.ts`, `server/lib/permissions.ts`, `server/constants/server.ts`, `server/lib/settings/index.ts`, and `server/api/jellyfin.ts` against the previous tag, and adjust the program wherever a module path, export, entity field or settings key it touches has moved.
3. When `seerrVersion` in upstream's `allseerr.json` moves, raise the upper bound of the Seerr range in both `migrations.other` (`startos/versions/current.ts`) and `preDownloadAlert` (`startos/manifest/index.ts`).
