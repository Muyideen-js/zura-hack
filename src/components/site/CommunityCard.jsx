// Invite to the hackathon's community chat. Only rendered for registered participants.
export default function CommunityCard({ url, compact = false }) {
  if (!url) return null;
  return (
    <aside className={`community${compact ? ' compact' : ''}`} aria-labelledby="community-h">
      <div>
        <span className="community-k mono"><i aria-hidden="true"></i>Do this first</span>
        <h2 id="community-h">Join the WhatsApp community</h2>
        {!compact && <p>Announcements, team matching and help from the organizers all happen here.</p>}
      </div>
      <a className="btn community-btn" href={url} target="_blank" rel="noopener noreferrer">
        Join on WhatsApp <span aria-hidden="true">&#8599;</span>
      </a>
    </aside>
  );
}
