/** Regular / Large / Jumbo size popup opened from Add buttons. */
const SizePopup = () => (
  <>
    <div id="spop" hidden data-lenis-prevent><div className="sp-card" id="spCard" role="dialog" aria-modal="true" aria-labelledby="spT"><button className="x" id="spX" aria-label="Close">×</button>
     <div className="sp-m"><span className="w" id="spW"></span><img id="spImg" alt="" /><span className="sp-ml" id="spMl"></span></div>
     <div className="sp-b"><span className="card-k" id="spK"></span><h3 id="spT"></h3>
      <div className="sp-sizes" id="spSizes" role="radiogroup" aria-label="Size"></div>
      <div className="sp-row"><div className="qty"><button id="spQm" aria-label="Decrease quantity">−</button><output id="spQ">1</output><button id="spQp" aria-label="Increase quantity">+</button></div><button className="btn" id="spAdd">Add to cart</button></div>
     </div></div></div>
  </>
);

export default SizePopup;
