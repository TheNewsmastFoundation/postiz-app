# Newsmast's Postiz

This fork runs https://creators.newsmast.org. `main` mirrors Postiz. `newsmast` is a Postiz release plus our changes:

- "Add Channel" > "Mastodon" connects accounts on any server. `MASTODON_INSTANCES` lists the servers shown as buttons, and `HIDDEN_PROVIDERS=mastodon` hides the original single server option.
- Fixes to Postiz bugs, listed below.

## Our fixes

Each channel has its own commit and file, and the changes are marked in the code with a `Newsmast:` comment. All files are in `libraries/nestjs-libraries/src/integrations/social/`.

| Problem | File | Our change | Postiz report |
|---|---|---|---|
| Nostr: the link to a post was wrong or `/e/undefined` | `nostr.provider.ts`, `publish()` | Links to the post we sent. If no relay accepts it, the post fails instead of showing as published | Mentioned in [#2141](https://github.com/gitroomhq/postiz-app/pull/2141) |
| Nostr: an `nsec1` key connected a different account | `nostr.provider.ts`, `secretKey()` | Accepts `nsec1` and HEX keys, refuses the rest | [#772](https://github.com/gitroomhq/postiz-app/issues/772), [#1656](https://github.com/gitroomhq/postiz-app/pull/1656) |
| Lemmy: pictures were not shown | `lemmy.provider.ts`, `buildContent()`, `post()` and `comment()` | The first picture becomes the post's picture, or its thumbnail if the post has a link. The others go in the text (videos as links) | None found |
| Lemmy: the community search did not show the server | `lemmy.provider.ts`, `subreddits()` | Shows `Title (!name@server)` | [#878](https://github.com/gitroomhq/postiz-app/issues/878) |
| WordPress: attachments were dropped | `wordpress.provider.ts`, `buildContent()` | Adds them at the end of the content, unless already there or the cover | [#2224](https://github.com/gitroomhq/postiz-app/issues/2224) |
| Dev.to: attachments were dropped | `dev.to.provider.ts`, `buildContent()` | Adds them at the end of the article (videos as links), unless already there or the cover | None found |

## Release

Tag a commit on `newsmast` with the Postiz version and a build number:

```bash
git tag newsmast-v2.26.4-1
git push origin newsmast-v2.26.4-1
```

GitHub builds the image and waits for approval of the `production` environment. `deploy.sh` then backs up, switches the image and goes back to the previous one if Postiz does not become healthy.

## Upgrade Postiz

1. Fetch the new Postiz tag and merge it into a branch from `newsmast`.
2. Open a pull request into `newsmast`, fix conflicts and test. If Postiz has fixed one of our fixes itself, keep their version and remove ours from the list above. `grep -rn "Newsmast:" libraries` finds the rest.
3. Merge and tag it.

Postiz can change the database when a new version starts, so going back to an older version may need a database restore.

## Server setup

1. Copy `deploy.sh` to `/home/ubuntu/postiz/deploy.sh` and make it executable.
2. In `docker-compose.yaml`, set the Postiz image to `${POSTIZ_IMAGE}`, and add `POSTIZ_IMAGE=<current image>` to `.env`.
3. Add the deploy public key to `~/.ssh/authorized_keys`, limited to the script:

```
command="/home/ubuntu/postiz/deploy.sh",restrict ssh-ed25519 AAAA... github-deploy
```

4. Add these secrets to the `production` environment: `DEPLOY_SSH_KEY`, `DEPLOY_KNOWN_HOSTS` and `DEPLOY_TARGET` (`user@host`).
