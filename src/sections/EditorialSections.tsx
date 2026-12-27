import { ArrowUpRight, Droplets, Flower2, Flame, Gem } from 'lucide-react';
import './editorial-sections.css';

const families = [
  {
    number: '01',
    title: 'Floral',
    subtitle: 'Softness with a point of view',
    description: 'Luminous petals, delicate white flowers and modern, airy compositions.',
    image: 'https://images.unsplash.com/photo-1594035910387-fea47794261f?auto=format&fit=crop&w=1000&q=85',
    className: 'family-floral',
    icon: Flower2,
  },
  {
    number: '02',
    title: 'Woody',
    subtitle: 'Depth that stays with you',
    description: 'Polished woods, warm spices and textured notes with quiet confidence.',
    image: 'https://images.unsplash.com/photo-1592945403244-b3fbafd7f539?auto=format&fit=crop&w=1000&q=85',
    className: 'family-woody',
    icon: Flame,
  },
  {
    number: '03',
    title: 'Amber',
    subtitle: 'Warmth, refined',
    description: 'Resinous amber, smooth vanilla and sensual accords made for evening.',
    image: 'https://images.unsplash.com/photo-1595425970377-c9703cf48b6d?auto=format&fit=crop&w=1000&q=85',
    className: 'family-amber',
    icon: Gem,
  },
];

export default function EditorialSections() {
  return (
    <>
      <section className="editorialPromise" aria-label="PARFESSENCE philosophy">
        <div className="promiseMark"><Droplets size={20} strokeWidth={1.2} /></div>
        <p className="editorialKicker">BEYOND THE FIRST IMPRESSION</p>
        <h2>Some things are seen.<br /><em>Others are remembered.</em></h2>
        <p className="promiseText">We believe fragrance is more than a finishing touch. It is atmosphere, memory and identity — composed in a single, unforgettable detail.</p>
        <a href="#collection" className="editorialTextLink">FIND YOUR SIGNATURE <ArrowUpRight size={15} /></a>
        <span className="promiseIndex">P / 001</span>
      </section>

      <section className="scentFamilies" aria-labelledby="families-title">
        <div className="familiesHeading">
          <div>
            <p className="editorialKicker">EXPLORE BY CHARACTER</p>
            <h2 id="families-title">A world of <em>notes.</em></h2>
          </div>
          <p>Every fragrance tells a different story.<br />Where will yours begin?</p>
        </div>
        <div className="familyGrid">
          {families.map(({ number, title, subtitle, description, image, className, icon: Icon }) => (
            <a className={`familyCard ${className}`} href="#collection" key={title}>
              <img src={image} alt={`${title} fragrance mood`} loading="lazy" />
              <span className="familyNumber">{number} / FRAGRANCE FAMILY</span>
              <div className="familyOverlay" />
              <div className="familyContent">
                <Icon size={18} strokeWidth={1.3} />
                <p>{subtitle}</p>
                <h3>{title}</h3>
                <span>{description}</span>
                <b>EXPLORE COLLECTION <ArrowUpRight size={14} /></b>
              </div>
            </a>
          ))}
        </div>
      </section>

      <section className="craftNote">
        <div className="craftImage">
          <img src="https://images.unsplash.com/photo-1608571423902-eed4a5ad8108?auto=format&fit=crop&w=1200&q=85" alt="Perfume bottle and fragrance ingredients" loading="lazy" />
          <span>THE ART OF SCENT — EST. 2026</span>
        </div>
        <div className="craftCopy">
          <p className="editorialKicker">THE PARFESSENCE APPROACH</p>
          <h2>Chosen with care.<br /><em>Worn your way.</em></h2>
          <p>From the first bright note to the warmth that lingers, discover fragrances selected for the moments that become part of you.</p>
          <div className="craftPrinciples">
            <div><span>01</span><b>PERSONALITY</b><small>Find a scent that feels like you.</small></div>
            <div><span>02</span><b>DISCOVERY</b><small>Explore notes, families and new favourites.</small></div>
            <div><span>03</span><b>MEMORY</b><small>Make every entrance mean something.</small></div>
          </div>
          <a href="#collection" className="editorialTextLink">DISCOVER THE COLLECTION <ArrowUpRight size={15} /></a>
        </div>
      </section>

      <section className="editorialClosing">
        <p className="editorialKicker">YOUR STORY, IN EVERY NOTE</p>
        <h2>Make it <em>unforgettable.</em></h2>
        <a href="#collection" className="goldbtn">SHOP THE COLLECTION <ArrowUpRight size={16} /></a>
      </section>
    </>
  );
}
