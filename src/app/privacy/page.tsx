import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import Link from 'next/link';
import { BigTitle, Card, Screen } from '@/components/ui';
import { PRIVACY_CONTACT } from '@/remote/privacyCopy';
import { COUNTER_TTL_SEC } from '@/remote/server/store';
import { INVITE_TTL_MS, MAX_REMOTE_NAME_LENGTH, PLAY_TTL_MS } from '@/remote/types';

/*
 * The app's first privacy page (docs/remote-play/PRD.md, P3 and P4). Static: no data, no clock.
 * Every claim here describes what src/remote/ does today. If the lifetimes, the stored fields,
 * the rate limiter or the counters change, change this page in the same commit.
 */

const DESCRIPTION = 'What BackWords stores, for how long, who can hear it and how to delete it.';

export const metadata: Metadata = {
  title: 'Privacy | BackWords',
  description: DESCRIPTION,
  openGraph: { type: 'website', siteName: 'BackWords', title: 'Privacy | BackWords', description: DESCRIPTION },
  twitter: { card: 'summary', title: 'Privacy | BackWords', description: DESCRIPTION },
};

// The numbers come from the server's own constants, so the page cannot drift from the code.
const INVITE_DAYS = INVITE_TTL_MS / (24 * 60 * 60 * 1000);
const PLAY_HOURS = PLAY_TTL_MS / (60 * 60 * 1000);
const COUNTER_DAYS = COUNTER_TTL_SEC / (24 * 60 * 60);

/** An email address has been supplied (the placeholder has no "@"). */
const HAS_CONTACT = PRIVACY_CONTACT.includes('@');

const HOME_LINK =
  'inline-flex min-h-12 items-center justify-center rounded-button border-4 border-muted bg-bg px-4 font-bold leading-none text-ink active:bg-surface';

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="font-display text-lead font-bold text-ink">{title}</h2>
      {children}
    </section>
  );
}

function List({ children }: { children: ReactNode }) {
  return <ul className="flex list-disc flex-col gap-2 pl-6 marker:text-muted">{children}</ul>;
}

