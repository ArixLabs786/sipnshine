/** Pinned "The perfect pour" section. */
const PourSection = () => (
  <>
    <section id="pour" className="story" aria-labelledby="pourH">
      <div className="st-text">
        <p className="sec-k"><i></i>Made fresh</p>
        <h2 className="sec-h" id="pourH">The perfect<br />pour</h2>
        <ol className="steps" id="steps">
          <li><i>A</i><div><b>Start ice-cold</b><span>A clean cup, crushed ice, nothing else.</span></div></li>
          <li><i>B</i><div><b>Drop in the good stuff</b><span>Whole ingredients go in first.</span></div></li>
          <li><i>C</i><div><b>Pour the blend</b><span>Layered slowly so the syrup clings to the cup.</span></div></li>
          <li><i>D</i><div><b>Crown and close</b><span>A swirl of cream, a topping, the dome.</span></div></li>
        </ol>
        <div className="pbar"><i id="pbar"></i></div>
      </div>
    </section>
  </>
);

export default PourSection;
