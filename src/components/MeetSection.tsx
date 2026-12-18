/** Pinned "Meet your flavour" story section. */
const MeetSection = () => (
  <>
    <section id="meet" className="story" aria-labelledby="meetH">
      <div className="st-text">
        <p className="sec-k"><i></i>Our story</p>
        <h2 className="sec-h" id="meetH">Meet your<br />flavour <em data-f="name">Strawberry Cloud</em></h2>
        <p className="lead" data-f="desc"></p>
        <ul className="facts">
          <li className="fact"><b>40s</b><span>Blended to order, never batched or poured from a jug.</span></li>
          <li className="fact"><b>4°C</b><span>Served ice-cold in a fully recyclable domed cup.</span></li>
          <li className="fact"><b>0</b><span>Artificial colours. Every colour comes from the fruit, leaf or bean.</span></li>
        </ul>
      </div>
    </section>
  </>
);

export default MeetSection;
