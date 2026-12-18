/** Sticky "View cart" bar. */
const CartBar = () => (
  <>
    <div className="cbar off" id="cbar" hidden><button className="cbar-in" id="cbarBtn" aria-label="View cart"><span className="cb-av" id="cbAv"></span><span className="cb-t"><b id="cbName"></b><small id="cbMeta"></small></span><span className="cb-go">View cart<span>&nbsp;→</span></span></button><button className="cb-x" id="cbX" aria-label="Hide cart bar">×</button></div>
  </>
);

export default CartBar;
