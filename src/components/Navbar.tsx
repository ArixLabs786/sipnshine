/** Sticky header: logo, links, profile menu and cart icon. */
const Navbar = () => (
  <>
    <nav className="top" id="nav" aria-label="Main">
      <a className="logo" href="#hero" aria-label="Sip and Shine home">
        <svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="19" fill="currentColor"/><path d="M20 6c1.4 8 5.4 12.6 14 14-8.6 1.4-12.6 6-14 14-1.4-8-5.4-12.6-14-14 8.6-1.4 12.6-6 14-14z" fill="var(--bg)"/></svg>
        <span>Sip &amp; Shine</span>
      </a>
      <div className="links" id="links"><a href="#shop">Shop</a><a href="#meet">Our Story</a><a href="#flavours">Flavours</a></div>
      <div className="navr">
        <div className="pwrap"><button className="iconbtn ghost" id="profBtn" aria-haspopup="menu" aria-expanded="false" aria-label="Log in or sign up"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="8.5" r="4"/><path d="M4 21c1.4-4 4.4-6 8-6s6.6 2 8 6"/></svg><span className="ini" id="profIni"></span></button>
          <div className="pmenu" id="pmenu" role="menu" hidden>
            <div className="pm-h"><span className="ini big" id="pmIni"></span><span><b id="pmName"></b><small id="pmMail"></small></span></div>
            <button role="menuitem" data-view="account"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><circle cx="12" cy="8.5" r="4"/><path d="M4 21c1.4-4 4.4-6 8-6s6.6 2 8 6"/></svg>My Account</button>
            <button role="menuitem" data-view="orders"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/></svg>My Orders<em id="pmCount"></em></button>
            <button role="menuitem" id="logout" className="pm-out"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 16l4-4-4-4M14 12H4"/></svg>Log out</button>
          </div></div>
        <button className="iconbtn cartbtn mag" id="openCart" aria-label="Open cart"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 8h14l-1.2 11.2a2 2 0 0 1-2 1.8H8.2a2 2 0 0 1-2-1.8L5 8z"/><path d="M9 10V6.5a3 3 0 0 1 6 0V10"/></svg><b id="cartN" data-n="0">0</b></button>
        <button className="menubtn" id="menuBtn" aria-label="Menu" aria-expanded="false"><span></span><span></span></button>
      </div>
    </nav>
  </>
);

export default Navbar;
