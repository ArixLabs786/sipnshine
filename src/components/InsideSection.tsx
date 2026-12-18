/** Pinned "What's inside" section with ingredient labels. */
const InsideSection = () => (
  <>
    <section id="inside" className="story" aria-labelledby="insideH">
      <div className="st-head">
        <p className="sec-k" style={{ justifyContent: "center" }}><i></i>Ingredients<i></i></p>
        <h2 className="sec-h" id="insideH">What's inside</h2>
        <p className="lead">Every layer of <b data-f="name">Strawberry Cloud</b>, one at a time.</p>
      </div>
      <div id="labels" aria-hidden="true"></div>
      <ul className="ing-grid" id="insideList"></ul>
    </section>
  </>
);

export default InsideSection;
