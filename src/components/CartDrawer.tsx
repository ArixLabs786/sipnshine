/** Slide-in cart drawer. */
const CartDrawer = () => (
  <>
    <aside id="cart" aria-label="Cart" aria-hidden="true" data-lenis-prevent>
      <div className="c-h"><h2>Your cart</h2><button className="x" id="closeCart" aria-label="Close cart">×</button></div>
      <ul id="cItems"></ul>
      <div className="c-f">
        <div className="row"><span>Subtotal</span><span id="cSub">$0.00</span></div>
        <div className="row"><span>Delivery</span><span id="cDel">$0.00</span></div>
        <div className="row t"><span>Total</span><span id="cTot">$0.00</span></div>
        <button className="btn" id="checkout">Checkout</button>
        <p id="cNote" role="status"></p>
      </div>
    </aside>
  </>
);

export default CartDrawer;
