// Stock photography from Unsplash (free for commercial use under the Unsplash License, no attribution required).
// Served straight from Unsplash's CDN, which handles resizing and format. Swap these for your own event photos when you have them.
const PHOTOS = {
  room: { id: '1521737711867-e3b97375f902', alt: 'Builders working on laptops around a shared table', by: 'Annie Spratt', page: 'https://unsplash.com/photos/MChSQHxGZrQ' },
  online: { id: '1753545975907-dcb51efdd0d5', alt: 'A developer coding on a laptop at night with the city lights behind', by: 'Chirayu Trivedi', page: 'https://unsplash.com/photos/M1yPeeHZ08w' },
  developer: { id: '1529465230221-a0d10e46fcbb', alt: 'Hands on a laptop keyboard with code on the screen', by: 'David Rangel', page: 'https://unsplash.com/photos/4m7gmLNr3M0' },
  designer: { id: '1787647561979-da6797612e4d', alt: 'A team reviewing colour swatches and design sketches together', by: 'Vitaly Gariev', page: 'https://unsplash.com/photos/NK2PfIZOQkA' },
  founder: { id: '1762968274962-20c12e6e8ecd', alt: 'A speaker presenting on a lit stage to a full audience', by: 'Carlos Gil', page: 'https://unsplash.com/photos/AsxOJcsaR4g' },
  team: { id: '1781246212288-7fa538344718', alt: 'A team collaborating around a table with laptops', by: 'ngital', page: 'https://unsplash.com/photos/RdEFWm0N84o' },
  hacking: { id: '1759884247144-53d52c31f859', alt: 'A builder working on a laptop at a busy desk', by: 'Compagnons', page: 'https://unsplash.com/photos/ak4hmkNSU8g' },
  crowd: { id: '1769798643655-e0f10f62c3fd', alt: 'An audience watching a talk on a large screen at an event', by: 'Carlos Gil', page: 'https://unsplash.com/photos/sl91Zszc8zA' },
  pair: { id: '1758873268364-15bef4162221', alt: 'Two people working through a problem together on a laptop', by: 'Vitaly Gariev', page: 'https://unsplash.com/photos/tp_SwN8pC0A' },
  mentor: { id: '1758873268695-1b55590e507a', alt: 'A group gathered around a screen helping each other', by: 'Vitaly Gariev', page: 'https://unsplash.com/photos/Y32qbykD69g' },
  whiteboard: { id: '1758873269117-d5845126928a', alt: 'A team planning ideas on a whiteboard', by: 'Vitaly Gariev', page: 'https://unsplash.com/photos/CdTQI-Nh7J4' },
  stage: { id: '1587825140708-dfaf72ae4b04', alt: 'A speaker on stage in front of a large audience', by: 'Alexandre Pellaes', page: 'https://unsplash.com/photos/6vAjp0pscX0' },
  remote: { id: '1758876204245-ee540a3af69f', alt: 'A person working on a laptop at a desk', by: 'Vitaly Gariev', page: 'https://unsplash.com/photos/W8FvUgCLO6U' },
  laptops: { id: '1641951820920-c90394aef512', alt: 'Laptops and phones on a table from above', by: 'S O C I A L . C U T', page: 'https://unsplash.com/photos/UThaHAc8wh0' },
};

const url = (id, w) => `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=${w}&q=72`;

export function Photo({ name, className = '', sizes = '(max-width: 900px) 100vw, 50vw', eager = false }) {
  const p = PHOTOS[name];
  return (
    <img
      className={`photo ${className}`}
      src={url(p.id, 1000)}
      srcSet={[500, 800, 1200, 1600].map((w) => `${url(p.id, w)} ${w}w`).join(', ')}
      sizes={sizes}
      alt={p.alt}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
    />
  );
}

export default PHOTOS;
