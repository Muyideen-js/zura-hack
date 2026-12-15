import Link from 'next/link';
import { DISCORD_EVENT, DISCORD_INVITE } from '../../lib/discord-public.js';

export const metadata = { title: 'Connect Discord', robots: { index: false, follow: true } };

const RESULTS = {
  cancelled: ['Discord not connected.', 'You cancelled before finishing. You are still registered, and you can connect any time.'],
  expired: ['That link expired.', 'Start again from the hackathon page, in the same browser.'],
  token: ['Discord did not confirm your account.', 'This is usually temporary. Please try again.'],
  permission: ['We could not add you.', 'Our bot is missing a permission on the server. This is on us, not you. Email hack@zura.com.ng and we will fix it.'],
  taken: ['That Discord account is already used.', 'It is connected to another registration. Switch accounts in Discord and try again.'],
  different: ['You already connected a different account.', 'To change it, email hack@zura.com.ng from the address you registered with.'],
  server_limit: ['Your Discord is full.', 'You have reached the most servers Discord allows. Leave one, then try again.'],
  banned: ['You cannot join this server.', 'If you think this is a mistake, email hack@zura.com.ng.'],
  busy: ['Discord is busy.', 'Wait a minute, then try again.'],
  failed: ['Discord did not connect.', 'Something went wrong. Please try again. If it keeps happening, email hack@zura.com.ng.'],
};

export default function Page({ searchParams }) {
  const back = `/hackathon/${DISCORD_EVENT}#join`;
  if (searchParams.status === 'connected') {
    return (
      <main id="main" className="hks nf">
        <div className="shell">
          <p className="mono nf-code">Discord / Connected</p>
          <h1>You&apos;re in. Check the Zura Hack Discord</h1>
          <p className="nf-lede">You now have the Builder role. Say hi and tell us what you are building.</p>
          <div className="row-gap">
            <a href={DISCORD_INVITE} target="_blank" rel="noopener noreferrer" className="btn btn-signal">Open Discord <span aria-hidden="true">&#8599;</span></a>
            <Link href={`/dashboard/${DISCORD_EVENT}`} className="btn btn-line">Open your workspace</Link>
          </div>
        </div>
      </main>
    );
  }
  const [title, text] = Object.hasOwn(RESULTS, searchParams.status) ? RESULTS[searchParams.status] : RESULTS.failed;
  return (
    <main id="main" className="hks nf">
      <div className="shell">
        <p className="mono nf-code">Discord / Not connected</p>
        <h1>{title}</h1>
        <p className="nf-lede">{text}</p>
        <div className="row-gap">
          <Link href={back} className="btn btn-signal">Back to the hackathon <span aria-hidden="true">&rarr;</span></Link>
        </div>
      </div>
    </main>
  );
}
