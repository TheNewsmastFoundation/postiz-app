# Newsmast's Postiz

This fork runs https://creators.newsmast.org. `main` mirrors Postiz. `newsmast` is a Postiz release plus our changes:

- "Add Channel" > "Mastodon" connects accounts on any server. `MASTODON_INSTANCES` lists the servers shown as buttons, and `HIDDEN_PROVIDERS=mastodon` hides the original single server option.

## Release

Tag a commit on `newsmast` with the Postiz version and a build number:

```bash
git tag newsmast-v2.26.4-1
git push origin newsmast-v2.26.4-1
```

GitHub builds the image and waits for approval of the `production` environment. `deploy.sh` then backs up, switches the image and goes back to the previous one if Postiz does not become healthy.

## Upgrade Postiz

1. Fetch the new Postiz tag and merge it into a branch from `newsmast`.
2. Open a pull request into `newsmast`, fix conflicts and test.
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
