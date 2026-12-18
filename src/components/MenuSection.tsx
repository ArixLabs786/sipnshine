/** Product cards (filled by the engine from src/data/flavours.ts) and marquee. */
const MenuSection = () => (
  <>
    <section id="flavours" className="cards-sec" aria-labelledby="flavH">
      <div className="wrap">
        <div className="cards-head">
          <h2 className="sec-h" id="flavH">The menu</h2>
          <p>Six drinks, six colour worlds. Explore any of them to jump back up and see it poured in 3D.</p>
        </div>
        <div className="cards" id="cards"></div>
      </div>
      <div className="marq" aria-hidden="true"><div id="marq"></div></div>
    </section>
  </>
);

export default MenuSection;
