/** Shop: flavour picker, sizes, quantity and add to cart. */
const ShopSection = () => (
  <>
    <section id="shop" className="shop" aria-labelledby="shopH">
      <div className="wrap shop-g">
        <div className="shop-head">
          <p className="sec-k"><i></i>Order</p>
          <h2 className="sec-h" id="shopH">Shop your favourite</h2>
        </div>
        <div className="shop-m"><span className="w" data-f="word">STRAWBERRY</span><img id="sIng" alt="" /><img id="sImg" alt="" /><span className="s-ml" id="sMl">350 ml</span></div>
        <div className="shop-body">
          <div className="fpick" id="fpick" role="group" aria-label="Flavour" data-lenis-prevent=""></div>
          <h3 className="fname" data-f="name">Strawberry Cloud</h3>
          <p className="desc" data-f="desc" style={{ display: "block" }}></p>
          <fieldset className="sizes" id="sizes"><legend>Size</legend></fieldset>
          <div className="buyrow">
            <div className="qty"><button id="qm" aria-label="Decrease quantity">−</button><output id="qv" aria-live="polite">1</output><button id="qp" aria-label="Increase quantity">+</button></div>
            <button className="btn mag" id="sAdd">Add to cart</button>
            <span className="tot" id="sTot">$6.50</span>
          </div>
          <ul className="perks"><li>Made to order</li><li>Free delivery over $25</li><li>Recyclable cup and dome</li></ul>
        </div>
      </div>
    </section>
  </>
);

export default ShopSection;