export default function PrivacyPage() {
  return (
    // <Screen> owns the scrolling: the document body is fixed at the viewport height (globals.css).
    <Screen
      top={
        <Link href="/" className={HOME_LINK}>
          ← Home
        </Link>
      }
    >
      <main className="mx-auto flex w-full max-w-prose flex-col gap-8 pb-8">
        <BigTitle kicker="BackWords">Privacy</BigTitle>

        <Card tone="raised" className="flex flex-col gap-3">
          <h2 className="font-display text-lead font-bold">The short version</h2>
          <List>
            <li>Classic and Chain keep all audio on your phone.</li>
            <li>Back &amp; Forth uploads your recordings so your friend can hear them.</li>
            <li>Uploaded recordings are deleted after a short time. Either player can delete them sooner.</li>
            <li>Anyone with a game&rsquo;s link can listen and join.</li>
            <li>No accounts. No ads.</li>
          </List>
        </Card>

        <Section title="Classic and Chain">
          <p>
            These are the pass-the-phone games. Your recordings stay on your device and are never uploaded. A clip
            only leaves your phone if you share it yourself with the Share button.
          </p>
        </Section>

        <Section title="Back & Forth: what we store">
          <p>
            Back &amp; Forth is the game you play with a friend over a link. To make it work, our server stores:
          </p>
          <List>
            <li>
              <strong>Your voice clips.</strong> Each one is a few seconds long. A game holds four at most.
            </li>
            <li>
              <strong>A nickname, if you type one.</strong> Up to {MAX_REMOTE_NAME_LENGTH} characters. You can leave
              it blank.
            </li>
            <li>
              <strong>The phrase, if you picked a suggested idea.</strong> We keep its text so it can be shown at the
              reveal.
            </li>
            <li>
              <strong>Times.</strong> When the game started, when each clip was sent, when a player moved to a new
              browser, and when the game will expire.
            </li>
            <li>
              <strong>A scrambled copy of a random code.</strong> Your browser makes a random code for each game and
              keeps it. It tells the game which of the two players you are. We store only a hash of it.
            </li>
          </List>
          <p>We do not ask for your real name, an email address or a phone number.</p>
        </Section>

        <Section title="How long we keep it">
          <List>
            <li>
              An invite nobody has answered is kept for {INVITE_DAYS} days.
            </li>
            <li>
              Once your friend has sent a copy, the game is kept for {PLAY_HOURS} hours after the last recording. Each
              new recording starts the {PLAY_HOURS} hours again. Opening the link or listening does not.
            </li>
            <li>
              A game keeps two rounds at most. The older round is deleted as soon as the next copy is accepted.
            </li>
            <li>When the time runs out, the game, its clips and its nicknames are deleted automatically.</li>
          </List>
        </Section>

        <Section title="Who can hear it">
          <p>
            Anyone who has the game&rsquo;s link. The link is the key: there is no password and no account. If the
            link is forwarded, the person who gets it can listen. They can also take a seat in the game and play as
            one of the two players. Nicknames are shown to anyone with the link.
          </p>
          <p>Send the link only to the person you want to play with. There is no public list of games.</p>
        </Section>

        <Section title="How to delete it">
          <p>
            Either player can tap <strong>End game and delete</strong>. This removes the game and all of its audio
            from our server straight away. It cannot be undone.
          </p>
          <p>
            You can also just stop playing. The game is deleted when its time runs out. If you or your friend saved or
            shared a clip to your own phone, that copy is not affected.
          </p>
        </Section>

        <Section title="What we do with your audio">
          <p>
            We use it for playback only, so that you and your friend can hear each other. Our server checks that an
            upload is a short sound file of the right size. It does not listen to it.
          </p>
          <List>
            <li>No analysis.</li>
            <li>No training of AI or any other system.</li>
            <li>No sharing with third parties, other than the hosting providers below.</li>
            <li>No ads.</li>
          </List>
        </Section>

        <Section title="Counting and limits">
          <p>
            We count how often a few things happen, such as games started, invites answered and microphones blocked.
            These are daily totals. They hold no audio, names, game ids or IP addresses. We keep them for{' '}
            {COUNTER_DAYS} days.
          </p>
          <p>
            To stop misuse, we limit how many requests one internet address can make. For this we keep a short hash of
            your IP address next to a count. It is deleted within an hour. It is not stored with your game or your
            clips.
          </p>
          <p>Like any website, our hosting provider sees your IP address when your browser connects.</p>
        </Section>

        <Section title="Who helps us run it">
          <p>Two companies process this data for us, only to run the game:</p>
          <List>
            <li>
              <strong>Vercel</strong> hosts the app and runs our server code.
            </li>
            <li>
              <strong>Upstash</strong> provides the database that holds games and clips until they are deleted.
            </li>
          </List>
        </Section>

        <Section title="Age">
          <p>For ages 13 and up; not directed at children.</p>
        </Section>

        <Section title="Contact">
          {HAS_CONTACT ? (
            <p>
              Questions, or want something deleted? Email{' '}
              <a href={`mailto:${PRIVACY_CONTACT}`} className="font-bold underline underline-offset-4">
                {PRIVACY_CONTACT}
              </a>
              . Tell us the game&rsquo;s link so we can find it.
            </p>
          ) : (
            <>
              <p>
                <strong>Contact address coming soon.</strong>
              </p>
              <p>Until then, either player can delete a game with End game and delete.</p>
            </>
          )}
        </Section>

        <p className="text-note text-muted">Last updated 18 December 2026.</p>

        <Link href="/" className={`${HOME_LINK} self-start`}>
          ← Back to Home
        </Link>
      </main>
    </Screen>
  );
}
