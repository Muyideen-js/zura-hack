export const TRACKS = [
  { slug: 'ai', name: 'AI and agents', tags: 'Chatbots, copilots, workflows', body: 'Assistants, automations and tools that use AI to save people real time.', ideas: ['A study buddy that quizzes you from your notes', 'An agent that handles small business bookkeeping', 'Voice assistants in local languages'] },
  { slug: 'fintech', name: 'Fintech and payments', tags: 'Wallets, payments, savings', body: 'Better ways to send, save, spend and manage money.', ideas: ['Group savings (ajo, esusu) made transparent', 'Simple invoicing for freelancers', 'Spending insights for students'] },
  { slug: 'web3', name: 'Web3 and open source', tags: 'dApps, protocols, OSS', body: 'Onchain apps, public goods and open tools anyone can build on.', ideas: ['Cross-border payments for creators', 'Open tools that help contributors get paid', 'Verifiable certificates and records'] },
  { slug: 'devtools', name: 'Developer tools', tags: 'CLIs, APIs, extensions', body: 'Things that make building software faster, easier or more fun.', ideas: ['CLIs that remove boring setup', 'Better docs or API playgrounds', 'Editor extensions and bots'] },
  { slug: 'design', name: 'Design and UX', tags: 'Interfaces, flows, brand', body: 'Products that look great and feel effortless to use.', ideas: ['Redesign a service everyone struggles with', 'Accessible apps for people with disabilities', 'Design systems for local startups'] },
  { slug: 'impact', name: 'Social impact', tags: 'Edtech, healthtech, agritech', body: 'Solutions for education, health, agriculture and local communities.', ideas: ['Market prices for farmers over SMS', 'Clinic queue and appointment tools', 'Learning tools that work offline'] },
];

const PATHS = {
  ai: <><rect x="5" y="7" width="14" height="12" rx="3" /><path d="M12 7V4" /><circle cx="12" cy="3" r="1" /><circle cx="9.5" cy="12.5" r="1" /><circle cx="14.5" cy="12.5" r="1" /><path d="M10 16h4" /></>,
  fintech: <><rect x="3" y="6" width="18" height="12" rx="2.5" /><path d="M3 10h18" /><path d="M7 15h3" /></>,
  web3: <><circle cx="6" cy="6" r="2.5" /><circle cx="18" cy="6" r="2.5" /><circle cx="12" cy="18" r="2.5" /><path d="M8 7.5 10.8 16" /><path d="M16 7.5 13.2 16" /><path d="M8.5 6h7" /></>,
  devtools: <><rect x="3" y="4" width="18" height="16" rx="2.5" /><path d="m7 9 3 3-3 3" /><path d="M12 15h5" /></>,
  design: <><circle cx="13.5" cy="6.5" r="1.5" /><circle cx="17.5" cy="10.5" r="1.5" /><circle cx="8.5" cy="7.5" r="1.5" /><circle cx="6.5" cy="12.5" r="1.5" /><path d="M12 2a10 10 0 1 0 0 20c1.1 0 2-.9 2-2 0-.5-.2-1-.5-1.3-.3-.4-.5-.8-.5-1.3 0-1.1.9-2 2-2h2.4A5.6 5.6 0 0 0 22 9.8C22 5.5 17.5 2 12 2Z" /></>,
  impact: <path d="M12 21s-7-4.4-7-10.2A4.3 4.3 0 0 1 12 8a4.3 4.3 0 0 1 7 2.8C19 16.6 12 21 12 21Z" />,
};

export function TrackIcon({ slug, className = 'ticon' }) {
  return <svg className={className} viewBox="0 0 24 24" aria-hidden="true">{PATHS[slug]}</svg>;
}
