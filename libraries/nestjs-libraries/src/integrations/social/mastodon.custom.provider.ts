import {
  AnalyticsData,
  ClientInformation,
  PostDetails,
  PostResponse,
} from '@gitroom/nestjs-libraries/integrations/social/social.integrations.interface';
import { MastodonProvider } from '@gitroom/nestjs-libraries/integrations/social/mastodon.provider';
import { makeSecureId } from '@gitroom/nestjs-libraries/services/make.secure.id';
import { AuthService } from '@gitroom/helpers/auth/auth.service';
import { getSsrfSafeDispatcher } from '@gitroom/nestjs-libraries/dtos/webhooks/ssrf.safe.dispatcher';
import { Integration } from '@prisma/client';

export class MastodonCustomProvider extends MastodonProvider {
  override identifier = 'mastodon-custom';
  override name = 'Mastodon';
  override maxConcurrentJob = 5; // Custom Mastodon instances typically have generous limits
  editor = 'normal' as const;

  // MASTODON_INSTANCES ("https://a.social,https://b.social"): the servers
  // offered as buttons, people can still type any other one
  externalUrls() {
    return (process.env.MASTODON_INSTANCES || '')
      .split(',')
      .map((p) => p.trim().replace(/\/+$/, ''))
      .filter(Boolean);
  }

  // People type "mastodon.social", a profile link or "@me@mastodon.social":
  // only the server is kept, always over https
  private serverUrl(typed: string) {
    const { host, hostname } = new URL(
      `https://${typed.trim().replace(/^https?:\/\//i, '')}`
    );
    if (!hostname.includes('.')) {
      throw new Error('Invalid Mastodon server');
    }
    return `https://${host}`;
  }

  async externalUrl(typed: string) {
    const url = this.serverUrl(typed);

    const form = new FormData();
    form.append('client_name', 'Postiz');
    form.append(
      'redirect_uris',
      `${process.env.FRONTEND_URL}/integrations/social/${this.identifier}`
    );
    form.append('scopes', this.scopes.join(' '));
    form.append('website', process.env.FRONTEND_URL!);
    const { client_id, client_secret } = await (
      await fetch(url + '/api/v1/apps', {
        method: 'POST',
        body: form,
        signal: AbortSignal.timeout(15000),
        // @ts-ignore - undici-only option; blocks SSRF to internal IPs
        dispatcher: getSsrfSafeDispatcher(),
      })
    ).json();

    if (!client_id || !client_secret) {
      throw new Error(`Could not register an app on ${url}`);
    }

    return {
      client_id,
      client_secret,
      instanceUrl: url,
    };
  }

  override async generateAuthUrl(external?: ClientInformation) {
    const state = makeSecureId(6);
    const url = this.generateUrlDynamic(
      external?.instanceUrl!,
      state,
      external?.client_id!,
      process.env.FRONTEND_URL!
    );

    return {
      url,
      codeVerifier: makeSecureId(10),
      state,
    };
  }

  override async authenticate(
    params: {
      code: string;
      codeVerifier: string;
      refresh?: string;
    },
    clientInformation?: ClientInformation
  ) {
    const auth = await this.dynamicAuthenticate(
      clientInformation?.client_id!,
      clientInformation?.client_secret!,
      clientInformation?.instanceUrl!,
      params.code
    );

    // "Bob (mastodon.social)", to tell accounts on different servers apart
    return {
      ...auth,
      name: `${auth.name} (${new URL(clientInformation?.instanceUrl!).host})`,
    };
  }

  // The user's instance URL, saved encrypted at connection time. Falls back to
  // the default instance for legacy integrations that predate storing it.
  private instanceUrl(integration?: Integration) {
    try {
      const { instanceUrl } = JSON.parse(
        AuthService.fixedDecryption(integration?.customInstanceDetails || '')
      );
      return instanceUrl || process.env.MASTODON_URL || 'https://mastodon.social';
    } catch (err) {
      return process.env.MASTODON_URL || 'https://mastodon.social';
    }
  }

  override async post(
    id: string,
    accessToken: string,
    postDetails: PostDetails[],
    integration: Integration
  ): Promise<PostResponse[]> {
    return this.dynamicPost(
      id,
      accessToken,
      this.instanceUrl(integration),
      postDetails
    );
  }

  // checkPostStatus / finalizePost are inherited as-is: the instance url
  // travels inside pendingData, set here once.
  override async postPending(
    id: string,
    accessToken: string,
    postDetails: PostDetails[],
    integration: Integration
  ): Promise<PostResponse[]> {
    return this.dynamicPostPending(
      id,
      accessToken,
      this.instanceUrl(integration),
      postDetails
    );
  }

  override async comment(
    id: string,
    postId: string,
    lastCommentId: string | undefined,
    accessToken: string,
    postDetails: PostDetails[],
    integration: Integration
  ): Promise<PostResponse[]> {
    return this.dynamicComment(
      id,
      postId,
      lastCommentId,
      accessToken,
      this.instanceUrl(integration),
      postDetails
    );
  }

  override async postAnalytics(
    integrationId: string,
    accessToken: string,
    postId: string,
    date: number,
    integration?: Integration
  ): Promise<AnalyticsData[]> {
    return this.dynamicPostAnalytics(this.instanceUrl(integration), postId);
  }
}
