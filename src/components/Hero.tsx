/** Full-screen hero: headline, flavour info, selector, price and add to cart. */
const Hero = () => (
  <>
    <section id="hero" className="hero" aria-roledescription="carousel" aria-label="Choose a flavour">
      <div className="h-left">
        <p className="kicker"><i></i><span data-f="kick" id="hKick">Strawberry smoothie</span></p>
        <h1 className="hl">What's your<br />next sip?</h1>
        <h2 className="fname" id="hName">Strawberry Cloud</h2>
        <p className="tagl" id="hTag" data-f="tag">Soft as a pink sky.</p>
        <p className="desc" id="hDesc" data-f="desc"></p>
        <ul className="chips" id="hChips"></ul>
        <div className="buy" id="hBuy"><span className="price" id="hPrice" data-f="price">$6.50</span><button className="btn mag" id="hAdd">Add to cart <span aria-hidden="true">+</span></button></div>
      </div>
      <aside className="h-right" id="hPanel" aria-label="What's inside">
        <h3>What's inside</h3>
        <ul className="inside" id="hInside"></ul>
        <dl className="stats" id="hStats"></dl>
      </aside>
      <div id="pour-load">Pouring…</div>
      <p className="count" aria-hidden="true"><b id="hIdx">01</b> <span id="hTot">/ 06</span></p>
      <div className="h-bot">
        <button className="arrow mag" id="prev" aria-label="Previous flavour">←</button>
        <div className="sel" id="sel" role="group" aria-label="Flavours"></div>
        <button className="arrow mag" id="next" aria-label="Next flavour">→</button>
      </div>
      <p className="hint">Drag, swipe or press ← → <i></i></p>
      <p className="sr" aria-live="polite" id="live"></p>
    </section>
  </>
);

export default Hero;
